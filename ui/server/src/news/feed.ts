// Per-item live-feed persistence: one `kind:"item"` NDJSON line per TRIAGED article (kept AND
// dropped) in the same date-partitioned firehose the cycle summaries use. This is what makes the
// cockpit's "News wire" restart-proof: the SSE stream covers the live tail, this file covers the
// backfill. Existing readers (the python board builder's firehose_counts) filter by kind, so these
// lines are invisible to them. Each physical shard is bounded below the Git-hosting file limit; a busy
// UTC day rolls to another shard instead of stopping publication until midnight.

import fs from 'node:fs'
import path from 'node:path'
import type { CycleSummary, FeedItem } from './types'
import { deriveScope, deriveSourceTier, toEventScope } from './scope'
import { deriveCommodities } from './commodities'
import { deriveTopics } from './topics'
import { deriveScheduledEvents } from './schedule'
import { cleanText } from './clean'
import { assignDedupGroups, type DedupConfig } from './dedup'
import { reRankFromFactors, capSocialBand, capSocialScore, deriveMaterialityLabel } from './rank'
import { getRankWeights } from './rank-weights'
import { scoreToBand } from './triage/groq'
import { resolveCountry } from './geography'
import { cleanTicker } from './symbology'
import { NEWS, STATE_DIR } from '../config'
import { bodyVerdicts } from './impact-floor'
import { isRfc3339 } from '../rfc3339'
import { acquireRetainedFlockSync, releaseRetainedFlock } from '../singleton-lock'
import {
  contiguousFirehoseFiles,
  firehoseDates,
  firehoseLockPath,
  firehoseName,
  firehosePath,
  localFirehoseFiles,
  resolvedFirehoseFiles,
} from './firehose-files'

/** Hydrate a feed item on read: clean any HTML/markup left in the headline (older firehose lines were
 *  stored before ingest-time cleaning — e.g. "<a href=…>Title</a>"), fill scope/source_tier, and derive
 *  the country-level geography (news/geography.ts) for lines that predate the `country` field — so the
 *  WHOLE backlog is classified like a fresh item without any backfill. Idempotent; never drops real text. */
function hydrate(it: FeedItem): FeedItem {
  const headline = cleanText(it.headline)
  // Source time was added after the original firehose schema. Preserve a valid persisted value, but do
  // not relabel the legacy triage timestamp (`ts`) as source time: callers that require source freshness
  // must be able to distinguish "unknown" and fail closed.
  const found_at = isRfc3339(it.found_at) ? it.found_at : undefined
  const needsClean = headline !== it.headline
  const needsGeo = it.country === undefined // older firehose line, written before the country field existed
  const needsClassifier = it.event_scope === undefined // older line, predates the event-materiality classifier
  // older line, predates the per-commodity tag — OR a no-match line (ingest omits the field when the
  // headline names no canonical commodity), which re-derives to nothing each read: trivial (a small
  // lexicon scan) and idempotent, the same acceptance the country:null rows already make.
  const needsCommodity = it.commodities === undefined
  // topics (news/topics.ts) are never persisted — derived on read from the (cleaned) headline, so the
  // WHOLE backlog gets the subject tags with no backfill. Cheap deterministic lexicon scan; always an
  // array. Computed here so it rides BOTH the fast-path and the full-path return (never a dormant field).
  const topics = deriveTopics({ headline: headline || it.headline, headline_en: it.headline_en })
  // scheduled/forward corporate events (news/schedule.ts) — same read-time derivation as topics (never
  // persisted, cheap, always an array), so the whole backlog gets the §17 forward-catalyst flag for free.
  const scheduled_events = deriveScheduledEvents({ headline: headline || it.headline, headline_en: it.headline_en })
  // Junk-ticker scrub (symbology.ts cleanTicker): the cheap triage writes placeholders ("NULL") and SEC
  // CIK numbers ("0000200245") into company-guess tickers. Scrubbing on read — like the derives above —
  // heals the WHOLE backlog with no backfill, so the facet/autofill and the company filter never see a
  // fake symbol. Rides BOTH return paths. Idempotent; names are untouched (entities.ts owns name junk).
  const companies = (Array.isArray(it.companies) ? it.companies : []).map((c) => { const t = cleanTicker(c.ticker); return t === (c.ticker ?? null) ? c : { ...c, ticker: t } })
  if (it.scope && it.source_tier && !needsClean && !needsGeo && !needsClassifier && !needsCommodity) return { ...it, found_at, companies, topics, scheduled_events }
  const scope = it.scope || deriveScope({ ...it, headline, companies }) // pass the normalised (always-array) companies so a legacy non-array field can't crash deriveScope's filter
  const commodities = needsCommodity ? deriveCommodities({ ...it, headline: headline || it.headline }) : undefined
  return {
    ...it,
    found_at,
    headline: headline || it.headline,
    scope,
    source_tier: it.source_tier || deriveSourceTier(it),
    companies,
    topics,
    scheduled_events,
    ...(needsGeo ? { country: resolveCountry(headline || it.headline, it.headline_en, companies, it.region, it.issuer_linkage) } : {}),
    // free, zero-cost backfill — event_scope derives from scope (already resolved above);
    // event_materiality_label re-derives from the persisted triage_score so it's never stale;
    // event_direction has no deterministic source, so an older line honestly defaults to 'unknown'.
    ...(needsClassifier ? { event_scope: toEventScope(scope), event_materiality_label: it.event_materiality_label || deriveMaterialityLabel(it.triage_score), event_direction: it.event_direction || 'unknown' } : {}),
    ...(commodities ? { commodity: commodities[0], commodities } : {}),
  }
}

/** Re-score ONE item in place under the given weights (the per-item core of withActiveWeights). Idempotent:
 *  reRankFromFactors is a pure function of the ingest-captured breakdown + the weights, so applying it twice
 *  yields the same score/band. Returns early (no-op) for an older line with no breakdown. Exported so a
 *  caller with a single fresh item + a just-landed body verdict (the enrich route, server.ts) can re-score
 *  it immediately, the same way the wire would on its next load. */
