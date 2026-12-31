import { createHash } from 'node:crypto'
import { EUROPE_COMPANIES } from './europe-companies'
import { DOLLAR, inDollars, type InDollars } from './fed-rates'
import { KOREA } from './korea-companies'
import { moduleWorker } from './module-worker'
import { CLOSES_PAGE, closeFiles, marketSymbol, readCloses, secDate, splitIn, zipLinks, type Close, type Share } from './sec-market'
import { createSourceStore, fetchSecText, type Source, type SourceDeps } from './source-store'
import { fetchText } from './taiwan-facts'
import type { HomeCompany } from './theme-screen'
import type { MoreId, ScreenMore, ScreenSource, SourceId } from '../../shared/theme-screen'
import { zipTable } from './zip-lines'

// The larger listed companies of the UK and thirteen countries of the EU and Norway. No European exchange lets a program
// read its prices for free, so the two halves come from different places, both free and without a key:
//   - the accounts from the company's own yearly report, which European law asks for in a form a program can read
//     (ESEF). filings.xbrl.org keeps an index of them and sets no limit on their use;
//   - the price from the SEC. Every US fund reports what it holds each quarter (form N-PORT), with the share's number,
//     how many it has and what they are worth in dollars. The middle one over all funds is the share's price that day.
//     From there the certificate that trades in the US for the same share says how far the price has moved since. A newer
//     price from the shared price reader goes first (share-prices.ts), where there is one.
// How many shares there are is the year's profit divided by the profit per share, both from the report.
//
// What cannot be read with certainty is left out: a company without a price or a report is not in the list, and one
// whose price jumped like a split since its report waits for the next one.

export const FUND_HOLDINGS_PAGE = 'https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets'
const FILINGS = 'https://filings.xbrl.org'
export const filingsIndex = (year: number) => `${FILINGS}/indexes/filings-${year}.json`
const RATES = 'https://www.federalreserve.gov/releases/h10/hist/dat00_'
export const RATE_PAGES = { EUR: `${RATES}eu.htm`, GBP: `${RATES}uk.htm`, SEK: `${RATES}sd.htm`, DKK: `${RATES}dn.htm`, NOK: `${RATES}no.htm`, CHF: `${RATES}sz.htm` } as const

const DAY_MS = 86_400_000
const RETRY_MS = 6 * 60 * 60_000
/** A yearly report comes with its notes and pictures, so one can be this large. The server that has them is not fast. */
const MAX_BYTES = 150_000_000
const SECONDS = 240
/** The same floor as the US list, in millions of dollars. */
const FLOOR_MUSD = 2000
/** So many funds must have the share on one day before their middle counts as its price. */
const MIN_FUNDS = 3
/** The sets of fund reports read the first time: far enough back to see a split since the last yearly report. */
const FIRST_SETS = 3
/** A yearly report is out four months after the year. One this old means the next is missing here, not late. */
const OLD_MS = 580 * DAY_MS
/** So many reports in a row that cannot be read: the server is away, not the reports. */
const AWAY = 5
const OUT_MS = 120 * DAY_MS

const MARKET: Record<string, [country: string, exchange: string, currency?: string]> = {
  L: ['United Kingdom', 'LSE', 'GBP'], PA: ['France', 'Euronext Paris'], MI: ['Italy', 'Borsa Italiana'], MC: ['Spain', 'BME'], AS: ['Netherlands', 'Euronext Amsterdam'], BR: ['Belgium', 'Euronext Brussels'], LS: ['Portugal', 'Euronext Lisbon'],
  IR: ['Ireland', 'Euronext Dublin'], ST: ['Sweden', 'Nasdaq Stockholm', 'SEK'], CO: ['Denmark', 'Nasdaq Copenhagen', 'DKK'], HE: ['Finland', 'Nasdaq Helsinki'], OL: ['Norway', 'Oslo Bors', 'NOK'], VI: ['Austria', 'Vienna'], AT: ['Greece', 'Athens'],
}
const marketOf = (ticker: string) => MARKET[ticker.slice(ticker.lastIndexOf('.') + 1)]
export interface EuropeCompany { ticker: string; isin: string; name: string; industry: string; us?: string }
export const EUROPE: EuropeCompany[] = EUROPE_COMPANIES.trim().split('\n').map((line) => { const [ticker, isin, name, industry, us] = line.split('|'); return { ticker, isin, name, industry, ...(us ? { us } : {}) } })

