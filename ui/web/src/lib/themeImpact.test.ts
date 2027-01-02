// The words and the reader's what-if behind "If it plays out" on the Screening panel (themeImpact.ts).
// Run: npx tsx src/lib/themeImpact.test.ts
import assert from 'node:assert/strict'
import { callsOf, change, changeSpan, impactFlags, impactHead, impactLines, metricOf, pageDay, pageTitle, partSpan, pastPages, price, priceSpan, readPercent, ruleUse, salesCase, whyNone } from './themeImpact'
import type { CompanyImpact, ImpactDriver, ScreenImpact } from '../../../shared/theme-impact'
import type { ScreenCompany } from '../../../shared/theme-screen'

const page = { url: 'https://example.com/guide', publisher: 'Example', published: null, opened: '2026-12-31' }
const driver: ImpactDriver = { name: 'Brent crude oil', unit: '$ a barrel', period: '2027 average', direction: 'down', low: 77, high: 85, agree: [{ name: 'A', value: 77 }, { name: 'B', value: 85 }], against: [], now: { value: 90.8, at: '2026-12-24', name: 'Wire', url: 'https://example.com/now' }, past: { value: 86.3, from: '2025-10-01', to: '2026-09-30', pages: [] } }
const oil: CompanyImpact = { metric: 'Earnings', basis: 'after_tax', currency: 'USD', rule: { price: 'Brent', unit: '$ a barrel', per: 1, used: 13.8 }, year: '2026', says: 'x', gap: 'y', page, past: { low: -5580, high: -780 }, now: { low: -8280, high: -3480 } }

// Amounts: the sign, the unit and no more figures than the rule carries.
assert.deepEqual([change(-5580), change(780), change(-154.8), change(22.8, 'CAD'), change(999.6), change(120_000), change(4.26), change(0), change(-0.01), change(40, 'TWD')], ['−$5.6bn', '+$780m', '−$155m', '+C$23m', '+$1.0bn', '+$120bn', '+$4.3m', '$0m', '$0m', '+TWD 40m'])
assert.equal(changeSpan({ low: -300, high: 1200 }), '−$300m to +$1.2bn'); assert.equal(changeSpan({ low: 50, high: 50 }), '+$50m', 'one forecast is one number')
assert.equal(partSpan(-28.4, 3.6), '−28% to +4%'); assert.equal(partSpan(0.2, 0.3), '0%')
assert.deepEqual([priceSpan(driver), price(90.8, '$ a barrel'), price(12837.07, '$ a tonne'), priceSpan({ low: 3875, high: 3875, unit: '$ an ounce' }), price(17.57, 'US cents a pound'), price(0.01, '$ a gallon')], ['$77 to $85 a barrel', '$90.8 a barrel', '$12,837 a tonne', '$3,875 an ounce', '17.6 US cents a pound', '$0.01 a gallon'])

// Each change says what it is measured from.
assert.deepEqual(impactLines({ ...oil, past_of: { low_pct: -28, high_pct: -3.9, income_m: 20_000, end: '2026-09-30', url: 'https://www.sec.gov/x' } }, driver), [
  { from: 'Against the past year', change: '−$5.6bn to −$780m', at: '$86.3 a barrel on average, Oct 2025 to Sept 2026', part: '−28% to −4% of net income, year to 30 Sept 2026' },
  { from: 'Against the latest price', change: '−$8.3bn to −$3.5bn', at: '$90.8 a barrel on 24 Dec, held for a year' }])
assert.deepEqual(impactLines({ ...oil, past: undefined, now: { low: 131.6, high: 313.1 }, now_of: { low_pct: 3.9, high_pct: 9.3, value_m: 3365, period: '2027' } }, driver), [{ from: 'Against the latest price', change: '+$132m to +$313m', at: '$90.8 a barrel on 24 Dec, held for a year', part: '+4% to +9% of the $3.4bn it expects for 2027' }], 'an outlook is a size to compare with and never what the change is measured from')
assert.deepEqual([metricOf(oil), metricOf({ ...oil, metric: 'Fuel bill', basis: 'cost' }), metricOf({ ...oil, basis: 'not_stated' })], ['Earnings, after tax', 'Fuel bill, before tax', 'Earnings, before or after tax not stated'])

// How far the rule was carried, its date, and what is marked on it.
const used = (rule: Partial<CompanyImpact['rule']>, more: Partial<CompanyImpact> = {}): CompanyImpact => ({ ...oil, ...more, rule: { ...oil.rule, ...rule } })
assert.deepEqual([ruleUse(oil), ruleUse(used({ price: 'jet fuel', unit: '$ a gallon', per: 0.01, used: 0.329 })), ruleUse(used({ price: 'fuel cost', unit: '%', per: 10, used: 15.2 }, { year: '2027' })), ruleUse(used({ unit: '$ an ounce', per: 100, used: 785, written: { low: 4500, high: 4500 }, at: { low: 3653, high: 4438 } }))],
  ['2026 rule for $1 a barrel, used for up to $13.8', '2026 rule for $0.01 a gallon, used for up to $0.33', '2027 rule for 10%, used for up to 15%', '2026 rule for $100 an ounce, used for up to $785, written at $4,500 an ounce'])
