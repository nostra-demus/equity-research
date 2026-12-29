// Harness for the event-check stage (e2e/event-check.spec.ts). It mounts the stage exactly as the flow
// stage does — inside `.app[data-swarm] > .stage` — and loads ONE saved check through the store's own
// loader. The discovered pipeline, the board and the saved run are answered by the spec's route mocks, so
// no engine, no network and no research run is involved, and nothing here can start one.
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { ScreenerField } from '../src/components/screener/ScreenerField'
import { api } from '../src/lib/api'
import { useStore } from '../src/lib/store'

declare global { interface Window { __ENGINE_LIVE__?: boolean; __checkStore?: typeof useStore } }
window.__ENGINE_LIVE__ = true
const params = new URLSearchParams(window.location.search)
if (params.get('theme') === 'light') document.documentElement.dataset.theme = 'light'
useStore.setState({ activeSwarm: 'screener', staticMode: false, health: 'online' })
window.__checkStore = useStore

createRoot(document.getElementById('root')!).render(
  <main className="app" data-swarm="screener" style={{ height: '100vh' }}>
    <div className="stage"><ScreenerField /></div>
  </main>,
)

void (async () => {
  const [graph, board] = await Promise.all([api.swarmGraph('screener'), api.screenerBoard()])
  const nodes = graph.modules.flatMap((m) => Object.values(m.layers).flat())
  useStore.setState({ scGraph: graph, scNodesByKey: new Map(nodes.map((n) => [n.key, n])), scBoard: board })
  const sig = params.get('sig')
  if (sig) await useStore.getState().scSelectSignal(sig)
})()
