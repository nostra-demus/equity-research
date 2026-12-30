// A wide read of the news archive must not hold the engine, and must give the same answer as a read in place.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { readStory, readWindow, searchArchive, searchHere, windowHere } from '../src/news/archive-reads'
import { findFeedItemById, readFeed } from '../src/news/feed'
import { getRankWeights } from '../src/news/rank-weights'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-reads-'))
const inbox = path.join(root, 'screener', 'inbox')
fs.mkdirSync(inbox, { recursive: true })
const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10)
const row = (date: string, n: number, extra: Record<string, unknown> = {}) => JSON.stringify({
  kind: 'item', ts: `${date}T00:00:00Z`, event_id: `EVT-${date}-${n}`, headline: `Company ${n} signs a supply contract for power equipment worth ${n} million`,
  url: `https://example.com/${date}/${n}`, source_name: 'Example', triage_score: 50, band: 'watch', dedup_group: `GRP-${date}-${n}`, ...extra,
})
for (let back = 0; back < 12; back++) {
  const date = day(back)
  const rows = Array.from({ length: 2_500 }, (_, n) => row(date, n))
  if (back === 9) rows[1_200] = row(date, 1_200, { country: 'United Arab Emirates', note: 'names "EVT-elsewhere" in its text', related: [{ event_id: 'EVT-nested' }] })
  rows.push(JSON.stringify({ kind: 'cycle_summary', ts: `${date}T01:00:00Z` }), '{ broken', '{"kind":"item","event_id":"EVT-\\u12zz","headline":"a damaged id"}')
  fs.writeFileSync(path.join(inbox, `${date}_firehose.ndjson`), rows.join('\n') + '\n')
}

/** The longest time the engine's own thread was held while something ran. */
async function longestHold(run: () => Promise<unknown>): Promise<number> {
  let worst = 0; let last = performance.now()
  const timer = setInterval(() => { const now = performance.now(); worst = Math.max(worst, now - last); last = now }, 5)
  await run()
  worst = Math.max(worst, performance.now() - last)
  clearInterval(timer)
  return worst
}

const nowhere = { country: 'Nowhere at all' }
const began = performance.now()
searchHere(root, nowhere, { limit: 60, archiveDir: '' }, getRankWeights())
const inPlace = performance.now() - began
await searchArchive(nowhere, { limit: 60 }, root) // the worker is up
const held = await longestHold(async () => { assert.deepEqual((await searchArchive(nowhere, { limit: 60 }, root)).items, []) })
assert.ok(inPlace > 200, `the archive is large enough to notice (${Math.round(inPlace)} ms in place)`)
assert.ok(held < inPlace / 3, `a wide search holds the engine for ${Math.round(held)} ms, against ${Math.round(inPlace)} ms in place`)

// The same answers as in place, with a filter that finds one old row, and with none.
const emirates = { country: 'United Arab Emirates' }
const found = await searchArchive(emirates, { limit: 60 }, root)
assert.deepEqual(found, searchHere(root, emirates, { limit: 60, archiveDir: '' }, getRankWeights()))
assert.deepEqual(found.items.map((i) => i.event_id), [`EVT-${day(9)}-1200`])
assert.deepEqual(await readWindow(2, {}, 1_000, root), windowHere(root, 2, {}, 1_000, '', getRankWeights()))
assert.deepEqual((await readWindow(12, emirates, 1_000, root)).items.map((i) => i.event_id), [`EVT-${day(9)}-1200`])

// The lookup of a few events reads the raw text first: the right row, by its own id and nothing else on the line.
const old = `EVT-${day(9)}-1200`
assert.equal(findFeedItemById(root, old)?.dedup_group, `GRP-${day(9)}-1200`)
assert.equal(findFeedItemById(root, 'EVT-elsewhere'), null, 'an id in the text of a row is not that row')
assert.equal(findFeedItemById(root, 'EVT-nested'), null, 'nor is an id inside another field')
assert.equal(findFeedItemById(root, 'EVT-missing'), null)
const story = await readStory(old, { root, now: new Date() })
assert.equal(story.stored?.dedup_group, `GRP-${day(9)}-1200`, 'a story older than the wire is found')
assert.deepEqual(story.recent, readFeed(root, 2, { maxItems: 2_000 }).items)
const few = readFeed(root, 12, { eventIds: new Set([old, 'EVT-nested', `EVT-${day(0)}-3`]), maxItems: 10, applyActiveWeights: false, preservePersistedDedupGroups: true })
assert.deepEqual(few.items.map((i) => i.event_id), [`EVT-${day(0)}-3`, old])
assert.deepEqual(few.cycles, [])
const wide = readFeed(root, 12, { predicate: (it) => it.event_id === old || it.event_id === `EVT-${day(0)}-3`, maxItems: 10, applyActiveWeights: false, preservePersistedDedupGroups: true })
assert.deepEqual(few.items, wide.items, 'the same rows as the slow way')

fs.rmSync(root, { recursive: true, force: true })
console.log(`archive-reads.test.ts: all checks passed (${Math.round(inPlace)} ms in place, ${Math.round(held)} ms held)`)
