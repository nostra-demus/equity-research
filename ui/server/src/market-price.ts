// What a listing trades at now, for every reader inside the engine: the Data pool panel, a research run's
// evidence, a company screen. One answer, asked by exchange plus ticker, with the source's own time beside the
// time it was read (CLAUDE.md §5, §16).
//
// Two jobs:
//  1. marketPrice() asks the live quote lane (news/equity-quote.ts, with its currency, name, age and scale
//     gates) and, for a US listing, compares it with a second read: the Finviz list the engine already keeps.
//     When the first source fails the second one answers. No other free source allows this use outside the US.
//  2. identifyListing() works out WHICH listing a data folder is about. Ticker letters repeat across exchanges,
//     so a bare ticker is never enough: the engine's own decision, the Watchlist row, the "(NYSE:XYZ)" tag that
//     data exports carry, and last a symbol directory whose company name the folder's documents must confirm.
//
// Absence is an answer. A price that cannot be tied to this company is not returned, with the reason why.

import fs from 'node:fs'
import path from 'node:path'
import { ANALYSES_DIR, DATA_DIR, NEWS, PRICE_NOTE } from './config'
import { countryCurrency, getQuotes, listingCountry, namesMatch, nameTokens, normCurrency, plausibleScale, type AbsentReason, type QuoteDeps } from './news/equity-quote'
import { baseTicker, companyNameMatches, directoryTickerIdentityKey, normTicker, searchSymbolsEnriched, type SymbolGroup } from './news/symbology'
import { standingRunDir } from './outputs'
import { swarmSubjects } from './roster'
import { safeSubjectSegment } from './sandbox'
import { listSwarms } from './swarms'
import { readEntries, type WatchListing } from './watchlist'

export interface Listing {
  /** The symbol on its own exchange. It can differ from the name of the data folder. */
  ticker: string
  exchange: string | null
  currency: string | null
  companyName: string | null
  /** A price this listing was already known at, which lets the quote lane catch a price in the wrong unit. */
  entryPrice?: number | null
}

export type PriceSource = 'CNBC' | 'Finviz'
export interface MarketPrice {
  /** Country of the exchange plus ticker, for example "US:XYZ". */
  key: string
  ticker: string
  company: string | null
  exchange: string | null
  currency: string
  price: number
  /** The source's own time for the price; null when the source states none. */
  as_of: string | null
  /** The price is a finished session's close, not a price from an open market. */
  as_of_is_close: boolean
  delayed: boolean
  source: PriceSource
  /** The symbol the source knows it by. */
  symbol: string
  retrieved_at: string
  /** The source did not answer this time: this is the last price it gave. */
  stale: boolean
  /** A second, independent read taken close enough in time to compare. Null when there is none. */
  check: { source: PriceSource; price: number; retrieved_at: string; diff_pct: number; agrees: boolean } | null
}
export type PriceGap = AbsentReason | 'not_identified'
export interface MarketPriceAnswer { price: MarketPrice | null; reason: PriceGap | null }

/** The US company list the engine keeps on disk. It states when it was read, not the time of the quote. */
export interface ListedPrice { company: string; price: number; retrieved_at: string }
type UsPriceList = (ticker: string) => Promise<ListedPrice | null>
let usPriceList: UsPriceList | null = null
export function useUsPriceList(read: UsPriceList): void { usPriceList = read }

export interface MarketPriceDeps extends QuoteDeps {
  usPrice?: UsPriceList | null
  search?: (query: string) => Promise<SymbolGroup[]>
  known?: (ticker: string) => Listing | null
}

const HOUR = 3_600_000
const SECOND_READ_MAX_AGE = 24 * HOUR
const AGREE_WITHIN_PCT = 5
// These markets quote in hundredths while naming the whole currency, and the quote lane can only notice that
// against a price the listing was already known at. With none, no price is safer than one 100 times too high.
const HIDDEN_MINOR_UNIT = new Set(['ILS', 'ZAR', 'KWD'])

/** When a second read of a US price can still be of the same session as the first. A close is dated by its day, is
 *  final by 22:00 UTC and stands until the next weekday opens; a price from an open market moves on within hours. */
