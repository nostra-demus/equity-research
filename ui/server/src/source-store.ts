import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as pause } from 'node:timers/promises'
import { providerDeployPending } from './deploy-barrier'

// One way to read the free files an official source publishes for a whole market: the SEC's (filing-facts.ts,
// sec-market.ts), and those of other markets, which bring their own way to fetch (taiwan-facts.ts, europe-facts.ts). One
// request at a time with a pause between them, and each one asked a second time after a bad moment. What was read is one
// file on disk, and the next read waits its turn. A read that fails, or that suddenly holds far less, never replaces the
// last good file. A shutdown or a waiting deployment cuts a read off at once: the next start asks again.

export interface SourceDeps {
  /** null: the SEC has no such file, which is how it answers for a period nobody has filed yet. */
  fetchJson?: (url: string, closing: AbortSignal) => Promise<unknown>
  fetchText?: (url: string, closing: AbortSignal) => Promise<string>
  /** Writes the file at `url` to `to`. false: the SEC has no such file. */
  download?: (url: string, to: string, closing: AbortSignal) => Promise<boolean>
  wait?: (ms: number) => Promise<void>
  now?: () => number
}
export interface Source {
  json(url: string): Promise<unknown>
  text(url: string): Promise<string>
  /** A large file, kept only while `use` reads it. null: there is no such file. */
  file<R>(url: string, use: (path: string) => Promise<R>): Promise<R | null>
  /** Throws once a read must end, for the long stretches between two requests. */
  check(): void
}

const GAP_MS = 500 // The SEC allows ten requests a second. Two is plenty for a job nobody waits for.
const MAX_BYTES = 40_000_000
const MAX_FILE_BYTES = 700_000_000
/** A read with far fewer companies than the last one is a fault at the source, not news about the companies. */
const THIN = 0.7
const headers = { 'User-Agent': 'Nostra-Research/1.0 (company filings reader)' }

async function ask(url: string, closing: AbortSignal, seconds: number, accept: string, max: number): Promise<Response | null> {
  const response = await fetch(url, { signal: AbortSignal.any([closing, AbortSignal.timeout(seconds * 1000)]), headers: { ...headers, Accept: accept } })
  if (response.ok && response.body && !(Number(response.headers.get('content-length')) > max)) return response
  await response.body?.cancel()
  if (response.status === 404) return null
  throw new Error(response.ok ? 'The SEC file is larger than expected.' : `The SEC answered HTTP ${response.status}.`)
}
async function body(url: string, closing: AbortSignal, accept: string): Promise<string | null> {
  const text = await (await ask(url, closing, 60, accept, MAX_BYTES))?.text()
  if (text && text.length > MAX_BYTES) throw new Error('The SEC file is larger than expected.')
  return text ?? null
}
const fetchSecJson = async (url: string, closing: AbortSignal): Promise<unknown> => { const text = await body(url, closing, 'application/json'); return text === null ? null : JSON.parse(text) }
export async function fetchSecText(url: string, closing: AbortSignal): Promise<string> {
  const text = await body(url, closing, 'text/html')
  if (text === null) throw new Error('The SEC page is not there.')
  return text
}
async function downloadSec(url: string, to: string, closing: AbortSignal): Promise<boolean> {
  const response = await ask(url, closing, 900, '*/*', MAX_FILE_BYTES)
  if (!response) return false
  let bytes = 0
  await pipeline(Readable.fromWeb(response.body as any), async function* (chunks: AsyncIterable<Buffer>) {
    for await (const chunk of chunks) { if ((bytes += chunk.length) > MAX_FILE_BYTES) throw new Error('The SEC file is larger than expected.'); yield chunk }
  }, createWriteStream(to))
  return true
}

export function createSourceStore<T extends { retrieved_at: string }>(file: string, spec: {
  every: number
  retry: number
  valid: (value: unknown) => value is T
  /** A file from before a change of what is read: it stays in use, and the next read is due at once. */
  outdated?: (value: T) => boolean
  /** How much a read holds, to tell a full one from a thin one. */
  size: (value: T) => number
  /** `keep` saves what a long read has so far, dated 1970: it is in use at once, and a start after a cut goes on from it. */
  collect: (sec: Source, now: number, last: T | null, keep: (part: T) => Promise<void>) => Promise<T>
}, deps: SourceDeps = {}) {
  const now = deps.now ?? Date.now
  let saved: T | null = null
  let loaded: Promise<void> | null = null
  let pending: Promise<void> | null = null
  let nextAt = 0
  const closing = new AbortController()
  // Cut off by a shutdown like a request: close() waits for the read, and nothing else may be left to keep the process up.
  const wait = deps.wait ?? ((ms: number) => pause(ms, undefined, { ref: false, signal: closing.signal }).catch(() => {}))
  let closed = false
  let timer: ReturnType<typeof setInterval> | null = null
  const load = () => loaded ??= (async () => {
    try {
      const value: unknown = JSON.parse(await fs.readFile(file, 'utf8'))
      if (spec.valid(value)) { saved = value; nextAt = spec.outdated?.(value) ? 0 : Date.parse(value.retrieved_at) + spec.every }
    } catch { /* First use, or a damaged file: read it again from the SEC. */ }
  })()
  const stopped = () => closed || providerDeployPending(path.dirname(file))
  const check = () => { if (stopped()) throw new Error('stopped') }
  /** One request, asked a second time after a short wait: a hundred in a row must not be lost to one bad moment. */
  const twice = async <R>(request: () => Promise<R>): Promise<R> => {
    await wait(GAP_MS)
    check()
    try { return await request() }
    catch (error) { await wait(10 * GAP_MS); if (stopped()) throw error; return request() }
  }
  const sec: Source = {
    json: (url) => twice(() => (deps.fetchJson ?? fetchSecJson)(url, closing.signal)),
    text: (url) => twice(() => (deps.fetchText ?? fetchSecText)(url, closing.signal)),
    async file(url, use) {
      const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sec-'))
      try {
        const to = path.join(dir, 'file')
        return await twice(() => (deps.download ?? downloadSec)(url, to, closing.signal)) ? await use(to) : null
      } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}) }
    },
    check,
  }
  const save = async (value: T) => {
    const tmp = `${file}.${randomUUID()}.tmp`
    try { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(tmp, JSON.stringify(value)); await fs.rename(tmp, file) }
    finally { await fs.rm(tmp, { force: true }).catch(() => {}) }
    saved = value
  }
  const refresh = async () => {
    try {
      const value = await spec.collect(sec, now(), saved, (part) => save({ ...part, retrieved_at: new Date(0).toISOString() }))
      if (saved && now() - Date.parse(saved.retrieved_at) < 7 * spec.every && spec.size(value) < spec.size(saved) * THIN) throw new Error('far fewer companies than the last time.')
      await save(value)
      nextAt = now() + spec.every
    } catch (error) {
      nextAt = now() + spec.retry // the last good file stays in use, with its own dates on every figure
      if (!stopped()) console.warn(`[${path.basename(file, '.json')}] not read: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const read = async (): Promise<T | null> => {
    await load()
    if (!stopped() && !pending && now() >= nextAt) pending = refresh().finally(() => { pending = null })
    return saved
  }
  return {
    read,
    /** Look once a minute whether the next read is due, so the first person to open the screen has numbers. */
    start() { if (!timer && !closed) { void read(); timer = setInterval(() => void read(), 60_000); timer.unref() } },
    async settled() { await pending },
    async close() { closed = true; closing.abort(); if (timer) clearInterval(timer); timer = null; await pending },
  }
}
