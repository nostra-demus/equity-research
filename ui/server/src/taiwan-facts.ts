import { createSourceStore, type SourceDeps } from './source-store'
import { TAIWAN_COMPANIES } from './taiwan-companies'
import type { HomeCompany } from './theme-screen'
import type { ScreenSource } from '../../shared/theme-screen'

// The larger companies of the Taiwan Stock Exchange, from the files the exchange publishes itself (free, no key, Open
// Government Data License 1.0, which asks for the exchange to be named): who is listed, prices, price to earnings and
// to book, monthly sales, and the newest quarterly accounts. Amounts are in Taiwan dollars, and the Federal Reserve's
// daily rates turn them into US dollars. Seven files, once a day, asked for and kept the way the SEC's are (source-store.ts).

const MOPS = 'https://mopsfin.twse.com.tw/opendata'
const TWSE = 'https://www.twse.com.tw/exchangeReport'
export const TAIWAN_FILES = {
  companies: `${MOPS}/t187ap03_L.csv`, sales: `${MOPS}/t187ap05_L.csv`, income: `${MOPS}/t187ap06_L_ci.csv`, balance: `${MOPS}/t187ap07_L_ci.csv`,
  ratios: `${TWSE}/BWIBBU_ALL?response=open_data`, prices: `${TWSE}/STOCK_DAY_ALL?response=open_data`,
} as const
export const DOLLAR_URL = 'https://www.federalreserve.gov/releases/h10/hist/dat00_ta.htm'
const DAY_MS = 86_400_000
const RETRY_MS = 60 * 60_000
const MAX_BYTES = 20 * 1024 * 1024
/** The same floor as the US list, in millions of dollars. */
const FLOOR_MUSD = 2000

/** The exchange's category where the table does not know the company. Only where a category is one industry: hotels,
 *  drugs, trade and "other" hold too many kinds, and a company there has no industry rather than a wrong one. */
const INDUSTRY: Record<string, string> = {
  '01': 'Building Materials', '02': 'Packaged Foods', '03': 'Chemicals', '04': 'Textile Manufacturing', '05': 'Specialty Industrial Machinery', '06': 'Electrical Equipment & Parts', '08': 'Building Materials',
  '09': 'Paper & Paper Products', '10': 'Steel', '11': 'Auto Parts', '12': 'Auto Parts', '14': 'Real Estate - Development', '15': 'Marine Shipping', '21': 'Specialty Chemicals', '23': 'Utilities - Regulated Gas', '24': 'Semiconductors',
  '25': 'Computer Hardware', '26': 'Electronic Components', '27': 'Communication Equipment', '28': 'Electronic Components', '29': 'Electronics & Computer Distribution', '30': 'Information Technology Services', '31': 'Electronic Components',
  '37': 'Leisure', '38': 'Furnishings, Fixtures & Appliances',
}
const FINANCIAL = '17'
/** Depositary receipts of companies listed elsewhere: their share count is the foreign company's own. */
const RECEIPTS = '91'
const KNOWN = new Map(TAIWAN_COMPANIES.trim().split('\n').map((line) => {
  const [listed, name, industry, us] = line.split('|')
  return [listed.slice(0, 4), { listed: listed.slice(5), name, industry, us }] as const
}))

type Row = (column: string) => string
/** A file of the exchange as rows that are read by column name. Every value stands in quotes. */
export function parseCsv(text: string, columns: readonly string[]): Row[] {
  const lines: string[][] = []
  let line: string[] = []; let value = ''; let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c !== '"') value += c; else if (text[i + 1] === '"') { value += c; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === ',' || c === '\n') { line.push(value.trim()); value = ''; if (c === '\n') { lines.push(line); line = [] } }
    else value += c
  }
  if (value || line.length) lines.push([...line, value.trim()])
  const plain = (s: string) => s.normalize('NFKC').replace(/^\ufeff/, '')
  const head = (lines.shift() ?? []).map(plain)
  const place = new Map(columns.map((c) => [c, head.indexOf(plain(c))]))
  for (const [c, i] of place) if (i < 0) throw new Error(`The exchange's file has no column ${c}.`)
  const last = Math.max(...place.values())
  return lines.filter((l) => l.length > last).map((l) => (column) => l[place.get(column)!])
}
const amount = (text: string): number | null => { const v = Number(text.replaceAll(',', '')); return text && Number.isFinite(v) ? v : null }
/** The exchange counts years from 1912: 1151229 is 29 December 2026. */
const day = (text: string): string => {
  const [, y, m, d] = /^(\d{3})(\d{2})(\d{2})$/.exec(text) ?? []
  if (!y) throw new Error(`The exchange's file has an unexpected date: ${text.slice(0, 20)}`)
  return `${Number(y) + 1911}-${m}-${d}`
}
const monthEnd = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAY_RATE = new RegExp(`(\\d{1,2})-(${MONTHS.join('|')})-(\\d{2})\\s+(\\d+\\.\\d+)`, 'gi')
/** Taiwan dollars for one US dollar: the newest day for what is worth something today, the past year's middle for
 *  sales made over a year. */
