// The path of a saved event check: every way a real run has ended, plus the cases the server's own
// deriveSignalState test pins (ui/server/test/screener-derive-state-integrity.test.ts). The two must agree,
// because the stage and the run menu describe the same run.
import assert from 'node:assert/strict'
import { stageName } from './plain'
import { buildRunPath, isTerminalRoute, runFactsOf, type PathModule, type RunFacts } from './runPath'

// The pipeline as the server discovers it. The fourth step names itself; the others use the plain table.
const PIPELINE = [
  { name: 'signal-gate' }, { name: 'thesis-structure' }, { name: 'edge-definition' },
  { name: 'thesis-integrity', label: 'stress test' }, { name: 'candidate-surfacing' },
]
type Calls = Record<string, string>
/** A saved run: the steps that finished, each with its own routing call. */
function run(calls: Calls, started: string[] = []) {
  const modules: PathModule[] = PIPELINE.map((m) => ({
    name: m.name, label: stageName(m), reportKey: m.name in calls ? `${m.name}/99_${m.name}-synthesis` : null,
    ran: m.name in calls, started: m.name in calls || started.includes(m.name),
    agents: [`screener-${m.name}-check`, `screener-${m.name}-synthesis`],
  }))
  const routed = Object.fromEntries(Object.entries(calls).map(([mod, route]) => [mod, { route, terminal: isTerminalRoute(route) }]))
  return { modules, routed }
}
const facts = (over: Partial<RunFacts>): RunFacts => ({
  gateRoute: 'PROMOTE', thesisStatus: null, thesisLocked: false, hasCandidates: false, candidateCount: null,
  edgeScore: null, materiality: null, headline: null, review: null, ...over,
})
const path = (calls: Calls, f: RunFacts | null, started: string[] = []) => {
  const { modules, routed } = run(calls, started)
  return buildRunPath(modules, routed, f)
}
const states = (p: ReturnType<typeof path>) => p.steps.map((s) => s.state)
const notes = (p: ReturnType<typeof path>) => p.steps.map((s) => s.note)

