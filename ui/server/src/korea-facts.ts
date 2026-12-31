import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { companyFrom, priceAtHome, type Book, type HeldShare, type HomePrices, type Year } from './europe-facts'
import { DOLLAR, inDollars, type InDollars } from './fed-rates'
import { KOREA } from './korea-companies'
import { createSourceStore, type Source, type SourceDeps } from './source-store'
import { fetchText } from './taiwan-facts'
import type { HomeCompany } from './theme-screen'
import { fromKorean, zipLines, zipNames } from './zip-lines'

// The larger companies of the Korea Exchange. The accounts come from the regulator (Financial Supervisory Service), which
// puts the statements of every listed company into one file for each report and statement. The files are open to anybody,
// without a login or a key, and may be used for one's own purposes such as investment decisions. Asking too much of the
// server can lead to limits (its terms, article 10), so each file is read once and again only when the regulator made it anew.
//
// Income and cash flow are the last yearly report, with this year's months in and the same months of last year out: the
// past 12 months. How many shares there are is the profit divided by the profit per share. The price is the newest one from
// the shared price reader, or else the one that US funds put on the share in their reports (europe-facts.ts).

const REGULATOR = 'https://opendart.fss.or.kr'
export const KOREA_PAGE = `${REGULATOR}/disclosureinfo/fnltt/dwld/main.do`
export const KOREA_LIST = `${REGULATOR}/disclosureinfo/fnltt/dwld/list.do`
export const koreaFile = (name: string) => `${REGULATOR}/cmm/downloadFnlttZip.do?fl_nm=${name}`
/** A company's own reports at the regulator. */
const reportsOf = (code: string) => `https://dart.fss.or.kr/html/search/SearchCompany_M2.html?textCrpNM=${code}`
export const WON_PAGE = 'https://www.federalreserve.gov/releases/h10/hist/dat00_ko.htm'

const DAY_MS = 86_400_000
const RETRY_MS = 6 * 60 * 60_000
/** The files have 4 to 7 MB, and the server sends about 1 MB a minute. */
const MAX_BYTES = 40_000_000
const FILE_SECONDS = 20 * 60
/** A yearly report is out three months after the year. One this old means the next is missing here, not late. */
const OLD_MS = 580 * DAY_MS

// ---- The regulator's files ----------------------------------------------------------------------------------------

type Kind = 'PL' | 'BS' | 'CF'
/** An item for the months of the year so far and for the same months a year before, then the same for the last three months.
 *  A yearly report has the first two. A balance sheet has the first. */
type Four = [now: number | null, prior: number | null, quarter: number | null, quarter_prior: number | null]
export interface Part { end: string; currency: string; /** In the form for banks, insurers and brokers. */ money?: true; items: Record<string, Four> }
/** One company in one file: its accounts with those of its subsidiaries (`group`), and without them. */
export interface Filed { name: string; market: string; group?: Part; own?: Part }
/** By year, report and statement ("2026_3Q_PL"): the file and the list of companies it was read for, and the companies by their code. */
export type Sheets = Record<string, { file: string; companies: Record<string, Filed> }>

const REVENUE = ['ifrs-full_Revenue']; const GROSS = ['ifrs-full_GrossProfit']; const COST = ['ifrs-full_CostOfSales']
const OPERATING = ['dart_OperatingIncomeLoss', 'ifrs-full_ProfitLossFromOperatingActivities']
const PROFIT = ['ifrs-full_ProfitLossAttributableToOwnersOfParent', 'ifrs-full_ProfitLoss']
const EACH = 'ifrs-full_BasicEarningsLossPerShare'
const CAPITAL = 'ifrs-full_IssuedCapital'; const EQUITY = ['ifrs-full_EquityAttributableToOwnersOfParent', 'ifrs-full_Equity']; const LATER = ['ifrs-full_NoncurrentLiabilities']
const CASH = ['ifrs-full_CashFlowsFromUsedInOperatingActivities']
const PLANT = ['ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities']; const RIGHTS = ['ifrs-full_PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities']
const DIVIDENDS = ['ifrs-full_DividendsPaidClassifiedAsFinancingActivities']
const ITEMS = new Set([REVENUE, GROSS, COST, OPERATING, PROFIT, [EACH, `${EACH}FromContinuingOperations`, `${EACH}FromDiscontinuedOperations`], CAPITAL, EQUITY, LATER, CASH, PLANT, RIGHTS, DIVIDENDS].flat())

