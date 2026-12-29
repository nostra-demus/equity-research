// A live price carries the call it re-bases, so it has to belong to the run on screen. The answer mounts, and
// asks, before the manifest has said which run that is.
import assert from 'node:assert/strict'
import { api } from './api'
import { useStore } from './store'

const asked: { runRoot?: string; answer: (read: any) => void }[] = []
api.quote = ((_ticker: string, runRoot?: string) => new Promise((answer) => asked.push({ runRoot, answer }))) as typeof api.quote
useStore.setState({ selectedTicker: 'DEMO', activeSwarm: 'research', staticMode: false, runRoot: null, requestedResearchRun: 'analyses/DEMO_2026-01-01', liveQuote: null, liveQuoteAt: null })

const early = useStore.getState().refreshLiveQuote()
assert.equal(asked[0].runRoot, 'analyses/DEMO_2026-01-01', 'a run picked from the history is asked for by name before its manifest is in')

useStore.setState({ runRoot: 'analyses/DEMO_2026-02-02' })
const late = useStore.getState().refreshLiveQuote(true)
assert.equal(asked[1].runRoot, 'analyses/DEMO_2026-02-02')
asked[1].answer({ ticker: 'DEMO', quote: null, call: null, reason: 'newest' })
await late
asked[0].answer({ ticker: 'DEMO', quote: null, call: null, reason: 'older' })
await early
assert.equal(useStore.getState().liveQuote?.reason, 'newest', 'an older answer that lands last never replaces the newer one')

console.log('liveQuoteRun: ok')
