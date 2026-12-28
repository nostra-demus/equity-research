// Non-blocking service boundary for archive-wide facets.
//
// computeFacets is intentionally synchronous: it walks date-partitioned files and builds compact rows.
// That is useful inside a dedicated worker, but on the server's own thread it freezes the whole control
// plane for 5-14 seconds on the live archive — long enough to time out every in-flight request and the
// provider boundary proof, which refuses a run. This service gives the server three durable properties:
//   1. the expensive build runs in one background worker, NEVER on the request/event-loop thread;
//   2. identical callers join one in-flight build and then use a bounded response cache;
//   3. startup and every successful ingest pre-warm the unfiltered geography/company universe.
// There is deliberately no main-thread fallback. The previous one hid a worker that could not start (a bare
// `.ts` worker does not inherit the tsx loader), so every ingest silently froze the engine instead. A failed
// build now rejects, the filter request reports it, and the next call starts a fresh worker.

import { moduleWorker } from '../module-worker'
import type { FeedFilterQuery } from './feed-filter'
import type { Facets } from './facets'

interface CachedFacets {
  facets: Facets
  expiresAt: number
}

const RESPONSE_TTL_MS = 10 * 60 * 1000
const MAX_RESPONSE_CACHE = 32

const facetsWorker = moduleWorker(new URL('./facets.ts', import.meta.url))
let generation = 0
const responseCache = new Map<string, CachedFacets>()
const inFlight = new Map<string, Promise<Facets>>()

function cacheKey(repoRoot: string, archiveDir: string, query: FeedFilterQuery): string {
  return JSON.stringify([repoRoot, archiveDir, query])
}

function trimResponseCache(): void {
  while (responseCache.size > MAX_RESPONSE_CACHE) {
    const oldest = responseCache.keys().next().value
    if (oldest === undefined) return
    responseCache.delete(oldest)
  }
}

/** Compute archive facets without blocking the server event loop. Identical concurrent requests share one
 * worker job; completed responses stay warm until the next ingest invalidates them or the TTL expires. */
export function computeFacetsAsync(
  repoRoot: string,
  query: FeedFilterQuery,
  opts: { archiveDir?: string } = {},
): Promise<Facets> {
  const archiveDir = opts.archiveDir || ''
  const key = cacheKey(repoRoot, archiveDir, query)
  const now = Date.now()
  const cached = responseCache.get(key)
  if (cached && cached.expiresAt > now) {
    // Map insertion order is the LRU order. Refresh the hit without copying the large response.
    responseCache.delete(key)
    responseCache.set(key, cached)
    return Promise.resolve(cached.facets)
  }
  if (cached) responseCache.delete(key)

  const existing = inFlight.get(key)
  if (existing) return existing
  const buildGeneration = generation
  const build = facetsWorker<Facets>('computeFacets', [repoRoot, query, { archiveDir }])
    .then((facets) => {
      if (generation === buildGeneration) {
        responseCache.set(key, { facets, expiresAt: Date.now() + RESPONSE_TTL_MS })
        trimResponseCache()
      }
      return facets
    })
    .finally(() => { if (inFlight.get(key) === build) inFlight.delete(key) })
  inFlight.set(key, build)
  return build
}

/** Build the complete filter universe ahead of the reader's first click. Safe to call repeatedly.
 * Best effort: nobody awaits a warm-up, so a failed one is logged (error class only — a worker error can
 * contain machine paths) and the next request simply builds on demand. */
export async function warmFacets(repoRoot: string, opts: { archiveDir?: string } = {}): Promise<void> {
  try { await computeFacetsAsync(repoRoot, {}, opts) } catch (error: any) {
    console.error(`[news-facets] background index build failed (${error?.name || 'Error'}); it will be retried on the next request`) // eslint-disable-line no-console
  }
}

/** A successful ingest changed today's partition. Drop every response snapshot and the worker's row cache,
 * then rebuild the unfiltered universe in the background. The worker handles messages in order, so the
 * rebuild below always sees the invalidated cache. */
export function invalidateAndWarmFacets(repoRoot: string, opts: { archiveDir?: string } = {}): void {
  generation++
  responseCache.clear()
  inFlight.clear()
  void facetsWorker('invalidateFacets', []).catch(() => { /* a dead worker holds no cache; warm reports it */ })
  void warmFacets(repoRoot, opts)
}
