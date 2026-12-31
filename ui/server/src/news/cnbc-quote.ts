// The shared CNBC restQuote transport — ONE keyless quote lane, used by both market-data consumers:
// the commodity pulse (news/commodity-pulse.ts, futures symbols like @GC.1) and the equity quote lane
// (news/equity-quote.ts, listed shares like AMZN / HCG-IN / NHY-NO). It exists so the URL shape, the name we
// ask under, what counts as a refusal, the comma-thousands number parsing and the fetch hygiene live in exactly
// ONE place instead of being copy-pasted per consumer (CLAUDE.md §2 — reuse before adding).
//
// CNBC refuses a plain name now and then (2026-07-11: the same batch address answered 200 to a browser's name
// and 403 to a plain one minutes apart). It is asked under a plain name all the same (the owner, 2026-12-31),
// and a refusal is its answer: `askCnbc` below. Prices can be missing or old for that reason, and are shown so.
//
// Why CNBC (live-verified 2026-07-11 for futures, 2026-07-23 for equities): stooq's CSV quote endpoint
// 404s for every symbol and its history endpoint sits behind a JavaScript proof-of-work wall; Yahoo's v8
// chart API (query1 AND query2) fingerprints the TLS client and 429s every Node HTTP stack — undici
// fetch, node:https, cookie bootstrap, any UA — while letting curl through, so a Node server can never
// rely on it. CNBC's restQuote answers keylessly from Node, batches every symbol in ONE call, and covers
// equities worldwide (US, NSE India, Oslo, LSE, HK, Tokyo …) alongside futures.
//
// Security posture: the HOST is hardcoded here and is never configurable. Callers supply SYMBOLS only.
//
// The same provider also serves a year of daily closes per symbol (ts-api.cnbc.com, below). Both hosts are
// pinned here for the same reason.
//
// Honest absence is the contract throughout: a row CNBC cannot price (an unknown symbol, a dead futures
// contract) yields NO entry rather than a faked or zero price (CLAUDE.md §3).

import { STATE_DIR } from '../config'
import { isNo, isPage, leaveAlone, leftAloneUntil, PLAIN_NAME } from './left-alone'

// The only two hosts this module ever talks to: the quote service and the chart service.
const CNBC_HOST = 'https://quote.cnbc.com'
const CNBC_CHART_HOST = 'https://ts-api.cnbc.com'

export interface CnbcDeps { fetchFn?: typeof fetch; now?: () => Date; stateDir?: string }
/**
 * Ask one of the two services and give back its JSON, or null for no answer. A refusal, or a page where JSON
 * should be, is not asked about again: that service is left alone for an hour, by every caller and across a
 * restart (left-alone.ts). A failure that is no refusal is tried once more. Aborts on `timeoutMs`, never throws.
 */
