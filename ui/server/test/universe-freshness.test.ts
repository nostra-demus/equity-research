import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { isModelPricesRead, MODEL_CLIENT_VERSION, MODEL_SCHEMA, UNIVERSE_URL, type ModelRead, type ModelRow } from '../../shared/universe-model'
import { registerUniverseModel } from '../src/universe-model'

const stamp = '2026-10-21T04:30:00.000Z'
const rows = Array.from({ length: 21 }, (_, i): ModelRow => ({ ticker: `CO${String(i).padStart(2, '0')}`, company: `Company ${i}`, price: 10,
  currency: 'USD', retrieved_at: stamp, signals: null }))
const saved: ModelRead = { schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows, total: rows.length, complete: true, refreshing: false, fetched: rows.length,
  started_at: stamp, completed_at: stamp, next_refresh_at: null, stale: true, error: null, events: null }
const parent = fileURLToPath(new URL('../../../.cache/finviz-model-tests/', import.meta.url))
await fs.mkdir(parent, { recursive: true })
const dir = await fs.mkdtemp(path.join(parent, 'freshness-'))
try {
  // Quote requests use only verified saved members and a bounded batch; they never invent a source.
  await fs.writeFile(path.join(dir, 'universe-model.json'), JSON.stringify(saved))
  let subjects: string[] = []
  const app = Fastify()
  registerUniverseModel(app, dir, dir, '', { quotes: async (selected) => {
    subjects = selected.map((row) => row.ticker)
    return new Map(selected.map((row) => [row.ticker, { reason: null, quote: { ticker: row.ticker, name: row.companyName ?? null,
      symbol: row.ticker, exchange: 'NASDAQ', price: 25, currency: 'USD', source: 'cnbc' as const, as_of: stamp,
      as_of_is_close: false, real_time: true, retrieved_at: stamp, delayed: false, stale: false } }]))
  } })
  try {
    const legacy = (await app.inject('/api/screener/universe-model')).json()
    assert.deepEqual(legacy.rows, [], 'an old event-presence client must clear its grid rather than mis-score current evidence')
    assert.match(legacy.error, /Reload/)
    const quote = (await app.inject('/api/screener/universe-model/quotes?tickers=CO00,UNKNOWN')).json()
    assert.ok(isModelPricesRead(quote))
    assert.deepEqual(subjects, ['CO00'], 'arbitrary request symbols cannot expand beyond saved universe membership')
    assert.equal(quote.rows[0].quote.source, 'cnbc')
    assert.equal(quote.rows[0].quote.real_time, true)
    assert.equal((await app.inject('/api/screener/universe-model/quotes?tickers=CO00,CO00')).statusCode, 400)
    assert.equal((await app.inject('/api/screener/universe-model/quotes?tickers=../../invalid')).statusCode, 400)
    const active = (await app.inject({ url: '/api/screener/universe-model', headers: { 'x-nostra-model': MODEL_CLIENT_VERSION } })).json()
    assert.equal(active.rows.length, 21)
    assert.equal(active.engine.enabled, false, 'GET never enables inference')
    assert.equal((await app.inject({ method: 'POST', url: '/api/screener/universe-model/run', headers: { origin: 'https://untrusted.test' }, payload: {} })).statusCode, 403)
    assert.equal((await app.inject({ method: 'POST', url: '/api/screener/universe-model/run', payload: { model: 'paid-fallback' } })).statusCode, 400)
    assert.equal((await app.inject({ method: 'POST', url: '/api/screener/universe-model/run', payload: [] })).statusCode, 400)
    const enabled = await app.inject({ method: 'POST', url: '/api/screener/universe-model/run', payload: { retry: false } })
    assert.equal(enabled.statusCode, 202); assert.equal(enabled.json().enabled, true)

  } finally { await app.close() }
} finally { await fs.rm(dir, { recursive: true, force: true }) }
console.log('universe-freshness: version guard, free quote route and engine admission passed')
