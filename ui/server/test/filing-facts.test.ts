// What US companies report, read from the SEC once a day (filing-facts.ts).
// It proves: a quarter is compared with the same quarter a year before, also when the company never filed it on its
// own; a year is the twelve months to the newest quarter; figures that do not add up are left out; the newest quarter
// wins and an older one fills a gap; a failed or suddenly thin read keeps the last good file; one good read a day.
// Run: npx tsx test/filing-facts.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SEC_TICKERS_URL, accountsOf, createFilingFacts, createForeignFilings, frameUrl, isFilingFacts, latestFiledQuarter, parseFrame, parseTickers, quarterTo, withForeign, yearTo, type Fact, type Flow } from '../src/filing-facts'

const DAY = 86_400_000
const start = Date.parse('2026-12-30T06:00:00Z')
assert.deepEqual(latestFiledQuarter(start), { year: 2026, quarter: 3 })
assert.deepEqual(latestFiledQuarter(Date.parse('2026-11-10T00:00:00Z')), { year: 2026, quarter: 2 }, 'six weeks after a quarter ends most filers are not in yet')
assert.deepEqual(latestFiledQuarter(Date.parse('2027-01-20T00:00:00Z')), { year: 2026, quarter: 3 })
assert.match(frameUrl('Revenues', 'CY2026Q3'), /us-gaap\/Revenues\/USD\/CY2026Q3\.json$/)
assert.match(frameUrl('PropertyPlantAndEquipment', 'CY2025Q4I', 'TWD', 'ifrs-full'), /ifrs-full\/PropertyPlantAndEquipment\/TWD\/CY2025Q4I\.json$/)

// Two companies as they filed (sales, in millions of dollars). Caterpillar closes its year in December. Apple closes
// it in September, so its newest quarter exists only as the year less the other three.
const facts = (rows: [string, string, number][]): Fact[] => rows.map(([from, to, val]) => ({ start: from, end: to, val: val * 1e6, accn: '0000018230-26-000057' }))
const caterpillar: Flow = {
  quarters: facts([['2024-10-01', '2024-12-31', 16215], ['2025-01-01', '2025-03-31', 14249], ['2025-04-01', '2025-06-30', 16569], ['2025-07-01', '2025-09-30', 17638],
    ['2026-01-01', '2026-03-31', 17415], ['2026-04-01', '2026-06-30', 20543], ['2026-07-01', '2026-09-30', 20682]]),
  years: facts([['2024-01-01', '2024-12-31', 64809], ['2025-01-01', '2025-12-31', 67589]]) }
const apple: Flow = {
  quarters: facts([['2024-09-29', '2024-12-28', 124300], ['2024-12-29', '2025-03-29', 95359], ['2025-03-30', '2025-06-28', 94036],
    ['2025-09-28', '2025-12-27', 143756], ['2025-12-28', '2026-03-28', 111184], ['2026-03-29', '2026-06-27', 109417]]),
  years: facts([['2023-10-01', '2024-09-28', 391035], ['2024-09-29', '2025-09-27', 416161], ['2025-09-28', '2026-09-26', 478834]]) }
const on = (day: string) => Date.parse(day)
assert.equal(quarterTo(caterpillar, on('2026-09-30')), 20682e6)
assert.equal(yearTo(caterpillar, on('2026-09-30')), (67589 + 17415 + 20543 + 20682 - 14249 - 16569 - 17638) * 1e6, 'the last year, with its new quarters in and the old ones out')
assert.equal(quarterTo(caterpillar, on('2025-12-31')), (67589 - 14249 - 16569 - 17638) * 1e6, 'the last quarter of a year is what the other three leave')
assert.equal(quarterTo(apple, on('2026-09-26')), (478834 - 143756 - 111184 - 109417) * 1e6)
assert.equal(quarterTo(apple, on('2025-09-27')), (416161 - 124300 - 95359 - 94036) * 1e6)
assert.equal(yearTo(apple, on('2026-09-26')), 478834e6)
assert.equal(yearTo(apple, on('2026-06-27')), (416161 + 143756 + 111184 + 109417 - 124300 - 95359 - 94036) * 1e6)
// Where the filings do not add up there is no figure.
assert.equal(quarterTo({ ...apple, quarters: apple.quarters.slice(0, 5) }, on('2026-09-26')), null, 'one of the three quarters is missing')
assert.equal(yearTo({ ...caterpillar, quarters: caterpillar.quarters.filter((q) => q.end !== '2026-06-30') }, on('2026-09-30')), null, 'a hole in the new year')
assert.equal(yearTo({ ...caterpillar, quarters: caterpillar.quarters.filter((q) => q.end !== '2025-06-30') }, on('2026-09-30')), null, 'nothing to take out')

