// What a theme would do to a company's own numbers (theme-impact.ts).
//
// What this proves, and why each part can fail:
//   1. the sum: a price change times the company's rule, in the rule's own unit, from the past four quarters and from today;
//   2. only forecasts for the right period and on the theme's side make the range, and the others are told beside it;
//   3. no number where a part is missing: no forecast, none that agrees, another unit, a reused ticker, no rule;
//   4. a share of net income only like for like: after tax, in dollars, for the same four quarters, and with a profit;
//   5. a rule used for another price, outside the prices it was written for or after its year is marked, and only then;
//   6. the published map on the published boards gives the numbers worked out by hand here;
//   7. the route sends it, keeps the screen when the map is broken or gone, and the page reads what is sent.
// Run: npx tsx test/theme-impact.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { parseImpactMap, themeImpact, type ImpactMap } from '../src/theme-impact'
import { registerThemeScreen, sameCompany, type ScreenRow } from '../src/theme-screen'
import { parseThemeBoard, type ThemeBoard } from '../../shared/theme-board'
import { isThemeScreenRead } from '../../shared/theme-screen'
import { readImpact, type ScreenImpact } from '../../shared/theme-impact'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const json = (rel: string) => JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'))
const page = { url: 'https://example.com/guide', publisher: 'Example', published: null, opened: '2026-12-31' }
const rule = (tickers: string[], name: string, more: object = {}) => ({ tickers, name, driver: 'metal', metric: 'Net income', basis: 'after_tax', of_net_income: true, year: '2026', rule: { price: 'metal', per: 1, unit: '$ a tonne', effect_m: 10, currency: 'USD', moves: 'with' }, says: 'One dollar is $10 million.', gap: 'Costs.', source: page, ...more })
const sheet = () => structuredClone({
  schema_version: 'theme-impact/v1', as_of: '2026-12-31', outlook_board: 'commodity/themes/board.json',
  drivers: [{ id: 'metal', commodity: 'Metal', unit: '$ a tonne', period: '2027 average', units: { '$ a pound': 2000 }, past: [
    { period: 'Q4 2025', from: '2025-10-01', to: '2025-12-31', value: 173, source: page }, { period: 'January to September 2026', from: '2026-01-01', to: '2026-09-30', value: 100, source: page }] }],
  themes: [{ theme_id: 'up', driver: 'metal', direction: 'up' }, { theme_id: 'down', driver: 'metal', direction: 'down' }, { theme_id: 'why', none: 'The path already holds it.', source: page }],
  companies: [
    rule(['AAA', 'AAA.L'], 'Alpha'),
    rule(['PND'], 'Pound Works', { rule: { price: 'metal', per: 0.01, unit: '$ a pound', effect_m: 30, currency: 'CAD', moves: 'with' } }),
    rule(['BUY'], 'Buyer', { basis: 'cost', metric: 'Metal bill', rule: { price: 'metal', per: 1, unit: '$ a tonne', effect_m: 5, currency: 'USD', moves: 'against' } }),
    rule(['PCT'], 'Percent Lines', { rule: { price: 'fuel', per_pct: 10, effect_m: 200, currency: 'USD', moves: 'against' }, outlook: { value_m: 4000, period: '2027' }, assumes: 'Fuel follows the metal' }),
  ],
  looked: [{ tickers: ['NON'], name: 'Nonesuch', driver: 'metal', why: 'No rule in its results', source: page }],
})
const map = (change: (m: any) => void = () => {}): ImpactMap => { const m = sheet(); change(m); const parsed = parseImpactMap(m); assert.ok(parsed); return parsed }
const outlook = (forecasts: [string, number, string][], now = 110, unit = '$ a tonne') => ({
  sources: [{ source_id: 'bank', name: 'The Bank', documents: [{ doc_id: 'note', url: 'https://example.com/note', published: '2026-12-11', via: 'A Paper' }] }],
  themes: [{ price_outlook: [{ commodity: 'Metal', unit, latest: { value: now, as_of: '2026-12-24', source_name: 'Wire', url: 'https://example.com/now' }, forecasts: forecasts.map(([source_id, value, period]) => ({ source_id, doc_id: 'note', value, period })) }] }],
}) as unknown as ThemeBoard
const CALLS = outlook([['bank', 120, '2027 average'], ['house', 140, '2027 average'], ['bear', 90, '2027 average'], ['bank', 500, 'end of 2027'], ['lines', 130, '2027 average, airline budget']])
type Filing = { end: string; url: string; return_of?: { income: number; equity: number } } | null
const co = (ticker: string, name: string, filing: Filing = null) => ({ ticker, name, filing })
const ask = (theme_id: string, companies: ReturnType<typeof co>[], m = map(), board: ThemeBoard | null = CALLS, today = '2026-12-31') => { const r = themeImpact(m, board, { theme_id }, companies, sameCompany, today); assert.deepEqual(readImpact(JSON.parse(JSON.stringify(r))), JSON.parse(JSON.stringify(r)), 'the page reads what the server makes'); return r }
const ok = (r: ScreenImpact) => { assert.equal(r.state, 'ok', JSON.stringify(r)); return r as Extract<ScreenImpact, { state: 'ok' }> }
const none = (r: ScreenImpact) => { assert.equal(r.state, 'none', JSON.stringify(r)); return (r as Extract<ScreenImpact, { state: 'none' }>).why }

