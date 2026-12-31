// European companies in the company screen (europe-facts.ts). It proves: our list is well formed; a share's price is the
// middle of what the funds report, moved by its US certificate and never across a jump; a yearly report gives the
// whole company's numbers and not one segment's; a share count comes from the profit per share and not from a vague one;
// what cannot be read with certainty leaves the company out with a reason; every file is read once, a cut read goes on
// where it was, and one source's bad day does not cost the others.
// Run: npx tsx test/europe-facts.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EUROPE, EUROPE_LISTINGS, FUND_HOLDINGS_PAGE, RATE_PAGES, createEuropeFacts, europeCompanies, filingsIndex, holdingSets, isLei, newestFilings, priceNow, readBook, readHoldings, type Account, type HeldShare } from '../src/europe-facts'
import { DOLLAR, inDollars } from '../src/fed-rates'
import { CLOSES_PAGE, type Close } from '../src/sec-market'
import { companyFacts } from '../src/theme-screen'
import type { SourceStatus } from '../src/source-store'
import type { SourceStatusRow } from '../../shared/source-status'
import { yahooSymbols } from '../src/news/yahoo-quote'
import { zip } from './zip-file'

const now = Date.parse('2026-12-30T08:00:00Z')
const RR = 'GB00B63H8491'; const SU = 'FR0000121972'
const RR_LEI = '213800EC7997ZBLZJH69'; const SU_LEI = '969500A1YF1XUYYXS284'

// ---- our own list ----
{
  const isin = (text: string) => { // the last digit checks the rest
    const digits = [...text].map((c) => parseInt(c, 36)).join('')
    return /^[A-Z]{2}[0-9A-Z]{9}\d$/.test(text) && [...digits].reverse().reduce((sum, d, i) => { const n = Number(d) * (i % 2 ? 2 : 1); return sum + (n > 9 ? n - 9 : n) }, 0) % 10 === 0
  }
  for (const c of EUROPE) assert.ok(isin(c.isin) && c.name && c.industry && /^[A-Z0-9-]+\.(L|PA|MI|MC|AS|BR|LS|IR|ST|CO|HE|OL|VI|AT)$/.test(c.ticker) && (!c.us || /^[A-Z]{4,5}$/.test(c.us)), JSON.stringify(c))
  for (const key of ['ticker', 'isin', 'name', 'us'] as const) { const all = EUROPE.flatMap((c) => c[key] ?? []); assert.equal(new Set(all).size, all.length, `every ${key} once`) }
  assert.ok(EUROPE.length > 300)
  for (const l of EUROPE_LISTINGS) assert.deepEqual(yahooSymbols(l), [l.ticker], 'every market has its symbol, Dublin and Athens too')
  assert.equal(EUROPE.find((c) => c.ticker === 'RR.L')!.isin, RR); assert.equal(EUROPE.find((c) => c.ticker === 'SU.PA')!.isin, SU)
  assert.deepEqual([RR_LEI, SU_LEI, '213800EC7997ZBLZJH68', '', 'N/A'].map(isLei), [true, true, false, false, false])
}