/** The files on the regulator's page, by year, report and statement. The newest one, should a statement be there twice. */
export function koreaFiles(html: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const [name, key] of html.matchAll(/\b(\d{4}_[1-4]Q_(?:PL|BS|CF))_\d{14}\.zip/g)) if (name > (found.get(key) ?? '')) found.set(key, name)
  return found
}
const yearBefore = (key: string) => `${Number(key.slice(0, 4)) - 1}${key.slice(4)}`
/** Which of them are read: the newest yearly report, the newest one of the months after it, and income and cash of the same
 *  months a year before, because the forms for banks, insurers and brokers do not repeat those. */
export function wantedSheets(files: Iterable<string>): string[] {
  const all = new Set(files); const income = [...all].filter((k) => k.endsWith('PL')).sort().reverse()
  const year = income.find((k) => k[5] === '4'); const later = income.find((k) => k[5] !== '4' && (!year || k > year))
  if (!year) return []
  const reports = [year, ...(later ? [later, yearBefore(later)] : [])]
  // The income first: with it a company can be shown, before the slow server has sent the rest.
  return (['PL', 'BS', 'CF'] as Kind[]).flatMap((kind) => reports.slice(0, kind === 'BS' ? 2 : 3).map((k) => k.slice(0, 8) + kind)).filter((k) => all.has(k))
}

interface Columns { code: number; name: number; market: number; end: number; currency: number; item: number; values: number[] }
function columns(line: string, annual: boolean): Columns {
  const head = fromKorean(line).split('\t').map((h) => h.replace(/\s/g, ''))
  const like = (...names: RegExp[]) => names.map((re) => head.findIndex((h) => re.test(h))).find((i) => i >= 0) ?? -1
  const [code, name, market, end, currency, item] = ['종목코드', '회사명', '시장구분', '결산기준일', '통화', '항목코드'].map((h) => head.indexOf(h))
  // "전기" alone is the whole last year, also in a report of nine months.
  const values = annual ? [like(/^당기/), like(/^전기/), -1, -1] : [like(/^당기.*누적$/, /^당기(?!.*3개월)/), like(/^전기.*누적$/, /^전기.*(분기|반기)$/), like(/^당기.*3개월$/), like(/^전기.*3개월$/)]
  if ([code, name, market, end, currency, item, values[0]].includes(-1)) throw new Error('The columns of the regulator’s file have changed.')
  return { code, name, market, end, currency, item, values }
}
const amount = (text = ''): number | null => { const v = Number(text.replaceAll(',', '')); return text.trim() && Number.isFinite(v) ? v : null }

/** The wanted companies in one file of the regulator. */
export async function readSheet(file: string, annual: boolean, wanted: Set<string>, check: () => void = () => {}): Promise<Record<string, Filed>> {
  const found: Record<string, Filed> = {}
  // An income statement of its own (02) stands before the one that goes on to all other income (03), and the first number
  // of an item counts.
  for (const name of (await zipNames(file)).filter((n) => /\.txt$/i.test(n)).sort()) {
    const basis = name.includes('_연결_') ? 'group' : 'own'; const money = /_(금융기타|보험|은행|증권)_/.test(name)
    let at = null as Columns | null
    await zipLines(file, name, (line) => {
      if (!at) { at = columns(line, annual); return }
      const cells = line.split('\t')
      const code = cells[at.code]?.slice(1, -1); const item = cells[at.item]
      if (!wanted.has(code) || !ITEMS.has(item)) return
      const values = at.values.map((i) => amount(cells[i])) as Four
      if (values.every((v) => v === null)) return
      const company = found[code] ??= { name: fromKorean(cells[at.name]).trim(), market: fromKorean(cells[at.market]).trim() }
      const part = company[basis] ??= { end: cells[at.end].trim(), currency: cells[at.currency].trim(), ...(money ? { money: true as const } : {}), items: {} }
      if (part.end === cells[at.end].trim()) part.items[item] ??= values
    }, check)
  }
  return found
}