export function applyActiveWeightsTo(it: FeedItem, w: ReturnType<typeof getRankWeights>, bodies?: Map<string, { label: string }>): void {
  if (!it.rank_factors) return // older line with no breakdown — leave its persisted score as-is
  // When the engine has READ this article's body, the body's own materiality verdict floors the score
  // (news/impact-floor.ts). Read-time like every other derivation here, so the whole existing backlog
  // benefits with no backfill and the firehose keeps its ingest-time audit trail.
  const r = reRankFromFactors(it.rank_factors, it, w, bodies?.get(it.event_id)?.label)
  // §4/§24 doctrine cap on the DISPLAY path too — same rule the ingest path applies in runCycle.ts: a
  // weight edit that re-ranks a Reddit/`social` item above the pick threshold must never show it as a
  // top pick, and capSocialScore keeps its priority below the picks so the wire ordering honors the cap.
  // caution_only social (r/wallstreetbets) stays "weighted lowest" on the display re-rank too.
  const caution = it.caution === true
  const capped = capSocialScore(r.rank_score, r.rank_factors.source_tier_id, NEWS.pickThreshold, NEWS.watchThreshold, caution)
  it.triage_score = capped
  it.rank_factors = r.rank_factors
  it.band = capSocialBand(scoreToBand(capped, NEWS.pickThreshold, NEWS.watchThreshold), r.rank_factors.source_tier_id, caution)
  // keep event_materiality_label consistent with the just-recomputed score — it must never contradict
  // what's shown (same invariant runCycle.ts enforces at ingest)
  it.event_materiality_label = deriveMaterialityLabel(capped)
}

/** Re-score the served window under the CURRENTLY-active scoring weights (rank-weights.ts), so a Scoring
 *  panel edit applies to the WHOLE existing wire on the next load — not only to items ingested afterward.
 *  Display-only: this never touches the persisted firehose, so the audit trail keeps each item's score as
 *  it was at ingest. Uses the breakdown captured at ingest (so it's a pure function of the weights, not the
 *  clock); at default weights every score is unchanged. Skips any pre-breakdown line. Mutates in place. */
function withActiveWeights(items: FeedItem[], w = getRankWeights()): void {
  // one TTL-cached read of the body verdicts for the whole window, not one per item
  const bodies = bodyVerdicts(STATE_DIR)
  for (const it of items) applyActiveWeightsTo(it, w, bodies)
}

/** Recompute story-cluster ids over the whole returned window, so the wire de-dupes the EXISTING
 *  backlog on load (the firehose lines were stamped against a narrower per-cycle window, or predate
 *  dedup entirely). Idempotent + fail-soft (assignDedupGroups never throws). Mutates in place.
 *
 *  `maxScanOverride` lets a caller reading a PAGE LARGER than the wire-UI default (bridge-batch.ts asks
 *  for up to 5,000 items in one catch-up sweep) widen the clustering scan to cover its whole page.
 *  Without it, assignDedupGroups only re-clusters the newest `NEWS.dedupMaxScan` (1,500) of a 5,000-item
 *  page — items outside that cut fall back to `groups.get(...) || it.event_id`, which used to OVERWRITE
 *  each of those rows' already-persisted `dedup_group` with its own event id, silently un-clustering any
 *  older syndicated pair that the ingest-time (per-cycle) clustering had already correctly grouped
 *  (Codex review, PR #359: "Preserve dedup groups beyond the scan cap"). Falling back to the item's OWN
 *  existing `dedup_group` first (instead of its event id) means a row outside the recomputation window
 *  keeps whatever cluster it already carried. */
function withDedup(items: FeedItem[], maxScanOverride?: number): void {
  if (!NEWS.dedupEnabled || items.length < 2) return
  const maxScan = maxScanOverride && maxScanOverride > 0 ? maxScanOverride : NEWS.dedupMaxScan
  const cfg: DedupConfig = { windowHours: NEWS.dedupWindowHours, jaccard: NEWS.dedupJaccard, verbatimJaccard: NEWS.dedupVerbatimJaccard, maxScan }
  const groups = assignDedupGroups(items.map((it) => ({ event_id: it.event_id, headline: it.headline, ts: it.ts, companies: it.companies, source_name: it.source_name })), cfg)
  for (const it of items) it.dedup_group = groups.get(it.event_id) || it.dedup_group || it.event_id
}

/** A cheap identity for one day's firehose SHARDS: which copies answered (local inbox or cloud archive),
 *  their sizes, and their mtimes. Two calls returning the same stamp are guaranteed to read the same bytes, so a
 *  caller can cache the PARSED form of a day and re-derive it only when the file actually changes. Null
 *  when the day is on neither disk (a real gap). Never throws — a stat failure just means "no stamp", and
 *  a caller that can't stamp a day simply re-parses it (correct, only slower).
 *
 *  Why this exists: every archive-spanning read (searchFeed, the facets index) walks the SAME hundreds of
 *  day files and re-parses each one from scratch. Only TODAY's file is still being appended to; every older
 *  day is immutable. Stamping lets the expensive consumer (news/facets.ts) skip the immutable 99%. */
export function firehoseStamp(repoRoot: string, date: string, archiveDir = ''): string | null {
  try {
    const stamps = resolvedFirehoseFiles(repoRoot, date, archiveDir).map(({ file }) => {
      const st = fs.statSync(file)
      // POSIX-normalize before it goes into a cache-key string (news/facets.ts) — path.join emits `\` on
      // Windows, and a stamp is compared/prefix-matched as text, not re-resolved as a path.
      return `${file.replace(/\\/g, '/')}|${st.size}|${st.mtimeMs}`
    })
    return stamps.length ? stamps.join(';') : null
  } catch { return null }
}

/** Read one logical day's shards in append order. Local wins per shard; when that copy disappears between
 * listing and read, retry its Drive mirror. Returns null when no readable shard exists. Never throws. */
function readFirehoseTexts(repoRoot: string, date: string, archiveDir: string): string[] | null {
  try {
    const texts: string[] = []
    for (const row of resolvedFirehoseFiles(repoRoot, date, archiveDir)) {
      try { texts.push(fs.readFileSync(row.file, 'utf8')) }
      catch {
        if (!archiveDir) continue
        try { texts.push(fs.readFileSync(path.join(archiveDir, firehoseName(date, row.index)), 'utf8')) }
        catch { /* shard unavailable — the display path remains fail-soft */ }
      }
    }
    return texts.length ? texts : null
  } catch { return null }
}

interface DayScanPosition { shard: number; line: number }
interface DayItemScan {
  status: 'read' | 'missing' | 'unreadable'
  lines: number
  complete: boolean
  next: DayScanPosition | null
}

function readResolvedShardText(row: { file: string; index: number }, archiveDir: string, date: string): string | null {
  try { return fs.readFileSync(row.file, 'utf8') }
  catch {
    if (!archiveDir) return null
    try { return fs.readFileSync(path.join(archiveDir, firehoseName(date, row.index)), 'utf8') }
    catch { return null }
  }
}

/** Does this stored line name one of these events? Asked of the raw text: a lookup of a few events walks up to a month of
 *  rows, and parsing and hydrating every one of them held the thread that answers every page for seconds. */
function namesEvent(line: string, ids: ReadonlySet<string>): boolean {
  for (const [, id] of line.matchAll(/"event_id"\s*:\s*("(?:[^"\\]|\\.)*")/g)) {
    try { if (ids.has(id.includes('\\') ? JSON.parse(id) : id.slice(1, -1))) return true }
    catch { return true } // a damaged line: whoever parses it whole decides, as for any other
  }
  return false
}