// ---- rates ----
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const ratePage = (note: string, rate: (day: Date) => number) => `<h2>(Rates in ${note})</h2><table>${Array.from({ length: 724 }, (_, i) => new Date(Date.UTC(2025, 0, 1 + i))).map((d) => `<tr><th>${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${String(d.getUTCFullYear()).slice(2)}</th><td>${rate(d).toFixed(4)}</td></tr>`).join('')}</table>`
const euro = inDollars(ratePage('U.S. dollars per EU euro', (d) => (d.getUTCFullYear() === 2025 ? 1.1 : 1.2)), now); const krona = inDollars(ratePage('Swedish kronor per U.S. dollar', () => 10), now)
assert.deepEqual([euro.on(Date.parse('2026-12-15')), krona.on(now)], [1.2, 0.1], 'the euro is printed the other way round')
assert.equal(Math.round(euro.over(Date.parse('2025-01-01'), Date.parse('2026-01-01')) * 1000), 1100, 'sales of a year at that year’s rate')
assert.throws(() => inDollars('<p>28-DEC-26 1.1</p>', now), /which way/); assert.throws(() => inDollars(ratePage('U.S. dollars per EU euro', () => 1.1), now + 90 * 86_400_000), /no recent/)

// ---- the funds' price ----
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'europe-'))
/** What the funds report on one or more days: isin, day, price of each fund. */
const holdings = (rows: [isin: string, lei: string, day: string, ...prices: number[]][], more: string[] = []) => {
  const reports = new Map<string, string>(); const ids: string[] = []; const held: string[] = []
  let n = 0
  for (const [isin, lei, day, ...prices] of rows) prices.forEach((price, i) => {
    const report = `R${i}-${day}`; reports.set(report, day); n++
    ids.push(`${n}\t1\t${isin}\t\t\t`)
    held.push(`${report}\t${n}\tSome Plc\t${lei}\t${100 * (i + 1)}\tNS\t${price * 100 * (i + 1)}`)
  })
  return zip({ 'SUBMISSION.tsv': `ACCESSION_NUMBER\tREPORT_DATE\n${[...reports].map((r) => r.join('\t')).join('\n')}`,
    'IDENTIFIERS.tsv': `HOLDING_ID\tIDENTIFIERS_ID\tIDENTIFIER_ISIN\tIDENTIFIER_TICKER\tOTHER_IDENTIFIER\tOTHER_IDENTIFIER_DESC\n${ids.join('\n')}`,
    'FUND_REPORTED_HOLDING.tsv': ['ACCESSION_NUMBER\tHOLDING_ID\tISSUER_NAME\tISSUER_LEI\tBALANCE\tUNIT\tCURRENCY_VALUE', ...held, ...more].join('\n') })
}
{
  const file = path.join(dir, 'a.zip')
  fs.writeFileSync(file, holdings([[RR, RR_LEI, '30-JUN-2026', 10, 10.02, 99], [RR, RR_LEI, '31-JUL-2026', 11, 11], [SU, 'N/A', '30-JUN-2026', 250, 250, 250], ['US0378331005', SU_LEI, '30-JUN-2026', 1, 1, 1]], ['R0-30-JUN-2026\t1\tSwap\t\t1\tNC\t500000', 'R0-30-JUN-2026\t1\tShort\t\t-100\tNS\t1000']))
  assert.deepEqual(await readHoldings(file, new Set([RR, SU])), { [RR]: { lei: RR_LEI, prices: [['2026-06-30', 10.02]] } }, 'the middle one, only with three funds, only with a known issuer, and never a contract')
  assert.deepEqual(holdingSets('<a href="/files/dera/data/form-n-port-data-sets/2026q3_nport.zip">x</a><a href="/files/dera/data/form-n-port-data-sets/2025q4_nport.zip">x</a><a href="https://elsewhere.example/2026q4_nport.zip">x</a>').map((u) => u.slice(-16)), ['2025q4_nport.zip', '2026q3_nport.zip'])
}
{
  const held: HeldShare = { lei: RR_LEI, prices: [['2026-03-31', 9], ['2026-06-30', 10]] }
  const line = (...closes: Close[]) => priceNow(held, closes)
  assert.deepEqual(line(['2026-06-20', 7], ['2026-06-29', 8], ['2026-09-01', 10], ['2026-12-14', 12]), { day: '2026-12-14', usd: 15, from: 'closes' }, 'up by half since the funds reported')
  assert.deepEqual(priceNow(held, undefined), { day: '2026-06-30', usd: 10, from: 'funds' })
  assert.deepEqual(line(['2026-06-10', 8], ['2026-12-14', 9]), { day: '2026-06-30', usd: 10, from: 'funds' }, 'no close near the day the funds reported')
  assert.deepEqual(line(['2026-06-29', 8]), { day: '2026-06-30', usd: 10, from: 'funds' })
  assert.deepEqual(line(['2026-06-29', 8], ['2026-09-01', 4]), { day: '2026-06-30', usd: 10, from: 'funds', jumped: true }, 'a jump may be a new ratio of the certificate')
}

