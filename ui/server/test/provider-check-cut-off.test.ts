// A provider check that is cut off (out of time, or killed) says nothing about the provider. It used to be read as
// an answer: a slow moment told people that Claude was "not found" or "not signed in", and one failed read of the
// CLI's options was remembered until the engine restarted, so every later Claude run was refused.
// Run: npx tsx test/provider-check-cut-off.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-check-cut-off-'))
process.env.ENGINE_STATE_DIR = path.join(fixture, 'state')
process.env.CLAUDE_BIN = path.join(fixture, 'claude')
const cutOffs = path.join(fixture, 'cut-offs')
const broken = path.join(fixture, 'broken')

// Answers like an installed, signed-out Claude CLI, except that the next N questions are cut off.
fs.writeFileSync(process.env.CLAUDE_BIN, `#!/bin/sh
left=$(cat '${cutOffs}')
if [ "$left" -gt 0 ]; then echo $((left - 1)) > '${cutOffs}'; kill -9 $$; fi
case "$1" in
  --version) echo '2.0.0 (Claude Code)' ;;
  --help) echo '  --tools <list>  --system-prompt <text>  --settings <json>' ;;
  auth) if [ -f '${broken}' ]; then echo 'dyld: Library not loaded' >&2; exit 1; fi; echo '{"loggedIn":false}' ;;
esac
`, { mode: 0o755 })
const cutOffNext = (count: number) => fs.writeFileSync(cutOffs, String(count))

const { claudeProviderAdapter, detectClaudeFlags } = await import('../src/providers/claude')
const { createCodexProbeCoordinator } = await import('../src/providers/codex')
const { defaultClaudeCliRunner } = await import('../src/news/triage/claude-cli')
const { checkInconclusive } = await import('../src/providers/inconclusive')
const check = () => claudeProviderAdapter.getAvailability({ refresh: true })

try {
  // ---- Claude: one cut-off check is made again; two are "unknown", never a made-up reason ----
  cutOffNext(1)
  assert.match((await check()).reason || '', /subscription authentication/, 'the second try reached the real answer')
  cutOffNext(2)
  const unknown = await check()
  assert.deepEqual([unknown.available, unknown.availability], [false, 'unknown'])
  assert.match(unknown.reason || '', /did not finish in time/)
  assert.doesNotMatch(unknown.reason || '', /not found|authentication/)

  // ---- Claude: a program that breaks is not "signed out". Signing in again would not help. ----
  fs.writeFileSync(broken, '')
  cutOffNext(0)
  const failing = await check()
  assert.equal(failing.availability, 'unavailable')
  assert.equal(failing.reason, 'Claude Code could not answer about its sign-in. dyld: Library not loaded')
  fs.rmSync(broken)

  // ---- Claude: its options are never guessed, and a failed read is not remembered ----
  cutOffNext(2)
  await assert.rejects(detectClaudeFlags(), /did not finish in time/)
  cutOffNext(2)
  const triage = await defaultClaudeCliRunner('system', 'user', { model: 'haiku' })
  assert.deepEqual([triage.requestDispatched, triage.costUsd, triage.costUsdKnown], [false, 0, true],
    'news triage did not start, so it must not be charged for')
  cutOffNext(2)
  assert.equal(await claudeProviderAdapter.checkUsage(), null, 'a usage read that could not start is no answer')
  cutOffNext(0)
  const flags = await detectClaudeFlags()
  assert.ok(flags.has('--tools') && flags.has('--settings'), 'the next run reads the real options')

  // ---- Codex: the same rule for a whole launch proof ----
  const env = { CODEX_BIN: '/missing/codex', PATH: '/bin', CODEX_HOME: '/missing/home' }
  const outcomes: (Error | 'ok')[] = []
  let probes = 0
  let now = 1_000
  const codex = createCodexProbeCoordinator({
    now: () => now,
    probe: async () => {
      probes++
      const outcome = outcomes.shift() ?? 'ok'
      if (outcome !== 'ok') throw outcome
      return { command: 'codex', commandIdentity: 'one', cliVersion: 'codex-cli 1', models: [] } as any
    },
  })
  const codexCheck = async (refresh: boolean) =>
    (await codex.getAvailability({ refresh }, env, fixture, 'codex|fixture')).availability
  const settle = () => new Promise((resolve) => setImmediate(resolve))

  outcomes.push(checkInconclusive('The Codex safety check'))
  assert.deepEqual([await codexCheck(true), probes], ['available', 2], 'one slow moment does not refuse a run')
  probes = 0
  outcomes.push(checkInconclusive('The Codex safety check'), checkInconclusive('The Codex safety check'))
  assert.deepEqual([await codexCheck(true), probes], ['unknown', 2], 'it is made again once, not in a loop')

  // ---- Codex: a working provider stays available on screen while it is checked again ----
  probes = 0
  now += 10 * 60_000
  assert.equal(await codexCheck(true), 'available')
  now += 10 * 60_000
  assert.equal(await codexCheck(false), 'available', 'an old proof is still shown')
  assert.equal(probes, 2, 'while a new one is made')
  await settle()
  now += 10 * 60_000
  outcomes.push(new Error('ChatGPT login required.'))
  assert.equal(await codexCheck(false), 'available')
  await settle()
  assert.equal(await codexCheck(false), 'unavailable', 'and a real refusal replaces it at once')

  console.log('provider checks: a cut-off check is made again, never guessed at and never remembered')
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
