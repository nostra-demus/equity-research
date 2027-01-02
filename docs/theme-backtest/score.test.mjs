// node score.test.mjs — on made-up numbers only.
import assert from 'node:assert/strict'
import { INDUSTRIES, extract, label, scoreDate, votes } from './score.mjs'
const v = (f, a, m) => ({ favour: Array(f).fill('x'), avoid: Array(a).fill('x'), mixed: Array(m).fill('x') })
assert.equal(INDUSTRIES.length, 49)
assert.equal(label(v(3, 0, 2)), 'winner'); assert.equal(label(v(3, 1, 0)), 'divided'); assert.equal(label(v(2, 0, 0)), 'too few'); assert.equal(label(v(1, 4, 0)), 'loser'); assert.equal(label(v(3, 0, 3)), 'divided')
const c = votes([{ voice: 'A', favours: [{ industries: ['Oil', 'Food'] }], avoids: [{ industries: ['Oil', 'Banks'] }] }, { voice: 'B', favours: [{ industries: ['Food'] }] }])
assert.deepEqual([c.Oil.mixed, c.Food.favour, c.Banks.avoid], [['A'], ['A', 'B'], ['A']])
const head = ',' + INDUSTRIES.join(','); const months = [...Array(24)].map((_, i) => (i < 12 ? 200101 + i : 200201 + i - 12))
const rows = (f) => months.map((m, r) => `${m},` + INDUSTRIES.map((_, i) => f(i, r)).join(',')).join('\r\n')
const csv = ['text', '  Average Value Weighted Returns -- Monthly', head, rows((i, r) => (i === 0 ? 1 : i === 1 && r === 20 ? -99.99 : 0)), '', '  Number of Firms in Portfolios', head, rows(() => 10), '', '  Average Firm Size', head, rows((i) => i + 1), ''].join('\r\n')
const got = extract(csv, ['2001-12-31'])['2001-12-31']
assert.equal(got.Agric.next12, 12.683); assert.equal(got.Agric.next6, 6.152); assert.equal(got.Agric.before12, 12.683); assert.equal(got.Food.next12, null); assert.equal(got.Food.next6, 0); assert.equal(got.Food.value, 20)
const data = Object.fromEntries(INDUSTRIES.map((n, i) => [n, { before12: -i, next6: i, next12: i, value: 1 }]))
const best = scoreDate(data, ['Other', 'Fin'], ['Agric', 'Food'], 1, 2000)
assert.equal(best.next12.gap, 47); assert.ok(best.next12.beats_random_pct > 99); assert.equal(best.next12.last_year_gap, -47); assert.equal(best.winners_above_middle, '2 of 2')
const none = scoreDate(data, [], [], 1, 10); assert.equal(none.next12.gap, null)
const half = scoreDate(data, ['Other'], [], 1, 2000); assert.equal(half.next12.gap, 24)
// A return that is not out yet is no return: no gap, no share of pairs, no count, and never a 0. What is out is scored all the same.
const without = (names) => Object.fromEntries(INDUSTRIES.map((n) => [n, { ...data[n], next12: names.includes(n) ? null : data[n].next12 }]))
const early = scoreDate(without(INDUSTRIES), ['Other', 'Fin'], ['Agric', 'Food'], 1, 200)
for (const k of ['next12', 'next12_equal']) assert.ok(Object.values(early[k]).every((x) => x === null), k)
assert.deepEqual([early.winners_above_middle, early.losers_below_middle], [null, null]); assert.equal(early.next6.gap, 47)
for (const side of [['Other', 'Fin'], ['Agric', 'Food']]) { const one = scoreDate(without(side), ['Other', 'Fin'], ['Agric', 'Food'], 1, 200); assert.deepEqual([one.next12.gap, one.next12.beats_random_pct], [null, null]) }
// Pairs drawn without a number are left out of the share, and not counted as beaten or as better.
const few = scoreDate(without(INDUSTRIES.slice(2, -2)), ['Other'], ['Agric'], 1, 2000); assert.equal(few.next12.gap, 48); assert.ok(few.next12.beats_random_pct > 80 && few.next12.beats_random_pct < 100)
console.log('ok')
