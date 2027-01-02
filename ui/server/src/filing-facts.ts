import type { ScreenFiling } from '../../shared/theme-screen'
import { splitIn } from './sec-market'
import { createSourceStore, type Source, type SourceDeps } from './source-store'

// What listed companies report about themselves, read from the SEC for the whole market at once. The SEC publishes one
// free file per line of the accounts and per period ("frames"), so a day costs about 165 requests and never one
// per company. Every figure is the company's own filing, with the day its period ended and a link.
//
// Four rules hold for every figure here:
//   - a year is the twelve months to a quarter's end, a quarter is compared with the same quarter a year before, and all of
//     a company's figures end on the same day. Where the filings do not add up to that, there is no figure;
//   - most companies never file their last quarter on its own. It is the year less the other three;
//   - one line can carry several names in the filings. They are tried in order and never mixed within one figure;
//   - a figure is the company's whose name is on the report (`filers`), which is not always the one the SEC files it under.

/** Balances: what stood on the books on one day. */
const TAGS = { order_book: 'RevenueRemainingPerformanceObligation', plant: 'PropertyPlantAndEquipmentNet' } as const
type Line = keyof typeof TAGS
const SALES = ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense'] as const
/** Sales under contracts with customers. That leaves out a bank's interest and a landlord's rent. */
const CONTRACTS = /^RevenueFromContract/
const EQUITY = 'StockholdersEquity'
const DEBT = ['LongTermDebtNoncurrent', 'LongTermDebt', 'LongTermDebtAndCapitalLeaseObligations'] as const
const SHARES = 'WeightedAverageNumberOfDilutedSharesOutstanding'
/** The count on the first page of a report, some weeks after its period ends. Only a company with one kind of share has it here. */
const COVER = 'EntityCommonStockSharesOutstanding'
/** What others than its shareholders own of the company's businesses. */
const OTHERS = 'MinorityInterest'
/** Where others own more than this of the whole, its own shares do not say what the business is worth. */
const OTHERS_MOST = 1 / 3
/** Debt due within a year: all of it, or the part of the long-term debt and the short-term loans apart. */
const DUE = ['DebtCurrent', 'LongTermDebtCurrent', 'ShortTermBorrowings', 'CommercialPaper'] as const
/** Cash lines. A company files them for the year so far, and the SEC's files hold only quarters and years, so they are read
 *  for the last full year. */
const CASH = 'NetCashProvidedByUsedInOperatingActivities'
const CAPEX = ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'] as const
/** Software and rights that were built or bought, where the filing shows them apart from plant. */
const CAPEX_MORE = ['PaymentsToDevelopSoftware', 'PaymentsToAcquireIntangibleAssets'] as const
/** What common shares were paid. The plain name for all dividends counts preferred shares and other owners too, so where the
 *  first is not filed it is the dividend of one share, which stands against the price of one. */
const DIVIDENDS = 'PaymentsOfDividendsCommonStock'
const PER_SHARE = 'CommonStockDividendsPerShareDeclared'
const GROWTH_YEARS = 5

/** One company's accounts at its newest reported quarter. Money in dollars; sales and profits are the year to `end`. */
export interface FilingAccounts {
  end: string
  url: string
  /** `end` is the end of a quarter, not of a year that the company filed. */
  quarterly?: true
  quarter_sales?: { now: number; prior: number }
  sales?: number
  /** The sales, of the quarter or the year, are those under contracts with customers: the filing gives no wider line. */
  contracts_only?: true
  gross_profit?: number
  net_income?: number
  /** The yearly report that the twelve months of `net_income` start from, where no filing states them as one figure. */
  income_year?: { end: string; url: string }
  equity?: number
  long_term_debt?: number
  /** All of it, where the filing shows what is due within a year too. */
  debt?: number
  operating_income?: number
  /** Diluted, the average of the quarter, or the count on the report's first page where that is more. */
  shares?: number
  /** The quarter's average alone, for what is counted on the quarter's last day. */
  average?: number
  /** Many more or fewer than a quarter before, as after a split. */
  recount?: true
  /** The last full year: cash from operations less all that was paid for plant, equipment, software and rights, the dividends paid,
   *  or declared on one share where the first is not filed, and its sales with those of five years before. */
  year?: { end: string; free_cash?: number; dividends?: number; per_share?: number; sales?: number; sales_before?: number }
}
export type FilingCompany = Partial<Record<Line, ScreenFiling>> & { accounts?: FilingAccounts; exchange?: string }
/** Version 2 has no `debt`, `operating_income` and `year`. It stays in use while the new one is read. */
export type FilingFacts = { version: 2 | 3; retrieved_at: string; newest_end: string | null; companies: Record<string, FilingCompany> }

