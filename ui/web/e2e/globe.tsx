import React from 'react'
import { createRoot } from 'react-dom/client'
import '../src/styles/global.css'
import { App } from '../src/App'
import { useStore } from '../src/lib/store'
import type { AgentNode, NodeRuntime } from '../src/lib/types'

declare global { interface Window { __globe: { store: typeof useStore; run: (status: Record<string, NodeRuntime['status']>, live?: boolean) => void; regraph: () => void } } }

// Five modules in a chain with one side branch. `delta` has a single check, `alpha` a dozen.
const MODULES: [string, number, string[]][] = [['alpha', 12, []], ['bravo', 7, ['alpha']], ['charlie', 5, ['alpha']], ['delta', 1, ['bravo', 'charlie']], ['echo', 4, ['delta', 'alpha']]]
const agent = (module: string, slug: string, layer: number, isSynthesis = false): AgentNode => ({
  key: `${module}/${slug}`, module, nn: slug.slice(0, 2), name: slug.slice(3), slug, layer, failFast: false, description: 'A demonstration check.',
  tools: [], requiredUpstream: [], soloRunnable: true, isSynthesis,
})
const graph = () => ({
  modules: MODULES.map(([name, n, dependsOn], order) => ({
    name, order, dependsOn, agentCount: n + 1, depsComplete: true,
    layers: { 0: Array.from({ length: n }, (_, i) => agent(name, `${String(i).padStart(2, '0')}_check-${i + 1}`, 0)), 1: [agent(name, `99_${name}-synthesis`, 1, true)] },
  })),
  masterSynthesizer: { name: 'Master', description: '' }, totals: { modules: MODULES.length, agents: 34, specialists: 29, synthesis: 5 },
})
const nodes = graph().modules.flatMap((m) => Object.values(m.layers).flat())

window.__ENGINE_LIVE__ = true
window.__globe = {
  store: useStore,
  /** `status` by module, or by check where one differs from its module. */
  run: (status, live = false) => useStore.setState({
    nodeRuntime: Object.fromEntries(nodes.flatMap((n) => {
      const s = status[n.key] ?? status[n.module]
      return s ? [[n.key, { status: s, runId: 'r1', startedAt: s === 'running' ? Date.now() - 60_000 : undefined, verdict: s === 'done' ? `${n.isSynthesis ? 'Verdict of' : 'Says'} ${n.module}` : null, terminalValidated: s === 'done' }]] : []
    })),
    activeRuns: live ? { r1: { runId: 'r1', ticker: 'DEMO', swarmId: 'research', status: 'running', kind: 'full' } as never } : {},
  }),
  regraph: () => useStore.setState({ graph: graph() }), // what a live run does whenever a file lands
}
useStore.setState({
  init: async () => {}, refreshPipelines: async () => {},
  staticMode: false, connected: true, health: 'online', selectedTicker: 'DEMO', dataLoading: false,
  researchView: 'constellation', runView: 'constellation', graph: graph(), nodesByKey: new Map(nodes.map((n) => [n.key, n])),
  runRoot: 'analyses/DEMO_2026-09-24',
  swarms: [{ id: 'research', label: 'Research', color: '#e6a638', layout: 'constellation' }] as ReturnType<typeof useStore.getState>['swarms'],
})
window.__globe.run(Object.fromEntries(MODULES.map(([name]) => [name, 'done' as const])))
createRoot(document.getElementById('root')!).render(<App />)
