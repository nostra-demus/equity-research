// Harness for the themes desk (e2e/themes-desk.spec.ts). It mounts the desk exactly as the flow stage
// does — inside `.app[data-swarm] > .stage` — with the board API answered by the spec's route mocks, so no
// engine, no network and no research run is involved.
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { ThemeDesk } from '../src/components/screener/ThemeDesk'
import { FLOW_WIRE_CONFIG } from '../src/components/wire/WireContext'
import { useStore } from '../src/lib/store'

declare global { interface Window { __ENGINE_LIVE__?: boolean; __deskStore?: typeof useStore } }
window.__ENGINE_LIVE__ = true
const swarm = new URLSearchParams(window.location.search).get('swarm') || 'screener'
if (new URLSearchParams(window.location.search).get('theme') === 'light') document.documentElement.dataset.theme = 'light'
useStore.setState({ activeSwarm: swarm, staticMode: false, health: 'online' })
window.__deskStore = useStore

createRoot(document.getElementById('root')!).render(
  <main className="app" data-swarm={swarm} style={{ height: '100vh' }}>
    <div className="stage">
      <ThemeDesk
        swarmId={swarm} refreshCommand="/screener:themes" config={{ ...FLOW_WIRE_CONFIG, swarmId: swarm }}
        checks={<div data-testid="checks-view">Event check view</div>}
      />
    </div>
  </main>,
)