// ---- a yearly report ----
type Num = [concept: string, period: string, value: string, decimals?: number, unit?: string, more?: Record<string, string>]
const Y25 = '2025-01-01T00:00:00/2026-01-01T00:00:00'; const Y24 = '2024-01-01T00:00:00/2025-01-01T00:00:00'; const END = '2026-01-01T00:00:00'
const report = (lei: string, currency: string, rows: Num[]) => ({ documentInfo: { documentType: 'https://xbrl.org/2021/xbrl-json' }, facts: Object.fromEntries(rows.map(([concept, period, value, decimals, unit, more], i) => [`f${i}`, { value, ...(decimals === undefined ? {} : { decimals }), dimensions: { concept: concept.includes(':') ? concept : `ifrs-full:${concept}`, entity: `scheme:${lei}`, period, unit: unit ?? `iso4217:${currency}`, ...more } }])) })
const EACH = 'BasicEarningsLossPerShare'; const PER = (c: string) => `iso4217:${c}/xbrli:shares`
const schneider: Num[] = [
  ['Revenue', Y25, '40000000000', -6], ['Revenue', Y24, '38000000000', -6], ['Revenue', Y25, '9000000000', -6, undefined, { 'ifrs-full:SegmentsAxis': 'su:Energy' }],
  ['CostOfSales', Y25, '-23000000000', -6], ['ProfitLoss', Y25, '4500000000', -6], ['ProfitLossAttributableToOwnersOfParent', Y25, '4400000000', -6], ['ProfitLossAttributableToOwnersOfParent', Y24, '4200000000', -6],
  [EACH, Y25, '8.00', 2, PER('EUR')], ['Equity', END, '32000000000', -6], ['EquityAttributableToOwnersOfParent', END, '30000000000', -6], ['NoncurrentLiabilities', END, '14000000000', -6],
  ['ProfitLossFromOperatingActivities', Y25, '6500000000', -6], ['Borrowings', END, '12000000000', -6], ['CashFlowsFromUsedInOperatingActivities', Y25, '6000000000', -6], ['PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities', Y25, '1100000000', -6],
  ['PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities', Y25, '400000000', -6], ['DividendsPaidToEquityHoldersOfParentClassifiedAsFinancingActivities', Y25, '-2200000000', -6], ['NameOfReportingEntityOrOtherMeansOfIdentification', Y25, 'Schneider Electric SE'],
]
{
  const book = readBook(report(SU_LEI, 'EUR', schneider))!
  assert.deepEqual(book, { start: '2025-01-01', end: '2025-12-31', currency: 'EUR', shares: 550e6, sales: { now: 40e9, prior: 38e9 }, gross: { now: 17e9 }, operating: { now: 6.5e9 }, profit: { now: 4.4e9, prior: 4.2e9 }, equity: { now: 30e9 }, later: { now: 14e9 }, debt: { now: 12e9 }, cash: { now: 6e9 }, capex: { now: 1.5e9 }, dividends: { now: -2.2e9 } })
  const swap = (concept: string, ...rows: Num[]) => readBook(report(SU_LEI, 'EUR', [...schneider.filter((r) => r[0] !== concept), ...rows]))!
  assert.equal(swap(EACH, [EACH, Y25, '0.02', 2, PER('EUR')]).shares, undefined, 'a rounded two cents can be a quarter off')
  assert.equal(swap(EACH, [EACH, Y25, '0.02', 2, PER('EUR')], [EACH, Y24, '7.50', 2, PER('EUR')]).shares, 560e6, 'then the year before says it better')
  assert.equal(swap(EACH, [EACH, Y25, '-8.00', 2, PER('EUR')]).shares, undefined, 'a loss per share beside a profit')
  assert.equal(swap(EACH, [EACH, Y25, '9.00', 2, PER('USD')]).shares, undefined, 'never across currencies')
  assert.deepEqual(swap('Revenue', ['Revenue', Y25, '40100000000', -8], ['Revenue', Y25, '40120000000', -7], ['Revenue', '2025-07-01T00:00:00/2026-01-01T00:00:00', '21000000000', -6]).sales, { now: 40.12e9 }, 'the exact one, and not half a year')
  for (const empty of [null, {}, { facts: {} }, report(SU_LEI, 'EUR', [['Revenue', Y25, '1', 0]]), report(SU_LEI, 'EUR', [['ProfitLoss', Y25, '', 0]])]) assert.equal(readBook(empty), null)
}
const filing = (lei: string, end: string, added: string, json = true, n = 0) => { const at = `/${lei}/${end}/ESEF/XX/${n}`; return { type: 'filing', id: '1', attributes: { fxo_id: `${lei}-${end}-ESEF-XX-${n}`, period_end: end, date_added: `${added} 09:21:05`, json_url: json ? `${at}/report.json` : null, viewer_url: `${at}/viewer.html`, package_url: `${at}/x.zip` } } }
{
  const best = newestFilings([{ data: [filing(SU_LEI, '2025-12-31', '2026-04-02'), filing(SU_LEI, '2025-12-31', '2026-05-02', false), filing(SU_LEI, '2024-12-31', '2026-06-01'), filing('X'.repeat(20), '2025-12-31', '2026-04-02'), filing(RR_LEI, '2027-12-31', '2026-04-02'), { attributes: { fxo_id: RR_LEI, json_url: 'https://elsewhere.example/a.json', period_end: '2025-12-31', date_added: '2026-01-01' } }, null] }, null, {}], now)
  assert.deepEqual([...best], [[SU_LEI, { json: `https://filings.xbrl.org/${SU_LEI}/2025-12-31/ESEF/XX/0/report.json`, page: `https://filings.xbrl.org/${SU_LEI}/2025-12-31/ESEF/XX/0/viewer.html`, end: '2025-12-31', added: '2026-04-02' }]], 'the newest year that can be read')
}