/** Walk a logical day newest physical row first, loading at most one bounded shard at a time. `next`
 * identifies the exact first unconsumed storage row, so archive search can stop at a hard line/page budget
 * and resume without rereading an uncapped logical day. The visitor returns false to stop before consuming
 * the current item (it will be visited again from `next`). */
export function scanDayItems(
  repoRoot: string,
  date: string,
  archiveDir: string,
  options: { maxLines?: number; start?: DayScanPosition | null; strict?: boolean; eventIds?: ReadonlySet<string> } = {},
  visit: (item: FeedItem) => boolean = () => true,
): DayItemScan {
  let files: ReturnType<typeof resolvedFirehoseFiles>
  try { files = resolvedFirehoseFiles(repoRoot, date, archiveDir) }
  catch { return { status: 'unreadable', lines: 0, complete: true, next: null } }
  if (!files.length) return { status: 'missing', lines: 0, complete: true, next: null }
  if (!contiguousFirehoseFiles(files)) return { status: 'unreadable', lines: 0, complete: true, next: null }

  const maxLines = Number.isFinite(options.maxLines)
    ? Math.max(0, Math.floor(options.maxLines!))
    : Number.MAX_SAFE_INTEGER
  const requestedShard = options.start?.shard ?? files.at(-1)!.index
  let shard = Math.min(requestedShard, files.at(-1)!.index)
  let startLine = options.start?.line ?? -1
  let lines = 0

  for (; shard >= 0; shard--) {
    const row = files[shard]
    const text = readResolvedShardText(row, archiveDir, date)
    if (text == null) return { status: 'unreadable', lines, complete: true, next: null }
    const physicalLines = text.split('\n')
    let line = startLine >= 0 && shard === requestedShard
      ? Math.min(startLine, physicalLines.length - 1)
      : physicalLines.length - 1
    startLine = -1
    for (; line >= 0; line--) {
      const raw = physicalLines[line].trim()
      if (!raw) continue
      if (lines >= maxLines) return { status: 'read', lines, complete: false, next: { shard, line } }
      lines++
      if (options.eventIds && !namesEvent(raw, options.eventIds)) continue
      let parsed: any
      try { parsed = JSON.parse(raw) } catch {
        if (options.strict) return { status: 'unreadable', lines, complete: true, next: null }
        continue
      }
      if (parsed?.kind !== 'item') continue
      if (!visit(hydrate(parsed as FeedItem))) {
        return { status: 'read', lines, complete: false, next: { shard, line } }
      }
    }
  }
  return { status: 'read', lines, complete: true, next: null }
}

/** Read + hydrate one day's item lines in durable append order without materializing every shard's text at
 * once. The facet cache relies on this stable order for deterministic display-name tie breaks; budgeted
 * archive search uses the reverse/resumable scan above directly. */
export function readDayItems(repoRoot: string, date: string, archiveDir: string): { items: FeedItem[]; lines: number } {
  const items: FeedItem[] = []
  let lines = 0
  let files: ReturnType<typeof resolvedFirehoseFiles>
  try { files = resolvedFirehoseFiles(repoRoot, date, archiveDir) }
  catch { return { items, lines } }
  if (!contiguousFirehoseFiles(files)) return { items, lines }
  for (const row of files) {
    const text = readResolvedShardText(row, archiveDir, date)
    if (text == null) break
    for (const raw of text.split('\n')) {
      const line = raw.trim()
      if (!line) continue
      lines++
      try {
        const parsed = JSON.parse(line)
        if (parsed?.kind === 'item') items.push(hydrate(parsed as FeedItem))
      } catch { /* corrupt line — skip, never break the logical-day read */ }
    }
  }
  return { items, lines }
}

/** Every date (YYYY-MM-DD) that has a firehose file, across the local inbox AND the cloud archive,
 *  newest-first. The floor for an archive-spanning scan: searchFeed walks these so it knows when there
 *  is genuinely no older data (exhausted) vs when it stopped on a budget. */
export function listFirehoseDates(repoRoot: string, archiveDir = ''): string[] {
  try { return firehoseDates(repoRoot, archiveDir) }
  catch { return [] }
}

/** Find ONE stored wire item by event id — a cheap line-scan (substring match first; JSON.parse only
 *  the matching line), walking the date-rotated firehose newest-first across the local inbox AND the
 *  Drive archive. The default depth (400 dates) mirrors searchFeed's maxDaysScan, so anything the
 *  reader's archive search can DISPLAY can also be found here. Server-authoritative lookup for
 *  consumers that must never trust client-supplied event fields (the research bridge). Never throws. */
export function findFeedItemByEventId(
  repoRoot: string,
  eventId: string,
  opts: { archiveDir?: string; maxDates?: number } = {},
): FeedItem | null {
  const archiveDir = opts.archiveDir || ''
  const maxDates = Math.max(1, opts.maxDates ?? 400)
  const needle = `"${eventId}"`
  for (const date of listFirehoseDates(repoRoot, archiveDir).slice(0, maxDates)) {
    const texts = readFirehoseTexts(repoRoot, date, archiveDir)
    if (texts == null) continue
    for (const text of [...texts].reverse()) {
      if (!text.includes(eventId)) continue
      for (const ln of text.split('\n')) {
        if (!ln.includes(needle)) continue
        try {
          const o = JSON.parse(ln)
          if (o && typeof o === 'object' && !Array.isArray(o) && o.kind === 'item' && o.event_id === eventId) return hydrate(o as FeedItem)
        } catch {
          /* corrupt line — keep scanning */
        }
      }
    }
  }
  return null
}

type FirehoseScan = { ok: true; count: number; eventIds: Set<string>; size: number } | { ok: false }

