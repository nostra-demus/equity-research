// Finviz bars programs from the pages this app read, so nothing may ask it for anything: no timer, no route, no reader
// inside the engine, however old the saved numbers are, and also with none saved. Every request the process sends is seen
// here, because Node announces each one.
import assert from 'node:assert/strict'
import diagnostics from 'node:diagnostics_channel'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { FINVIZ_VIEWS } from '../../shared/finviz-data'
import { MODEL_CLIENT_VERSION, MODEL_SCHEMA, UNIVERSE_URL, isModelRead } from '../../shared/universe-model'
import { FINVIZ_CLOSED, createUniverseModel, registerUniverseModel } from '../src/universe-model'

const sent: string[] = []
diagnostics.subscribe('undici:request:create', (m: any) => { sent.push(`${m.request.origin}${m.request.path}`) })
globalThis.fetch = (async (input: any) => { sent.push(String(input?.url ?? input)); throw new Error('no network in this test') }) as typeof fetch
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'finviz-stopped-'))
const file = path.join(dir, 'universe-model.json')
const old = '2026-12-11T09:00:00.000Z'
const row = { ticker: 'CO', company: 'Company Inc', currency: 'USD', price: 98768, signals: null, retrieved_at: old,
  finviz: Object.fromEntries(FINVIZ_VIEWS.map((v) => [v.id, { source_url: `https://finviz.com/screener/stocks?v=${v.code}&t=CO`, retrieved_at: old, text: { ticker: 'CO', company: 'Company Inc', country: 'USA', industry: 'Software' }, numbers: { marketCap: 98765, price: 25 }, ...(v.id === 'overview' ? { range52w: { low: 98764, high: 98766 } } : {}), ...(v.id === 'news' ? { news: [{ title: 'Headline 98767', url: 'https://example.test/', date: 'Dec-11', channel: 'x' }] } : {}) }])) }
const list = { schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: [row], total: 1, complete: true, refreshing: false, fetched: 1, started_at: old, completed_at: old, next_refresh_at: old, stale: false, error: null, events: null }
fs.writeFileSync(file, JSON.stringify(list))
const before = fs.readFileSync(file, 'utf8')

try {
  // Weeks overdue, asked again and again, and a year later still.
  let time = Date.parse('2026-12-30T18:00:00Z')
  const model = createUniverseModel(file, { now: () => time, wait: async () => {} })
  await model.start()
  for (let i = 0; i < 5; i++) { await model.read(); await model.settled(); time += 90 * 86_400_000 }
  const read = await model.read()
  assert.ok(isModelRead(read)); assert.deepEqual([read.closed, read.stale, read.refreshing, read.next_refresh_at, read.error, read.data!.error, read.data!.refreshing], [true, true, false, null, FINVIZ_CLOSED, FINVIZ_CLOSED, false])
  assert.equal(read.rows[0].finviz!.technical!.retrieved_at, old, 'the day it was read stays'); assert.deepEqual([read.rows[0].price, read.rows[0].finviz!.overview!.text], [null, { ticker: 'CO', company: 'Company Inc', country: 'USA', industry: 'Software' }]); assert.doesNotMatch(JSON.stringify(read), /9876\d/, 'no number and no headline of it leaves'); await model.close()

  // The whole app around it: its start, its own timers, the grid, the popup, the Screening panel and the price check.
  const held: unknown[] = []
  for (const root of [dir, fs.mkdtempSync(path.join(dir, 'empty-'))]) {
    const app = Fastify(); const universe = registerUniverseModel(app, root, root, '', { quotes: async (asked) => { held.push(...asked.map((a) => a.entryPrice)); return new Map() } }); await app.ready()
    const grid = (await app.inject({ url: '/api/screener/universe-model', headers: { 'x-nostra-model': MODEL_CLIENT_VERSION } })).json()
    assert.equal(grid.error, FINVIZ_CLOSED); assert.doesNotMatch(JSON.stringify(grid), /9876\d/); assert.equal(grid.closed, true)
    const data = (await app.inject('/api/screener/universe-model/data?ticker=CO&company=Company%20Inc')).json(); assert.deepEqual([data.error, data.closed], [FINVIZ_CLOSED, true]); assert.doesNotMatch(JSON.stringify(data), /9876\d/)
    const companies = await universe.companies(); assert.doesNotMatch(JSON.stringify(companies), /9876\d/); assert.equal(await universe.price('CO'), null, 'so Research has no second price')
    // A quote is still held against the saved price, so that one in cents is not shown as dollars. That price is not given out.
    if (root === dir) { const prices = (await app.inject('/api/screener/universe-model/quotes?tickers=CO')).json(); assert.deepEqual([held, prices.rows[0].quote], [[98768], null]); assert.doesNotMatch(JSON.stringify(prices), /9876\d/) }
    if (root === dir) assert.deepEqual([companies.closed, companies.rows.length], [true, 1])
    else assert.deepEqual([companies.rows, companies.failed], [[], { retry_at: null }], 'with nothing saved it says so, and promises no next try')
    await new Promise((resolve) => setTimeout(resolve, 100)); await app.close()
  }
  assert.deepEqual(sent, [], 'nothing was asked of anybody')
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'and the saved file is as it was')

  // No other file of the engine may name the site as an address to read.
  const src = fileURLToPath(new URL('../src', import.meta.url))
  const named = (fs.readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && /https:\/\/finviz\.com/.test(fs.readFileSync(path.join(src, f), 'utf8'))).filter((f) => !f.endsWith('approved-domains.ts'))
  assert.deepEqual(named, ['universe-model.ts']); assert.doesNotMatch(fs.readFileSync(path.join(src, 'universe-model.ts'), 'utf8'), /\bfetch\(/)
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('finviz-stopped: no request, whatever is asked; the saved numbers stay on disk and leave by no address')