function sessionOf(asOf: number, isClose: boolean): [number, number] {
  const day = new Date(asOf)
  if (!isClose && day.getUTCHours() < 20) return [asOf - 2 * HOUR, asOf + 2 * HOUR]
  const open = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 1, 13, 30))
  while (open.getUTCDay() % 6 === 0) open.setUTCDate(open.getUTCDate() + 1)
  return [asOf + (isClose ? 22 : -2) * HOUR, open.getTime()]
}

export async function marketPrice(listing: Listing, deps: MarketPriceDeps = {}): Promise<MarketPriceAnswer> {
  const country = listingCountry(listing.exchange, listing.currency)
  const currency = normCurrency(listing.currency) || countryCurrency(country)
  if (!country || !currency) return { price: null, reason: 'no_currency' }
  if (HIDDEN_MINOR_UNIT.has(currency) && !listing.entryPrice) return { price: null, reason: 'implausible_price' }
  const now = (deps.now ?? (() => new Date()))().getTime()
  const list = deps.usPrice === undefined ? usPriceList : deps.usPrice
  const [quotes, listed] = await Promise.all([
    getQuotes([{ ticker: listing.ticker, currency, exchange: listing.exchange, companyName: listing.companyName, entryPrice: listing.entryPrice }], deps),
    country === 'US' && list ? list(normTicker(listing.ticker)).catch(() => null) : null,
  ])
  const { quote, reason } = quotes.get(listing.ticker) ?? { quote: null, reason: 'feed_unavailable' as const }
  const second = listed && listed.price > 0 && !!listing.companyName && namesMatch(listing.companyName, listed.company)
    && plausibleScale(listed.price, listing.entryPrice) && now - Date.parse(listed.retrieved_at) <= SECOND_READ_MAX_AGE ? listed : null
  const base = { key: `${country}:${normTicker(listing.ticker)}`, ticker: listing.ticker, currency }

  if (second && (!quote || quote.stale && Date.parse(second.retrieved_at) > Date.parse(quote.retrieved_at!))) {
    return { reason: null, price: { ...base, company: listing.companyName, exchange: listing.exchange, price: second.price,
      as_of: null, as_of_is_close: false, delayed: true, source: 'Finviz', symbol: normTicker(listing.ticker),
      retrieved_at: second.retrieved_at, stale: false, check: null } }
  }
  if (!quote) return { price: null, reason: reason ?? 'feed_unavailable' }

  const readAt = second ? Date.parse(second.retrieved_at) : NaN
  const [from, until] = quote.as_of ? sessionOf(Date.parse(quote.as_of), quote.as_of_is_close) : [NaN, NaN]
  const comparable = readAt >= from && readAt < until
  const diff = second ? (second.price / quote.price - 1) * 100 : 0
  return { reason: null, price: { ...base, company: quote.name ?? listing.companyName, exchange: quote.exchange ?? listing.exchange,
    price: quote.price, as_of: quote.as_of, as_of_is_close: quote.as_of_is_close, delayed: quote.delayed, source: 'CNBC',
    symbol: quote.symbol, retrieved_at: quote.retrieved_at!, stale: quote.stale,
    check: second && comparable ? { source: 'Finviz', price: second.price, retrieved_at: second.retrieved_at,
      diff_pct: Math.round(diff * 10) / 10, agrees: Math.abs(diff) <= AGREE_WITHIN_PCT } : null } }
}

// ---- which listing is this folder about ----

/** One document of a data folder: its name, and its opening text when somebody needs it. */
export interface PoolDocument { name: string; text: () => Promise<string> }

