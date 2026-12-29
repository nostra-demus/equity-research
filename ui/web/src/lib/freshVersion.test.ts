// When an open tab may replace itself with the newest version (lib/freshVersion.ts). The costly mistakes are
// reloading under someone's hands and never reloading at all. Run: npx tsx src/lib/freshVersion.test.ts
import assert from 'node:assert/strict'
import { GONE_MS, IDLE_MS, hasSomethingOpen, isBusy, isGoodMoment, isNewerVersion, takeSavedPlace } from './freshVersion'
import { useStore } from './store'

let passed = 0
function check(name: string, fn: () => void): void {
  try { fn(); passed++; console.log('  ok ', name) } catch (e) { console.error('  FAIL', name); console.error('   ', e); process.exitCode = 1 }
}

check('only two known, different versions make a tab old', () => {
  assert.equal(isNewerVersion('b', 'a'), true)
  assert.equal(isNewerVersion('a', 'a'), false)
  for (const [served, loaded] of [[null, 'a'], [undefined, 'a'], ['', 'a'], ['b', undefined], ['b', ''], [7, 'a']]) {
    assert.equal(isNewerVersion(served, loaded), false, `${served} / ${loaded}`)
  }
})

const fresh = useStore.getInitialState() as unknown as Record<string, unknown>

check('a cockpit with nothing open can reload; whatever the person opened holds it', () => {
  assert.equal(hasSomethingOpen(fresh), false)
  assert.equal(isBusy(fresh), false)
  assert.equal(hasSomethingOpen({ ...fresh, ideasOpen: true, calendarOpen: true, activityOpen: true }), false, 'these come back by themselves')
  for (const change of [{ openOutput: { title: 'x' } }, { chatOpen: true }, { someFuturePanelOpen: true }, { watchComposer: { open: true } }, { launchConfirm: {} }]) {
    assert.equal(hasSomethingOpen({ ...fresh, ...change }), true, JSON.stringify(change))
  }
  for (const key of ['uploading', 'chatStreaming', 'launchPending']) assert.equal(isBusy({ ...fresh, [key]: true }), true, key)
})

check('it waits for a moment nobody would notice', () => {
  const now = 10 * GONE_MS
  const using = { hidden: false, lastInputAt: now - 1_000, returnedAt: 0 }
  assert.equal(isGoodMoment(using, false, now), false, 'in use')
  assert.equal(isGoodMoment({ ...using, hidden: true }, false, now), true, 'another tab is in front')
  assert.equal(isGoodMoment({ ...using, lastInputAt: now - IDLE_MS }, false, now), true, 'untouched')
  assert.equal(isGoodMoment({ hidden: false, lastInputAt: now - 70_000, returnedAt: now - 500 }, false, now), true, 'just back')
  assert.equal(isGoodMoment({ hidden: false, lastInputAt: now - 100, returnedAt: now - 500 }, false, now), false, 'back and already clicking')
})

check('an open report outlasts a coffee break but not a night', () => {
  const now = 10 * GONE_MS
  assert.equal(isGoodMoment({ hidden: true, lastInputAt: now - IDLE_MS, returnedAt: 0 }, true, now), false)
  assert.equal(isGoodMoment({ hidden: true, lastInputAt: now - GONE_MS, returnedAt: 0 }, true, now), true)
})

check('the saved place is used once, only right after a reload, and junk is ignored', () => {
  const kept = new Map<string, string>()
  Object.assign(globalThis, { sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => { kept.delete(k) }, setItem: (k: string, v: string) => { kept.set(k, v) } } })
  const save = (v: unknown) => kept.set('nsw.reload.place', typeof v === 'string' ? v : JSON.stringify(v))
  const place = { swarm: 'screener', ticker: 'AMZN', tickerSwarm: 'research', runRoot: null, signal: 'SIG-1', view: 'portfolio', tab: { calendarOpen: true }, activityOpen: true }
  save({ ...place, at: 1_000 })
  assert.deepEqual(takeSavedPlace(2_000), place)
  assert.equal(takeSavedPlace(2_000), null, 'gone after one read')
  save({ swarm: 'research', at: 1_000 }); assert.equal(takeSavedPlace(120_000), null, 'an old one')
  for (const junk of ['{', 'null', '{}', '{"swarm":3,"at":1000}']) { save(junk); assert.equal(takeSavedPlace(2_000), null, junk) }
})

console.log(`\n${passed} passed${process.exitCode ? ', with FAILURES' : ''}`)
