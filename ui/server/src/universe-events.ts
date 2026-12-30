import { MODEL_SIGNALS, type EventCoverage, type ModelEvent, type ModelRow, type ModelSignals, type SignalId } from '../../shared/universe-model'
import { firehoseStamp, listFirehoseDates, scanDayItems } from './news/feed'
import { coreCompanyName, normTicker } from './news/symbology'
import { deriveSourceTier } from './news/scope'
import { deriveMaterialityLabel } from './news/rank'
import { cleanText } from './news/clean'
import { namesMatch } from './news/equity-quote'
import type { FeedItem } from './news/types'
import type { ScreenNewsRead } from '../../shared/theme-screen'
import { runDiscoveryInWorker } from './news/ideas/ideas-worker'

/** What the whole window holds. `signals` keeps only the newest three reports of each kind, so its silence about an
 *  older or a contrary one proves nothing. A company's own management and accounts (`governance`) and what courts and
 *  regulators do to it (`legal`) are two different things and are kept apart. `bad`: its bad reports. `unclear`: one
 *  nobody read a direction from, or a mixed one, which has a loser and does not say which company that is. `outlook`: the
 *  newest good, the newest bad and the newest mixed report on results or guidance. */
export type Adverse = { bad: ModelEvent[]; unclear: boolean }
export type WindowNews = { governance: Adverse; legal: Adverse; outlook: ModelEvent[] }
const nothing = (): WindowNews => ({ governance: { bad: [], unclear: false }, legal: { bad: [], unclear: false }, outlook: [] })
const OUTLOOK_SIGNALS: SignalId[] = ['guidance', 'results']
const ADVERSE_SIGNALS = ['governance', 'legal'] as const
const KEPT = 3
const same = (a: ModelEvent, b: ModelEvent) => a.id === b.id || a.url === b.url
/** Puts a report into a list, newest first, once. */
function keep(list: ModelEvent[], report: ModelEvent): void {
  if (list.some((r) => same(r, report))) return
  list.push(report)
  list.sort((a, b) => b.reported_at.localeCompare(a.reported_at)); list.splice(KEPT)
}
function keepOutlook(window: WindowNews, report: ModelEvent): void {
  const held = window.outlook.find((r) => r.direction === report.direction)
  if (!held || report.reported_at > held.reported_at) window.outlook = [...window.outlook.filter((r) => r !== held), report]
}
export type UniverseEventIndex = { coverage: EventCoverage; companies: Record<string, ModelSignals>; window?: Record<string, WindowNews> }
export const universeCompanyKey = (ticker: string, company: string) => `${normTicker(ticker)}|${coreCompanyName(company)}`
const timeBounds = new WeakMap<EventCoverage, { from: number; to: number }>()

/** Uses existing triage tags, never another LLM, paid lookup or new headline classifier. The index is
 * an archive observation, not proof of a still-pending catalyst or a verified trading opportunity. */
