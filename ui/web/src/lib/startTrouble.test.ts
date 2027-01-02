// The engine checks by itself that a run can start and serves what it found on /api/health
// (ui/server/src/start-check.ts). The Status menu says the one thing worth saying, with the real reason.
// Run: npx tsx src/lib/startTrouble.test.ts
import assert from 'node:assert/strict'
import { upkeepNote } from '../components/EngineStatus'
import { readStartTrouble, startTroubleNote } from './startTrouble'

const healthy = { state: 'passed', undoUpdate: false, at: '2027-01-02T06:17:30.000Z', cases: 10, providers: {
  claude: { ready: 'yes', readyAt: '2027-01-02T10:00:00.000Z', readySince: '2027-01-02T06:20:00.000Z', signIn: 'yes', closed: false },
  codex: { ready: 'yes', readyAt: '2027-01-02T10:00:00.000Z', readySince: '2027-01-02T06:20:00.000Z', signIn: 'unknown', closed: false },
} }

// Nothing to say: all well, an engine from before this check, a rehearsal still running or never taken, a
// check that could not conclude, or a body that is not what was expected.
for (const quiet of [healthy, undefined, null, 'x', {}, { state: 'running', providers: {} }, { state: 'off', providers: {} }, { state: 'unknown', reason: 'cut off', providers: {} },
  { ...healthy, providers: { codex: { ready: 'unknown', readyReason: 'The check was cut off.', closed: false } } }, { state: 'passed', providers: 'x' }]) {
  assert.equal(readStartTrouble(quiet), null)
}
assert.equal(startTroubleNote(null), null)

// The rehearsal after a restart failed: the engine's own reason, once, with one full stop.
const rehearsal = readStartTrouble({ ...healthy, state: 'failed', reason: 'commodity full on claude: invalid provider spawn gate identity.' })
assert.deepEqual(rehearsal, { kind: 'rehearsal', reason: 'commodity full on claude: invalid provider spawn gate identity' })
assert.deepEqual(startTroubleNote(rehearsal), {
  pill: 'Live · runs can’t start',
  body: 'A run could not start when the app tested itself after its last restart. commodity full on claude: invalid provider spawn gate identity.',
})

// A provider that cannot run: which one, since when, and why.
const since = '2027-01-02T09:00:00.000Z'
const notReady = readStartTrouble({ ...healthy, providers: { ...healthy.providers, codex: { ready: 'no', readyReason: 'No model Codex offers can run here.', readySince: since, closed: false } } })
assert.deepEqual(notReady, { kind: 'provider', provider: 'codex', reason: 'No model Codex offers can run here', since })
const notReadyNote = startTroubleNote(notReady)!
assert.equal(notReadyNote.pill, 'Live · Codex can’t run')
assert.match(notReadyNote.body, /^Codex has not been able to run since .+\. No model Codex offers can run here\.$/)
// A sign-in that refused a real test message, which the computer's own checks cannot see.
const refused = readStartTrouble({ ...healthy, providers: { ...healthy.providers, claude: { ready: 'yes', signIn: 'no', signInReason: 'Invalid bearer token', signInAt: since, closed: true } } })
assert.deepEqual(refused, { kind: 'provider', provider: 'claude', reason: 'Invalid bearer token', since })
assert.equal(startTroubleNote(refused)!.pill, 'Live · Claude can’t run')
// One refusal has closed nothing yet, so it is not announced.
assert.equal(readStartTrouble({ ...healthy, providers: { claude: { ready: 'yes', signIn: 'no', signInReason: 'Overloaded', closed: false } } }), null)

// A run that never reached its provider.
const start = readStartTrouble({ ...healthy, failedStart: { at: since, provider: 'claude', what: 'commodity full COCOA', reason: 'invalid provider spawn gate identity' } })
assert.deepEqual(start, { kind: 'start', provider: 'claude', what: 'commodity full COCOA', reason: 'invalid provider spawn gate identity', at: since })
const startNote = startTroubleNote(start)!
assert.equal(startNote.pill, 'Live · a run could not start')
assert.match(startNote.body, /^A run on Claude could not start at .+ \(commodity full COCOA\)\. invalid provider spawn gate identity\.$/)

// What wins when more than one is true: the rehearsal, then a provider, then one failed start.
assert.equal(readStartTrouble({ ...healthy, state: 'failed', reason: 'x', failedStart: { at: since, provider: 'claude', what: 'w', reason: 'r' },
  providers: { codex: { ready: 'no', readyReason: 'y', readySince: since } } })?.kind, 'rehearsal')
assert.equal(readStartTrouble({ ...healthy, failedStart: { at: since, provider: 'claude', what: 'w', reason: 'r' },
  providers: { codex: { ready: 'no', readyReason: 'y', readySince: since } } })?.kind, 'provider')

// In the Status menu it outranks a stuck update and an old price series, and it is silent while the engine
// is offline or updating, which speak for themselves.
const lag = { targetSha: 'a', deployedSha: 'b', pendingSince: Date.now() - 60 * 60_000, checkedAt: Date.now(), reason: 'build_failed' } as any
assert.equal(upkeepNote({ health: 'online', deploymentLag: lag, marketFeed: null, startTrouble: rehearsal })?.pill, 'Live · runs can’t start')
assert.equal(upkeepNote({ health: 'online', deploymentLag: lag, marketFeed: null, startTrouble: null })?.pill, 'Live · update failed')
assert.equal(upkeepNote({ health: 'online', deploymentLag: null, marketFeed: null })?.pill, undefined)
assert.equal(upkeepNote({ health: 'engine-offline', deploymentLag: null, marketFeed: null, startTrouble: rehearsal }), null)
assert.equal(upkeepNote({ health: 'updating', deploymentLag: null, marketFeed: null, startTrouble: rehearsal }), null)

console.log('start trouble: the Status menu names what stopped a run from starting, with the real reason') // eslint-disable-line no-console