{ // 1 and 2. The past four quarters: (92 days x 173 + 273 x 100) / 365 = 118.4. Up means 120 to 140 against today's 110.
  const r = ok(ask('up', [co('AAA', 'Alpha Inc'), co('PND', 'Pound Works'), co('BUY', 'Buyer Corp'), co('PCT', 'Percent Lines')]))
  assert.deepEqual([r.driver.low, r.driver.high, r.driver.past.value], [120, 140, 118.4])
  assert.deepEqual([r.driver.agree.map((c) => [c.name, c.value]), r.driver.against.map((c) => c.value)], [[['The Bank', 120], ['lines (airline budget)', 130], ['house', 140]], [90]], 'the end of 2027 is no average, and the one that says less is told')
  assert.equal(r.driver.agree[0].url, 'https://example.com/note')
  assert.deepEqual(r.driver.agree.map((c) => [c.published, c.via]), [['2026-12-11', 'A Paper'], [undefined, undefined], [undefined, undefined]], 'the reader sees how old a forecast is, and who retells it')
  assert.deepEqual([r.companies.AAA.now, r.companies.AAA.past], [{ low: 100, high: 300 }, { low: 16, high: 216 }])
  // $0.01 a pound is $20 a tonne: 10 and 30 dollars are worth 15 and 45.
  assert.deepEqual([r.companies.PND.now, r.companies.PND.currency], [{ low: 15, high: 45 }, 'CAD'])
  assert.deepEqual(r.companies.BUY.now, { low: -150, high: -50 }, 'a buyer loses by a higher price, and the low end stays the low one')
  // 120 is 9.09% above 110: 200 for each 10% is 181.8. Its own outlook of 4,000 is there for the size: 4.5% of it.
  const pct = (found: typeof r) => { const { now, now_of, past, assumes } = found.companies.PCT; return { now, now_of, past, assumes } }
  assert.deepEqual(pct(r), { now: { low: -545.5, high: -181.8 }, now_of: { low_pct: -13.6, high_pct: -4.5, value_m: 4000, period: '2027' }, past: undefined, assumes: 'Fuel follows the metal' })
  // A newer price on the board moves the change, and the outlook stays what the company said: so the change is from the price.
  const later = ok(ask('up', [co('PCT', 'Percent Lines')], map(), outlook([['bank', 120, '2027 average'], ['house', 140, '2027 average']], 100)))
  assert.deepEqual([later.driver.now.value, pct(later).now, pct(later).now_of], [100, { low: -800, high: -400 }, { low_pct: -20, high_pct: -10, value_m: 4000, period: '2027' }])
  assert.deepEqual(Object.keys(later.companies.PCT).filter((k) => /outlook/.test(k)), [], 'nothing is called a change from the outlook')
  const down = ok(ask('down', [co('AAA', 'Alpha')])); assert.deepEqual([down.driver.low, down.driver.high, down.companies.AAA.now], [90, 90, { low: -200, high: -200 }])
}
{ // 3. No number, and the reason.
  assert.match(none(ask('other', [])), /has been worked out/); assert.equal(none(ask('why', [])), 'The path already holds it.')
  assert.match(none(ask('up', [], map(), null)), /could not be read/)
  assert.match(none(ask('up', [], map(), outlook([['bank', 500, 'end of 2027']]))), /No source gives a 2027 average for Metal/)
  assert.match(none(ask('up', [], map(), outlook([['bank', 90, '2027 average'], ['house', 110, '2027 average']]))), /No source expects a 2027 average above the Metal price of 24 Dec/, 'the same as today is not above it')
  assert.match(none(ask('up', [], map(), outlook([['bank', 1, '2027 average']], 1, '$ a pound'))), /No price forecasts for Metal/, 'a row in another unit is never multiplied')
  assert.match(none(ask('up', [], map((m) => { m.themes[0].driver = 'gone' }))), /has been worked out/)
  const r = ok(ask('up', [co('AAA', 'Another Company'), co('NON', 'Nonesuch plc'), co('ZZZ', 'Nobody Looked'), co('AAA.L', 'Alpha plc')]))
  assert.deepEqual([Object.keys(r.companies), Object.keys(r.looked), r.looked.NON.why], [['AAA.L'], ['NON'], 'No rule in its results'], 'a reused ticker brings no rule, and the same company at home has it')
  assert.deepEqual(ok(ask('up', [co('AAA', 'Alpha')], map((m) => { m.companies[0].rule.unit = '$ a kilo' }))).companies, {}, 'a rule in a unit nobody can convert gives nothing')
}
{ // 4. The share of net income.
  const filing = (more: Partial<NonNullable<Filing>> = {}): Filing => ({ end: '2026-09-30', url: 'https://www.sec.gov/x', return_of: { income: 2e9, equity: 1e10 }, ...more })
  const share = (f: Filing, m = map()) => ok(ask('up', [co('AAA', 'Alpha', f)], m)).companies.AAA.past_of
  assert.deepEqual(share(filing()), { low_pct: 0.8, high_pct: 10.8, income_m: 2000, end: '2026-09-30', url: 'https://www.sec.gov/x' })
  assert.deepEqual([share(null), share(filing({ return_of: undefined })), share(filing({ return_of: { income: -1e9, equity: 1e10 } })), share(filing({ end: '2026-06-30' }))], [undefined, undefined, undefined, undefined], 'no filing, no income, a loss, another year')
  assert.ok(share(filing({ end: '2026-10-31' })), 'a year that ends a month later is still the same one')
  for (const change of [{ basis: 'ebitda' }, { of_net_income: undefined }, { rule: { ...rule([], '').rule, currency: 'CAD' } }]) assert.equal(share(filing(), map((m) => Object.assign(m.companies[0], change))), undefined, JSON.stringify(change))
}
{ // 5. How the rule was used. The prices are 120 and 140, from 110 today and 118.4 on average.
  const used = (more: object = {}, today?: string, ticker = 'AAA') => ok(ask('up', [co(ticker, ticker === 'AAA' ? 'Alpha' : ticker === 'PND' ? 'Pound Works' : 'Percent Lines')], map((m) => Object.assign(m.companies[0].rule, more)), CALLS, today)).companies[ticker]
  assert.deepEqual(used().rule, { price: 'metal', unit: '$ a tonne', per: 1, used: 30 }, '140 is 30 above today: thirty times what it was written for')
  assert.deepEqual([used({}, undefined, 'PND').rule, used({}, undefined, 'PCT').rule], [{ price: 'metal', unit: '$ a pound', per: 0.01, used: 0.015 }, { price: 'fuel', unit: '%', per: 10, used: 27.273 }], 'in the rule’s own unit, and in percent')
  assert.deepEqual(used({ written: { low: 100, high: 130 } }).rule, { price: 'metal', unit: '$ a tonne', per: 1, used: 30, written: { low: 100, high: 130 }, at: { low: 110, high: 140 }, stretched: true })
  assert.equal(used({ written: { low: 112, high: 150 } }).rule.stretched, true, 'the price it is measured from counts too')
  assert.equal(used({ written: { low: 110, high: 140 } }).rule.stretched, undefined); assert.equal(used({ written: { low: 90, high: 90 } }).rule.stretched, undefined, 'one price is no range')
  assert.deepEqual([used().old, used({}, '2027-01-01').old], [undefined, '2026 has ended. Its new rule is not in yet'])
  const late = (year: string, stale?: string) => ok(ask('up', [co('AAA', 'Alpha')], map((m) => Object.assign(m.companies[0], { year, ...(stale ? { stale } : {}) })), CALLS, '2027-06-01')).companies.AAA.old
  assert.deepEqual([late('2026 to 2027'), late('2027', 'A newer one exists')], [undefined, 'A newer one exists'])
}
{ // The shape check: a broken part makes no map at all.
  const broken: ((m: any) => void)[] = [(m) => { m.schema_version = 'v2' }, (m) => { m.companies[0].rule.effect_m = '10' }, (m) => { m.companies[0].rule.effect_m = 0 }, (m) => { delete m.companies[0].rule.unit }, (m) => { m.companies[0].rule.moves = 'both' }, (m) => { m.companies[0].source.url = 'http://example.com' }, (m) => { m.drivers[0].past = [] }, (m) => { m.drivers[0].past[0].from = 'autumn' }, (m) => { m.drivers[0].units['$ a pound'] = 0 }, (m) => { m.themes[0].direction = 'sideways' }, (m) => { m.companies = null }, (m) => { delete m.companies[0].rule.price }, (m) => { m.companies[0].rule.written = { low: 5 } }, (m) => { m.companies[0].year = 'next' }, (m) => { m.companies[0].stale = '' }, (m) => { m.looked[0].why = '' }]
  broken.forEach((change, i) => { const m = sheet(); change(m); assert.equal(parseImpactMap(m), null, `broken part ${i}`) })
  assert.equal(parseImpactMap(null), null)
  const sent = JSON.parse(JSON.stringify(ask('up', [co('AAA', 'Alpha')])))
  assert.equal(readImpact(undefined), null); assert.equal(readImpact({ ...sent, driver: { ...sent.driver, low: '120' } }), null); assert.equal(readImpact({ ...sent, companies: { AAA: { ...sent.companies.AAA, now: { low: 3, high: 1 } } } }), null)
  assert.equal(readImpact({ ...sent, companies: { AAA: { ...sent.companies.AAA, rule: undefined } } }), null, 'no number without how its rule was used')
}
{ // 6. The published files. The board moves, so the sum is checked against its own row, by hand, for one rule of each kind.
  const real = parseImpactMap(json('screener/themes/impact_map.json')); assert.ok(real)
  const board = parseThemeBoard(json(real.outlook_board)); assert.ok(board.ok)
  const names: Record<string, string> = Object.fromEntries(real.companies.flatMap((c) => c.tickers.map((t) => [t, c.name])))
  for (const t of real.themes.filter((x) => x.driver)) {
    const r = ask(t.theme_id, Object.entries(names).map(([ticker, name]) => co(ticker, name)), real, board.board)
    if (r.state === 'none') { console.log(`theme-impact: ${t.theme_id} has no number today: ${r.why}`); continue }
    const { low, high, now, past } = r.driver
    assert.ok(t.direction === 'up' ? low > now.value : high < now.value)
    const by = (ticker: string, per: number, effect: number, from: number) => { const mine = r.companies[ticker]; const got = from === now.value ? mine.now! : mine.past!
      for (const [end, value] of [[low, got.low], [high, got.high]]) assert.ok(Math.abs((end - from) / per * effect - value) < 0.2, `${ticker}: ${value}`) }
    if (r.companies.CVX) { by('CVX', 1, 600, now.value); by('CVX', 1, 600, past.value); by('DAL', 0.01 * 42, 40, now.value); by('UAL', 1, 116, now.value); by('OXY', 1, 240 + 25, past.value); assert.ok(r.companies.TTE.rule.stretched, 'its page writes the rule for $60 to $70') }
    if (r.companies.NEM) { by('NEM', 100, 505, past.value); by('B', 100, 270, now.value) }
    if (r.companies.FCX) { by('FCX', 0.1 * 2204.62, 390, now.value); by('SCCO', 0.1 * 2204.62, 120, past.value); assert.equal(r.companies.FCX.rule.stretched, undefined) }
    for (const [ticker, mine] of Object.entries(r.companies)) assert.equal(!!mine.assumes, !r.driver.name.toLowerCase().startsWith(mine.rule.price.toLowerCase()), `${ticker}: a stand-in is said, and only a stand-in`)
  }
}
{ // 7. The route.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-impact-'))
  try {
    const put = (rel: string, value: unknown) => { const file = path.join(root, rel); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value)) }
    const board = json('frameworks/screener/fixtures/theme_board.json'); const first = board.themes[0]
    put('screener/themes/board.json', board); put('frameworks/screener/theme_sources.json', json('frameworks/screener/theme_sources.json'))
    put('screener/themes/screen_map.json', { schema_version: 'theme-screen-map/v1', as_of: '2026-12-30', themes: [{ theme_id: first.theme_id, rows: first.sectors.map((s: any) => ({ side: s.side, sub_sector: s.sub_sector, industries: ['Copper'] })), suppliers: [] }] })
    const row = { ticker: 'FCX', company: 'Freeport-McMoRan Inc', price: 10, currency: 'USD', retrieved_at: '2026-12-30T05:00:00.000Z', signals: {}, window: null, finviz: { overview: { source_url: 'https://finviz.com/', retrieved_at: '2026-12-30T05:00:00.000Z', text: { industry: 'Copper', sector: 'Basic Materials', country: 'USA', exchange: 'NYSE' }, numbers: { averageVolume: 1 } } } } as unknown as ScreenRow
    const app = Fastify()
    registerThemeScreen(app, { repoRoot: root, universe: async () => ({ rows: [row], news: { state: 'read', days: 90, reports: 1, newest: '2026-12-30T04:40:00Z' }, failed: null }), filings: async () => null })
    const see = async () => { const body = (await app.inject({ url: `/api/swarm/theme-screen?swarm=screener&theme=${first.theme_id}` })).json(); assert.equal(body.state, 'ok'); assert.ok(isThemeScreenRead(body)); return readImpact(body.impact)! }
    assert.match(none(await see()), /No company rules are published yet/)
    put('screener/themes/impact_map.json', '{ not json'); assert.match(none(await see()), /could not be read/)
    const real = json('screener/themes/impact_map.json'); real.themes = [{ theme_id: first.theme_id, driver: 'copper', direction: 'up' }]; put('screener/themes/impact_map.json', real)
    assert.match(none(await see()), /forecasts for Copper could not be read/, 'the commodity board is not there')
    put('commodity/themes/board.json', json('commodity/themes/board.json')); put('frameworks/commodity/theme_sources.json', json('frameworks/commodity/theme_sources.json'))
    const got = await see(); if (got.state === 'ok') assert.deepEqual([Object.keys(got.companies), got.companies.FCX.metric], [['FCX'], 'EBITDA']); else assert.match(got.why, /No source/)
    await app.close()
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
}
console.log('theme-impact: the sum, forecasts that agree, honest gaps, share of net income, how a rule was used, published files, route')
