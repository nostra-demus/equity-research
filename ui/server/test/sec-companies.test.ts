// The list of US-listed companies from the SEC's files (sec-companies.ts), and its industries (us-companies.ts).
// It proves: the data sets are found by their links and each is read once; what a company said last stands; size, or what
// the funds hold where there is none, decides who is on the list; notes, preferred shares, funds, shells and trusts are no
// companies; two classes are one company; a company the files leave open keeps its place and its industry; a name in use
// stays; and once the list is there, everything that showed Finviz's shows this one.
// Run: npx tsx test/sec-companies.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Fastify from 'fastify'
import { isModelRead, MODEL_CLIENT_VERSION, MODEL_SCHEMA, UNIVERSE_URL } from '../../shared/universe-model'
import { SEC_TICKERS_URL, type FilingFacts } from '../src/filing-facts'
import { createSecCompanies, dataSets, tidyName, usList, type KnownCompany, type SecCompanies } from '../src/sec-companies'
import type { MarketLine, SecMarket } from '../src/sec-market'
import { FINVIZ_CLOSED, registerUniverseModel } from '../src/universe-model'
import { industryOf, isFinancial, US_CODES, US_NAMED } from '../src/us-companies'
import { zip } from './zip-file'

const NOW = Date.parse('2026-12-30T08:00:00Z'); const DAY = 86_400_000
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-companies-'))
try {
  { // 1. Our list of industries: every ticker and every code once, and no industry the themes have never heard of.
    for (const list of [US_NAMED, US_CODES]) assert.deepEqual(list.map(([key]) => key).filter((key, i, all) => all.indexOf(key) !== i), [], 'in one place only')
    const map = JSON.parse(fs.readFileSync(new URL('../../../screener/themes/screen_map.json', import.meta.url), 'utf8'))
    const used = new Set<string>(map.themes.flatMap((t: any) => [...t.rows, ...t.suppliers].flatMap((r: any) => r.industries ?? []))); const have = new Set([...US_NAMED, ...US_CODES].map(([, industry]) => industry))
    assert.deepEqual([...used].filter((industry) => !have.has(industry)), [], 'an industry of the themes that no US company could be in')
    assert.deepEqual([industryOf('AAPL', '3571'), industryOf('GOOG', '7370')].map((x) => x.industry), ['Consumer Electronics', 'Internet Content & Information'], 'our own answer first')
    assert.deepEqual([industryOf('ZZZZ', '1311').industry, industryOf('ZZZZ', '7372').industry, industryOf('ZZZZ', null).industry], ['Oil & Gas E&P', null, null], 'a code that can mean several says nothing')
    assert.deepEqual([['Banks - Regional', null], ['Mortgage Finance', '6162'], ['Software - Application', '6199'], [null, '6351'], [null, '6500'], [null, null]].map(([a, b]) => isFinancial(a, b)), [true, true, false, true, false, false], 'by the code where the industry is not clear')
  }
  { // 2. Names and links.
    assert.deepEqual(['CATERPILLAR INC', 'BANK OF AMERICA CORP /DE/', 'JPMORGAN CHASE & CO', 'KKR & CO. INC.', 'NVIDIA CORP', 'Apple Inc.', 'EATON CORP PLC', '3M CO', 'PROCTER & GAMBLE CO'].map(tidyName),
      ['Caterpillar Inc', 'Bank of America Corp', 'Jpmorgan Chase & Co', 'KKR & Co. Inc.', 'Nvidia Corp', 'Apple Inc.', 'Eaton Corp plc', '3M Co', 'Procter & Gamble Co'])
    const page = ['2025q2', '2026q3', '2025q3', '2025q4', '2026q1', '2026q2'].map((q) => `<a href="/files/dera/data/financial-statement-data-sets/${q}.zip">x</a>`).join('') + '<a href="/files/dera/data/2026q3_notes.zip">x</a><a href="https://elsewhere.example/2026q4.zip">x</a>'
    assert.deepEqual(dataSets(page).map((u) => u.slice(-10, -4)), ['2026q3', '2026q2', '2026q1', '2025q4', '2025q3'])
  }

  // 3. Five quarters of filers.
  const sub = (rows: string[][]) => [['adsh', 'cik', 'name', 'sic', 'countryba', 'stprba', 'form', 'period', 'filed'], ...rows.map(([cik, name, sic, country, form, filed]) => ['a', cik, name, sic, country, '', form, '20260930', filed])].map((r) => r.join('\t')).join('\n')
  const sets: Record<string, string[][]> = {
    '2025q3': [['9', 'GONE CORP', '3711', 'US', '10-Q', '20250701']],
    '2025q4': [['1', 'OLD NAME INC', '7372', 'US', '10-K', '20251115'], ['3', 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD', '3674', 'TW', '6-K', '20251110']],
    '2026q1': [['3', 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD', '3674', 'TW', '20-F', '20260320'], ['4', 'SPIN OIL CORP', '1311', 'US', '10-K', '20260220']],
    '2026q2': [['1', 'ALPHABET INC.', '7370', 'US', '10-Q', '20260505'], ['2', 'EATON CORP PLC', '3590', 'IE', '10-Q', '20260505']],
    '2026q3': [['5', 'BLANK CHECK CORP', '6770', 'US', '10-Q', '20260810'], ['6', 'GOLD TRUST', '6221', 'US', '10-Q', '20260810'], ['7', 'VAGUE SYSTEMS INC', '7372', 'US', '10-Q', '20260810'], ['8', 'SMALL OIL CORP', '1311', 'US', '10-Q', '20260810'], ['11', 'UPPER CLASS CORP', '1311', 'US', '10-Q', '20260810'], ['12', 'TINY FOREIGN LTD', '1311', 'IL', '20-F', '20260810'], ['x', 'NO NUMBER', '1311', 'US', '10-Q', '20260810'], ['13', 'UNSURE CORP', '7372', 'US', '10-Q', '20260810'],
      ['20', 'BEONE MEDICINES LTD.', '2834', 'CH', '10-Q', '20260810'], ['21', 'STORE TRUST INC', '6798', 'US', '10-Q', '20260810'], ['22', 'LATE LISTER CORP', '1311', 'US', '10-Q', '20260810'], ['23', 'BERKSHIRE HATHAWAY INC', '6331', 'US', '10-Q', '20260810'], ['24', 'SOFI TECHNOLOGIES, INC.', '6770', 'US', '10-Q', '20260810'],
      ['25', 'NEW SOFTWARE CORP', '7372', 'US', '10-Q', '20260810'], ['26', 'ODD INSURANCE CORP', '6399', 'US', '10-Q', '20260810'], ['27', 'TWO CLASS CORP', '1311', 'US', '10-Q', '20260810'], ['28', 'OLD HOLDING INC', '1311', 'US', '10-Q', '20260505'], ['29', 'NEW HOLDING INC', '1311', 'US', '10-Q', '20260810']] }
  const tickers = [[1, 'GOOGL', 'Nasdaq'], [1, 'GOOG', 'Nasdaq'], [1, 'GOOGN', 'Nasdaq'], [2, 'ETN', 'NYSE'], [2, 'ETN-PA', 'NYSE'], [3, 'TSM', 'NYSE'], [3, 'TSMOF', 'OTC'], [4, 'SPIN', 'NYSE'], [5, 'BLNK', 'Nasdaq'], [6, 'GLDX', 'NYSE'], [7, 'VAGU', 'NYSE'], [8, 'SMOL', 'NYSE'], [9, 'GONE', 'NYSE'], [10, 'FUND', 'NYSE'], [11, 'UPC', 'NYSE'], [12, 'TINY', 'NYSE'], [13, 'UNSR', 'NYSE'], [14, 'NEWCO', 'NYSE']]
  const more = [[20, 'ONC', 'Nasdaq'], [21, 'STOR', 'NYSE'], [22, 'LATE', 'NYSE'], [23, 'BRK-A', 'NYSE'], [23, 'BRK-B', 'NYSE'], [24, 'SOFI', 'Nasdaq'], [25, 'REUS', 'Nasdaq'], [26, 'ODDI', 'NYSE'], [27, 'TWOA', 'Nasdaq'], [27, 'TWOK', 'Nasdaq'], [28, 'HOLD', 'NYSE'], [29, 'HOLD', 'NYSE']] as [number, string, string][]
  const asked: string[] = []; let missing = ''; let listed = Object.keys(sets); let clock = NOW
  const file = path.join(dir, 'sec-companies.json')
  const deps = { now: () => clock, wait: async () => {},
    fetchJson: async (url: string) => { assert.equal(url, SEC_TICKERS_URL); return { fields: ['cik', 'name', 'ticker', 'exchange'], data: tickers.map(([cik, ticker, exchange]) => [cik, 'x', ticker, exchange]) } },
    fetchText: async () => listed.map((q) => `<a href="/files/dera/data/financial-statement-data-sets/${q}.zip">x</a>`).join(''),
    download: async (url: string, to: string) => { const q = url.slice(-10, -4); asked.push(q); if (q === missing) return false; fs.writeFileSync(to, zip({ 'readme.htm': 'x', 'sub.txt': sub(sets[q]), 'num.txt': 'x' })); return true } }
  const reader = createSecCompanies(file, deps)
  assert.equal(await reader.read(), null); await reader.settled()
  const sec = (await reader.read())!
  assert.deepEqual(asked, ['2025q3', '2025q4', '2026q1', '2026q2', '2026q3']); assert.deepEqual([reader.status().state, reader.status().whole], ['read', true])
  assert.deepEqual([sec.filers[1].name, sec.filers[3].domestic, sec.filers[2]], ['ALPHABET INC.', false, { name: 'EATON CORP PLC', sic: '3590', country: 'IE', domestic: true, filed: '20260505' }], 'what it said last stands')
  const [told] = reader.rows(); assert.deepEqual([told.state, told.companies, told.data_as_of], ['current', new Set(sec.tickers.map(([, cik]) => cik).filter((cik) => sec.filers[cik])).size, '2026-08-10'], 'listed companies with a report, not share classes, and not every filer')
  assert.equal(sec.filers[9], undefined, 'no report for more than a year'); assert.ok(!sec.tickers.some(([t]) => t === 'TSMOF'), 'not on an exchange')
  { // A new quarter is one file, and one that is not there is told and asked again.
    sets['2026q4'] = [['14', 'NEWCO INC', '1311', 'US', '10-Q', '20261115']]; listed = Object.keys(sets); clock = NOW + 8 * DAY; asked.length = 0; missing = '2026q4'
    await reader.read(); await reader.settled(); assert.deepEqual([asked, reader.status().state, (await reader.read())!.filers[14]], [['2026q4'], 'partly', undefined]); assert.match(reader.status().error!, /2026q4\.zip is not there/)
    missing = ''; clock += DAY; await reader.read(); await reader.settled(); const next = (await reader.read())!
    assert.deepEqual([asked, reader.status().state, next.filers[14].name, next.filers[1].name, next.sets.length], [['2026q4', '2026q4'], 'read', 'NEWCO INC', 'ALPHABET INC.', 5])
    assert.deepEqual(next.first, sec.first, 'whose the tickers were at the first read'); await reader.close()
  }

  // 4. Who is on the list.
  const line = (price: number, funds?: number, more: Partial<MarketLine> = {}): MarketLine => ({ last: ['2026-12-11', price], year_ago: [], split: 1, ...(funds === undefined ? {} : { funds }), ...more })
  const market = { version: 3, retrieved_at: '2026-12-29T00:00:00Z', funds: { file: 'f', end: '2026-09-30', shares: {}, ads: [] }, lines: { GOOGL: line(300, 4e9), GOOG: line(302, 3.9e9), GOOGN: line(25, 1e6), ETN: line(350, 3.3e8), TSM: line(280, 8e8), SPIN: line(50, 1e8), BLNK: line(10, 3e8), GLDX: line(200, 3e8), VAGU: line(40, 9e7),
    SMOL: line(4, 1e8), GONE: line(40, 1e9), FUND: line(400, 1e9), UPC: line(60, 1e8), TINY: line(20, 1e7), UNSR: line(30, 1e7), NEWCO: line(30, 9e7) } } as unknown as SecMarket
  const book = (shares: number) => ({ accounts: { end: '2026-09-30', url: 'https://www.sec.gov/x', shares } })
  const filings = { version: 3, retrieved_at: '2026-12-29T00:00:00Z', newest_end: '2026-09-30', companies: { GOOGL: book(12e9), ETN: book(3.9e8), SPIN: book(1.2e8), VAGU: book(1e8), SMOL: book(1.2e8), UPC: book(1e6) } } as unknown as FilingFacts
  const none = new Map<string, KnownCompany>()
  const list = usList(sec, filings, market, none, NOW, 1)!
  const row = (l: typeof list, ticker: string) => l.rows.find((r) => r.ticker === ticker)
  assert.deepEqual(list.rows.map((r) => r.ticker), ['ETN', 'GOOG', 'GOOGL', 'SPIN', 'TSM', 'UPC', 'VAGU'], 'no notes or preferred shares, no fund, no shell, no trust, nobody below $2bn, nobody silent for a year')
  assert.deepEqual(row(list, 'ETN'), { ticker: 'ETN', company: 'Eaton Corp plc', price: null, currency: 'USD', retrieved_at: sec.at, signals: null, listing: { industry: 'Specialty Industrial Machinery', country: 'Ireland', exchange: 'NYSE', files_10k: true, financial: false, american: true } })
  assert.deepEqual([row(list, 'GOOG')!.company, row(list, 'GOOGL')!.company], ['Alphabet Inc.', 'Alphabet Inc.'], 'two classes, one company')
  assert.deepEqual([row(list, 'TSM')!.listing!.country, row(list, 'TSM')!.listing!.american, row(list, 'TSM')!.listing!.files_10k], ['Taiwan', false, false])
  assert.equal(row(list, 'SPIN')!.listing!.industry, 'Oil & Gas E&P', 'by the SEC’s code'); assert.equal(row(list, 'VAGU')!.listing!.industry, null)
  assert.deepEqual([list.no_industry, list.carried, list.close.get('TSM')], [1, 0, 280])

  // 5. What Finviz's last list said fills in where the files say nothing, and is counted.
  const said = (company: string, industry: string, country = 'USA'): KnownCompany => ({ company, industry, country, exchange: 'NYSE' })
  const known = new Map([['ETN', said('Eaton Corporation plc', 'Farm Products', 'Ireland')], ['VAGU', said('Vague Systems Inc', 'Software - Infrastructure')], ['UNSR', said('Unsure Corp', 'Software - Application')], ['NEWCO', said('Newco Inc', 'Oil & Gas E&P')], ['SMOL', said('Small Oil Corp', 'Oil & Gas E&P')], ['GOOG', said('Another Company', 'x')], ['DEAD', said('Dead Inc', 'x')]])
  const both = usList({ ...sec, first: sec.first.filter(([t]) => t !== 'GOOG') }, filings, market, known, NOW, 1)!
  assert.equal(row(usList(sec, filings, market, known, NOW, 1)!, 'GOOG')!.company, 'Another Company', 'the same company as at the first read, whatever its legal name')
  assert.deepEqual(both.rows.map((r) => r.ticker), ['ETN', 'GOOG', 'GOOGL', 'NEWCO', 'SPIN', 'TSM', 'UNSR', 'UPC', 'VAGU'], 'one the files leave open stays, one that is too small or no longer trades does not')
  assert.deepEqual([row(both, 'ETN')!.company, row(both, 'GOOG')!.company], ['Eaton Corporation plc', 'Alphabet Inc.'], 'the name in use stays, unless the ticker is another company’s now')
  assert.deepEqual(['ETN', 'VAGU', 'NEWCO'].map((t) => row(both, t)!.listing!.industry), ['Specialty Industrial Machinery', 'Software - Infrastructure', 'Oil & Gas E&P'], 'our own answer first'); assert.deepEqual([both.no_industry, both.carried], [0, 3])
  assert.equal(usList(sec, filings, market, none, NOW), null, 'a handful of companies is a fault, not a list'); assert.equal(usList({ ...sec, sets: sec.sets.slice(2) } as SecCompanies, filings, market, none, NOW, 1), null, 'nor is a year with a hole in it')
  assert.equal(usList(sec, filings, market, none, NOW + 60 * DAY, 1), null, 'closes that are too old say nobody trades')

  // 6. What a first look gets wrong.
  const wide = { ...sec, tickers: [...sec.tickers, ...more.map(([cik, ticker, exchange]) => [ticker, cik, exchange] as [string, number, string])] }
  const traded = { ...market, lines: { ...market.lines, ONC: line(300, 4e7, { ads: true }), STOR: line(50, 9e7), LATE: line(50, 9e7), BRKB: line(500, 9e8), BRKA: line(750_000, 3e5), SOFI: line(25, 6e8), REUS: line(50, 9e7), ODDI: line(50, 9e7), TWOA: line(80, 9e7), TWOK: line(40, 8e7), HOLD: line(50, 9e7) } } as SecMarket
  const books = { ...filings, companies: { ...filings.companies, ONC: book(1.4e9), SOFI: book(1.2e9), 'BRK-B': book(1.4e6), STOR: book(1e8), LATE: book(1e8), REUS: book(1e8), ODDI: book(1e8), TWOA: book(3e8), HOLD: book(1e8) } } as FilingFacts
  const odd = usList(wide, books, traded, new Map([['STOR', { ...said('Store Trust Inc', 'REIT - Retail'), exchange: 'AMEX' }], ['REUS', said('Old Drug Inc', 'Biotechnology')], ['TWOK', said('Two Class Corp', 'Oil & Gas E&P')]]), NOW, 1)!
  const of = (ticker: string) => { const r = row(odd, ticker); return r && [r.company, r.listing!.industry, r.listing!.financial] }
  assert.deepEqual(of('ONC'), ['Beone Medicines Ltd.', 'Biotechnology', false], 'a certificate for thirteen shares: on our own list, and with no size to judge it by')
  assert.deepEqual(of('STOR'), ['Store Trust Inc', 'REIT - Retail', false], 'the code only knows that it is a property trust'); assert.equal(row(odd, 'STOR')!.listing!.exchange, 'AMEX', 'the SEC calls it NYSE')
  assert.ok(of('LATE'), 'its accounts were read before it was listed'); assert.ok(of('BRK-A') && of('BRK-B'), 'two classes at very different prices'); assert.equal(of('SOFI')![1], 'Credit Services', 'it came through a shell and still has its code')
  assert.deepEqual(of('REUS'), ['New Software Corp', null, false], 'nothing of the company that had the ticker before'); assert.deepEqual(of('ODDI')!.slice(1), [null, true]); assert.ok(of('TWOA') && of('TWOK'), 'a class without a letter, known from the last list')
  assert.deepEqual([odd.rows.filter((r) => r.ticker === 'HOLD').length, of('HOLD')![0]], [1, 'New Holding Inc'], 'a ticker under an old and a new holding company'); assert.equal(new Set(odd.rows.map((r) => r.ticker)).size, odd.rows.length)
  // Strategy has preferred shares under plain tickers, and after a jump in its price nobody can count what the funds hold.
  const jumped = usList({ ...sec, tickers: [...sec.tickers, ['STRK', 30, 'Nasdaq'], ['MSTR', 30, 'Nasdaq']], filers: { ...sec.filers, 30: { name: 'STRATEGY INC', sic: '7372', country: 'US', domestic: true, filed: '20260810' } } } as SecCompanies, filings, { ...market, lines: { ...market.lines, MSTR: line(150), STRK: line(90, 5e7) } } as SecMarket, none, NOW, 1)!
  assert.deepEqual(jumped.rows.filter((r) => /STR/.test(r.ticker)).map((r) => r.ticker), ['MSTR'])
  assert.equal(usList(sec, filings, { ...market, funds: { ...market.funds!, ads: undefined } }, none, NOW, 1), null, 'not before it is known which shares are certificates')

  // 7. The app: the last list until this one is there, and then this one at every address.
  const old = '2026-12-11T09:00:00.000Z'; let ready = false; const heard: Map<string, KnownCompany>[] = []; const scales: unknown[] = []
  const last = { ticker: 'ETN', company: 'Eaton Corporation plc', currency: 'USD', price: 98768, signals: null, retrieved_at: old, finviz: { overview: { source_url: 'https://finviz.com/screener/stocks?v=111&t=ETN', retrieved_at: old, text: { ticker: 'ETN', company: 'Eaton Corporation plc', country: 'Ireland', industry: 'Farm Products', exchange: 'NYSE' }, numbers: { marketCap: 98765 } } } }
  fs.writeFileSync(path.join(dir, 'universe-model.json'), JSON.stringify({ schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: [last], total: 1, complete: true, refreshing: false, fetched: 1, started_at: old, completed_at: old, next_refresh_at: old, stale: false, error: null, events: null }))
  for (const there of [false, true]) {
    ready = there
    const app = Fastify(); const universe = registerUniverseModel(app, dir, dir, '', { list: async (map) => { heard.push(map); if (!ready) throw new Error('not read yet'); return usList(sec, filings, market, map, NOW, 1) }, quotes: async (quoted) => { scales.push(...quoted.map((q) => q.entryPrice)); return new Map() } }); await app.ready()
    const grid = (await app.inject({ url: '/api/screener/universe-model', headers: { 'x-nostra-model': MODEL_CLIENT_VERSION } })).json(); const companies = await universe.companies()
    assert.ok(isModelRead(grid)); assert.doesNotMatch(JSON.stringify([grid, companies]), /9876\d/); assert.equal(grid.closed, true)
    if (there) {
      assert.deepEqual([grid.rows.length, grid.total, grid.listed, grid.error, grid.stale, grid.completed_at], [7, 7, { no_industry: 1, carried: 0 }, null, false, sec.at]); assert.deepEqual([companies.rows.length, companies.listed], [7, { at: sec.at, no_industry: 1, carried: 0 }])
      const data = (await app.inject('/api/screener/universe-model/data?ticker=TSM')).json(); assert.deepEqual([data.closed, data.rows], [true, [{ ticker: 'TSM', company: 'Taiwan Semiconductor Manufacturing Co Ltd', views: {} }]])
    } else assert.deepEqual([grid.rows.length, grid.listed, grid.error, companies.listed], [1, undefined, FINVIZ_CLOSED, undefined], 'a list that fails takes nothing away')
    await app.inject('/api/screener/universe-model/quotes?tickers=ETN'); await app.close()
  }
  assert.deepEqual(heard[0].get('ETN'), said('Eaton Corporation plc', 'Farm Products', 'Ireland')); assert.deepEqual(scales, [98768, 350], 'the SEC’s close tells a price on a wrong scale')
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('sec-companies: who is listed, how large, in which industry and country; nobody lost where the files say nothing')
