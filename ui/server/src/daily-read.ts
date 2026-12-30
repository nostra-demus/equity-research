import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { providerDeployPending } from './deploy-barrier'

// A file of public figures that one official source publishes for a whole market, read once a day. What is read
// differs by market (filing-facts.ts, taiwan-facts.ts); how it is asked for and kept is the same and lives here: slowly,
// each request twice at most, the last good file in use until a better one is in, and never in the way of a restart.

const DAY_MS = 86_400_000
const REFRESH_MS = DAY_MS
const RETRY_MS = 60 * 60_000
const GAP_MS = 500 // The SEC allows ten requests a second. Two is plenty for a daily job.
/** A read with far fewer companies than the last one is a fault at the source, not news about the companies. */
const THIN = 0.7

export type DailyDeps = { wait?: (ms: number) => Promise<void>; now?: () => number }
/** Runs one request after a short pause, and a second time when it fails: a hundred in a row must not be lost to one
 *  bad moment. */
export type Ask = <R>(request: (closing: AbortSignal) => Promise<R>) => Promise<R>

export function createDailyRead<T extends { retrieved_at: string }>(file: string, source: {
  valid: (value: unknown) => value is T
  collect: (ask: Ask, saved: T | null) => Promise<T>
  /** How many companies a read holds, to tell a thin one. */
  count: (value: T) => number
}, deps: DailyDeps = {}) {
  const now = deps.now ?? Date.now
  const wait = deps.wait ?? ((ms) => new Promise<void>((resolve) => { setTimeout(resolve, ms).unref() }))
  let saved: T | null = null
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
      if (source.valid(value)) { saved = value; nextAt = Date.parse(value.retrieved_at) + REFRESH_MS }
    } catch { /* First use, or a damaged file: read the source again. */ }
  })()
  const stopped = () => closed || providerDeployPending(path.dirname(file))
  const ask: Ask = async (request) => {
    await wait(GAP_MS)
    if (stopped()) throw new Error('stopped')
    try { return await request(closing.signal) }
    catch (error) { await wait(10 * GAP_MS); if (stopped()) throw error; return request(closing.signal) }
  }
  const refresh = async () => {
    try {
      const value = await source.collect(ask, saved)
      if (saved && now() - Date.parse(saved.retrieved_at) < 7 * DAY_MS && source.count(value) < source.count(saved) * THIN) throw new Error('The source holds far fewer companies than yesterday.')
      const tmp = `${file}.${randomUUID()}.tmp`
      try { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(tmp, JSON.stringify(value)); await fs.rename(tmp, file) }
      finally { await fs.rm(tmp, { force: true }).catch(() => {}) }
      saved = value
      nextAt = now() + REFRESH_MS
    } catch (error) {
      nextAt = now() + RETRY_MS // the last good file stays in use, with its own dates on every figure
      if (!stopped()) console.warn(`[${path.basename(file, '.json')}] not read, next try in an hour: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const read = async (): Promise<T | null> => {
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
