// Exchanges whose terms forbid programs (NSE and BSE in India, HKEXnews, ASX) are never asked for a page or a
// document: not by a news cycle, not when an event is opened, not by the calendar, not through a redirect. The
// feeds NSE and BSE publish for programs are the one exception. The gaps are listed, not hidden.
// Run: npx tsx test/barred-sources.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { enrichEvent, isSafeFetchUrl, findAlternateSources } from '../src/news/enrich'
import { getCalendar } from '../src/news/events-calendar'
import { fetchFilingDocText, isSafeDocUrl, resolveFilingDocUrl } from '../src/news/filing-doc'
import { runIngestCycle } from '../src/news/runCycle'
import { buildSourcesReport } from '../src/news/source-health'
import { barsPrograms, lookupSource } from '../src/news/sources/approved-domains'

const REPO = path.resolve(import.meta.dirname, '../../..')
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'barred-'))
let passed = 0
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}
const feeds: { url: string; fallback_urls?: string[] }[] = JSON.parse(fs.readFileSync(path.join(REPO, 'frameworks/screener/rss_feeds.json'), 'utf8')).feeds
const published = new Set(feeds.flatMap((f) => [f.url, ...(f.fallback_urls || [])]))
/** Every exchange host, and the servers behind their sites that the old readers used. */
const exchange = (url: string) => /(^|\.)(nseindia\.com|nseindia\.in|bseindia\.com|hkexnews\.hk|hkex\.com\.hk|asx\.com\.au|markitdigital\.com)$/.test(new URL(url).hostname)

const FILINGS = [
  'https://nsearchives.nseindia.com/corporate/ACME_21082026_Outcome.pdf',
  'https://www.nseindia.in/companies-listing/corporate-filings-announcements?symbol=ACME',
  'https://www.bseindia.com/xml-data/corpfiling/AttachLive/acme.pdf',
  'https://www1.hkexnews.hk/listedco/listconews/sehk/2026/0702/file.pdf',
  'https://www.asx.com.au/markets/trade-our-cash-market/announcements.TON?key=2924-03106938-6A1332187',
  'https://cdn-api.markitdigital.com/apiman-gateway/ASX/asx-research/1.0/file/2924-03106938-6A1332187',
]

