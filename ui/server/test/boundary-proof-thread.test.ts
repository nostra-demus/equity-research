// The provider safety proofs start a sandboxed child that must be answered within seconds by a socket this
// process serves. They once shared the server's main thread, so a busy stretch (a news ingest) left the child
// unanswered and every Run was refused with "curl: (28) Operation timed out ... with 0 bytes received".
// Run: npx tsx test/boundary-proof-thread.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-boundary-thread-'))
process.env.ENGINE_STATE_DIR = path.join(fixture, 'state')
process.env.CLAUDE_BIN = path.join(fixture, 'claude')

const { moduleWorker } = await import('../src/module-worker')
const {
  assertCodexPythonRuntime, codexAvailabilityFromError, codexChildEnv, createIsolatedCodexProbeHome,
  proveCodexCredentialSandboxBoundary,
} = await import('../src/providers/codex')
const { claudeProviderAdapter, runClaudeSandboxRuntimeProof } = await import('../src/providers/claude')

const executable = (name: string, body: string): string => {
  const file = path.join(fixture, name)
  fs.writeFileSync(file, body, { mode: 0o755 })
  return fs.realpathSync(file)
}

/** Hold the main thread until the stand-in CLI reports that its checks passed. Nothing else can run here. */
const finishesWhileMainThreadIsHeld = async (marker: string, proof: Promise<void>) => {
  proof.catch(() => undefined)
  const pause = new Int32Array(new SharedArrayBuffer(4))
  const deadline = Date.now() + 25_000
  while (!fs.existsSync(marker) && Date.now() < deadline) Atomics.wait(pause, 0, 0, 25)
  const finished = fs.existsSync(marker)
  await proof
  assert.ok(finished, 'the proof was answered while the main thread was held')
}

// The real CLIs' denials need the macOS sandbox. These stand-ins run the shipped probes' own positive
// controls, including the one exchange over the socket, and skip only the "must be denied" lines.
const codexCli = (name: string, tail: string) => executable(name, `#!${process.execPath}
const { spawnSync } = require('node:child_process')
const [shell, flag, script, ...rest] = process.argv.slice(process.argv.indexOf('--') + 1)
const lines = script.split('\\n')
const positive = lines.slice(0, lines.findIndex((line) => line.startsWith('socket_parent=')))
  .filter((line) => !/^[({].*&& exit \\d+\\s*$/.test(line))
const run = spawnSync(shell, [flag, positive.join('\\n') + '\\nexit 0\\n', ...rest], { stdio: 'inherit' })
if (run.status !== 0) process.exit(run.status ?? 1)
${tail}
`)
const codexHome = path.join(fixture, 'codex-home')
fs.mkdirSync(codexHome)
fs.writeFileSync(path.join(codexHome, 'auth.json'), '{"auth_mode":"chatgpt"}', { mode: 0o600 })
const pythonRuntime = assertCodexPythonRuntime(codexChildEnv(process.env))
const proveCodex = async (command: string, during: (proof: Promise<void>) => Promise<void> = (proof) => proof) => {
  const isolated = createIsolatedCodexProbeHome({ CODEX_HOME: codexHome })
  try {
    await during(proveCodexCredentialSandboxBoundary({
      command,
      env: codexChildEnv({ PATH: process.env.PATH, CODEX_HOME: isolated.home }, { pythonRuntime }),
      leaseHome: isolated.home,
      sourceAuthPath: isolated.sourceAuthPath,
      pythonRuntime,
    }))
  } finally { isolated.cleanup() }
}

const claudeSrt = (name: string, setup: string, tail: string) => executable(name, `#!/usr/bin/env python3
import os, runpy, socket, sys
probe, sys.argv = sys.argv[4], sys.argv[4:]
sys.path.insert(0, os.path.dirname(sys.argv[sys.argv.index('--publication-helper') + 1]))
import supervisor_publication
${setup}
main = runpy.run_path(probe, run_name='probe')['main']
main.__globals__['must_fail'] = lambda *_: None
main()
${tail}
`)

try {
  // One failed check must not stand for the life of the engine: an old failure is re-proved behind the read.
  const missing = await claudeProviderAdapter.getAvailability({ refresh: true })
  assert.equal(missing.availability, 'unavailable')
  // Installed and signed out, which the real CLI answers in JSON.
  const claudeBin = executable('claude', '#!/bin/sh\ncase "$1" in --version) echo fixture;; auth) echo \'{"loggedIn":false}\'; exit 1;; esac\n')
  assert.equal((await claudeProviderAdapter.getAvailability()).reason, missing.reason, 'a recent failure is not re-run')
  const realNow = Date.now
  Date.now = () => realNow() + 61_000
  try { await claudeProviderAdapter.getAvailability() } finally { Date.now = realNow }
  let now = missing
  for (let i = 0; i < 200 && now.reason === missing.reason; i++) {
    await new Promise((resolve) => setTimeout(resolve, 25))
    now = await claudeProviderAdapter.getAvailability()
  }
  assert.match(now.reason || '', /Claude is installed, but/, 'an old failure is checked again without a restart')

  const codexMarker = path.join(fixture, 'codex-finished')
  await proveCodex(codexCli('codex', `require('node:fs').writeFileSync(${JSON.stringify(codexMarker)}, '')`),
    (proof) => finishesWhileMainThreadIsHeld(codexMarker, proof))

  const claudeMarker = path.join(fixture, 'claude-finished')
  await finishesWhileMainThreadIsHeld(claudeMarker,
    moduleWorker(new URL('../src/providers/claude.ts', import.meta.url))<void>('runClaudeSandboxRuntimeProof',
      [claudeBin, claudeSrt('srt', '', `open(${JSON.stringify(claudeMarker)}, 'w').close()`)]))

  // Running out of time is not a verdict: launch stays closed, but the provider is "unknown", never "off".
  const unanswered = await proveCodex(codexCli('codex-unanswered', 'process.exit(66)')).then(() => null, (error) => error)
  assert.equal(unanswered?.code, 'PROVIDER_CHECK_INCONCLUSIVE', 'the code survives the trip back from the worker')
  assert.equal(codexAvailabilityFromError(unanswered).available, false)
  assert.equal(codexAvailabilityFromError(unanswered).availability, 'unknown')

  const denied = await proveCodex(codexCli('codex-denied', 'process.exit(57)')).then(() => null, (error) => error)
  assert.match(denied?.message || '', /failed the credential sandbox boundary probe \(exit 57/)
  assert.equal(codexAvailabilityFromError(denied).availability, 'unavailable', 'a real denial stays definitive')

  const silentSocket = `
silent = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
path = os.environ['NOSTRA_PUBLICATION_SOCKET'] + '.silent'
silent.bind(path); os.chmod(path, 0o600); silent.listen()
os.environ['NOSTRA_PUBLICATION_SOCKET'] = path
real_post = supervisor_publication.post
supervisor_publication.post = lambda payload, timeout: real_post(payload, timeout=0.3)`
  await assert.rejects(
    runClaudeSandboxRuntimeProof(claudeBin, claudeSrt('srt-silent', silentSocket, '')),
    { code: 'PROVIDER_CHECK_INCONCLUSIVE' },
  )
  await assert.rejects(
    runClaudeSandboxRuntimeProof(claudeBin, executable('srt-denied', '#!/bin/sh\necho "sandbox denied" >&2\nexit 1\n')),
    (error: any) => error.code === undefined && /tracked Claude OS boundary proof failed: sandbox denied/.test(error.message),
  )
  console.log('boundary proofs: answered while the main thread is held, and a timeout is never a verdict')
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