// The exchange codes data exports put in front of a ticker, in words the quote lane knows. Exact codes only: a
// short code matched loosely would turn ordinary text into an exchange.
const EXPORT_VENUES: Record<string, string> = {
  NYSE: 'NYSE', NYSEAM: 'NYSE American', NASDAQ: 'Nasdaq', Nasdaq: 'Nasdaq', NasdaqGS: 'NasdaqGS', NasdaqGM: 'NasdaqGM', NasdaqCM: 'NasdaqCM',
  OTCPK: 'OTC', OTCQX: 'OTC', OTCQB: 'OTC', BATS: 'Bats',
  NSEI: 'NSE', NSE: 'NSE', BSE: 'BSE', LSE: 'London Stock Exchange', AIM: 'London AIM',
  OB: 'Oslo Børs', OM: 'Nasdaq Stockholm', CPSE: 'Nasdaq Copenhagen', HLSE: 'Nasdaq Helsinki', ICSE: 'Nasdaq Iceland',
  XTRA: 'Xetra', DB: 'Deutsche Börse', ENXTPA: 'Euronext Paris', ENXTAM: 'Euronext Amsterdam', ENXTBR: 'Euronext Brussels',
  ENXTLS: 'Euronext Lisbon', BIT: 'Borsa Italiana', BME: 'BME Madrid', SWX: 'SIX Swiss Exchange', WBAG: 'Vienna Stock Exchange',
  ATSE: 'Athens Stock Exchange', WSE: 'Warsaw Stock Exchange', IBSE: 'Borsa Istanbul', SEP: 'Prague Stock Exchange', BUSE: 'Budapest Stock Exchange',
  TSE: 'Tokyo Stock Exchange', SEHK: 'Hong Kong Stock Exchange', SHSE: 'Shanghai Stock Exchange', SZSE: 'Shenzhen Stock Exchange',
  KOSE: 'Korea Exchange', KOSDAQ: 'Korea Exchange KOSDAQ', TWSE: 'Taiwan Stock Exchange', TPEX: 'Taiwan TPEX', SGX: 'Singapore Exchange',
  KLSE: 'Bursa Malaysia', IDX: 'Jakarta IDX', SET: 'Stock Exchange of Thailand', PSE: 'Philippine Stock Exchange', HOSE: 'Ho Chi Minh Stock Exchange',
  ASX: 'ASX', NZSE: 'New Zealand Exchange', TSX: 'Toronto Stock Exchange', TSXV: 'TSX Venture',
  BOVESPA: 'Bovespa Sao Paulo', BMV: 'BMV Mexican Stock Exchange', SNSE: 'Santiago Stock Exchange', BASE: 'Buenos Aires Stock Exchange',
  SASE: 'Saudi Exchange Tadawul', DFM: 'DFM', ADX: 'Abu Dhabi ADX', DSM: 'Qatar Exchange', KWSE: 'Kuwait Stock Exchange', BAX: 'Bahrain Bourse',
  MSM: 'Muscat Stock Exchange', TASE: 'Tel Aviv Stock Exchange', JSE: 'JSE Johannesburg', CASE: 'Egypt Stock Exchange', NGSE: 'Nigeria Exchange',
}
const VENUE_CODES = Object.keys(EXPORT_VENUES).sort((a, b) => b.length - a.length).join('|')
interface Tag { venue: string; ticker: string; company: string | null; header: boolean }
// "Company (NYSE:XYZ)" in a document, "Company NYSE XYZ Report" in a file name.
const TEXT_TAG = new RegExp(`([A-Za-z][\\w&.,'’\\- ]{1,80}?)?[ \\t]*(\\()?(?<![A-Za-z0-9])(${VENUE_CODES})\\s?:\\s?([A-Z0-9][A-Z0-9.&-]{0,14})(?![A-Za-z0-9])`, 'g')
const NAME_TAG = new RegExp(`^(.{2,80}?)[\\s_]+(${VENUE_CODES})[\\s_:-]+([A-Z0-9][A-Z0-9.&-]{0,14}?)(?=[\\s_.]|$)`)

const company = (words: string | undefined): string | null => {
  const name = words?.replace(/_/g, ' ').trim()
  return name && nameTokens(name).size ? name : null
}
export function textTags(text: string): Tag[] {
  return [...text.matchAll(TEXT_TAG)].map((m) => ({ venue: EXPORT_VENUES[m[3]], ticker: normTicker(m[4]), company: company(m[1]), header: !!m[2] && m.index! < 300 }))
}
function nameTag(file: string): Tag[] {
  const m = NAME_TAG.exec(file)
  return m ? [{ venue: EXPORT_VENUES[m[2]], ticker: normTicker(m[3]), company: company(m[1]), header: false }] : []
}

// Lists of rivals and call transcripts name other companies first; they are read last.
const NAMES_OTHERS = /compar|\bcomps?\b|peer|competitor|transcript|\bcall\b|presentation|deck/i
const DOCUMENTS_READ = 12