/** Where each of them trades, for the shared price reader (share-prices.ts). */
export const EUROPE_LISTINGS = EUROPE.map(({ ticker, name }) => { const [, exchange, currency = 'EUR'] = marketOf(ticker); return { ticker, exchange, currency, companyName: name } })

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const round = (v: number, places = 1) => { const f = 10 ** places; return Math.round(v * f) / f }
function middle(values: number[]): number { const s = [...values].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

// ---- The price ----------------------------------------------------------------------------------------------------

/** What the funds say about one share: who issued it, and its price in dollars on the days they report for. */
export interface HeldShare { lei: string; prices: Close[] }

/** A company's number in the world register ends in two digits that check the rest. */
export function isLei(text: string): boolean {
  if (!/^[0-9A-Z]{18}\d{2}$/.test(text)) return false
  let rest = 0
  for (const c of text) rest = Number(`${rest}${parseInt(c, 36)}`) % 97
  return rest === 1
}
/** The quarterly sets of fund reports, oldest first. */
export const holdingSets = (html: string): string[] => zipLinks(html, FUND_HOLDINGS_PAGE)
  .flatMap((url) => { const [, y, q] = /(\d{4})q([1-4])_nport\.zip$/i.exec(url) ?? []; return y ? [{ url, at: `${y}${q}` }] : [] }).sort((a, b) => a.at.localeCompare(b.at)).map((s) => s.url)

/** The price of each wanted share on every day at least three funds report for. */
export async function readHoldings(file: string, wanted: Set<string>, check: () => void = () => {}): Promise<Record<string, HeldShare>> {
  const days = new Map<string, string>()
  await zipTable(file, /^SUBMISSION\.(tsv|txt)$/i, '\t', ['ACCESSION_NUMBER', 'REPORT_DATE'], (id, date) => { const day = secDate(date); if (day) days.set(id, day) }, check)
  const isins = new Map<string, string>()
  await zipTable(file, /^IDENTIFIERS\.(tsv|txt)$/i, '\t', ['HOLDING_ID', 'IDENTIFIER_ISIN'], (id, number) => { const isin = number.trim().toUpperCase(); if (wanted.has(isin)) isins.set(id, isin) }, check)
  const found = new Map<string, { issuers: Map<string, number>; days: Map<string, number[]> }>()
  await zipTable(file, /^FUND_REPORTED_HOLDING\.(tsv|txt)$/i, '\t', ['ACCESSION_NUMBER', 'HOLDING_ID', 'ISSUER_LEI', 'BALANCE', 'UNIT', 'CURRENCY_VALUE'], (report, id, issuer, balance, unit, value) => {
    const isin = isins.get(id); const day = days.get(report)
    // A swap or an option on the share names it too, but counts contracts and not shares.
    if (!isin || !day || !/^(NS|number of shares)$/i.test(unit.trim())) return
    const price = Number(value) / Number(balance)
    if (!(price > 0) || !Number.isFinite(price)) return
    const share = found.get(isin) ?? { issuers: new Map(), days: new Map() }
    found.set(isin, share)
    const lei = issuer.trim().toUpperCase()
    if (isLei(lei)) share.issuers.set(lei, (share.issuers.get(lei) ?? 0) + 1)
    const prices = share.days.get(day)
    if (prices) prices.push(price); else share.days.set(day, [price])
  }, check)
  return Object.fromEntries([...found].flatMap(([isin, { issuers, days }]) => {
    const lei = [...issuers].sort((a, b) => b[1] - a[1])[0]?.[0]
    const prices = [...days].filter(([, all]) => all.length >= MIN_FUNDS).map(([day, all]): Close => [day, middle(all)]).sort((a, b) => a[0].localeCompare(b[0]))
    return lei && prices.length ? [[isin, { lei, prices }] as const] : []
  }))
}

const jumped = (closes: Close[], least = 1) => closes.some(([, p], i) => { const by = i ? splitIn(closes[i - 1][1], p) : 1; return Math.max(by, 1 / by) > least })
/** The newest price of a share: the funds' last one, moved by as much as its certificate has moved since. A jump in the
 *  certificate can be a split of either, so after one the funds' price stands as it is, with its own day. */
export function priceNow(held: HeldShare, certificate: Close[] | undefined): { day: string; usd: number; from: 'funds' | 'closes'; jumped?: true } {
  const [day, usd] = held.prices.at(-1)!
  const start = certificate?.findLastIndex(([d]) => d <= day) ?? -1
  const since = start < 0 ? [] : certificate!.slice(start)
  if (since.length < 2 || Date.parse(day) - Date.parse(since[0][0]) > 10 * DAY_MS) return { day, usd, from: 'funds' }
  if (jumped(since)) return { day, usd, from: 'funds', jumped: true }
  const [last, close] = since.at(-1)!
  return { day: last, usd: usd * close / since[0][1], from: 'closes' }
}

/** The newest price of a share on its home exchange, in the currency it trades in there. */
export interface HomePrice { day: string; price: number; currency: string; from: SourceId }
/** Every price that is known at home, by the ticker there. */
export type HomePrices = (ticker: string) => HomePrice | null
/** The price at home in dollars. Not where it lies so far from an earlier one that the share can have been split since: the
 *  earlier price and the earlier number of shares still belong together, and the new ones do not. */
export function priceAtHome(price: HomePrice | null, rates: Record<string, InDollars>, earlier?: number): { day: string; usd: number; from: SourceId } | null {
  const rate = price && rates[price.currency]
  if (!rate) return null
  const usd = price.price * rate.on(Date.parse(price.day))
  return earlier && (usd / earlier < 0.55 || usd / earlier > 4) ? null : { day: price.day, usd, from: price.from }
}

// ---- The accounts -------------------------------------------------------------------------------------------------

export interface Year { now: number; prior?: number }
/** One yearly report, in whole units of its own currency. What the report does not mark is not there. */
export interface Book {
  /** The first and the last day of the year. */
  start: string; end: string
  currency: string
  /** The middle number of shares over the year. */
  shares?: number
  /** Only for the past 12 months of a company that reports each quarter: its sales of the last three months and of the same
   *  ones a year before. null: not known. */
  months?: Year | null
  sales?: Year; gross?: Year; operating?: Year; profit?: Year; equity?: Year; later?: Year; debt?: Year; cash?: Year; capex?: Year; dividends?: Year
}
interface Fact { from: number | null; to: number; unit: string; value: number; places: number }
const PLAIN = new Set(['concept', 'entity', 'period', 'unit', 'language'])

/** The totals of a report in the standard form for reports as data (xBRL-JSON): numbers for the whole company, by the name
 *  the accounting standard gives them. A number split by segment or owner has a further dimension and is not one. */
function totals(report: unknown): Map<string, Fact[]> {
  const found = new Map<string, Fact[]>()
  for (const f of Object.values((report as { facts?: Record<string, any> } | null)?.facts ?? {})) {
    const d = f?.dimensions
    if (typeof d?.concept !== 'string' || typeof d.period !== 'string' || typeof d.unit !== 'string' || Object.keys(d).some((key) => !PLAIN.has(key))) continue
    const [, name] = /^ifrs[^:]*:(.+)$/.exec(d.concept) ?? []
    const value = typeof f.value === 'string' && f.value.trim() ? Number(f.value) : typeof f.value === 'number' ? f.value : NaN
    // The end of a day is written as the start of the next one.
    const dates = d.period.split('/').map((t: string) => Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(t) || !t.includes('T') ? t : `${t}Z`))
    if (!name || !Number.isFinite(value) || !dates.every(Number.isFinite)) continue
    const fact: Fact = { from: dates.length > 1 ? dates[0] : null, to: dates.at(-1)!, unit: d.unit.replace(/\/\(?(?:\w+:)?shares\)?$/, '/shares'), value, places: typeof f.decimals === 'number' ? f.decimals : Infinity }
    const same = found.get(name)
    if (same) same.push(fact); else found.set(name, [fact])
  }
  return found
}
const isYear = (f: Fact) => f.from !== null && Math.abs((f.to - f.from) / DAY_MS - 365) < 20
const PROFIT = ['ProfitLossAttributableToOwnersOfParent', 'ProfitLoss']

