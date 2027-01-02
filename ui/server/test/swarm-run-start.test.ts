// Every swarm's run must reach its provider, and a run that cannot start must say why.
//
// What this pins. From 2026-08-31 to 2027-01-02 the provider spawn gate accepted one folder shape only,
// `analyses/<TICKER>_<DATE>`. A commodity run lives in `commodity/runs/<COMMODITY>` and a screener run in
// `screener/runs/<SIG_ID>`, `screener/inbox` or `screener/ledger`, so every one of them was refused at the
// last step before its provider started: the Runs list showed "error" after a few seconds, with no reason,
// because that failure path saved none. Research runs kept working, so nothing else noticed.
//
// These checks drive the real launch() for real swarm manifests up to a provider process. The provider
// itself is a stand-in: a tiny Node program that prints one opening line and one closing line, so nothing
// is spent and nothing is published. Before the fix every "starts its provider" check below fails with
// `invalid provider spawn gate identity`, and the reason check fails with an empty note.
// Run: npx tsx test/swarm-run-start.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const realRepo = path.resolve(here, '..', '..', '..')
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'swarm-start-repo-'))
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'swarm-start-state-'))
process.env.ENGINE_REPO_ROOT = repo
process.env.ENGINE_STATE_DIR = state
delete process.env.ENGINE_ACTIVITY_LOG_DISABLED // the saved reason is read back from the Runs list's own log
// Real copies, never links: the publication contract refuses a program tree reached through a symlink.
for (const name of ['.claude', 'frameworks', 'scripts']) {
  fs.cpSync(path.join(realRepo, name), path.join(repo, name), { recursive: true })
}
fs.mkdirSync(path.join(repo, 'data'), { recursive: true })
// A swarm's declared runs folder is a real directory in a working checkout; each subject's own folder is not
// there yet, which is the first-run case that failed.
for (const runsRoot of ['commodity/runs', 'screener/runs']) fs.mkdirSync(path.join(repo, runsRoot), { recursive: true })

const { ACTIVITY_LOG_PATH } = await import('../src/config')
const { claudeProviderAdapter } = await import('../src/providers/claude')
const { createProviderSpawnGate, isProviderSpawnRunRoot, removeProviderSpawnGate } = await import('../src/provider-spawn-gate')
const { listSwarms } = await import('../src/swarms')
const { launch } = await import('../src/launcher')
const { getRun } = await import('../src/registry')

// The stand-in provider: ready at once, and its "run" is two lines of the stream a real run would print.
const STAND_IN_MODEL = 'stand-in-model-1'
const standIn = [
  `console.log(JSON.stringify({ type: 'system', subtype: 'init', model: '${STAND_IN_MODEL}', session_id: 'stand-in' }))`,
  `setTimeout(() => console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'ok', total_cost_usd: 0 })), 50)`,
].join(';')
let failToPrepare: string | null = null
const adapter = claudeProviderAdapter as any
adapter.getAvailability = async () => ({ available: true, availability: 'available', checked: Date.now() })
adapter.buildLaunch = async (context: any) => {
  if (failToPrepare) throw new Error(failToPrepare)
  return { command: process.execPath, args: ['-e', standIn], cwd: context.cwd, env: context.env, cliVersion: '0.0.0-stand-in' }
}

