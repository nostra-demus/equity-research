// What the stage shows (lib/researchView.ts). The cases that matter are the ones that went wrong before:
// a list becoming the next landing page, and a browser without WebGL throwing people out of a view that
// needs none. Run: npx tsx src/lib/researchView.test.ts
import assert from 'node:assert/strict'
import { coerceViewForWebgl, effectiveResearchView, isResearchView, isRunView, storedRunView, type ResearchView } from './researchView'

let passed = 0
function check(name: string, fn: () => void): void {
  try { fn(); passed++; console.log('  ok ', name) } catch (e) { console.error('  FAIL', name); console.error('   ', e); process.exitCode = 1 }
}
const ALL: ResearchView[] = ['answer', 'constellation', 'globe', 'watchlist', 'portfolio', 'tasks']
const research = { isResearch: true, hasAnswer: true, runView: 'constellation' as const }

check('flat or globe is remembered, and nothing else is', () => {
  assert.equal(storedRunView('globe'), 'globe')
  for (const other of ['constellation', 'answer', 'watchlist', 'portfolio', 'tasks', null, undefined, '', 'GLOBE', 42, {}]) {
    assert.equal(storedRunView(other), 'constellation', String(other))
  }
  assert.deepEqual(ALL.filter(isRunView), ['constellation', 'globe'])
})

check('every view is known by name, and junk is not', () => {
  assert.ok(ALL.every(isResearchView))
  for (const junk of [null, undefined, 'ANSWER', 'run', 3]) assert.equal(isResearchView(junk), false)
})

check('no WebGL takes away the globe, and only the globe', () => {
  assert.equal(coerceViewForWebgl('globe', false), 'constellation')
  for (const view of ALL.filter((v) => v !== 'globe')) assert.equal(coerceViewForWebgl(view, false), view)
  for (const view of ALL) assert.equal(coerceViewForWebgl(view, true), view)
})

check('a finished call opens on its answer', () => {
  assert.equal(effectiveResearchView('answer', research), 'answer')
  assert.equal(effectiveResearchView('answer', { ...research, isResearch: false }), 'answer', 'a commodity call too')
})

check('without an answer the map of checks shows, flat or globe as last chosen', () => {
  assert.equal(effectiveResearchView('answer', { ...research, hasAnswer: false }), 'constellation')
  assert.equal(effectiveResearchView('answer', { ...research, hasAnswer: false, runView: 'globe' }), 'globe')
  for (const view of ALL.filter((v) => v !== 'answer')) {
    assert.equal(effectiveResearchView(view, { ...research, hasAnswer: false }), view, 'every other view stands without one')
  }
})

check('a research list never leaves another swarm with an empty stage', () => {
  for (const view of ['watchlist', 'portfolio', 'tasks'] as const) {
    assert.equal(effectiveResearchView(view, research), view)
    assert.equal(effectiveResearchView(view, { ...research, isResearch: false }), 'answer')
    assert.equal(effectiveResearchView(view, { isResearch: false, hasAnswer: false, runView: 'globe' }), 'globe')
  }
})

console.log(`\nresearchView.test.ts: ${passed} passed`)