export async function askCnbc(url: string, timeoutMs: number, deps: CnbcDeps = {}): Promise<unknown> {
  const { fetchFn = fetch, now = () => new Date(), stateDir = STATE_DIR } = deps
  const service = new URL(url).origin === CNBC_CHART_HOST ? 'cnbc-charts' : 'cnbc'
  for (let attempt = 1; attempt <= 2; attempt++) {
    const nowMs = now().getTime()
    if (leftAloneUntil(stateDir, service, nowMs)) return null
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetchFn(url, { headers: { 'user-agent': PLAIN_NAME, accept: '*/*' }, signal: ctrl.signal })
      if (res.status === 400 || res.status === 404) return null // about these symbols: asking again changes nothing
      const text = res.ok ? await res.text() : ''
      try { if (res.ok) return JSON.parse(text) } catch { /* a page or a mishap */ }
      if (isNo(res.status) || isPage(text)) { leaveAlone(stateDir, service, nowMs); return null }
      throw new Error(`no data, HTTP ${res.status}`)
    } catch {
      if (attempt === 1) await new Promise((r) => setTimeout(r, 500))
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}

/**
 * CNBC quote REST service: ONE batch call for every symbol, pipe-joined then URL-encoded (verified live
 * from Node — keyless, no TLS fingerprinting). A bogus symbol mixed into a good batch is tolerated: it
 * comes back as an un-priced row and is simply dropped by the parser. The host is hardcoded.
 */
export function buildCnbcQuoteUrl(symbols: string[]): string {
  return `${CNBC_HOST}/quote-html-webservice/restQuote/symbolType/symbol?symbols=${encodeURIComponent(symbols.join('|'))}&requestMethod=itv&noform=1&partnerId=2&fund=1&output=json`
}

/** Every field either consumer needs off a CNBC row. Absent/unusable values are null, never guessed. */
export interface CnbcRow {
  symbol: string
  last: number
  prevClose: number | null
  /** `last_time` normalized to ISO UTC, or null when CNBC sent nothing parseable. */
  asOf: string | null
  /**
   * True when `last_time` was a BARE date ("2026-07-22") rather than a full timestamp
   * ("2026-07-23T09:52:29.000+0500"). CNBC uses the bare form for a settled session, so this is the
   * difference between "trading now" and "that day's close" — a caller must not print a bare date as an
   * intraday time (CLAUDE.md §5: a figure carries the date it is actually as-of).
   */
  dateOnly: boolean
  name: string | null
  /**
   * `currencyCode` VERBATIM — deliberately not upper-cased. The case is load-bearing: some venues
   * signal a minor unit by case alone ("GBp" is pence, "GBP" is pounds — a factor of 100). Upper-casing
   * here would silently destroy that distinction and hand the caller a price 100x too large, so
   * normalisation is left to whoever knows the unit rules.
   */
  currency: string | null
  exchange: string | null
  /** `curmktstatus` — REG_MKT / PRE_MKT / POST_MKT / CLOSED and similar. Verbatim, never interpreted here. */
  marketStatus: string | null
  /** CNBC's own `realTime` flag ("true"/"false") — false means an exchange-delayed feed. */
  realTime: boolean | null
  /** The highest price of the past 52 weeks, where CNBC gives one. */
  yearHigh?: number | null
  /** Futures only: the latest official settlement and the date it belongs to. */
  settlePrice: number | null
  settleDate: string | null
  /** Futures only: the contract's expiry date, which says how far apart two contracts are. */
  expirationDate: string | null
  /**
   * True when the quote belongs to a session the exchange has already settled. It matters because CNBC
   * moves `previous_day_closing` on to THAT session's settlement the moment it is published: from then
   * until the next session opens, last ÷ previous_day_closing compares the close with itself and reads
   * 0.00% however far the market moved that day (seen live 2026-12-29: cocoa, coffee and corn all read
   * 0.00% on a day they fell 1–2%). A caller needs the close BEFORE it for a real move.
   */
  settled: boolean
}

/** CNBC sends numbers as STRINGS with comma thousands separators ("4,128.90"). Null unless finite. */
function num(v: unknown): number | null {
  if (v == null) return null
  const s = String(v).replace(/,/g, '').trim()
  if (!s) return null
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : null
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const isoDay = (v: unknown): string | null => { const s = str(v); return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null }

// US futures settle by mid-afternoon and the next session opens at 18:00 exchange time or later, so on the
// settlement date itself the hour tells the two sessions apart. `last_time` is read in its own local form
// ("2026-10-01T18:41:09.000-0400") on purpose: normalized to UTC it would land on the wrong calendar day.
const NEXT_SESSION_HOUR = 18
function sessionSettled(rawTime: string | null, settleDate: string | null): boolean {
  if (!rawTime || !settleDate) return false
  const day = rawTime.slice(0, 10)
  if (day !== settleDate) return day < settleDate
  const hour = /T(\d{2}):/.exec(rawTime)
  return !hour || Number(hour[1]) < NEXT_SESSION_HOUR
}

/**
 * Parse a CNBC restQuote batch response into a symbol → row map, carrying every field the callers need.
 *
 * Rows live under FormattedQuoteResult.FormattedQuote (an array, or a bare object for a single symbol).
 * A row whose `last` is missing or non-numeric gets NO entry — that covers both an unknown equity ticker
 * (CNBC answers with `code: 1`/`code: 3` and no price) and a dead futures contract (@ALI.1 "Aluminium
 * COMEX Nov'20"). The caller then omits that subject entirely: honest absence, never a faked number.
 *
 * `change_pct` is deliberately NOT read from CNBC — callers recompute it from last/prevClose so the
 * displayed move always reconciles with the two prices shown beside it (CLAUDE.md §15).
 */
export function parseCnbcRows(json: unknown): Map<string, CnbcRow> {
  const out = new Map<string, CnbcRow>()
  const raw = (json as any)?.FormattedQuoteResult?.FormattedQuote
  const rows: any[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : []
  for (const r of rows) {
    const symbol = typeof r?.symbol === 'string' ? r.symbol.trim().toUpperCase() : ''
    const last = num(r?.last)
    if (!symbol || last === null) continue
    const rawTime = str(r?.last_time)
    const t = rawTime ? Date.parse(rawTime) : NaN
    const rt = str(r?.realTime)
    out.set(symbol, {
      symbol,
      last,
      prevClose: num(r?.previous_day_closing),
      asOf: Number.isFinite(t) ? new Date(t).toISOString() : null,
      dateOnly: !!rawTime && /^\d{4}-\d{2}-\d{2}$/.test(rawTime),
      name: str(r?.name),
      currency: str(r?.currencyCode), // verbatim — see the field doc; case carries the minor unit
      exchange: str(r?.exchange),
      marketStatus: str(r?.curmktstatus)?.toUpperCase() ?? null,
      realTime: rt === null ? null : rt.toLowerCase() === 'true',
      yearHigh: num(r?.FundamentalData?.yrhiprice ?? r?.yrhiprice),
      settlePrice: num(r?.settlePrice),
      settleDate: isoDay(r?.settleDate),
      expirationDate: isoDay(r?.expiration_date),
      settled: sessionSettled(rawTime, isoDay(r?.settleDate)),
    })
  }
  return out
}

/** One year of daily closes for one symbol. The host is hardcoded; callers supply the symbol only. */
export function buildCnbcYearChartUrl(symbol: string): string {
  return `${CNBC_CHART_HOST}/harmony/app/charts/1Y.json?symbol=${encodeURIComponent(symbol)}`
}

export interface CnbcBar { date: string; close: number }

/**
 * Parse a chart response into dated closes, oldest first. Bars live under barData.priceBars; `close` is a
 * string and `tradeTime` is "YYYYMMDDhhmmss". CNBC writes a large negative number where it has no price,
 * so anything not above zero is dropped, and a repeated date keeps its last bar.
 */
export function parseCnbcBars(json: unknown): CnbcBar[] {
  const raw = (json as any)?.barData?.priceBars
  if (!Array.isArray(raw)) return []
  const byDate = new Map<string, number>()
  for (const b of raw) {
    const day = /^(\d{4})(\d{2})(\d{2})/.exec(String(b?.tradeTime ?? ''))
    const close = num(b?.close)
    if (day && close !== null && close > 0) byDate.set(`${day[1]}-${day[2]}-${day[3]}`, close)
  }
  return [...byDate].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, close]) => ({ date, close }))
}

/**
 * Fetch a CNBC batch and return the parsed rows, or null when the WHOLE call failed (network, HTTP error, a
 * refusal, or a 200 carrying nothing usable — a shape change). Null means "keep whatever you had and report
 * stale"; an empty-but-non-null map cannot happen, so a caller never mistakes a refused request for "every
 * symbol is gone".
 */
export async function fetchCnbcRows(symbols: string[], timeoutMs: number, deps: CnbcDeps = {}): Promise<Map<string, CnbcRow> | null> {
  if (!symbols.length) return null
  const rows = parseCnbcRows(await askCnbc(buildCnbcQuoteUrl(symbols), timeoutMs, deps))
  return rows.size ? rows : null
}
