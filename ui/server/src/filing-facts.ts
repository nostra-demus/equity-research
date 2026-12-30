import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import type { ScreenFiling } from '../../shared/theme-screen'
import { providerDeployPending } from './deploy-barrier'

// Two lines every US filer reports in the same machine-readable form, for all companies at once: the order
// book (sales already contracted and not yet delivered) and the plant and equipment on the balance sheet.
// The SEC publishes one free file per line per quarter ("frames"), so a whole market costs a handful of
// requests a day and never one per company. Each figure is the company's own filing, compared with its own
// filing a year earlier at the same quarter end. A company that does not report the line has no figure here.

const TAGS = { order_book: 'RevenueRemainingPerformanceObligation', plant: 'PropertyPlantAndEquipmentNet' } as const
type Line = keyof typeof TAGS
export type FilingFacts = { retrieved_at: string; newest_end: string | null; companies: Record<string, Partial<Record<Line, ScreenFiling>>> }

const REFRESH_MS = 24 * 60 * 60_000
const RETRY_MS = 60 * 60_000
const GAP_MS = 500 // The SEC allows ten requests a second. Two is plenty for a daily job.
const MAX_BYTES = 40_000_000
/** Most filers have reported a quarter within 45 days of its end. */
const FILED_AFTER_MS = 45 * 86_400_000
const QUARTERS_BACK = 4

type Quarter = { year: number; quarter: number }
const before = (q: Quarter, n: number): Quarter => {
  const index = q.year * 4 + (q.quarter - 1) - n
  return { year: Math.floor(index / 4), quarter: (index % 4) + 1 }
}
const frameName = (q: Quarter) => `CY${q.year}Q${q.quarter}I`
export function latestFiledQuarter(now: number): Quarter {
  const at = new Date(now - FILED_AFTER_MS)
  return before({ year: at.getUTCFullYear(), quarter: Math.floor(at.getUTCMonth() / 3) + 1 }, 1)
}
export const frameUrl = (line: Line, q: Quarter) => `https://data.sec.gov/api/xbrl/frames/us-gaap/${TAGS[line]}/USD/${frameName(q)}.json`
export const SEC_TICKERS_URL = 'https://www.sec.gov/files/company_tickers.json'

type Fact = { val: number; end: string; accn: string }
/** One frame, keyed by the filer's number. A reported zero is a figure (the order book is gone); a negative one is
 *  not a plain balance and is left out. */
export function parseFrame(raw: unknown, line: Line, q: Quarter): Map<number, Fact> {
  const f = raw as any
  if (!f || f.tag !== TAGS[line] || f.uom !== 'USD' || f.ccp !== frameName(q) || !Array.isArray(f.data)) throw new Error(`The SEC file for ${TAGS[line]} ${frameName(q)} has an unexpected form.`)
  const facts = new Map<number, Fact>()
  for (const d of f.data) {
    if (!d || !Number.isInteger(d.cik) || typeof d.val !== 'number' || !Number.isFinite(d.val) || d.val < 0) continue
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.end) || !/^\d{10}-\d{2}-\d{6}$/.test(d.accn)) continue
    facts.set(d.cik, { val: d.val, end: d.end, accn: d.accn })
  }
  return facts
}
export function parseTickers(raw: unknown): Map<number, string[]> {
  if (!raw || typeof raw !== 'object') throw new Error('The SEC ticker list has an unexpected form.')
  const tickers = new Map<number, string[]>()
  for (const row of Object.values(raw as Record<string, any>)) {
    if (!row || !Number.isInteger(row.cik_str) || typeof row.ticker !== 'string' || !/^[A-Z0-9.-]{1,12}$/.test(row.ticker)) continue
    tickers.set(row.cik_str, [...(tickers.get(row.cik_str) ?? []), row.ticker])
  }
  if (!tickers.size) throw new Error('The SEC ticker list is empty.')
  return tickers
}
const filingUrl = (cik: number, accn: string) => `https://www.sec.gov/Archives/edgar/data/${cik}/${accn.replace(/-/g, '')}/`

async function fetchSecJson(url: string, closing: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.any([closing, AbortSignal.timeout(60_000)]), headers: { 'User-Agent': 'Nostra-Research/1.0 (company filings reader)', Accept: 'application/json' } })
  if (!response.ok) { await response.body?.cancel(); throw new Error(`The SEC answered HTTP ${response.status}.`) }
  if (Number(response.headers.get('content-length')) > MAX_BYTES) { await response.body?.cancel(); throw new Error('The SEC file is larger than expected.') }
  const body = await response.text()
  if (body.length > MAX_BYTES) throw new Error('The SEC file is larger than expected.')
  return JSON.parse(body)
}

