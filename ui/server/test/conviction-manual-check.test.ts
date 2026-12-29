// "Check now": a person starts one tracked idea's due check by hand. Pins WHICH check may be started
// (the loop's own rule), that a click and the loop can never check one idea twice at once, that the
// loop's switch and daily cap do not gate a person's click, and that the route claims before it launches.
// No run is ever started here: the launcher is a stand-in. Run: npx tsx test/conviction-manual-check.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'manual-check-repo-'))
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'manual-check-state-'))
process.env.ENGINE_REPO_ROOT = repo
process.env.ENGINE_STATE_DIR = state
delete process.env.CONVICTION_LOOP_ENABLED // the loop is off, as it is by default

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)
const thesis = (k: string) => `THS-SIG-20260610-${k.repeat(8)}-v1`
const chk = (k: string, n: number) => `CHK-${k.repeat(8)}-0${n}`
const row = (k: string, n: number, due: string | null, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ checkpoint_id: chk(k, n), thesis_id: thesis(k), due_at: due, status: 'scheduled', metric_name: `metric ${k}${n}`, ...extra })

const conv = path.join(repo, 'screener', 'ledger', 'conviction')
fs.mkdirSync(path.join(conv, 'conviction_state'), { recursive: true })
fs.mkdirSync(path.join(repo, 'screener', 'ledger', 'theses'), { recursive: true })
fs.writeFileSync(path.join(conv, 'checkpoints.ndjson'), [
  row('a', 2, day(-5)), row('a', 1, day(-40)), row('a', 3, day(10)), // a: two are due, the earlier one is next
  row('b', 1, day(0)), //                                              b: due today counts as due
  row('c', 1, day(1)), //                                              c: tomorrow is not due
  row('d', 1, day(-3)), row('d', 2, day(5)), //                        d: the due one already has a result
  row('e', 1, day(-10)), //                                            e: the idea was closed
  row('f', 1, null), //                                                f: no date, nothing to be late for
].join('\n') + '\n')
fs.writeFileSync(path.join(conv, 'conviction.ndjson'),
  JSON.stringify({ row_type: 'validation_result', verdict: 'confirmed', checkpoint_id: chk('d', 1), thesis_id: thesis('d') }) + '\n')
fs.writeFileSync(path.join(conv, 'conviction_state', `${thesis('e')}.json`), JSON.stringify({ thesis_id: thesis('e'), archived: true }))
// b names who wrote it, so the automatic loop is able to check it too
fs.writeFileSync(path.join(repo, 'screener', 'ledger', 'theses', `${thesis('b')}.json`), JSON.stringify({
  execution_provenance: { decision_author: { provider: 'claude', model: 'opus', reasoning_level: 'high' }, profile_key: 'k' },
}))

const { claimManualCheck, dueCheckpoints, manualChecks, setTrackedConvictionLauncher, spawnValidate } =
  await import('../src/conviction-dispatch')

