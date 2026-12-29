// "Check now" from the page's side: the store action that starts one tracked idea's due check by hand.
// The engine is a stand-in, so no run is ever started. Run: npx tsx src/lib/ideasCheckNow.test.ts
import assert from 'node:assert/strict'
import { CODEX_EXECUTION_PROFILE } from './testProfiles'
import type { ScreenerBoard } from './types'

const previousEventSource = (globalThis as any).EventSource
const streams: string[] = []
class FakeEventSource {
  constructor(url: string) { streams.push(url) }
  addEventListener(): void {}
  close(): void {}
}
;(globalThis as any).EventSource = FakeEventSource

const { api } = await import('./api')
const { useStore } = await import('./store')

const THESIS = 'THS-SIG-20260620-e420a56a-v1'
const CHECK = 'CHK-e420a56a-01'
const CLAUDE_PROFILE = { key: 'claude:opus:default', parentModel: 'opus', parentReasoning: 'default' }
const ready = (provider: 'claude' | 'codex', profile: typeof CLAUDE_PROFILE) => ({
  provider, enabled: true, available: true, checked: true, status: 'available', profile, defaultProfileKey: profile.key,
  profiles: [{ key: profile.key, label: provider, description: '', model: profile.parentModel, reasoningLevel: profile.parentReasoning, executionProfile: profile }],
})
const emptyBoard = { generated_at: null, inbox: [], signals: [], theses: [], handoffs: [], ideas: [], counts: {}, resumable: [] } as unknown as ScreenerBoard
const original = { checkIdeaNow: api.checkIdeaNow, screenerBoard: api.screenerBoard, activeRuns: api.activeRuns }
const before = useStore.getState()

let asked: { thesisId: string; checkpointId: string; provider: string; profileKey?: string }[] = []
let boardReads = 0
const reset = (state: Record<string, unknown> = {}) => {
  asked = []
  boardReads = 0
  streams.length = 0
  useStore.setState({
    activeSwarm: 'screener', staticMode: false, health: 'online', toast: null, launchPending: null,
    activityOpen: false, workspaceView: 'report', scBoard: emptyBoard,
    runProvider: 'claude', runProfileKeys: { claude: CLAUDE_PROFILE.key, codex: CODEX_EXECUTION_PROFILE.key },
    providers: { claude: ready('claude', CLAUDE_PROFILE), codex: ready('codex', CODEX_EXECUTION_PROFILE), catalogState: 'valid' },
    ...state,
  } as any)
}
const toast = () => useStore.getState().toast
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