const none: Flow = { quarters: [], years: [] }
const empty = { sales: [none], gross_profit: none, net_income: none, shares: none, equity: [], debt: [] }
const part = (flow: Flow, share: number): Flow => ({ quarters: flow.quarters.map((f) => ({ ...f, val: f.val * share })), years: flow.years.map((f) => ({ ...f, val: f.val * share })) })
const book = accountsOf(18230, { ...empty, sales: [part(caterpillar, 0.95), caterpillar], net_income: part(caterpillar, 0.1), equity: facts([['', '2026-06-30', 1], ['', '2026-09-30', 21000]]), debt: [[], facts([['', '2026-09-30', 30000]])] })!
assert.equal(book.end, '2026-09-30'); assert.equal(book.url, 'https://www.sec.gov/Archives/edgar/data/18230/000001823026000057/0000018230-26-000057-index.htm')
assert.deepEqual(book.quarter_sales, { now: 20682e6, prior: 17638e6 }, 'the widest line is the total'); assert.equal(book.sales, 77773e6)
assert.deepEqual([Math.round(book.net_income! / 1e6), book.equity, book.long_term_debt, book.gross_profit], [7777, 21000e6, 30000e6, undefined], 'all at one day, under the name the company uses')
// Newmont as it reported (its release of 22 Oct 2026, in millions): income for its own shareholders, whole year 2025 and
// each quarter. The year to 30 Sep 2026 is nine months of 2026 and the last quarter of 2025: 7,939 + 1,301.
// Its yearly report, and the paper on what its directors are paid, which gives the year's income again and later.
const [report, proxy] = ['0001164727-26-000012', '0001164727-26-000040']
const newmont_lines = { ...empty, net_income: { years: facts([['2025-01-01', '2025-12-31', 7085]]).map((f) => ({ ...f, accn: proxy })),
  quarters: facts([['2025-01-01', '2025-03-31', 1891], ['2025-04-01', '2025-06-30', 2061], ['2025-07-01', '2025-09-30', 1832], ['2026-01-01', '2026-03-31', 3262], ['2026-04-01', '2026-06-30', 2202], ['2026-07-01', '2026-09-30', 2475]]) },
  equity: facts([['', '2025-12-31', 1], ['', '2026-09-30', 35675]]), debt: [facts([['', '2026-09-30', 5087]])], cash: facts([['2025-01-01', '2025-12-31', 10334]]).map((f) => ({ ...f, accn: report })) }
