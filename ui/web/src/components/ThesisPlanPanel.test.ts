// A provider whose last check failed must not leave this panel's Run buttons greyed out: the click is what checks
// the provider again (lib/store recheckLaunchProvider), and a disabled button can never be clicked.
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// Node cannot load the panel's stylesheet; the markup does not need it.
register(`data:text/javascript,${encodeURIComponent(`export const load = (url, context, next) =>
  url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)`)}`)
const { useStore } = await import('../lib/store')
const { ThesisPlanPanel } = await import('./ThesisPlanPanel')

const preflight = { agentCount: 3, estCostUsdRange: [0, 0], estMinutesRange: [0, 0], estCommits: 1 }
const plan = {
  swarm: 'research', subject: 'AAA', targetRunRoot: 'analyses/AAA_2026-01-01', complete: false, finalReportPath: null,
  modules: [{ module: 'earnings', state: 'missing', runnable: true, blockedBy: [], totalAgents: 3, willRunAgents: 3, doneAgents: 0 }],
  reusable: [], mustReuse: [], reuse: [], run: ['earnings'], carry: [], master: { state: 'blocked', blockedBy: ['earnings'] },
  dataPool: { files: 1, newestDate: null }, preflight, fullPreflight: preflight, canCarry: true,
}
const refused = { provider: 'codex', enabled: true, available: false, checked: true, status: 'unavailable', reason: 'Codex check failed' }
// Server rendering reads zustand's initial state, so this test sets that.
Object.assign(useStore.getInitialState(), {
  thesisPlanOpen: true, thesisPlan: plan, selectedTicker: 'AAA', activeSwarm: 'research', launchPending: null,
  runProvider: 'codex', providers: { ...useStore.getState().providers, codex: refused, catalogState: 'valid' },
})
const html = renderToStaticMarkup(createElement(ThesisPlanPanel))
const button = (label: string) => html.match(new RegExp(`<button(?:(?!<button)[^>])*>${label}</button>`))?.[0]
for (const label of ['Run', 'Complete the thesis']) {
  const markup = button(label)
  assert.ok(markup, `${label} is on screen`)
  assert.doesNotMatch(markup, /disabled/, `${label} can be clicked while the provider's last check failed`)
}
assert.match(html, /Codex check failed/, 'the reason stays visible')
console.log('thesis plan: a failed provider check leaves the Run buttons clickable')
