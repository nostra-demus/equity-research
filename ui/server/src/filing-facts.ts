import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type { ScreenFiling } from '../../shared/theme-screen'
import { providerDeployPending } from './deploy-barrier'

// What US companies report about themselves, read from the SEC for the whole market at once. The SEC publishes one
// free file per line of the accounts and per period ("frames"), so a day costs about a hundred requests and never one
// per company. Every figure is the company's own filing, in dollars, with the day its period ended and a link.
//
// Three rules hold for every figure here:
//   - a year is the twelve months to a quarter's end, a quarter is compared with the same quarter a year before, and all of
//     a company's figures end on the same day. Where the filings do not add up to that, there is no figure;
//   - most companies never file their last quarter on its own. It is the year less the other three;
//   - one line can carry several names in the filings. They are tried in order and never mixed within one figure.

/** Balances: what stood on the books on one day. */
const TAGS = { order_book: 'RevenueRemainingPerformanceObligation', plant: 'PropertyPlantAndEquipmentNet' } as const
type Line = keyof typeof TAGS
const SALES = ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense'] as const
const EQUITY = 'StockholdersEquity'
const DEBT = ['LongTermDebtNoncurrent', 'LongTermDebt', 'LongTermDebtAndCapitalLeaseObligations'] as const
const SHARES = 'WeightedAverageNumberOfDilutedSharesOutstanding'

/** One company's accounts at its newest reported quarter. Money in dollars; sales and profits are the year to `end`. */
export interface FilingAccounts {
  end: string
  url: string
  quarter_sales?: { now: number; prior: number }
  sales?: number
  gross_profit?: number
  net_income?: number
  equity?: number
  long_term_debt?: number
  /** Diluted, the average of the quarter. */
  shares?: number
}
export type FilingCompany = Partial<Record<Line, ScreenFiling>> & { accounts?: FilingAccounts; exchange?: string }
export type FilingFacts = { version: 2; retrieved_at: string; newest_end: string | null; companies: Record<string, FilingCompany> }

const DAY_MS = 86_400_000
const REFRESH_MS = DAY_MS
const RETRY_MS = 60 * 60_000
const GAP_MS = 500 // The SEC allows ten requests a second. Two is plenty for a daily job.
const MAX_BYTES = 40_000_000
/** Most filers have reported a quarter within 45 days of its end. */
const FILED_AFTER_MS = 45 * DAY_MS
const QUARTERS_BACK = 4
/** The two years behind a year-on-year comparison, and one quarter that only the first companies have filed. */
const FLOW_QUARTERS = 9
const FLOW_YEARS = 3
/** Two dates that mean the same period end: companies close on a weekday near it, and a year can have 53 weeks. */
const SAME_END = 12 * DAY_MS
/** A read with far fewer companies than the last one is a fault at the source, not news about the companies. */
const THIN = 0.7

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
export const frameUrl = (tag: string, period: string, unit = 'USD') => `https://data.sec.gov/api/xbrl/frames/us-gaap/${tag}/${unit}/${period}.json`
/** Which company files under which number, its tickers, and the exchange each one trades on. */
export const SEC_TICKERS_URL = 'https://www.sec.gov/files/company_tickers_exchange.json'

