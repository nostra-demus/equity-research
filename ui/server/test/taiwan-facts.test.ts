// The larger Taiwanese companies, from the files their exchange publishes once a day (taiwan-facts.ts), with rows as
// the exchange printed them. It proves: columns are found by name; amounts in Taiwan dollars become US dollars at the
// day's rate; twelve months of sales need the last full year; a bank is judged on equity; the English name and the
// industry are used only while the exchange has the same company under that code; a failed read keeps the last file.
// Run: npx tsx test/taiwan-facts.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { DOLLAR_URL, TAIWAN_FILES, createTaiwanFacts, decode, fetchText, parseCsv, parseDollars, taiwanCompanies } from '../src/taiwan-facts'
import { TAIWAN_COMPANIES } from '../src/taiwan-companies'

const now = Date.parse('2026-12-30T06:00:00Z')
const csv = (head: string, ...rows: string[][]) => [`\ufeff${head}`, ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\r\n')

// The files, cut to a few companies and to the columns that are read, with one that is not among them.
const text = {
  companies: csv('出表日期,公司代號,公司簡稱,產業別,英文簡稱,已發行普通股數或TDR原股發行股數',
    ['1151229', '2330', '台積電', '24', 'TSMC', '25932524521'], ['1151229', '2317', '鴻海', '31', 'HON HAI', '14075746497'], ['1151229', '2881', '富邦金', '17', 'FUBON FINANCIAL', '13998800000'],
    ['1151229', '2454', '別家公司', '24', 'OTHER CHIPS', '1600000000'], ['1151229', '1904', '正隆', '09', 'Cheng Loong', '1108274522'], ['1151229', '9105', '泰金寶-DR', '91', 'CCET', '99999999999'], ['1151229', '1213', '大飲', '20', 'Oceanic', '9000000000']),
  sales: csv('出表日期,資料年月,公司代號,公司名稱,累計營業收入-當月累計營收,累計營業收入-去年累計營收',
    ['1151210', '11511', '2330', '台積電', '5047523834', '3474050704'], ['1151210', '11511', '2317', '鴻海', '10235889261', '7236949256'], ['1151210', '11511', '2881', '富邦金', '300000000', '200000000'], ['1151210', '11511', '1213', '大飲', '100', '0']),
  income: csv('出表日期,年度,季別,公司代號,公司名稱,營業收入,營業成本,營業毛利（毛損）,淨利（淨損）歸屬於母公司業主',
    ['1151229', '115', '3', '2330', '台積電', '3898726974.00', '1294742208.00', '2603984766.00', '2042106112.00'], ['1151229', '115', '3', '2317', '鴻海', '7661061739.00', '7194034566.00', '467027173.00', '187416909.00'],
    ['1151229', '115', '3', '1213', '大飲', '1000.00', '1100.00', '-100.00', '-250.00']),
  balance: csv('出表日期,年度,季別,公司代號,公司名稱,非流動負債,歸屬於母公司業主之權益合計',
    ['1151229', '115', '3', '2330', '台積電', '1041915041.00', '6997901424.00'], ['1151229', '115', '3', '2317', '鴻海', '519583694.00', '1979712446.00']),
  ratios: csv('日期,股票代號,股票名稱,本益比,殖利率(%),股價淨值比',
    ['1151228', '2330', '台積電', '21.58', '1.04', '7.86'], ['1151228', '2317', '鴻海', '13.49', '3.22', '1.59'], ['1151228', '2881', '富邦金', '12.15', '3.47', '1.43'], ['1151228', '1213', '大飲', '', '', '0.59']),
  prices: csv('日期,證券代號,證券名稱,成交股數,成交金額,開盤價,最高價,最低價,收盤價,漲跌價差,成交筆數',
    ['1151229', '0050', '元大台灣50', '1', '1', '1', '1', '1', '99.00', '0', '1'], ['1151229', '2330', '台積電', '1', '1', '1', '1', '1', '2140.00', '0', '1'], ['1151229', '2317', '鴻海', '1', '1', '1', '1', '1', '229.00', '0', '1'],
    ['1151229', '2881', '富邦金', '1', '1', '1', '1', '1', '95.00', '0', '1'], ['1151229', '2454', '別家公司', '1', '1', '1', '1', '1', '3,675.00', '0', '1'], ['1151229', '1904', '正隆', '1', '1', '1', '1', '1', '18.00', '0', '1'],
    ['1151229', '9105', '泰金寶-DR', '1', '1', '1', '1', '1', '9.00', '0', '1'], ['1151229', '1213', '大飲', '1', '1', '1', '1', '1', '20.00', '0', '1']),
}
const rate = (day: string, value: string) => `<tr><th scope="row" headers="a1"> ${day}</th>\n<td headers="a2">&nbsp;&nbsp;${value}</td></tr>`
const page = `<h2>Historical Rates</h2><table>${rate('3-JAN-00', '31.3800')}${rate('5-JAN-26', '32.0000')}${rate('24-Dec-26', '33.0400')}${rate('25-DEC-26', 'ND')}</table>`

// ---- the files ----
assert.deepEqual(parseCsv('\ufeffa,"b（x）"\r\n"1","2, ""3"""\r\n', ['b（x）']).map((row) => row('b（x）')), ['2, "3"'])
assert.throws(() => parseCsv('a,b\n1,2', ['c']), /no column c/, 'a renamed column stops the read, it is never guessed')
assert.equal(decode(new Uint8Array([0xa5, 0x78, 0xbf, 0x6e])), '台積', 'the older encoding is read too')
assert.equal(decode(new TextEncoder().encode('台積電')), '台積電')
const read = parseDollars(page, now)
assert.deepEqual([read.latest, Math.round(read.year * 100) / 100], [33.04, 32.52], 'the newest day, and the middle of the past year only')
assert.throws(() => parseDollars(page, now + 60 * 86_400_000), /no recent/)
assert.equal(new Set(TAIWAN_COMPANIES.trim().split('\n').map((l) => l.slice(0, 4))).size, TAIWAN_COMPANIES.trim().split('\n').length, 'one line per code')

// ---- the companies ----
const dollars = { latest: 33.04, year: 32.02 }
const first = taiwanCompanies(text, dollars, null)
const by = (read: typeof first) => new Map(read.companies.map((c) => [c.ticker, c]))
const foxconn = by(first).get('2317.TW')!
assert.deepEqual([foxconn.name, foxconn.industry, foxconn.country, foxconn.exchange], ['Hon Hai (Foxconn)', 'Electronic Components', 'Taiwan', 'TWSE'])
assert.equal(Math.round(foxconn.market_cap_musd), Math.round(14075746497 * 229 / 33.04 / 1e6))
assert.equal(foxconn.trailing_pe, 13.49)
assert.equal(foxconn.return_pct, 9.3, '1.59 / 13.49 is 11.8% on equity, and 9.3% once the later debts are counted in')
assert.equal(foxconn.gross_margin_pct, 6.1)
assert.equal(foxconn.net_margin_pct, 2.4)
assert.equal(foxconn.sales_growth_pct, 41.4)
assert.equal(foxconn.sales_musd, null, 'eleven months are not a year')
assert.deepEqual(foxconn.sources, { size: { from: 'twse', at: '2026-12-29' }, growth: { from: 'twse', at: '2026-11-30' }, earnings: { from: 'twse', at: '2026-12-28' }, return: { from: 'twse', at: '2026-09-30' }, margin: { from: 'twse', at: '2026-09-30' } })
const tsmc = by(first).get('2330.TW')!
assert.deepEqual([tsmc.us_ticker, tsmc.return_pct, tsmc.gross_margin_pct], ['TSM', 31.7, 66.8])
const bank = by(first).get('2881.TW')!
assert.deepEqual([bank.return_basis, bank.return_pct, bank.gross_margin_pct, bank.industry], ['equity', 11.8, null, 'Insurance - Life'])
const renamed = by(first).get('2454.TW')!
assert.deepEqual([renamed.name, renamed.industry], ['OTHER CHIPS', 'Semiconductors'], 'another company under the code keeps its own name, and the exchange’s category')
assert.equal(by(first).has('1904.TW'), false, 'under $2bn')
assert.equal(by(first).has('9105.TW'), false, 'a receipt counts another company’s shares')
const loser = by(first).get('1213.TW')!
assert.deepEqual([loser.loss_making, loser.trailing_pe, loser.return_pct, loser.sales_growth_pct, loser.industry], [true, null, null, null, null])
assert.equal(foxconn.loss_making, false)

// The December file is a whole year: it is kept, and any later month then gives twelve months.
const at = (month: string, now: string, prior: string) => csv('資料年月,公司代號,累計營業收入-當月累計營收,累計營業收入-去年累計營收', [month, '2317', now, prior])
const december = taiwanCompanies({ ...text, sales: at('11512', '11000000000', '8000000000') }, dollars, null)
assert.deepEqual(december.full_year, { year: 2026, sales: { 2317: [11e9, 8e9] } })
assert.equal(by(december).get('2317.TW')!.sales_musd, Math.round(11e9 / 32.02 / 1000))
const january = by(taiwanCompanies({ ...text, sales: at('11601', '900000000', '1000000000') }, dollars, december.full_year)).get('2317.TW')!
assert.equal(january.sales_musd, Math.round(10.9e9 / 32.02 / 1000), 'the year, one new month in and one old month out')
assert.deepEqual([january.sales_growth_pct, january.sources.growth!.at, january.sources.sales!.at], [37.5, '2026-12-31', '2027-01-31'], 'one month around Lunar New Year says little, so the full year stands')
const march = by(taiwanCompanies({ ...text, sales: at('11603', '3300000000', '3000000000') }, dollars, december.full_year)).get('2317.TW')!
assert.deepEqual([march.sales_growth_pct, march.sources.growth!.at], [10, '2027-03-31'])
const lost = by(taiwanCompanies({ ...text, sales: at('11603', '3300000000', '3000000000') }, dollars, { year: 2025, sales: { 2317: [8e9, 7e9] } })).get('2317.TW')!
assert.equal(lost.sales_musd, null, 'a full year that is not the last one is no help')
assert.equal(by(taiwanCompanies({ ...text, sales: at('11512', '1500000000', '1000000000') }, dollars, null)).get('2881.TW')!.sales_growth_pct, null, 'not in the file')

// The real fetch, against a page of our own: the older encoding is read, and a file far too large is cut off.
{
  const server = http.createServer((req, res) => { if (req.url === '/big') { const chunk = Buffer.alloc(1 << 20); const send = () => { while (!res.destroyed && res.write(chunk)); if (!res.destroyed) res.once('drain', send) }; send() } else if (req.url === '/gone') res.writeHead(503).end(); else res.end(Buffer.from([0xa5, 0x78, 0xbf, 0x6e])) })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  const at = `http://127.0.0.1:${(server.address() as { port: number }).port}`; const open = new AbortController().signal
  assert.equal(await fetchText(`${at}/ok`, open), '台積')
  await assert.rejects(fetchText(`${at}/big`, open), /larger than expected/)
  await assert.rejects(fetchText(`${at}/gone`, open), /HTTP 503/)
  server.closeAllConnections(); server.close()
}

// ---- once a day ----
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'taiwan-'))
try {
  const file = path.join(dir, 'taiwan-facts.json')
  const asked: string[] = []
  let clock = now; let down = false
  const deps = { now: () => clock, wait: async () => {}, fetchText: async (url: string) => {
    asked.push(url)
    if (down) throw new Error('HTTP 503')
    return url === DOLLAR_URL ? page : text[(Object.keys(TAIWAN_FILES) as (keyof typeof TAIWAN_FILES)[]).find((k) => TAIWAN_FILES[k] === url)!]
  } }
  const reader = createTaiwanFacts(file, deps)
  assert.equal(await reader.read(), null)
  await reader.settled()
  assert.equal((await reader.read())!.companies.length, 5)
  assert.equal(asked.length, 7); assert.deepEqual(reader.rows().map((r) => [r.state, r.companies, r.of]), [['current', 5, undefined]])
  await reader.close()
  down = true; clock += 25 * 3_600_000
  const next = createTaiwanFacts(file, deps)
  assert.equal((await next.read())!.companies.length, 5)
  await next.settled()
  assert.equal((await next.read())!.companies.length, 5, 'the last good file stays')
  assert.equal(asked.length, 9, 'a failed request is tried twice, and nothing after it')
  await next.close()
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('taiwan-facts: the exchange’s own files, in dollars, a year’s sales only from a full year, last good file kept')