function fsyncPath(fp: string): void {
  const fd = fs.openSync(fp, 'r')
  try { fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
}

function fsyncParent(fp: string): void {
  const fd = fs.openSync(path.dirname(fp), 'r')
  try { fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
}

/** Read the current append boundary and repair only a torn final fragment. A complete NDJSON record always
 * ends in `\n`; bytes after the last newline were never committed and are safe to truncate. */
function scanFirehose(fp: string): FirehoseScan {
  try {
    let bytes = fs.readFileSync(fp)
    if (bytes.length && bytes[bytes.length - 1] !== 0x0a) {
      const lastNewline = bytes.lastIndexOf(0x0a)
      const safeSize = lastNewline + 1
      const tail = bytes.subarray(safeSize)
      try {
        // A complete legacy JSON record may simply lack its final delimiter. Preserve it and restore the
        // delimiter; only syntactically torn bytes are safe to discard.
        JSON.parse(tail.toString('utf8'))
        fs.appendFileSync(fp, '\n')
        bytes = Buffer.concat([bytes, Buffer.from('\n')])
      } catch {
        fs.truncateSync(fp, safeSize)
        bytes = bytes.subarray(0, safeSize)
      }
    }
    // A prior process may have died after a complete write but before its fsync. Before an event id from
    // that file can authorize Seen/backlog cleanup, make the observed bytes durable on the current host.
    fsyncPath(fp)
    const text = bytes.toString('utf8')
    let n = 0
    const eventIds = new Set<string>()
    for (const ln of text.split('\n')) {
      if (!ln.includes('"kind":"item"') && !ln.includes('"kind": "item"')) continue
      n++
      try {
        const row = JSON.parse(ln)
        if (row?.kind === 'item' && typeof row.event_id === 'string' && row.event_id) eventIds.add(row.event_id)
      } catch { /* a newline-terminated legacy corrupt row still consumes conservative cap room */ }
    }
    return { ok: true, count: n, eventIds, size: bytes.length }
  } catch (error: any) {
    // A missing file is the normal first append of the day. Every other read failure is authoritative:
    // pretending an unreadable firehose is empty can overrun the cap and makes a later write look durable
    // when we never established how much room was actually left.
    return error?.code === 'ENOENT'
      ? { ok: true, count: 0, eventIds: new Set<string>(), size: 0 }
      : { ok: false }
  }
}

interface CachedPartitionRow {
  file: string
  stamp: string
  scan: Extract<FirehoseScan, { ok: true }>
}

interface CachedPartitionScan {
  rows: CachedPartitionRow[]
  eventIds: Set<string>
}

// Only the active UTC partition is hot in production. Bound this cache so isolated test repositories or
// a long-running process cannot retain an unbounded number of identity sets. Sealed physical shards are
// immutable under the partition flock, so their parsed identities are reusable until their inode stamp
// changes; the active shard remains bounded by the per-shard row/byte limits.
const partitionScanCache = new Map<string, CachedPartitionScan>()
const PARTITION_SCAN_CACHE_MAX = 16

function partitionFileStamp(fp: string): string {
  const st = fs.statSync(fp)
  return `${st.dev}|${st.ino}|${st.size}|${st.mtimeMs}`
}

function cachePartitionScan(key: string, value: CachedPartitionScan): void {
  partitionScanCache.delete(key)
  partitionScanCache.set(key, value)
  while (partitionScanCache.size > PARTITION_SCAN_CACHE_MAX) {
    const oldest = partitionScanCache.keys().next().value
    if (oldest === undefined) break
    partitionScanCache.delete(oldest)
  }
}

/** Scan only shards whose inode stamp changed. The aggregate identity set grows incrementally for normal
 * append/rollover; an unexpected rewrite or truncation rebuilds it from the cached per-shard scans. Must
 * be called while the date's partition flock is held. */
function scanMutablePartition(
  repoRoot: string,
  date: string,
  files: readonly ReturnType<typeof localFirehoseFiles>[number][],
): FirehoseScan {
  const key = `${path.resolve(repoRoot)}\u0000${date}`
  const previous = partitionScanCache.get(key)
  const rows: CachedPartitionRow[] = []
  let rebuild = !previous || files.length < previous.rows.length
  const eventIds = previous?.eventIds || new Set<string>()

  for (let index = 0; index < files.length; index++) {
    const row = files[index]
    let before: string
    try { before = partitionFileStamp(row.file) }
    catch { return { ok: false } }
    const cached = previous?.rows[index]
    if (cached?.file === row.file && cached.stamp === before) {
      rows.push(cached)
      continue
    }

    const scanned = scanFirehose(row.file)
    if (!scanned.ok) return scanned
    let stamp: string
    try { stamp = partitionFileStamp(row.file) }
    catch { return { ok: false } }
    rows.push({ file: row.file, stamp, scan: scanned })

    if (cached?.file === row.file) {
      // Ordinary mutation is append-only. Any disappeared durable identity means an external rewrite or
      // truncation occurred, so the shared aggregate cannot be updated by additions alone.
      for (const eventId of cached.scan.eventIds) {
        if (!scanned.eventIds.has(eventId)) { rebuild = true; break }
      }
    } else if (index < (previous?.rows.length || 0)) {
      rebuild = true
    }
    for (const eventId of scanned.eventIds) eventIds.add(eventId)
  }

  if (rebuild) {
    eventIds.clear()
    for (const row of rows) for (const eventId of row.scan.eventIds) eventIds.add(eventId)
  }
  cachePartitionScan(key, { rows, eventIds })
  const active = rows.at(-1)?.scan
  return active
    ? { ok: true, count: active.count, size: active.size, eventIds }
    : { ok: true, count: 0, size: 0, eventIds }
}

export type AppendFeedItemsResult =
  | { status: 'complete'; written: number; unwritten: 0; appendedEventIds: string[] }
  | { status: 'cap'; cap: 'items' | 'bytes'; written: number; unwritten: number; appendedEventIds: string[] }
  | { status: 'io_failure'; written: number; unwritten: number; appendedEventIds: string[] }

export interface AppendFeedItemsOptions {
  /** Test seam for short-write/crash simulation. Production writes the whole line or throws. */
  writeLine?: (fd: number, line: Buffer) => void
  /** Proven ids in an earlier UTC firehose. This closes the crash-after-append/before-cleanup rollover gap
   * without copying the same scored event into the new day's file. */
  acknowledgedEventIds?: ReadonlySet<string>
}

/** Scoring refuses a projected row above this bound. Capacity preflight reserves exactly the same size,
 * so the writer and the provider-admission boundary cannot drift apart. */
export const MAX_FEED_ITEM_BYTES = 64 * 1024

export type FeedCapacitySnapshot =
  | {
      status: 'available'
      itemCount: number
      bytes: number
      remainingItems: number
      remainingBytes: number
      eventIds: ReadonlySet<string>
    }
  | { status: 'io_failure' }

export type HistoricalFeedIdentitySnapshot =
  | { status: 'available'; eventIds: ReadonlySet<string> }
  | { status: 'missing' }
  | { status: 'io_failure' }

function inspectImmutableFirehose(fp: string): { ok: true; eventIds: Set<string> } | { ok: false } {
  try {
    const bytes = fs.readFileSync(fp)
    if (bytes.length && bytes[bytes.length - 1] !== 0x0a) return { ok: false }
    const eventIds = new Set<string>()
    for (const raw of bytes.toString('utf8').split('\n')) {
      const line = raw.trim()
      if (!line) continue
      let row: any
      try { row = JSON.parse(line) } catch { return { ok: false } }
      if (row?.kind === 'item') {
        if (typeof row.event_id !== 'string' || !row.event_id) return { ok: false }
        eventIds.add(row.event_id)
      }
    }
    return { ok: true, eventIds }
  } catch { return { ok: false } }
}

/** Read identity only from an older immutable partition, consulting the archive after local retention
 * prunes its primary copy. A configured-but-unavailable archive fails closed: treating it as an empty day
 * could duplicate an event that was already committed before a long recovery outage. */
export function inspectHistoricalFeedIdentities(
  repoRoot: string,
  date: string,
  archiveDir = '',
): HistoricalFeedIdentitySnapshot {
  const localDir = path.resolve(repoRoot, 'screener', 'inbox')
  let files: ReturnType<typeof resolvedFirehoseFiles>
  try {
    const local = localFirehoseFiles(repoRoot, date)
    // A complete retained local partition is authoritative on its own. A temporarily unavailable Drive
    // mount must not stop recovery while every required shard is still inside local retention.
    if (local.length && contiguousFirehoseFiles(local)) {
      files = local
    } else {
      if (archiveDir) {
        const archive = fs.statSync(archiveDir)
        if (!archive.isDirectory()) return { status: 'io_failure' }
      }
      files = resolvedFirehoseFiles(repoRoot, date, archiveDir)
    }
  } catch { return { status: 'io_failure' } }
  // The caller knows whether this target is still inside local retention. Do not invent an empty immutable
  // day here: after retention, no configured archive is just as ambiguous as a missing archive partition.
  if (!files.length) return { status: 'missing' }
  if (!contiguousFirehoseFiles(files)) return { status: 'io_failure' }
  const eventIds = new Set<string>()
  for (const row of files) {
    const isLocal = path.dirname(path.resolve(row.file)) === localDir
    const scanned = isLocal ? scanFirehose(row.file) : inspectImmutableFirehose(row.file)
    if (!scanned.ok) return { status: 'io_failure' }
    for (const eventId of scanned.eventIds) eventIds.add(eventId)
  }
  return { status: 'available', eventIds }
}

/** Inspect today's authoritative shards before spending scarce scoring capacity. A full physical shard is
 * reported as a fresh shard's capacity, so rollover costs zero model calls without imposing a daily cap. */
export function inspectFeedCapacity(
  repoRoot: string,
  date: string,
  dailyCap = NEWS.feedItemsDailyCap,
  dailyMaxBytes = NEWS.feedItemsDailyMaxBytes,
): FeedCapacitySnapshot {
  let lock: number | undefined
  try {
    lock = acquireRetainedFlockSync(firehoseLockPath(repoRoot, date), {
      waitMs: 2_000,
      busyMessage: `firehose partition busy: ${date}`,
    })
  } catch { return { status: 'io_failure' } }
  try {
  const itemCap = Math.max(0, Math.floor(dailyCap))
  const byteCap = Math.max(0, Math.floor(dailyMaxBytes))
  let files: ReturnType<typeof localFirehoseFiles>
  try { files = localFirehoseFiles(repoRoot, date) }
  catch { return { status: 'io_failure' } }
  if (!contiguousFirehoseFiles(files)) return { status: 'io_failure' }
  const active = scanMutablePartition(repoRoot, date, files)
  if (!active.ok) return { status: 'io_failure' }
  // Scoring preflight reserves for the largest accepted row. Once the active shard cannot guarantee one,
  // advertise the next empty shard now; append will make that rollover atomically for the actual row.
  const rolls = itemCap > 0 && byteCap > 0
    && (active.count >= itemCap || (active.size > 0 && byteCap - active.size < MAX_FEED_ITEM_BYTES))
  const itemCount = rolls ? 0 : active.count
  const bytes = rolls ? 0 : active.size
  return {
    status: 'available',
    itemCount,
    bytes,
    remainingItems: Math.max(0, itemCap - itemCount),
    remainingBytes: Math.max(0, byteCap - bytes),
    eventIds: active.eventIds,
  }
  } finally {
    releaseRetainedFlock(lock)
  }
}

function writeLineFully(fd: number, line: Buffer): void {
  let offset = 0
  while (offset < line.length) {
    const n = fs.writeSync(fd, line, offset, line.length - offset)
    if (n <= 0) throw new Error('feed append made no progress')
    offset += n
  }
}

/**
 * Append per-item records, honoring per-SHARD row and byte caps. `written` is the exact ordered INPUT prefix
 * now known durable: it includes event ids already present from a prior crash plus rows completed here.
 * Each new row records its pre-offset and rolls back a short/failed write, so a retry never duplicates a
 * confirmed prefix or glues itself behind a torn tail. Never throws.
 */
export function appendFeedItems(
  repoRoot: string,
  date: string,
  items: FeedItem[],
  dailyCap = NEWS.feedItemsDailyCap,
  dailyMaxBytes = NEWS.feedItemsDailyMaxBytes,
  options: AppendFeedItemsOptions = {},
): AppendFeedItemsResult {
  if (!items.length) return { status: 'complete', written: 0, unwritten: 0, appendedEventIds: [] }
  let fp = firehosePath(repoRoot, date)
  let fd: number | undefined
  let lock: number | undefined
  let currentExists = false
  let written = 0
  const appendedEventIds: string[] = []
  try {
    fs.mkdirSync(path.dirname(fp), { recursive: true })
    lock = acquireRetainedFlockSync(firehoseLockPath(repoRoot, date), {
      waitMs: 2_000,
      busyMessage: `firehose partition busy: ${date}`,
    })
    const itemCap = Math.max(0, Math.floor(dailyCap))
    const byteCap = Math.max(0, Math.floor(dailyMaxBytes))
    const files = localFirehoseFiles(repoRoot, date)
    if (!contiguousFirehoseFiles(files)) return { status: 'io_failure', written: 0, unwritten: items.length, appendedEventIds }
    let currentIndex = files.at(-1)?.index ?? 0
    const partition = scanMutablePartition(repoRoot, date, files)
    if (!partition.ok) return { status: 'io_failure', written: 0, unwritten: items.length, appendedEventIds }
    const eventIds = partition.eventIds
    let itemCount = partition.count
    let fileSize = partition.size
    if (files.length) {
      fp = files.at(-1)!.file
      currentExists = true
    }
    const writeLine = options.writeLine || writeLineFully
    const acknowledgedEventIds = options.acknowledgedEventIds

    const closeCurrent = () => {
      if (fd !== undefined) try { fs.closeSync(fd) } catch { /* a synced row is already durable */ }
      fd = undefined
    }

    const roll = () => {
      closeCurrent()
      currentIndex++
      fp = firehosePath(repoRoot, date, currentIndex)
      currentExists = false
      itemCount = 0
      fileSize = 0
    }

    for (const item of items) {
      // A process may have crashed after completing this line but before saving seen/backlog cleanup.
      // Event identity makes that completed prefix idempotent: acknowledge it, never append a duplicate.
      if (eventIds.has(item.event_id) || acknowledgedEventIds?.has(item.event_id)) {
        written++
        continue
      }

      if (itemCap <= 0 || byteCap <= 0) {
        return { status: 'cap', cap: itemCap <= 0 ? 'items' : 'bytes', written, unwritten: items.length - written, appendedEventIds }
      }

      let line: Buffer
      try { line = Buffer.from(`${JSON.stringify(item)}\n`, 'utf8') }
      catch { return { status: 'io_failure', written, unwritten: items.length - written, appendedEventIds } }
      if (line.length > byteCap) return { status: 'cap', cap: 'bytes', written, unwritten: items.length - written, appendedEventIds }
      if (itemCount >= itemCap || fileSize + line.length > byteCap) roll()

      if (fd === undefined) {
        fd = fs.openSync(fp, currentExists ? 'a' : 'ax+')
        currentExists = true
        // The partition flock prevents another writer from changing the shard set while this descriptor
        // is open. Validate once per shard instead of rescanning the directory for every appended item.
        const currentFiles = localFirehoseFiles(repoRoot, date)
        if (!contiguousFirehoseFiles(currentFiles) || currentFiles.at(-1)?.index !== currentIndex) {
          return { status: 'io_failure', written, unwritten: items.length - written, appendedEventIds }
        }
      }
      const preOffset = fs.fstatSync(fd).size
      // A second writer would invalidate both cap arithmetic and rollback ownership. Fail closed instead
      // of truncating bytes we did not write.
      if (preOffset !== fileSize) return { status: 'io_failure', written, unwritten: items.length - written, appendedEventIds }
      try {
        writeLine(fd, line)
        if (fs.fstatSync(fd).size !== preOffset + line.length) throw new Error('feed append was short')
        // Size alone only proves the kernel accepted the bytes. Flush each independently recoverable row
        // before acknowledging it so `written` means durable across a process/host crash, not just buffered.
        fs.fsyncSync(fd)
        // File fsync does not guarantee a newly-created directory entry. Sync the parent before the first
        // acknowledgement from this append invocation; harmless for an existing file, essential on day one.
        fsyncParent(fp)
      } catch {
        try { fs.ftruncateSync(fd, preOffset) } catch { /* next scan removes only the torn final fragment */ }
        return { status: 'io_failure', written, unwritten: items.length - written, appendedEventIds }
      }
      fileSize += line.length
      itemCount++
      eventIds.add(item.event_id)
      appendedEventIds.push(item.event_id)
      written++
    }
    return { status: 'complete', written, unwritten: 0, appendedEventIds }
  } catch {
    return { status: 'io_failure', written, unwritten: items.length - written, appendedEventIds }
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd) } catch { /* the row boundary was already checked; retry remains idempotent */ }
    }
    if (lock !== undefined) releaseRetainedFlock(lock)
  }
}

