// Harness for the price tiles (e2e/pulse-tiles.spec.ts). It mounts the strip as the wire surface does — inside
// `.app[data-swarm] .scstage__main` — with the pulse API answered by the spec's route mock, so no engine, no
// network and no research run is involved.
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { SubjectPulse } from '../src/components/wire/SubjectPulse'
import { WireProvider } from '../src/components/wire/WireContext'
import { activeWireConfig, useStore } from '../src/lib/store'
import type { SwarmMeta } from '../src/lib/types'

declare global { interface Window { __ENGINE_LIVE__?: boolean; __runs?: string[] } }
window.__ENGINE_LIVE__ = true
if (new URLSearchParams(window.location.search).get('theme') === 'light') document.documentElement.dataset.theme = 'light'
const color = '#8b5cf6' // the manifest color of the swarm that declares a pulse today
const swarm = { id: 'commodity', label: 'Commodities', color, layout: 'constellation', wire: { eventScope: 'commodity', groupBy: 'subject', pulse: true } } as unknown as SwarmMeta
const runs: string[] = []
window.__runs = runs
useStore.setState({
  swarms: [swarm], activeSwarm: swarm.id, staticMode: false, health: 'online',
  swarmSubjectList: ['GOLD', 'SUGAR', 'CRUDE-OIL', 'NATURAL-GAS', 'COPPER', 'ALUMINIUM', 'WHEAT', 'CORN', 'SOYBEANS', 'COFFEE', 'COCOA', 'COTTON'],
  requestFullForSubject: async (subject) => { runs.push(subject) },
})

createRoot(document.getElementById('root')!).render(
  <main className="app" data-swarm={swarm.id} style={{ height: '100vh', ['--swarm-color' as string]: color }}>
    <WireProvider value={activeWireConfig(useStore.getState())!}>
      <div className="scstage"><div className="scstage__main"><SubjectPulse /></div></div>
    </WireProvider>
  </main>,
)