/** Beside the engine: the largest reports take seconds to parse, and nobody would get an answer meanwhile. */
const beside = moduleWorker(new URL(import.meta.url))
export const bookIn = (text: string): Book | null => readBook(JSON.parse(text))

export function readBook(report: unknown): Book | null {
  const facts = totals(report)
  const years = PROFIT.flatMap((name) => facts.get(name) ?? []).filter(isYear).sort((a, b) => b.to - a.to)
  const year = years[0]
  if (!year) return null
  const before = years.find((f) => Math.abs((year.to - f.to) / DAY_MS - 365) < 20)
  const currency = /^iso4217:([A-Z]{3})$/.exec(year.unit)?.[1]
  if (!currency) return null
  /** The first of the names the report has a number for, as exactly as it gives it. */
  const pick = (names: string[], to: number | undefined, unit: string, whole: boolean) => {
    for (const name of names) {
      const [best] = (facts.get(name) ?? []).filter((f) => f.to === to && f.unit === unit && (whole ? isYear(f) : f.from === null)).sort((a, b) => b.places - a.places)
      if (best) return { name, ...best }
    }
    return null
  }
  /** One line of the accounts for both years, always under the same name. */
  const line = (names: string[], whole = true, sign = 1): Year | undefined => {
    const now = pick(names, year.to, year.unit, whole)
    if (!now) return undefined
    const prior = pick([now.name], before?.to, year.unit, whole)
    return { now: now.value * sign, ...(prior ? { prior: prior.value * sign } : {}) }
  }
  // The profit per share is rounded. Where that makes the share count vague, the year before may do better.
  const count = (to: number | undefined) => {
    const each = pick(['BasicEarningsLossPerShare', 'BasicAndDilutedEarningsLossPerShare', 'DilutedEarningsLossPerShare'], to, `${year.unit}/shares`, true)
    const all = pick(PROFIT, to, year.unit, true)
    if (!each || !all || !each.value || !(all.value / each.value > 0)) return undefined
    return 0.5 * 10 ** -each.places / Math.abs(each.value) <= 0.05 ? all.value / each.value : undefined
  }
  const sales = line(['Revenue', 'RevenueFromContractsWithCustomers'])
  const cost = line(['CostOfSales'])
  const less = (a?: number, b?: number) => (a !== undefined && b !== undefined ? a - Math.abs(b) : undefined)
  const made = less(sales?.now, cost?.now)
  const long = line(['LongtermBorrowings', 'NoncurrentPortionOfNoncurrentBorrowings'], false); const short = line(['CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings', 'ShorttermBorrowings'], false)
  const plant = line(['PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities']); const rights = line(['PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities'])
  const book = {
    start: iso(year.from!), end: iso(year.to - DAY_MS), currency, shares: count(year.to) ?? count(before?.to), sales,
    gross: line(['GrossProfit']) ?? (made === undefined ? undefined : { now: made }),
    operating: line(['ProfitLossFromOperatingActivities']), profit: line(PROFIT), equity: line(['EquityAttributableToOwnersOfParent', 'Equity'], false), later: line(['NoncurrentLiabilities'], false),
    debt: line(['Borrowings'], false) ?? (long && short ? { now: long.now + short.now } : undefined),
    cash: line(['CashFlowsFromUsedInOperatingActivities']),
    capex: line(['PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets']) ?? (plant && { now: Math.abs(plant.now) + Math.abs(rights?.now ?? 0) }),
    dividends: line(['DividendsPaidToEquityHoldersOfParentClassifiedAsFinancingActivities', 'DividendsPaidClassifiedAsFinancingActivities', 'DividendsPaid']),
  }
  return Object.fromEntries(Object.entries(book).filter(([, v]) => v !== undefined)) as unknown as Book
}

