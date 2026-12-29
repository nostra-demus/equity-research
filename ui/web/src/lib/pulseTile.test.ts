// What a pulse tile says (lib/pulseTile.ts). Run: npx tsx src/lib/pulseTile.test.ts
import assert from 'node:assert/strict'
import { callLine, dayMove, fundsLine, LINE_BOX, linePath, moveText, priceText, subjectName, supplyLine, tileGroups } from './pulseTile'
import type { WirePulseCot, WirePulseCurve, WirePulsePrice } from './wire'

// ---- names and prices read the way a person says them ----
assert.equal(subjectName('CRUDE-OIL'), 'Crude oil')
assert.equal(subjectName('GOLD'), 'Gold')
assert.deepEqual(priceText(5.48, 'USD/lb (COMEX)'), { amount: '$5.48', per: 'a pound' })
assert.deepEqual(priceText(5637, 'USD/t'), { amount: '$5,637', per: 'a tonne' })
assert.deepEqual(priceText(3601.36, 'USD/troy oz'), { amount: '$3,601', per: 'an ounce' })
assert.deepEqual(priceText(437.5, 'US¢/bu'), { amount: '437.5¢', per: 'a bushel' })
assert.deepEqual(priceText(1258, 'US¢/bu'), { amount: '1,258¢', per: 'a bushel' })
assert.deepEqual(priceText(17.09, 'US¢/lb'), { amount: '17.09¢', per: 'a pound' })
assert.deepEqual(priceText(2.7, 'USD/MMBtu'), { amount: '$2.70', per: 'a million Btu' })
assert.deepEqual(priceText(7012, 'CNY/t'), { amount: '7,012', per: 'CNY/t' }, 'a unit it does not know is shown as it came, never relabelled')

// ---- a move: arrow and size, and no arrow when it rounds to nothing ----
assert.deepEqual(moveText(0.47, 1), { dir: 'up', text: '0.5%' })
assert.deepEqual(moveText(-1.98, 1), { dir: 'down', text: '2.0%' })
assert.deepEqual(moveText(-18.33, 0), { dir: 'down', text: '18%' })
for (const v of [0, 0.04, -0.04]) assert.deepEqual(moveText(v, 1), { dir: 'flat', text: 'No change' })
assert.deepEqual(moveText(-0.4, 0), { dir: 'flat', text: 'No change' })

// ---- which day the move is about ----
const now = Date.parse('2026-12-29T15:00:00Z')
const price = (p: Partial<WirePulsePrice>): WirePulsePrice => ({
  symbol: '@CC.1', last: 5637, prev_close: 5700, change_pct: -1.11, unit: 'USD/t', as_of: '2026-12-29T14:50:00Z', source: 'cnbc', settled: false, ...p,
})
assert.equal(dayMove(price({}), now)?.when, 'Today')
assert.equal(dayMove(price({ settled: true, as_of: '2026-12-28T18:30:00Z' }), now)?.when, 'Last close')
assert.equal(dayMove(price({ as_of: '2026-12-28T10:00:00Z' }), now)?.when, 'Last close', 'an old live quote is never called today')
assert.equal(dayMove(price({ settled: true, as_of: '2026-12-18T18:30:00Z' }), now)?.when, '18 Dec')
assert.equal(dayMove(price({ change_pct: null }), now), null, 'an unknown move is not said')
const { settled: _drop, ...older } = price({ change_pct: 0, prev_close: 5637 })
assert.equal(dayMove(older, now), null, 'an older engine compared a close with itself: its 0% is not repeated')

// ---- supply, read from the price now against a year out ----
const curve = (state: WirePulseCurve['state'], spread_pct: number): WirePulseCurve => ({ state, spread_pct, near: "Cocoa Mar'27", far: "Cocoa Mar'28", settle_date: '2026-12-28' })
assert.equal(supplyLine(undefined), null)
assert.equal(supplyLine({ ...curve('tight', 5), state: 'scarce' as never }), null, 'a state it does not know is not said')
assert.equal(supplyLine(curve('tight', 6.2))?.text, 'Tight')
assert.match(supplyLine(curve('tight', 6.2))!.why, /^Buyers pay 6\.2% more for delivery now than a year later \(Cocoa Mar'27 against Cocoa Mar'28, close of 28 Dec\)/)
assert.equal(supplyLine(curve('plentiful', -7))?.text, 'Plentiful')
assert.match(supplyLine(curve('plentiful', -7))!.why, /7\.0% less for delivery now/)
assert.equal(supplyLine(curve('balanced', 0.4))?.text, 'Balanced')

