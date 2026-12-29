// What a finished call says (lib/answer.ts). The phrases and prices below are the ones real records use,
// because the job of this file is to read records written many ways without adding anything to them.
// Run: npx tsx src/lib/answer.test.ts
import assert from 'node:assert/strict'
import {
  biggestRisk, callAge, callLine, checkRows, checkStance, checkWords, firstSentence, forceRows, horizonText,
  percentText, placeLabels, pricePicture, pricePositions, priceText, watchPoints, weightedTarget,
} from './answer'

let passed = 0
function check(name: string, fn: () => void): void {
  try { fn(); passed++; console.log('  ok ', name) } catch (e) { console.error('  FAIL', name); console.error('   ', e); process.exitCode = 1 }
}
const scenarios = (rows: [string, number | null, number | null][]) => rows.map(([label, probability, price_target]) => ({ label, probability, price_target }))
const VISA = { currency: 'USD', entry_price: 364.15, scenarios: scenarios([['Bull', 20, 425.88], ['Base', 50, 331.56], ['Bear', 30, 283.37]]) }

check('a sentence ends at its full stop, not inside a number, a name or a short form', () => {
  assert.equal(firstSentence('Do not buy at the indicative ~$123. Wait for $108.'), 'Do not buy at the indicative ~$123.')
  assert.equal(firstSentence('Base value is $68.78 vs. the $106.79 price. Then wait.'), 'Base value is $68.78 vs. the $106.79 price.')
  assert.equal(firstSentence('It trades on the U.S. Exchange at 22.34x earnings'), 'It trades on the U.S. Exchange at 22.34x earnings')
  assert.equal(firstSentence(undefined), '')
})

check('prices read the way each market writes them', () => {
  assert.equal(priceText('USD', 364.15), '$364')
  assert.equal(priceText('USD', 364.15, true), '$364.15')
  assert.equal(priceText('EUR', 4), '€4.00')
  assert.equal(priceText('USc', 632), '632¢')
  assert.equal(priceText(null, 12.2), '12.20')
})

check('a percent is rounded and signed', () => {
  assert.equal(percentText(-7.73939310723602), '−7.7%')
  assert.equal(percentText(56.6), '+56.6%')
  assert.equal(percentText(0.04), '0%')
})

check('only an old call says how old it is', () => {
  const now = Date.parse('2026-12-29')
  assert.equal(callAge('2026-09-23', now), null)
  assert.equal(callAge('2026-07-03', now), '6 months old')
  assert.equal(callAge('2024-06-01', now), '2.6 years old')
  assert.equal(callAge(undefined, now), null)
})

check('a call that a second look cut says both, and any other says what to do', () => {
  assert.equal(callLine({ action: 'Hold', post_mortem_action: 'Trim' }, 'action'), 'Started as Hold. A second look cut it to Trim.')
  assert.equal(callLine({ decision: 'Avoid', suggested_action: 'Do not own it.', thesis_summary: 'Long.' }), 'Do not own it.')
  assert.equal(callLine({ action: 'Research More', thesis_summary: 'Wheat is short.' }, 'action'), 'Wheat is short.')
})

check('the time window is the first one named', () => {
  assert.equal(horizonText('12 months (primary scenarios); structural-erosion tail plays out over 24-36 months'), '12 months')
  assert.equal(horizonText('12-18 months'), '12 to 18 months')
  assert.equal(horizonText('until the deal closes'), null)
})

check('the price picture orders the cases and names the likeliest', () => {
  const picture = pricePicture(VISA, 'Watchlist', { price: 423, name: 'Price now' })!
  assert.deepEqual(picture.marks.map((m) => [m.price, m.name, m.note, m.tone]), [
    [283.37, 'If it goes badly', '30% chance', 'bad'], [331.56, 'Most likely', '50% chance', 'mid'], [425.88, 'If it goes well', '20% chance', 'good'],
  ])
  assert.deepEqual(picture.prices.map((p) => [p.key, p.price]), [['entry', 364.15], ['latest', 423]])
  assert.equal(picture.ramp, true)
  const at = pricePositions(picture)
  assert.equal(at.get(picture.marks[0].key), 8)
  assert.equal(at.get(picture.marks[2].key), 92)
})

check('on a short, the company doing badly is not drawn as the bad outcome', () => {
  const picture = pricePicture({ entry_price: 320, scenarios: scenarios([['Bull', 25, 336], ['Bear (structural)', 20, 6.86], ['Bear (cyclical)', 25, 20.9]]) }, 'Short Candidate', null)!
  assert.equal(picture.ramp, false)
  assert.deepEqual(picture.marks.map((m) => m.name), ['If the company does badly: structural', 'If the company does badly: cyclical', 'If the company does well'])
})

check('a middle case that is not the likeliest is not called likely', () => {
  const picture = pricePicture({ entry_price: 10, scenarios: scenarios([['Bull', 45, 12], ['Base', 30, 10], ['Bear', 25, 8]]) }, 'Buy', null)!
  assert.equal(picture.marks[1].name, 'Middle case')
})