const newmont = accountsOf(1164727, newmont_lines)!
assert.deepEqual([newmont.end, newmont.net_income, newmont.equity, newmont.long_term_debt], ['2026-09-30', 9240e6, 35675e6, 5087e6])
assert.equal(newmont.income_year?.end, '2025-12-31', 'the year its last quarter of 2025 is worked out from'); assert.ok(newmont.income_year!.url.includes(report))
assert.equal(accountsOf(1164727, { ...newmont_lines, cash: [] })!.income_year, undefined, 'no link where the yearly report cannot be told')
assert.ok(accountsOf(1164727, { ...newmont_lines, net_income: { ...newmont_lines.net_income, quarters: [] } })!.url.includes(report), 'nor does the card open that paper right after the year')
assert.equal(accountsOf(1, { ...empty, net_income: { quarters: [], years: facts([['2025-01-01', '2025-12-31', 7085]]) }, equity: facts([['', '2025-12-31', 1]]) })!.income_year, undefined, 'a year the filing states itself needs no other')
assert.equal(Math.round(9240 / (35675 + 5087) * 1000) / 10, 22.7)
const later = accountsOf(1, { ...empty, sales: [{ ...caterpillar, quarters: caterpillar.quarters.slice(0, -1) }], net_income: part(caterpillar, 0.1) })!
assert.deepEqual([later.end, later.sales, later.quarter_sales], ['2026-09-30', undefined, undefined], 'sales of an older quarter never stand beside the profit of a newer one')
assert.equal(accountsOf(1, empty), null)
{ // The last full year for what is filed as a sum since January, and all of the debt only where the filing shows the near part.
  const day = (end: string, val: number) => facts([['2025-01-01', end, val]])
  const all = { ...empty, sales: [caterpillar], operating_income: part(caterpillar, 0.2), cash: day('2025-12-31', 11739), capex: [day('2024-12-31', 1), day('2025-12-31', 4285)], dividends: day('2025-12-31', 2749), sales_before: [day('2020-12-31', 41748)] }
  const full = accountsOf(18230, all)!
  assert.deepEqual(full.year, { end: '2025-12-31', free_cash: (11739 - 4285) * 1e6, dividends: 2749e6, sales: 67589e6, sales_before: 41748e6 }); assert.equal(Math.round(full.operating_income! / 1e6), Math.round(77773 * 0.2))
  const paid = (plant: number | null, wide: number | null, ...more: number[]) => accountsOf(1, { ...all, capex: [plant, wide].map((v) => (v === null ? [] : day('2025-12-31', v))), capex_more: more.map((v) => day('2025-12-31', v)) })!.year!.free_cash! / 1e6
  assert.deepEqual([paid(4000, null, 700, 39), paid(4000, 4800, 700), paid(null, 4800, 700)], [7000, 6939, 6939], 'software and rights are paid for too, and never counted twice')
  assert.equal(accountsOf(1, { ...all, capex: [[], []] })!.year!.free_cash, undefined, 'what was paid for plant is not filed, so it is not nought')
  const shared = { ...all, per_share: day('2025-12-31', 5.84).map((f) => ({ ...f, val: 5.84 })) }
  assert.deepEqual([shared, { ...shared, dividends: [] }].map((x) => { const y = accountsOf(1, x)!.year!; return [y.dividends, y.per_share] }), [[2749e6, undefined], [undefined, 5.84]], 'the dividend of one share only where the sum paid is not filed')
  assert.equal(accountsOf(1, { ...all, sales_before: [] })!.year!.sales, undefined)
  // Two names for the sales: both years come from one of them, also where the wider one is new.
  const two = (before: Fact[][]) => { const { sales, sales_before } = accountsOf(1, { ...all, sales: [caterpillar, part(caterpillar, 0.7)], sales_before: before })!.year!; return [sales && Math.round(sales / 1e6), sales_before && sales_before / 1e6] }
  assert.deepEqual([two([[], day('2020-12-31', 30000)]), two([day('2020-12-31', 41748), day('2020-12-31', 60000)]), two([[], []])], [[47312, 30000], [67589, 41748], [undefined, undefined]])
  assert.equal(accountsOf(1, { ...empty, net_income: part(caterpillar, 0.1), cash: day('2024-12-31', 5), dividends: day('2024-12-31', 5) })!.year, undefined, 'a year that is more than a year behind the rest')
  const on = (v: number) => facts([['', '2026-09-30', v]])
  // [long-term without the near part, long-term with it], [all due within a year, near part, loans, paper]
  for (const [far, near, debt] of [[[on(30), []], [on(8), on(5), on(3), []], 38], [[on(30), []], [[], on(5), on(3), []], 38], [[on(30), []], [[], on(5), [], []], undefined], [[on(30), []], [[], on(5), on(0), []], 35], [[[], on(35)], [[], [], [], on(4)], 39], [[on(30), on(35)], [[], [], [], []], undefined], [[[], on(35)], [[], on(5), [], []], undefined], [[[], []], [on(8), [], [], []], undefined]] as [Fact[][], Fact[][], number | undefined][]) {
    assert.equal(accountsOf(1, { ...empty, sales: [caterpillar], debt: far, due: near })!.debt, debt && debt * 1e6)
  }
  // The shares: the quarter's average, or the count on the first page of the report where that is more.
  const count = (quarters: [string, number][], cover: [string, number][] = [], equity = 90, others?: number) => { const a = accountsOf(1, { ...empty, sales: [caterpillar], equity: on(equity), shares: { quarters: facts(quarters.map(([end, v]) => [end, end, v])), years: [] }, cover: facts(cover.map(([end, v]) => ['', end, v])), ...(others === undefined ? {} : { others: on(others) }) })!; assert.equal(a.average, a.shares && quarters.find(([end]) => end === '2026-09-30') && quarters.find(([end]) => end === '2026-09-30')![1] * 1e6); return [a.shares && a.shares / 1e6, a.recount] }
  assert.deepEqual(count([['2026-09-30', 100]]), [100, undefined]); assert.deepEqual(count([['2026-09-30', 100]], [['2026-07-24', 500], ['2026-10-23', 120]]), [120, undefined], 'issued late in the quarter')
  assert.deepEqual(count([['2026-09-30', 100]], [['2026-10-23', 98]]), [100, undefined]); assert.deepEqual(count([], [['2026-10-23', 98]]), [98, undefined])
  assert.deepEqual(count([['2026-09-30', 100]], [['2026-10-23', 400]]), [undefined, undefined], 'two counts that do not fit'); assert.deepEqual(count([['2026-06-30', 25], ['2026-09-30', 100]]), [100, true], 'four for one since the quarter before')
  assert.deepEqual([count([['2026-09-30', 100]], [], 90, 40), count([['2026-09-30', 100]], [], 90, 60)], [[100, undefined], [undefined, undefined]], 'others own more than a third of the business')
}
// Twelve months that end with a quarter are no full year. A yearly report can have its quarters in it, and is one all the same.
const ends = (day: string) => accountsOf(1, { ...empty, sales: [{ quarters: caterpillar.quarters.filter((q) => q.end <= day), years: caterpillar.years }] })!
assert.deepEqual(['2026-09-30', '2025-12-31'].map((day) => [ends(day).end, ends(day).quarterly]), [['2026-09-30', true], ['2025-12-31', undefined]])
// A quarter without any sales, after one that had some, is a fall of all of it and not a missing number.
const stopped = accountsOf(1, { ...empty, sales: [none, { ...caterpillar, quarters: caterpillar.quarters.map((q) => (q.end === '2026-09-30' ? { ...q, val: 0 } : q)) }] })!
assert.deepEqual(stopped.quarter_sales, { now: 0, prior: 17638e6 })
const silent: Flow = { quarters: caterpillar.quarters.map((q) => ({ ...q, val: 0 })), years: caterpillar.years.map((y) => ({ ...y, val: 0 })) }
assert.deepEqual(accountsOf(1, { ...empty, sales: [silent], net_income: part(caterpillar, -0.1) })!.sales, undefined, 'no year of sales, so nothing is measured against it')

