import fs from 'node:fs/promises'
import path from 'node:path'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { createUniverseEngine } from './universe-engine'
import type { ListedPrice } from './market-price'
import { isModelRead, MODEL_CLIENT_VERSION, MODEL_PRICE_REFRESH_MS, MODEL_SCHEMA, UNIVERSE_URL, type ModelPricesRead, type ModelRead, type ModelRow } from '../../shared/universe-model'
import { createUniverseEventsReader } from './universe-events'
import type { ScreenUniverse } from './theme-screen'
import type { KnownCompany, UsList } from './sec-companies'
import { readUniverseAssessments, registerUniverseEvidence } from './universe-evidence'
import { getQuotes } from './news/equity-quote'
import { identityOnly, type FinvizDataRead } from '../../shared/finviz-data'

// Finviz is not read. Its robots.txt closes /screener/stocks?* to every program, and that is the only address this app
// ever asked, so the code that did is gone (the owner, 2026-12-30). What was read before stays in the saved file and is
// not shown, because nothing found says that it may be (the owner, the same day): only who is on the list leaves this
// file, with the day it was read.
const CLOSED = 'Finviz does not let programs read its screener pages, so this app no longer does. Its saved numbers are not shown.'
export const FINVIZ_CLOSED = `${CLOSED} The list of companies is the last one read there.`
/** A reader waits this long for the news. A re-read takes about a second; the first one after a start can take longer. */
const NEWS_WAIT_MS = 5_000
const knownAs = ({ company, finviz }: ModelRow): KnownCompany => {
  const said = (key: string) => { for (const view of Object.values(finviz ?? {})) if (typeof view?.text[key] === 'string' && view.text[key]!.trim()) return view.text[key]!.trim(); return null }
  return { company, industry: said('industry'), country: said('country'), exchange: said('exchange') }
}
/** The SEC's files change once a day at most. Putting the list together again takes a moment, so not on every request. */
const LIST_KEPT_MS = 5 * 60_000

/** The last list read at Finviz, from its saved file, which is never written again. */
export function createLastList(file: string) {
  let loaded: Promise<{ saved: ModelRead; rows: ModelRow[] } | null> | null = null
  const load = () => loaded ??= fs.readFile(file, 'utf8').then((text) => {
    const saved: unknown = JSON.parse(text)
    return isModelRead(saved) && saved.complete ? { saved, rows: saved.rows.map((row) => ({ ...row, price: null, finviz: identityOnly(row.finviz) })) } : null
  }).catch(() => null) // Never read, or damaged: there is no list then, and none is made up.
  return {
    /** The companies, without the numbers. */
    async read(): Promise<ModelRead> {
      const last = await load()
      return { schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: last?.rows ?? [], total: last?.saved.total ?? null, complete: !!last, refreshing: false, fetched: 0,
        started_at: last?.saved.started_at ?? null, completed_at: last?.saved.completed_at ?? null, next_refresh_at: null, closed: true, stale: true, error: FINVIZ_CLOSED, events: null,
        data: { captured: 0, expected: 0, refreshing: false, error: FINVIZ_CLOSED } }
    },
    /** The saved price, only for telling a quote on a wrong scale (cents for dollars) apart. It is never given out. */
    async scaleOf(ticker: string): Promise<number | null> { return (await load())?.saved.rows.find((row) => row.ticker === ticker)?.price ?? null },
  }
}