export interface FeedSnapshot {
  items: FeedItem[]
  cycles: CycleSummary[]
}

export interface ReadFeedOptions {
  now?: () => Date
  maxItems?: number
  archiveDir?: string
  applyActiveWeights?: boolean
  /** Worker callers carry the authoritative process's current weights across the thread boundary. */
  rankWeights?: ReturnType<typeof getRankWeights>
  predicate?: (it: FeedItem) => boolean
  /** Only the rows of these events, and no cycle summaries. Far cheaper than a predicate, which sees every row dressed. */
  eventIds?: ReadonlySet<string>
  dedupMaxScan?: number
  /** Sparse identity lookups must keep the ingest-time canonical group. Re-clustering only the filtered
   * subset can replace that group with a different representative and split one story into two. */
  preservePersistedDedupGroups?: boolean
}

/**
 * Read the last `days` logical firehose partitions (today first) and split records by kind. Items come back
 * newest-first, capped, corrupt lines skipped — same tolerance discipline as the ledger readers.
 */
export function readFeed(repoRoot: string, days = 2, opts: ReadFeedOptions = {}): FeedSnapshot {
  const now = opts.now || (() => new Date())
  const maxItems = opts.maxItems && opts.maxItems > 0 ? opts.maxItems : 1000
  const archiveDir = opts.archiveDir || '' // Google Drive mount folder — read older days from here after local prune
  // when a predicate filters, it must see CURRENT-weight scores/bands (same rule as searchFeed) — a
  // stale persisted band would disagree with what the wire displays after a Scoring-panel edit.
  // Idempotent, so the display re-apply on the capped page below is a no-op.
  const weightsForPredicate = opts.predicate && opts.applyActiveWeights !== false ? opts.rankWeights || getRankWeights() : null
  // Must include the BODY floor too (news/impact-floor.ts), or a band filter (e.g. band=pick) tests an
  // item against its stale headline-only score and can drop exactly the item this feature exists to
  // rescue — before the later withActiveWeights() pass on the capped page ever gets a chance to correct
  // it (Codex review, PR #350).
  const bodiesForPredicate = weightsForPredicate ? bodyVerdicts(STATE_DIR) : undefined
  const items: FeedItem[] = []
  const cycles: CycleSummary[] = []
  for (let d = 0; d < Math.max(1, days); d++) {
    const date = new Date(now().getTime() - d * 86_400_000).toISOString().slice(0, 10)
    const texts = readFirehoseTexts(repoRoot, date, archiveDir)
    if (texts == null) continue // not on local disk or in the archive (pruned, gap, or never here)
    for (const text of texts) {
      for (const ln of text.split('\n')) {
        const t = ln.trim()
        if (!t || (opts.eventIds && !namesEvent(t, opts.eventIds))) continue
        try {
          const o = JSON.parse(t)
          if (o?.kind === 'item') {
            // filter at the push site (post-hydrate), so the early-stop below counts MATCHES — a sparse
            // filter (e.g. one commodity) still fills its window instead of stopping at maxItems raw lines
            const h = hydrate(o as FeedItem)
            if (weightsForPredicate) applyActiveWeightsTo(h, weightsForPredicate, bodiesForPredicate)
            if ((!opts.eventIds || opts.eventIds.has(h.event_id)) && (!opts.predicate || opts.predicate(h))) items.push(h)
          } else if (o?.kind === 'cycle_summary' && !opts.eventIds) cycles.push(o as CycleSummary)
        } catch {
          // corrupt line — skip, never break the wire
        }
      }
    }
    // Days are read NEWEST-first (d=0 is today), so once we have maxItems the older days can only add
    // older items that the slice below would drop anyway — stop early. Keeps a 6-month / all-time window
    // from parsing hundreds of files: it reads just enough recent days to fill the cap.
    if (items.length >= maxItems) break
  }
  items.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''))
  cycles.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''))
  const capped = items.slice(0, maxItems)
  // Re-score under the CURRENT weights so a panel edit reaches the served wire — but ONLY for the display
  // path. Theme discovery (readRecentThemeItems) opts OUT so a weight edit can't retroactively change which
  // items qualify for clustering: it uses the persisted ingest-time scores (which already reflect the
  // weights in force when each item was ingested). Default on, so every display consumer is unaffected.
  if (opts.applyActiveWeights !== false) withActiveWeights(capped, opts.rankWeights)
  if (!opts.preservePersistedDedupGroups) {
    withDedup(capped, opts.dedupMaxScan) // story-cluster the served window so the wire shows one row per story
  }
  return { items: capped, cycles }
}