export type Fact = { val: number; start: string | null; end: string; accn: string }
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v))
/** One frame, keyed by the filer's number. */
export function parseFrame(raw: unknown, tag: string, period: string, unit = 'USD'): Map<number, Fact> {
  const f = raw as any
  if (!f || f.tag !== tag || f.uom !== unit || f.ccp !== period || !Array.isArray(f.data)) throw new Error(`The SEC file for ${tag} ${period} has an unexpected form.`)
  const facts = new Map<number, Fact>()
  for (const d of f.data) {
    if (!d || !Number.isInteger(d.cik) || typeof d.val !== 'number' || !Number.isFinite(d.val)) continue
    if (!isDay(d.end) || !/^\d{10}-\d{2}-\d{6}$/.test(d.accn) || !period.endsWith('I') && !isDay(d.start)) continue
    facts.set(d.cik, { val: d.val, start: d.start ?? null, end: d.end, accn: d.accn })
  }
  return facts
}
export function parseTickers(raw: unknown): Map<number, { ticker: string; exchange: string | null }[]> {
  const f = raw as any
  if (!f || !Array.isArray(f.fields) || !Array.isArray(f.data)) throw new Error('The SEC ticker list has an unexpected form.')
  const [cik, ticker, exchange] = ['cik', 'ticker', 'exchange'].map((name) => f.fields.indexOf(name))
  if (cik < 0 || ticker < 0 || exchange < 0) throw new Error('The SEC ticker list has an unexpected form.')
  const tickers = new Map<number, { ticker: string; exchange: string | null }[]>()
  for (const row of f.data) {
    if (!Array.isArray(row) || !Number.isInteger(row[cik]) || typeof row[ticker] !== 'string' || !/^[A-Z0-9.-]{1,12}$/.test(row[ticker])) continue
    tickers.set(row[cik], [...(tickers.get(row[cik]) ?? []), { ticker: row[ticker], exchange: typeof row[exchange] === 'string' && row[exchange] ? row[exchange] : null }])
  }
  if (!tickers.size) throw new Error('The SEC ticker list is empty.')
  return tickers
}
const filingUrl = (cik: number, accn: string) => `https://www.sec.gov/Archives/edgar/data/${cik}/${accn.replace(/-/g, '')}/`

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
/** The year that ends on a day: a filed year, or the last filed year with its newer quarters put in and the same
 *  quarters of the year before taken out. */
export function yearTo(flow: Flow, end: number): number | null {
  const filed = flow.years.find((f) => near(f.end, end))
  if (filed) return filed.val
  const base = flow.years.filter((f) => Date.parse(f.end) < end).sort((a, b) => b.end.localeCompare(a.end))[0]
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
export function accountsOf(cik: number, lines: { sales: Flow[]; gross_profit: Flow; net_income: Flow; shares: Flow; equity: Fact[]; debt: Fact[][] }): FilingAccounts | null {
  const last = [...lines.sales, lines.net_income].flatMap((flow) => newestFact(flow) ?? []).reduce<Fact | null>((best, f) => (!best || f.end > best.end ? f : best), null)
  if (!last) return null
  const end = Date.parse(last.end)
  const at = (facts: Fact[]) => facts.find((f) => near(f.end, end))?.val
  // Of the names a company uses for its sales, the widest one is the total: the others leave a part of it out.
  // No sales at all is a figure too, after a quarter that had some.
  const widest = (value: (flow: Flow) => number | null) => lines.sales.reduce<{ flow: Flow; v: number } | null>((best, flow) => { const v = value(flow); return v !== null && v >= 0 && (!best || v > best.v) ? { flow, v } : best }, null)
  const quarter = widest((flow) => (quarterTo(flow, end - 364 * DAY_MS) ?? 0) > 0 ? quarterTo(flow, end) : null)
  const year = widest((flow) => yearTo(flow, end))
  const accounts: FilingAccounts = { end: last.end, url: filingUrl(cik, last.accn) }
  const put = (key: 'gross_profit' | 'net_income' | 'equity' | 'long_term_debt' | 'shares', v: number | null | undefined) => { if (v !== null && v !== undefined) accounts[key] = v }
  if (quarter) accounts.quarter_sales = { now: quarter.v, prior: quarterTo(quarter.flow, end - 364 * DAY_MS)! }
  if (year && year.v > 0) accounts.sales = year.v
  put('gross_profit', yearTo(lines.gross_profit, end))
  put('net_income', yearTo(lines.net_income, end))
  put('equity', at(lines.equity))
  put('long_term_debt', lines.debt.map(at).find((v) => v !== undefined))
  put('shares', at(lines.shares.quarters) ?? at(lines.shares.years))
  return Object.keys(accounts).length > 2 ? accounts : null
}

/** null: the SEC has no such file, which is how it answers for a period nobody has filed yet. */
async function fetchSecJson(url: string, closing: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.any([closing, AbortSignal.timeout(60_000)]), headers: { 'User-Agent': 'Nostra-Research/1.0 (company filings reader)', Accept: 'application/json' } })
  if (response.status === 404) { await response.body?.cancel(); return null }
  if (!response.ok) { await response.body?.cancel(); throw new Error(`The SEC answered HTTP ${response.status}.`) }
  if (Number(response.headers.get('content-length')) > MAX_BYTES) { await response.body?.cancel(); throw new Error('The SEC file is larger than expected.') }
  const body = await response.text()
  if (body.length > MAX_BYTES) throw new Error('The SEC file is larger than expected.')
  return JSON.parse(body)
}

