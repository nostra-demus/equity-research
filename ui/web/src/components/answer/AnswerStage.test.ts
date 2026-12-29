// The answer page on screen: every part a person acts on is there, and nothing it cannot vouch for.
// Run: npx tsx src/components/answer/AnswerStage.test.ts
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

// the page imports its stylesheet; node has no loader for one
register('data:text/javascript,' + encodeURIComponent(`export async function load(url, context, next) {
  return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
}`), import.meta.url)
const { useStore } = await import('../../lib/store')
const { AnswerStage } = await import('./AnswerStage')
const { DecisionBanner } = await import('../DecisionBanner')

let passed = 0
function check(name: string, fn: () => void): void {
  try { fn(); passed++; console.log('  ok ', name) } catch (e) { console.error('  FAIL', name); console.error('   ', e); process.exitCode = 1 }
}
const swarms = [{ id: 'research', layout: 'constellation' }, { id: 'metals', layout: 'constellation', verdictField: 'action' }] as any
const show = (component: () => any, state: Record<string, unknown>) => {
  Object.assign(useStore.getInitialState(), { swarms, activeSwarm: 'research', constellationSwarm: 'research', selectedTicker: 'DEMO', decision: null, decisionLoading: false, liveQuote: null, moduleReports: {}, ...state }) // a server render reads the initial state
  return renderToStaticMarkup(createElement(component)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
}
const call = {
  ticker: 'DEMO', company_name: 'Demo Inc.', decision: 'Watchlist', decision_date: '2026-09-23', currency: 'USD', entry_price: 364.15,
  conviction: 42, analysis_confidence: 71.2, expected_return_pct: -7.73939310723602, time_horizon: '12 months', suggested_action: 'Do not buy yet.',
  scenarios: [{ label: 'Bull', probability: 20, price_target: 425.88 }, { label: 'Base', probability: 50, price_target: 331.56 }, { label: 'Bear', probability: 30, price_target: 283.37 }],
  module_scores: { valuation: { verdict: 'Fairly valued' }, 'next-module': { verdict: 'Solid' } },
  killer_risk: 'Growth holds up.', kill_criteria: ['One', 'Two', 'Three', 'Four'],
}

check('a call answers: what, worth, why, what breaks it, what next', () => {
  const page = show(AnswerStage, { decision: call })
  for (const said of ['Demo Inc.', 'Watchlist', 'Do not buy yet.', 'Conviction', '71', '−7.7%', 'expected over 12 months from $364 to $336', 'Most likely · 50% chance', 'Next module', 'Growth holds up.', 'Show all 4']) {
    assert.ok(page.includes(said), said)
  }
  assert.ok(!page.includes('7.739') && !page.includes('71.2'), 'raw decimals stay in the record')
  assert.ok(!page.includes('Four'), 'the rest of the list is a press away')
})

check('a price fetched for another company is never drawn on this call', () => {
  const other = { ticker: 'OTHER', reason: null, call: null, quote: { ticker: 'OTHER', symbol: 'OTHER', name: 'Other', exchange: null, currency: 'USD', price: 999, as_of: null, as_of_is_close: false, delayed: false, source: 'cnbc' } }
  assert.ok(!show(AnswerStage, { decision: call, liveQuote: other }).includes('$999'))
  const mine = { ...other, ticker: 'DEMO' }
  assert.ok(show(AnswerStage, { decision: call, liveQuote: mine }).includes('$999'))
  assert.ok(show(AnswerStage, { decision: { ...call, scenarios: undefined }, liveQuote: mine }).includes('$999'), 'a call with no scenario prices has no line, and still says the price')
})

check('a call cut by a second look shows the lower one, from any swarm', () => {
  const page = show(AnswerStage, { activeSwarm: 'metals', constellationSwarm: 'metals', selectedTicker: 'TIN', decision: { action: 'Hold', post_mortem_action: 'Trim', confidence: 52, post_review_confidence_score: 39, balance: 'deficit' } })
  assert.ok(page.includes('Started as Hold. A second look cut it to Trim.'))
  assert.match(page, /39 was 52/)
  assert.ok(page.includes('What is pushing tin') && page.includes('More is used than made'))
})

check('a forecast that did not pass its checks shows no direction', () => {
  const page = show(AnswerStage, { activeSwarm: 'metals', constellationSwarm: 'metals', decision: { action: 'Buy', decision_date: '2026-09-01', confidence: 80, current_price: { value: 5, currency: 'USD' }, key_levels: { support: 4, resistance: 6 } } })
  assert.ok(page.includes('Research More') && !/\bBuy\b/.test(page) && !page.includes('Likely floor') && !page.includes('80'))
})

check('under the map, the call is one line and the way back to it', () => {
  const bar = show(DecisionBanner, { decision: call })
  assert.ok(bar.includes('Watchlist') && bar.includes('See the answer'))
  assert.ok(!bar.includes('Conviction') && !bar.includes('expected'), 'the call is told once')
  assert.equal(show(DecisionBanner, {}).trim(), '')
  const unproven = show(DecisionBanner, { activeSwarm: 'metals', constellationSwarm: 'metals', decision: { action: 'Buy', decision_date: '2026-09-01' } })
  assert.ok(unproven.includes('Research More') && !/\bBuy\b/.test(unproven), 'the two tabs never name two different calls')
})

console.log(`\nAnswerStage.test.ts: ${passed} passed`)