export function addUniverseEvent(index: UniverseEventIndex, item: FeedItem, evidenceLimit = 3, time = Date.parse(item.found_at || '')): void {
  const reportedAt = item.found_at
  let bounds = timeBounds.get(index.coverage)
  if (!bounds) { bounds = { from: Date.parse(index.coverage.from), to: Date.parse(index.coverage.to) }; timeBounds.set(index.coverage, bounds) }
  if (!reportedAt || !Number.isFinite(time) || time < bounds.from || time > bounds.to) return
  index.coverage.reports_scanned++
  if (!index.coverage.latest_report_at || time > Date.parse(index.coverage.latest_report_at)) index.coverage.latest_report_at = reportedAt
  if (item.relevance !== 'material' || !['high', 'critical'].includes(item.event_materiality_label || deriveMaterialityLabel(item.triage_score))
    || !['primary', 'secondary'].includes(item.issuer_linkage) || item.event_types?.includes('rumor') || !/^https?:\/\//i.test(item.url || '')) return
  const tier = item.source_tier || deriveSourceTier(item)
  if (tier === 'social' || tier === 'unconfirmed') return
  const signals = MODEL_SIGNALS.filter((signal) => signal.types.some((tag) => item.event_types?.includes(tag)))
  if (!signals.length) return
  const event: ModelEvent = { id: item.dedup_group || item.event_id, source_event_id: item.event_id, headline: item.headline_en || item.headline,
    ...(item.snippet ? { excerpt: cleanText(item.snippet).slice(0, 1600) } : {}),
    ...(item.triage_reason ? { classification_reason: cleanText(item.triage_reason).slice(0, 600) } : {}),
    url: item.url, source: item.source_name, reported_at: reportedAt, source_tier: tier,
    direction: item.event_direction || 'unknown' }
  for (const company of item.companies || []) {
    // Headline tags are inferred. Require BOTH exact ticker and normalized company name when joining
    // Finviz; never borrow an event from an identically named symbol on a foreign exchange.
    if (!company.ticker || !coreCompanyName(company.name)) continue
    // Keep country conflicts as dated evidence of uncertain identity. They cannot supply US signals
    // or establish a negative for an ADR whose listing country was inferred from its home market.
    const foreign = company.listing_country && company.listing_country !== 'US'
    const key = foreign ? `${normTicker(company.ticker)}|?${coreCompanyName(company.name)}` : universeCompanyKey(company.ticker, company.name)
    const target = index.companies[key] ??= {}
    for (const signal of signals) {
      const reports = target[signal.id] ??= []
      if (!reports.some((r) => r.id === event.id || r.url === event.url)) {
        reports.push(event)
        reports.sort((a, b) => b.reported_at.localeCompare(a.reported_at))
        if (Number.isFinite(evidenceLimit)) reports.splice(evidenceLimit)
      }
    }
  }
}

// Exported through the existing discovery worker: the 90-day walk never blocks Fastify's event loop.
const days = new Map<string, { stamp: string; index: UniverseEventIndex; times: number[] }>()
function lowerBound(values: number[], target: number): number {
  let lo = 0; let hi = values.length
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (values[mid] < target) lo = mid + 1; else hi = mid }
  return lo
}
export async function readUniverseEvents(root: string, archiveDir: string, nowISO: string, io = {
  dates: listFirehoseDates, stamp: firehoseStamp, scan: scanDayItems,
}): Promise<UniverseEventIndex> {
  const now = Date.parse(nowISO)
  const fromMs = now - 90 * 86_400_000
  const from = new Date(fromMs).toISOString()
  const index: UniverseEventIndex = { coverage: { checked_at: nowISO, from, to: nowISO, archive_days: 0,
    reports_scanned: 0, latest_report_at: null, refreshing: false, error: null }, companies: {}, window: {} }
  const observed: [string, string][] = []
  for (const date of io.dates(root, archiveDir)) {
    if (date < from.slice(0, 10) || date > nowISO.slice(0, 10)) continue
    const stamp = io.stamp(root, date, archiveDir)
    if (!stamp) throw new Error(`Event archive could not be read for ${date}.`)
    observed.push([date, stamp])
    const key = JSON.stringify([root, archiveDir, date])
    const cached = days.get(key)
    let day = cached?.stamp === stamp ? cached.index : null
    let times = cached?.stamp === stamp ? cached.times : []
    if (!day) {
      // Partitions are INGESTION days. Cache source observations across midnight, and retain future
      // timestamps for filtering at read time; neither clock may be frozen to the initial scan.
      day = { coverage: { ...index.coverage, to: '9999-12-31T23:59:59.999Z', reports_scanned: 0, latest_report_at: null }, companies: {} }
      const scan = io.scan(root, date, archiveDir, { strict: true }, (item) => {
        const time = Date.parse(item.found_at || ''); if (Number.isFinite(time)) times.push(time)
        addUniverseEvent(day!, item, Infinity, time); return true
      })
      if (scan.status !== 'read' || !scan.complete) throw new Error(`Event archive is incomplete for ${date}.`)
      times.sort((a, b) => a - b)
      // Cache compact per-company evidence, never all hydrated reports. Only changing partitions reparse.
      if (io.stamp(root, date, archiveDir) !== stamp) throw new Error(`Event archive changed during the scan for ${date}.`)
      days.set(key, { stamp, index: day, times })
      while (days.size > 180) days.delete(days.keys().next().value!)
    }
    index.coverage.archive_days++
    const start = lowerBound(times, fromMs); const end = lowerBound(times, now + 1)
    index.coverage.reports_scanned += end - start
    const latest = end > start ? new Date(times[end - 1]).toISOString() : null
    if (latest && (!index.coverage.latest_report_at || latest > index.coverage.latest_report_at)) index.coverage.latest_report_at = latest
    for (const [company, signals] of Object.entries(day.companies)) {
      for (const signal of MODEL_SIGNALS) {
        for (const report of signals[signal.id] || []) {
          const reportedAt = Date.parse(report.reported_at)
          if (reportedAt < fromMs || reportedAt > now) continue
          keep((index.companies[company] ??= {})[signal.id] ??= [], report)
          const window = index.window![company] ??= nothing()
          if (OUTLOOK_SIGNALS.includes(signal.id) && ['positive', 'negative', 'mixed'].includes(report.direction)) keepOutlook(window, report)
          const adverse = ADVERSE_SIGNALS.find((id) => id === signal.id)
          if (!adverse) continue
          if (report.direction === 'unknown' || report.direction === 'mixed') window[adverse].unclear = true
          if (report.direction === 'negative') keep(window[adverse].bad, report)
        }
      }
    }
    // Other archive operations can run between dates during the first cold build.
    await new Promise(setImmediate)
  }
  // A changing current partition may have been visited before the rest of a cold history scan.
  if (observed.some(([date, stamp]) => io.stamp(root, date, archiveDir) !== stamp)) throw new Error('Event archive changed during the scan.')
  return index
}

