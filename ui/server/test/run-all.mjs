// Auto-discovers and runs every `test/*.test.ts` via tsx, a few at a time, and fails if ANY file fails.
// Keeping one process per file preserves the environment/filesystem isolation the suite has always relied
// on; running them side by side is what keeps this required PR check short.
//
// Why this exists: the `test` script used to be a hand-maintained `tsx a && tsx b && ...` list on ONE
// line of package.json. Every contributor appended their new test there, so any two added tests
// collided on that line — a guaranteed, repeating merge conflict. With auto-discovery, adding a test is
// just a new file in this folder: ZERO edits to package.json, so the test list can never conflict.
// (See CONTRIBUTING.md — "no shared append-only single-line lists".)
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))
// The loader the `tsx` command installs, without the extra Node process that command starts for each file.
// An absolute URL, because tests pass their own execArgv on to children that run in other folders.
const tsxLoader = import.meta.resolve('tsx')
// Biggest file first: file size is a good enough guess at run time that a slow test never starts last and
// holds up the whole suite by itself.
const allFiles = readdirSync(dir).filter((f) => f.endsWith('.test.ts'))
  .map((name) => ({ name, size: statSync(path.join(dir, name)).size }))
  .sort((a, b) => b.size - a.size || (a.name < b.name ? -1 : 1))
  .map(({ name }) => name)

// CI spreads the suite over several machines: `--part 2/3` runs every third file, starting at the second.
// Dealing them out biggest first keeps the parts about equally long, and every file lands in exactly one.
const partArg = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : '1/1'
const [part, parts] = (/^(\d+)\/(\d+)$/.exec(partArg ?? '') ?? []).slice(1).map(Number)
if (!(part >= 1 && part <= parts)) { console.error(`run-all: --part must look like 2/3, got ${partArg}`); process.exit(1) }
const files = allFiles.filter((_, index) => index % parts === part - 1)

if (files.length === 0) { console.error('run-all: no *.test.ts files found in', dir); process.exit(1) }

// Test-publication guard. No test may run the real data committer (scripts/commit-run.sh): on the operator's
// machine it holds the `main` ruleset's bypass identity, and unit tests that reached it have published
// fixture data to main. ENGINE_TEST_RUN=1 is honoured by the server's one door to the helper
// (src/commit-run.ts) and by the helper itself, and is inherited by anything a test spawns. Every refusal
// is also appended to this ledger, so a test that swallows the error — or a grandchild whose exit status
// nobody reads — still fails the suite below instead of silently skipping the commit.
const guardDir = mkdtempSync(path.join(os.tmpdir(), 'engine-test-run-'))
const violationLedger = path.join(guardDir, 'violations.tsv')
const env = { ...process.env, ENGINE_TEST_RUN: '1', ENGINE_TEST_RUN_VIOLATIONS: violationLedger }

let failed = 0
let next = 0
const seconds = new Map()

async function runWorker() {
  while (next < files.length) {
    const f = files[next++]
    process.stdout.write(`\n──── ${f} ────\n`)
    const started = performance.now()
    const result = await new Promise((resolve) => {
      const child = spawn(process.execPath, ['--import', tsxLoader, path.join(dir, f)], { stdio: 'inherit', env })
      child.once('error', (error) => resolve({ status: null, signal: error.code || 'spawn_error' }))
      child.once('exit', (status, signal) => resolve({ status, signal }))
    })
    seconds.set(f, (performance.now() - started) / 1000)
    if (result.status !== 0) {
      failed++
      console.error(`✗ FAILED: ${f} (exit ${result.status ?? result.signal})`)
    }
  }
}

await Promise.all(Array.from({ length: Math.min(4, files.length) }, () => runWorker()))

let violations = ''
try { violations = readFileSync(violationLedger, 'utf8').trim() } catch { /* no refusal was recorded */ }
rmSync(guardDir, { recursive: true, force: true })
if (violations) {
  console.error(`\n✗ TEST PUBLICATION GUARD: a test reached the real data committer (nothing was committed or pushed):\n${violations}`)
}

const slowest = [...seconds].sort((a, b) => b[1] - a[1]).slice(0, 8)
console.log(`\nSlowest files: ${slowest.map(([name, s]) => `${name} ${s.toFixed(0)}s`).join(', ')}`)
console.log(`\n${files.length - failed}/${files.length} test files passed${failed ? ` — ${failed} FAILED` : ''}`)
// Set exitCode and let the process end naturally — process.exit() can truncate the line above when
// stdout is redirected (e.g. CI logs). Mirrors the codebase's own tests (they set process.exitCode).
process.exitCode = failed || violations ? 1 : 0
