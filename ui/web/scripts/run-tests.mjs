// Auto-discovers src/**/*.test.ts and scripts/**/*.test.mjs, runs a few at a time, and fails if ANY file
// fails. Each file is its own process, and its output is printed in one piece when it ends.
//
// The web unit tests are standalone tsx-assert scripts (each `npx tsx src/…/x.test.ts` runs its asserts and
// exits nonzero on failure). They previously ran ONLY by hand — the ui-web CI job did typecheck + build but
// never `npm test` — so a green CI proved nothing about them. This runner (mirroring ui/server's
// test/run-all.mjs) makes `npm test` execute them all, and the CI job runs it, so a safety-gate regression
// (e.g. lib/intake.test.ts) actually fails the build. Adding a test is just a matching test file — no
// edit here and no shared append-only list (CONTRIBUTING.md).
import { readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = path.join(root, 'src')
const scriptsDir = path.join(root, 'scripts')
const tsxLoader = import.meta.resolve('tsx')
const WORKERS = 4

function walk(dir, accept) {
  const out = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...walk(p, accept))
    else if (e.isFile() && accept(e.name)) out.push(p)
  }
  return out
}

const files = [
  ...walk(srcDir, (name) => name.endsWith('.test.ts')),
  ...walk(scriptsDir, (name) => name.endsWith('.test.mjs')),
].sort()
if (files.length === 0) { console.error('run-tests: no test files found'); process.exit(1) }

let failed = 0
let next = 0

async function runWorker() {
  while (next < files.length) {
    const f = files[next++]
    const rel = path.relative(root, f)
    const args = f.endsWith('.mjs') ? [f] : ['--import', tsxLoader, f]
    const output = []
    const status = await new Promise((resolve) => {
      const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] })
      child.stdout.on('data', (chunk) => output.push(chunk))
      child.stderr.on('data', (chunk) => output.push(chunk))
      child.once('error', (error) => resolve(error.code || 'spawn_error'))
      child.once('close', (code, signal) => resolve(code ?? signal))
    })
    process.stdout.write(`\n──── ${rel} ────\n${Buffer.concat(output).toString('utf8')}`)
    if (status !== 0) { failed++; console.error(`✗ FAILED: ${rel} (exit ${status})`) }
  }
}

await Promise.all(Array.from({ length: Math.min(WORKERS, files.length) }, () => runWorker()))

console.log(`\n${files.length - failed}/${files.length} test files passed${failed ? ` — ${failed} FAILED` : ''}`)
process.exitCode = failed ? 1 : 0