// ---- the companies ----
const rates = { USD: DOLLAR, EUR: euro, GBP: inDollars(ratePage('U.S. dollars per Great British Pound', () => 1.3), now) }
const su = EUROPE.filter((c) => c.isin === SU)
const book = readBook(report(SU_LEI, 'EUR', schneider))!
const parts = (over: { prices?: Close[]; closes?: Close[]; account?: Partial<Account>; other?: string } = {}) => ({
  held: { sets: [], shares: { [SU]: { lei: SU_LEI, prices: over.prices ?? [['2026-03-31', 240], ['2026-06-30', 250]] as Close[] }, ...(over.other ? { [RR]: { lei: RR_LEI, prices: [[over.other, 1]] as Close[] } } : {}) } },
  certificates: { files: [], closes: { SBGSY: over.closes ?? [['2026-06-29', 50], ['2026-12-14', 55]] as Close[] } },
  accounts: { [SU_LEI]: { json: 'j', page: 'p', added: '2026-04-02', book, ...over.account } },
})
{
  const one = europeCompanies(parts(), rates, now, su).companies[0]
  const at = '2025-12-31'
  assert.deepEqual(one, {
    ticker: 'SU.PA', name: su[0].name, industry: su[0].industry, country: 'France', exchange: 'Euronext Paris', us_ticker: 'SBGSY',
    sources: { size: { from: 'closes', at: '2026-12-14' }, sales: { from: 'annual', at }, growth: { from: 'annual', at }, return: { from: 'annual', at }, margin: { from: 'annual', at }, earnings: { from: 'annual', at } },
    filing: { end: at, url: 'p' }, more: { from: 'annual', at, values: { operating_margin: 16.3, dividend: 1.7, debt: 0.4, cash_yield: 3.6 } },
    market_cap_musd: one.market_cap_musd, sales_musd: 44_000, sales_growth_pct: 5.3, return_pct: 10, return_basis: 'capital', gross_margin_pct: 42.5, net_margin_pct: 11, trailing_pe: 28.65, loss_making: false, price_to_sales: 3.15,
  })
  assert.equal(Math.round(one.market_cap_musd), 151_250, '550 million shares at $275')
  const joined = companyFacts([], null, now, null, [one]).get('SU.PA')!; assert.deepEqual([joined.filing, joined.covered, joined.sales_rank, joined.forward_pe, joined.debt_to_equity], [{ end: at, url: 'p' }, true, 1, null, 0.4], 'in the screen with its report to open')
  // A newer price from the home exchange goes first. One that may be from after a split does not.
  const home = (price: number, currency = 'EUR') => { const { market_cap_musd, sources } = europeCompanies(parts(), rates, now, su, () => ({ day: '2026-12-29', price, currency, from: 'cnbc' })).companies[0]; return [Math.round(market_cap_musd / one.market_cap_musd * 100), sources.size] }
  const euros = 275 / 1.2
  assert.deepEqual([home(euros * 1.1), home(euros / 2), home(euros, 'CHF')], [[110, { from: 'cnbc', at: '2026-12-29' }], [100, one.sources.size], [100, one.sources.size]])
  const why = (over: Parameters<typeof parts>[0]) => europeCompanies(parts(over), rates, now, su).left_out['SU.PA']
  assert.match(why({ prices: [['2026-03-31', 240], ['2026-04-30', 240], ['2026-06-30', 122]] }), /split/, 'two for one since the report')
  assert.equal(why({ prices: [['2026-02-28', 480], ['2026-03-31', 240], ['2026-06-30', 250]] }), undefined, 'a split before the report is in its share count')
  assert.match(why({ closes: [['2026-06-29', 50], ['2026-12-14', 25]], account: { added: '2026-12-01', book: { ...book, end: '2026-09-30' } } }), /split/, 'a report newer than the funds’ price, and a jump between them')
  assert.match(why({ other: '2026-10-31' }), /no price/, 'the number is not in the newest reports any more')
  assert.match(why({ account: { book: null } }), /per share/); assert.match(why({ account: { book: { ...book, end: '2024-12-31' } } }), /too old/); assert.match(why({ account: { book: { ...book, currency: 'PLN' } } }), /PLN/)
  assert.match(why({ account: { book: { ...book, shares: 5.5e6 } } }), /does not fit/, 'pence taken for pounds'); assert.match(why({ account: { book: { ...book, shares: 55e9 } } }), /does not fit/); assert.match(why({ prices: [['2026-06-30', 3]], account: { book: { ...book, profit: { now: 1e8 } } } }), /under/)
  assert.match(europeCompanies({ ...parts(), accounts: {} }, rates, now, su).left_out['SU.PA'], /no yearly report/)
  const as = (industry: string, over = {}) => europeCompanies(parts({ account: { book: { ...book, ...over } } }), rates, now, [{ ...su[0], industry }]).companies[0]
  const bank = as('Banks - Regional'); assert.deepEqual([bank.sales_musd, bank.sales_growth_pct, bank.return_pct, bank.return_basis, bank.gross_margin_pct], [null, null, 14.7, 'equity', null]); assert.deepEqual(bank.more!.values, { dividend: 1.7 }, 'a bank’s debt is its stock in trade')
  assert.equal(as('Conglomerates', { cash: { now: 1e9 } }).more!.values.cash_yield, -0.4, 'more cash out than in')
  const trust = as('REIT - Office', { profit: { now: -1e9 } }); assert.deepEqual([trust.trailing_pe, trust.loss_making], [null, false], 'a property trust’s profit is a revaluation')
  const loss = as('Conglomerates', { profit: { now: -1e9 } }); assert.deepEqual([loss.trailing_pe, loss.loss_making], [null, true])
}