check('a commodity call draws the levels it named, and nothing is drawn without a price', () => {
  const gold = { current_price: { value: 4192.4, currency: 'USD' }, key_levels: { support: 3860, resistance: 4438 } }
  const picture = pricePicture(gold, 'Trim', null)!
  assert.deepEqual(picture.marks.map((m) => [m.name, m.price]), [['Likely floor', 3860], ['Likely ceiling', 4438]])
  assert.equal(picture.ramp, false)
  assert.equal(pricePicture({ ...gold, current_price: { value: null } }, 'Trim', null), null)
  assert.equal(pricePicture({ ...gold, key_levels: { support: 5000, resistance: 4438 } }, 'Trim', null), null, 'a floor above the ceiling is not a range')
  assert.equal(pricePicture({ entry_price: 123 }, 'Watchlist', null), null)
})

check('the target is the engine\'s own, or its cases weighted, or nothing', () => {
  assert.equal(weightedTarget(VISA, 336), 336)
  assert.equal(Math.round(weightedTarget(VISA)! * 100) / 100, 335.97)
  assert.equal(weightedTarget({ scenarios: scenarios([['Bull', 20, 10], ['Base', 50, 8]]) }), null, 'chances that do not add up')
  assert.equal(weightedTarget({ scenarios: scenarios([['Bull', 50, 10], ['Base', 50, null]]) }), null)
  assert.equal(weightedTarget({}), null)
})

check('labels that would touch move a row on, and none leaves the line', () => {
  assert.deepEqual(placeLabels([100, 150, 400], [80, 80, 80], 420), [{ left: 60, row: 0 }, { left: 110, row: 1 }, { left: 340, row: 0 }])
  assert.deepEqual(placeLabels([5], [80], 420), [{ left: 0, row: 0 }])
})

check('each check lands on the side its own verdict says', () => {
  const side: [string, string][] = [
    ['High-quality business — strong stable moat, no hard disqualifier', 'for'],
    ['Solid, not Fortress; strict leverage is low', 'for'],
    ['Aligned and competent; Governance Score 72/100', 'for'],
    ['Average business — business quality 48', 'mixed'],
    ['Mixed earnings setup with material concerns', 'mixed'],
    ['Catalysts exist but timing vague', 'mixed'],
    ['Fairly valued, leaning expensive', 'mixed'],
    ['Low-quality business', 'against'],
    ['Misaligned or weak stewardship; Governance Rating Weak', 'against'],
    ['Materially overvalued; $68.78 base value versus $106.79', 'against'],
    ['Stretched', 'against'],
    ['Not assessable', 'unchecked'],
    ['Insufficient benchmark evidence', 'unchecked'],
    ['Narrow economic moat; AWS dominates', 'unsorted'],
    ['', 'unsorted'],
  ]
  for (const [verdict, expected] of side) assert.equal(checkStance(verdict), expected, verdict)
})

check('a concern named after the verdict does not move it, and stays in the words', () => {
  assert.equal(checkStance('Solid; but serious covenant risk'), 'for')
  assert.equal(checkWords('Solid; but serious covenant risk'), 'Solid; but serious covenant risk')
})

check('notes the checks leave for one another are not read out', () => {
  assert.equal(checkWords('Average business, worth deeper work'), 'Average business')
  assert.equal(checkWords(''), '')
})

check('the checks come best first, and an old record with only scores says so', () => {
  const rows = checkRows({ module_scores: {
    valuation: { verdict: 'Materially overvalued' }, 'balance-sheet': { verdict: 'Solid' }, 'competitive-intel': { verdict: 'Not assessable' }, earnings: { verdict: 'Mixed earnings setup' }, catalyst: 68,
  } })
  assert.deepEqual(rows.map((row) => row.stance), ['for', 'mixed', 'against', 'unsorted', 'unchecked'])
  assert.equal(rows[0].name, 'Balance sheet')
  assert.equal(rows[3].words, 'Scored 68 out of 100, no verdict recorded')
  assert.deepEqual(checkRows({}), [])
})

check('what pushes a price has a direction, and an unknown word is shown on no side', () => {
  assert.deepEqual(forceRows({ net_macro: 'headwind', positioning: 'crowded long', curve: 'backwardation', balance: 'balanced' }).map((row) => [row.key, row.push]),
    [['net_macro', 'down'], ['positioning', 'down'], ['curve', 'up'], ['balance', 'none']])
  assert.deepEqual(forceRows({ curve: 'sideways' }), [{ key: 'curve', name: 'Cost of holding it', push: 'none', words: 'Sideways' }])
})

check('risks and tests are read from every shape records have used', () => {
  assert.equal(biggestRisk({ key_risks: ['ETF reversal', 'Rates'] }), 'ETF reversal')
  assert.equal(biggestRisk({ killer_risk: 'The deal breaks', key_risks: ['x'] }), 'The deal breaks')
  assert.equal(biggestRisk({}), '')
  assert.deepEqual(watchPoints({ kill_criteria: ['Margin below 30% — growth is being bought', { condition: 'Deal blocked', what_it_means: 'The premium goes' }, { criterion: 'Q3 sales above 11%', monitor: '10-Q' }, {}, ''] }), [
    { what: 'Margin below 30%', note: 'Growth is being bought' }, { what: 'Deal blocked', note: 'The premium goes' }, { what: 'Q3 sales above 11%', note: '10-Q' },
  ])
  assert.deepEqual(watchPoints({}), [])
})

console.log(`\nanswer.test.ts: ${passed} passed`)
