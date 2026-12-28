// The production archive is large enough that a full facet recount takes seconds. It must remain complete,
// but it must never run on Fastify's event-loop thread or make every other endpoint wait behind it.
// Run: npx tsx test/facets-service.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { computeFacetsAsync, invalidateAndWarmFacets } from '../src/news/facets-service'
import type { FeedItem } from '../src/news/types'

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'facets-service-'))
const day = '2026-08-27'
const inbox = path.join(repo, 'screener', 'inbox')
const firehose = path.join(inbox, `${day}_firehose.ndjson`)

const item = (eventId: string, country: string, headline: string): FeedItem => ({
  kind: 'item', event_id: eventId, ts: `${day}T10:00:00Z`, headline,
  url: `https://example.com/${eventId}`, domain: 'example.com', source_name: 'Example Wire', via: 'rss',
  region: country === 'AE' ? 'ME' : 'US', country, input_nature: 'news_headline', triage_score: 60,
  band: 'watch', triage_reason: 'test', relevance: 'material', event_types: ['product'],
  issuer_linkage: 'primary', companies: [], size_bucket: 'unknown', dedup_status: 'new', inboxed: true,
})

fs.mkdirSync(inbox, { recursive: true })
fs.writeFileSync(firehose, `${JSON.stringify(item('EVT-WORKER-1', 'AE', 'UAE company expands'))}\n`)

// A worker thread has its own copy of node:fs, so any archive read seen HERE is the build running on the
// server's thread. Counting an event-loop turn is not enough: it also passes when the worker fails to start
// and a fallback then freezes this thread, which is exactly how the frozen engine went unnoticed.
const mainThreadArchiveReads: string[] = []
const fsAny = fs as any
const originals = new Map<string, unknown>()
for (const name of Object.keys(fsAny).filter((key) => /^(?:open|read|stat|lstat|exists).*Sync$/.test(key))) {
  originals.set(name, fsAny[name])
  fsAny[name] = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].startsWith(inbox)) mainThreadArchiveReads.push(name)
    return (originals.get(name) as (...values: unknown[]) => unknown).apply(fs, args)
  }
}

try {
  const first = await computeFacetsAsync(repo, {})
  assert.equal(first.total, 1)
  assert.equal(first.countries.find((row) => row.key === 'AE')?.count, 1)

  const cached = await computeFacetsAsync(repo, {})
  assert.strictEqual(cached, first, 'an identical request reuses the warm response snapshot')

  fs.appendFileSync(firehose, `${JSON.stringify(item('EVT-WORKER-2', 'US', 'US company reports'))}\n`)
  invalidateAndWarmFacets(repo)
  const refreshed = await computeFacetsAsync(repo, {})
  assert.equal(refreshed.total, 2, 'ingest invalidation refreshes the complete filter universe')
  assert.equal(refreshed.countries.find((row) => row.key === 'US')?.count, 1)

  assert.deepEqual(mainThreadArchiveReads, [], 'the archive is never read on the thread that serves requests')

  console.log('\nfacets-service.test.ts: 6 passed')
} finally {
  for (const [name, original] of originals) fsAny[name] = original
  fs.rmSync(repo, { recursive: true, force: true })
}
