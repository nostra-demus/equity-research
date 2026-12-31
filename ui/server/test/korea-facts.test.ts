// South Korean companies in the company screen (korea-facts.ts). It proves: our list is well formed; the regulator's files
// are read by the names of their columns, in their own encoding; twelve months are the last year with this year's months
// in and last year's out, also in the form for banks; the shares are counted from the profit per share, and from the
// difference of the two sets of accounts where bond interest blurs that; a price from before a split never meets the
// shares from after it; who is left out is told why; and every file is read once, also after a cut.
// Run: npx tsx test/korea-facts.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { HeldShare, HomePrice } from '../src/europe-facts'
import { DOLLAR } from '../src/fed-rates'
import { KOREA } from '../src/korea-companies'
import { KOREA_LISTINGS, KOREA_LIST, WON_PAGE, accountsOf, createKoreaFacts, koreaCompanies, koreaFile, koreaFiles, readSheet, wantedSheets, type Sheets } from '../src/korea-facts'
import { yahooSymbols } from '../src/news/yahoo-quote'
import { zip } from './zip-file'

const now = Date.parse('2026-12-30T08:00:00Z')

// ---- our own list ----
{
  const isin = (code: string) => KOREA.find((c) => c.code === code)?.isin
  assert.deepEqual(['005930', '000660', '005380', '035420'].map(isin), ['KR7005930003', 'KR7000660001', 'KR7005380001', 'KR7035420009'], 'the number of a share follows from its code')
  for (const c of KOREA) assert.ok(/^[0-9A-Z]{6}\.K[SQ]$/.test(c.ticker) && c.listed && c.name && c.industry, JSON.stringify(c))
  for (const key of ['code', 'listed', 'name', 'us'] as const) { const all = KOREA.flatMap((c) => c[key] ?? []); assert.equal(new Set(all).size, all.length, `every ${key} once`) }
  assert.ok(KOREA.length > 300)
  for (const l of KOREA_LISTINGS) assert.deepEqual(yahooSymbols(l), [l.ticker], 'one market, one symbol')
}

// ---- the regulator's files ----
const korean = new Map<string, string>() // letter → its two bytes, each as one character
for (let a = 0x81; a < 0xff; a++) for (let b = 0x41; b < 0xff; b++) { const letter = new TextDecoder('euc-kr').decode(Uint8Array.of(a, b)); if (letter.length === 1 && letter !== '\ufffd') korean.set(letter, String.fromCharCode(a, b)) }
const bytes = (text: string) => [...text].map((c) => (c.charCodeAt(0) < 128 ? c : korean.get(c) ?? assert.fail(`no Korean letter: ${c}`))).join('')

const PROFIT = 'ifrs-full_ProfitLossAttributableToOwnersOfParent'; const EACH = 'ifrs-full_BasicEarningsLossPerShare'; const SALES = 'ifrs-full_Revenue'; const CAPITAL = 'ifrs-full_IssuedCapital'
const REPORT = { '2025_4Q': ['2025_사업보고서', '2025-12-31'], '2026_3Q': ['2026_3분기보고서', '2026-09-30'], '2025_3Q': ['2025_3분기보고서', '2025-09-30'] } as const
type Row = [code: string, name: string, item: string, ...values: (number | null)[]]
/** One file as the regulator makes it. `forms`: what stands in each text file in it, by the part of its name that says which. */
function sheet(key: keyof typeof REPORT, kind: string, forms: Record<string, Row[]>): Buffer {
  const [report, end] = REPORT[key]; const annual = key.endsWith('4Q')
  return zip(Object.fromEntries(Object.entries(forms).map(([form, rows]) => {
    const values = annual ? ['당기', '', '전기', '전전기'] : kind !== 'PL' || /_(은행|보험|증권)/.test(form) ? ['당기 3분기말', '전기말', '전전기말'] : ['당기 3분기 3개월 ', '당기 3분기 누적 ', '전기 3분기 3개월 ', '전기 3분기 누적 ', '전기', '전전기']
    // In the file: this year's value first. In a row here: the months so far, the same a year before, then the last three.
    const cells = (v: (number | null)[]) => (annual ? [v[0], null, v[1], null] : values.length === 6 ? [v[2], v[0], v[3], v[1], 1, 1] : [v[0], 7, 7]).map((n) => (n == null ? '' : n.toLocaleString('en-US')))
    const head = ['재무제표종류', '종목코드', '회사명', '시장구분', '업종', '업종명', '결산월', '결산기준일', '보고서종류', '통화', '항목코드', '항목명', ...values, '']
    return [bytes(`${report}_${form}_20261229.txt`), bytes([head, ...rows.map(([code, name, item, ...v]) => ['손익계산서', `[${code}]`, name, '유가증권시장상장법인', '264', '제조업', '12', end, '보고서', 'KRW', item, '항목', ...cells(v), ''])].map((r) => r.join('\t')).join('\r\n'))]
  })))
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'korea-'))
const read = async (buffer: Buffer, annual: boolean, codes: string[]) => { const file = path.join(dir, 'a.zip'); fs.writeFileSync(file, buffer); return readSheet(file, annual, new Set(codes)) }