interface Filing { json: string; page: string; end: string; added: string }
/** The newest report of each company in the index, by the company's number in the world register. */
export function newestFilings(indexes: unknown[], now: number): Map<string, Filing> {
  const best = new Map<string, Filing>()
  const link = (path: unknown) => { try { const url = new URL(String(path), FILINGS); return typeof path === 'string' && url.origin === FILINGS ? url.href : null } catch { return null } }
  for (const entry of indexes.flatMap((x) => (Array.isArray((x as any)?.data) ? (x as any).data : []))) {
    const a = entry?.attributes
    // Every file of the index stands under its company's number: /<number>/<end of the period>/ESEF/<country>/...
    const json = link(a?.json_url); const lei = json ? new URL(json).pathname.slice(1, 21) : ''; const end = String(a?.period_end ?? '').slice(0, 10); const added = String(a?.date_added ?? '').slice(0, 10)
    if (!json || !isLei(lei) || !Number.isFinite(Date.parse(end)) || !Number.isFinite(Date.parse(added)) || Date.parse(end) > now) continue
    const known = best.get(lei)
    // One report can be there in several languages: the last of the list, so that every read picks the same one.
    if (!known || `${end}${added}${json}` > `${known.end}${known.added}${known.json}`) best.set(lei, { json, page: link(a.viewer_url) ?? link(a.report_url) ?? json, end, added })
  }
  return best
}