// ---- archive-spanning filtered search ----------------------------------------------------------------
// Unlike readFeed (which returns the newest N items in a day-window and early-stops at maxItems REGARDLESS
// of any filter), searchFeed keeps walking OLDER days until it has filled a page of items that actually
// MATCH the predicate — or it reaches the archive floor / a scan budget. That is what kills the "false
// nothing": a sparse filter (e.g. Aerospace & Defense in the UAE) finds matches buried deep in history
// instead of stopping at the newest 6,000 items. Paging keeps the stable (ts,event_id) identity and, when
// a request stops on its hard work bound, an exact physical resume point inside the logical day.

export interface SearchCursor {
  ts: string
  id: string // idKey (event_id, url fallback) — breaks ts ties so paging is loss-free at minute granularity
  /** Exact physical resume point used only when a line/page budget stops inside a sharded logical day. */
  scanDate?: string
  scanShard?: number
  scanLine?: number
}
export interface SearchOpts {
  predicate: (it: FeedItem) => boolean
  now?: () => Date
  archiveDir?: string
  limit?: number // page size (matches to return); default 60
  maxDaysScan?: number // hard ceiling on calendar days walked; default 400 (~archive depth)
  maxLinesScan?: number // hard ceiling on lines parsed per call (the fs-read DoS guard); default 300k
  fromDate?: string // YYYY-MM-DD inclusive older bound; omit = walk to the archive floor
  toDate?: string // YYYY-MM-DD inclusive newer bound; omit = today
  cursor?: SearchCursor | null // resume after this page; new cursors also carry an exact storage position
  applyActiveWeights?: boolean // re-score the returned page under current weights (default on, like readFeed)
  rankWeights?: ReturnType<typeof getRankWeights> // the current weights, from a caller on another thread
}
export interface SearchSnapshot {
  items: FeedItem[]
  nextCursor: SearchCursor | null // null = no more pages (archive floor reached within budget)
  scannedThroughDate: string | null // the OLDEST day actually parsed — what "searched all history back to <date>" shows
  exhausted: boolean // true = reached the archive floor / fromDate; false = stopped on a page or a budget
}

