import { MODEL_SIGNALS, type EventCoverage, type ModelEvent, type ModelRow, type ModelSignals, type SignalId } from '../../shared/universe-model'
import { firehoseStamp, listFirehoseDates, scanDayItems } from './news/feed'
import { coreCompanyName, normTicker } from './news/symbology'
import { deriveSourceTier } from './news/scope'
import { deriveMaterialityLabel } from './news/rank'
import { cleanText } from './news/clean'
import type { FeedItem } from './news/types'
import { runDiscoveryInWorker } from './news/ideas/ideas-worker'

/** What the whole window holds. `signals` keeps only the newest three reports of each kind, so its silence about an
 *  older or a contrary one proves nothing. `bad`: bad governance and legal reports. `unclear`: one of those nobody read
 *  a direction from, or a mixed one, which has a loser and does not say which company that is. `outlook`: the newest
 *  good, the newest bad and the newest mixed report on results or guidance. */
export type WindowNews = { bad: ModelEvent[]; unclear: boolean; outlook: ModelEvent[] }
const nothing = (): WindowNews => ({ bad: [], unclear: false, outlook: [] })
const OUTLOOK_SIGNALS: SignalId[] = ['guidance', 'results']
const ADVERSE_SIGNALS: SignalId[] = ['governance', 'legal']
const ADVERSE_KEPT = 3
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
          const target = index.companies[company] ??= {}
          const reports = target[signal.id] ??= []
          if (!reports.some((r) => r.id === report.id || r.url === report.url)) reports.push(report)
          reports.sort((a, b) => b.reported_at.localeCompare(a.reported_at)); reports.splice(3)
          const window = index.window![company] ??= nothing()
          if (OUTLOOK_SIGNALS.includes(signal.id) && ['positive', 'negative', 'mixed'].includes(report.direction)) {
            const held = window.outlook.find((r) => r.direction === report.direction)
            if (!held || report.reported_at > held.reported_at) window.outlook = [...window.outlook.filter((r) => r !== held), report]
          }
          if (!ADVERSE_SIGNALS.includes(signal.id)) continue
          if (report.direction === 'unknown' || report.direction === 'mixed') window.unclear = true
          if (report.direction !== 'negative' || window.bad.some((r) => r.id === report.id || r.url === report.url)) continue
          window.bad.push(report)
          window.bad.sort((a, b) => b.reported_at.localeCompare(a.reported_at)); window.bad.splice(ADVERSE_KEPT)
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

export function createUniverseEventsReader(root: string, archiveDir: string,
  readIndex = (at: string) => runDiscoveryInWorker<UniverseEventIndex>('readUniverseEvents', [root, archiveDir, at])) {
  let index: UniverseEventIndex | null = null
  let taggedTickers = new Set<string>()
  let countryConflicts = new Set<string>()
  let pending: Promise<void> | null = null
  let checkedAt = 0
  let error: string | null = null
  return (rows: ModelRow[], now = Date.now()): { rows: ModelRow[]; events: EventCoverage | null; window: (row: ModelRow) => WindowNews | null } => {
    if (!pending && now - checkedAt >= 60_000) {
      checkedAt = now
      pending = readIndex(new Date(now).toISOString()).then((value) => {
        index = value; error = null
        taggedTickers = new Set(Object.keys(value.companies).map((key) => key.split('|')[0]))
        countryConflicts = new Set(Object.keys(value.companies).filter((key) => key.includes('|?')).map((key) => key.split('|')[0]))
      })
        .catch(() => { error = 'The event archive could not be read. Event signals are unavailable; retrying in one minute.' })
        .finally(() => { pending = null })
    }
    const coverage: EventCoverage = { checked_at: index?.coverage.checked_at || new Date(now).toISOString(),
      from: new Date(now - 90 * 86_400_000).toISOString(), to: new Date(now).toISOString(), archive_days: 0,
      reports_scanned: 0, latest_report_at: null, ...index?.coverage, refreshing: !!pending, error }
    // No archive, stale ingestion (>48h), failed read or expired snapshot cannot prove a negative.
    const available = !!index && !error && now - Date.parse(index.coverage.checked_at) < 5 * 60_000
      && !!index.coverage.latest_report_at && now - Date.parse(index.coverage.latest_report_at) < 48 * 60 * 60_000
    // For a row this call returned: null wherever its signals are, because the same archive answers both.
    const window = (row: ModelRow) => (row.signals === null || !index?.window ? null : index.window[universeCompanyKey(row.ticker, row.company)] ?? nothing())
    return { events: coverage, window, rows: rows.map((row) => ({ ...row,
      signals: available && !countryConflicts.has(normTicker(row.ticker)) ? index!.companies[universeCompanyKey(row.ticker, row.company)]
        || (taggedTickers.has(normTicker(row.ticker)) ? null : {}) : null })) }
  }
}