export function isFilingFacts(value: unknown): value is FilingFacts {
  const f = value as FilingFacts | null
  const number = (v: unknown) => v === undefined || typeof v === 'number' && Number.isFinite(v)
  const link = (v: unknown) => typeof v === 'string' && v.startsWith('https://www.sec.gov/')
  const ok = (x: unknown) => { const v = x as ScreenFiling; return !!v && Number.isFinite(v.now) && Number.isFinite(v.prior) && v.prior > 0 && typeof v.end === 'string' && link(v.url) }
  const accounts = (x: unknown) => { const v = x as FilingAccounts; return !!v && isDay(v.end) && link(v.url) && [v.sales, v.gross_profit, v.net_income, v.equity, v.long_term_debt, v.shares].every(number)
    && (v.quarter_sales === undefined || Number.isFinite(v.quarter_sales?.now) && v.quarter_sales.prior > 0) }
  return !!f && f.version === 2 && typeof f.retrieved_at === 'string' && Number.isFinite(Date.parse(f.retrieved_at)) && (f.newest_end === null || typeof f.newest_end === 'string')
    && !!f.companies && typeof f.companies === 'object' && !Array.isArray(f.companies)
    && Object.values(f.companies).every((c) => c && (c.order_book === undefined || ok(c.order_book)) && (c.plant === undefined || ok(c.plant))
      && (c.accounts === undefined || accounts(c.accounts)) && (c.exchange === undefined || typeof c.exchange === 'string'))
}