await check('no page or document address of these exchanges passes the gates', () => {
  for (const url of FILINGS) {
    assert.equal(isSafeFetchUrl(url), false, url)
    assert.equal(isSafeDocUrl(url), false, url)
    assert.equal(resolveFilingDocUrl(url), null, url)
  }
  for (const host of ['nsearchives.nseindia.com', 'www.nseindia.in', 'api.bseindia.com', 'www1.hkexnews.hk', 'www.asx.com.au']) {
    assert.ok(lookupSource(host), `${host} is still a known source`)
    assert.match(barsPrograms(host)!, /^https:\/\//, `${host} names its terms`)
  }
  assert.equal(barsPrograms('www.sebi.gov.in'), null)
})

await check('opening such an event asks the exchange for nothing, and says why', async () => {
  for (const url of FILINGS.slice(0, 5)) {
    const root = tmp(), asked: string[] = []
    fs.mkdirSync(path.join(root, 'screener/inbox'), { recursive: true })
    const day = new Date().toISOString().slice(0, 10)
    fs.writeFileSync(path.join(root, 'screener/inbox', `${day}_firehose.ndjson`), JSON.stringify({ kind: 'item', ts: new Date().toISOString(), event_id: 'E', headline: 'Acme Limited: Outcome of Board Meeting', url,
      source_name: 'Exchange', region: 'IN', input_nature: 'exchange_announcement', companies: [{ name: 'Acme Limited', ticker: 'ACME' }], event_types: ['operational_update'], triage_score: 90 }) + '\n')
    const fetchFn = (async (input: any) => { asked.push(String(input?.url || input)); return new Response('x', { status: 503 }) }) as typeof fetch
    const read = await enrichEvent({ event_id: 'E' }, { repoRoot: root, stateDir: tmp(), force: true, articleProviders: [], fetchFn })
    assert.deepEqual(asked.filter(exchange), [], url)
    assert.match(read.note || '', /does not let programs read/, url)
    assert.match(read.summary || '', /Board Meeting/i, 'the headline is still told')
  }
})

await check('a redirect onto such an exchange is not followed', async () => {
  const asked: string[] = []
  const fetchFn = (async (input: any) => { asked.push(String(input)); return new Response(null, { status: 302, headers: { location: FILINGS[3] } }) }) as typeof fetch
  assert.equal((await fetchFilingDocText('https://www.sebi.gov.in/order.pdf', { fetchFn })).ok, false)
  assert.deepEqual(asked, ['https://www.sebi.gov.in/order.pdf'])
})

await check('such a page is never taken as the other outlet for a blocked story', () => {
  const items = FILINGS.map((url, i) => ({ event_id: `o${i}`, dedup_group: 'g', url, triage_score: 90 }))
  assert.deepEqual(findAlternateSources(items, 'self', 'g', 'bloomberg.com'), [])
})

await check('a whole news cycle and the calendar ask these exchanges only for the feeds they publish', async () => {
  const root = tmp(), asked: string[] = []
  fs.mkdirSync(path.join(root, 'screener/inbox'), { recursive: true }); fs.mkdirSync(path.join(root, 'screener/ledger'), { recursive: true })
  fs.mkdirSync(path.join(root, 'frameworks/screener'), { recursive: true })
  fs.writeFileSync(path.join(root, 'frameworks/screener/rss_feeds.json'), JSON.stringify({ feeds: feeds.filter((f) => exchange(f.url)) }))
  const fetchFn = (async (input: any) => { asked.push(String(input?.url || input)); return new Response('', { status: 404 }) }) as typeof fetch
  const config: any = { groqApiKey: 'k', groqModel: 'm', groqBaseUrl: 'https://llm.test/v1', groqRpm: 0, groqTpm: 0, triageBatch: 12, groqDailyReqCap: 9999, groqDailyTokenCap: 9e9, pickThreshold: 70, watchThreshold: 40, rankBoostWeight: 1, inboxMaxRows: 40,
    feedItemsDailyCap: 5000, triageMaxTokens: 900, rssEnabled: true, rssFeedsPath: 'frameworks/screener/rss_feeds.json', rssTimeoutMs: 1000, rssConcurrency: 4, rssPerHostGapMs: 0, govDataEnabled: false, redditEnabled: false,
    gdeltLookbackMin: 40, gdeltBaseUrl: 'https://gdelt.test', gdeltChunkSize: 10, gdeltChunkGapMs: 0, gdeltBackoffCyclesOn429: 1, pollIntervalMin: 5, anthropicFallbackEnabled: false }
  await runIngestCycle({ repoRoot: root, stateDir: tmp(), config, fetchFn, sleep: async () => {} })
  assert.ok(asked.some((url) => url.includes('nsearchives.nseindia.com/content/RSS/')), "India's own feeds are still read")
  const calendar = await getCalendar({ fetchFn, stateDir: tmp() })
  assert.deepEqual([...new Set(asked.filter(exchange))].filter((url) => !published.has(url)), [])
  assert.deepEqual(calendar!.health.filter((h) => h.not_read).map((h) => h.source), ['nse'])
})

await check('the feed list holds nothing of theirs but the feeds NSE and BSE publish', () => {
  for (const url of published) if (exchange(url)) assert.match(url, /^https:\/\/(nsearchives\.nseindia\.com\/content\/RSS\/|www\.bseindia\.com\/data\/xml\/)[\w.]+\.xml$/)
})

await check('the source list shows each gap with its terms, and counts none of them as working', () => {
  const report = buildSourcesReport(REPO, tmp())
  const gaps = report.sources.filter((s) => s.health === 'barred')
  assert.deepEqual(gaps.map((s) => s.region).sort(), ['AU', 'HK', 'IN', 'IN'])
  assert.equal(report.counts.barred, 4)
  assert.ok(gaps.every((s) => s.terms_url && s.last_data_at === null && !s.items_24h))
  assert.ok(!report.sources.some((s) => ['nse', 'hkex', 'asx'].includes(s.via)))
  for (const region of ['HK', 'AU']) assert.equal(report.coverage!.groups.find((g) => g.id === `filing:${region}`)!.covered, false)
})

console.log(`\n${passed} checks passed`)
