// The price-outlook helpers (lib/priceOutlook.ts), on plain numbers and on the frozen commodity fixture.
// Run: npx tsx src/lib/priceOutlook.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { changeScale, changeWords, formatChange, formatPrice, middleOf, onScale, priceCalls, priceGroups } from './priceOutlook'
import { THEME_CATEGORIES, parseThemeBoard, type PriceOutlook } from '../../../shared/theme-board'

const fixture = parseThemeBoard(JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../../../frameworks/commodity/fixtures/theme_board.json', import.meta.url)), 'utf8')))
assert.ok(fixture.ok, 'the frozen commodity fixture meets the contract')
const board = fixture.board

// ---- one price: each source's own number against the latest, highest first ----
{
  const price: PriceOutlook = {
    commodity: 'Test metal', unit: '$ a tonne', latest: { value: 200, as_of: '2026-12-24', source_name: 'x', url: 'https://example.com' },
    forecasts: [
      { source_id: 'a', doc_id: 'a1', value: 150, period: '2027 average' }, { source_id: 'b', doc_id: 'b1', value: 220, period: 'December 2027' },
      { source_id: 'c', doc_id: 'c1', value: 150, period: 'Q4 2027' },
    ],
  }
  const calls = priceCalls(price)
  assert.deepEqual(calls.map((c) => c.source_id), ['b', 'a', 'c'], 'highest first; equal numbers keep the board order')
  assert.deepEqual(calls.map((c) => c.average), [false, true, false], 'a yearly average and a point in time are told apart')
  assert.ok(Math.abs(calls[0].change - 0.1) < 1e-9 && calls[1].change === -0.25)
  assert.deepEqual(price.forecasts.map((f) => f.source_id), ['a', 'b', 'c'], 'the board itself is not reordered')
}

// ---- the middle forecast is the median, not an average that one outlier can drag ----
assert.equal(middleOf([3]), 3)
assert.equal(middleOf([9, 1, 2]), 2)
assert.equal(middleOf([1, 2, 4, 100]), 3)

// ---- how a price and a change read ----
assert.equal(formatPrice(12052, '$ a tonne'), '$12,052 a tonne')
assert.equal(formatPrice(66.1, '€ a megawatt-hour'), '€66.10 a megawatt-hour')
assert.equal(formatPrice(80, '$ a barrel'), '$80 a barrel')
assert.equal(formatPrice(17.57, 'US cents a pound'), '17.57 US cents a pound')
assert.equal(formatChange(0.121), '+12%')
assert.equal(formatChange(-0.121), '−12%')
assert.equal(formatChange(-0.004), '0%', 'never "−0%"')
assert.equal(changeWords(-0.121), '12% below')
assert.equal(changeWords(0.08), '8% above')
assert.equal(changeWords(0.001), 'level with')

// ---- the scale always holds the latest price and every forecast, with few and round steps ----
for (const changes of [[], [0], [0.02], [-0.151, 0.123], [0.47], [-0.4, 0.55], [-0.9, 3.2]]) {
  const s = changeScale(changes)
  assert.ok(s.ticks.length >= 2 && s.ticks.length <= 8, `${JSON.stringify(changes)}: ${s.ticks.length} ticks`)
  assert.ok(s.ticks.some((t) => Math.abs(t) < 1e-9), 'the latest price has its own line')
  for (const c of [0, ...changes]) assert.ok(onScale(s, c) > 0 && onScale(s, c) < 100, `${c} is drawn inside the plot`)
}

// ---- the whole board on one chart ----
{
  const groups = priceGroups(board)
  const rows = groups.flatMap((g) => g.rows)
  assert.equal(rows.length, board.themes.flatMap((t) => t.price_outlook ?? []).length, 'every price is drawn once')
  assert.equal(rows.reduce((n, r) => n + r.calls.length, 0), board.themes.flatMap((t) => t.price_outlook ?? []).reduce((n, p) => n + p.forecasts.length, 0), 'and every forecast')
  const order = groups.map((g) => THEME_CATEGORIES.indexOf(g.category))
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
  for (const r of rows) {
    assert.ok(r.theme.price_outlook?.includes(r.price), 'a row opens the theme its price belongs to')
    assert.ok(r.calls.filter((c) => c.change >= r.middle).length * 2 >= r.calls.length && r.calls.filter((c) => c.change <= r.middle).length * 2 >= r.calls.length)
  }
  assert.deepEqual(priceGroups({ themes: board.themes.map(({ price_outlook: _, ...t }) => t) }), [], 'a board with no prices has no groups')
}

console.log('priceOutlook.test.ts: ok')
