import path from 'node:path'
import { NEWS } from './config'
import { buildCnbcQuoteUrl, parseCnbcRows, type CnbcRow } from './news/cnbc-quote'
import { gateRow, listingCountry, symbolCandidates, type QuoteSubject } from './news/equity-quote'
import { directoryTickerIdentityKey } from './news/symbology'
import { isPage, leaveAlone, leftAloneFor, leftAloneUntil, NO } from './news/left-alone'
import { buildYahooUrl, parseYahooRows, yahooSymbols, YAHOO_PER_REQUEST } from './news/yahoo-quote'
import { createSourceStore, type SourceDeps, type SourcePart } from './source-store'
import { fetchText } from './taiwan-facts'

// The newest price of every company on a list, twice a day, from CNBC and from Yahoo. Each is a file of its own, so one that
// says no or is down never takes the other away. A list is asked for in as few requests as the source allows, one after the
// other, under a plain name of our own. A no ends the read at once, and the source is left alone for a while (left-alone.ts):
// there is no second try and no second way in. A page instead of prices, such as one that asks for consent, is a no too.
// What is read is a price, its time, and the highest price of the past 52 weeks.
//
// A price is kept only where the source names this currency, a fitting company, a time of at most a week ago, and where it
// is not far off the price the caller knows (`gateRow`). Yahoo's terms, and those of CNBC's former owner, do not allow
// programs to collect data. The owner wants free prices for our own internal use all the same (2026-12-31).

export type PriceFeed = 'cnbc' | 'yahoo'
export interface SharePrice { price: number
  /** The source's own time. */
  at: string
  /** A finished session's close. */
  close?: true
  /** The highest price of the past 52 weeks, where the source gives one. */
  high?: number }
export interface SharePrices { version: 1; retrieved_at: string
  /** By the ticker as the caller writes it, in the currency the caller named: pounds, not pence. */
  prices: Record<string, SharePrice>
  /** Where a read was cut short: the first symbol it did not get to, and the next read begins there. */
  go_on?: string }

const HOUR = 3_600_000
/** Something is wrong with the shares in one request. The others are still asked for. */
const ODD = /HTTP 4(00|14)/
/** After so many answers without one price, something is wrong with the service or with our questions. */
const MOST_EMPTY = 3
/** Prices older than this are no prices of now, whatever the source calls them. The same limit as for single prices: a week. */
const MOST_DAYS = NEWS.quoteMaxAgeDays
type Row = Pick<CnbcRow, 'last' | 'currency' | 'name' | 'asOf' | 'dateOnly' | 'yearHigh'>
const FEEDS: Record<PriceFeed, { url: string; most: number; symbols: (l: QuoteSubject) => string[]; address: (symbols: string[]) => string; rows: (json: unknown) => Map<string, Row> }> = {
  // CNBC writes a US class with a dot (BRK.B) and any other listing as its ticker and country (AAL-GB).
  cnbc: { url: 'https://www.cnbc.com/', most: 50, address: buildCnbcQuoteUrl, rows: parseCnbcRows, symbols: (l) => {
    const country = listingCountry(l.exchange, l.currency)
    return country ? symbolCandidates({ ...l, ticker: directoryTickerIdentityKey(l.ticker, country) }).slice(0, 1) : [] } },
  yahoo: { url: 'https://finance.yahoo.com/', most: YAHOO_PER_REQUEST, address: buildYahooUrl, rows: parseYahooRows, symbols: yahooSymbols },
}

const isPrice = (v: unknown): v is SharePrice => {
  const p = v as SharePrice | null
  return !!p && typeof p.price === 'number' && p.price > 0 && Number.isFinite(Date.parse(p.at)) && (p.high === undefined || typeof p.high === 'number' && p.high > 0)
}
const valid = (value: unknown): value is SharePrices => {
  const v = value as SharePrices | null
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && !!v.prices && typeof v.prices === 'object' && Object.values(v.prices).every(isPrice)
}
const fresh = (p: SharePrice, now: number) => now - Date.parse(p.at) <= MOST_DAYS * 24 * HOUR

/** `name`: the row in the list of sources. `listings`: who is asked for, with a price known from elsewhere where there is
 *  one, so that a price in the wrong unit is told from a real one. `counts`: how the row counts its companies. */