// ---- The companies ------------------------------------------------------------------------------------------------

/** `book`: null when the report holds no usable accounts, so that it is not asked for again. */
export interface Account { json: string; page: string; added: string; book: Book | null }
export interface EuropeFacts {
  version: 1
  retrieved_at: string
  full_at?: string
  /** By ISIN, South Korea's shares too: the files are too large to be read twice. `sets`: the files that are in it, read for the shares of `list`. */
  held: { sets: string[]; list?: string; shares: Record<string, HeldShare> }
  /** The closes of the US certificates, by their ticker. */
  certificates: { files: string[]; closes: Record<string, Close[]> }
  /** By the company's number in the world register. */
  accounts: Record<string, Account>
  companies: HomeCompany[]
  /** Why a company of our list is not among them, by ticker. */
  left_out: Record<string, string>
}
const NO_PRICE = 'no price'
type Parts = Pick<EuropeFacts, 'held' | 'certificates' | 'accounts'>

/** One company from a year's accounts and a price in dollars, or why it is left out. */
export function companyFrom(c: Omit<EuropeCompany, 'isin'> & { country: string; exchange: string }, book: Book, price: { day: string; usd: number; from: SourceId }, rate: InDollars, page: string): HomeCompany | string {
  if (!book.shares || !book.profit) return 'no profit per share in the report'
  const usd = rate.on(Date.parse(price.day)); const end = Date.parse(book.end)
  const size = price.usd * book.shares / 1e6
  const pe = size * 1e6 / (book.profit.now * usd)
  // A profit per share in pence where the report says pounds makes the company a hundred times too small, and the same
  // slip the other way round a hundred times too large.
  if (Math.abs(pe) < 1.5 || Math.abs(pe) > 300 && size * 1e6 > 50 * Math.abs(book.equity?.now ?? 0) * usd) return 'profit per share does not fit the price'
  if (size < FLOOR_MUSD) return 'under $2bn'
  const financial = /^(Banks|Insurance|Capital Markets|Credit Services|Asset Management|Financial)/.test(c.industry); const trust = c.industry.startsWith('REIT')
  // What a bank or an insurer calls sales differs from one to the next, so they have none here, as in Taiwan.
  const { sales, profit, equity, later } = book
  const sold = !/^(Banks|Insurance)/.test(c.industry) && sales && sales.now > 0 ? sales : undefined
  const of = (part: Year | undefined) => (part && sold ? round(part.now / sold.now * 100) : null)
  const invested = !equity || equity.now <= 0 ? null : financial ? equity.now : later ? equity.now + later.now : null
  const grown = book.months === undefined ? sold : sold && book.months
  const growth = grown?.prior && grown.prior > 0 ? round((grown.now / grown.prior - 1) * 100) : null
  const back = invested ? round(profit.now / invested * 100) : null
  const earned = !trust && profit.now > 0 ? round(pe, 2) : null
  const filed: ScreenSource = { from: book.months === undefined ? 'annual' : 'filing', at: book.end }
  const margin = of(book.gross)
  // For the filters a reader can add, by the same rules as a US company's: neither debt nor cash flow for a bank or an insurer.
  const values: ScreenMore['values'] = {}
  const put = (id: MoreId, v: number | null, places = 1) => { if (v !== null && Number.isFinite(v)) values[id] = round(v, places) }
  const yielded = (cash: number) => cash * usd / (size * 1e6) * 100
  put('operating_margin', of(book.operating))
  if (book.dividends) put('dividend', yielded(Math.abs(book.dividends.now)))
  if (!financial && book.debt && equity && equity.now > 0) put('debt', book.debt.now / equity.now, 2)
  if (!financial && book.cash && book.capex) put('cash_yield', yielded(book.cash.now - Math.abs(book.capex.now)))
  return {
    ticker: c.ticker, name: c.name, industry: c.industry, country: c.country, exchange: c.exchange, ...(c.us ? { us_ticker: c.us } : {}),
    sources: { size: { from: price.from, at: price.day }, ...(sold ? { sales: filed } : {}), ...(growth !== null ? { growth: filed } : {}), ...(back !== null ? { return: filed } : {}), ...(margin !== null ? { margin: filed } : {}), ...(earned !== null ? { earnings: filed } : {}) },
    market_cap_musd: size, sales_musd: sold ? round(sold.now * rate.over(Date.parse(book.start), end + DAY_MS) / 1e6, 0) : null, sales_growth_pct: growth,
    return_pct: back, return_basis: financial ? 'equity' : 'capital', gross_margin_pct: margin, net_margin_pct: of(profit),
    filing: { end: book.end, url: page }, ...(Object.keys(values).length ? { more: { from: filed.from, at: book.end, values } } : {}),
    trailing_pe: earned, loss_making: !trust && profit.now < 0, price_to_sales: sold ? round(size * 1e6 / (sold.now * usd), 2) : null,
  }
}