let passed = 0
function check(name: string, fn: () => void): void {
  try { fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}
const offered = () => manualChecks().filter((c) => !c.running).map((c) => c.checkpointId).sort()
const running = () => manualChecks().filter((c) => c.running).map((c) => c.checkpointId).sort()
const refused = (k: string, n: number) => {
  const claim = claimManualCheck(thesis(k), chk(k, n))
  assert.equal(claim.ok, false)
  return claim.ok ? '' : claim.code
}

check('one check per idea is offered: the earliest whose date has arrived and that has no result', () => {
  assert.deepEqual(dueCheckpoints().map((c) => c.checkpointId).sort(), [chk('a', 1), chk('b', 1)])
  assert.deepEqual(offered(), [chk('a', 1), chk('b', 1)])
})

check('a press is refused, with the reason, for anything else', () => {
  assert.equal(refused('a', 2), 'check_moved', 'a later check of the same idea cannot jump the queue')
  assert.equal(refused('c', 1), 'no_due_check', 'a check that is not due yet')
  assert.equal(refused('d', 1), 'no_due_check', 'a check that already has a result')
  assert.equal(refused('e', 1), 'no_due_check', 'an idea that was closed')
  assert.equal(refused('f', 1), 'no_due_check', 'a check with no date')
  assert.equal(refused('z', 1), 'no_due_check', 'an idea that does not exist')
  assert.deepEqual(offered(), [chk('a', 1), chk('b', 1)], 'a refusal holds nothing')
})

check('one idea is never checked twice at once, and the claim is given back when the run ends', () => {
  const first = claimManualCheck(thesis('a'), chk('a', 1))
  assert.equal(first.ok, true)
  assert.deepEqual(offered(), [chk('b', 1)], 'the idea is no longer offered while its check runs')
  assert.deepEqual(running(), [chk('a', 1)], 'and the page is told one is running for it')
  assert.equal(refused('a', 1), 'check_running')
  if (!first.ok) return
  assert.deepEqual([first.thesisId, first.checkpointId], [thesis('a'), chk('a', 1)], 'the claim names the check by the ledger’s ids')
  first.release()
  assert.deepEqual(offered(), [chk('a', 1), chk('b', 1)])
  const second = claimManualCheck(thesis('a'), chk('a', 1))
  assert.equal(second.ok, true)
  first.release() // a late second release of the old claim must not free the new one
  assert.equal(refused('a', 1), 'check_running')
  if (second.ok) second.release()
})

check('a click and the automatic loop share one guard, in both directions', () => {
  const started: string[] = []
  let end: (() => void) | undefined
  setTrackedConvictionLauncher(async ({ checkpointId, onTerminal }) => { started.push(checkpointId); end = () => onTerminal('done') })
  try {
    const mine = claimManualCheck(thesis('b'), chk('b', 1))
    assert.equal(mine.ok, true)
    assert.equal(spawnValidate(thesis('b'), chk('b', 1), 'due'), false, 'the loop holds off while a person’s check runs')
    assert.deepEqual(started, [])
    if (mine.ok) mine.release()

    assert.equal(spawnValidate(thesis('b'), chk('b', 1), 'due'), true)
    assert.deepEqual(started, [chk('b', 1)])
    assert.equal(refused('b', 1), 'check_running', 'a person cannot start what the loop is already running')
    assert.deepEqual(offered(), [chk('a', 1)])
    assert.deepEqual(running(), [chk('b', 1)], 'a check the loop started shows as running too')
    end?.()
    assert.deepEqual(offered(), [chk('a', 1), chk('b', 1)])
    assert.deepEqual(running(), [])
  } finally {
    setTrackedConvictionLauncher(null)
  }
})

check('the loop’s daily cap bounds unattended checks only, never a person’s own click', () => {
  fs.mkdirSync(state, { recursive: true })
  fs.writeFileSync(path.join(state, 'conviction-dispatch.json'), JSON.stringify({ date: new Date().toISOString().slice(0, 10), fired: 999 }))
  let calls = 0
  setTrackedConvictionLauncher(async () => { calls += 1 })
  try {
    assert.equal(spawnValidate(thesis('b'), chk('b', 1), 'due'), false, 'the loop is at its cap')
    assert.equal(calls, 0)
    const mine = claimManualCheck(thesis('b'), chk('b', 1))
    assert.equal(mine.ok, true)
    if (mine.ok) mine.release()
  } finally {
    setTrackedConvictionLauncher(null)
    fs.rmSync(path.join(state, 'conviction-dispatch.json'), { force: true })
  }
})

// The HTTP boundary, read as text: importing server.ts would listen on a real port and start schedulers.
const server = fs.readFileSync(path.join(here, '..', 'src', 'server.ts'), 'utf8')
const screener = fs.readFileSync(path.join(here, '..', 'src', 'screener.ts'), 'utf8')
const start = server.indexOf("app.post('/api/screener/conviction/:id/check'")
const route = server.slice(start, server.indexOf('\n})\n', start))

check('the route claims before it launches, launches what the person chose, and gives the claim back', () => {
  assert.ok(start >= 0, 'the route exists')
  const claim = route.indexOf('claimManualCheck(thesisId, parsed.data.checkpointId)')
  const refusal = route.indexOf('if (!claim.ok) return reply.code(409)')
  const launch = route.indexOf('await launch({')
  assert.ok(claim >= 0 && claim < refusal && refusal < launch, 'claim, then refuse, then launch')
  assert.match(route, /kind: 'conviction', thesisId: claim\.thesisId, checkpointId: claim\.checkpointId/,
    'the run is started with the ledger’s ids for the claimed check, not with the request’s strings')
  assert.doesNotMatch(route.slice(launch), /(?<![.\w])thesisId,|checkpointId: parsed/, 'no id from the request reaches the launcher')
  assert.match(route, /provider: parsed\.data\.provider, reasoningLevel: parsed\.data\.reasoningLevel, model: parsed\.data\.model/)
  assert.match(route, /expectedProfileKey: parsed\.data\.expectedProfileKey/)
  assert.match(route, /user, userVia, onTerminal: \(\) => claim\.release\(\)/, 'the claim ends with the run, under the person’s name')
  assert.ok(route.indexOf('claim.release()', route.indexOf('} catch')) > launch, 'a launch that was never admitted frees the idea')
  assert.doesNotMatch(route, /user: 'auto'/)
})

check('the board tells the page which checks can be started, from the same rule', () => {
  assert.match(screener, /return \{ \.\.\.board, live, resumable, dueChecks: manualChecks\(\) \}/)
})

fs.rmSync(repo, { recursive: true, force: true })
fs.rmSync(state, { recursive: true, force: true })
console.log(`\n${passed} conviction-manual-check checks passed`)