/** One company's reports, filed under more than one spelling of its name ("Meta", "Meta Platforms"). */
function together(parts: { signals: ModelSignals; window: WindowNews | undefined }[], others: (WindowNews | undefined)[]): { signals: ModelSignals; window: WindowNews } {
  const signals: ModelSignals = {}
  const window = nothing()
  for (const part of parts) {
    for (const [id, reports] of Object.entries(part.signals)) for (const report of reports) keep(signals[id as SignalId] ??= [], report)
    for (const report of part.window?.outlook ?? []) keepOutlook(window, report)
    for (const id of ADVERSE_SIGNALS) {
      for (const report of part.window?.[id].bad ?? []) keep(window[id].bad, report)
      window[id].unclear ||= !!part.window?.[id].unclear
    }
  }
  // The same ticker under a name that does not fit ("Google" for Alphabet) is no evidence, but it rules out "none bad".
  for (const id of ADVERSE_SIGNALS) window[id].unclear ||= others.some((w) => !!w && (w[id].unclear || w[id].bad.length > 0))
  return { signals, window }
}

/** An index older than this cannot say that something did not happen. */
const INDEX_GOOD_MS = 5 * 60_000
const INDEX_EVERY_MS = 60_000
/** No report for this long means that the archive stopped, not that nothing happened. */
const ARCHIVE_GOOD_MS = 48 * 60 * 60_000