export function isFilingFacts(value: unknown): value is FilingFacts {
  const f = value as FilingFacts | null
  const ok = (x: unknown) => { const v = x as ScreenFiling; return !!v && Number.isFinite(v.now) && Number.isFinite(v.prior) && v.prior > 0 && typeof v.end === 'string' && typeof v.url === 'string' && v.url.startsWith('https://www.sec.gov/') }
  return !!f && typeof f.retrieved_at === 'string' && Number.isFinite(Date.parse(f.retrieved_at)) && (f.newest_end === null || typeof f.newest_end === 'string')
    && !!f.companies && typeof f.companies === 'object' && !Array.isArray(f.companies)
    && Object.values(f.companies).every((c) => c && (c.order_book === undefined || ok(c.order_book)) && (c.plant === undefined || ok(c.plant)))
}

export function createFilingFacts(file: string, deps: {
  fetchJson?: (url: string, closing: AbortSignal) => Promise<unknown>
  wait?: (ms: number) => Promise<void>
  now?: () => number
} = {}) {
  const now = deps.now ?? Date.now
  const fetchJson = deps.fetchJson ?? fetchSecJson
  const wait = deps.wait ?? ((ms) => new Promise<void>((resolve) => { setTimeout(resolve, ms).unref() }))
  let saved: FilingFacts | null = null
  let loaded: Promise<void> | null = null
  let pending: Promise<void> | null = null
  let nextAt = 0
  // A restart must not wait for a download: closing cuts it off, and the next start asks again.
  const closing = new AbortController()
  let closed = false
  let timer: ReturnType<typeof setInterval> | null = null
  const load = () => loaded ??= (async () => {
    try {
      const value: unknown = JSON.parse(await fs.readFile(file, 'utf8'))
      if (isFilingFacts(value)) { saved = value; nextAt = Date.parse(value.retrieved_at) + REFRESH_MS }
    } catch { /* First use, or a damaged file: read the filings again. */ }
  })()
  const stopped = () => closed || providerDeployPending(path.dirname(file))
  const refresh = async () => {
    try {
      const tickers = parseTickers(await fetchJson(SEC_TICKERS_URL, closing.signal))
      const companies: FilingFacts['companies'] = {}
      let newest: string | null = null
      for (const line of Object.keys(TAGS) as Line[]) {
        const latest = latestFiledQuarter(now())
        // Newest quarter first, and only where the same company also reported the line a year before. Some
        // companies give their order book once a year, so older quarters fill in the ones still missing.
        const frames = new Map<string, Map<number, Fact>>()
        const frame = async (q: Quarter) => {
          const name = frameName(q)
          if (!frames.has(name)) { await wait(GAP_MS); if (stopped()) throw new Error('stopped'); frames.set(name, parseFrame(await fetchJson(frameUrl(line, q), closing.signal), line, q)) }
          return frames.get(name)!
        }
        for (let back = 0; back < QUARTERS_BACK; back++) {
          const current = await frame(before(latest, back))
          const prior = await frame(before(latest, back + 4))
          for (const [cik, fact] of current) {
            const old = prior.get(cik)
            if (!old || old.val <= 0) continue // growth from nothing has no percentage
            for (const ticker of tickers.get(cik) ?? []) {
              const company = companies[ticker] ??= {}
              if (company[line]) continue
              company[line] = { now: fact.val, prior: old.val, end: fact.end, url: filingUrl(cik, fact.accn) }
              if (!newest || fact.end > newest) newest = fact.end
            }
          }
        }
      }
      const value: FilingFacts = { retrieved_at: new Date(now()).toISOString(), newest_end: newest, companies }
      const tmp = `${file}.${randomUUID()}.tmp`
      try { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(tmp, JSON.stringify(value)); await fs.rename(tmp, file) }
      finally { await fs.rm(tmp, { force: true }).catch(() => {}) }
      saved = value
      nextAt = now() + REFRESH_MS
    } catch { nextAt = now() + RETRY_MS /* the last good file stays in use, with its own dates on every figure */ }
  }
  const read = async (): Promise<FilingFacts | null> => {
    await load()
    if (!stopped() && !pending && now() >= nextAt) pending = refresh().finally(() => { pending = null })
    return saved
  }
  return {
    read,
    /** Read once a minute whether the daily refresh is due, so the first person to open the screen has numbers. */
    start() { if (!timer && !closed) { void read(); timer = setInterval(() => void read(), 60_000); timer.unref() } },
    async settled() { await pending },
    async close() { closed = true; closing.abort(); if (timer) clearInterval(timer); timer = null; await pending },
  }
}
