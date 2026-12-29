// The commodity PULSE — a per-subject structured snapshot behind /api/swarm/pulse, for any swarm whose
// manifest declares `wire.pulse` (today: the commodity swarm's 12 subjects). Why it exists: the wire
// shows a commodity's NEWS, but a reader also wants what a commodity desk checks first — where the price
// is and how it has moved today and over a year, whether supply is tight or plentiful (what the market pays
// for delivery now against a year out), and which way the big funds lean (weekly CFTC COT managed-money net
// length, against its own last three years) — plus the next scheduled report and the engine's own last
// verdict. All of it is plain keyless HTTP + date math: CNBC's quote service for prices (ONE batch call for
// every contract), its chart service for a year of closes (one call per subject, a few times a day), the
// CFTC Socrata API for COT, the recurring-reports line of COMMODITY_PROFILES.md for the calendar, and the
// run folder's decision_record.json for the verdict. ZERO LLM spend, and
// honest absence throughout: a field that can't be fetched or derived is OMITTED, never faked (§3).
//
// Why CNBC (live-verified 2026-07-11): stooq's CSV quote endpoint 404s for every symbol and its history
// endpoint sits behind a JavaScript proof-of-work wall; Yahoo's v8 chart API (query1 AND query2)
// fingerprints the TLS client and 429s every Node HTTP stack — undici fetch, node:https, cookie
// bootstrap, any UA — while letting curl through, so a Node server can never rely on it. CNBC's
// restQuote answers keylessly from Node, batches all symbols in one call, and each row carries the
// front-month contract label (e.g. "Gold COMEX (Aug'26)") as a bonus.
//
// Caching: prices, COT and the year of closes refresh independently on their own TTLs
// (NEWS.pulsePriceTtlMin / pulseCotTtlHours / pulseHistoryTtlHours), with a single-flight guard so concurrent requests share one fetch, and the last
// good snapshot persisted under STATE_DIR so a restart doesn't open with an empty pulse. On a fetch
// failure the previous data for that half is kept and the snapshot says `stale: true`. Reports and
// verdicts are recomputed every call (pure local reads, cheap). UI calls never throw; the headless
// research refresh fails when it cannot preserve the exact price snapshot needed at decision time.
//
// Security posture: the HOSTS are hardcoded (quote.cnbc.com and ts-api.cnbc.com in cnbc-quote.ts,
// publicreporting.cftc.gov here).
// The config file (frameworks/commodity/pulse_sources.json, path declared by the swarm manifest's
// `wire.pulse`) supplies only SYMBOLS / contract codes / units — any config value containing '://'
// is ignored, so a poisoned config can never redirect the fetch. Verified live by scripts/verify-pulse.ts.

import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { NEWS, STATE_DIR, REPO_ROOT } from '../config'
import { canonicalJsonText } from '../canonical-json'
import { resolveDisplayFields } from '../ledger-corrections'
import { swarmById, runRootForSubject } from '../swarms'
import type { SwarmManifest } from '../types'
import { BROWSER_UA, buildCnbcQuoteUrl, buildCnbcYearChartUrl, parseCnbcBars, parseCnbcRows, type CnbcBar, type CnbcRow } from './cnbc-quote'

// ---- public snapshot shapes (the /api/swarm/pulse contract) ----

/**
 * `change_pct` is always last ÷ prev_close, and prev_close is always the close BEFORE the session the price
 * belongs to. `settled` says that session is over, so the move is that day's and not a live one.
 */
export interface PulsePrice {
  symbol: string; last: number; prev_close: number | null; change_pct: number | null; unit: string; as_of: string; source: 'cnbc'; label?: string
  settled: boolean
  settle_date: string | null
  /** the first session this contract was seen as the front month (null = since before we started looking) */
  contract_since: string | null
  curve?: PulseCurve
}
/**
 * What buyers pay for delivery now against the same delivery month a year out, both at one day's official
 * settlement. Paying more for now means supply is short; paying more for later means it is ample.
 */
export interface PulseCurve { state: 'tight' | 'balanced' | 'plentiful'; spread_pct: number; near: string; far: string; settle_date: string }
/** A year of front-month closes ending at the current price, thinned for drawing. */
export interface PulseTrend { points: number[]; from: string; change_pct: number }
export interface PulseCot {
  market: string; managed_money_net: number; prev_net: number | null; change: number | null; report_date: string; source: 'cftc'
  /** net position as a share of all open contracts, and where that share ranks in its own last `weeks` weeks (0–100) */
  net_share_pct: number | null
  percentile: number | null
  weeks: number
}
export interface PulseReport { name: string; cadence: string; next: string | null }
export interface PulseSubject { subject: string; group?: string; price?: PulsePrice; trend?: PulseTrend; cot?: PulseCot; reports?: PulseReport[]; verdict?: { action: string; at: string } }
export interface PulseSnapshot { swarm: string; as_of: string; stale: boolean; subjects: Record<string, PulseSubject> }