// ---- once a day ----
try {
  const file = path.join(dir, 'state', 'europe-facts.json')
  let clock = now; const asked: string[] = []; let down: RegExp | null = null; let fault = 'HTTP 503'; let gone = ''
  const link = (at: string) => `<a href="${at}">x</a>`
  const set = (q: string) => `https://www.sec.gov/files/dera/data/form-n-port-data-sets/${q}_nport.zip`; const fails = (h: string) => `https://www.sec.gov/files/data/fails-deliver-data/cnsfails${h}.zip`
  let sets = ['2025q4', '2026q1', '2026q2', '2026q3']; let halves = ['202605b', '202606b', '202612a']
  const files: Record<string, () => Buffer> = {
    [set('2026q1')]: () => holdings([[SU, SU_LEI, '2026-01-31', 230, 230, 230], [RR, RR_LEI, '2026-01-31', 15, 15, 15]]), [set('2026q2')]: () => holdings([[SU, SU_LEI, '2026-03-31', 240, 240, 240], [RR, RR_LEI, '2026-03-31', 16, 16, 16]]),
    [set('2026q3')]: () => holdings([[SU, SU_LEI, '2026-06-30', 250, 250, 250], [RR, RR_LEI, '2026-06-30', 17, 17, 17]]), [set('2026q4')]: () => holdings([[SU, SU_LEI, '2026-09-30', 260, 260, 260]]),
    ...Object.fromEntries([['202606b', '20260630', 50], ['202612a', '20261215', 55]].map(([half, day, price]) => [fails(String(half)), () => zip({ 'a.txt': `SETTLEMENT DATE|CUSIP|SYMBOL|QUANTITY (FAILS)|DESCRIPTION|PRICE\n${day}|80687P106|SBGSY|1|SCHNEIDER ELEC ADR|${price}\n${day}|037833100|AAPL|1|APPLE|200` })])),
  }
  const json: Record<string, unknown> = {
    [filingsIndex(2026)]: { data: [] }, [filingsIndex(2025)]: { data: [filing(SU_LEI, '2025-12-31', '2026-04-02'), filing(RR_LEI, '2025-12-31', '2026-03-20')] },
    [`https://filings.xbrl.org/${SU_LEI}/2025-12-31/ESEF/XX/0/report.json`]: report(SU_LEI, 'EUR', schneider),
    [`https://filings.xbrl.org/${RR_LEI}/2025-12-31/ESEF/XX/0/report.json`]: report(RR_LEI, 'GBP', [['Revenue', Y25, '20000000000', -6], ['ProfitLoss', Y25, '3400000000', -6], [EACH, Y25, '0.4000', 4, PER('GBP')]]),
  }
  const ask = <R>(url: string, answer: R | undefined): R => { asked.push(url); if (down?.test(url)) throw new Error(fault); if (url === gone) throw new Error('filings.xbrl.org answered HTTP 404.'); if (answer === undefined) throw new Error(`not expected: ${url}`); return answer }
  const deps = { now: () => clock, wait: async () => {},
    fetchText: async (url: string) => ask(url, json[url] ? JSON.stringify(json[url]) : url === FUND_HOLDINGS_PAGE ? sets.map((q) => link(set(q))).join('') : url === CLOSES_PAGE ? halves.map((h) => link(fails(h))).join('') : url === RATE_PAGES.GBP ? ratePage('U.S. dollars per Great British Pound', () => 1.3) : url === RATE_PAGES.EUR ? ratePage('U.S. dollars per EU euro', () => 1.2) : ratePage('kronor per U.S. dollar', () => 10)),
    fetchJson: async (url: string) => ask(url, json[url]),
    download: async (url: string, to: string) => { fs.writeFileSync(to, ask(url, files[url]?.())); return true } }
  const warned: string[] = []; const warn = console.warn; console.warn = (text: string) => { warned.push(text) }
  let status!: SourceStatus; let listed!: SourceStatusRow[]
  const run = async () => { const reader = createEuropeFacts(file, deps); await reader.read(); await reader.settled(); const value = await reader.read(); status = reader.status(); listed = reader.rows(); await reader.close(); return value }

  down = /cnsfails202612a|2026q3|filings-/ // a bad first day: two of the fund reports, no certificate of December, no accounts
  const first = (await run())!
  assert.deepEqual([first.companies.length, first.retrieved_at.slice(0, 4), first.held.sets.map((s) => s.slice(-16, -10)), first.left_out['SU.PA'], first.left_out['ABF.L']], [0, '1970', ['2026q1', '2026q2'], 'no yearly report', 'no price'], 'kept, and the next start goes on from it')
  assert.equal(warned.length, 4, 'three parts and the whole')
  assert.deepEqual(listed.map((r) => [r.state, r.companies, r.data_as_of]), [['stale', 2, '2026-03-31'], ['failed', undefined, undefined]], 'a price without a report is still a price')
  assert.deepEqual([status.state, status.read_at, status.retry_at, status.step], ['failed', null, new Date(clock + 10 * 60_000).toISOString(), null], 'a first read that failed is tried again in minutes'); assert.match(status.error!, /^fund reports not read: HTTP 503 certificate prices.* yearly reports.* no company has both/)
  down = null; asked.length = 0; warned.length = 0
  const second = (await run())!
  assert.deepEqual(second.companies.map((c) => [c.ticker, Math.round(c.market_cap_musd), c.sources.size]), [['RR.L', 144_500, { from: 'funds', at: '2026-06-30' }], ['SU.PA', 151_250, { from: 'closes', at: '2026-12-14' }]])
  assert.deepEqual([asked.filter((u) => /nport\.zip$/.test(u)), asked.filter((u) => /cnsfails/.test(u)).map((u) => u.slice(-11, -4)), warned], [[set('2026q3')], ['202606b', '202612a'], []], 'only what is missing, and no certificate price from before the funds’ day')
  clock += 25 * 3_600_000; asked.length = 0; sets = [...sets, '2026q4']; down = /filings-/
  const third = (await run())!
  assert.deepEqual([asked.filter((u) => /\.zip$/.test(u)), third.companies.map((c) => c.ticker), third.left_out['RR.L'], third.held.shares[SU].prices.length], [[set('2026q4')], ['RR.L', 'SU.PA'], undefined, 4], 'one new file, and the accounts of before')
  assert.ok(warned.some((w) => /yearly reports not read/.test(w)))
  assert.deepEqual([status.state, status.read_at, status.error, status.retry_at, third.retrieved_at.slice(0, 4)], ['partly', second.retrieved_at, 'yearly reports not read: HTTP 503', new Date(clock + 10 * 60_000).toISOString(), '1970'], 'a part that is missing is said and tried again soon, and the read does not count as a full one')
  assert.deepEqual(listed.map((r) => [r.state, r.reason, r.companies, r.of, r.data_as_of]), [['current', `Not in the screen: no price ${EUROPE.length - 2}.`, 2, EUROPE.length, '2026-09-30'], ['part', `Yearly reports not read: HTTP 503. Not in the screen: no price ${EUROPE.length - 2}.`, 2, EUROPE.length, '2025-12-31']], 'the prices are not missing because the reports are')
  assert.deepEqual(listed.map((r) => r.last_success), [new Date(clock).toISOString(), second.retrieved_at])
  const cut = createEuropeFacts(file, deps); await cut.read()
  assert.deepEqual([cut.status().state, cut.status().read_at, cut.status().whole], ['reading', second.retrieved_at, false], 'tried again after a restart: the earlier full read does not hide what is missing now'); await cut.close()
  // One report that cannot be read costs its own company only, and is named. One that is refused makes the reader wait longer.
  const newer = (lei: string) => `https://filings.xbrl.org/${lei}/2026-06-30/ESEF/XX/0/report.json`
  json[filingsIndex(2026)] = { data: [filing(SU_LEI, '2026-06-30', '2026-09-20'), filing(RR_LEI, '2026-06-30', '2026-09-20')] }; json[newer(RR_LEI)] = json[newer(SU_LEI)] = { facts: {} }; down = new RegExp(`${SU_LEI}/2026`); fault = 'HTTP 429'; asked.length = 0
  const fourth = (await run())!
  assert.deepEqual([asked.filter((u) => /report\.json$/.test(u)).length, fourth.companies.map((c) => c.ticker), status.state, status.error, status.retry_at, fourth.full_at], [3, ['RR.L', 'SU.PA'], 'partly', '1 of 2 yearly reports not read: SU.PA (HTTP 429).', new Date(clock + 6 * 3_600_000).toISOString(), second.retrieved_at])
  down = null; fault = 'HTTP 503'; gone = newer(SU_LEI) // the index names a report that is not there: nothing to try again
  const fifth = (await run())!; assert.deepEqual([status.state, status.whole, status.error, status.read_at, fifth.full_at, fifth.retrieved_at], ['read', true, null, new Date(clock).toISOString(), undefined, new Date(clock).toISOString()])
  const saved = JSON.parse(fs.readFileSync(file, 'utf8')); fs.writeFileSync(file, JSON.stringify({ ...saved, held: { ...saved.held, list: 'before a share was added' } })); clock += 24 * 3_600_000; asked.length = 0
  const again = (await run())!
  assert.deepEqual([asked.filter((u) => /nport\.zip$/.test(u)).length, again.held.shares[SU].prices.length], [3, 4], 'a longer list of shares: the files are read again for the new ones, and nothing is lost')
  console.warn = warn
  fs.writeFileSync(file, '{"version":1}'); down = /h10/; console.warn = () => {}
  assert.equal(await run(), null, 'a damaged file is not used'); console.warn = warn
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('europe-facts: prices from the funds and the certificates, accounts from the yearly reports, what is not certain left out')