type Row = [cik: number, val: number, entityName?: string]
const frame = (tag: string, ccp: string, rows: Row[], uom = 'USD') => ({ taxonomy: 'us-gaap', tag, ccp, uom, data: rows.map(([cik, val, entityName]) => {
  const year = ccp.slice(2, 6); const q = Number(ccp[7]); const end = q ? `${year}-${['03-31', '06-30', '09-30', '12-31'][q - 1]}` : `${year}-12-31`
  return { cik, ...(entityName ? { entityName } : {}), val, end, accn: '0000000001-26-000001', ...(ccp.endsWith('I') ? {} : { start: q ? `${year}-${['01-01', '04-01', '07-01', '10-01'][q - 1]}` : `${year}-01-01` }) }
}) })
const PLANT = 'PropertyPlantAndEquipmentNet'; const ORDERS = 'RevenueRemainingPerformanceObligation'
assert.equal(parseFrame(frame(PLANT, 'CY2026Q3I', [[1, 50], [2, 0]]), PLANT, 'CY2026Q3I').size, 2)
assert.throws(() => parseFrame(frame(PLANT, 'CY2026Q2I', []), PLANT, 'CY2026Q3I'), /unexpected form/)
assert.throws(() => parseFrame(frame('NetIncomeLoss', 'CY2026Q3', [], 'EUR'), 'NetIncomeLoss', 'CY2026Q3'), /unexpected form/)
assert.throws(() => parseTickers({}), /unexpected form/); assert.throws(() => parseTickers({ fields: ['cik', 'ticker', 'exchange'], data: [[1, 'AAA', 'NYSE']] }), /unexpected form/, 'without names nobody can tell whose a joint report is'); assert.throws(() => parseTickers({ fields: ['cik', 'name', 'ticker', 'exchange'], data: [] }), /empty/)

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'filing-facts-'))
try {
  const file = path.join(dir, 'state', 'filing-facts.json')
  let clock = start
  let broken = false; let thin = false; let stumble = 0
  const asked: string[] = []
  const table: Record<string, Row[]> = {
    [`${ORDERS} CY2026Q3I`]: [[10, 150], [40, 0], [50, 9], [60, -4]], [`${ORDERS} CY2025Q3I`]: [[10, 100], [20, 80], [40, 60], [50, 0], [60, 5]], // 20 last gave its order book in June
    [`${ORDERS} CY2026Q2I`]: [[10, 999], [20, 120], [40, 90]], [`${ORDERS} CY2025Q2I`]: [[10, 1], [20, 100], [40, 30]],
    [`${PLANT} CY2026Q3I`]: [[10, 70], [30, 5]], [`${PLANT} CY2025Q3I`]: [[10, 50]], // 30 is new: nothing to compare with
    'Revenues CY2026Q3': [[10, 30], [30, 7]], 'Revenues CY2025Q3': [[10, 20]], 'Revenues CY2025': [[30, 25]],
    'NetIncomeLoss CY2026Q3': [[10, 3]], 'StockholdersEquity CY2026Q3I': [[10, 40]], 'WeightedAverageNumberOfDilutedSharesOutstanding CY2026Q3': [[10, 5]],
  }
  const deps = { now: () => clock, wait: async () => {}, fetchJson: async (url: string) => {
    asked.push(url)
    if (broken || stumble-- > 0) throw new Error('HTTP 503')
    if (url === SEC_TICKERS_URL) return { fields: ['cik', 'name', 'ticker', 'exchange'], data: [[10, 'A', 'AAA', 'NYSE'], [10, 'A', 'AAA-B', 'NYSE'], [20, 'B', 'BBB', 'Nasdaq'], [30, 'C', 'CCC', null], [40, 'D', 'DDD', 'NYSE'], [50, 'E', 'EEE', 'NYSE'], [60, 'F', 'FFF', 'NYSE'], [70, 'bad', null, 'OTC']] }
    const [, tag, unit, ccp] = /(?:us-gaap|dei)\/(\w+)\/([\w-]+)\/(CY\d{4}(?:Q\dI?)?)\.json$/.exec(url)!
    const rows = table[`${tag} ${ccp}`]
    return rows && !(thin && !ccp.endsWith('I')) ? frame(tag, ccp, rows, unit) : null // the SEC has no file for a period nobody filed
  } }
  const reader = createFilingFacts(file, deps)
  stumble = 1
  assert.equal(await reader.read(), null, 'the first reader is not held up by the download')
  await reader.settled()
  const value = (await reader.read())!
  assert.ok(isFilingFacts(value), 'one bad moment in a hundred requests is asked again'); assert.equal(value.newest_end, '2026-09-30')
  assert.deepEqual([value.companies.AAA.order_book!.now, value.companies.AAA.order_book!.prior], [150, 100], 'the newest quarter, against the same quarter a year before')
  assert.deepEqual([value.companies.DDD.order_book!.now, value.companies.DDD.order_book!.prior], [0, 60], 'an order book that fell to nothing is never replaced by an older, better quarter')
  assert.equal(value.companies.EEE, undefined, 'growth from nothing has no percentage'); assert.equal(value.companies.FFF, undefined, 'a negative balance is no order book')
  assert.deepEqual(value.companies['AAA-B'], value.companies.AAA, 'both share classes')
  assert.deepEqual([value.companies.BBB.order_book!.now, value.companies.BBB.order_book!.end, value.companies.BBB.exchange], [120, '2026-06-30', 'Nasdaq'], 'an older quarter where the newest has none, with its own date')
  assert.equal(value.companies.AAA.plant!.url, 'https://www.sec.gov/Archives/edgar/data/10/000000000126000001/0000000001-26-000001-index.htm')
  assert.deepEqual(value.companies.AAA.accounts, { end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/10/000000000126000001/0000000001-26-000001-index.htm', quarterly: true, quarter_sales: { now: 30, prior: 20 }, equity: 40, shares: 5, average: 5 }, 'no full year filed, so no yearly figure')
  assert.equal(value.companies.CCC, undefined, 'a quarter with nothing before it says nothing')
  const first = asked.length
  assert.ok(first <= 170, `a whole market for ${first} requests`)

  clock += DAY - 1000; await reader.read(); await reader.settled(); assert.equal(asked.length, first, 'not asked again within the day')
  broken = true; clock += 2000; await reader.read(); await reader.settled()
  assert.equal(asked.length, first + 2); assert.deepEqual(await reader.read(), value, 'a failed read keeps the last good numbers')
  assert.deepEqual([reader.status().state, reader.status().error, reader.status().read_at, reader.status().retry_at], ['failed', 'HTTP 503', value.retrieved_at, new Date(clock + 10 * 60_000).toISOString()], 'and says so')
  clock += 9 * 60_000; await reader.read(); await reader.settled(); assert.equal(asked.length, first + 2, 'waits ten minutes before trying again')
  clock += 2 * 60_000; await reader.read(); await reader.settled(); assert.equal(asked.length, first + 4)
  clock += 19 * 60_000; await reader.read(); await reader.settled(); assert.equal(asked.length, first + 4, 'then twice as long')
  broken = false; thin = true; clock += 2 * 60_000; await reader.read(); await reader.settled(); assert.ok(asked.length > first + 50); assert.deepEqual(await reader.read(), value, 'a read that lost most companies does not replace a full one')
  thin = false; clock += 61 * 60_000; await reader.read(); await reader.settled(); assert.notEqual((await reader.read())!.retrieved_at, value.retrieved_at); assert.deepEqual([reader.status().state, reader.status().error, reader.status().every_hours], ['read', null, 24])
  const one = {}; const [row] = reader.rows({ of: 9, company: (ticker) => (/^AAA(-B)?$/.test(ticker) ? one : undefined) }); assert.deepEqual([row.id, row.state, row.companies, row.of, row.data_as_of], ['filing-facts:accounts', 'current', 1, 9, '2026-09-30'], 'two share classes are one company')
  await reader.close()

  const count = asked.length
  const next = createFilingFacts(file, deps)
  assert.equal((await next.read())!.newest_end, '2026-09-30', 'a restart reads the saved file'); await next.settled(); assert.equal(asked.length, count)
  await next.close()
  for (const damage of ['{"companies":', JSON.stringify({ ...value, version: 1 })]) {
    fs.writeFileSync(file, damage)
    const damaged = createFilingFacts(file, deps)
    assert.equal(await damaged.read(), null); await damaged.settled(); assert.ok(isFilingFacts(await damaged.read()), 'a damaged or older file is read again from the filings')
    await damaged.close(); await damaged.read(); await damaged.settled()
  }
  // A file from before the last change of what is read stays in use, and the next read does not wait for its day.
  fs.writeFileSync(file, JSON.stringify({ ...value, version: 2, retrieved_at: new Date(clock).toISOString() }))
  const older = createFilingFacts(file, deps); assert.equal((await older.read())!.version, 2); await older.settled(); assert.equal((await older.read())!.version, 3)
  const enough = asked.length; await older.read(); await older.settled(); assert.equal(asked.length, enough); await older.close()

  // A report that two companies hand in together: the SEC files it under either, and the name on it says whose the figures are.
  const listed: [number, string, string][] = [[1, 'PARENT ENERGY INC', 'PAR'], [2, 'Power Co', 'PWR'], [3, 'Trust, Inc.', 'TRU'], [5, 'Twin Corp', 'TWN'], [6, 'Twin Inc', 'TWO'], [7, 'Bank Corp', 'BNK']]
  const joint: Record<string, Row[]> = {
    // June: each under its own number. September: the parent's under its power company, which is listed as well, and the trust's under a partnership that is not.
    'StockholdersEquity CY2026Q2I': [[1, 90, 'Parent Energy, Inc.'], [2, 50, 'Power Co'], [3, 70, 'Trust, Inc.'], [5, 20, 'Twin'], [6, 30, 'Twin']],
    'StockholdersEquity CY2026Q3I': [[2, 100, 'Parent Energy, Inc.'], [4, 80, 'Trust, Inc.'], [9, 8, 'Trust Inc'], [8, 25, 'Twin'], [7, 60, 'Bank Corp']],
    'NetIncomeLoss CY2026Q3': [[2, 9, 'Parent Energy, Inc.'], [4, 7, 'Trust, Inc.'], [3, 5, 'Trust, Inc.'], [7, 6, 'Bank Corp']],
    'Revenues CY2026Q2': [[1, 40, 'Parent Energy, Inc.'], [2, 15, 'Power Co'], [3, 21, 'Trust, Inc.'], [5, 12, 'Twin'], [6, 13, 'Twin']], 'Revenues CY2025Q2': [[1, 36, 'Parent Energy, Inc.'], [2, 14, 'Power Co'], [3, 20, 'Trust, Inc.'], [5, 11, 'Twin'], [6, 12, 'Twin']],
    'Revenues CY2026Q3': [[2, 44, 'Parent Energy, Inc.'], [4, 22, 'Trust, Inc.'], [8, 14, 'Twin']], 'Revenues CY2025Q3': [[1, 40, 'Parent Energy, Inc.'], [3, 20, 'Trust, Inc.'], [5, 11, 'Twin'], [6, 12, 'Twin']],
    'RevenueFromContractWithCustomerExcludingAssessedTax CY2026Q3': [[7, 4, 'Bank Corp']], 'RevenueFromContractWithCustomerExcludingAssessedTax CY2025Q3': [[7, 3, 'Bank Corp']],
    [`${PLANT} CY2026Q3I`]: [[2, 300, 'Parent Energy, Inc.']], [`${PLANT} CY2025Q3I`]: [[1, 250, 'Parent Energy, Inc.'], [2, 150, 'Power Co']],
  }
  const together = createFilingFacts(path.join(dir, 'joint.json'), { ...deps, fetchJson: async (url: string) => {
    if (url === SEC_TICKERS_URL) return { fields: ['cik', 'name', 'ticker', 'exchange'], data: listed.map(([cik, name, ticker]) => [cik, name, ticker, 'NYSE']) }
    const [, tag, unit, ccp] = /(?:us-gaap|dei)\/(\w+)\/([\w-]+)\/(CY\d{4}(?:Q\dI?)?)\.json$/.exec(url)!
    return joint[`${tag} ${ccp}`] ? frame(tag, ccp, joint[`${tag} ${ccp}`], unit) : null
  } })
  await together.read(); await together.settled()
  const { PAR, PWR, TRU, TWN, TWO, BNK } = (await together.read())!.companies
  assert.deepEqual([PAR.accounts!.end, PAR.accounts!.equity, PAR.accounts!.quarter_sales], ['2026-09-30', 100, { now: 44, prior: 40 }], 'the parent has its own figures, filed under the company it files with')
  assert.deepEqual([PWR.accounts!.end, PWR.accounts!.equity, PWR.accounts!.quarter_sales], ['2026-06-30', 50, { now: 15, prior: 14 }], 'and the other company is never given them')
  assert.deepEqual([PAR.plant!.now, PAR.plant!.prior, PWR.plant], [300, 250, undefined], 'plant too: the parent’s two years, not its own against the other’s')
  assert.deepEqual([TRU.accounts!.end, TRU.accounts!.equity], ['2026-09-30', 80], 'a name that is not exactly the same is somebody else'); assert.deepEqual([TWN, TWO].map((c) => [c.accounts!.end, c.accounts!.equity]), [['2026-06-30', 20], ['2026-06-30', 30]], 'two filers known by one name: nobody is given the figure on a guess')
  assert.deepEqual([BNK.accounts!.contracts_only, PAR.accounts!.contracts_only], [true, undefined], 'sales under contracts are marked as such')
  await together.close()
  // Two reports one behind the other: the place a figure goes to still holds another one that has to move. The order of the rows changes nothing.
  for (const turn of [(rows: Row[]) => rows, (rows: Row[]) => [...rows].reverse()]) {
    const chain: Record<string, Row[]> = { 'StockholdersEquity CY2026Q2I': [[1, 90, 'Parent Energy, Inc.'], [2, 50, 'Power Co'], [3, 70, 'Trust, Inc.']], 'StockholdersEquity CY2026Q3I': turn([[3, 55, 'Power Co'], [2, 100, 'Parent Energy, Inc.']]),
      'NetIncomeLoss CY2026Q3': turn([[3, 4, 'Power Co'], [2, 9, 'Parent Energy, Inc.'], [4, 7, 'Trust, Inc.'], [9, 8, 'Trust, Inc.']]) }
    const moved = createFilingFacts(path.join(dir, `chain-${turn([[1, 1, 'a'], [2, 2, 'b']])[0][0]}.json`), { ...deps, fetchJson: async (url: string) => {
      if (url === SEC_TICKERS_URL) return { fields: ['cik', 'name', 'ticker', 'exchange'], data: listed.map(([cik, name, ticker]) => [cik, name, ticker, 'NYSE']) }
      const [, tag, unit, ccp] = /(?:us-gaap|dei)\/(\w+)\/([\w-]+)\/(CY\d{4}(?:Q\dI?)?)\.json$/.exec(url)!
      return chain[`${tag} ${ccp}`] ? frame(tag, ccp, chain[`${tag} ${ccp}`], unit) : null
    } })
    await moved.read(); await moved.settled()
    const c = (await moved.read())!.companies; await moved.close()
    assert.deepEqual([c.PAR, c.PWR].map((x) => [x?.accounts?.end, x?.accounts?.equity]), [['2026-09-30', 100], ['2026-09-30', 55]], 'each figure reaches its owner')
    assert.equal(c.TRU?.accounts, undefined, 'two figures under its name that differ, and neither under its number: none is taken')
  }
  // Closing in the middle of a download ends at once and saves nothing.
  const cut = path.join(dir, 'cut', 'filing-facts.json')
  const slow = createFilingFacts(cut, { ...deps, fetchJson: (_url, closing) => new Promise((_resolve, reject) => { closing.addEventListener('abort', () => reject(closing.reason)) }) })
  await slow.read(); await new Promise(setImmediate); await slow.close(); assert.equal(fs.existsSync(cut), false)
  // So does closing in the pause before a request. The process must not depend on something else to live that long.
  const idle = createFilingFacts(cut, { fetchJson: deps.fetchJson, now: deps.now }); await idle.read(); const sentBefore = asked.length
  const shut = Date.now(); await idle.close(); assert.ok(Date.now() - shut < 400, 'the pause is cut off'); assert.equal(asked.length, sentBefore, 'and no request follows it')
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['filing-facts.json'], 'no half-written file is left behind')

  // Foreign companies: once a year, in their own currency, under either set of rules.
  const wanted: string[] = []
  const abroad: Record<string, [number, number][]> = {
    'ifrs-full PropertyPlantAndEquipment TWD CY2025Q4I': [[80, 360], [99, 1]], 'ifrs-full PropertyPlantAndEquipment TWD CY2024Q4I': [[80, 300], [99, 1]], // 99 is not listed in the US
    'ifrs-full TransactionPriceAllocatedToRemainingPerformanceObligations EUR CY2025Q4I': [[81, 39]], 'ifrs-full TransactionPriceAllocatedToRemainingPerformanceObligations EUR CY2024Q4I': [[81, 36]],
    'us-gaap PropertyPlantAndEquipmentNet CNY CY2026Q1I': [[82, 11]], 'us-gaap PropertyPlantAndEquipmentNet CNY CY2025Q1I': [[82, 10]],
    'ifrs-full PropertyPlantAndEquipment USD CY2025Q4I': [[10, 999]], 'ifrs-full PropertyPlantAndEquipment USD CY2024Q4I': [[10, 1]],
  }
  const foreign = createForeignFilings(path.join(dir, 'abroad', 'foreign.json'), { now: () => clock, wait: async () => {}, fetchJson: async (url) => {
    wanted.push(url)
    if (url === SEC_TICKERS_URL) return { fields: ['cik', 'name', 'ticker', 'exchange'], data: [[80, 'T', 'TSM', 'NYSE'], [81, 'S', 'ASML', 'Nasdaq'], [82, 'B', 'BABA', 'NYSE'], [10, 'A', 'AAA', 'NYSE']] }
    const [, rules, tag, unit, ccp] = /frames\/([\w-]+)\/(\w+)\/([\w-]+)\/(CY\d{4}Q\dI)\.json$/.exec(url)!
    const rows = abroad[`${rules} ${tag} ${unit} ${ccp}`]
    return rows ? frame(tag, ccp, rows, unit) : null
  } })
  await foreign.read(); await foreign.settled()
  const yearly = (await foreign.read())!; assert.ok(isFilingFacts(yearly))
  assert.deepEqual(yearly.companies.TSM.plant, { now: 360, prior: 300, end: '2025-12-31', url: 'https://www.sec.gov/Archives/edgar/data/80/000000000126000001/0000000001-26-000001-index.htm', currency: 'TWD' })
  assert.deepEqual([yearly.companies.ASML.order_book!.currency, yearly.companies.ASML.order_book!.now, yearly.companies.BABA.plant!.currency, yearly.companies.BABA.plant!.end], ['EUR', 39, 'CNY', '2026-03-31'])
  assert.equal(yearly.companies.AAA.plant!.currency, undefined, 'dollars need no name'); assert.ok(wanted.length < 400, `${wanted.length} requests a week`)
  const asked7 = wanted.length; clock += 6 * DAY; await foreign.read(); await foreign.settled(); assert.equal(wanted.length, asked7, 'once a week')
  await foreign.close()
  const all = withForeign(value, yearly)!
  assert.deepEqual([all.companies.AAA.plant, all.companies.TSM.plant!.now, all.newest_end], [value.companies.AAA.plant, 360, value.newest_end], 'what a company files every quarter goes first'); assert.deepEqual([withForeign(null, yearly), withForeign(value, null), withForeign(null, null)], [yearly, value, null])
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('filing-facts: real quarters and years, figures that add up, last good file kept, one read a day')