const T = 1e12
const page = ['2025_4Q_PL_20261216035425', '2025_4Q_PL_20261229035425', '2025_4Q_BS_20261229035111', '2025_4Q_CF_20261229035716', '2026_3Q_PL_20261229044225', '2026_3Q_BS_20261229043858', '2025_3Q_PL_20261216065550', '2025_3Q_CE_20261216065551', '2024_4Q_PL_20261216065550'].map((n) => `<a href="#" onclick="openDownload('${n}.zip');">`).join('\n')
// Samsung with everything, a bank in the form for banks, and one whose bond interest lowers the profit per share.
const samsung = (rows: [string, ...number[]][]): Row[] => rows.map(([item, ...v]) => ['005930', '삼성전자', item, ...v])
const files: Record<string, () => Buffer> = {
  '2025_4Q_PL_20261229035425.zip': () => sheet('2025_4Q', 'PL', {
    '02_손익계산서_연결': [...samsung([[SALES, 300 * T, 280 * T], ['ifrs-full_CostOfSales', 200 * T, 190 * T], ['dart_OperatingIncomeLoss', 40 * T, 30 * T], [PROFIT, 40 * T, 30 * T], [EACH, 6000, 4500]]), ['003670', '포스코퓨처엠', SALES, 3 * T, 3 * T], ['003670', '포스코퓨처엠', PROFIT, 50e9, 30e9], ['003670', '포스코퓨처엠', EACH, 80, 40], ['999999', '다른회사', PROFIT, 1, 1]],
    // The one that goes on to all other income has the same item again, and it does not count.
    '03_포괄손익계산서_연결': samsung([[PROFIT, 1, 1]]),
    '03_포괄손익계산서_은행_연결': [['105560', 'KB금융', PROFIT, 5.8 * T, 5 * T], ['105560', 'KB금융', EACH, 16000, 14000]],
    '02_손익계산서': [['003670', '포스코퓨처엠', PROFIT, 100e9, 80e9], ['003670', '포스코퓨처엠', EACH, 640, 500], ['068270', '셀트리온', PROFIT, 1 * T, 1 * T], ['068270', '셀트리온', EACH, 5000, 5000], ['035420', '네이버주식', PROFIT, 1 * T, 1 * T], ['000660', 'SK하이닉스', PROFIT, 40 * T, null], ['000660', 'SK하이닉스', EACH, 55000]] }),
  '2025_4Q_BS_20261229035111.zip': () => sheet('2025_4Q', 'BS', { '01_재무상태표_연결': samsung([[CAPITAL, 8e11, 8e11]]) }),
  '2025_4Q_CF_20261229035716.zip': () => sheet('2025_4Q', 'CF', { '04_현금흐름표_연결': samsung([['ifrs-full_CashFlowsFromUsedInOperatingActivities', 70 * T, 60 * T], ['ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities', 50 * T, 50 * T]]) }),
  '2026_3Q_PL_20261229044225.zip': () => sheet('2026_3Q', 'PL', {
    '02_손익계산서_연결': [...samsung([[SALES, 250 * T, 200 * T, 100 * T, 80 * T], ['ifrs-full_CostOfSales', 150 * T, 130 * T, 50 * T, 50 * T], ['dart_OperatingIncomeLoss', 90 * T, 20 * T, 40 * T, 9 * T], [PROFIT, 80 * T, 20 * T, 33 * T, 8 * T], [EACH, 12000, 3000, 5000, 1200]]),
      ['003670', '포스코퓨처엠', SALES, 2 * T, 2 * T, 1 * T, 1 * T], ['003670', '포스코퓨처엠', PROFIT, 30e9, 40e9, 5e9, 5e9], ['003670', '포스코퓨처엠', EACH, 200, 300, 9, 9]],
    '03_포괄손익계산서_은행_연결': [['105560', 'KB금융', PROFIT, 5.6 * T], ['105560', 'KB금융', EACH, 15500]],
    '02_손익계산서': [['003670', '포스코퓨처엠', PROFIT, 80e9, 70e9, 20e9, 20e9], ['003670', '포스코퓨처엠', EACH, 763, 700, 9, 9]] }),
  '2026_3Q_BS_20261229043858.zip': () => sheet('2026_3Q', 'BS', { '01_재무상태표_연결': samsung([['ifrs-full_EquityAttributableToOwnersOfParent', 500 * T], ['ifrs-full_NoncurrentLiabilities', 25 * T], [CAPITAL, 8e11]]) }),
  '2025_3Q_PL_20261216065550.zip': () => sheet('2025_3Q', 'PL', { '03_포괄손익계산서_은행_연결': [['105560', 'KB금융', PROFIT, 5.1 * T], ['105560', 'KB금융', EACH, 14000]] }),
}
try {
  const found = koreaFiles(page); const wanted = wantedSheets(found.keys())
  assert.equal(found.get('2025_4Q_PL'), '2025_4Q_PL_20261229035425.zip', 'the newest of two')
  assert.deepEqual(wanted, ['2025_4Q_PL', '2026_3Q_PL', '2025_3Q_PL', '2025_4Q_BS', '2026_3Q_BS', '2025_4Q_CF'], 'the last year, the months since, and the same ones a year before; the income first')
  assert.deepEqual([wantedSheets(['2026_4Q_PL', '2026_4Q_BS', '2026_3Q_PL', '2025_4Q_PL']), wantedSheets(['2026_1Q_PL'])], [['2026_4Q_PL', '2026_4Q_BS'], []], 'a new year needs no months before it')

  const codes = ['005930', '105560', '003670', '068270', '035420', '000660']
  const sheets: Sheets = {}
  for (const key of wanted) sheets[key] = { file: found.get(key)!, companies: await read(files[found.get(key)!](), key[5] === '4', codes) }
  assert.deepEqual([Object.keys(sheets['2025_4Q_PL'].companies).sort(), sheets['2025_4Q_PL'].companies['005930'].name, sheets['2025_4Q_PL'].companies['005930'].group!.items[PROFIT]], [[...codes].sort(), '삼성전자', [40 * T, 30 * T, null, null]])
  assert.deepEqual(sheets['2026_3Q_PL'].companies['005930'].group!.items[SALES], [250 * T, 200 * T, 100 * T, 80 * T], 'the months so far and the last three, each with those of a year before')
  await assert.rejects(read(zip({ [bytes('2025_사업보고서_02_손익계산서.txt')]: bytes('종목코드\t회사명\r\n[005930]\t삼성전자') }), true, codes), /columns/)

  // ---- twelve months and the shares ----
  const { book, before } = accountsOf('005930', sheets)!
  assert.deepEqual([book.start, book.end, book.currency, book.sales, book.operating, book.profit, book.gross, book.months], ['2025-10-01', '2026-09-30', 'KRW', { now: 350 * T }, { now: 110 * T }, { now: 100 * T }, { now: 130 * T }, { now: 100 * T, prior: 80 * T }])
  assert.deepEqual([book.equity, book.later, book.cash, Math.round(book.shares! / 1e6), Math.round(before! / 1e6)], [{ now: 500 * T }, { now: 25 * T }, undefined, 6600, 6667], 'cash flow of nine months is not there: no number, and not the year’s under the name of twelve months')
  const plant = 'ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities'; const flow = 'ifrs-full_CashFlowsFromUsedInOperatingActivities'
  const months = { file: 'x', companies: { '005930': { name: '삼성전자', market: '', group: { end: '2026-09-30', currency: 'KRW', items: { [plant]: [-45 * T, -40 * T, null, null], [flow]: [90 * T, 50 * T, null, null] } } } } } as Sheets[string]
  const flows = accountsOf('005930', { ...sheets, '2026_3Q_CF': months })!.book
  assert.deepEqual([flows.capex, flows.cash], [{ now: 55 * T }, { now: 110 * T }], 'what was paid has a minus in one file and none in the other')
  months.companies['005930'].group!.items['ifrs-full_PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities'] = [3 * T, null, null, null]
  assert.equal(accountsOf('005930', { ...sheets, '2026_3Q_CF': months })!.book.capex, undefined, 'a part that cannot be told is not nothing')
  const bank = accountsOf('105560', sheets)!.book
  assert.deepEqual([bank.profit, bank.sales, bank.months, Math.round(bank.shares! / 1e6)], [{ now: 5.8 * T + 5.6 * T - 5.1 * T }, undefined, null, 361], 'the form for banks has no months of last year, and they come from last year’s file')
  const { ['2025_3Q_PL']: _, ...without } = sheets
  assert.deepEqual([accountsOf('105560', without)!.book.end, accountsOf('105560', without)!.book.profit], ['2025-12-31', { now: 5.8 * T, prior: 5 * T }], 'without them it is the last full year, with its own date')
  assert.equal(Math.round(accountsOf('003670', sheets)!.book.shares! / 1e6 * 10), 888, '30bn over 200 won would be 150m shares: the bond’s interest is in the way, and the two sets of accounts tell it')
  assert.equal(accountsOf('000660', sheets), null, 'a first year can be weeks long')

  // ---- prices, and who is left out ----
  const won = { on: () => 0.001, over: () => 0.0008 }; const rates = { USD: DOLLAR, KRW: won }
  const only = (...wantedCodes: string[]) => KOREA.filter((c) => wantedCodes.includes(c.code))
  const at = (price: number): HomePrice => ({ day: '2026-12-29', price, currency: 'KRW', from: 'yahoo' })
  const fund = (code: string, usd: number, day = '2026-09-30'): Record<string, HeldShare> => ({ [KOREA.find((c) => c.code === code)!.isin]: { lei: '', prices: [[day, usd]] } as unknown as HeldShare })
  const live = koreaCompanies(sheets, rates, now, fund('005930', 90), (ticker) => (ticker === '005930.KS' ? at(100_000) : null), only(...codes))
  assert.deepEqual(live.left_out, { '000660.KS': 'no full year of accounts', '035420.KS': 'no longer listed under this name', '003670.KS': 'no price', '105560.KS': 'no price', '068270.KS': 'no price' })
  assert.deepEqual([live.companies.length, live.ends['105560.KS']], [1, '2026-09-30'])
  const [c] = live.companies
  assert.deepEqual([c.ticker, c.name, c.country, c.exchange, c.market_cap_musd, c.sales_musd, c.sales_growth_pct, c.gross_margin_pct, c.trailing_pe, c.return_pct], ['005930.KS', 'Samsung Electronics', 'South Korea', 'KRX', 660_000, 280_000, 25, 37.1, 6.6, 19], 'a size at today’s rate, sales at the year’s, growth of the last three months')
  assert.deepEqual([c.sources.size, c.sources.sales, c.filing], [{ from: 'yahoo', at: '2026-12-29' }, { from: 'filing', at: '2026-09-30' }, { end: '2026-09-30', url: 'https://dart.fss.or.kr/html/search/SearchCompany_M2.html?textCrpNM=005930' }])
  const size = (funds: Record<string, HeldShare>, price: number | null, s = sheets) => { const r = koreaCompanies(s, rates, now, funds, () => price && at(price) || null, only('005930')); return r.companies[0] ? [r.companies[0].market_cap_musd, r.companies[0].sources.size!.from] : r.left_out['005930.KS'] }
  assert.deepEqual([size(fund('005930', 90), null), size(fund('005930', 90), 20_000), size({}, 100_000)], [[594_000, 'funds'], [594_000, 'funds'], [660_000, 'yahoo']], 'without a newer price the funds’ one; one five times lower can be a split')
  assert.equal(size({ ...fund('005930', 90, '2026-03-31'), ...fund('068270', 90) }, null), 'no price', 'the funds have let go of it, or it is under a new number')
  // One share made into five since the last yearly report: the newest accounts count the new ones.
  const split = structuredClone(sheets); const each = split['2026_3Q_PL'].companies['005930'].group!.items[EACH]; each.forEach((v, i) => { each[i] = v! / 5 })
  assert.deepEqual([size(fund('005930', 90), 20_000, split), size(fund('005930', 90), null, split)], [[660_000, 'yahoo'], 'no price'], 'today’s price with today’s shares, and never the old price')
  assert.equal(koreaCompanies(sheets, rates, now + 300 * 86_400_000, {}, () => at(100_000), only('005930')).companies.length, 1)
  assert.equal(koreaCompanies(sheets, rates, now + 600 * 86_400_000, {}, () => at(100_000), only('005930')).left_out['005930.KS'], 'accounts too old')

  // ---- the store ----
  const file = path.join(dir, 'state', 'korea-facts.json'); let clock = now; let asked: string[] = []; let down: RegExp | null = null; let listed = page
  const rate = `<h2>(South Korean won per U.S. dollar)</h2><table><tr><th>28-DEC-26</th><td>1000.0</td></tr><tr><th>1-JUN-26</th><td>1000.0</td></tr></table>`
  const ask = <R>(url: string, answer: R | undefined): R => { asked.push(url); if (down?.test(url)) throw new Error('HTTP 503'); if (answer === undefined) throw new Error(`not expected: ${url}`); return answer }
  const run = async () => {
    asked = []
    const reader = createKoreaFacts(file, { newest: async () => (ticker) => (ticker === '005930.KS' ? at(100_000) : null) }, { now: () => clock, wait: async () => {}, fetchText: async (url) => ask(url, url === WON_PAGE ? rate : url === KOREA_LIST ? listed : undefined),
      download: async (url, to) => { fs.writeFileSync(to, ask(url, files[url.slice(koreaFile('').length)]?.())); return true } })
    await reader.read(); await reader.settled(); const value = await reader.read(); const status = reader.status(); const rows = reader.rows(); await reader.close(); return { value, status, rows }
  }
  const zips = () => asked.filter((u) => u.endsWith('.zip')).map((u) => u.slice(-29, -19))
  const warn = console.warn; console.warn = () => {}
  down = /2026_3Q_BS/
  const first = await run()
  assert.deepEqual([first.value!.companies.map((x) => x.ticker), first.value!.retrieved_at.slice(0, 4), first.status.state, zips()], [['005930.KS'], '1970', 'partly', ['2025_4Q_PL', '2026_3Q_PL', '2025_3Q_PL', '2025_4Q_BS', '2026_3Q_BS', '2026_3Q_BS']], 'a file that does not come leaves what is there in use')
  assert.match(first.status.error!, /^Accounts not read: HTTP 503/)
  down = null
  const second = await run()
  assert.deepEqual([zips(), second.status.state, second.rows.map((r) => [r.state, r.companies, r.of, r.data_as_of])], [['2026_3Q_BS', '2025_4Q_CF'], 'read', [['current', 4, KOREA.length, '2026-09-30']]], 'only what is missing')
  clock += 25 * 3_600_000; listed = page.replace('2025_3Q_PL_20261216065550', '2025_3Q_PL_20261230065550'); files['2025_3Q_PL_20261230065550.zip'] = files['2025_3Q_PL_20261216065550.zip']
  assert.deepEqual([(await run()).status.state, zips()], ['read', ['2025_3Q_PL']], 'the regulator made one file anew')
  clock += 25 * 3_600_000; listed = '<p>maintenance</p>'
  const closed = await run()
  assert.deepEqual([closed.status.state, closed.value!.companies.length, closed.status.error], ['partly', 1, 'Accounts not read: The regulator’s page lists no yearly report.'])
  console.warn = warn
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('korea-facts: twelve months from the regulator’s files, the shares counted in two ways, prices that fit them, every file once')
