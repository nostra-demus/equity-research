// What was read at Finviz while it was allowed: the saved file keeps it whole and in the source's own units, and no address
// gives any of it out.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { FINVIZ_VIEWS, finvizField, identityOnly, isFinvizData, isFinvizDataRead, type FinvizSnapshot } from '../../shared/finviz-data'
import { MODEL_CLIENT_VERSION, MODEL_SCHEMA, UNIVERSE_URL, type ModelRead } from '../../shared/universe-model'
import { registerUniverseModel } from '../src/universe-model'

const stamp = new Date().toISOString()
const snapshot = (code: string, more: Partial<FinvizSnapshot> = {}): FinvizSnapshot => ({ source_url: `https://finviz.com/screener/stocks?v=${code}&t=CO`, retrieved_at: stamp,
  text: { ticker: 'CO', company: 'Company Inc', country: 'USA', earningsDate: '2026-11-02T16:30:00' },
  numbers: { price: 25, marketCap: 2500, sharesOutstanding2: 100, roe: -5.5, debtEq: 0, forwardPE: null, futureMetric: 7 }, range52w: { low: 10, high: 30 }, ...more })
assert.equal(finvizField('marketCap').unit, 'USD millions')
assert.match(finvizField('futureMetric').unit, /unverified/)
assert.match(finvizField('earningsDate').unit, /timezone unspecified/)
const news = [{ title: 'Reported acquisition', url: 'https://example.test/report', date: '2026-10-19T15:00:00', channel: 'Publisher' }]
const fits = (more: Partial<FinvizSnapshot> = {}, code = '321') => isFinvizData({ news: snapshot(code, { news, ...more }) }, 'CO', 'Company Inc')
assert.ok(fits())
assert.deepEqual([fits({}, '111'), fits({ source_url: 'https://finviz.com/export/screener?v=321' }), fits({ source_url: 'https://example.test/screener/stocks?v=321' }), fits({ numbers: { roe: '12%' as unknown as number } }),
  fits({ news: [{ ...news[0], url: 'javascript:alert(1)' }] }), isFinvizData({ news: snapshot('321') }, 'CO', 'Other issuer')], Array(6).fill(false), 'a damaged or foreign copy is no data')
assert.deepEqual(identityOnly({ overview: snapshot('111') }).overview, { source_url: snapshot('111').source_url, retrieved_at: stamp, text: { ticker: 'CO', company: 'Company Inc', country: 'USA' }, numbers: {} })

const fixtures = fileURLToPath(new URL('../../../.cache/finviz-model-tests/', import.meta.url))
await fs.mkdir(fixtures, { recursive: true })
const dir = await fs.mkdtemp(path.join(fixtures, 'data-'))
try {
  const file = path.join(dir, 'universe-model.json')
  const row = { ticker: 'CO', company: 'Company Inc', price: 25, currency: 'USD' as const, retrieved_at: stamp, signals: null,
    finviz: Object.fromEntries(FINVIZ_VIEWS.map(({ id, code }) => [id, snapshot(code, id === 'news' ? { news } : {})])) }
  const complete: ModelRead = { schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: [row], total: 1, complete: true, refreshing: false, fetched: 1,
    started_at: stamp, completed_at: stamp, next_refresh_at: null, stale: false, error: null, events: null }
  await fs.writeFile(file, JSON.stringify(complete))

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
} finally { await fs.rm(dir, { recursive: true, force: true }) }
console.log('finviz-data: raw units, a copy that is whole or no data, identity only, and nothing given out')