// Injectable seams for tests: a stub fetch, a frozen clock, isolated state/repo roots, and a manifest
// used INSTEAD of swarmById (so tests never depend on the live SWARM.md declaring `wire:` yet).
export interface PulseDeps {
  fetchFn?: typeof fetch
  now?: () => Date
  stateDir?: string
  repoRoot?: string
  manifest?: { id: string; wire?: { pulse?: string }; runRootTemplate?: string; placeholder?: string }
  // Headless research must prove the point-in-time price archive landed before it dispatches orbs.
  // The ordinary UI keeps best-effort persistence so a local disk problem does not break the wire.
  requirePriceHistory?: boolean
}

// ---- config (frameworks/commodity/pulse_sources.json) ----

export interface PulseSubjectSource { cnbc?: string; unit?: string; group?: string; contractsPerYear?: number; cotCode?: string }
export interface PulseSourcesConfig {
  subjects: Record<string, PulseSubjectSource>
  cotResource: string // path-only, e.g. '/resource/72hh-3qpy.json' — the host is never configurable
}

const DEFAULT_COT_RESOURCE = '/resource/72hh-3qpy.json'

/**
 * Load + sanitize the pulse source config. Symbols/codes/units only: any value containing '://' is
 * dropped (hosts live in code, not config), CNBC symbols must look like symbols (@GC.1, @W.1 …), CFTC
 * codes must be plain alphanumerics (they are quoted into the query),
 * and the COT dataset is reduced to its `/resource/<id>.json` path against the hardcoded Socrata host.
 * Extra fields (notes, confidence flags) are tolerated and ignored. Null on any read/parse problem.
 */
export function loadPulseConfig(file: string): PulseSourcesConfig | null {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!j || typeof j !== 'object' || !j.subjects || typeof j.subjects !== 'object') return null
    const safe = (v: unknown) => (typeof v === 'string' && v.trim() && !v.includes('://') ? v.trim() : undefined)
    const subjects: Record<string, PulseSubjectSource> = {}
    for (const [k, v] of Object.entries<any>(j.subjects)) {
      const key = k.trim()
      if (!key || !v || typeof v !== 'object') continue
      const rawSym = safe(v.cnbc)
      subjects[key] = {
        cnbc: rawSym && /^[@a-z0-9.-]+$/i.test(rawSym) ? rawSym.toUpperCase() : undefined,
        unit: safe(v.unit),
        group: safe(v.group),
        contractsPerYear: Number.isInteger(v.contracts_per_year) && v.contracts_per_year >= 1 && v.contracts_per_year <= 12 ? v.contracts_per_year : undefined,
        cotCode: /^[A-Z0-9]{6}$/i.test(safe(v.cot_code) ?? '') ? safe(v.cot_code) : undefined,
      }
    }
    if (!Object.keys(subjects).length) return null
    let cotResource = DEFAULT_COT_RESOURCE
    const ds = safe(j.cot_dataset)
    if (ds) {
      const m = /(?:^|\/)resource\/([\w-]+)\.json$/i.exec(ds)
      if (m) cotResource = `/resource/${m[1]}.json`
    }
    return { subjects, cotResource }
  } catch {
    return null
  }
}

// ---- pure parsers + URL builders (exported for tests and scripts/verify-pulse.ts) ----

export type CnbcQuote = Pick<CnbcRow, 'symbol' | 'last' | 'prevClose' | 'asOf' | 'name' | 'settlePrice' | 'settleDate' | 'expirationDate' | 'settled'>

// The CNBC transport (URL shape, browser UA, comma-thousands parsing) is shared with the equity quote
// lane and lives in ONE place — news/cnbc-quote.ts. Re-exported here so this module's own public surface
// (and its tests, and scripts/verify-pulse.ts) is unchanged.
export { buildCnbcQuoteUrl } from './cnbc-quote'

/** CFTC Socrata pull: the named contracts' weekly disaggregated futures rows, one call for all subjects. */
export function buildCotUrl(sinceIsoDate: string, codes: string[], resourcePath: string = DEFAULT_COT_RESOURCE): string {
  const qs = new URLSearchParams({
    $where: `report_date_as_yyyy_mm_dd > '${sinceIsoDate}' AND cftc_contract_market_code in(${codes.map((c) => `'${c}'`).join(',')})`,
    $select: 'market_and_exchange_names,cftc_contract_market_code,report_date_as_yyyy_mm_dd,m_money_positions_long_all,m_money_positions_short_all,open_interest_all',
    $limit: '5000',
  })
  return `https://publicreporting.cftc.gov${resourcePath}?${qs.toString()}`
}

