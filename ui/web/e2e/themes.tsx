// Harness for the themes desk (e2e/themes-desk.spec.ts). It mounts the desk exactly as the flow stage
// does — inside `.app[data-swarm] > .stage` — with the board API answered by the spec's route mocks, so no
// engine, no network and no research run is involved. `?stage=wire` mounts it the other way it is reached: in
// the main pane of the shared wire surface, for a swarm whose Themes tab opens its published board.
// `?screening=1` puts the Screening panel beside an open theme (e2e/theme-screen.spec.ts).
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { ThemeDesk } from '../src/components/screener/ThemeDesk'
import { FLOW_WIRE_CONFIG } from '../src/components/wire/WireContext'
import { WireSurface } from '../src/components/wire/WireSurface'
import { useStore } from '../src/lib/store'

declare global { interface Window { __ENGINE_LIVE__?: boolean; __deskStore?: typeof useStore } }
window.__ENGINE_LIVE__ = true
const params = new URLSearchParams(window.location.search)
const swarm = params.get('swarm') || 'screener'
const onWire = params.get('stage') === 'wire'
if (params.get('theme') === 'light') document.documentElement.dataset.theme = 'light'
useStore.setState({ activeSwarm: swarm, staticMode: false, health: 'online' })
if (onWire) {
  useStore.setState({
    wireSwarm: swarm, themesView: 'board',
    swarms: [{
      id: swarm, label: 'Commodities', color: '#8b5cf6', unit: swarm, order: 3, layout: 'constellation',
      themeBoard: { refreshCommand: `/${swarm}:themes`, title: 'Commodity themes', voices: 'agencies, banks and producers' },
    }],
  })
}
window.__deskStore = useStore

createRoot(document.getElementById('root')!).render(
  <main className="app" data-swarm={swarm} style={{ height: '100vh', ...(onWire ? { ['--swarm-color' as string]: '#8b5cf6' } : {}) }}>
    <div className="stage">
      {onWire ? <WireSurface config={{ ...FLOW_WIRE_CONFIG, flow: false, gauntlet: false, swarmId: swarm }} home={<div data-testid="home-view">Constellation</div>} /> : (
        <ThemeDesk
          swarmId={swarm} refreshCommand="/screener:themes" screening={params.get('screening') === '1'} config={{ ...FLOW_WIRE_CONFIG, swarmId: swarm }}
          checks={<div data-testid="checks-view">Event check view</div>}
        />
      )}
    </div>
  </main>,
)