export const createSharePrices = (file: string, feed: PriceFeed, spec: { name: string; listings: () => Promise<QuoteSubject[]>; counts?: Pick<SourcePart<SharePrices>, 'screened' | 'of'> }, deps: SourceDeps = {}) => createSourceStore<SharePrices>(file, {
  every: 12 * HOUR, retry: leftAloneFor(feed), no: NO, valid, size: (v) => Object.keys(v.prices).length,
  parts: { prices: { name: spec.name, url: FEEDS[feed].url, ...spec.counts, days: (v, now) => Object.entries(v.prices).map(([ticker, p]) => [ticker, fresh(p, now) ? p.at.slice(0, 10) : undefined]) } },
  async collect(source, now, last) {
    const { most, symbols, address, rows } = FEEDS[feed]
    const wanted = (await spec.listings()).map((listing) => ({ listing, symbols: symbols(listing) })).filter((w) => w.symbols.length)
    if (!wanted.length) throw new Error('The list of companies is not there yet.')
    const dir = path.dirname(file); const clock = deps.now ?? Date.now
    const names = [...new Set(wanted.flatMap((w) => w.symbols))]
    const first = Math.max(0, names.indexOf(last?.go_on ?? ''))
    const all = [...names.slice(first), ...names.slice(0, first)]
    const found = new Map<string, Row>(); const unasked = new Set<string>(); const odd = new Set<string>()
    for (let i = 0; i < all.length; i += most) {
      source.step(`prices, ${i} of ${all.length}`)
      try {
        // Before each request: another reader of this source can have been told no since the last one.
        const until = leftAloneUntil(dir, feed, clock())
        if (until) throw new Error(`It refused our last request and is left alone until ${until.slice(0, 16).replace('T', ' ')} UTC.`)
        for (const [symbol, row] of rows(await source.json(address(all.slice(i, i + most))))) found.set(symbol, row)
      } catch (error) {
        source.check()
        const asked = all.slice(i, i + most); const why = error instanceof Error ? error.message : String(error)
        if (ODD.test(why)) {
          for (const symbol of asked) odd.add(symbol)
          source.missed(`${why} It would not take a request for ${asked.length} of ${all.length} shares, ${asked[0]} to ${asked.at(-1)}.`)
        } else {
          if (NO.test(why)) leaveAlone(dir, feed, clock())
          if (!found.size) throw error
          for (const symbol of all.slice(i)) unasked.add(symbol)
          source.missed(`${why} ${all.length - i} of ${all.length} shares were not asked for.`)
          break
        }
      }
      if (!found.size && i + most >= most * MOST_EMPTY) break
    }
    if (!found.size) throw new Error('The answer held no price.')
    const prices: SharePrices['prices'] = {}
    for (const { listing, symbols } of wanted) {
      for (const symbol of symbols) {
        const row = found.get(symbol); const fits = row && gateRow(row, listing, now, MOST_DAYS)
        if (!fits || !fits.ok) continue
        const scale = fits.price / row.last
        prices[listing.ticker] = { price: fits.price, at: row.asOf!, ...(row.dateOnly ? { close: true as const } : {}), ...(row.yearHigh ? { high: Math.max(row.yearHigh * scale, fits.price) } : {}) }
        break
      }
      // No answer about it this time: the price of the last read stands, with its own day.
      const before = last?.prices[listing.ticker]
      if (!prices[listing.ticker] && before && fresh(before, now) && symbols.some((s) => unasked.has(s) || odd.has(s))) prices[listing.ticker] = before
    }
    if (!Object.keys(prices).length) throw new Error('The answer held no price that fits a company.')
    return { version: 1, retrieved_at: new Date(now).toISOString(), prices, ...(unasked.size ? { go_on: [...unasked][0] } : {}) }
  },
}, { fetchJson: async (url, closing) => {
  // 404 says that none of the shares in this request is known.
  const text = await fetchText(url, closing, undefined, 20).catch((error) => { if (/HTTP 404/.test(String(error))) return 'null'; throw error })
  try { return JSON.parse(text) } catch { throw new Error(`${new URL(url).hostname} answered ${isPage(text) ? 'with a page, not with prices' : 'with a cut-off file'}.`) }
}, ...deps })
export type SharePriceReader = ReturnType<typeof createSharePrices>

/** Two prices of about the same moment: two closes of one day, or two of one day within two hours of each other. */
export const sameMoment = (a: { at: string; close?: boolean }, b: { at: string; close?: boolean }): boolean =>
  a.at.slice(0, 10) === b.at.slice(0, 10) && (!!a.close && !!b.close || Math.abs(Date.parse(a.at) - Date.parse(b.at)) <= 2 * HOUR)
/** Farther apart than this, in percent, two prices of one moment prove neither. */
export const PRICES_AGREE_PCT = 5

export interface NewestPrice extends SharePrice { from: PriceFeed; other?: SharePrice & { from: PriceFeed; agrees: boolean } }
/** One company's newest price of the two sources, and what the other one says about the same moment. CNBC's on a day both have. */
export function newestPrice(ticker: string, feeds: Partial<Record<PriceFeed, SharePrices | null>>, now: number): NewestPrice | null {
  const [first, second] = (['cnbc', 'yahoo'] as const).flatMap((from) => { const p = feeds[from]?.prices[ticker]; return p && fresh(p, now) ? [{ ...p, from }] : [] })
    .sort((a, b) => b.at.slice(0, 10).localeCompare(a.at.slice(0, 10)))
  if (!first) return null
  return { ...first, ...(second && sameMoment(first, second) ? { other: { ...second, agrees: Math.abs(second.price / first.price - 1) * 100 <= PRICES_AGREE_PCT } } : {}) }
}