// ---- One company --------------------------------------------------------------------------------------------------

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS
const near = (a: number | undefined, b: number | undefined) => !!a && !!b && Math.abs(a / b - 1) < 0.03

/** The profit of a stretch of months and the profit per share, for one of the two sets of accounts. */
function perShare(part: Part | undefined, column: 0 | 2): { all: number; each: number } | null {
  const of = (name: string) => part?.items[name]?.[column] ?? null
  const going = of(`${EACH}FromContinuingOperations`)
  const each = of(EACH) ?? (going === null ? null : going + (of(`${EACH}FromDiscontinuedOperations`) ?? 0))
  const all = PROFIT.map(of).find((v) => v !== null)
  return each === null || all === undefined || all === null ? null : { all, each }
}
interface Counts { /** Profit divided by profit per share. */ plain?: number; /** From both sets of accounts. */ both?: number; /** The two profits lie far apart, so that `both` is exact. */ exact?: boolean }
/** How many shares there are, counted in two ways. The interest on a bond that never falls due is taken off the profit before
 *  it is divided by the shares, so the plain count is too high in a poor year. That interest is the same in the accounts
 *  with and without the subsidiaries: the difference between the two is free of it. A printed profit per share has whole
 *  won, and one that small says too little. */
function countsIn(filed: Filed | undefined, basis: 'group' | 'own', column: 0 | 2): Counts {
  const main = perShare(filed?.[basis], column); const own = basis === 'group' ? perShare(filed?.own, column) : null
  const plain = main && Math.abs(main.each) >= 10 && main.all / main.each > 0 ? main.all / main.each : undefined
  const apart = main && own ? main.each - own.each : 0
  const both = Math.abs(apart) >= 20 ? (main!.all - own!.all) / apart : undefined
  return { plain, ...(both && both > 0 ? { both, exact: Math.abs(apart) >= 0.4 * Math.max(Math.abs(main!.each), Math.abs(own!.each)) } : {}) }
}
const inYear = ({ plain, both, exact }: Counts) => (both && (exact || near(plain, both)) ? both : plain)
/** The number of shares now. `grown`: how many times the capital of the last full year the newest one is. */
function sharesNow(quarter: Counts, months: Counts, year: Counts, grown: number): number | undefined {
  for (const { plain, both } of [quarter, months]) if (near(plain, both)) return plain
  if (months.exact) return months.both
  if (near(quarter.plain, months.plain)) return quarter.plain
  if (near(months.plain, year.plain)) return months.plain
  // The profits of this year say nothing sure: last year's shares, and the new ones that the capital grew by.
  const before = inYear(year)
  return before && before * grown
}