export function createFilingFacts(file: string, deps: {
  fetchJson?: (url: string, closing: AbortSignal) => Promise<unknown>
  wait?: (ms: number) => Promise<void>
  now?: () => number
} = {}) {
  const now = deps.now ?? Date.now
  const fetchJson = deps.fetchJson ?? fetchSecJson
  const wait = deps.wait ?? ((ms) => new Promise<void>((resolve) => { setTimeout(resolve, ms).unref() }))
  let saved: FilingFacts | null = null
  let loaded: Promise<void> | null = null
  let pending: Promise<void> | null = null
  let nextAt = 0
  // A restart must not wait for a download: closing cuts it off, and the next start asks again.
  const closing = new AbortController()
  let closed = false
  let timer: ReturnType<typeof setInterval> | null = null
  const load = () => loaded ??= (async () => {
    try {
      const value: unknown = JSON.parse(await fs.readFile(file, 'utf8'))
      if (isFilingFacts(value)) { saved = value; nextAt = Date.parse(value.retrieved_at) + REFRESH_MS }
    } catch { /* First use, or a damaged file: read the filings again. */ }
  })()
  const stopped = () => closed || providerDeployPending(path.dirname(file))
  /** One request, asked a second time after a short wait: a hundred in a row must not be lost to one bad moment. */
  const get = async (url: string): Promise<unknown> => {
    await wait(GAP_MS)
    if (stopped()) throw new Error('stopped')
    try { return await fetchJson(url, closing.signal) }
    catch (error) { await wait(10 * GAP_MS); if (stopped()) throw error; return fetchJson(url, closing.signal) }
  }
  const frame = async (tag: string, period: string, unit?: string): Promise<Map<number, Fact>> => {
    const raw = await get(frameUrl(tag, period, unit))
    return raw === null ? new Map() : parseFrame(raw, tag, period, unit)
  }
  const collect = async (): Promise<FilingFacts> => {
    const tickers = parseTickers(await get(SEC_TICKERS_URL))
    const latest = latestFiledQuarter(now())
    const companies: FilingFacts['companies'] = {}
    let newest: string | null = null
    const put = (cik: number, end: string, write: (company: FilingCompany) => void) => {
      const listed = tickers.get(cik)
      if (!listed) return
      for (const { ticker, exchange } of listed) write(companies[ticker] ??= exchange ? { exchange } : {})
      if (!newest || end > newest) newest = end
    }
    for (const line of Object.keys(TAGS) as Line[]) {
      // Newest quarter first, and only where the same company also reported the line a year before. Some
      // companies give their order book once a year, so older quarters fill in the ones still missing.
      const frames = new Map<string, Map<number, Fact>>()
      const balance = async (q: Quarter) => {
        const period = onDay(q)
        if (!frames.has(period)) frames.set(period, await frame(TAGS[line], period))
        return frames.get(period)!
      }
      for (let back = 0; back < QUARTERS_BACK; back++) {
        const current = await balance(before(latest, back))
        const prior = await balance(before(latest, back + 4))
        for (const [cik, fact] of current) {
          const old = prior.get(cik)
          // A reported zero is a figure (the order book is gone); a negative one is not a plain balance. Growth from
          // nothing has no percentage.
          if (fact.val < 0 || !old || old.val <= 0) continue
          put(cik, fact.end, (company) => { company[line] ??= { now: fact.val, prior: old.val, end: fact.end, url: filingUrl(cik, fact.accn) } })
        }
      }
    }
    const next = before(latest, -1)
    const flow = async (tag: string, unit = 'USD', quarters = FLOW_QUARTERS, years = FLOW_YEARS): Promise<(cik: number) => Flow> => {
      const q: Map<number, Fact>[] = []; const y: Map<number, Fact>[] = []
      for (let back = 0; back < quarters; back++) q.push(await frame(tag, inQuarter(before(next, back)), unit))
      for (let back = 0; back < years; back++) y.push(await frame(tag, `CY${next.year - back}`, unit))
      const of = (periods: Map<number, Fact>[], cik: number) => periods.flatMap((m) => m.get(cik) ?? [])
      return (cik) => ({ quarters: of(q, cik), years: of(y, cik) })
    }
    const balances = async (tag: string): Promise<(cik: number) => Fact[]> => {
      const days: Map<number, Fact>[] = []
      for (let back = 0; back < 3; back++) days.push(await frame(tag, onDay(before(next, back))))
      return (cik) => days.flatMap((m) => m.get(cik) ?? [])
    }
    const sales = []; for (const tag of SALES) sales.push(await flow(tag))
    const gross = await flow('GrossProfit'); const income = await flow('NetIncomeLoss'); const shares = await flow(SHARES, 'shares', 3, 2)
    const equity = await balances(EQUITY)
    const debt = []; for (const tag of DEBT) debt.push(await balances(tag))
    for (const cik of tickers.keys()) {
      const accounts = accountsOf(cik, { sales: sales.map((f) => f(cik)), gross_profit: gross(cik), net_income: income(cik), shares: shares(cik), equity: equity(cik), debt: debt.map((f) => f(cik)) })
      if (accounts) put(cik, accounts.end, (company) => { company.accounts = accounts })
    }
    return { version: 2, retrieved_at: new Date(now()).toISOString(), newest_end: newest, companies }
  }
  const refresh = async () => {
    try {
      const value = await collect()
      const count = (f: FilingFacts) => Object.values(f.companies).filter((c) => c.accounts).length
      if (saved && now() - Date.parse(saved.retrieved_at) < 7 * DAY_MS && count(value) < count(saved) * THIN) throw new Error('The SEC files hold far fewer companies than yesterday.')
      const tmp = `${file}.${randomUUID()}.tmp`
      try { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(tmp, JSON.stringify(value)); await fs.rename(tmp, file) }
      finally { await fs.rm(tmp, { force: true }).catch(() => {}) }
      saved = value
      nextAt = now() + REFRESH_MS
    } catch { nextAt = now() + RETRY_MS /* the last good file stays in use, with its own dates on every figure */ }
  }
  const read = async (): Promise<FilingFacts | null> => {
    await load()
    if (!stopped() && !pending && now() >= nextAt) pending = refresh().finally(() => { pending = null })
    return saved
  }
  return {
    read,
    /** Read once a minute whether the daily refresh is due, so the first person to open the screen has numbers. */
    start() { if (!timer && !closed) { void read(); timer = setInterval(() => void read(), 60_000); timer.unref() } },
    async settled() { await pending },
    async close() { closed = true; closing.abort(); if (timer) clearInterval(timer); timer = null; await pending },
  }
}