export function createUniverseEventsReader(root: string, archiveDir: string,
  readIndex = (at: string) => runDiscoveryInWorker<UniverseEventIndex>('readUniverseEvents', [root, archiveDir, at])) {
  let index: UniverseEventIndex | null = null
  /** Every name a ticker's reports are filed under. `foreign`: tagged with a listing outside the US. */
  let filed = new Map<string, { name: string; foreign: boolean; key: string }[]>()
  let pending: Promise<void> | null = null
  let checkedAt = 0
  let error: string | null = null
  const start = (now: number) => {
    if (pending || now - checkedAt < INDEX_EVERY_MS) return
    checkedAt = now
    pending = readIndex(new Date(now).toISOString()).then((value) => {
      index = value; error = null; filed = new Map()
      for (const key of Object.keys(value.companies)) {
        const [ticker, name] = key.split('|')
        const foreign = name.startsWith('?')
        filed.set(ticker, [...(filed.get(ticker) ?? []), { name: foreign ? name.slice(1) : name, foreign, key }])
      }
    })
      .catch(() => { error = 'The event archive could not be read. Event signals are unavailable; retrying in one minute.' })
      .finally(() => { pending = null })
  }
  // No archive, a failed read or an expired index cannot prove a negative.
  const current = (now: number) => !!index && !error && now - Date.parse(index.coverage.checked_at) < INDEX_GOOD_MS
  const fed = (now: number) => !!index?.coverage.latest_report_at && now - Date.parse(index.coverage.latest_report_at) < ARCHIVE_GOOD_MS
  /** What the archive holds about one company. null: it cannot say. */
  const about = (row: ModelRow): { signals: ModelSignals; window: WindowNews } | null => {
    const names = filed.get(normTicker(row.ticker)) ?? []
    const own = universeCompanyKey(row.ticker, row.company)
    const abroad = row.listing ? row.listing.country !== null && row.listing.country !== 'USA' : Object.values(row.finviz ?? {}).some((v) => typeof v?.text.country === 'string' && v.text.country !== 'USA')
    const fits = names.filter((n) => n.key === own || namesMatch(n.name, row.company))
    // This company under a foreign tag is uncertain identity, and so is a ticker whose reports all carry another name.
    // A foreign company with a US company's ticker is another one, and says nothing here. For a company from abroad it
    // can be its own short name ("TSMC"), so there it rules out "none bad" like any other name that does not fit.
    if (fits.some((n) => n.foreign) || !fits.length && names.some((n) => !n.foreign)) return null
    return together(fits.map((n) => ({ signals: index!.companies[n.key], window: index!.window?.[n.key] })), names.filter((n) => (!n.foreign || abroad) && !fits.includes(n)).map((n) => index!.window?.[n.key]))
  }
  const read = (rows: ModelRow[], now = Date.now()): { rows: ModelRow[]; events: EventCoverage | null; news: ScreenNewsRead; window: (row: ModelRow) => WindowNews | null } => {
    start(now)
    const coverage: EventCoverage = { checked_at: index?.coverage.checked_at || new Date(now).toISOString(),
      from: new Date(now - 90 * 86_400_000).toISOString(), to: new Date(now).toISOString(), archive_days: 0,
      reports_scanned: 0, latest_report_at: null, ...index?.coverage, refreshing: !!pending, error }
    const available = current(now) && fed(now)
    const found = new Map(available ? rows.map((row) => [row.ticker, about(row)] as const) : [])
    return { events: coverage,
      news: { state: available ? 'read' : error ? 'failed' : current(now) ? 'old' : 'reading', days: coverage.archive_days, reports: coverage.reports_scanned, newest: coverage.latest_report_at },
      // For a row this call returned: null wherever its signals are, because the same archive answers both.
      window: (row) => (row.signals === null || !index?.window ? null : found.get(row.ticker)?.window ?? null),
      rows: rows.map((row) => ({ ...row, signals: found.get(row.ticker)?.signals ?? null })) }
  }
  /** Waits for the read under way, at most `ms`, where what is held can no longer answer. An index is read only when
   *  somebody asks, so without this the first reader after a quiet spell is told that no company has any news. */
  const ready = async (ms: number, now = Date.now()): Promise<void> => {
    start(now)
    if (!pending || current(now)) return
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([pending, new Promise<void>((resolve) => { timer = setTimeout(resolve, ms) })])
    clearTimeout(timer)
  }
  return Object.assign(read, { ready })
}