/** `before`: the shares at the end of the last full year, where the newest report counts them anew. */
export interface Accounts { book: Book; before?: number }
/** The past 12 months of one company, or its last full year where the months since then cannot be added. */
export function accountsOf(code: string, sheets: Sheets): Accounts | null {
  const income = Object.keys(sheets).filter((k) => k.endsWith('PL')).sort().reverse()
  for (const basis of ['group', 'own'] as const) {
    const get = (key: string | undefined, kind: Kind) => (key ? sheets[key.slice(0, 8) + kind]?.companies[code]?.[basis] : undefined)
    const has = (key: string) => PROFIT.some((name) => (get(key, 'PL')?.items[name]?.[0] ?? null) !== null)
    const year = income.find((k) => k[5] === '4' && has(k)); const full = get(year, 'PL')
    // A company without a year before is new, and its first year can be a few weeks long.
    if (!full || PROFIT.every((name) => (full.items[name]?.[1] ?? null) === null)) continue
    const since = income.find((k) => k[5] !== '4' && has(k) && days(full.end, get(k, 'PL')!.end) > 80 && days(full.end, get(k, 'PL')!.end) < 290)
    /** One line under the first of its names that every report in it has: the year alone, or the past 12 months. Money that
     *  goes out (`paid`) has a minus in one file and none in the next, also for one company, so its sign says nothing. */
    const line = (names: string[], kind: Kind, later: string | undefined, paid = false): Year | undefined => {
      const items = (part: Part | undefined, name: string) => { const v = part?.items[name]; return v && paid ? v.map((n) => n && Math.abs(n)) as Four : v }
      const before = later ? get(yearBefore(later), kind) : undefined
      for (const name of names) {
        const all = items(get(year, kind), name); const now = items(get(later, kind), name)
        const whole = all?.[0] ?? null
        if (whole === null) continue
        if (!later) return { now: whole, ...(all![1] === null ? {} : { prior: all![1] }) }
        const prior = now?.[1] ?? (before && Math.abs(days(before.end, get(later, kind)?.end ?? '') - 365) < 5 ? items(before, name)?.[0] : null) ?? null
        if (!now || now[0] === null || prior === null) continue
        const sum = whole + now[0] - prior
        // Less than nothing was paid: last year's months were counted in another way than its whole.
        if (!paid || sum >= 0) return { now: sum }
      }
      return undefined
    }
    const later = line(PROFIT, 'PL', since) ? since : undefined
    const newest = get(later, 'PL')
    const of = (names: string[], kind: Kind, paid = false) => line(names, kind, later, paid)
    const balance = get(later, 'BS') ?? get(year, 'BS')
    const last = (names: string[]) => { const v = names.map((name) => balance?.items[name]?.[0] ?? null).find((v) => v !== null); return typeof v === 'number' ? { now: v } : undefined }
    const sales = full.money ? undefined : of(REVENUE, 'PL'); const cost = of(COST, 'PL', true)
    const plant = of(PLANT, 'CF', true); const rights = of(RIGHTS, 'CF', true)
    // Patents and software that were bought, for a sum that cannot be told: what went out in all is not known then either.
    const more = !rights && [later, year].some((report) => get(report, 'CF')?.items[RIGHTS[0]])
    const sold = !full.money && newest ? newest.items[REVENUE[0]] : undefined
    // In a first quarter the three months are the whole year so far.
    const [three, three_before] = !sold ? [null, null] : sold[2] !== null || later![5] !== '1' ? [sold[2], sold[3]] : [sold[0], sold[1]]
    const count = (report: string | undefined, column: 0 | 2) => countsIn(report ? sheets[report].companies[code] : undefined, basis, column)
    const [capital, capital_before] = [later, year].map((report) => get(report, 'BS')?.items[CAPITAL]?.[0] ?? 0)
    const before = inYear(count(year, 0))
    const shares = newest ? sharesNow(count(later, 2), count(later, 0), count(year, 0), capital > 0 && capital_before > 0 ? capital / capital_before : 1) : before
    const end = newest?.end ?? full.end
    const book = {
      start: new Date(Date.parse(end) - 364 * DAY_MS).toISOString().slice(0, 10), end, currency: full.currency, shares, sales,
      gross: of(GROSS, 'PL') ?? (sales && cost ? { now: sales.now - cost.now } : undefined), operating: of(OPERATING, 'PL'), profit: of(PROFIT, 'PL'),
      equity: last(EQUITY), later: last(LATER), cash: of(CASH, 'CF'), capex: plant && !more ? { now: plant.now + (rights?.now ?? 0) } : undefined, dividends: of(DIVIDENDS, 'CF', true),
      ...(newest ? { months: three !== null && three_before !== null ? { now: three, prior: three_before } : null } : {}),
    }
    return { book: Object.fromEntries(Object.entries(book).filter(([, v]) => v !== undefined)) as unknown as Book, ...(newest && before ? { before } : {}) }
  }
  return null
}