/** The listing the engine has already settled: the one its standing decision was priced on, else the one on the Watchlist. */
export function knownListing(folder: string): Listing | null {
  const run = standingRunDir(folder)
  if (run) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(ANALYSES_DIR, run, 'decision_record.json'), 'utf8'))
      if (typeof d.ticker === 'string' && typeof d.currency === 'string') return {
        ticker: d.ticker, currency: d.currency, exchange: typeof d.exchange === 'string' ? d.exchange : null,
        companyName: typeof d.company_name === 'string' ? d.company_name : null,
        entryPrice: typeof d.entry_price === 'number' && d.entry_price > 0 ? d.entry_price : null,
      }
    } catch { /* no readable decision: the Watchlist may still know */ }
  }
  const rows = readEntries().entries.map((e) => e.listing).filter((l) => normTicker(l.ticker) === normTicker(folder) && l.currency)
  const one = new Map<string, WatchListing>(rows.map((l) => [l.listing_key, l]))
  const row = one.size === 1 ? [...one.values()][0] : null
  return row && { ticker: row.ticker, currency: row.currency, exchange: row.exchange, companyName: row.company_name }
}

export async function identifyListing(folder: string, documents: PoolDocument[], deps: MarketPriceDeps = {}): Promise<Listing | null> {
  const known = (deps.known ?? knownListing)(folder)
  if (known) return known
  // Company folders share one root with the subjects of other swarms, and some of those are also ticker letters.
  if (listSwarms().some((s) => s.subjectsSource && swarmSubjects(s.id).includes(normTicker(folder)))) return null
  const wanted = normTicker(baseTicker(folder))
  const listing = (tags: Tag[]): Listing | null => {
    // One company on two exchanges in the same country is one price for our purpose; two countries is a real choice.
    if (new Set(tags.map((t) => listingCountry(t.venue, null))).size !== 1) return null
    return { ticker: tags[0].ticker, exchange: tags[0].venue, currency: null, companyName: tags.find((t) => t.company)?.company ?? null }
  }
  // A folder that names its exchange ("XYZ.DE") is about that line only: the same letters elsewhere are another one.
  const onItsExchange = (venue: string): boolean => wanted === normTicker(folder)
    || directoryTickerIdentityKey(folder, listingCountry(venue, null)) === wanted
  const own = (tags: Tag[]) => tags.filter((t) => t.ticker === wanted && onItsExchange(t.venue))
  const byName = own(documents.flatMap((d) => nameTag(d.name)))
  if (byName.length) return listing(byName)

  const texts: string[] = []
  const subjects: Tag[] = []
  const tagged: Tag[] = [] // in the company's own documents
  const mentioned: Tag[] = [] // in the ones about others
  const order = [...documents].sort((a, b) => Number(NAMES_OTHERS.test(a.name)) - Number(NAMES_OTHERS.test(b.name)))
  for (const d of order.slice(0, DOCUMENTS_READ)) {
    const text = await d.text().catch(() => '')
    if (!text) continue
    texts.push(text)
    const tags = textTags(text)
    ;(NAMES_OTHERS.test(d.name) ? mentioned : tagged).push(...own(tags))
    if (!NAMES_OTHERS.test(d.name) && tags[0]?.header && tags[0].company && onItsExchange(tags[0].venue)) subjects.push(tags[0])
  }
  // Every document has its say, so two that name different lines settle nothing whichever is read first.
  if (tagged.length || mentioned.length) return listing(tagged.length ? tagged : mentioned)
  // A folder named after the company rather than its symbol: every export must open with the same listing, and
  // either two of them do or its name carries the folder's.
  const named = subjects.some((t) => nameTokens(t.company).has(folder.toLowerCase()))
  if (new Set(subjects.map((t) => `${t.venue}:${t.ticker}`)).size === 1 && (named || subjects.length > 1)) return listing(subjects)

  // Last: a symbol directory. It only proposes; the folder's own documents must name the company it proposes.
  const words = [...documents.map((d) => d.name.replace(/[_-]+/g, ' ')), ...texts].join('\n').toLowerCase()
  const groups = await (deps.search ?? searchSymbolsEnriched)(folder).catch(() => [])
  const hits = groups.filter((g) => companyNameMatches(words, g.name))
    .flatMap((g) => g.listings ?? [{ name: g.name, symbol: g.symbol, exchange: g.exchange }])
    .filter((l) => normTicker(baseTicker(l.symbol)) === wanted && listingCountry(l.exchange, null) && onItsExchange(l.exchange))
  const exact = hits.filter((l) => normTicker(l.symbol) === normTicker(folder))
  const chosen = exact.length ? exact : hits
  if (new Set(chosen.map((l) => listingCountry(l.exchange, null))).size !== 1) return null
  return { ticker: baseTicker(chosen[0].symbol), exchange: chosen[0].exchange, currency: null, companyName: chosen[0].name }
}

