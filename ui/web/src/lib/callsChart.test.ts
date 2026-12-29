import assert from 'node:assert/strict'
import { callChart, callSide, overdueText } from './callsChart'
import type { CallSummary, CallTimelineEntry } from './types'

const review = (date: string, move: number | null, over: Partial<CallTimelineEntry> = {}): CallTimelineEntry =>
  ({ window: '30d', due_date: date, status: 'done', review_date: date, review_price: 10, absolute_return_pct: move, ...over })
const call = (ticker: string, decision: string, timeline: CallTimelineEntry[], over: Partial<CallSummary> = {}) =>
  ({ ticker, decision, timeline, integrity_status: 'verified', decision_date: '2026-06-01', run_root: `analyses/${ticker}`, ...over }) as CallSummary

// which way a call points
assert.deepEqual(['Avoid', 'Short Candidate', 'Buy', 'Strong Buy', 'Starter Position Only', 'Watchlist', 'Insufficient Data — Refuse To Rate', 'Pair Trade / Hedge Required', null].map(callSide),
  ['down', 'down', 'up', 'up', 'up', null, null, null, null], 'only a call that expects a direction takes a side')

const chart = callChart([
  call('DROP', 'Avoid', [review('2026-07-01', -16.6)]),
  call('RISE', 'Short Candidate', [review('2026-07-01', 12.1)]),
  call('WAIT', 'Avoid', []),
  call('STAY', 'Avoid', [review('2026-07-01', -1.2)]),
  call('BUYS', 'Buy', [review('2026-07-01', 5)], { integrity_status: 'unaudited' }),
  call('LOOK', 'Watchlist', [review('2026-07-01', -28.3)]),
  call('LAST', 'Watchlist', [review('2026-07-01', 14.4), review('2026-12-09', null, { window: 'ad-hoc' }), review('2026-11-01', 16.1, { window: '90d' })]),
])
assert.deepEqual(chart.sided.map((r) => [r.call.ticker, r.outcome]), [['DROP', 'ours'], ['BUYS', 'ours'], ['STAY', 'flat'], ['RISE', 'against'], ['WAIT', null]],
  'most our way first, against us last, and a call with no price after both')
assert.deepEqual(chart.tally, { ours: 2, against: 1, flat: 1 }, 'a call with no price is not counted as anything')
assert.deepEqual(chart.watching.map((r) => [r.call.ticker, r.move, r.outcome]), [['LAST', 16.1, null], ['LOOK', -28.3, null]],
  'a watched name is never scored, however far it moved')
assert.equal(chart.watching[0].asOf, '2026-11-01', 'a later review that recorded no price does not blank the last one that did')
assert.equal(chart.scale, 28.3, 'every bar shares one scale, set by the largest move in either group')
assert.equal(callChart([call('TINY', 'Avoid', [review('2026-07-01', 0.4)])]).scale, 10, 'a lone tiny move does not fill the chart')
assert.deepEqual(chart.sided.map((r) => r.unchecked), [false, true, false, false, false], 'only a verified report drops the mark')

// overdue checks
assert.equal(overdueText('forecast_ledger[0] came due 2026-08-27 and is still unresolved (status open): FQ2 revenue prints below EUR3,750m: a miss [last reviewed 2026-11-11: not assessable]'),
  'FQ2 revenue prints below EUR3,750m: a miss')
assert.equal(overdueText('kill_criteria[2] monitor event (2026-08-28) has passed and was never checked: EBITDA margin falls below 11%'), 'EBITDA margin falls below 11%')
assert.equal(overdueText('kill_criteria[0] monitor event (2026-08-28) has passed and is not settled [last reviewed 2026-08-20 — before the monitor event: not triggered]: Margin falls'), 'Margin falls')
assert.equal(overdueText(`forecast_ledger[1] came due 2026-08-27 and is still unresolved (status open): ${'x'.repeat(110)}`), `${'x'.repeat(110)}…`, 'a cut sentence says it was cut')
assert.equal(overdueText('Something else entirely'), 'Something else entirely')

console.log('callsChart: ok')
