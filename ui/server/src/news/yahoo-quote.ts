import { NEWS, STATE_DIR } from '../config'
import type { CnbcRow } from './cnbc-quote'
import { gateRow, listingCountry, type QuoteSubject } from './equity-quote'
import { leaveAlone, leftAloneUntil } from './left-alone'
import { directorySuffixes, directoryTickerIdentityKey, normTicker } from './symbology'

// Yahoo's price list, beside CNBC's: free, no key, up to twenty shares in one request, in every market.
//
// Yahoo's terms do not allow programs to collect its data. The owner was told that and wants it for our own internal use
// (2026-12-31), under one rule: it is used only while it answers normally. It is asked under a plain name of our own, and
// where it says no, that is the answer: no browser's name, no cookies, no other way in, and it is left alone (left-alone.ts).
// It has refused this kind of request before (cnbc-quote.ts says how), so a gap here is expected and is shown as one.

export const YAHOO_PER_REQUEST = 20
export const PLAIN_NAME = 'company-data-reader/1.0'
export const buildYahooUrl = (symbols: string[]): string =>
  `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${symbols.map(encodeURIComponent).join(',')}&range=1d&interval=1d`

export type YahooRow = Pick<CnbcRow, 'symbol' | 'last' | 'currency' | 'name' | 'asOf' | 'dateOnly' | 'exchange' | 'yearHigh'>
/** The shares in an answer, by Yahoo's symbol. `dateOnly` says, as for CNBC, that the price is a finished session's close:
 *  its time is not inside the trading hours that Yahoo gives with it. */
export function parseYahooRows(json: unknown): Map<string, YahooRow> {
  const out = new Map<string, YahooRow>()
  const list = (json as any)?.spark?.result
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  const amount = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
  for (const found of Array.isArray(list) ? list : []) {
    const meta = found?.response?.[0]?.meta
    const symbol = text(meta?.symbol)?.toUpperCase(); const last = amount(meta?.regularMarketPrice); const at = amount(meta?.regularMarketTime)
    if (!symbol || last === null) continue
    const { start, end } = meta.currentTradingPeriod?.regular ?? {}
    out.set(symbol, { symbol, last, currency: text(meta.currency), name: text(meta.longName) ?? text(meta.shortName), exchange: text(meta.fullExchangeName) ?? text(meta.exchangeName),
      asOf: at === null ? null : new Date(at * 1000).toISOString(), dateOnly: at !== null && typeof start === 'number' && typeof end === 'number' && (at < start || at >= end), yearHigh: amount(meta.fiftyTwoWeekHigh) })
  }
  return out
}

/** Countries with two markets under two suffixes. The name of the exchange can say which one it is. */
const MARKETS: Record<string, [name: RegExp, suffix: string][]> = {
  IN: [[/bse|bombay/i, 'BO'], [/nse|national/i, 'NS']], KR: [[/kosdaq/i, 'KQ'], [/kospi/i, 'KS']], TW: [[/tpex|taipei ex/i, 'TWO'], [/twse|taiwan stock/i, 'TW']],
  CN: [[/shenzhen/i, 'SZ'], [/shanghai/i, 'SS']], CA: [[/venture|tsxv/i, 'V'], [/toronto|tsx/i, 'TO']], AE: [[/abu dhabi|adx/i, 'AD'], [/dubai|dfm/i, 'DU']],
}
/** How Yahoo writes a listing, the likeliest first. A US share stands alone (BRK-B), all others carry their market. */
export function yahooSymbols(listing: QuoteSubject): string[] {
  const ticker = String(listing.ticker ?? '').trim().toUpperCase().replace(/\s+/g, '-')
  const country = listingCountry(listing.exchange, listing.currency)
  if (!country || !/^[A-Z0-9][A-Z0-9.-]*$/.test(ticker)) return []
  if (country === 'US') return [ticker.replace('.', '-')]
  const bare = directoryTickerIdentityKey(ticker, country)
  // Hong Kong's numbers are written with none, one or more noughts in front. Yahoo writes four digits.
  if (country === 'HK') return [`${bare.replace(/^0+/, '').padStart(4, '0')}.HK`]
  if (bare !== normTicker(ticker)) return [ticker] // it carries its market already
  const [main, ...others] = directorySuffixes(country)
  if (!main) return []
  const named = MARKETS[country]?.find(([name]) => name.test(listing.exchange ?? ''))?.[1]
  const base = ticker.replace('.', '-')
  return (named ? [named] : MARKETS[country] ? [main, ...others].slice(0, 2) : [main]).map((suffix) => `${base}.${suffix}`)
}

// ---- one listing at a time, for market-price.ts ----

/** An answer to a request that is no answer: any refusal, and a page where prices should be, such as one that asks for consent.
 *  404 only says that none of the shares in the request is known. */
export const isNo = (status: number) => status >= 400 && status < 500 && status !== 404
const KEPT_MS = 15 * 60_000
/** What each way of asking has answered lately, so that a page somebody reloads does not ask again. */
const answers = new WeakMap<typeof fetch, Map<string, { at: number; row: YahooRow | null }>>()

export interface YahooQuote { price: number; symbol: string; name: string | null; exchange: string | null; as_of: string; as_of_is_close: boolean; retrieved_at: string }
/** A price that fits this listing by currency, name, age and scale, or null: not there, not this company, or no answer. An
 *  earlier answer never stands in for one that does not come. */
export async function yahooQuote(listing: QuoteSubject, deps: { fetchFn?: typeof fetch; now?: () => Date; maxAgeDays?: number; stateDir?: string } = {}): Promise<YahooQuote | null> {
  const ask = deps.fetchFn ?? fetch; const now = (deps.now ?? (() => new Date()))().getTime(); const dir = deps.stateDir ?? STATE_DIR
  const kept = answers.get(ask) ?? new Map<string, { at: number; row: YahooRow | null }>(); answers.set(ask, kept)
  const lately = (symbol: string) => { const answer = kept.get(symbol); return answer && now - answer.at <= KEPT_MS ? answer : undefined }
  const symbols = yahooSymbols(listing)
  const wanted = symbols.filter((s) => !lately(s))
  if (wanted.length && !leftAloneUntil(dir, 'yahoo', now)) {
    try {
      const response = await ask(buildYahooUrl(wanted), { headers: { 'User-Agent': PLAIN_NAME, Accept: 'application/json' }, signal: AbortSignal.timeout(5000) })
      const text = await response.text(); let json: unknown = null; let page = false
      try { json = JSON.parse(text) } catch { page = response.ok }
      if (page || isNo(response.status)) leaveAlone(dir, 'yahoo', now)
      else if (response.ok || response.status === 404) { const rows = parseYahooRows(json); for (const s of wanted) kept.set(s, { at: now, row: rows.get(s) ?? null }) }
    } catch { /* No answer this time. There is a price from the other source, or none. */ }
  }
  for (const s of symbols) {
    const answer = lately(s); const row = answer?.row
    const fits = row && gateRow(row, listing, now, deps.maxAgeDays ?? NEWS.quoteMaxAgeDays)
    if (fits && fits.ok) return { price: fits.price, symbol: s, name: row.name, exchange: row.exchange, as_of: row.asOf!, as_of_is_close: row.dateOnly, retrieved_at: new Date(answer!.at).toISOString() }
  }
  return null
}