const dayKey = (now: () => Date) => now().toISOString().slice(0, 10)
// The cursor's tie-break key: the event_id (always set on real firehose items — EVT-<sha256-12 of
// headline|url>), falling back to url so the (ts, key) ordering stays a TOTAL order even on an
// out-of-contract line with an empty event_id. Without the fallback, >limit same-ts items that all had
// an empty event_id would collapse to one indistinguishable cursor and silently drop every one past the
// first across a page boundary (a "false nothing").
const idKey = (it: FeedItem): string => it.event_id || it.url || ''
// item is strictly AFTER the cursor in (ts desc, idKey desc) order → belongs on a later page
function afterCursor(it: FeedItem, c: SearchCursor | null | undefined): boolean {
  if (!c) return true
  if (it.ts !== c.ts) return it.ts < c.ts
  return idKey(it) < c.id
}

export function searchFeed(repoRoot: string, opts: SearchOpts): SearchSnapshot {
  const now = opts.now || (() => new Date())
  const archiveDir = opts.archiveDir || ''
  const limit = opts.limit && opts.limit > 0 ? opts.limit : 60
  const maxDaysScan = opts.maxDaysScan && opts.maxDaysScan > 0 ? opts.maxDaysScan : 400
  const maxLinesScan = opts.maxLinesScan && opts.maxLinesScan > 0 ? opts.maxLinesScan : 300_000
  const validDay = (value: unknown): value is string => typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  const storageCursor = opts.cursor && validDay(opts.cursor.scanDate)
    && Number.isSafeInteger(opts.cursor.scanShard) && opts.cursor.scanShard! >= 0 && opts.cursor.scanShard! <= 999_999
    && Number.isSafeInteger(opts.cursor.scanLine) && opts.cursor.scanLine! >= -1
    ? { date: opts.cursor.scanDate, shard: opts.cursor.scanShard!, line: opts.cursor.scanLine! }
    : null
  // Guard the start day against a malformed cursor.ts / toDate (e.g. "abc", or an impossible "2026-13-45"):
  // it feeds the date arithmetic below, and new Date(NaN).toISOString() THROWS — which would otherwise
  // surface as an unhandled 500 (and a raw-error leak) from the /api/news/search route. Fall back to today.
  const rawStart = storageCursor?.date || opts.cursor?.ts.slice(0, 10) || opts.toDate || dayKey(now)
  const startDate = Number.isNaN(Date.parse(`${rawStart}T00:00:00Z`)) ? dayKey(now) : rawStart
  // The real archive floor: the OLDEST day that actually has a firehose file (local or in the cloud
  // archive). Bounding the walk to it makes `exhausted` honest — we know when there is genuinely no older
  // data, instead of walking maxDaysScan empty days and reporting a false "maybe more".
  const available = listFirehoseDates(repoRoot, archiveDir)
  const floorDate = opts.fromDate || available[available.length - 1] || startDate

  const matches: FeedItem[] = []
  let linesScanned = 0
  let scannedThroughDate: string | null = null
  let reachedFloor = false
  let budgetStop = false
  let storageStop: { date: string; position: DayScanPosition } | null = null
  // Re-score under the CURRENTLY-active weights BEFORE the predicate runs — not after, on the page. The
  // wire displays each item's current-weight band (readFeed applies the same weights), and the band filter
  // must match what the wire shows. A persisted ingest-time band can differ from the current-weight band
  // after a Scoring-panel edit; filtering the predicate on the stale persisted band would permanently omit
  // rows that are now in the selected band (or admit rows that no longer are). Skipped only when a caller
  // opts out of active weights (applyActiveWeights === false) — then the predicate sees the persisted band,
  // consistent with a non-re-scored view. The final page re-apply below is then a no-op (idempotent).
  const weightsForPredicate = opts.applyActiveWeights !== false ? opts.rankWeights || getRankWeights() : null
  // Must include the BODY floor too — see the matching comment in readFeed (Codex review, PR #350).
  const bodiesForPredicate = weightsForPredicate ? bodyVerdicts(STATE_DIR) : undefined

  for (let d = 0; d < maxDaysScan; d++) {
    const date = new Date(new Date(`${startDate}T00:00:00Z`).getTime() - d * 86_400_000).toISOString().slice(0, 10)
    if (date < floorDate) { reachedFloor = true; break }
    const storageResume = d === 0 && storageCursor?.date === date
      ? { shard: storageCursor.shard, line: storageCursor.line }
      : null
    let pageStop = false
    const scanned = scanDayItems(repoRoot, date, archiveDir, {
      maxLines: Math.max(0, maxLinesScan - linesScanned),
      start: storageResume,
    }, (it) => {
      if (weightsForPredicate) applyActiveWeightsTo(it, weightsForPredicate, bodiesForPredicate)
      if ((!storageCursor && !afterCursor(it, opts.cursor)) || !opts.predicate(it)) return true
      // Stop BEFORE consuming the first match beyond the requested page. The exact storage cursor makes
      // that row the first candidate on the next call, without parsing the rest of an uncapped day.
      if (matches.length >= limit) { pageStop = true; return false }
      matches.push(it)
      return true
    })
    linesScanned += scanned.lines
    if (scanned.lines > 0) scannedThroughDate = date
    if (!scanned.complete && scanned.next) {
      storageStop = { date, position: scanned.next }
      budgetStop = !pageStop
      break
    }
    if (date === floorDate) { reachedFloor = true; break }
    if (d === maxDaysScan - 1) {
      budgetStop = true
      const nextDate = new Date(new Date(`${date}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10)
      storageStop = { date: nextDate, position: { shard: 999_999, line: -1 } }
    }
  }

  // newest-first, ties broken by idKey desc — the same total order the cursor encodes
  matches.sort((a, b) => (a.ts !== b.ts ? (a.ts < b.ts ? 1 : -1) : idKey(a) < idKey(b) ? 1 : -1))
  const page = matches.slice(0, limit)
  if (opts.applyActiveWeights !== false) withActiveWeights(page, opts.rankWeights)
  withDedup(page)

  const hasMore = storageStop !== null || (budgetStop && !reachedFloor)
  const last = page[page.length - 1]
  const nextCursor: SearchCursor | null = !hasMore || !storageStop
    ? null
    : {
        ts: last?.ts || `${storageStop.date}T23:59:59Z`,
        id: last ? idKey(last) : '￿',
        scanDate: storageStop.date,
        scanShard: storageStop.position.shard,
        scanLine: storageStop.position.line,
      }
  return { items: page, nextCursor, scannedThroughDate, exhausted: reachedFloor && storageStop === null }
}

// ---- targeted single-item lookup -------------------------------------------------------------------
// readFeed answers "the newest N items in the last D days" — the right shape for the WIRE, and the wrong
// shape for "give me THIS event's stored record". A reader that opens an event needs the item's own
// persisted fields (its RSS lede, its story-cluster id, its filing nature), and readFeed's window loses
// them twice over: the maxItems cap slices out anything past the newest N even on the SAME day (a busy
// day ingests thousands), and the day window forgets anything older than it — while the wire itself
// happily displays matches from the whole archive (searchFeed). The result was a reader that fell back to
// the bare headline for an item whose full body was sitting on disk. This is the lookup that closes that
// gap: archive-aware, budgeted, and exact.

export interface FindFeedItemOpts {
  now?: () => Date
  archiveDir?: string // Google Drive mount — read days already pruned from the local inbox
  // The item's own `ts`, straight from the wire row the caller is displaying. A HINT ONLY: it decides
  // WHICH day-file to open, never WHETHER a record matches (the event_id comparison is the sole
  // authority), so a wrong or hostile hint can only fail to find the record — exactly like today.
  tsHint?: string
  daysBack?: number // no-hint fallback: how many days back to walk (default FIND_DAYS_BACK)
  maxLinesScan?: number // hard ceiling on lines parsed (default FIND_MAX_LINES)
}

// No-hint bounds. A caller without a `ts` (a direct API hit, an older client) gets a walk that is wide
// enough to cover the recent wire but can never stall a request behind the whole archive. A caller WITH
// a hint reads at most two day-files and is unaffected by these.
const FIND_DAYS_BACK = 14
const FIND_MAX_LINES = 150_000

/**
 * The stored firehose record for ONE event_id, or null: the newest one, with its persisted fields and its
 * `dedup_group` exactly as the ingester wrote it, which is what lets a caller find the other outlets
 * carrying the same story. Same hydrate, archive fallback and corrupt-line tolerance as the wire.
 *
 * With `tsHint` the walk is pinned to that calendar day plus the day before (a UTC-boundary / clock-skew
 * guard), so the cost is one or two day-files no matter how deep the archive goes. Without one it walks
 * back `daysBack` days, each under the line budget.
 */
export function findFeedItemById(repoRoot: string, eventId: string, opts: FindFeedItemOpts = {}): FeedItem | null {
  const id = String(eventId || '').trim()
  if (!id) return null
  const now = opts.now || (() => new Date())
  const today = dayKey(now)
  const hintDay = opts.tsHint && !Number.isNaN(Date.parse(opts.tsHint)) ? new Date(opts.tsHint).toISOString().slice(0, 10) : ''
  // A hint from the FUTURE (a skewed client clock, or a hostile caller) must not start the walk after
  // today and read forward into days that cannot exist — clamp it to today.
  const clampedHintDay = hintDay ? (hintDay <= today ? hintDay : today) : ''
  // An event near midnight can be written to the NEXT day's file — the item's `ts` and the ingester's
  // write time are stamped independently — so when the hint is strictly before today, also check the
  // day after it, not just the day itself and the day before.
  const hasNextDay = clampedHintDay !== '' && clampedHintDay < today
  const anchor = clampedHintDay
    ? (hasNextDay ? new Date(new Date(`${clampedHintDay}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10) : clampedHintDay)
    : today
  // hint → the day after (if the hint isn't today), the item's own day, then the day before it (a
  // UTC-boundary / clock-skew guard). No hint → today walking back `daysBack` days.
  const span = hintDay ? (hasNextDay ? 2 : 1) : Math.max(0, opts.daysBack ?? FIND_DAYS_BACK)

  for (let d = 0; d <= span; d++) {
    const date = new Date(new Date(`${anchor}T00:00:00Z`).getTime() - d * 86_400_000).toISOString().slice(0, 10)
    let found: FeedItem | null = null
    scanDayItems(repoRoot, date, opts.archiveDir || '', { maxLines: opts.maxLinesScan ?? FIND_MAX_LINES, eventIds: new Set([id]) }, (it) => {
      if (it.event_id !== id) return true
      found = it
      return false
    })
    if (found) return found
  }
  return null
}
