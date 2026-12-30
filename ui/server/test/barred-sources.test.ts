// Exchanges whose terms forbid programs (NSE and BSE in India, HKEXnews, ASX) are never asked for a page or a
// document: not by a news cycle, not when an event is opened, not by the calendar, not through a redirect, not by
// a Claude run. The feeds NSE and BSE publish for programs are the one exception. The gaps are listed, not hidden,
// and what is really sent is counted. Nothing here contacts an exchange: a server on this machine stands in.
// Run: npx tsx test/barred-sources.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import dns from 'node:dns'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { enrichEvent, isSafeFetchUrl, findAlternateSources } from '../src/news/enrich'
import { INDIA_FEED, _resetCalendarCache, getCalendar } from '../src/news/events-calendar'
import { safeConnectorSourceUrl } from '../src/connector-url-policy'
import { fetchFilingDocText, isSafeDocUrl, resolveFilingDocUrl } from '../src/news/filing-doc'
import { runIngestCycle } from '../src/news/runCycle'
import { buildSourcesReport } from '../src/news/source-health'
import { BARRED_DOMAINS, barsPrograms, lookupSource } from '../src/news/sources/approved-domains'
import { logExchangeRequests, readExchangeRequests } from '../src/news/exchange-requests'
import { exchangeHeadline, fetchRss } from '../src/news/sources/rss'
import { runArgs } from '../src/feedback-dispatch'
import { claudeSandboxSettings } from '../src/providers/claude'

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
  for (const host of ['nsearchives.nseindia.com', 'www.nseindia.in', 'api.bseindia.com', 'www1.hkexnews.hk', 'www.asx.com.au']) assert.ok(lookupSource(host), `${host} is still a known source`)
  for (const host of ['nsearchives.nseindia.com', 'www.nseindia.in', 'api.bseindia.com', 'www1.hkexnews.hk', 'www.hkex.com.hk', 'www.asx.com.au', 'asx.api.markitdigital.com', 'www.nseindia.com.']) {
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
    assert.match(read.note || '', /does not read pages of this site/, url)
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

const config: any = { groqApiKey: 'k', groqModel: 'm', groqBaseUrl: 'https://llm.test/v1', groqRpm: 0, groqTpm: 0, triageBatch: 12, groqDailyReqCap: 9999, groqDailyTokenCap: 9e9, pickThreshold: 70, watchThreshold: 40, rankBoostWeight: 1, inboxMaxRows: 40,
  feedItemsDailyCap: 5000, triageMaxTokens: 900, rssEnabled: true, rssFeedsPath: 'frameworks/screener/rss_feeds.json', rssTimeoutMs: 1000, rssConcurrency: 4, rssPerHostGapMs: 0, govDataEnabled: false, redditEnabled: false,
  gdeltLookbackMin: 40, gdeltBaseUrl: 'https://gdelt.test', gdeltChunkSize: 10, gdeltChunkGapMs: 0, gdeltBackoffCyclesOn429: 1, pollIntervalMin: 5, anthropicFallbackEnabled: false }

await check('a whole news cycle and the calendar ask these exchanges only for the feeds they publish', async () => {
  const root = tmp(), asked: string[] = []
  fs.mkdirSync(path.join(root, 'screener/inbox'), { recursive: true }); fs.mkdirSync(path.join(root, 'screener/ledger'), { recursive: true })
  fs.mkdirSync(path.join(root, 'frameworks/screener'), { recursive: true })
  fs.writeFileSync(path.join(root, 'frameworks/screener/rss_feeds.json'), JSON.stringify({ feeds: feeds.filter((f) => exchange(f.url)) }))
  const fetchFn = (async (input: any) => { asked.push(String(input?.url || input)); return new Response('', { status: 404 }) }) as typeof fetch
  await runIngestCycle({ repoRoot: root, stateDir: tmp(), config, fetchFn, sleep: async () => {} })
  assert.ok(asked.some((url) => published.has(url)), "India's own feeds are still read")
  const calendar = await getCalendar({ fetchFn, stateDir: tmp() })
  assert.deepEqual([...new Set(asked.filter(exchange))].filter((url) => !published.has(url)), [])
  assert.ok(published.has(INDIA_FEED)); assert.deepEqual(calendar!.health.filter((h) => h.source === 'nse').map((h) => [h.ok, h.note]), [[false, 'Not read yet']])
})

await check("India's dates come from the whole feed, and a round that could not save them asks for it again", async () => {
  const root = tmp(), state = tmp(), sent: number[] = []
  for (const dir of ['screener/inbox', 'screener/ledger', 'frameworks/screener']) fs.mkdirSync(path.join(root, dir), { recursive: true })
  fs.writeFileSync(path.join(root, 'frameworks/screener/rss_feeds.json'), JSON.stringify({ feeds: feeds.filter((f) => f.url === INDIA_FEED) }))
  const day = new Date(Date.now() + 5 * 86_400_000), meets = `${String(day.getUTCDate()).padStart(2, '0')}-${day.toLocaleString('en', { month: 'short', timeZone: 'UTC' })}-${day.getUTCFullYear()}`
  // The second notice came while the app was off for hours: too old for the news, not for the calendar.
  const item = (name: string, hours: number) => `<item><title>${name}</title><link>https://nsearchives.nseindia.com/corporate/${name[0]}.pdf</link><description>Financial Results |Meeting Date: ${meets}</description><pubDate>${new Date(Date.now() - hours * 3_600_000).toUTCString()}</pubDate></item>`
  const feed = `<rss version="2.0"><channel><title>x</title>${item('Acme Limited', 0)}${item('Beta Limited', 5)}</channel></rss>`
  const fetchFn = (async (input: any, init: any) => {
    if (String(input) !== INDIA_FEED) return new Response('', { status: 404 })
    sent.push(init?.headers?.['if-none-match'] ? 304 : 200)
    return sent.at(-1) === 304 ? new Response(null, { status: 304 }) : new Response(feed, { status: 200, headers: { etag: '"1"' } })
  }) as typeof fetch
  const round = () => runIngestCycle({ repoRoot: root, stateDir: state, config, fetchFn, sleep: async () => {} })
  const dates = async () => { _resetCalendarCache(); return (await getCalendar({ fetchFn, stateDir: state }))!.events.map((e) => e.title) }
  const inTheWay = path.join(state, 'india-results-dates.json.tmp')
  fs.mkdirSync(inTheWay)
  assert.equal((await round()).fetched, 1, 'the old notice is no news'); assert.deepEqual(await dates(), [])
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(state, 'rss-delivery-pending.json'), 'utf8')).rows, [], 'the news of all feeds goes on')
  fs.rmdirSync(inTheWay)
  await round(); await round()
  assert.deepEqual([sent, await dates()], [[200, 200, 304], ['Acme Limited', 'Beta Limited']])
})