let passed = 0
function check(name: string, fn: () => void) {
  try { fn(); passed++ } catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

// ---- the defect this exists for: an idea rejected AFTER it was locked ----
const GRAB_NOTE = 'The one test built to prove this idea wrong asks for a bigger, faster slowdown than the company has ever shown.'
const GRAB_CALLS = { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'thesis-integrity': 'watchlist_integrity_broken' }
const GRAB_FACTS = facts({
  thesisStatus: 'provisional', thesisLocked: true, edgeScore: 67, materiality: 86,
  review: { routing: 'watchlist_integrity_broken', verdict: 'Thesis broken', note: GRAB_NOTE, reviewer: 'screener-thesis-integrity-synthesis' },
})

check('an idea the stress test broke ends at that step, is called rejected, and gives the review\'s own sentence', () => {
  const p = path(GRAB_CALLS, GRAB_FACTS)
  assert.equal(p.kind, 'rejected')
  assert.equal(p.chip, 'Rejected in the stress test')
  assert.deepEqual(states(p), ['passed', 'passed', 'passed', 'broke', 'unreached'])
  assert.deepEqual(notes(p), ['Passed', 'Passed', 'Passed, 67 out of 100', 'The idea broke here', 'Not reached'])
  assert.equal(p.stop?.module, 'thesis-integrity')
  assert.equal(p.stop?.label, 'stress test')
  assert.deepEqual(p.why, { title: 'Why it broke', text: GRAB_NOTE, fromReview: true })
  // The saved status still says "provisional" (early idea). The exit that is lit must be the one it took.
  assert.equal(p.exitRoute, 'watchlist_integrity_broken')
})

check('without the review (an older server, or a review with no plain sentence) the reason falls back to plain words, never a guess', () => {
  for (const review of [null, { routing: 'watchlist_integrity_broken', verdict: 'Thesis broken', note: null, reviewer: null }]) {
    const p = path(GRAB_CALLS, { ...GRAB_FACTS, review })
    assert.equal(p.chip, 'Rejected in the stress test')
    assert.deepEqual(p.why, { title: 'Why it broke', text: 'The idea broke under its own stress test.', fromReview: false })
  }
  // A review that says something ELSE than where the run stopped is not this stop's reason.
  const other = path(GRAB_CALLS, { ...GRAB_FACTS, review: { routing: 'Proceed', verdict: 'Survives', note: 'It held.', reviewer: null } })
  assert.equal(other.why?.fromReview, false)
})

check('a downgrade is a rejection too, in its own words', () => {
  const p = path({ ...GRAB_CALLS, 'thesis-integrity': 'watchlist_integrity_downgrade' }, { ...GRAB_FACTS, review: { reviewer: null, routing: 'watchlist_integrity_downgrade', verdict: 'Does not survive — downgrade', note: 'Two of its three legs did not hold.' } })
  assert.equal(p.chip, 'Rejected in the stress test')
  assert.equal(p.steps[3].note, 'The idea did not hold up')
  assert.deepEqual(p.why, { title: 'Why it did not hold up', text: 'Two of its three legs did not hold.', fromReview: true })
})

check('a review re-run that rejects an idea AFTER companies were picked ends the path at the review', () => {
  const p = path({ ...GRAB_CALLS, 'candidate-surfacing': 'provisional' }, { ...GRAB_FACTS, hasCandidates: true, candidateCount: 4 })
  assert.equal(p.kind, 'rejected')
  assert.deepEqual(states(p), ['passed', 'passed', 'passed', 'broke', 'unreached'])
  assert.equal(p.steps[4].note, 'Done before this')
})

// ---- the other endings in the saved runs ----
check('a run that went all the way: every step passed, the idea\'s score and the picks are on their own steps', () => {
  const p = path(
    { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'thesis-integrity': 'Proceed', 'candidate-surfacing': 'provisional (restated)' },
    facts({ thesisStatus: 'provisional', thesisLocked: true, hasCandidates: true, candidateCount: 4, edgeScore: 79 }),
  )
  assert.equal(p.kind, 'backed')
  assert.equal(p.chip, 'Early idea')
  assert.deepEqual(notes(p), ['Passed', 'Passed', 'Passed, 79 out of 100', 'Passed', '4 companies picked'])
  assert.equal(p.stop, null)
  assert.equal(p.why, null)
  assert.equal(p.exitRoute, null) // the saved status is right: it keeps lighting the exit
  const one = path({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'full_machine', 'thesis-integrity': 'Proceed', 'candidate-surfacing': 'full_machine' }, facts({ thesisStatus: 'full_machine', thesisLocked: true, hasCandidates: true, candidateCount: 1, edgeScore: 88 }))
  assert.equal(one.chip, 'Strong idea')
  assert.equal(one.steps[4].note, '1 company picked')
})

check('an older finished run with no stress-test report says exactly that for the step, and is still a finished run', () => {
  const p = path(
    { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'candidate-surfacing': 'provisional' },
    facts({ thesisStatus: 'provisional', thesisLocked: true, hasCandidates: true, candidateCount: 6, edgeScore: 74 }),
  )
  assert.equal(p.kind, 'backed')
  assert.deepEqual(states(p), ['passed', 'passed', 'passed', 'unreached', 'passed'])
  assert.equal(p.steps[3].note, 'Not run in this check')
  // Some of the step's checks saved output but its report did not: that is a different fact, said as it is.
  const half = path(
    { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'candidate-surfacing': 'provisional' },
    facts({ thesisStatus: 'provisional', thesisLocked: true, hasCandidates: true, candidateCount: 6, edgeScore: 74 }),
    ['thesis-integrity'],
  )
  assert.equal(half.steps[3].note, 'No report saved')
  assert.equal(half.steps[3].state, 'unreached')
})

check('no edge: stopped where the idea was scored, with the score and the plain reason', () => {
  const p = path({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'watchlist_no_edge' }, facts({ thesisStatus: 'watchlist_no_edge', thesisLocked: true, edgeScore: 35 }))
  assert.equal(p.kind, 'rejected')
  assert.equal(p.chip, 'Rejected at “Is it mispriced?”')
  assert.deepEqual(notes(p), ['Passed', 'Passed', 'Scored 35 out of 100', 'Not reached', 'Not reached'])
  assert.deepEqual(p.why, { title: 'Why it stopped here', text: 'The market likely knows this already.', fromReview: false })
  assert.equal(p.exitRoute, 'watchlist_no_edge')
})

check('stopped while the idea was being built (not locked): rejected at that step', () => {
  const p = path({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'watchlist_no_source' }, facts({ thesisStatus: 'watchlist_no_source' }))
  assert.equal(p.kind, 'rejected')
  assert.equal(p.chip, 'Rejected at “Build the idea”')
  assert.deepEqual(states(p), ['passed', 'broke', 'unreached', 'unreached', 'unreached'])
  assert.equal(p.steps[1].note, 'Stopped here')
  assert.equal(p.why?.text, 'Source not on the trusted list.')
})

check('set aside at the first gate: held, not rejected, with the score stated as a score', () => {
  const park = path({ 'signal-gate': 'PARK' }, facts({ gateRoute: 'PARK', materiality: 45 }))
  assert.equal(park.kind, 'held')
  assert.equal(park.chip, 'Set aside for now')
  assert.deepEqual(states(park), ['held', 'unreached', 'unreached', 'unreached', 'unreached'])
  assert.deepEqual(park.why, { title: 'How it scored', text: '45 out of 100 for how much this news matters.', fromReview: false })
  assert.equal(park.exitRoute, null) // set aside is not on the watchlist: no exit is lit
  const log = path({ 'signal-gate': 'LOG' }, facts({ gateRoute: 'LOG' }))
  assert.equal(log.chip, 'Noted, no action')
  assert.equal(log.why, null) // no score saved: nothing to add to what the header already says
})

check('a hold a person overrode and ran past is spent: the run is judged by what came after', () => {
  // ran to the end
  const done = path(
    { 'signal-gate': 'LOG', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'candidate-surfacing': 'provisional' },
    facts({ gateRoute: 'LOG', thesisStatus: 'provisional', thesisLocked: true, hasCandidates: true, candidateCount: 3, edgeScore: 61 }),
  )
  assert.equal(done.kind, 'backed')
  assert.equal(done.steps[0].state, 'passed')
  assert.equal(done.steps[0].note, 'Held, then overridden')
  // interrupted before the end: still continuable
  const cut = path({ 'signal-gate': 'LOG', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional' }, facts({ gateRoute: 'LOG', thesisStatus: 'provisional', thesisLocked: true, edgeScore: 61 }))
  assert.equal(cut.kind, 'partial')
  // overridden, then turned down later, before the idea was locked: the later step is where it ends
  const later = path({ 'signal-gate': 'PARK', 'thesis-structure': 'watchlist_no_world_change' }, facts({ gateRoute: 'PARK', thesisStatus: 'watchlist_no_world_change' }))
  assert.equal(later.kind, 'rejected')
  assert.equal(later.stop?.module, 'thesis-structure')
  assert.equal(later.steps[0].note, 'Held, then overridden')
})

check('stopped partway: the finished steps passed, the rest are still to do', () => {
  const p = path({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'thesis-integrity': 'Proceed' }, facts({ thesisStatus: 'provisional', thesisLocked: true, edgeScore: 70 }))
  assert.equal(p.kind, 'partial')
  assert.equal(p.chip, 'Stopped partway')
  assert.deepEqual(states(p), ['passed', 'passed', 'passed', 'passed', 'todo'])
  assert.equal(p.steps[4].note, 'Not run yet')
  const mid = path({ 'signal-gate': 'PROMOTE' }, facts({}), ['thesis-structure'])
  assert.deepEqual(notes(mid), ['Passed', 'Stopped partway', 'Not run yet', 'Not run yet', 'Not run yet'])
})

check('a terminal saved status with no step carrying the call still ends the path, at the last step that ran', () => {
  const { modules } = run({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'x' })
  const p = buildRunPath(modules, { 'signal-gate': { route: 'PROMOTE', terminal: false }, 'thesis-structure': { route: 'Proceed', terminal: false } }, facts({ thesisStatus: 'watchlist_no_edge', thesisLocked: true }))
  assert.equal(p.kind, 'rejected')
  assert.equal(p.stop?.module, 'edge-definition')
  assert.equal(p.why?.text, 'The market likely knows this already.')
})

check('the static showcase reads no step calls at all: the saved facts alone still give the right ending', () => {
  const bare = (ran: string[], f: RunFacts) => {
    const { modules } = run(Object.fromEntries(ran.map((m) => [m, 'x'])))
    return buildRunPath(modules, {}, f)
  }
  const broken = bare(['signal-gate', 'thesis-structure', 'edge-definition', 'thesis-integrity'], GRAB_FACTS)
  assert.equal(broken.chip, 'Rejected in the stress test')
  assert.equal(broken.stop?.module, 'thesis-integrity')
  assert.equal(broken.why?.text, GRAB_NOTE)
  assert.equal(broken.exitRoute, 'watchlist_integrity_broken')
  const parked = bare(['signal-gate'], facts({ gateRoute: 'PARK', materiality: 50 }))
  assert.equal(parked.kind, 'held')
  assert.equal(parked.stop?.module, 'signal-gate')
  // a hold that later steps ran past is spent here too
  const overridden = bare(['signal-gate', 'thesis-structure'], facts({ gateRoute: 'PARK' }))
  assert.equal(overridden.kind, 'partial')
  const finished = bare(['signal-gate', 'thesis-structure', 'edge-definition', 'candidate-surfacing'], facts({ gateRoute: 'LOG', thesisStatus: 'provisional', thesisLocked: true, hasCandidates: true, candidateCount: 2 }))
  assert.equal(finished.kind, 'backed')
})

check('a review re-run that rejects an idea after its companies were picked still ends the path at the review\'s own step', () => {
  const bare = (f: RunFacts) => buildRunPath(run(Object.fromEntries(PIPELINE.map((m) => [m.name, 'x']))).modules, {}, f)
  const picked = { ...GRAB_FACTS, hasCandidates: true, candidateCount: 5 }
  // The review names the check that wrote it, so its step is found without any step carrying a call.
  const p = bare(picked)
  assert.equal(p.kind, 'rejected')
  assert.equal(p.stop?.module, 'thesis-integrity')
  assert.deepEqual(states(p), ['passed', 'passed', 'passed', 'broke', 'unreached'])
  assert.equal(p.steps[4].note, 'Done before this') // the picks are stale, not the outcome
  assert.equal(p.why?.text, GRAB_NOTE)
  // An older server sends no reviewer, and a reviewer that is no check of this pipeline finds no step:
  // the path ends at the last step that ran, as before. Still rejected, never "early idea".
  for (const reviewer of [null, 'someone-else']) {
    const old = bare({ ...picked, review: { ...picked.review!, reviewer } })
    assert.equal(old.kind, 'rejected')
    assert.equal(old.chip, 'Rejected in the stress test')
    assert.equal(old.stop?.module, 'candidate-surfacing')
  }
  // A review that let the idea through is not a stop, whoever wrote it.
  const through = bare({ ...picked, review: { ...picked.review!, routing: 'Proceed' } })
  assert.equal(through.kind, 'backed')
})

check('nothing saved yet: no path at all', () => {
  assert.equal(path({}, null).kind, 'empty')
  assert.equal(path({}, facts({})).steps.length, 0)
})

check('with no facts at all the path still follows each step\'s own call', () => {
  const p = path(GRAB_CALLS, null)
  assert.equal(p.kind, 'rejected')
  assert.equal(p.chip, 'Rejected in the stress test')
  assert.equal(p.steps[2].note, 'Passed') // no score is known, so none is shown
  assert.equal(p.exitRoute, null) // no saved status was read, so there is no wrong light to correct
})

// ---- reading the server's saved-run answer ----
check('facts are matched positively: a missing or malformed field is "not known"', () => {
  assert.equal(runFactsOf(null), null)
  assert.equal(runFactsOf('nope'), null)
  const bare = runFactsOf({ modules: {}, runRoot: 'screener/runs/SIG-1' })!
  assert.deepEqual(bare, facts({ gateRoute: null }))
  const full = runFactsOf({
    signalPayload: { routing: 'PROMOTE', materiality_score: 86 },
    thesisRecord: { meta: { status: 'provisional', locked: true }, M0_6_6: { final_score: 67 } },
    candidates: { candidates: [{}, {}] },
    intake: { headline: '  Grab lifts forecasts  ' },
    integrityReview: { file: 'thesis_integrity_review.json', verdict: 'Thesis broken', routing: 'watchlist_integrity_broken', reviewed_at: '2026-08-05T00:00:00Z', confidence_note: GRAB_NOTE, reviewer: ' screener-thesis-integrity-synthesis ' },
  })!
  assert.deepEqual(full, {
    gateRoute: 'PROMOTE', thesisStatus: 'provisional', thesisLocked: true, hasCandidates: true, candidateCount: 2,
    edgeScore: 67, materiality: 86, headline: 'Grab lifts forecasts',
    review: { routing: 'watchlist_integrity_broken', verdict: 'Thesis broken', note: GRAB_NOTE, reviewer: 'screener-thesis-integrity-synthesis' },
  })
  // an older server sends no reviewer: not known, never guessed
  assert.equal(runFactsOf({ integrityReview: { routing: 'watchlist_integrity_broken', reviewer: 7 } })!.review!.reviewer, null)
  // wrong types never become facts
  const odd = runFactsOf({ signalPayload: { routing: 7, materiality_score: '86' }, thesisRecord: { meta: { status: '', locked: 'yes' }, M0_6_6: { final_score: 670 } }, integrityReview: { confidence_note: 'no routing' } })!
  assert.deepEqual(odd, facts({ gateRoute: null }))
})

check('a step\'s plain name: its own label first, then the table, then its slug in words', () => {
  assert.equal(stageName({ name: 'thesis-integrity', label: 'stress test' }), 'stress test')
  assert.equal(stageName({ name: 'thesis-integrity' }), 'thesis integrity') // an older server sends no label
  assert.equal(stageName({ name: 'thesis-integrity', label: '   ' }), 'thesis integrity')
  assert.equal(stageName({ name: 'signal-gate' }), 'first checks')
  assert.equal(stageName(null), '')
})

console.log(`runPath.test.ts: ${passed} checks passed`)