const POOL_PRICE_TIMEOUT_MS = 20_000
/** The live price of the company a data folder is about. Bounded, and it never throws: a price that cannot be had
 *  must not slow a scan down or stop a run. */
export async function poolMarketPrice(folder: string, documents: PoolDocument[], deps: MarketPriceDeps = {}): Promise<MarketPriceAnswer> {
  if (!NEWS.quoteEnabled) return { price: null, reason: 'feed_unavailable' }
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([
      identifyListing(folder, documents, deps).then((l): MarketPriceAnswer | Promise<MarketPriceAnswer> => l ? marketPrice(l, deps) : { price: null, reason: 'not_identified' }),
      new Promise<MarketPriceAnswer>((resolve) => { timer = setTimeout(() => resolve({ price: null, reason: 'feed_unavailable' }), POOL_PRICE_TIMEOUT_MS) }),
    ])
  } catch {
    return { price: null, reason: 'feed_unavailable' }
  } finally { clearTimeout(timer) }
}

// ---- the price as evidence for one run ----

const NOTE_TITLE = 'Live price note, written by the engine when a run started.'

/** Verified means what the valuation rules mean by it: tied to this listing, dated, and not contradicted. */
export function priceState(p: MarketPrice): 'pool-verified' | 'indicative' {
  return p.stale || p.check?.agrees === false ? 'indicative' : 'pool-verified'
}

export function renderPriceNote(folder: string, p: MarketPrice): string {
  const line = (s: string | null) => String(s ?? 'not stated').replace(/\s+/g, ' ').trim().slice(0, 200)
  return `${[
    NOTE_TITLE,
    `Company folder: ${line(folder)}`,
    `Company: ${line(p.company)}`,
    `Listing: ${line(p.exchange)}, ticker ${line(p.ticker)}, currency ${p.currency} (${p.key})`,
    `Current price: ${p.currency} ${p.price}`,
    `Last Updated: ${(p.as_of ?? p.retrieved_at).slice(0, 10)}${p.as_of ? p.as_of_is_close ? ' (that day\'s close)' : ` (${p.as_of})` : ' (the day it was read; the source does not state the time of its price)'}`,
    `Source: ${p.source} quote for symbol ${line(p.symbol)}${p.delayed ? ', delayed' : ''}, read at ${p.retrieved_at}${p.stale ? '; the source did not answer this time, so this is the last price it gave' : ''}`,
    p.check ? `Second source: ${p.check.source} showed ${p.currency} ${p.check.price} when read at ${p.check.retrieved_at}, ${Math.abs(p.check.diff_pct)}% ${p.check.diff_pct < 0 ? 'lower' : 'higher'}. The two ${p.check.agrees ? 'agree' : 'DO NOT agree'}.`
      : 'Second source: none could be compared.',
    'Checked before use: the quote is for this exchange and currency, its company name fits this folder, and it is at most 7 days old.',
    `Price state: ${priceState(p)}`,
  ].join('\n')}\n`
}

/** Put this run's price into the folder it is about to freeze, or take an old one out when there is none now.
 *  `documents` are the folder's own, without this note: an empty folder must keep reading as empty. */
export async function writePriceNote(folder: string, documents: PoolDocument[], deps: MarketPriceDeps & { dataDir?: string } = {}): Promise<MarketPrice | null> {
  const root = path.resolve(deps.dataDir ?? DATA_DIR)
  const file = path.join(root, safeSubjectSegment(folder), PRICE_NOTE)
  if (!file.startsWith(root + path.sep)) return null
  const ours = (): boolean => {
    try {
      const st = fs.lstatSync(file)
      return st.isFile() && st.nlink === 1 && fs.readFileSync(file, 'utf8').startsWith(NOTE_TITLE)
    } catch { return false }
  }
  const { price } = documents.length ? await poolMarketPrice(folder, documents, deps) : { price: null }
  if (!price) { if (ours()) fs.rmSync(file); return null }
  if (fs.existsSync(file) && !ours()) return null // somebody else's file of that name stays as it is
  fs.writeFileSync(file, renderPriceNote(folder, price), { flag: ours() ? 'w' : 'wx' })
  return price
}