let passed = 0
async function check(name: string, fn: () => Promise<void> | void): Promise<void> {
  try { await fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

type LoggedEvent = { event: string; runId: string; status?: string; note?: string; modelId?: string; runRoot?: string; swarm?: string }
function logged(runId: string): LoggedEvent[] {
  let raw = ''
  try { raw = fs.readFileSync(ACTIVITY_LOG_PATH, 'utf8') } catch { /* nothing logged yet */ }
  return raw.split('\n').filter(Boolean).map((line) => JSON.parse(line) as LoggedEvent).filter((row) => row.runId === runId)
}

async function runToEnd(params: Record<string, unknown>): Promise<{ runId: string; rows: LoggedEvent[] }> {
  const { runId } = await launch({ provider: 'claude', user: 'test', userVia: 'local', ...params } as any)
  const deadline = Date.now() + 60_000
  while (getRun(runId)?.endedAt === undefined) {
    if (Date.now() > deadline) throw new Error(`run ${runId} did not end within 60 seconds`)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  return { runId, rows: logged(runId) }
}

function assertProviderStarted(rows: LoggedEvent[], runRoot: string | RegExp): void {
  const finished = rows.find((row) => row.event === 'finished')
  const launched = rows.find((row) => row.event === 'launched')
  assert.ok(launched, `the provider never started: ${finished?.note ?? 'no reason saved'}`)
  if (typeof runRoot === 'string') assert.equal(launched.runRoot, runRoot)
  else assert.match(String(launched.runRoot), runRoot)
  assert.equal(finished?.modelId, STAND_IN_MODEL, 'the run must have read the provider through the spawn gate')
}

// ---- the gate's own contract, for every swarm the engine can discover ----

const swarms = listSwarms(true)
const sampleSubject = (placeholder: string) => (placeholder === 'SIG_ID' ? 'SIG-20270102-0a1b2c3d' : 'COCOA')
const everyRunRoot = new Set<string>(['analyses/ACME_2027-01-02', 'analyses/BRK.B_2027-01-02', 'screener/ledger/conviction/runs/CHK-0a1b2c3d-01'])
for (const swarm of swarms) {
  everyRunRoot.add(swarm.runRootTemplate.replace(`{${swarm.placeholder}}`, sampleSubject(swarm.placeholder)).replace('{DATE}', '2027-01-02'))
  if (swarm.inboxRoot) everyRunRoot.add(swarm.inboxRoot)
  if (swarm.ledgerRoot) everyRunRoot.add(swarm.ledgerRoot)
}

await check('the real manifests are in play: commodity and screener are discovered beside research', () => {
  const ids = swarms.map((swarm) => swarm.id)
  for (const id of ['research', 'commodity', 'screener']) assert.ok(ids.includes(id), `${id} swarm was not discovered`)
})

await check('the spawn gate accepts the run folder of every discovered swarm', () => {
  const identity = {
    requestId: '11111111-1111-4111-8111-111111111111', runId: '22222222-2222-4222-8222-222222222222',
    attemptId: 'attempt', providerAttemptId: '33333333-3333-4333-8333-333333333333',
    commandDigest: `sha256:${'a'.repeat(64)}`,
  }
  for (const runRoot of everyRunRoot) {
    assert.equal(isProviderSpawnRunRoot(runRoot), true, `${runRoot} must be a valid run folder`)
    const gate = createProviderSpawnGate({ ...identity, runRoot }, state)
    removeProviderSpawnGate(gate.gateId, state)
  }
})

await check('the spawn gate still refuses a folder that is not one canonical place inside the repository', () => {
  const unsafe = ['', 'analyses', '/etc/passwd', '/analyses/ACME_2027-01-02', 'analyses/../../etc', '../analyses/ACME_2027-01-02',
    'analyses/./ACME_2027-01-02', 'analyses//ACME_2027-01-02', 'analyses/ACME_2027-01-02/', 'analyses\\ACME_2027-01-02',
    'analyses/ACME 2027-01-02', 'analyses/ACME_2027-01-02\n', `analyses/${'A'.repeat(500)}`, Array(14).fill('a').join('/')]
  for (const runRoot of unsafe) {
    assert.equal(isProviderSpawnRunRoot(runRoot), false, `${JSON.stringify(runRoot)} must be refused`)
    assert.throws(() => createProviderSpawnGate({
      requestId: '11111111-1111-4111-8111-111111111111', runId: '22222222-2222-4222-8222-222222222222',
      attemptId: 'attempt', providerAttemptId: '33333333-3333-4333-8333-333333333333',
      runRoot, commandDigest: `sha256:${'a'.repeat(64)}`,
    }, state), /invalid provider spawn gate identity/)
  }
  for (const notText of [undefined, null, 7, {}, ['analyses', 'ACME']]) assert.equal(isProviderSpawnRunRoot(notText), false)
})

// ---- the real launch path, one run per kind of folder ----

await check('a full commodity run starts its provider (the COCOA run that failed after 3 seconds)', async () => {
  const { rows } = await runToEnd({ kind: 'full', swarm: 'commodity', ticker: 'COCOA' })
  assertProviderStarted(rows, 'commodity/runs/COCOA')
})

await check('a single commodity module starts its provider', async () => {
  const { rows } = await runToEnd({ kind: 'module', swarm: 'commodity', ticker: 'COCOA', module: 'market-structure' })
  assertProviderStarted(rows, 'commodity/runs/COCOA')
})

await check('a screener market sweep starts its provider', async () => {
  const { rows } = await runToEnd({ kind: 'sweep' })
  assertProviderStarted(rows, 'screener/inbox')
})

await check('a new screener signal starts its provider', async () => {
  const { rows } = await runToEnd({ kind: 'signal', intake: { headline: 'Cocoa grinders cut output after the price shock' } })
  assertProviderStarted(rows, /^screener\/runs\/SIG-\d{8}-[a-f0-9]{8}$/)
})

await check('a run that cannot start keeps its reason in the Runs list, in every swarm', async () => {
  failToPrepare = 'the stand-in provider could not be prepared'
  try {
    for (const params of [{ kind: 'full', swarm: 'commodity', ticker: 'COCOA' }, { kind: 'sweep' }]) {
      const { rows } = await runToEnd(params)
      const finished = rows.find((row) => row.event === 'finished')
      assert.equal(finished?.status, 'error')
      assert.equal(rows.some((row) => row.event === 'launched'), false, 'no provider may start')
      assert.match(String(finished?.note), /the stand-in provider could not be prepared/,
        `a ${params.kind} run that failed before its provider started must save why`)
    }
  } finally {
    failToPrepare = null
  }
})

try { fs.rmSync(repo, { recursive: true, force: true }); fs.rmSync(state, { recursive: true, force: true }) } catch { /* best effort */ }
console.log(`\n${passed} checks passed`)
process.exit(process.exitCode ?? 0)