/**
 * Parse a CNBC restQuote batch response into a symbol → quote map. Rows live under
 * FormattedQuoteResult.FormattedQuote (array, or a bare object for a single symbol). Numbers arrive as
 * STRINGS with comma thousands separators ("4,128.90") → stripped and parseFloat-ed; a row whose `last`
 * is missing/non-finite gets NO entry (a dead contract like @ALI.1 "Aluminium COMEX Nov'20" — the
 * caller omits that subject's price, honest absence, never a faked number). as_of comes from
 * `last_time` (ISO with offset, e.g. "…-0400") normalized to ISO UTC; `previous_day_closing` → prev;
 * `name` carries the front-month contract label. change_pct is deliberately NOT read from CNBC — the
 * caller recomputes it from last/prev so the math is always internally consistent (§15).
 *
 * The parsing itself is the shared one (cnbc-quote.parseCnbcRows); this narrows it to the fields a
 * commodity subject uses. The narrowing is deliberate and load-bearing: the pulse snapshot shape is a
 * published contract, so the extra equity fields (currency, exchange, market status) must NOT leak into
 * it just because the shared parser now reads them.
 */
export function parseCnbcQuotes(json: unknown): Map<string, CnbcQuote> {
  const out = new Map<string, CnbcQuote>()
  for (const [symbol, r] of parseCnbcRows(json)) {
    out.set(symbol, {
      symbol: r.symbol, last: r.last, prevClose: r.prevClose, asOf: r.asOf, name: r.name,
      settlePrice: r.settlePrice, settleDate: r.settleDate, expirationDate: r.expirationDate, settled: r.settled,
    })
  }
  return out
}

const COT_HISTORY_DAYS = 3 * 365 + 7
const COT_MIN_WEEKS = 100 // fewer than about two years of weeks cannot say what is normal for this market
const COT_MAX_AGE_DAYS = 28 // weekly report; older than this and the contract is no longer reported

/**
 * Reduce the raw Socrata rows to ONE subject's COT read, matched on the exact CFTC contract code. Net =
 * managed-money long − short; prev/change come from the same contract's prior report. The rank compares the
 * net position's share of all open contracts (so growth of the market itself does not read as a bigger bet)
 * with every weekly report in the window. A contract the CFTC has stopped reporting yields null.
 */
