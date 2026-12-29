import assert from 'node:assert/strict'
import { barSpan, byCloseness, closeness, lookWords } from './watchDistance'
import type { WatchRow, WatchStatusWord } from './types'

const row = (ticker: string, over: Record<string, unknown> = {}) => ({ ticker, origin: 'engine', triggers: [], evals: [], quote: null, looked: null, review_date: null, engine: null, state: 'watching', ...over }) as unknown as WatchRow
const plan = (role: string, low: number, high: number | null = null, status: WatchStatusWord = 'waiting') => ({ status, conditions: [], plan: { items: [{ kind: 'price', id: 'p', role, low, high, currency: 'USD' }] } })
const seen = (value: number, over = {}) => ({ on: '2026-12-09', said: 'Keep watching', price: { value, currency: 'USD', on: '2026-12-09' }, next: { on: '2027-06-01', overdue: false }, ...over })
const live = (price: number, over = {}) => ({ price, currency: 'USD', as_of_is_close: false, ...over })
const drop = { kind: 'pct_drop', trigger_id: 't', drop_pct: 10, reference: { value: 364.25, currency: 'USD' } }

// what the line says
const under = row('BG', { looked: seen(88.39), watch: plan('buy', 100) })
assert.deepEqual([closeness(under)!.words, closeness(under)!.tone], ['Below the buy price of $100 (last $88.39, 9 Dec)', 'good'], 'with no live price, the last review’s price speaks, and says its day')
assert.equal(closeness(row('ORCL', { quote: live(144.79), watch: plan('fair', 133.77) }))!.words, '8% above the fair value of $133.77 (now $144.79)')
assert.equal(closeness(row('ORCL', { quote: live(144.79, { delayed: true }), watch: plan('fair', 133.77) }))!.words, '8% above the fair value of $133.77 (now $144.79, delayed)', 'a delayed price never passes for a live one')
assert.equal(closeness(row('V', { quote: live(422.65, { as_of_is_close: true }), triggers: [drop], watch: plan('buy', 300) }))!.words, '29% above your price of $327.83 (last $422.65)', 'your own price comes before the research’s')
assert.equal(closeness(row('WSE', { triggers: [{ kind: 'price_level', trigger_id: 't', direction: 'at_or_below', level: 10.5, currency: 'USD' }] }))!.words, 'Buy at or below $10.50. Waiting for a price')
assert.equal(closeness(row('UP', { triggers: [{ kind: 'price_level', trigger_id: 't', direction: 'at_or_above', level: 50, currency: 'USD' }] })), null, 'an alert for a rise is not a price to buy at')
assert.equal(closeness(row('NONE')), null)
assert.equal(closeness(row('FX', { quote: live(90, { currency: 'EUR' }), watch: plan('buy', 100) }))!.gap, null, 'two currencies are never compared')

// colour is a claim: green only where a buy was named and nothing is broken
assert.equal(closeness(row('A', { quote: live(90), watch: plan('look_again', 100) }))!.tone, 'near', 'a review price is a place to look again, not to buy')
assert.equal(closeness(row('B', { quote: live(90), watch: plan('buy', 100, null, 'warning') }))!.tone, 'near', 'a broken bad case is never a buy signal')
assert.equal(closeness(row('C', { quote: live(109), watch: plan('buy', 90, 100) }))!.tone, 'near', 'a range is reached at its upper end')
assert.equal(closeness(row('D', { quote: live(111), watch: plan('buy', 100) }))!.tone, 'far')

// one scale, one mark
assert.deepEqual(barSpan(20), { left: 30, width: 34 })
assert.deepEqual(barSpan(-10), { left: 13, width: 17 })
assert.deepEqual(barSpan(500), { left: 30, width: 70 }, 'a distant price fills the track and stops')

// last looked at
const today = '2026-12-29'
assert.deepEqual(lookWords(under, today), { on: '9 Dec', then: 'said keep watching', late: false }, 'at its price, what the last look said matters most')
assert.deepEqual(lookWords(row('NU', { looked: seen(12) }), today), { on: '9 Dec', then: 'next 1 Jun', late: false, what: 'The next review' })
assert.deepEqual(lookWords(row('BURL', { looked: seen(12, { next: { on: '2026-12-28', overdue: true } }) }), today), { on: '9 Dec', then: 'due yesterday', late: true })
assert.deepEqual(lookWords(row('V', { origin: 'both', review_date: '2026-10-27', engine: { next_review: '2026-12-22' }, looked: seen(422) }), today).then, 'your 27 Oct date passed')
assert.deepEqual(lookWords(row('BG', { origin: 'both', review_date: '2026-08-30', engine: { next_review: '2026-08-30' }, looked: seen(422) }), today).then, 'next 1 Jun', 'the research’s old date is not yours, and the reviews know better')
assert.deepEqual(lookWords(row('NVO', { origin: 'manual' }), today), { on: 'Not yet', then: 'no date set', late: false, what: undefined })
assert.deepEqual(lookWords(row('Q', { looked: seen(12), watch: { status: 'waiting', next_date: { label: 'Q4 results', date: '2027-02-03', days_to: 36, estimated: true } } }), today),
  { on: '9 Dec', then: 'next ~3 Feb', late: false, what: 'Q4 results' }, 'the nearest thing to look at, whoever named it')

// the order
const names = (rows: WatchRow[]) => byCloseness(rows).map((r) => r.ticker)
assert.deepEqual(names([
  row('NONE'), row('WAIT', { watch: plan('buy', 5) }), row('FAR', { quote: live(130), watch: plan('buy', 100) }), row('NEAR', { quote: live(104), watch: plan('buy', 100) }), under,
  row('WARN', { quote: live(200), watch: plan('buy', 100, null, 'warning') }),
]), ['WARN', 'BG', 'NEAR', 'FAR', 'WAIT', 'NONE'])

console.log('watchDistance: ok')