const DAY_MS = 86_400_000
const RETRY_MS = 60 * 60_000
/** Most filers have reported a quarter within 45 days of its end. */
const FILED_AFTER_MS = 45 * DAY_MS
const QUARTERS_BACK = 4
/** The two years behind a year-on-year comparison, and one quarter that only the first companies have filed. */
const FLOW_QUARTERS = 9
const FLOW_YEARS = 3
/** Two dates that mean the same period end: companies close on a weekday near it, and a year can have 53 weeks. */
const SAME_END = 12 * DAY_MS

type Quarter = { year: number; quarter: number }
const before = (q: Quarter, n: number): Quarter => {
  const index = q.year * 4 + (q.quarter - 1) - n
  return { year: Math.floor(index / 4), quarter: (index % 4) + 1 }
}
export function latestFiledQuarter(now: number): Quarter {
  const at = new Date(now - FILED_AFTER_MS)
  return before({ year: at.getUTCFullYear(), quarter: Math.floor(at.getUTCMonth() / 3) + 1 }, 1)
}
/** The SEC's names for a period: a balance on a day (I), a quarter, a year. */
const onDay = (q: Quarter) => `CY${q.year}Q${q.quarter}I`
const inQuarter = (q: Quarter) => `CY${q.year}Q${q.quarter}`
type Taxonomy = 'us-gaap' | 'ifrs-full' | 'dei'
export const frameUrl = (tag: string, period: string, unit = 'USD', taxonomy: Taxonomy = 'us-gaap') => `https://data.sec.gov/api/xbrl/frames/${taxonomy}/${tag}/${unit}/${period}.json`
/** Which company files under which number, its tickers, and the exchange each one trades on. */
/** Where the SEC explains these files, for a reader who wants to look. */
const SEC_FRAMES_PAGE = 'https://www.sec.gov/search-filings/edgar-application-programming-interfaces'
export const SEC_TICKERS_URL = 'https://www.sec.gov/files/company_tickers_exchange.json'