export function parseCotRows(json: unknown, code: string, now: Date): PulseCot | null {
  if (!Array.isArray(json)) return null
  const byDate = new Map<string, { date: string; market: string; net: number; share: number | null }>()
  for (const r of json as any[]) {
    if (!code || r?.cftc_contract_market_code !== code) continue
    const date = String(r?.report_date_as_yyyy_mm_dd ?? '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const long = Number(r?.m_money_positions_long_all)
    const short = Number(r?.m_money_positions_short_all)
    if (!Number.isFinite(long) || !Number.isFinite(short)) continue
    const open = Number(r?.open_interest_all)
    const net = long - short
    byDate.set(date, { date, market: String(r?.market_and_exchange_names ?? '').trim(), net, share: open > 0 ? (net / open) * 100 : null })
  }
  const rows = [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
  const [latest, prev] = rows
  if (!latest || now.getTime() - Date.parse(latest.date) > COT_MAX_AGE_DAYS * 86_400_000) return null
  const shares = rows.map((r) => r.share).filter((v): v is number => v !== null)
  const ranked = latest.share !== null && shares.length >= COT_MIN_WEEKS
  return {
    market: latest.market,
    managed_money_net: latest.net,
    prev_net: prev ? prev.net : null,
    change: prev ? latest.net - prev.net : null,
    report_date: latest.date,
    source: 'cftc',
    net_share_pct: latest.share === null ? null : round2(latest.share),
    percentile: ranked ? Math.round((shares.filter((v) => v <= latest.share!).length / shares.length) * 100) : null,
    weeks: shares.length,
  }
}

/** The session a quote belongs to, or (between sessions) the first day the next one can carry. */
function sessionDate(q: CnbcQuote): string | null {
  if (!q.settleDate || q.settled) return q.settleDate
  return new Date(Date.parse(q.settleDate) + 86_400_000).toISOString().slice(0, 10)
}

const daysBetween = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

/** The symbols around the contract one year out: '@CL.1' with 12 a year → @CL.12, @CL.13, @CL.14. */
export function yearOutSymbols(front: string, contractsPerYear: number): string[] {
  const m = /^(.*\.)1$/.exec(front)
  return m ? [0, 1, 2].map((i) => `${m[1]}${contractsPerYear + i}`) : []
}

const CURVE_BAND_PCT = 2 // a gap smaller than this over a year is too small to call either way

/**
 * The tight-or-plentiful read. The far contract must expire a year after the front one, give or take three
 * weeks: that is the same delivery month, so a harvest or a heating season cannot masquerade as a shortage.
 * Both prices are official settlements of the SAME day — far contracts trade rarely, and their last trade can
 * be days old. Anything short of that is null, never a guess.
 */
export function readCurve(front: CnbcQuote, candidates: (CnbcQuote | undefined)[]): PulseCurve | undefined {
  if (!front.settlePrice || !front.settleDate || !front.expirationDate) return undefined
  const [far] = candidates
    .filter((q): q is CnbcQuote => !!q?.settlePrice && !!q.expirationDate && q.settleDate === front.settleDate)
    .map((q) => ({ q, off: Math.abs(daysBetween(front.expirationDate!, q.expirationDate!) - 365) }))
    .filter((c) => c.off <= 21)
    .sort((a, b) => a.off - b.off)
  if (!far) return undefined
  const spread = round2((front.settlePrice / far.q.settlePrice! - 1) * 100)
  return {
    state: spread >= CURVE_BAND_PCT ? 'tight' : spread <= -CURVE_BAND_PCT ? 'plentiful' : 'balanced',
    spread_pct: spread, near: front.name ?? front.symbol, far: far.q.name ?? far.q.symbol, settle_date: front.settleDate,
  }
}

/** No trading day is missing between two closes: nothing but a weekend lies between them. */
function onlyWeekendBetween(a: string, b: string): boolean {
  for (let d = Date.parse(a) + 86_400_000; d < Date.parse(b); d += 86_400_000) {
    if (new Date(d).getUTCDay() % 6 !== 0) return false
  }
  return true
}

/**
 * Fill in the move of a session that is already over, from the close before it. Withheld (never shown as
 * zero) when that close is missing or belongs to the previous contract: on the day the front month changes,
 * the step between two contracts is not a price move. Closes read before this session ended (or kept because
 * the chart service failed) may stop a day short, and then two days would pass for one. So a gap longer than a
 * weekend counts only when the closes run up to this session itself, which shows the market was shut.
 */
export function withSettledMove(price: PulsePrice, bars: CnbcBar[] | undefined): PulsePrice {
  if (!price.settled || price.prev_close !== null || !price.settle_date || !bars) return price
  const before = bars.filter((b) => b.date < price.settle_date!).at(-1)
  if (!before || daysBetween(before.date, price.settle_date) > 7) return price
  if (!onlyWeekendBetween(before.date, price.settle_date) && !bars.some((b) => b.date === price.settle_date)) return price
  if (price.contract_since && before.date < price.contract_since) return price
  return { ...price, prev_close: before.close, change_pct: round2((price.last / before.close - 1) * 100) }
}

const TREND_POINTS = 60

/** The year's line and move, or undefined when the closes do not cover a year or do not fit the price. */
export function readTrend(price: PulsePrice, bars: CnbcBar[] | undefined): PulseTrend | undefined {
  if (!bars?.length) return undefined
  const day = price.as_of.slice(0, 10)
  const first = bars[0]
  const latest = bars.at(-1)!
  if (daysBetween(first.date, day) < 350 || daysBetween(latest.date, day) > 10) return undefined
  if (Math.abs(price.last / latest.close - 1) > 0.25) return undefined // another unit or another contract
  const closes = [...bars.filter((b) => b.date < day).map((b) => b.close), price.last]
  const step = Math.max(1, (closes.length - 1) / (TREND_POINTS - 1))
  const points: number[] = []
  for (let i = 0; i < closes.length - 1; i += step) points.push(closes[Math.floor(i)])
  points.push(price.last)
  return { points, from: first.date, change_pct: round2((price.last / first.close - 1) * 100) }
}

// Weekday detection for the recurring-reports parser. Full names match as a prefix (so 'Fridays'
// counts); abbreviations need both word boundaries (so 'monthly'/'monsoon' never read as Monday).
const WEEKDAY_PATTERNS: { dow: number; re: RegExp }[] = [
  { dow: 1, re: /\bmonday|\bmon\b/i },
  { dow: 2, re: /\btuesday|\btues?\b/i },
  { dow: 3, re: /\bwednesday|\bwed\b/i },
  { dow: 4, re: /\bthursday|\bthur?s?\b/i },
  { dow: 5, re: /\bfriday|\bfri\b/i },
  { dow: 6, re: /\bsaturday|\bsat\b/i },
  { dow: 0, re: /\bsunday|\bsun\b/i },
]

function nextWeekdayIso(now: Date, dow: number): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  let delta = (dow - d.getUTCDay() + 7) % 7
  if (delta === 0) delta = 7 // "next", strictly after now — never today
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

/**
 * Parse a profile section's `**Recurring reports (catalysts):**` line into scheduled reports. The ONLY
 * dates ever produced are weekday-derivable ones (an entry naming a weekday, or 'COT' → the CFTC's
 * Friday release): next = the next such weekday strictly AFTER `now`. A cadence word without a
 * derivable day (monthly WASDE, quarterly grindings…) yields that cadence with next=null; anything
 * else is cadence 'scheduled' with next=null. Never invents a date (§17 bans undated "soon").
 * Accepts either a full `## <SUBJECT>` section or the bare entries text (tests pass entries directly).
 */
export function nextReports(sectionText: string, now: Date): PulseReport[] {
  const text = String(sectionText || '')
  let entriesText = text
  const marker = /\*\*Recurring reports[^*]*:\*\*/i.exec(text)
  if (marker) {
    // the entries start on the marker's own line and may wrap; stop at a blank line or the next block
    const buf: string[] = []
    for (const raw of text.slice(marker.index + marker[0].length).split('\n')) {
      const t = raw.trim()
      if (!t) { if (buf.length) break; else continue }
      if (/^(##|---|\*\*)/.test(t)) break
      buf.push(t)
    }
    entriesText = buf.join(' ')
  }
  const out: PulseReport[] = []
  for (const rawEntry of entriesText.split(';')) {
    const name = rawEntry.replace(/\s+/g, ' ').replace(/\.\s*$/, '').trim()
    if (!name) continue
    const wd = WEEKDAY_PATTERNS.find((w) => w.re.test(name))
    // 'COT' implies the CFTC's Friday release. Case-SENSITIVE \bCOT\b so 'cotton' can never match
    // (and 'COTTON' can't either — no word boundary after the third letter).
    const isCot = /\bCOT\b/.test(name) || /commitments?\s+of\s+traders/i.test(name)
    if (wd || isCot) {
      out.push({ name, cadence: 'weekly', next: nextWeekdayIso(now, wd ? wd.dow : 5) })
      continue
    }
    if (/\bbi-?weekly\b|\bfortnightly\b/i.test(name)) { out.push({ name, cadence: 'fortnightly', next: null }); continue }
    const cadence = /\b(monthly|quarterly|annual|weekly)\b/i.exec(name)
    out.push({ name, cadence: cadence ? cadence[1].toLowerCase() : 'scheduled', next: null })
  }
  return out
}

// ---- verdict (last engine run for the subject) ----

// Reads <repoRoot>/<runRoot>/decision_record.json per frameworks/commodity/decision_record.schema.json:
// the verdict is its `action` enum (or the lower one a second look cut it to) and `decision_date`. Any problem (no run yet, bad JSON) → undefined.
function readVerdict(repoRoot: string, runRoot: string): { action: string; at: string } | undefined {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(repoRoot, runRoot, 'decision_record.json'), 'utf8'))
    // the call as it stands, after a second look cut it: the same one the subject's own page shows
    const action = resolveDisplayFields(j, { verdictField: 'action' }).decision?.trim() || null
    const at = typeof j?.decision_date === 'string' && j.decision_date.trim() ? j.decision_date.trim() : null
    return action && at ? { action, at } : undefined
  } catch {
    return undefined
  }
}

// ---- profiles (`## <SUBJECT>` sections → recurring reports) ----

function splitProfileSections(md: string): Map<string, string> {
  const out = new Map<string, string>()
  const re = /^##\s+(.+?)\s*$/gm
  let m: RegExpExecArray | null
  const marks: { name: string; start: number }[] = []
  while ((m = re.exec(md))) marks.push({ name: m[1], start: m.index + m[0].length })
  for (let i = 0; i < marks.length; i++) out.set(marks[i].name, md.slice(marks[i].start, i + 1 < marks.length ? marks[i + 1].start : md.length))
  return out
}

// ---- fetch hygiene (mirrors sources/gov-data.ts: abort timeout, one retry, never throws) ----

// Per-host UAs: the .gov endpoint wants a descriptive UA with a contact (their API etiquette); the CNBC
// call presents a browser-ish UA (BROWSER_UA, imported from the shared transport — CNBC's WAF
// intermittently 403s non-browser UAs) and the CFTC call stays descriptive.
const PULSE_UA = 'nostra-demus-screener/1.0 (ceekay@muns.io)'

async function fetchText(fetchFn: typeof fetch, url: string, timeoutMs: number, ua: string = PULSE_UA): Promise<string | null> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetchFn(url, { headers: { 'user-agent': ua, accept: '*/*' }, signal: ctrl.signal })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch {
      if (attempt === 2) return null
      await new Promise((r) => setTimeout(r, 500))
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}

// ---- cache: in-memory per swarm (single-flight) + persisted under STATE_DIR ----

interface HalfState<T> { at: number; data: Record<string, T> }
interface CacheEntry {
  price: HalfState<PulsePrice>
  cot: HalfState<PulseCot>
  history: HalfState<CnbcBar[]>
  historyInflight: Promise<void> | null
  historyTriedAt: number // the year of closes is optional, so a failing chart service must not be asked on every poll
  inflight: Promise<void> | null
}

// Keyed by swarm id + state dir: one entry per swarm in production (one STATE_DIR), while tests with
// isolated tmp state dirs can never bleed cached data into each other through the module singleton.
const memCache = new Map<string, CacheEntry>()

const persistFile = (stateDir: string) => path.join(stateDir, 'commodity-pulse.json')
let persistSequence = 0

function atomicJsonReplace(file: string, value: unknown): void {
  const dir = path.dirname(file)
  fs.mkdirSync(dir, { recursive: true })
  const temporary = path.join(dir, `.${path.basename(file)}.${process.pid}.${++persistSequence}.tmp`)
  try {
    const descriptor = fs.openSync(temporary, 'wx', 0o600)
    try {
      fs.writeFileSync(descriptor, `${JSON.stringify(value, null, 2)}\n`)
      fs.fsyncSync(descriptor)
    } finally {
      fs.closeSync(descriptor)
    }
    fs.renameSync(temporary, file)
  } finally {
    try { fs.unlinkSync(temporary) } catch { /* renamed or never created */ }
  }
}

/**
 * Keep the price half explicitly requested by a headless research preflight under a content-addressed
 * filename before the mutable warm-start file changes. Ordinary cockpit polling never calls this path,
 * so UI refreshes cannot create an unbounded archive. A research run can still recover its exact cutoff.
 */
function persistPriceHistory(stateDir: string, swarmId: string, entry: CacheEntry): void {
  if (!Number.isSafeInteger(entry.price.at) || entry.price.at <= 0) return
  const material = { swarm: swarmId, priceAt: entry.price.at, prices: entry.price.data }
  const digest = createHash('sha256').update(canonicalJsonText(material), 'utf8').digest('hex')
  const directory = path.join(
    stateDir, 'commodity-pulse-history', createHash('sha256').update(swarmId, 'utf8').digest('hex'),
  )
  const target = path.join(directory, `${entry.price.at}-${digest}.json`)
  const snapshot = { schema_version: 1, ...material, snapshot_sha256: `sha256:${digest}` }
  if (fs.existsSync(target)) {
    const existing = JSON.parse(fs.readFileSync(target, 'utf8'))
    if (canonicalJsonText(existing) !== canonicalJsonText(snapshot)) {
      throw new Error(`commodity pulse history target is not the expected immutable snapshot: ${target}`)
    }
    return
  }
  atomicJsonReplace(target, snapshot)
}

function archivePriceHistory(stateDir: string, swarmId: string, entry: CacheEntry, required: boolean): void {
  if (!required) return
  try { persistPriceHistory(stateDir, swarmId, entry) } catch (error) { if (required) throw error }
}

function loadPersisted(stateDir: string, swarmId: string): CacheEntry {
  const half = <T>(at: unknown, data: unknown): HalfState<T> =>
    ({ at: Number(at) || 0, data: data && typeof data === 'object' ? data as Record<string, T> : {} })
  const empty: CacheEntry = { price: half(0, null), cot: half(0, null), history: half(0, null), historyTriedAt: 0, historyInflight: null, inflight: null }
  try {
    const j = JSON.parse(fs.readFileSync(persistFile(stateDir), 'utf8'))
    const e = j?.[swarmId]
    if (!e || typeof e !== 'object') return empty
    // Positions saved before they carried their three-year rank were matched on a market's name, which for
    // crude oil was the wrong contract. Keep them out rather than show them until their own refresh is due.
    const ranked = Object.values<any>(e.cots ?? {}).every((c) => typeof c?.weeks === 'number')
    return { ...empty, price: half(e.priceAt, e.prices), cot: ranked ? half(e.cotAt, e.cots) : empty.cot, history: half(e.historyAt, e.histories) }
  } catch {
    return empty
  }
}

function persist(stateDir: string, swarmId: string, entry: CacheEntry, requirePriceHistory: boolean): void {
  try {
    fs.mkdirSync(stateDir, { recursive: true })
    let j: Record<string, unknown> = {}
    try { j = JSON.parse(fs.readFileSync(persistFile(stateDir), 'utf8')) || {} } catch { /* first write */ }
    j[swarmId] = {
      priceAt: entry.price.at, prices: entry.price.data, cotAt: entry.cot.at, cots: entry.cot.data,
      historyAt: entry.history.at, histories: entry.history.data,
    }
    if (requirePriceHistory) persistPriceHistory(stateDir, swarmId, entry)
    atomicJsonReplace(persistFile(stateDir), j)
  } catch (error) {
    if (requirePriceHistory) throw error
    // UI persistence is best-effort — the in-memory snapshot still serves.
  }
}

// ---- the refreshes (each replaces its half only on a successful fetch) ----

const round2 = (n: number) => Math.round(n * 100) / 100

// CNBC batches every symbol in ONE call, so the failure semantics are simple: the batch failing
// (network / HTTP / non-JSON / empty) keeps the WHOLE previous half untouched — timestamp included —
// and the snapshot reports stale:true; a symbol missing (or unusable, e.g. a dead contract) inside a
// GOOD batch is honest absence for that subject.
async function refreshPrices(entry: CacheEntry, cfg: PulseSourcesConfig, fetchFn: typeof fetch, now: () => Date, timeoutMs: number): Promise<void> {
  const wanted = Object.entries(cfg.subjects).filter(([, s]) => s.cnbc)
  const nowMs = now().getTime()
  if (!wanted.length) { entry.price = { at: nowMs, data: {} }; return } // nothing configured — absence, not failure
  const yearOut = (s: PulseSubjectSource) => (s.contractsPerYear ? yearOutSymbols(s.cnbc!, s.contractsPerYear) : [])
  const symbols = [...new Set(wanted.flatMap(([, s]) => [s.cnbc!, ...yearOut(s)]))].sort()
  const text = await fetchText(fetchFn, buildCnbcQuoteUrl(symbols), timeoutMs, BROWSER_UA)
  if (text === null) return // batch failed — keep the previous half (caller reports stale)
  let quotes: Map<string, CnbcQuote>
  try { quotes = parseCnbcQuotes(JSON.parse(text)) } catch { return } // not JSON — keep the previous half
  if (!wanted.some(([, s]) => quotes.has(s.cnbc!))) return // 200 but nothing usable (shape change / block page) — keep the previous half
  const data: Record<string, PulsePrice> = {}
  for (const [subject, src] of wanted) {
    const q = quotes.get(src.cnbc!)
    if (!q) continue // absent/unusable in a good batch (dead contract) → omit, never fake
    // Once a session settles, CNBC's previous close IS that session's settlement: comparing with it always
    // reads 0.00%. Store no move at all then; withSettledMove fills it from the close before, at read time.
    const ownSettle = q.settled && (q.prevClose === q.settlePrice || q.prevClose === q.last)
    const prev = !ownSettle && q.prevClose !== 0 ? q.prevClose : null
    const before = entry.price.data[subject]
    const curve = readCurve(q, yearOut(src).map((s) => quotes.get(s)))
    data[subject] = {
      symbol: src.cnbc!,
      last: q.last,
      prev_close: prev,
      change_pct: prev !== null ? round2(((q.last - prev) / prev) * 100) : null,
      unit: src.unit || '',
      as_of: q.asOf ?? new Date(nowMs).toISOString(),
      source: 'cnbc',
      ...(q.name ? { label: q.name } : {}), // the front-month contract label, when CNBC names it
      settled: q.settled,
      settle_date: q.settleDate,
      contract_since: !before?.label || before.label === q.name ? before?.contract_since ?? null : sessionDate(q),
      ...(curve ? { curve } : {}),
    }
  }
  entry.price = { at: nowMs, data }
}

async function refreshCot(entry: CacheEntry, cfg: PulseSourcesConfig, fetchFn: typeof fetch, now: () => Date, timeoutMs: number): Promise<void> {
  const wanted = Object.entries(cfg.subjects).filter(([, s]) => s.cotCode)
  const nowMs = now().getTime()
  if (!wanted.length) { entry.cot = { at: nowMs, data: {} }; return }
  const since = new Date(nowMs - COT_HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10)
  const text = await fetchText(fetchFn, buildCotUrl(since, wanted.map(([, s]) => s.cotCode!), cfg.cotResource), timeoutMs)
  if (text === null) return
  let rows: unknown
  try { rows = JSON.parse(text) } catch { return } // not JSON — keep the previous half
  if (!Array.isArray(rows) || !rows.length) return
  const data: Record<string, PulseCot> = {}
  for (const [subject, src] of wanted) {
    const cot = parseCotRows(rows, src.cotCode!, new Date(nowMs))
    if (cot) data[subject] = cot // an unmatched market is honest absence, not a failure
  }
  entry.cot = { at: nowMs, data }
}

// The cockpit gives up on a read after 15 seconds (ui/web lib/api.ts). One slow source must not cost it the
// others, so a cockpit read waits this long at most and answers with what has arrived.
const REFRESH_WAIT_MS = 12_000
const HISTORY_WAIT_MS = 3_000

const atMost = (work: Promise<void>, ms: number): Promise<void> => new Promise((done) => {
  const timer = setTimeout(done, ms)
  void work.catch(() => {}).then(() => { clearTimeout(timer); done() })
})

// One chart call per subject. A subject whose call fails keeps its last good closes; readTrend and
// withSettledMove check their dates, so an old series drops out by itself instead of misleading.
async function refreshHistory(entry: CacheEntry, cfg: PulseSourcesConfig, fetchFn: typeof fetch, now: () => Date, timeoutMs: number): Promise<void> {
  const nowMs = now().getTime()
  entry.historyTriedAt = nowMs
  const fetched = await Promise.all(Object.entries(cfg.subjects).filter(([, s]) => s.cnbc).map(async ([subject, src]) => {
    const text = await fetchText(fetchFn, buildCnbcYearChartUrl(src.cnbc!), timeoutMs, BROWSER_UA)
    if (text === null) return [subject, []] as const
    try { return [subject, parseCnbcBars(JSON.parse(text))] as const } catch { return [subject, []] as const }
  }))
  const good = fetched.filter(([, bars]) => bars.length)
  if (good.length) entry.history = { at: nowMs, data: { ...entry.history.data, ...Object.fromEntries(good) } }
}

// ---- the public entry point ----

/**
 * Build the pulse snapshot for a swarm. Returns null when the swarm doesn't exist, declares no
 * `wire.pulse`, its config is unreadable, or NEWS.pulseEnabled is off — the route treats null as
 * "this swarm has no pulse". Ordinary UI calls never throw. A headless research call with
 * `requirePriceHistory` throws when its point-in-time archive cannot be written.
 */
export async function getPulse(swarmId: string, deps: PulseDeps = {}): Promise<PulseSnapshot | null> {
  try {
    if (!NEWS.pulseEnabled) return null
    const manifest = deps.manifest ?? swarmById(swarmId)
    if (!manifest) return null
    const pulseRel = manifest.wire?.pulse
    // repo-relative paths only — an absolute or parent-escaping path in a manifest is refused
    if (!pulseRel || path.isAbsolute(pulseRel) || pulseRel.split(/[\\/]/).includes('..')) return null

    const repoRoot = deps.repoRoot ?? REPO_ROOT
    const stateDir = deps.stateDir ?? STATE_DIR
    const now = deps.now ?? (() => new Date())
    const fetchFn = deps.fetchFn ?? fetch
    const cfg = loadPulseConfig(path.join(repoRoot, pulseRel))
    if (!cfg) return null

    const key = `${manifest.id}::${stateDir}`
    let entry = memCache.get(key)
    if (!entry) { entry = loadPersisted(stateDir, manifest.id); memCache.set(key, entry) }

    const nowMs = now().getTime()
    const priceTtlMs = NEWS.pulsePriceTtlMin * 60_000
    const cotTtlMs = NEWS.pulseCotTtlHours * 3_600_000
    const priceStale = nowMs - entry.price.at > priceTtlMs
    const cotStale = nowMs - entry.cot.at > cotTtlMs
    // A headless research call needs the price alone, so it never waits on the year of closes.
    const historyDue = !deps.requirePriceHistory && nowMs - entry.history.at > NEWS.pulseHistoryTtlHours * 3_600_000
      && nowMs - entry.historyTriedAt > priceTtlMs
    // The year of closes is optional, so it gets a moment and no more: a chart service that hangs must not hold
    // back prices that are ready. A late answer is kept for the next call.
    if (historyDue && !entry.historyInflight) {
      const e = entry
      e.historyInflight = refreshHistory(e, cfg, fetchFn, now, NEWS.pulseTimeoutMs)
        .then(() => persist(stateDir, manifest.id, e, false))
        .catch(() => {})
        .finally(() => { e.historyInflight = null })
    }
    const historyMoment = entry.historyInflight && !deps.requirePriceHistory ? atMost(entry.historyInflight, HISTORY_WAIT_MS) : null
    if (priceStale || cotStale) {
      // single-flight: concurrent calls share ONE refresh; each stale half refetches independently
      if (!entry.inflight) {
        const e = entry
        const tasks: Promise<void>[] = []
        if (priceStale) tasks.push(refreshPrices(e, cfg, fetchFn, now, NEWS.pulseTimeoutMs))
        if (cotStale) tasks.push(refreshCot(e, cfg, fetchFn, now, NEWS.pulseTimeoutMs))
        e.inflight = Promise.all(tasks)
          .then(() => persist(stateDir, manifest.id, e, deps.requirePriceHistory === true))
          .catch((error) => { if (deps.requirePriceHistory) throw error })
          .finally(() => { e.inflight = null })
      }
      await (deps.requirePriceHistory ? entry.inflight : atMost(entry.inflight!, REFRESH_WAIT_MS))
    }
    await historyMoment
    // A within-TTL refresh may only read a legacy mutable warm-start file. Archive that exact price
    // half too, so the /commodity:full preflight always leaves a point-in-time snapshot behind.
    archivePriceHistory(stateDir, manifest.id, entry, deps.requirePriceHistory === true)

    // reports + verdicts are pure local reads — recomputed every call, never cached
    const subjectsSource = (manifest as { subjectsSource?: string }).subjectsSource
    let sections: Map<string, string> | null = null
    if (subjectsSource && !path.isAbsolute(subjectsSource) && !subjectsSource.split(/[\\/]/).includes('..')) {
      try { sections = splitProfileSections(fs.readFileSync(path.join(repoRoot, subjectsSource), 'utf8')) } catch { sections = null }
    }

    const subjects: Record<string, PulseSubject> = {}
    for (const [subject, src] of Object.entries(cfg.subjects)) {
      const s: PulseSubject = { subject }
      if (src.group) s.group = src.group
      const price = entry.price.data[subject]
      if (price) {
        const bars = entry.history.data[subject]
        s.price = withSettledMove(price, bars)
        const trend = readTrend(price, bars)
        if (trend) s.trend = trend
      }
      const cot = entry.cot.data[subject]
      if (cot) s.cot = cot
      const section = sections?.get(subject)
      if (section) {
        const reports = nextReports(section, now())
        if (reports.length) s.reports = reports
      }
      const runRoot = manifest.runRootTemplate && manifest.placeholder
        ? runRootForSubject(manifest as unknown as SwarmManifest, subject)
        : null
      if (runRoot) {
        const verdict = readVerdict(repoRoot, runRoot)
        if (verdict) s.verdict = verdict
      }
      subjects[subject] = s
    }

    // stale = some half is still older than its TTL after the refresh attempt (i.e. the fetch failed
    // and we are serving the previous data — or nothing at all). Fresh halves ⇒ false.
    const stale = nowMs - entry.price.at > priceTtlMs || nowMs - entry.cot.at > cotTtlMs
    return { swarm: manifest.id, as_of: new Date(nowMs).toISOString(), stale, subjects }
  } catch (error) {
    if (deps.requirePriceHistory) throw error
    return null // never throws — the route treats null as "no pulse available"
  }
}