export function europeCompanies({ held, certificates, accounts }: Parts, rates: Record<string, InDollars>, now: number, list = EUROPE, home: HomePrices = () => null): Pick<EuropeFacts, 'companies' | 'left_out'> {
  const left_out: Record<string, string> = {}
  const newest = Math.max(...Object.values(held.shares).map((s) => Date.parse(s.prices.at(-1)![0])))
  const companies = list.flatMap((c): HomeCompany[] => {
    const out = (why: string) => { left_out[c.ticker] = why; return [] }
    const share = held.shares[c.isin]
    // A number that is no longer in the newest reports was replaced by another one, most often after a split.
    if (!share || newest - Date.parse(share.prices.at(-1)![0]) > 95 * DAY_MS) return out(NO_PRICE)
    const account = accounts[share.lei]; const book = account?.book
    if (!account) return out('no yearly report')
    if (!book?.shares || !book.profit) return out('no profit per share in the report')
    const end = Date.parse(book.end)
    if (now - end > OLD_MS) return out('report too old')
    const rate = rates[book.currency]
    if (!rate) return out(`no rate for ${book.currency}`)
    // A split before the report came out is already in its number of shares.
    const out_at = iso(Math.min(Date.parse(account.added), end + OUT_MS))
    const known = share.prices.findLastIndex(([d]) => d <= out_at)
    const price = priceNow(share, c.us ? certificates.closes[marketSymbol(c.us)] : undefined)
    if (jumped(share.prices.slice(Math.max(known, 0)), 1.6) || price.jumped && out_at > price.day) return out('price jumped like a split')
    const [country, exchange] = marketOf(c.ticker)
    const made = companyFrom({ ...c, country, exchange }, book, priceAtHome(home(c.ticker), rates, price.usd) ?? price, rate, account.page)
    return typeof made === 'string' ? out(made) : [made]
  })
  return { companies, left_out }
}