// ---- The companies ------------------------------------------------------------------------------------------------

export interface KoreaFacts {
  version: 1
  retrieved_at: string
  full_at?: string
  sheets: Sheets
  /** The end of the months that each company's accounts cover, by ticker. */
  ends: Record<string, string>
  companies: HomeCompany[]
  /** Why a company of our list is not among them, by ticker. */
  left_out: Record<string, string>
}
/** The regulator writes a company's name a little longer in one file than in the next ("삼성화재해상보험" and "삼성화재"). */
const sameName = (a: string, b: string) => a.startsWith(b) || b.startsWith(a)
const EXCHANGE = { KS: [/^유가증권시장/, 'KRX'], KQ: [/^코스닥시장/, 'KOSDAQ'] } as const
export const KOREA_LISTINGS = KOREA.map(({ ticker }) => ({ ticker, exchange: EXCHANGE[ticker.slice(7) as 'KS' | 'KQ'][1], currency: 'KRW' })) // no name: the code alone says who it is

export function koreaCompanies(sheets: Sheets, rates: Record<string, InDollars>, now: number, funds: Record<string, HeldShare> = {}, newest: HomePrices = () => null, list = KOREA): Pick<KoreaFacts, 'companies' | 'left_out' | 'ends'> {
  const left_out: Record<string, string> = {}; const ends: Record<string, string> = {}
  const reported = Math.max(...Object.values(funds).map((s) => Date.parse(s.prices.at(-1)![0])))
  const income = Object.keys(sheets).filter((k) => k.endsWith('PL')).sort().reverse()
  const companies = list.flatMap((c): HomeCompany[] => {
    const out = (why: string) => { left_out[c.ticker] = why; return [] }
    const filed = income.map((k) => sheets[k].companies[c.code]).find((f) => f)
    if (!filed) return out('not in the regulator’s files')
    const [market, exchange] = EXCHANGE[c.ticker.slice(7) as 'KS' | 'KQ']
    if (!sameName(filed.name, c.listed) || !market.test(filed.market)) return out('no longer listed under this name')
    const accounts = accountsOf(c.code, sheets)
    if (!accounts) return out('no full year of accounts')
    const { book, before } = accounts
    ends[c.ticker] = book.end
    const rate = rates[book.currency]
    if (!rate) return out(`no rate for ${book.currency}`)
    if (now - Date.parse(book.end) > OLD_MS) return out('accounts too old')
    if (!book.shares) return out('number of shares not certain')
    // After a split this year the newest accounts count the shares anew, and an older price is one of the old shares.
    const ratio = before ? book.shares / before : 1; const recount = ratio > 1.6 || ratio < 0.6 ? ratio : 1
    const [day, old] = funds[c.isin]?.prices.at(-1) ?? []
    const live = priceAtHome(newest(c.ticker), rates, old) ?? (recount === 1 ? null : priceAtHome(newest(c.ticker), rates, old && old / recount))
    const held = day && old && recount === 1 && reported - Date.parse(day) <= 95 * DAY_MS ? { day, usd: old, from: 'funds' as const } : null
    const price = live ?? held
    if (!price) return out('no price')
    const made = companyFrom({ ...c, country: 'South Korea', exchange }, book, price, rate, reportsOf(c.code))
    return typeof made === 'string' ? out(made) : [made]
  })
  return { companies, left_out, ends }
}

const valid = (value: unknown): value is KoreaFacts => {
  const v = value as KoreaFacts | null
  const record = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x)
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && record(v.sheets) && Object.values(v.sheets).every((s) => typeof s?.file === 'string' && record(s.companies)) && record(v.ends) && record(v.left_out)
    && Array.isArray(v.companies) && v.companies.every((c) => !!c && typeof c.ticker === 'string' && typeof c.name === 'string' && typeof c.market_cap_musd === 'number' && !!c.sources)
}