export type Fact = { val: number; start: string | null; end: string; accn: string
  /** The name on the report. */
  by?: string }
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v))
/** One frame, keyed by the filer's number. */
export function parseFrame(raw: unknown, tag: string, period: string, unit = 'USD'): Map<number, Fact> {
  const f = raw as any
  if (!f || f.tag !== tag || String(f.uom).replace('/', '-per-') !== unit || f.ccp !== period || !Array.isArray(f.data)) throw new Error(`The SEC file for ${tag} ${period} has an unexpected form.`)
  const facts = new Map<number, Fact>()
  for (const d of f.data) {
    if (!d || !Number.isInteger(d.cik) || typeof d.val !== 'number' || !Number.isFinite(d.val)) continue
    if (!isDay(d.end) || !/^\d{10}-\d{2}-\d{6}$/.test(d.accn) || !period.endsWith('I') && !isDay(d.start)) continue
    facts.set(d.cik, { val: d.val, start: d.start ?? null, end: d.end, accn: d.accn, ...(typeof d.entityName === 'string' && d.entityName ? { by: d.entityName } : {}) })
  }
  return facts
}
export function parseTickers(raw: unknown): Map<number, { ticker: string; exchange: string | null; name: string }[]> {
  const f = raw as any
  if (!f || !Array.isArray(f.fields) || !Array.isArray(f.data)) throw new Error('The SEC ticker list has an unexpected form.')
  const [cik, ticker, exchange, name] = ['cik', 'ticker', 'exchange', 'name'].map((field) => f.fields.indexOf(field))
  if (cik < 0 || ticker < 0 || exchange < 0 || name < 0) throw new Error('The SEC ticker list has an unexpected form.')
  const tickers: ReturnType<typeof parseTickers> = new Map()
  for (const row of f.data) {
    if (!Array.isArray(row) || !Number.isInteger(row[cik]) || typeof row[ticker] !== 'string' || !/^[A-Z0-9.-]{1,12}$/.test(row[ticker])) continue
    tickers.set(row[cik], [...(tickers.get(row[cik]) ?? []), { ticker: row[ticker], exchange: typeof row[exchange] === 'string' && row[exchange] ? row[exchange] : null, name: typeof row[name] === 'string' ? row[name] : '' }])
  }
  if (!tickers.size) throw new Error('The SEC ticker list is empty.')
  return tickers
}
const LEGAL = /\b(the|inc|incorporated|corp|corporation|co|company|ltd|limited|plc|llc|lp|group|holdings?|trust)\b/g
/** A filer's name without its legal form and the state behind it ("ENTERGY CORP /DE/"). */
const nameOf = (name: string) => name.toLowerCase().replace(/\/[a-z]{2,3}\/?\s*$/, '').replace(/[.'’]/g, '').replace(LEGAL, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
/** Whose a figure is. Two companies can hand in one report: a parent and its power company, a property trust and the
 *  partnership that holds its buildings. Since the middle of 2026 the SEC's files have most of those under the number of the
 *  second, with the name of the first on them, and the figures are the first one's (held against seven such reports on
 *  2 January 2027: NextEra, Duke, Entergy, PSEG, Prologis, BXP and OneMain). So a figure goes to the listed filer that is
 *  known under exactly that name from other files. Where two are, it is the one that the SEC's list of tickers calls so, or
 *  else it stays where it is. */
function filers(tickers: Tickers) {
  const under = new Map<string, Set<number>>()
  const owner = (name: string): number | undefined => {
    const known = [...under.get(name) ?? []]
    const own = known.length > 1 ? known.filter((cik) => nameOf(tickers.get(cik)![0].name) === nameOf(name)) : known
    return own.length === 1 ? own[0] : undefined
  }
  return {
    /** Takes down the names that listed filers go by. */
    meet(frame: Map<number, Fact>) { for (const [cik, { by }] of frame) if (by && tickers.has(cik)) under.set(by, (under.get(by) ?? new Set()).add(cik)) },
    /** Gives each figure to its owner. One that the owner has under its own number stays, and of two others that differ none is
     *  taken. Where each goes is settled before any is moved, so the order of the rows changes nothing. */
    settle(frame: Map<number, Fact>) {
      const moving = [...frame].flatMap(([cik, fact]) => { const to = fact.by === undefined ? undefined : owner(fact.by); return to === undefined || to === cik ? [] : [{ cik, to, fact }] })
      for (const { cik } of moving) frame.delete(cik)
      for (const { to, fact } of moving.filter((m) => !frame.has(m.to) && !moving.some((o) => o.to === m.to && o.fact.val !== m.fact.val))) frame.set(to, fact)
      return frame
    },
  }
}

/** The filing's own index page. The files this reads do not name the report itself; `reportPage` (company-filings.ts) finds it. */
const filingUrl = (cik: number, accn: string) => `https://www.sec.gov/Archives/edgar/data/${cik}/${accn.replace(/-/g, '')}/${accn}-index.htm`

const near = (a: string, b: number) => Math.abs(Date.parse(a) - b) <= SAME_END
/** One line of one company: every quarter and every year of it that was filed on its own. */
export type Flow = { quarters: Fact[]; years: Fact[] }
/** The quarter that ends on a day. Where the company filed only the year that ends there, it is that year less its
 *  other three quarters, and only when exactly those three were filed. */
export function quarterTo(flow: Flow, end: number): number | null {
  const filed = flow.quarters.find((f) => near(f.end, end))
  if (filed) return filed.val
  const year = flow.years.find((f) => near(f.end, end))
  if (!year) return null
  const others = flow.quarters.filter((f) => Date.parse(f.start!) >= Date.parse(year.start!) - SAME_END && Date.parse(f.end) <= end - 60 * DAY_MS)
  return others.length === 3 ? year.val - others.reduce((sum, f) => sum + f.val, 0) : null
}
const lastYear = (flow: Flow, end: number): Fact | undefined => flow.years.filter((f) => Date.parse(f.end) < end).sort((a, b) => b.end.localeCompare(a.end))[0]
/** The year that ends on a day: a filed year, or the last filed year with its newer quarters put in and the same
 *  quarters of the year before taken out. */
export function yearTo(flow: Flow, end: number): number | null {
  const filed = flow.years.find((f) => near(f.end, end))
  if (filed) return filed.val
  const base = lastYear(flow, end)
  if (!base) return null
  const since = Date.parse(base.end)
  const newer = flow.quarters.filter((f) => Date.parse(f.start!) >= since - SAME_END && Date.parse(f.end) <= end + SAME_END)
  const days = newer.reduce((sum, f) => sum + Date.parse(f.end) - Date.parse(f.start!) + DAY_MS, 0)
  if (!newer.length || newer.length > 3 || Math.abs(days - (end - since)) > SAME_END) return null
  let sum = base.val
  for (const f of newer) {
    const old = flow.quarters.find((o) => near(o.end, Date.parse(f.end) - 364 * DAY_MS))
    if (!old) return null
    sum += f.val - old.val
  }
  return sum
}
const newestFact = (flow: Flow) => [...flow.quarters, ...flow.years].reduce<Fact | null>((best, f) => (!best || f.end > best.end ? f : best), null)

/** The accounts of one company, all at one period end. `sales` holds one flow for each name the line goes by. */
export function accountsOf(cik: number, lines: { sales: Flow[]; gross_profit: Flow; net_income: Flow; shares: Flow; equity: Fact[]; debt: Fact[][]
  operating_income?: Flow; due?: Fact[][]; cash?: Fact[]; capex?: Fact[][]; capex_more?: Fact[][]; dividends?: Fact[]; per_share?: Fact[]; sales_before?: Fact[][]; cover?: Fact[]; others?: Fact[] }): FilingAccounts | null {
  const last = [...lines.sales, lines.net_income].flatMap((flow) => newestFact(flow) ?? []).reduce<Fact | null>((best, f) => (!best || f.end > best.end ? f : best), null)
  if (!last) return null
  const end = Date.parse(last.end)
  const at = (facts: Fact[]) => facts.find((f) => near(f.end, end))?.val
  // Of the names a company uses for its sales, the widest one is the total: the others leave a part of it out.
  // No sales at all is a figure too, after a quarter that had some.
  const widest = (value: (flow: Flow) => number | null) => lines.sales.reduce<{ flow: Flow; v: number } | null>((best, flow) => { const v = value(flow); return v !== null && v >= 0 && (!best || v > best.v) ? { flow, v } : best }, null)
  const quarter = widest((flow) => (quarterTo(flow, end - 364 * DAY_MS) ?? 0) > 0 ? quarterTo(flow, end) : null)
  const year = widest((flow) => yearTo(flow, end))
  // The SEC names the filing that gave a figure last, and for a year's income that can be the paper on what the directors are
  // paid. Only full accounts hold the cash flow, so a year is linked by the filing that gave that.
  const reportOf = (day: string) => lines.cash?.find((f) => near(f.end, Date.parse(day)))?.accn
  const accounts: FilingAccounts = { end: last.end, url: filingUrl(cik, reportOf(last.end) ?? last.accn) }
  const put = (key: 'gross_profit' | 'net_income' | 'equity' | 'long_term_debt' | 'debt' | 'operating_income' | 'shares', v: number | null | undefined) => { if (v !== null && v !== undefined) accounts[key] = v }
  if (quarter) accounts.quarter_sales = { now: quarter.v, prior: quarterTo(quarter.flow, end - 364 * DAY_MS)! }
  if (year && year.v > 0) accounts.sales = year.v
  if ([quarter, year].some((found) => found && CONTRACTS.test(SALES[lines.sales.indexOf(found.flow)] ?? ''))) accounts.contracts_only = true
  put('gross_profit', yearTo(lines.gross_profit, end))
  put('net_income', yearTo(lines.net_income, end))
  const base = accounts.net_income === undefined || lines.net_income.years.some((f) => near(f.end, end)) ? undefined : lastYear(lines.net_income, end)
  const report = base && reportOf(base.end)
  if (report) accounts.income_year = { end: base.end, url: filingUrl(cik, report) }
  put('equity', at(lines.equity))
  put('long_term_debt', lines.debt.map(at).find((v) => v !== undefined))
  // The average misses shares issued late in the quarter, and those a loss leaves out. Two counts far apart are not in the
  // same unit, or a split lies between them, and then there is none.
  const average = at(lines.shares.quarters) ?? at(lines.shares.years)
  const cover = (lines.cover ?? []).filter((f) => f.val > 0 && Date.parse(f.end) >= end - SAME_END && Date.parse(f.end) <= end + 130 * DAY_MS).sort((a, b) => b.end.localeCompare(a.end))[0]?.val
  const others = at(lines.others ?? []); const held = at(lines.equity)
  const most = Math.max(average ?? 0, cover ?? 0)
  if (most > 0 && most <= 1.5 * Math.min(average ?? most, cover ?? most) && !(others !== undefined && held !== undefined && others > OTHERS_MOST * (held + others))) {
    put('shares', most)
    if (average) accounts.average = average
    const earlier = lines.shares.quarters.find((f) => near(f.end, end - 91 * DAY_MS))?.val
    if (earlier && earlier > 0 && splitIn(earlier, most) !== 1) accounts.recount = true
  }
  if (lines.operating_income) put('operating_income', yearTo(lines.operating_income, end))
  // `LongTermDebt` has the part due within a year in it, `LongTermDebtNoncurrent` has not. The third name counts leases too,
  // so it is no part of a sum. What the filing does not show is never taken for nothing: without a line for the short-term
  // loans, only the long-term part is known.
  const [far, whole] = lines.debt.map(at); const [due, part, loans, paper] = (lines.due ?? []).map(at)
  const long = whole ?? (far !== undefined && part !== undefined ? far + part : undefined); const short = loans ?? paper
  put('debt', far !== undefined && due !== undefined ? far + due : long !== undefined && short !== undefined ? long + short : undefined)
  // The last full year, by whichever yearly line is newest, and not more than a year behind the rest.
  const yearly = [lines.cash ?? [], ...lines.sales.map((f) => f.years)].flat().map((f) => f.end).filter((d) => Date.parse(d) >= end - 366 * DAY_MS && Date.parse(d) <= end + SAME_END).sort().pop()
  if (yearly) {
    const on = (facts: Fact[] | undefined, day = Date.parse(yearly)) => facts?.find((f) => near(f.end, day))?.val
    const cash = on(lines.cash)
    const dividends = on(lines.dividends); const per_share = on(lines.per_share)
    // The second name can hold the software already, so it is not added to: the larger of the two is all of it.
    const [plant, wide] = (lines.capex ?? []).map((s) => on(s)); const apart = (lines.capex_more ?? []).reduce((sum, s) => sum + Math.abs(on(s) ?? 0), 0)
    const paid = plant === undefined && wide === undefined ? undefined : Math.max(plant === undefined ? 0 : Math.abs(plant) + apart, Math.abs(wide ?? 0))
    // Both years under one name: a wider one can have come in since.
    const pairs = lines.sales.flatMap((f, i) => { const sales = on(f.years); const sales_before = on(lines.sales_before?.[i], Date.parse(yearly) - GROWTH_YEARS * 365.25 * DAY_MS); return sales && sales_before && sales > 0 && sales_before > 0 ? [{ sales, sales_before }] : [] })
    const full = { ...(cash !== undefined && paid !== undefined ? { free_cash: cash - paid } : {}), ...(dividends !== undefined ? { dividends: Math.abs(dividends) } : per_share !== undefined && per_share >= 0 ? { per_share } : {}), ...pairs.sort((a, b) => b.sales - a.sales)[0] }
    if (Object.keys(full).length) accounts.year = { end: yearly, ...full }
  }
  if (Object.keys(accounts).length <= 2) return null
  if (![...lines.sales, lines.net_income].some((flow) => flow.years.some((f) => near(f.end, end)))) accounts.quarterly = true
  return accounts
}

export function isFilingFacts(value: unknown): value is FilingFacts {
  const f = value as FilingFacts | null
  const number = (v: unknown) => v === undefined || typeof v === 'number' && Number.isFinite(v)
  const link = (v: unknown) => typeof v === 'string' && v.startsWith('https://www.sec.gov/')
  const ok = (x: unknown) => { const v = x as ScreenFiling; return !!v && Number.isFinite(v.now) && Number.isFinite(v.prior) && v.prior > 0 && typeof v.end === 'string' && link(v.url) && (v.currency === undefined || typeof v.currency === 'string') }
  const accounts = (x: unknown) => { const v = x as FilingAccounts; return !!v && isDay(v.end) && link(v.url) && [v.sales, v.gross_profit, v.net_income, v.equity, v.long_term_debt, v.debt, v.operating_income, v.shares, v.average].every(number)
    && (v.year === undefined || !!v.year && isDay(v.year.end) && [v.year.free_cash, v.year.dividends, v.year.per_share, v.year.sales, v.year.sales_before].every(number))
    && (v.income_year === undefined || isDay(v.income_year?.end) && link(v.income_year.url)) && (v.quarter_sales === undefined || Number.isFinite(v.quarter_sales?.now) && v.quarter_sales.prior > 0) }
  return !!f && (f.version === 2 || f.version === 3) && typeof f.retrieved_at === 'string' && Number.isFinite(Date.parse(f.retrieved_at)) && (f.newest_end === null || typeof f.newest_end === 'string')
    && !!f.companies && typeof f.companies === 'object' && !Array.isArray(f.companies)
    && Object.values(f.companies).every((c) => c && (c.order_book === undefined || ok(c.order_book)) && (c.plant === undefined || ok(c.plant))
      && (c.accounts === undefined || accounts(c.accounts)) && (c.exchange === undefined || typeof c.exchange === 'string'))
}

/** One line of one kind of accounts, in one currency. */
type Named = { tag: string; unit?: string; taxonomy?: Taxonomy }
async function readFrame(sec: Source, { tag, unit, taxonomy }: Named, period: string): Promise<Map<number, Fact>> {
  const raw = await sec.json(frameUrl(tag, period, unit, taxonomy))
  return raw === null ? new Map() : parseFrame(raw, tag, period, unit)
}
type Tickers = ReturnType<typeof parseTickers>
type Put = (cik: number, end: string, write: (company: FilingCompany) => void) => void
/** One balance now and a year before, for every listed company that reports it. Newest quarter first, and only where the
 *  same company also reported the line a year before. Some give it once a year, so older quarters fill in the ones
 *  still missing. */
async function yearOnYear(read: (named: Named, period: string) => Promise<Map<number, Fact>>, line: Line, named: Named, latest: Quarter, quarters: number, tickers: Tickers, put: Put): Promise<void> {
  const frames = new Map<string, Map<number, Fact>>()
  const balance = async (q: Quarter) => {
    const period = onDay(q)
    if (!frames.has(period)) frames.set(period, await read(named, period))
    return frames.get(period)!
  }
  for (let back = 0; back < quarters; back++) {
    const current = await balance(before(latest, back))
    if (![...current.keys()].some((cik) => tickers.has(cik))) continue
    const prior = await balance(before(latest, back + 4))
    for (const [cik, fact] of current) {
      const old = prior.get(cik)
      // A reported zero is a figure (the order book is gone); a negative one is not a plain balance. Growth from
      // nothing has no percentage.
      if (fact.val < 0 || !old || old.val <= 0) continue
      put(cik, fact.end, (company) => { if (!company[line] || company[line].end < fact.end) company[line] = { now: fact.val, prior: old.val, end: fact.end, url: filingUrl(cik, fact.accn), ...(named.unit && named.unit !== 'USD' ? { currency: named.unit } : {}) } })
    }
  }
}
/** The companies found so far, by ticker, and the newest day any of them reports on. */
function gather(tickers: Tickers) {
  const found = { companies: {} as FilingFacts['companies'], newest_end: null as string | null }
  const put: Put = (cik, end, write) => {
    const listed = tickers.get(cik)
    if (!listed) return
    for (const { ticker, exchange } of listed) write(found.companies[ticker] ??= exchange ? { exchange } : {})
    if (!found.newest_end || end > found.newest_end) found.newest_end = end
  }
  return { found, put }
}

async function collect(sec: Source, now: number): Promise<FilingFacts> {
  const tickers = parseTickers(await sec.json(SEC_TICKERS_URL))
  const latest = latestFiledQuarter(now)
  const { found, put } = gather(tickers)
  const names = filers(tickers); const frames: Map<number, Fact>[] = []
  const read = async (named: Named, period: string) => { const frame = await readFrame(sec, named, period); names.meet(frame); frames.push(frame); return frame }
  const next = before(latest, -1)
  const flow = async (tag: string, unit = 'USD', quarters = FLOW_QUARTERS, years = FLOW_YEARS, ago = 0): Promise<(cik: number) => Flow> => {
    const q: Map<number, Fact>[] = []; const y: Map<number, Fact>[] = []
    for (let back = 0; back < quarters; back++) q.push(await read({ tag, unit }, inQuarter(before(next, back))))
    for (let back = 0; back < years; back++) y.push(await read({ tag, unit }, `CY${next.year - ago - back}`))
    const of = (periods: Map<number, Fact>[], cik: number) => periods.flatMap((m) => m.get(cik) ?? [])
    return (cik) => ({ quarters: of(q, cik), years: of(y, cik) })
  }
  const balances = async (tag: string, named: Omit<Named, 'tag'> = {}): Promise<(cik: number) => Fact[]> => {
    const days: Map<number, Fact>[] = []
    for (let back = 0; back < 3; back++) days.push(await read({ tag, ...named }, onDay(before(next, back))))
    return (cik) => days.flatMap((m) => m.get(cik) ?? [])
  }
  const sales = []; for (const tag of SALES) sales.push(await flow(tag))
  const gross = await flow('GrossProfit'); const income = await flow('NetIncomeLoss'); const shares = await flow(SHARES, 'shares', 3, 2)
  const cover = await balances(COVER, { unit: 'shares', taxonomy: 'dei' }); const others = await balances(OTHERS)
  const equity = await balances(EQUITY)
  const debt = []; for (const tag of DEBT) debt.push(await balances(tag))
  const due = []; for (const tag of DUE) due.push(await balances(tag))
  const operating = await flow('OperatingIncomeLoss')
  const years = async (tag: string, ago = 0, unit = 'USD'): Promise<(cik: number) => Fact[]> => { const read = await flow(tag, unit, 0, FLOW_YEARS, ago); return (cik) => read(cik).years }
  const cash = await years(CASH)
  const capex = []; for (const tag of CAPEX) capex.push(await years(tag))
  const software = []; for (const tag of CAPEX_MORE) software.push(await years(tag))
  const dividends = await years(DIVIDENDS); const per_share = await years(PER_SHARE, 0, 'USD-per-shares')
  const before5 = []; for (const tag of SALES) before5.push(await years(tag, GROWTH_YEARS))
  const each = <T,>(reads: ((cik: number) => T)[], cik: number) => reads.map((read) => read(cik))
  // Every name has been met by now, so each figure finds its owner, in the files above and in the two lines still to come.
  for (const frame of frames) names.settle(frame)
  for (const line of Object.keys(TAGS) as Line[]) await yearOnYear(async (named, period) => names.settle(await readFrame(sec, named, period)), line, { tag: TAGS[line] }, latest, QUARTERS_BACK, tickers, put)
  for (const cik of tickers.keys()) {
    const accounts = accountsOf(cik, { sales: each(sales, cik), gross_profit: gross(cik), net_income: income(cik), shares: shares(cik), equity: equity(cik), debt: each(debt, cik),
      operating_income: operating(cik), due: each(due, cik), cash: cash(cik), capex: each(capex, cik), capex_more: each(software, cik), dividends: dividends(cik), per_share: per_share(cik), sales_before: each(before5, cik), cover: cover(cik), others: others(cik) })
    if (accounts) put(cik, accounts.end, (company) => { company.accounts = accounts })
  }
  return { version: 3, retrieved_at: new Date(now).toISOString(), ...found }
}
export const createFilingFacts = (file: string, deps: SourceDeps = {}) => createSourceStore<FilingFacts>(file, {
  every: DAY_MS, retry: RETRY_MS, valid: isFilingFacts, outdated: (f) => f.version < 3, size: (f) => Object.values(f.companies).filter((c) => c.accounts).length, collect,
  parts: { accounts: { name: 'US quarterly and yearly reports (SEC)', url: SEC_FRAMES_PAGE, screened: 'all', days: (f) => Object.entries(f.companies).map(([ticker, c]) => [ticker, c.accounts?.end]) } },
}, deps)

// A foreign company listed in the US files once a year, under the international rules or the American ones, and in its own
// currency. Its order book and its plant are read from that report: growth is the same in any currency. Its sales and
// profits are not, because a year that ended months ago says something else than the last four quarters do.
const FOREIGN: Omit<Named, 'tag'>[] = [
  ...['USD', 'EUR', 'GBP', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'TRY', 'ILS', 'ZAR', 'CAD', 'MXN', 'BRL', 'ARS', 'CLP', 'COP', 'PEN', 'CNY', 'HKD', 'TWD', 'JPY', 'KRW', 'INR', 'IDR', 'PHP', 'SGD', 'AUD'].map((unit) => ({ unit, taxonomy: 'ifrs-full' as const })),
  ...['CAD', 'EUR', 'GBP', 'CNY', 'JPY'].map((unit) => ({ unit, taxonomy: 'us-gaap' as const })),
]
const IFRS_TAGS = { order_book: 'TransactionPriceAllocatedToRemainingPerformanceObligations', plant: 'PropertyPlantAndEquipment' } as const
/** A year's report is out four months after the year. Until then the one before it stands. */
const YEARLY_QUARTERS = 5
async function collectForeign(sec: Source, now: number): Promise<FilingFacts> {
  const tickers = parseTickers(await sec.json(SEC_TICKERS_URL))
  const { found, put } = gather(tickers)
  for (const named of FOREIGN) for (const line of Object.keys(TAGS) as Line[]) {
    await yearOnYear((named, period) => readFrame(sec, named, period), line, { ...named, tag: (named.taxonomy === 'ifrs-full' ? IFRS_TAGS : TAGS)[line] }, latestFiledQuarter(now), YEARLY_QUARTERS, tickers, put)
  }
  return { version: 2, retrieved_at: new Date(now).toISOString(), ...found }
}
export const createForeignFilings = (file: string, deps: SourceDeps = {}) => createSourceStore<FilingFacts>(file, {
  every: 7 * DAY_MS, retry: 6 * RETRY_MS, valid: isFilingFacts, size: (f) => Object.keys(f.companies).length, collect: collectForeign,
  parts: { reports: { name: 'Yearly reports of foreign companies listed in the US (SEC)', url: SEC_FRAMES_PAGE, screened: 'some', days: (f) => Object.entries(f.companies).map(([ticker, c]) => [ticker, c.order_book?.end ?? c.plant?.end]) } },
}, deps)
/** One set of facts from both. What a company files in dollars every quarter goes before what it files once a year. */
export function withForeign(home: FilingFacts | null, foreign: FilingFacts | null): FilingFacts | null {
  if (!home || !foreign) return home ?? foreign
  const companies = { ...home.companies }
  for (const [ticker, facts] of Object.entries(foreign.companies)) companies[ticker] = { ...facts, ...companies[ticker] }
  return { ...home, companies }
}