export function parseDollars(html: string, now: number): { latest: number; year: number } {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')
  const days = [...text.matchAll(DAY_RATE)].map(([, d, m, y, rate]) => ({ at: Date.UTC(2000 + Number(y), MONTHS.indexOf(m.toUpperCase()), Number(d)), rate: Number(rate) })).sort((a, b) => a.at - b.at)
  const last = days.at(-1)
  if (!last || now - last.at > 45 * DAY_MS || !(last.rate > 0)) throw new Error('The Federal Reserve page has no recent exchange rate.')
  const past = days.filter((r) => r.at > last.at - 365 * DAY_MS)
  return { latest: last.rate, year: past.reduce((sum, r) => sum + r.rate, 0) / past.length }
}

/** Sales of one whole year and of the year before it, by company. The exchange only publishes the year so far, so the
 *  December file is kept: with it any later month gives twelve months of sales. */
export interface FullYear { year: number; sales: Record<string, [now: number, prior: number]> }
export interface TaiwanFacts { version: 1; retrieved_at: string; companies: HomeCompany[]; full_year: FullYear | null }

const COLUMNS = {
  companies: ['公司代號', '公司簡稱', '產業別', '英文簡稱', '已發行普通股數或TDR原股發行股數'],
  sales: ['資料年月', '公司代號', '累計營業收入-當月累計營收', '累計營業收入-去年累計營收'],
  income: ['年度', '季別', '公司代號', '營業收入', '營業毛利（毛損）', '淨利（淨損）歸屬於母公司業主'],
  balance: ['年度', '季別', '公司代號', '非流動負債', '歸屬於母公司業主之權益合計'],
  ratios: ['日期', '股票代號', '本益比', '股價淨值比'],
  prices: ['日期', '證券代號', '收盤價'],
} as const
type Name = keyof typeof TAIWAN_FILES
const NAMES = Object.keys(TAIWAN_FILES) as Name[]
const round = (v: number, places = 1) => { const f = 10 ** places; return Math.round(v * f) / f }