export function registerUniverseModel(app: FastifyInstance, stateDir: string, root: string, archiveDir: string, deps: {
  quotes?: typeof getQuotes
  /** The companies from another source, which take the place of the last list once they are there. */
  list?: (known: Map<string, KnownCompany>) => Promise<UsList | null>
  engine?: Omit<Parameters<typeof createUniverseEngine>[1], 'universe'>
  canRun?: (req: FastifyRequest) => boolean
} = {}) {
  registerUniverseEvidence(app, stateDir)
  const last = createLastList(path.join(stateDir, 'universe-model.json'))
  const events = createUniverseEventsReader(root, archiveDir)
  let list: UsList | null = null; let listedAt = 0
  const listing = async (): Promise<ModelRead> => {
    const read = await last.read()
    if (deps.list && Date.now() - listedAt > LIST_KEPT_MS) {
      try {
        const next = await deps.list(new Map(read.rows.map((row) => [row.ticker, knownAs(row)]))) ?? list
        if (next && next.at !== list?.at) console.log(`[universe] ${next.rows.length} companies from the SEC's files, ${next.no_industry} without an industry, ${next.carried} by the last list. The SEC's code means another industry for: ${next.unlike.join(' ') || 'none'}`)
        list = next
      }
      catch (error) { console.warn(`[universe] the SEC's list could not be put together: ${error instanceof Error ? error.message : String(error)}`) }
      listedAt = Date.now()
    }
    if (!list) return read
    return { schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: list.rows, total: list.rows.length, complete: true, refreshing: false, fetched: list.rows.length, listed: { no_industry: list.no_industry, carried: list.carried },
      started_at: list.at, completed_at: list.at, next_refresh_at: null, closed: true, stale: false, error: null, events: null, data: { captured: 0, expected: 0, refreshing: false, error: CLOSED } }
  }
  const current = async () => {
    const read = await listing()
    const observed = events(read.rows.map(({ finviz: _data, ...row }) => row))
    return { ...read, ...observed, rows: readUniverseAssessments(stateDir, observed.rows) }
  }
  const engine = createUniverseEngine(stateDir, { ...deps.engine, universe: current })
  app.addHook('onReady', () => engine.start())
  app.post<{ Body: { retry?: boolean } }>('/api/screener/universe-model/run', { config: { rateLimit: { max: 3, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (deps.canRun ? !deps.canRun(req) : !!req.headers.origin) return reply.code(403).send({ error: 'Cross-origin engine request blocked.' })
    if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).some((key) => key !== 'retry') || req.body.retry !== undefined && typeof req.body.retry !== 'boolean')) return reply.code(400).send({ error: 'Invalid engine request.' })
    try { await engine.run(req.body?.retry === true); return reply.code(202).send(await engine.read(await current())) }
    catch (error: any) {
      req.log.error({ err: error }, 'Universe engine admission failed')
      const publicMessages = ['An allowed Codex subscription model is required. No external API fallback will be used.',
        'Saved signal-engine state is unreadable. Existing results retained; repair is required.']
      const message = error?.code === 'EBUSY' ? 'The signal engine is already active. Progress will update shortly.'
        : publicMessages.includes(error?.message) ? error.message : 'The signal engine could not start. Saved results retained.'
      return reply.code(error?.code === 'EBUSY' ? 409 : 503).send({ error: message })
    }
  })
  app.get('/api/screener/universe-model', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    // An open pre-impact-assessment tab used event presence as green. Clear its grid and require
    // a reload instead of feeding current company evidence to obsolete scoring/price logic.
    if (req.headers['x-nostra-model'] !== MODEL_CLIENT_VERSION) return {
      schema_version: MODEL_SCHEMA, source_url: UNIVERSE_URL, rows: [], total: null, complete: false,
      refreshing: false, fetched: 0, started_at: null, completed_at: null, next_refresh_at: null,
      stale: true, events: null, error: 'Model updated. Reload this page for current prices and favorable-impact signals.',
    } satisfies ModelRead
    const read = await current()
    const status = await engine.read(read)
    return { ...read, engine: status, rows: engine.project(read.rows) }
  })
  app.get<{ Querystring: { tickers?: string } }>('/api/screener/universe-model/quotes', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const tickers = typeof req.query.tickers === 'string' ? req.query.tickers.split(',') : []
    const tickerSet = new Set(tickers)
    if (!tickers.length || tickers.length > 100 || tickerSet.size !== tickers.length || tickers.some((ticker) => !/^[A-Z0-9.^-]{1,20}$/.test(ticker))) {
      return reply.code(400).send({ error: 'Choose up to 100 companies from the current universe.' })
    }
    const read = await listing()
    const selected = read.rows.filter((row) => tickerSet.has(row.ticker))
    const quotes = await (deps.quotes ?? getQuotes)(await Promise.all(selected.map(async (row) => ({ ticker: row.ticker, currency: row.currency,
      companyName: row.company, entryPrice: list?.close.get(row.ticker) ?? await last.scaleOf(row.ticker) }))), { stateDir, repoRoot: root, ttlMs: MODEL_PRICE_REFRESH_MS })
    const rows: ModelPricesRead['rows'] = selected.map((row) => {
      const q = quotes.get(row.ticker)?.quote
      return { ticker: row.ticker, company: row.company, quote: q && q.currency === 'USD' && q.retrieved_at ? {
        price: q.price, currency: 'USD', symbol: q.symbol, source: q.source, as_of: q.as_of,
        as_of_is_close: q.as_of_is_close, real_time: q.real_time ?? null, delayed: q.delayed,
        stale: q.stale, retrieved_at: q.retrieved_at,
      } : null }
    })
    return { checked_at: new Date().toISOString(), rows } satisfies ModelPricesRead
  })
  app.get<{ Querystring: { ticker?: string; company?: string } }>('/api/screener/universe-model/data', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply): Promise<FinvizDataRead> => {
    reply.header('Cache-Control', 'no-store')
    const { ticker, company } = req.query
    const read = await listing()
    const rows = read.rows.filter((row) => (!ticker || row.ticker === ticker) && (!company || row.company === company)).map((row) => ({ ticker: row.ticker, company: row.company, views: {} }))
    return { source_url: UNIVERSE_URL, refreshing: false, error: read.error ?? read.data!.error, closed: true, fields: {}, rows }
  })
  app.addHook('onClose', () => engine.close())
  return {
    /** Nothing since the last list's prices are hidden. The live price asks here for a second read (market-price.ts). */
    async price(ticker: string): Promise<ListedPrice | null> {
      const row = (await last.read()).rows.find((r) => r.ticker.replace(/-/g, '.') === ticker)
      return row?.price ? { company: row.company, price: row.price, retrieved_at: row.retrieved_at } : null
    },
    /** Every covered company with its collected data and its dated news signals, for a reader inside the engine. */
    async companies(): Promise<ScreenUniverse> {
      const read = await listing()
      // Neither a list from the SEC's files yet, nor a last one.
      if (!read.complete) return { rows: [], news: { state: 'reading', days: 0, reports: 0, newest: null }, failed: { retry_at: null } }
      await events.ready(NEWS_WAIT_MS)
      // With their data: the news under a foreign name is read by the company's own country.
      const observed = events(read.rows)
      return { rows: observed.rows.map((row) => ({ ...row, window: observed.window(row) })), news: observed.news, failed: null, ...(read.closed ? { closed: true as const } : {}), ...(read.listed ? { listed: { at: read.completed_at!, ...read.listed } } : {}) }
    },
  }
}