const valid = (value: unknown): value is EuropeFacts => {
  const v = value as EuropeFacts | null
  const record = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x)
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && Array.isArray(v.held?.sets) && record(v.held.shares) && Object.values(v.held.shares).every((s) => typeof s?.lei === 'string' && Array.isArray(s.prices) && s.prices.length > 0)
    && Array.isArray(v.certificates?.files) && record(v.certificates.closes) && record(v.accounts) && record(v.left_out)
    && Array.isArray(v.companies) && v.companies.every((c) => !!c && typeof c.ticker === 'string' && typeof c.name === 'string' && typeof c.market_cap_musd === 'number' && !!c.sources)
}

async function collect(source: Source, now: number, last: EuropeFacts | null, keep: (part: EuropeFacts) => Promise<void>, prices: () => Promise<HomePrices>): Promise<EuropeFacts> {
  const rates: Record<string, InDollars> = { USD: DOLLAR }
  source.step('exchange rates')
  for (const [currency, page] of Object.entries(RATE_PAGES)) rates[currency] = inDollars(await source.text(page), now)
  const { held, certificates, accounts } = structuredClone<Parts>(last ? { held: last.held, certificates: last.certificates, accounts: last.accounts } : { held: { sets: [], shares: {} }, certificates: { files: [], closes: {} }, accounts: {} })
  const facts = async (): Promise<EuropeFacts> => ({ version: 1, retrieved_at: new Date(now).toISOString(), held, certificates, accounts, ...europeCompanies({ held, certificates, accounts }, rates, now, EUROPE, await prices()) })
  /** One source's bad moment does not cost the others: what was read of it before stays, with its own dates. */
  const part = async (id: 'prices' | 'reports', name: string, read: () => Promise<void>) => {
    try { await read() }
    catch (error) { source.check(); source.missed(`${name} not read: ${error instanceof Error ? error.message : String(error)}`, id) }
  }

  // The fund reports: half a gigabyte a quarter, each read once.
  await part('prices', 'fund reports', async () => {
    const sets = holdingSets(await source.text(FUND_HOLDINGS_PAGE)).slice(-FIRST_SETS)
    if (!sets.length) throw new Error('the SEC page lists no file.')
    const wanted = new Set([...EUROPE, ...KOREA].map((c) => c.isin))
    // A share that is new on our list is in files that were read before it was, so they are read again.
    const list = createHash('sha256').update([...wanted].sort().join()).digest('hex').slice(0, 12)
    if (held.list !== list) Object.assign(held, { list, sets: [] })
    for (const url of sets.filter((s) => !held.sets.includes(s))) {
      source.step(`fund reports, ${sets.indexOf(url) + 1} of ${sets.length}`)
      const read = await source.file(url, (file) => readHoldings(file, wanted, source.check))
      if (!read || !Object.keys(read).length) throw new Error('the SEC file holds none of the shares.')
      for (const [isin, share] of Object.entries(read)) {
        const days = new Map([...held.shares[isin]?.prices ?? [], ...share.prices])
        held.shares[isin] = { lei: share.lei, prices: [...days].sort((a, b) => a[0].localeCompare(b[0])) }
      }
      held.sets.push(url)
      await keep(await facts())
    }
  })
  if (!Object.keys(held.shares).length) throw new Error('no fund report was read.')

  // The certificates' closes, from the funds' last days on.
  await part('prices', 'certificate prices', async () => {
    const wanted = new Set(EUROPE.flatMap((c) => (c.us ? [marketSymbol(c.us)] : [])))
    const oldest = Object.values(held.shares).map((s) => s.prices.at(-1)![0]).sort()[0]
    if (!oldest) return
    const from = iso(Date.parse(oldest) - 25 * DAY_MS)
    source.step('US certificate prices')
    for (const url of closeFiles(await source.text(CLOSES_PAGE), now)) {
      const [, y, m] = /(\d{4})(\d{2})[ab]\.zip$/i.exec(url) ?? []
      if (certificates.files.includes(url) || `${y}-${m}` < from.slice(0, 7)) continue
      const shares = new Map<string, Share>()
      await source.file(url, (file) => readCloses(file, shares, source.check))
      for (const share of [...shares.values()].sort((a, b) => a.seen - b.seen)) {
        if (!wanted.has(share.symbol)) continue
        const days = new Map(certificates.closes[share.symbol] ?? [])
        share.days.forEach((d, i) => days.set(iso(d * DAY_MS), share.prices[i]))
        certificates.closes[share.symbol] = [...days].filter(([d]) => d >= from).sort((a, b) => a[0].localeCompare(b[0]))
      }
      certificates.files.push(url)
    }
  })

  // The yearly reports of the companies that have a price. Each is read once.
  await part('reports', 'yearly reports', async () => {
    const year = new Date(now).getUTCFullYear()
    const indexes: unknown[] = []
    source.step('list of yearly reports')
    // The report on a year comes out in the spring after it, so until then the one before is the newest.
    for (const y of new Date(now).getUTCMonth() < 6 ? [year, year - 1, year - 2] : [year, year - 1]) indexes.push(await source.json(filingsIndex(y)))
    const newest = newestFilings(indexes, now)
    if (!newest.size) throw new Error('the index lists no report.')
    const due = [...new Set(EUROPE.flatMap((c) => held.shares[c.isin]?.lei ?? []))].flatMap((lei) => { const filing = newest.get(lei); return filing && accounts[lei]?.json !== filing.json ? [{ lei, filing }] : [] })
    let read = 0; let away = 0; const failed: string[] = []
    for (const [i, { lei, filing }] of due.entries()) {
      source.step(`yearly reports, ${i + 1} of ${due.length}`)
      try {
        const text = await source.text(filing.json).catch((error) => { if (/HTTP 404/.test(String(error))) return null; throw error })
        away = 0
        const book = text === null ? null : await beside<Book | null>('bookIn', [text])
        // A correction of an older year is no news about the company.
        if (!book && accounts[lei]?.book || book && book.end < (accounts[lei]?.book?.end ?? '')) accounts[lei].json = filing.json
        else accounts[lei] = { json: filing.json, page: filing.page, added: filing.added, book }
        if (++read % 25 === 0) await keep(await facts())
      } catch (error) {
        source.check(); const why = error instanceof Error ? error.message : String(error)
        failed.push(`${EUROPE.find((c) => held.shares[c.isin]?.lei === lei)!.ticker} (${why})`)
        if (++away >= AWAY) throw new Error(`${why} ${read} of ${due.length} read.`)
      }
    }
    if (failed.length) source.missed(`${failed.length} of ${due.length} yearly reports not read: ${failed.join(', ')}.`, 'reports')
  })
  const value = await facts()
  if (!value.companies.length) throw new Error('no company has both a price and a yearly report.')
  return value
}

