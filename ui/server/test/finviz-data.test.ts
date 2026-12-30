import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { FINVIZ_VIEWS, FINVIZ_DATA_REFRESH_MS, finvizField, isFinvizDataRead } from '../../shared/finviz-data'
import { MODEL_CLIENT_VERSION, MODEL_REFRESH_MS, MODEL_SCHEMA, UNIVERSE_URL, isModelRead, type ModelRead } from '../../shared/universe-model'
import { createUniverseModel, finvizPageUrl, finvizUniverseUrl, parseFinvizPage, registerUniverseModel } from '../src/universe-model'

const at = Date.now()
const stamp = new Date(at).toISOString()
const html = (value: unknown) => `<script type="application/json" data-ssr-props="screener">${JSON.stringify(value)}</script>`
const page = (url: string) => {
  const q = new URL(url).searchParams
  return { url, screenerType: 'stocks', settings: { hasUserPremium: false },
    filters: { filters: [{ key: 'sec', options: [{ value: 'technology' }] }] },
    data: { firstRow: 0, totalCount: 1, pageSize: FINVIZ_VIEWS.find((v) => v.code === q.get('v'))!.size,
      rows: [{ text: { ticker: 'CO', company: 'Company Inc', country: 'USA', earningsDate: '2026-11-02T16:30:00' },
        numbers: { order: 0, price: 25, marketCap: 2500, sharesOutstanding2: 100, roe: -5.5, debtEq: 0, forwardPE: null, futureMetric: 7 },
        range52w: { low: 10, high: 30 } }] },
    blocks: { news: { CO: [{ title: 'Reported acquisition', url: 'https://example.test/report', date: '2026-10-19T15:00:00', channel: 'Publisher' }] } } }
}
const newsUrl = finvizPageUrl(0, ['CO'], 'news')
const parsed = parseFinvizPage(html(page(newsUrl)), 0, stamp, ['CO']).rows[0]
assert.equal(parsed.finviz!.news!.numbers.marketCap, 2500, 'provider millions must not silently become dollars')
assert.equal(parsed.finviz!.news!.numbers.sharesOutstanding2, 100)
assert.equal(parsed.finviz!.news!.numbers.debtEq, 0, 'real zero is retained')
assert.equal(parsed.finviz!.news!.numbers.forwardPE, null, 'missing stays missing')
assert.equal(parsed.finviz!.news!.numbers.futureMetric, 7, 'new scalar provider fields are not discarded')
assert.equal(parsed.finviz!.news!.numbers.order, undefined, 'pagination is not an issuer metric')
assert.equal(parsed.finviz!.news!.text.earningsDate, '2026-11-02T16:30:00', 'no invented UTC offset')
assert.equal(parsed.finviz!.news!.news![0].title, 'Reported acquisition')
assert.equal(parsed.signals, null, 'aggregated Finviz headlines alone cannot earn a favorable signal')
assert.equal(finvizField('marketCap').unit, 'USD millions')
assert.match(finvizField('futureMetric').unit, /unverified/)
assert.match(finvizField('earningsDate').unit, /timezone unspecified/)
for (const change of [
  { url: `${newsUrl}&c=all` }, { settings: { hasUserPremium: true } },
  { url: newsUrl.replace('/screener/stocks', '/export/screener') },
]) assert.throws(() => parseFinvizPage(html({ ...page(newsUrl), ...change }), 0, stamp, ['CO']), /expected free screener/)
const bad = page(newsUrl); (bad.data.rows[0].numbers as any).roe = '12%'
assert.throws(() => parseFinvizPage(html(bad), 0, stamp, ['CO']), /invalid structured data/)
const unsafe = page(newsUrl); unsafe.blocks.news.CO[0].url = 'javascript:alert(1)'
assert.throws(() => parseFinvizPage(html(unsafe), 0, stamp, ['CO']), /invalid structured data/)
const internalNews = page(newsUrl)
internalNews.blocks.news.CO.push({ ...internalNews.blocks.news.CO[0], title: 'Finviz-hosted report', url: '/news/401719/reported-acquisition' })
const normalizedNews = parseFinvizPage(html(internalNews), 0, stamp, ['CO']).rows[0].finviz!.news!.news!
assert.equal(normalizedNews[0].url, 'https://example.test/report', 'external news URLs retain their source')
assert.equal(normalizedNews[1].url, 'https://finviz.com/news/401719/reported-acquisition', 'ordinary Finviz-relative headlines normalize to the provider origin')
for (const url of [String.raw`/\example.test/article`, '//example.test/article', '/\t/example.test/article', '/\n/example.test/article', '//']) {
  const malformed = page(newsUrl); malformed.blocks.news.CO[0].url = url
  assert.throws(() => parseFinvizPage(html(malformed), 0, stamp, ['CO']), /invalid structured data/, 'relative URLs cannot escape the Finviz origin')
}
for (const value of [{}, null]) {
  const emptyNews = page(newsUrl); (emptyNews.blocks.news as any).CO = value
  assert.throws(() => parseFinvizPage(html(emptyNews), 0, stamp, ['CO']), /headlines are unavailable/)
}
const missingNews = page(newsUrl); delete (missingNews.blocks.news as any).CO
assert.deepEqual(parseFinvizPage(html(missingNews), 0, stamp, ['CO']).rows[0].finviz!.news!.news, [], 'an absent ticker key represents no headlines')
assert.throws(() => parseFinvizPage(html({ ...page(newsUrl), blocks: null }), 0, stamp, ['CO']), /headlines are unavailable/, 'a missing news block cannot masquerade as zero headlines')