try {
  api.screenerBoard = async () => { boardReads += 1; return emptyBoard }
  api.activeRuns = async () => ({ active: [] })
  // the engine admits the run and echoes the exact choice it was sent
  const admit: typeof api.checkIdeaNow = async (thesisId, checkpointId, selection) => {
    asked.push({ thesisId, checkpointId, provider: selection.provider, profileKey: selection.expectedProfileKey })
    return {
      runId: 'run-check-1',
      preflight: { provider: selection.provider, profileKey: selection.expectedProfileKey, model: selection.model, reasoningLevel: selection.reasoningLevel, executionProfile: selection.executionProfile },
    } as any
  }

  // 1. One press, one request with the frozen choice; Activity opens at once and the board is read again.
  reset()
  api.checkIdeaNow = admit
  await useStore.getState().checkIdeaNow(THESIS, CHECK)
  await settle()
  assert.deepEqual(asked, [{ thesisId: THESIS, checkpointId: CHECK, provider: 'claude', profileKey: CLAUDE_PROFILE.key }])
  assert.equal(useStore.getState().activityOpen, true, 'Activity opens on admission')
  assert.equal(useStore.getState().workspaceView, 'activity')
  assert.equal(useStore.getState().launchPending, null)
  assert.deepEqual(toast(), { msg: 'Check started. The idea updates here when it finishes.', tone: 'good' })
  assert.ok(boardReads >= 1, 'the board is read again so the row shows the check running')
  assert.equal(streams.length, 1, 'the run is followed to its end')

  // 2. Its end is told in a check's own words, and the board is read again.
  boardReads = 0
  useStore.getState()._handleScreenerEvent({ type: 'run-done', runId: 'run-check-1', ts: Date.now() } as any)
  assert.deepEqual(toast(), { msg: 'Check finished. The idea now shows what it found.', tone: 'good' })
  assert.ok(boardReads >= 1)
  // a second end for the same run says nothing more (the watch is spent)
  useStore.setState({ toast: null })
  useStore.getState()._handleScreenerEvent({ type: 'run-done', runId: 'run-check-1', ts: Date.now() } as any)
  assert.equal(toast(), null)

  // 3. The choice on screen is the choice that runs: Codex selected, Codex sent.
  reset({ runProvider: 'codex' })
  api.checkIdeaNow = admit
  await useStore.getState().checkIdeaNow(THESIS, CHECK)
  assert.deepEqual(asked, [{ thesisId: THESIS, checkpointId: CHECK, provider: 'codex', profileKey: CODEX_EXECUTION_PROFILE.key }])
  // a check that fails says why, in a check's words
  useStore.getState()._handleScreenerEvent({ type: 'run-error', runId: 'run-check-1', reason: 'api_error_403', provider: 'codex', ts: Date.now() } as any)
  assert.deepEqual(toast(), { msg: 'The check could not finish: the engine\'s Codex login was rejected.', tone: 'bad' })
  // and one the person stopped is not called a failure
  api.checkIdeaNow = admit
  await useStore.getState().checkIdeaNow(THESIS, CHECK)
  useStore.getState()._handleScreenerEvent({ type: 'run-error', runId: 'run-check-1', reason: 'cancelled', ts: Date.now() } as any)
  assert.deepEqual(toast(), { msg: 'Check stopped.', tone: 'info' })

  // 4. A refusal with a reason is an answer: its own words, nothing opened, and the board is read again.
  reset()
  api.checkIdeaNow = async () => { throw Object.assign(new Error('A check is already running for this idea. Nothing new was started.'), { body: { code: 'check_running' } }) }
  await useStore.getState().checkIdeaNow(THESIS, CHECK)
  await settle()
  assert.deepEqual(toast(), { msg: 'A check is already running for this idea. Nothing new was started.', tone: 'info' })
  assert.equal(useStore.getState().activityOpen, false)
  assert.equal(useStore.getState().launchPending, null)
  assert.ok(boardReads >= 1, 'the board is read again so a refused button goes away')
  assert.equal(streams.length, 0)

  // 5. An answer that does not echo the exact choice is not taken as a started run.
  reset()
  api.checkIdeaNow = async () => ({ runId: 'run-x', preflight: { provider: 'codex' } }) as any
  await useStore.getState().checkIdeaNow(THESIS, CHECK)
  assert.equal(toast()?.msg, 'The engine did not return an exact provider receipt for the check.')
  assert.equal(useStore.getState().activityOpen, false)
  assert.equal(streams.length, 0)

  // 6. Nothing is asked of the engine in the read-only showcase or while it is offline or updating.
  for (const state of [{ staticMode: true }, { health: 'engine-offline' }, { health: 'updating' }]) {
    reset(state)
    api.checkIdeaNow = admit
    await useStore.getState().checkIdeaNow(THESIS, CHECK)
    assert.deepEqual(asked, [], JSON.stringify(state))
    assert.equal(toast()?.tone, 'info')
  }

  console.log('ideas check now: one frozen request, Activity on admission, a check\'s own endings, refusals and receipts')
} finally {
  api.checkIdeaNow = original.checkIdeaNow
  api.screenerBoard = original.screenerBoard
  api.activeRuns = original.activeRuns
  useStore.setState({
    activeSwarm: before.activeSwarm, staticMode: before.staticMode, health: before.health, toast: before.toast, launchPending: before.launchPending,
    activityOpen: before.activityOpen, workspaceView: before.workspaceView, scBoard: before.scBoard,
    runProvider: before.runProvider, runProfileKeys: before.runProfileKeys, providers: before.providers,
  })
  ;(globalThis as any).EventSource = previousEventSource
}