export function taiwanCompanies(text: Record<Name, string>, dollars: { latest: number; year: number }, kept: FullYear | null): { companies: HomeCompany[]; full_year: FullYear | null } {
  const read = (name: Name) => parseCsv(text[name], COLUMNS[name])
  const by = (name: Name, code: string) => new Map(read(name).map((row) => [row(code), row]))
  const [sales, income, balance] = (['sales', 'income', 'balance'] as const).map((name) => by(name, '公司代號'))
  const ratios = by('ratios', '股票代號'); const prices = by('prices', '證券代號')
  const month = (row: Row) => { const [, y, m] = /^(\d{3})(\d{2})$/.exec(row('資料年月')) ?? []; return y ? { year: Number(y) + 1911, month: Number(m) } : null }
  const soFar = new Map([...sales].flatMap(([code, row]) => {
    const at = month(row); const now = amount(row('累計營業收入-當月累計營收')); const prior = amount(row('累計營業收入-去年累計營收'))
    return at && now !== null && prior !== null ? [[code, { ...at, now, prior }] as const] : []
  }))
  const december = [...soFar].filter(([, s]) => s.month === 12)
  // In the first days of January the file still holds both months. It counts as December's once nearly all are in.
  const full = december.length > soFar.size * 0.9 ? { year: december[0][1].year, sales: Object.fromEntries(december.map(([code, s]) => [code, [s.now, s.prior] as [number, number]])) } : kept

  const companies = read('companies').flatMap((row): HomeCompany[] => {
    const code = row('公司代號'); const category = row('產業別')
    const price = prices.get(code); const close = price && amount(price('收盤價')); const shares = amount(row('已發行普通股數或TDR原股發行股數'))
    if (!price || !close || !shares || category === RECEIPTS) return []
    const size = shares * close / dollars.latest / 1e6
    if (size < FLOOR_MUSD) return []
    const known = KNOWN.get(code)
    const own = known?.listed === row('公司簡稱') ? known : null
    const industry = own?.industry ?? INDUSTRY[category] ?? null
    const financial = category === FINANCIAL || /^(Banks|Insurance|Capital Markets|Credit Services)/.test(industry ?? '')
    const sources: HomeCompany['sources'] = { size: { from: 'twse', at: day(price('日期')) } }
    const from = (at: string): ScreenSource => ({ from: 'twse', at })

    // Twelve months of sales: the last full year, with this year's months in and the same months of last year out.
    const s = soFar.get(code); const whole = full?.sales[code]
    const year = !s || financial ? null : s.month === 12 ? s.now : whole && full?.year === s.year - 1 ? whole[0] + s.now - s.prior : null
    // Lunar New Year moves between January and February, so until March the last full year says more than the new one.
    const grown = !s ? null : s.month > 2 ? { now: s.now, prior: s.prior, at: monthEnd(s.year, s.month) } : whole && full?.year === s.year - 1 ? { now: whole[0], prior: whole[1], at: monthEnd(full.year, 12) } : null
    const growth = grown && grown.prior > 0 ? round((grown.now / grown.prior - 1) * 100) : null
    if (year !== null) sources.sales = from(monthEnd(s!.year, s!.month))
    if (growth !== null) sources.growth = from(grown!.at)

    // The exchange divides the price by the last four quarters' profit and by the newest equity, so the two together
    // are a year's return on equity. Long-term debt comes in as every debt due after a year, which makes the return
    // on capital a little lower than the one Finviz works out, never higher.
    const q = income.get(code); const b = balance.get(code)
    const quarter = (row: Row) => monthEnd(Number(row('年度')) + 1911, Number(row('季別')) * 3)
    const ratio = ratios.get(code)
    const pe = ratio ? amount(ratio('本益比')) || null : null; const pb = ratio ? amount(ratio('股價淨值比')) : null
    const equity = b ? amount(b('歸屬於母公司業主之權益合計')) : null; const later = b ? amount(b('非流動負債')) : null
    const share = financial ? 1 : equity !== null && later !== null && equity > 0 ? equity / (equity + later) : null
    const back = pe && pb && share !== null ? round(pb / pe * 100 * share) : null
    if (pe) sources.earnings = from(day(ratio!('日期')))
    if (back !== null) sources.return = from(b ? quarter(b) : day(ratio!('日期')))
    const sold = q ? amount(q('營業收入')) : null; const gross = q ? amount(q('營業毛利（毛損）')) : null; const profit = q ? amount(q('淨利（淨損）歸屬於母公司業主')) : null
    const of = (part: number | null) => (part !== null && sold !== null && sold > 0 ? round(part / sold * 100) : null)
    if (of(gross) !== null) sources.margin = from(quarter(q!))
    return [{
      ticker: `${code}.TW`, name: own?.name ?? (row('英文簡稱') || row('公司簡稱')), industry, country: 'Taiwan', exchange: 'TWSE', ...(own?.us ? { us_ticker: own.us } : {}), sources,
      market_cap_musd: size, sales_musd: year === null ? null : round(year / dollars.year / 1000, 0), sales_growth_pct: growth,
      return_pct: back, return_basis: financial ? 'equity' : 'capital', gross_margin_pct: of(gross), net_margin_pct: of(profit),
      trailing_pe: pe, loss_making: !pe && profit !== null && profit < 0, price_to_sales: year ? round(size / (year / dollars.year / 1000), 2) : null,
    }]
  })
  return { companies, full_year: full }
}

/** The exchange writes some files in UTF-8 and has written others in the older Taiwanese encoding. */
export function decode(bytes: Uint8Array): string { try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder('big5').decode(bytes) } }
export async function fetchText(url: string, closing: AbortSignal): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.any([closing, AbortSignal.timeout(60_000)]), headers: { 'User-Agent': 'company-data-reader/1.0' } })
  if (!response.ok) { await response.body?.cancel(); throw new Error(`${new URL(url).hostname} answered HTTP ${response.status}.`) }
  const parts: Uint8Array[] = []; let bytes = 0
  for await (const part of response.body!) { if ((bytes += part.length) > MAX_BYTES) throw new Error(`The file from ${new URL(url).hostname} is larger than expected.`); parts.push(part) }
  return decode(Buffer.concat(parts))
}

const valid = (value: unknown): value is TaiwanFacts => {
  const v = value as TaiwanFacts | null
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && Array.isArray(v.companies) && v.companies.length > 0
    && v.companies.every((c) => !!c && typeof c.ticker === 'string' && typeof c.name === 'string' && typeof c.market_cap_musd === 'number' && !!c.sources)
    && (v.full_year === null || typeof v.full_year?.year === 'number' && !!v.full_year.sales)
}

export const createTaiwanFacts = (file: string, deps: Pick<SourceDeps, 'fetchText' | 'wait' | 'now'> = {}) => createSourceStore<TaiwanFacts>(file, {
  every: DAY_MS, retry: RETRY_MS, valid, size: (f) => f.companies.length,
  async collect(source, now, last) {
    const text = {} as Record<Name, string>
    for (const name of NAMES) text[name] = await source.text(TAIWAN_FILES[name])
    const read = taiwanCompanies(text, parseDollars(await source.text(DOLLAR_URL), now), last?.full_year ?? null)
    if (!read.companies.length) throw new Error('The exchange lists no company of this size.')
    return { version: 1, retrieved_at: new Date(now).toISOString(), ...read }
  },
}, { fetchText, ...deps })