const fixtures = fileURLToPath(new URL('../../../.cache/finviz-model-tests/', import.meta.url))
await fs.mkdir(fixtures, { recursive: true })
const dir = await fs.mkdtemp(path.join(fixtures, 'data-'))
try {
  let time = at
  let failView = ''
  let wrongCompany = false
  let calls: string[] = []
  const fetchPage = async (url: string) => {
    calls.push(url)
    if (new URL(url).searchParams.get('v') === failView) throw new Error('HTTP 429: restricted')
    const value = page(url)
    if (wrongCompany && new URL(url).searchParams.get('v') === '351') value.data.rows[0].text.company = 'Other issuer'
    return html(value)
  }
  const file = path.join(dir, 'universe-model.json')
  const model = createUniverseModel(file, { now: () => time, wait: async () => {}, fetchPage })
  await model.read(); await model.settled()
  let read = await model.read()
  assert.ok(isModelRead(read))
  assert.equal(read.data!.captured, FINVIZ_VIEWS.length)
  assert.equal(read.data!.expected, FINVIZ_VIEWS.length)
  assert.equal(read.rows[0].finviz!.news!.news!.length, 1)
  assert.equal(read.rows[0].price, 25)
  assert.equal(read.data!.error, null)
  assert.equal(new Set(calls.filter((url) => new URL(url).searchParams.has('t')).map((url) => new URL(url).searchParams.get('v'))).size, 7)
  const before = calls.length
  await model.read(); await model.settled()
  assert.equal(calls.length, before, 'fresh additional views cause no network requests')

  // Expiring prices alone uses an existing standard table to get a fresh price and data together.
  time += MODEL_REFRESH_MS
  await model.read(); await model.settled()
  const quote = calls.slice(before).find((url) => new URL(url).searchParams.has('t'))!
  assert.equal(new URL(quote).searchParams.get('v'), '111')
  time += MODEL_REFRESH_MS
  const next = calls.length
  await model.read(); await model.settled()
  assert.notEqual(new URL(calls.slice(next).find((url) => new URL(url).searchParams.has('t'))!).searchParams.get('v'), '111', 'oldest price-bearing view rotates without another quote request')
  await model.close()

  // A restarted collector retains all previously captured views without refetching while fresh.
  const resumed = createUniverseModel(file, { now: () => time + 1, wait: async () => {}, fetchPage })
  calls = []; read = await resumed.read(); await resumed.settled()
  assert.equal(calls.length, 0)
  assert.equal(read.rows[0].finviz!.news!.numbers.marketCap, 2500)

  time += FINVIZ_DATA_REFRESH_MS
  failView = '351'
  await resumed.read(); await resumed.settled()
  read = await resumed.read()
  assert.match(read.data!.error!, /429/)
  assert.equal(read.rows[0].finviz!.technical!.retrieved_at, stamp, 'restriction preserves last good view with its original timestamp')
  const blocked = calls.length
  await resumed.read(); await resumed.settled()
  assert.equal(calls.length, blocked, 'a blocked detail view also pauses price requests; no workaround view')
  await resumed.close()
  const stillBlocked = createUniverseModel(file, { now: () => time, wait: async () => {}, fetchPage })
  const restoredPause = await stillBlocked.read(); await stillBlocked.settled()
  assert.equal(calls.length, blocked, 'restarting cannot bypass a persisted source restriction')
  assert.match(restoredPause.error!, /429/)
  await stillBlocked.close()

  const emptyFile = path.join(dir, 'first-load.json')
  let coldCalls = 0
  const coldDeps = { now: () => time, wait: async () => {}, fetchPage: async () => { coldCalls++; throw new Error('HTTP 403') } }
  const cold = createUniverseModel(emptyFile, coldDeps)
  await cold.read(); await cold.settled(); await cold.close()
  const coldRestart = createUniverseModel(emptyFile, coldDeps)
  await coldRestart.read(); await coldRestart.settled(); await coldRestart.close()
  assert.equal(coldCalls, 1, 'a first-load restriction survives restart even without a complete grid')

  time = Date.parse(read.next_refresh_at!)
  failView = ''; wrongCompany = true
  const identity = createUniverseModel(file, { now: () => time, wait: async () => {}, fetchPage })
  await identity.read(); await identity.settled()
  const refused = await identity.read()
  assert.match(refused.data!.error!, /one company as asked: CO\./)
  assert.equal(refused.rows[0].finviz!.technical!.text.company, 'Company Inc')
  await identity.close()

  // One company that Finviz returns under another name, or not at all, must not hold up the others. It keeps its last
  // good data, is named, and waits its turn: the next batches are other companies.
  {
    const listed = Array.from({ length: 23 }, (_, i) => `C${String(i).padStart(2, '0')}`)
    const fake = (url: string, spoil: (ticker: string, view: string) => string | null) => {
      const q = new URL(url).searchParams; const view = q.get('v')!; const asked = q.get('t')?.split(',') ?? listed
      const base = page(url); const [model] = base.data.rows
      const rows = asked.flatMap((ticker) => { const company = q.has('t') ? spoil(ticker, view) : `${ticker} Inc`; return company === null ? [] : [{ ...model, text: { ...model.text, ticker, company } }] })
      return html({ ...base, data: { ...base.data, totalCount: rows.length, rows: rows.map((row, order) => ({ ...row, numbers: { ...row.numbers, order } })) }, blocks: { news: {} } })
    }
    let clock = at; let stage: 'fine' | 'odd' | 'row' | 'page' | 'rows' | 'tail' = 'fine'; const views: string[] = []
    const lane = createUniverseModel(path.join(dir, 'lane.json'), { now: () => clock, wait: async () => { clock += 10 }, fetchPage: async (url) => {
      const q = new URL(url).searchParams; if (q.get('v') === '351') views.push(q.get('t')!)
      if (stage === 'page' && q.get('v') === '351' && q.get('t')!.includes('C03')) return '<html>One moment</html>'
      if (stage === 'row' && q.get('v') === '351') return fake(url, (ticker) => (ticker === 'C03' ? ' ' : `${ticker} Inc`))
      if (stage === 'tail' && q.get('v') === '351') return fake(url, (ticker) => (ticker > 'C20' ? ' ' : `${ticker} Inc`))
      if (stage === 'rows' && q.get('v') === '351') return fake(url, (ticker) => (q.get('t')!.includes('C03') ? ' ' : `${ticker} Inc`))
      return fake(url, (ticker, view) => (stage === 'odd' && view === '351' ? ticker === 'C03' ? 'C03 Renamed Inc' : ticker === 'C17' ? null : `${ticker} Inc` : `${ticker} Inc`))
    } })
    const step = async () => { await lane.read(); await lane.settled(); return lane.read() }
    let got = await step(); for (let i = 0; i < 4 && got.data!.captured < got.data!.expected; i++) { clock += 60_000; got = await step() }
    assert.equal(got.data!.captured, 23 * FINVIZ_VIEWS.length); assert.equal(got.data!.error, null)
    const before = new Map(got.rows.map((r) => [r.ticker, r.finviz!.technical!.retrieved_at]))
    stage = 'odd'; clock += FINVIZ_DATA_REFRESH_MS + 60_000; views.length = 0
    for (let i = 0; i < 6; i++) { got = await step(); await lane.settled(); clock += 60_000 }
    const read = (ticker: string) => got.rows.find((r) => r.ticker === ticker)!.finviz!.technical!
    assert.ok(listed.filter((t) => t !== 'C03' && t !== 'C17').every((t) => read(t).retrieved_at > before.get(t)!), 'the rest of the batch, and every batch behind it, is read')
    assert.deepEqual([read('C03').retrieved_at, read('C03').text.company, read('C17').retrieved_at], [before.get('C03'), 'C03 Inc', before.get('C17')], 'nothing is taken over from an answer about another company')
    assert.match(got.data!.error!, /2 companies as asked: C03, C17\./)
    assert.equal(views.filter((v) => v.includes('C03')).length, 1, 'it is not asked for again straight away')
    stage = 'fine'; clock += 7 * 60 * 60_000
    for (let i = 0; i < 6; i++) { got = await step(); await lane.settled(); clock += 60_000 }
    assert.ok(read('C03').retrieved_at > before.get('C03')!, 'after its wait it is asked for again'); assert.equal(got.data!.error, null)
    // One row that cannot be read costs only that company its turn, not the batch.
    const again = async (next: typeof stage, turns = 6, gap = 60_000) => { stage = next; clock += FINVIZ_DATA_REFRESH_MS + 60_000; views.length = 0; const was = new Map(got.rows.map((r) => [r.ticker, r.finviz!.technical!.retrieved_at])); for (let i = 0; i < turns; i++) { got = await step(); await lane.settled(); clock += gap } return listed.filter((t) => read(t).retrieved_at === was.get(t)) }
    assert.deepEqual(await again('row'), ['C03']); assert.match(got.data!.error!, /one company as asked: C03\./)
    // Odd companies alone in a batch are named and wait too, and hold up nobody.
    clock += 7 * 60 * 60_000; assert.deepEqual(await again('tail'), ['C21', 'C22']); assert.match(got.data!.error!, /2 companies as asked: C21, C22\./)
    // A page nobody can read: the batches behind it get their turn, and its companies come back within the hour, not six.
    for (const spoiled of ['page', 'rows'] as const) {
      clock += 7 * 60 * 60_000
      const held = await again(spoiled, 2, 31 * 60_000); assert.ok(held.includes('C03'), spoiled); assert.equal(held.length, 10, 'only the batch of that page waits'); assert.doesNotMatch(got.data!.error ?? '', /as asked/)
      stage = 'fine'; clock += 61 * 60_000; for (let i = 0; i < 6; i++) { got = await step(); await lane.settled(); clock += 60_000 }
      assert.ok(listed.every((t) => clock - Date.parse(read(t).retrieved_at) < FINVIZ_DATA_REFRESH_MS), spoiled); assert.equal(got.data!.error, null)
    }
    await lane.close()
  }

  // Serve the same durable data to a future engine consumer and to a company popup, without
  // attaching all metrics/headlines to every 15-second grid poll or performing any new analysis.
  const row = { ...parsed, finviz: Object.fromEntries(FINVIZ_VIEWS.map((view) => [view.id,
    parseFinvizPage(html(page(view.id === 'tickers' ? finvizUniverseUrl(0) : finvizPageUrl(0, ['CO'], view.id))), 0, new Date().toISOString(), view.id === 'tickers' ? undefined : ['CO']).rows[0].finviz![view.id]])) }
  const complete: ModelRead = { schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: [row], total: 1, complete: true, refreshing: false, fetched: 1,
    started_at: new Date().toISOString(), completed_at: new Date().toISOString(), next_refresh_at: null, stale: false, error: null, events: null }
  await fs.writeFile(file, JSON.stringify(complete))

  // A request that finishes across the quote deadline cannot bypass the inter-request gap.
  const handoffFile = path.join(dir, 'handoff.json')
  const handoffRow = structuredClone(row)
  handoffRow.finviz.technical.retrieved_at = new Date(at - FINVIZ_DATA_REFRESH_MS).toISOString()
  await fs.writeFile(handoffFile, JSON.stringify({ ...complete, rows: [handoffRow], completed_at: stamp }))
  let handoffTime = at + MODEL_REFRESH_MS - 2100
  const starts: number[] = []
  const handoff = createUniverseModel(handoffFile, { now: () => handoffTime, wait: async (ms) => { handoffTime += ms }, fetchPage: async (url) => {
    starts.push(handoffTime)
    if (new URL(url).searchParams.get('v') === '351') handoffTime += 200
    return html(page(url))
  } })
  await handoff.read(); await handoff.settled()
  await handoff.read(); await handoff.settled()
  assert.ok(starts.length > 1)
  assert.ok(starts.slice(1).every((start, i) => start - starts[i] >= 2000), 'all lane handoffs preserve request pacing')
  await handoff.close()

  const closingFile = path.join(dir, 'closing.json')
  const closingRow = structuredClone(row)
  delete closingRow.finviz.technical
  await fs.writeFile(closingFile, JSON.stringify({ ...complete, rows: [closingRow] }))
  let release!: (html: string) => void
  let requested!: () => void
  const inFlight = new Promise<void>((resolve) => { requested = resolve })
  const closing = createUniverseModel(closingFile, { now: () => at, wait: async () => {}, fetchPage: async () => {
    requested(); return new Promise<string>((resolve) => { release = resolve })
  } })
  await closing.read(); await inFlight
  let stopped = false
  const stop = closing.close().then(() => { stopped = true })
  await new Promise(setImmediate)
  assert.equal(stopped, false, 'shutdown waits for the single writer to settle')
  release(html(page(finvizPageUrl(0, ['CO'], 'technical'))))
  await stop
  assert.equal(JSON.parse(await fs.readFile(closingFile, 'utf8')).rows[0].finviz.technical, undefined, 'a response arriving after close is discarded before publication')
  await fs.writeFile(closingFile, JSON.stringify({ ...complete, rows: [{ ...closingRow, price: 99 }] }))
  await closing.settled()
  assert.equal(JSON.parse(await fs.readFile(closingFile, 'utf8')).rows[0].price, 99, 'an old collector cannot overwrite its replacement after shutdown settles')

  const app = Fastify()
  const { companies } = registerUniverseModel(app, dir, dir, '')
  try {
    const grid = (await app.inject({ url: '/api/screener/universe-model', headers: { 'x-nostra-model': MODEL_CLIENT_VERSION } })).json()
    assert.equal(grid.rows[0].finviz, undefined)
    assert.deepEqual([grid.rows[0].price, grid.data.captured], [null, 0], 'the source is closed: the company stays on the list, its price does not')
    const data = (await app.inject('/api/screener/universe-model/data?ticker=CO&company=Company%20Inc')).json()
    assert.ok(isFinvizDataRead(data))
    assert.deepEqual([data.closed, data.fields, data.rows], [true, {}, [{ ticker: 'CO', company: 'Company Inc', views: {} }]], 'no saved number leaves by the data address either')
    assert.equal((await app.inject('/api/screener/universe-model/data?ticker=CO&company=Other')).json().rows.length, 0)
    assert.equal((await app.inject('/api/screener/universe-model/data')).json().rows.length, 1)
    const inside = await companies()
    assert.deepEqual(inside.rows.map((r) => [r.ticker, r.price, Object.values(r.finviz!).flatMap((v) => Object.keys(v!.numbers))]), [['CO', null, []]], 'nor by a reader inside the engine')
    assert.ok(JSON.stringify((JSON.parse(await fs.readFile(file, 'utf8'))).rows[0].finviz).includes('marketCap'), 'the saved file keeps them')
    assert.deepEqual([inside.news.state === 'read', inside.news.days], [false, 0], 'no news archive here, so no claim that anything was read')
  } finally { await app.close() }

  // The whole way from the archive's file to the companies: the same ticker under a short name from the company's own
  // country rules out a clean record, and says nothing about a US company.
  for (const [country, unclear] of [['Taiwan', true], ['USA', false]] as const) {
    const root = path.join(dir, `abroad-${country}`); const time = new Date().toISOString(); const app = Fastify()
    await fs.mkdir(path.join(root, 'screener/inbox'), { recursive: true })
    const home = JSON.parse(JSON.stringify(row).replaceAll('Company Inc', 'Zenith Semiconductor Inc')) as typeof row; for (const view of Object.values(home.finviz)) if (view!.text.country) view!.text.country = country
    await fs.writeFile(path.join(root, path.basename(file)), JSON.stringify({ ...complete, rows: [home] }))
    await fs.writeFile(path.join(root, 'screener/inbox', `${time.slice(0, 10)}_firehose.ndjson`), [['Zenith Semiconductor', 'US', 'positive'], ['ZSMC', 'TW', 'negative']].map(([name, listing_country, event_direction], i) => JSON.stringify({ kind: 'item', event_id: `EVT-${i}`, headline: `Ruling ${i}`, url: `https://example.test/${i}`,
      source_name: 'Court', source_tier: 'primary_filing', found_at: time, event_types: ['litigation_enforcement'], event_direction, event_materiality_label: 'high', relevance: 'material', issuer_linkage: 'primary', companies: [{ ticker: 'CO', name, listing_country }] })).join('\n') + '\n')
    const inside = await registerUniverseModel(app, root, root, '').companies(); await app.close()
    assert.deepEqual([inside.news.state, inside.rows[0].window!.legal], ['read', { bad: [], unclear }], country)
  }

  // Nothing collected yet: loading while the first sweep runs, and a failure with its next try once it has failed.
  const empty = path.join(dir, 'first-start')
  await fs.mkdir(empty)
  const fresh = Fastify()
  let refuse = () => {}
  const first = registerUniverseModel(fresh, empty, empty, '', { collector: { wait: async () => {}, fetchPage: () => new Promise((_resolve, reject) => { refuse = () => reject(new Error('HTTP 503')) }) } })
  try {
    assert.deepEqual(await first.companies(), { rows: [], news: { state: 'reading', days: 0, reports: 0, newest: null }, failed: null })
    for (let i = 0; i < 200 && !(await first.companies()).failed; i++) { refuse(); await new Promise((resolve) => setTimeout(resolve, 5)) }
    assert.match((await first.companies()).failed?.retry_at ?? '', /^\d{4}-/)
  } finally { await fresh.close() }
} finally { await fs.rm(dir, { recursive: true, force: true }) }
console.log('finviz-data: raw units, missingness, free-only scope, incremental refresh, identity, backoff, restart and API passed')