/** What the prices come from: the shared price reader, and what US funds put on a share in their reports. */
export interface KoreaPrices { newest?: () => Promise<HomePrices>; funds?: () => Promise<Record<string, HeldShare>> }

async function collect(source: Source, now: number, last: KoreaFacts | null, keep: (part: KoreaFacts) => Promise<void>, prices: KoreaPrices): Promise<KoreaFacts> {
  source.step('exchange rate')
  const rates = { USD: DOLLAR, KRW: inDollars(await source.text(WON_PAGE), now) }
  const list = createHash('sha256').update(KOREA.map((c) => c.code).sort().join()).digest('hex').slice(0, 12)
  const sheets: Sheets = structuredClone(last?.sheets ?? {})
  const facts = async (): Promise<KoreaFacts> => ({ version: 1, retrieved_at: new Date(now).toISOString(), sheets, ...koreaCompanies(sheets, rates, now, await prices.funds?.(), await prices.newest?.()) })
  try {
    source.step('list of files')
    const files = koreaFiles(await source.text(KOREA_LIST)); const wanted = wantedSheets(files.keys())
    if (!wanted.length) throw new Error('The regulator’s page lists no yearly report.')
    const codes = new Set(KOREA.map((c) => c.code))
    // A company that is new on our list is in files that were read before it was, so they are read again.
    const read = (key: string) => `${files.get(key)} ${list}`
    const due = wanted.filter((key) => sheets[key]?.file !== read(key))
    for (const [i, key] of due.entries()) {
      source.step(`accounts, file ${i + 1} of ${due.length}`)
      const companies = await source.file(koreaFile(files.get(key)!), (file) => readSheet(file, key[5] === '4', codes, source.check))
      if (!companies || !Object.keys(companies).length) throw new Error(`${files.get(key)} holds none of the companies.`)
      sheets[key] = { file: read(key), companies }
      await keep(await facts())
    }
    // In the weeks when a new report comes in, a company that is not in it yet still has its older one.
    for (const key of Object.keys(sheets)) if (Number(wanted[0].slice(0, 4)) - Number(key.slice(0, 4)) > 1) delete sheets[key]
  } catch (error) {
    source.check(); source.missed(`Accounts not read: ${error instanceof Error ? error.message : String(error)}`)
  }
  const value = await facts()
  if (!value.companies.length) throw new Error('No company has both accounts and a price.')
  return value
}

/** One file of the regulator. It sends them slowly, and says how long one is. */
async function download(url: string, to: string, closing: AbortSignal): Promise<boolean> {
  const response = await fetch(url, { signal: AbortSignal.any([closing, AbortSignal.timeout(FILE_SECONDS * 1000)]), headers: { 'User-Agent': 'company-data-reader/1.0' } })
  if (!response.ok || !response.body) { await response.body?.cancel(); throw new Error(`${new URL(url).hostname} answered HTTP ${response.status}.`) }
  let bytes = 0
  await pipeline(Readable.fromWeb(response.body as any), async function* (chunks: AsyncIterable<Buffer>) {
    for await (const chunk of chunks) { if ((bytes += chunk.length) > MAX_BYTES) throw new Error('The regulator’s file is larger than expected.'); yield chunk }
  }, createWriteStream(to))
  return true
}

export const createKoreaFacts = (file: string, prices: KoreaPrices = {}, deps: SourceDeps = {}) => createSourceStore<KoreaFacts>(file, { every: DAY_MS, retry: RETRY_MS, valid, size: (f) => f.companies.length,
  collect: (source, now, last, keep) => collect(source, now, last, keep, prices),
  parts: { accounts: { name: 'South Korea: accounts (Financial Supervisory Service)', url: KOREA_PAGE, of: KOREA.length, left_out: (f) => Object.values(f.left_out), days: (f) => Object.entries(f.ends) } } }, { fetchText, download, ...deps })