const hosted = (url: string) => /(^|\.)sec\.gov$/.test(new URL(url).hostname)
export const createEuropeFacts = (file: string, deps: SourceDeps = {}, prices: () => Promise<HomePrices> = async () => () => null) => createSourceStore<EuropeFacts>(file, { every: DAY_MS, retry: RETRY_MS, valid, size: (f) => f.companies.length,
  collect: (source, now, last, keep) => collect(source, now, last, keep, prices),
  parts: {
    prices: { name: 'Europe: share prices (from US fund reports at the SEC)', url: FUND_HOLDINGS_PAGE, of: EUROPE.length, left_out: (f) => Object.values(f.left_out).filter((why) => why === NO_PRICE),
      days: (f) => EUROPE.map((c) => [c.ticker, f.left_out[c.ticker] === NO_PRICE ? undefined : f.companies.find((x) => x.ticker === c.ticker)?.sources.size?.at ?? f.held.shares[c.isin]?.prices.at(-1)![0]]) },
    reports: { name: 'Europe: yearly reports (filings.xbrl.org)', url: FILINGS, of: EUROPE.length, left_out: (f) => Object.values(f.left_out),
      days: (f) => EUROPE.map((c) => [c.ticker, f.accounts[f.held.shares[c.isin]?.lei]?.book?.end]) },
  } }, {
  fetchText: (url, closing) => (hosted(url) ? fetchSecText(url, closing) : fetchText(url, closing, MAX_BYTES, SECONDS)),
  // The index of a new year is not there on its first days.
  fetchJson: (url, closing) => fetchText(url, closing, MAX_BYTES, SECONDS).then((text) => JSON.parse(text), (error) => { if (/HTTP 404/.test(String(error))) return null; throw error }),
  ...deps,
})