// Every name leads to a server on this machine, so real requests can be sent and counted.
await check('a feed that leads to a page is not followed there, and every real request is counted', async () => {
  const hits: string[] = []
  const item = (title: string, text: string) => `<item><title>${title}</title><link>https://www.bseindia.com/xml-data/corpfiling/AttachLive/a.pdf</link><description>${text}</description><pubDate>${new Date().toUTCString()}</pubDate></item>`
  const server = http.createServer((req, res) => {
    hits.push(`${req.headers.host!.split(':')[0]}${req.url}`)
    const go = (to: string) => { res.writeHead(302, { location: `http://${to.replace('/', `:${port}/`)}` }); res.end() }
    if (req.url === '/content/RSS/Lost.xml') go('www.nseindia.in/companies-listing/filings?symbol=ACME')
    else if (req.url === '/content/RSS/Moved.xml' && req.headers.host === `nsearchives.nseindia.com:${port}`) go('nsearchives.nseindia.in/content/RSS/Moved.xml')
    else if (req.url === '/content/RSS/Other.xml') go('www.hkexnews.hk/content/RSS/Other.xml')
    else { res.writeHead(200, { 'content-type': 'text/xml' }); res.end(`<rss version="2.0"><channel><title>x</title>${item('KPI Green Energy Ltd (542323)', 'Intimation regarding Proposed Acquisition')}</channel></rss>`) }
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const port = (server.address() as any).port
  const lookup = dns.lookup
  ;(dns as any).lookup = (_host: string, options: any, done: any) => options?.all ? done(null, [{ address: '127.0.0.1', family: 4 }]) : done(null, '127.0.0.1', 4)
  const root = tmp(), state = tmp()
  try {
    await (await fetch(`http://stand-in.test:${port}/`)).text()
    assert.deepEqual(hits.splice(0), ['stand-in.test/'], 'names lead here and nowhere else')
    logExchangeRequests(state)
    fs.mkdirSync(path.join(root, 'frameworks/screener'), { recursive: true })
    const list = path.join(root, 'frameworks/screener/rss_feeds.json')
    fs.writeFileSync(list, JSON.stringify({ feeds: ['Good', 'Moved', 'Lost', 'Other'].map((n) => ({ url: `http://nsearchives.nseindia.com:${port}/content/RSS/${n}.xml`, source_name: n })) }))
    const rows = await fetchRss({ feedsPath: list, lookbackMin: 60, timeoutMs: 5000, stateDir: state, perHostGapMs: 0 }, { sleep: async () => {} })
    assert.ok(hits.includes('nsearchives.nseindia.in/content/RSS/Moved.xml'), 'the same file on another host is still read')
    assert.deepEqual(hits.filter((h) => !/^nsearchives\.nseindia\.(com|in)\/content\/RSS\//.test(h)), [], 'neither the page nor another exchange is asked')
    assert.equal(rows[0].title, 'KPI Green Energy Ltd (542323): Intimation regarding Proposed Acquisition')

    const feedUrls = JSON.parse(fs.readFileSync(list, 'utf8')).feeds.map((f: any) => f.url)
    const clean = readExchangeRequests(state, feedUrls)
    assert.ok(clean.since)
    assert.equal(clean.requests.reduce((n, r) => n + r.count, 0), hits.length, 'every request the server got was counted')
    assert.ok(clean.requests.every((r) => r.published_feed))
    let row = buildSourcesReport(root, state).sources.find((s) => s.id === 'barred:nseindia.com')!
    assert.deepEqual([row.requests, row.requests_since], [0, clean.since])

    // The count must be able to fail: a read that slips through shows up at the top.
    await (await fetch(`http://www.nseindia.in:${port}/companies-listing/filings?symbol=ACME`)).text()
    await (await fetch(`http://www.hkexnews.hk:${port}/content/RSS/Good.xml`)).text()
    assert.equal(readExchangeRequests(state, feedUrls).requests.find((r) => r.host === 'www.hkexnews.hk')!.published_feed, false, 'a feed of one exchange is no feed of another')
    // The company screen's old source is counted the same way, whatever part of the app would ask it.
    await (await fetch(`http://finviz.com:${port}/screener/stocks?v=111&t=CO`)).text()
    const report = buildSourcesReport(root, state)
    assert.equal(report.sources.find((s) => s.id === 'barred:finviz.com')!.requests, 1)
    await (await fetch(`http://stand-in.test:${port}/?key=secret`)).text()
    const seen = buildSourcesReport(root, state).outbound_hosts
    assert.ok(seen.since); assert.deepEqual(['finviz.com', 'stand-in.test', 'never-asked.test'].map((h) => seen.hosts.find((x) => x.host === h)?.count), [1, 1, undefined], 'any host is counted, so one that is missing was not asked')
    assert.doesNotMatch(JSON.stringify(seen), /secret/, 'never more than its name')
    row = report.sources.find((s) => s.id === 'barred:nseindia.com')!
    assert.equal(row.requests, 1)
    assert.deepEqual(report.exchange_requests.requests.filter((r) => !r.published_feed).map((r) => r.host + r.path).sort(), ['finviz.com/screener/stocks', 'www.hkexnews.hk/content/RSS/Good.xml', 'www.nseindia.in/companies-listing/filings'])
    assert.deepEqual(readExchangeRequests(state, feedUrls, new Date(Date.now() + 25 * 3_600_000)), { since: null, requests: [] }, 'an hour without a line is not a zero')

    // A second start with another folder counts there.
    const other = tmp()
    logExchangeRequests(other)
    await (await fetch(`http://www.nseindia.in:${port}/again`)).text()
    assert.deepEqual([readExchangeRequests(other, []).requests.map((r) => r.path), readExchangeRequests(state, []).requests.some((r) => r.path === '/again')], [['/again'], false])
  } finally { (dns as any).lookup = lookup; server.close() }
  assert.deepEqual(readExchangeRequests(tmp(), []), { since: null, requests: [] }, 'not counting is told apart from zero')
})

await check('a Claude run is refused these sites, and every agent is told the same list', () => {
  const settings: any = claudeSandboxSettings({ prompt: 'x', kind: 'full', profile: {} as any, cwd: REPO, additionalWritableDataRoot: path.join(REPO, 'data'), writablePaths: [], env: {}, guard: { maxTurns: 1, budgetUsd: 1 } } as any)
  for (const doc of ['CLAUDE.md', 'AGENTS.md']) {
    const rule = fs.readFileSync(path.join(REPO, doc), 'utf8').split('\n').find((l) => l.startsWith('**Some exchange and market-data sites are closed to programs'))!
    for (const domain of BARRED_DOMAINS) assert.ok(rule.includes(`\`${domain}\``), `${doc} names ${domain}`)
  }
  for (const domain of BARRED_DOMAINS) for (const rule of [`WebFetch(domain:${domain})`, `WebFetch(domain:*.${domain})`]) {
    assert.ok(settings.permissions.deny.includes(rule), rule)
    assert.ok(runArgs('x').at(-1)!.split(' ').includes(rule), `the feedback run: ${rule}`)
  }
})

await check('no connector can be built for these sites', () => {
  for (const domain of BARRED_DOMAINS) assert.equal(safeConnectorSourceUrl(`https://www.${domain}/data.json`), null, domain)
  assert.ok(safeConnectorSourceUrl('https://www.sebi.gov.in/data.json'))
})

await check('no instruction sends an agent to these sites or past their bot checks', () => {
  const walk = (dir: string): string[] => fs.readdirSync(path.join(REPO, dir), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(md|json)$/.test(e.name) ? [`${dir}/${e.name}`] : [])
  for (const file of ['.claude/agents', '.claude/commands', 'frameworks'].flatMap(walk)) {
    if (file === 'frameworks/screener/rss_feeds.json') continue
    const text = fs.readFileSync(path.join(REPO, file), 'utf8')
    for (const [url] of text.matchAll(/https?:\/\/[^\s"')>\]]+/g)) if (URL.canParse(url)) assert.ok(!exchange(url), `${file} links to ${url}`)
    assert.doesNotMatch(text, /warmed cookies|bot-protection|exchange debarred|(against|from) (an|the) exchange (or|\/|page|site)/i, file)
  }
})

await check('an Indian headline says what was filed, from the feed itself', () => {
  const cases: [string, string | null, string][] = [
    ['State Bank of India', 'State Bank of India has informed the Exchange regarding allotment of shares |SUBJECT: Allotment of Securities', 'State Bank of India: State Bank of India has informed the Exchange regarding allotment of shares'],
    ['Milky Mist Dairy Food Limited', 'Financial Results |Meeting Date: 31-Aug-2026', 'Milky Mist Dairy Food Limited: board meeting 31-Aug-2026, Financial Results'],
    ['Coal India Limited - Ex-Date: 04-Sep-2026', 'SERIES:EQ |PURPOSE:DIVIDEND - RS 5.25 PER SHARE |FACE VALUE:10', 'Coal India Limited - Ex-Date: 04-Sep-2026: DIVIDEND - RS 5.25 PER SHARE'],
    ['Mindspace Business Parks REIT', 'RELATING TO:First Quarter |AUDITED/UNAUDITED:Unaudited |PERIOD ENDED: 30-Jun-2026', 'Mindspace Business Parks REIT: financial results, First Quarter, period ended 30-Jun-2026'],
    ['Superhouse Limited', 'AS ON DATE : 21-AUG-26', 'Superhouse Limited'],
    ['Harsha Engineers International Ltd (543600)', 'Harsha Engineers International Ltdhas informed BSE regarding Closure of Trading Window', 'Harsha Engineers International Ltd (543600): Harsha Engineers International Ltd has informed BSE regarding Closure of Trading Window'],
    ['Delisting of Securities', null, 'Delisting of Securities'],
  ]
  for (const [title, text, want] of cases) assert.equal(exchangeHeadline(title, text), want)
})

await check('the feed list holds nothing of theirs but the feeds NSE and BSE publish', () => {
  for (const url of published) if (exchange(url)) assert.match(url, /^https:\/\/(nsearchives\.nseindia\.com\/content\/RSS\/|www\.bseindia\.com\/data\/xml\/)[\w.]+\.xml$/)
})

await check('the source list shows each gap with its terms, and counts none of them as working', () => {
  const report = buildSourcesReport(REPO, tmp())
  const gaps = report.sources.filter((s) => s.health === 'barred')
  assert.deepEqual(gaps.map((s) => s.region).sort(), ['AU', 'HK', 'IN', 'IN', 'US'])
  assert.equal(report.counts.barred, 5)
  assert.ok(gaps.every((s) => s.terms_url && s.last_data_at === null && !s.items_24h))
  assert.ok(!report.sources.some((s) => ['nse', 'hkex', 'asx'].includes(s.via)))
  for (const region of ['HK', 'AU']) assert.equal(report.coverage!.groups.find((g) => g.id === `filing:${region}`)!.covered, false)
})

console.log(`\n${passed} checks passed`)