// ---- the funds: which way, and how strong against their own three years ----
const cot = (net: number, share: number | null | undefined, percentile: number | null | undefined): WirePulseCot => ({
  market: 'COCOA', managed_money_net: net, prev_net: null, change: null, report_date: '2026-12-21', source: 'cftc', net_share_pct: share, percentile, weeks: 158,
})
assert.equal(fundsLine(undefined), null)
assert.equal(fundsLine(cot(105_651, 28.5, 60))?.text, 'Betting on a rise')
assert.equal(fundsLine(cot(105_651, 28.5, 95))?.text, 'Heavy bets on a rise')
assert.equal(fundsLine(cot(24_131, 8.1, 6))?.text, 'Few bets on a rise')
assert.equal(fundsLine(cot(-10_373, -5.9, 25))?.text, 'Betting on a fall')
assert.equal(fundsLine(cot(-205_852, -11, 4))?.text, 'Heavy bets on a fall', 'the lowest share in three years is the strongest bet on a fall')
assert.equal(fundsLine(cot(-9_000, -4, 93))?.text, 'Few bets on a fall')
assert.equal(fundsLine(cot(9_680, 0.5, 97))?.text, 'No clear bet', 'half a percent of the market is no lean, whatever its rank')
assert.equal(fundsLine(cot(24_131, undefined, undefined))?.text, 'Betting on a rise', 'an older engine sends no share or rank')
const why = fundsLine(cot(-10_373, -5.9, 25))!.why
assert.match(why, /^Big funds hold 10,373 more contracts that gain if the price falls/)
assert.match(why, /5\.9% of the market/)
assert.match(why, /in 75% of the last 158 weeks/)
assert.match(why, /count of 21 Dec/)
assert.doesNotMatch(fundsLine(cot(24_131, undefined, undefined))!.why, /undefined|NaN|null/)

// ---- the engine's own call ----
assert.equal(callLine(undefined), null)
assert.equal(callLine({ action: 'Hold', at: '2026-07-03' })?.text, 'Our call: Hold')
assert.equal(callLine({ action: 'Research More', at: '2026-08-28' })?.text, 'No call yet')
assert.equal(callLine({ action: 'Hold', at: '2026-07-03' })?.why, 'Last full run, 3 Jul 2026: Hold')
assert.equal(callLine({ action: 'Hold', at: '' })?.why, 'Last full run: Hold', 'an undated run is not given a date')

// ---- the engine's order and headings; no data goes last; nothing is dropped or invented ----
const groups = tileGroups(['GOLD', 'COCOA', 'NICKEL', 'CRUDE-OIL'], {
  'CRUDE-OIL': { subject: 'CRUDE-OIL', group: 'Energy' }, GOLD: { subject: 'GOLD', group: 'Metals' },
  COCOA: { subject: 'COCOA', group: 'Soft crops' }, SILVER: { subject: 'SILVER', group: 'Metals' },
})
assert.deepEqual(groups, [
  { group: 'Energy', subjects: ['CRUDE-OIL'] }, { group: 'Metals', subjects: ['GOLD'] },
  { group: 'Soft crops', subjects: ['COCOA'] }, { group: '', subjects: ['NICKEL'] },
])
assert.deepEqual(tileGroups(['A', 'B'], { A: { subject: 'A' }, B: { subject: 'B' } }), [{ group: '', subjects: ['A', 'B'] }], 'no groups declared: one plain row')

// ---- the year's line stays inside its box and ends at the latest price ----
const line = linePath([10, 30, 20])!
assert.equal(line.d, 'M3 23L36 3L69 13')
assert.deepEqual(line.end, { x: 69, y: 13 })
assert.equal(linePath([5]), null)
const flat = linePath([5, 5, 5])!
assert.ok(flat.end.y > 0 && flat.end.y < LINE_BOX.h, 'a price that never moved is a flat line, not NaN')

console.log('pulseTile.test.ts: all checks passed')
