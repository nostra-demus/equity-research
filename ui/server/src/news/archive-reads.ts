import { moduleWorker } from '../module-worker'
import { NEWS, REPO_ROOT } from '../config'
import { findFeedItemById, readFeed, searchFeed, type FeedSnapshot, type SearchOpts, type SearchSnapshot } from './feed'
import { hasAnyFilter, matchesFeedFilters, type FeedFilterQuery } from './feed-filter'
import { invalidateBodyVerdicts } from './impact-floor'
import { getRankWeights } from './rank-weights'
import type { FeedItem } from './types'

// The wire and the archive search walk up to a year of day files in one go. Beside the engine, never on the thread
// that answers every page: a search that finds nothing took nine seconds on one month of news, and nobody else got an
// answer meanwhile. As with the facets there is no fallback on that thread: a failed read is an error and the next one
// starts a fresh worker. Two of them, so that the wire and a story someone opens do not wait for a long walk.
const wireReader = moduleWorker(new URL(import.meta.url))
const deepReader = moduleWorker(new URL(import.meta.url))

type Weights = ReturnType<typeof getRankWeights>
type Search = Omit<SearchOpts, 'predicate' | 'now' | 'rankWeights'>

export function searchHere(root: string, filters: FeedFilterQuery, opts: Search, rankWeights: Weights): SearchSnapshot {
  invalidateBodyVerdicts() // a story read a moment ago, on the engine's thread, counts at once
  return searchFeed(root, { ...opts, rankWeights, predicate: (it) => matchesFeedFilters(it, filters) })
}
export function windowHere(root: string, days: number, filters: FeedFilterQuery, maxItems: number, archiveDir: string, rankWeights: Weights, nowISO = new Date().toISOString()): FeedSnapshot {
  invalidateBodyVerdicts()
  return readFeed(root, days, { now: () => new Date(nowISO), maxItems, archiveDir, rankWeights, ...(hasAnyFilter(filters) ? { predicate: (it) => matchesFeedFilters(it, filters) } : {}) })
}
export function storyHere(root: string, eventId: string, tsHint: string | undefined, archiveDir: string, nowISO: string, rankWeights: Weights): StoryRows {
  const now = () => new Date(nowISO)
  const recent = readFeed(root, 2, { now, maxItems: 2000, archiveDir, rankWeights }).items
  return { recent, stored: recent.find((it) => it.event_id === eventId) || findFeedItemById(root, eventId, { now, archiveDir, tsHint }) }
}
/** One story's own row, from anywhere in the archive, and the last two days around it. */
export interface StoryRows { recent: FeedItem[]; stored: FeedItem | null }

/** The scoring weights live in the engine's memory, so each read takes them along. */
export const searchArchive = (filters: FeedFilterQuery, opts: Omit<Search, 'archiveDir'>, root = REPO_ROOT): Promise<SearchSnapshot> =>
  deepReader('searchHere', [root, filters, { ...opts, archiveDir: NEWS.newsArchiveDir }, getRankWeights()])
export const readWindow = (days: number, filters: FeedFilterQuery, maxItems: number, root = REPO_ROOT, now = new Date()): Promise<FeedSnapshot> =>
  (days > 2 ? deepReader : wireReader)('windowHere', [root, days, filters, maxItems, NEWS.newsArchiveDir, getRankWeights(), now.toISOString()])
export const readStory = (eventId: string, o: { root: string; tsHint?: string; archiveDir?: string; now: Date }): Promise<StoryRows> =>
  wireReader('storyHere', [o.root, eventId, o.tsHint, o.archiveDir || '', o.now.toISOString(), getRankWeights()])