assert.deepEqual([pageDay({ ...page, published: '2026-01-30' }), pageDay({ ...page, published: '2026-11' }), pageDay(page), pageTitle({ ...page, place: 'p.3' })], ['30 Jan 2026', 'Nov 2026', 'no date', 'Example, p.3, no date'])
// A forecast and a past average each say how old their page is, and who retells it. One page for four quarters is one link.
assert.deepEqual(callsOf([{ name: 'ING', value: 77, published: '2026-12-11', via: 'A Paper, in Spanish' }, { name: 'EIA', value: 85, published: '2026-12' }, { name: 'C', value: 86 }], '$ a barrel').map((c) => `${c.price} ${c.note}`), ['$77 11 Dec 2026, via A Paper', '$85 Dec 2026', '$86 no date'])
assert.deepEqual(pastPages({ ...driver, past: { ...driver.past, pages: [{ period: 'Q4 2025', value: 1, page }, { period: 'Q1 2026', value: 2, page }, { period: 'Q2 2026', value: 3, page: { ...page, url: 'https://example.com/b', published: '2026-11' } }] } }), [{ url: page.url, label: 'Q4 2025, Q1 2026', note: 'Example, no date' }, { url: 'https://example.com/b', label: 'Q2 2026', note: 'Example, Nov 2026' }])
const marks = (c: CompanyImpact) => impactFlags(c, driver).map((f) => `${f.tag}: ${f.why}`)
assert.deepEqual(marks(oil), ['2026 rule: Written for 2026, used for 2027'])
assert.deepEqual([marks({ ...oil, year: '2027' }), marks({ ...oil, year: '2027 to 2028' }), marks({ ...oil, year: '2026 to 2027' })], [[], [], []], 'a rule for the year of the price needs no mark')
assert.deepEqual(marks(used({ price: 'liquids price', written: { low: 60, high: 70 }, at: { low: 77, high: 90.8 }, stretched: true }, { assumes: 'It moves by the same dollars', old: '2026 has ended' })), ['Stand-in: The rule is for liquids price. Assumed: It moves by the same dollars', 'Stretched: Written for $60 to $70 a barrel, used at $77 to $90.8 a barrel', 'Old rule: 2026 has ended'], 'an old rule is not also called one for another year')

// The row above the funnel, and why a company has no number.
const worked: ScreenImpact = { state: 'ok', driver, companies: { CVX: oil }, looked: { COP: { why: 'Its outlook gives no rule', page } } }
assert.deepEqual([impactHead(worked), impactHead({ ...worked, companies: {} }), impactHead({ state: 'none', why: 'x' })], [{ title: 'Brent crude oil at $77 to $85 a barrel', count: '1 company' }, { title: 'Brent crude oil at $77 to $85 a barrel', count: '0 companies' }, { title: 'Not estimated', count: null }])
assert.deepEqual([whyNone(worked, 'COP'), whyNone(worked, 'EOG'), whyNone({ state: 'none', why: 'No price' }, 'EOG')], [{ text: 'Its outlook gives no rule', url: page.url }, { text: 'Nobody has looked yet for its rule on Brent crude oil' }, { text: 'No price' }])

// The reader's own change in sales: 10% of $2,000m at an 18% operating and a 40% gross margin.
const filed = { from: 'filing' as const, at: '2026-09-30' }
const co = (extra: Partial<ScreenCompany> = {}) => ({ sales_musd: 2000, gross_margin_pct: 40, sources: { sales: filed, margin: filed }, more: { from: 'filing', at: '2026-09-30', values: { operating_margin: 18 } }, ...extra }) as ScreenCompany
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`)
const up = salesCase(co(), 10)!; near(up.low, 36); near(up.high, 80); near(up.low_pct, 10); near(up.high_pct, 80 / 3.6)
const down = salesCase(co(), -10)!; near(down.low, -80); near(down.high, -36)
assert.deepEqual([up.from, up.end], ['filing', '2026-09-30'])
for (const [why, extra] of Object.entries({
  'no sales': { sales_musd: null }, 'no gross margin': { gross_margin_pct: null }, 'no other numbers': { more: null }, 'no operating margin': { more: { from: 'filing', at: '2026-09-30', values: {} } },
  'an operating loss': { more: { from: 'filing', at: '2026-09-30', values: { operating_margin: -4 } } }, 'margins that cannot both be right': { gross_margin_pct: 12 },
  'another period': { sources: { sales: filed, margin: { ...filed, at: '2026-06-30' } } }, 'another source': { sources: { sales: { from: 'annual', at: '2026-09-30' }, margin: filed } },
  'a margin read on its own day': { more: { from: 'filing', at: '2026-09-30', values: { operating_margin: 18 }, read: { operating_margin: '2025-12-31' } } },
  'a source that is closed': { sources: { sales: { from: 'finviz', at: '2026-12-30' }, margin: { from: 'finviz', at: '2026-12-30' } }, more: { from: 'finviz', at: '2026-12-30', values: { operating_margin: 18 } } },
} as Record<string, Partial<ScreenCompany>>)) assert.equal(salesCase(co(extra), 10), null, why)
assert.deepEqual([readPercent('-15'), readPercent('−15 %'), readPercent('+7,5'), readPercent(''), readPercent('-'), readPercent('-120'), readPercent('abc')], [-15, -15, 7.5, null, null, null, null])
console.log('themeImpact: amounts, what a change is measured from, what a rule is marked with, gaps, the what-if on sales')
