import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as pause } from 'node:timers/promises'
import { providerDeployPending } from './deploy-barrier'
import type { SourceStatusRow } from '../../shared/source-status'

// One way to read the free files an official source publishes for a whole market: the SEC's (filing-facts.ts,
// sec-market.ts), and those of other markets, which bring their own way to fetch (taiwan-facts.ts, europe-facts.ts). One
// request at a time with a pause between them, and each one asked a second time after a bad moment. What was read is one
// file on disk, and the next read waits its turn. A read that fails, or that suddenly holds far less, never replaces the
// last good file. A shutdown or a waiting deployment cuts a read off at once: the next start asks again, and goes on
// with a large file where it was cut. status() says what is being read, what is missing and when it is tried again, and
// rows() says it for the list of sources, one row for each kind of number the store names in `parts`.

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
  /** What is being read now, in a few words, for the status. */
  step(what: string): void
  /** A part that could not be read while the rest goes on. The read then does not count as a full one: what it brought
   *  is used, the status says what is missing, and it is tried again soon. `part`: the one of `parts` it belongs to, where
   *  the others are whole. */
  missed(what: string, part?: string): void
}
/** One kind of number a store holds. */
export interface SourcePart<T> {
  name: string
  url: string
  /** Who has the number, by ticker or by the company's number at the source, and its day. */
  days: (value: T, now: number) => (readonly [who: string, day: string | undefined])[]
  /** The source knows far more shares than the screen looks at, by ticker. Only companies on the screen's US list are
   *  counted then. `all`: each of them should have the number. */
  screened?: 'all' | 'some'
  /** How many companies are looked for, where that is a list of our own, and why some of them are not in the screen. */
  of?: number
  left_out?: (value: T) => string[]
}
/** The companies of the screen's US list: how many, and which one a ticker belongs to. */
export interface Listed { of: number; company: (ticker: string) => object | undefined }
export interface SourceStatus {
  /** waiting: not read yet, or cut off before the end. partly: in use, but a part is missing. failed: the last read brought nothing, and an earlier
   *  one stays in use where there is one. read: all there. */
  state: 'waiting' | 'reading' | 'partly' | 'failed' | 'read'
  step: string | null
  /** When the read that runs now, or else the last one, began. */
  since: string | null
  /** The last full read. */
  read_at: string | null
  /** Nothing is missing from what is in use now. A later read can bring less than the last full one. */
  whole: boolean
  error: string | null
  /** When it is read next, and how many hours lie between two full reads. */
  retry_at: string | null
  every_hours: number
}

const GAP_MS = 500 // The SEC allows ten requests a second. Two is plenty for a job nobody waits for.
const MAX_BYTES = 40_000_000
const MAX_FILE_BYTES = 700_000_000
const FILE_SECONDS = 40 * 60
/** The first wait after a failed read. It doubles with each further one, up to the reader's own `retry`. */
const SOON_MS = 10 * 60_000
/** The day on a read that is not a full one. */
const UNFINISHED = new Date(0).toISOString()
/** A read with far fewer companies than the last one is a fault at the source, not news about the companies. */
const THIN = 0.7
const sentence = (text: string) => `${text[0].toUpperCase()}${text.slice(1).replace(/\.$/, '')}.`
const headers = { 'User-Agent': 'Nostra-Research/1.0 (company filings reader)' }

async function ask(url: string, closing: AbortSignal, seconds: number, accept: string, max: number, more: Record<string, string> = {}): Promise<Response | null> {
  const response = await fetch(url, { signal: AbortSignal.any([closing, AbortSignal.timeout(seconds * 1000)]), headers: { ...headers, Accept: accept, ...more } })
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
/** Goes on where an earlier try was cut off, as long as the file is still the same one: the app restarts several times on
 *  some days, and half a gigabyte from the start each time would never arrive. */
async function downloadSec(url: string, to: string, closing: AbortSignal): Promise<boolean> {
  const mark = `${to}.mark`
  const have = await fs.stat(to).then((s) => s.size, () => 0)
  const [same, total] = have ? await fs.readFile(mark, 'utf8').then((text) => text.split('\n'), () => []) : []
  if (have && have === Number(total)) return true // all there: the last start was cut off while it was being read
  const response = await ask(url, closing, FILE_SECONDS, '*/*', MAX_FILE_BYTES, { 'Accept-Encoding': 'identity', ...(same ? { Range: `bytes=${have}-`, 'If-Range': same } : {}) })
    .catch(async (error) => { if (/HTTP 416/.test(String(error))) await fs.rm(to, { force: true }); throw error })
  if (!response) return false
  const goesOn = response.status === 206
  if (goesOn && !response.headers.get('content-range')?.startsWith(`bytes ${have}-`)) { await response.body?.cancel(); await fs.rm(to, { force: true }); throw new Error('The SEC sent another part of the file than asked for.') }
  if (!goesOn) {
    const etag = response.headers.get('etag')
    await fs.rm(to, { force: true })
    await fs.writeFile(mark, `${(etag?.startsWith('"') ? etag : response.headers.get('last-modified')) ?? ''}\n${response.headers.get('content-length') ?? ''}`)
  }
  let bytes = goesOn ? have : 0
  await pipeline(Readable.fromWeb(response.body as any), async function* (chunks: AsyncIterable<Buffer>) {
    for await (const chunk of chunks) { if ((bytes += chunk.length) > MAX_FILE_BYTES) throw new Error('The SEC file is larger than expected.'); yield chunk }
  }, createWriteStream(to, { flags: goesOn ? 'a' : 'w' }))
  return true
}

export function createSourceStore<T extends { retrieved_at: string; full_at?: string; parts_at?: Record<string, string> }>(file: string, spec: {
  every: number
  /** The longest wait after a failed read, and the wait at once where the source refuses us. */
  retry: number
  /** What a no of this source looks like, where its first one is taken: it is not asked a second time, and left alone for `retry`. */
  no?: RegExp
  valid: (value: unknown) => value is T
  /** A file from before a change of what is read: it stays in use, and the next read is due at once. */
  outdated?: (value: T) => boolean
  /** How much a read holds, to tell a full one from a thin one. */
  size: (value: T) => number
  /** What it holds, one row each in the list of sources. */
  parts?: Record<string, SourcePart<T>>
  /** `keep` saves what a long read has so far, dated 1970: it is in use at once, and a start after a cut goes on from it. */
  collect: (sec: Source, now: number, last: T | null, keep: (part: T) => Promise<void>) => Promise<T>
}, deps: SourceDeps = {}) {
  const name = path.basename(file, '.json')
  const now = deps.now ?? Date.now
  let saved: T | null = null
  let loaded: Promise<void> | null = null
  let pending: Promise<void> | null = null
  let nextAt = 0
  let fullAt: string | null = null
  /** The parts that were read since then, while another one was missing. */
  let partsAt: Record<string, string> = {}
  let since: string | null = null
  let step: string | null = null
  let asked = 0
  let error: string | null = null
  let missing: { what: string; part?: string }[] = []
  /** The source said no to a request of this read (HTTP 403 or 429), whatever the reader made of it. */
  let refused = false
  /** Large files this read asked for and has not finished. */
  const open = new Set<string>()
  let failures = 0
  const closing = new AbortController()
  // Cut off by a shutdown like a request: close() waits for the read, and nothing else may be left to keep the process up.
  const wait = deps.wait ?? ((ms: number) => pause(ms, undefined, { ref: false, signal: closing.signal }).catch(() => {}))
  let closed = false
  let timer: ReturnType<typeof setInterval> | null = null
  const load = () => loaded ??= (async () => {
    try {
      const value: unknown = JSON.parse(await fs.readFile(file, 'utf8'))
      if (spec.valid(value)) { saved = value; fullAt = value.full_at ?? (value.retrieved_at === UNFINISHED ? null : value.retrieved_at); partsAt = value.parts_at ?? {}; nextAt = spec.outdated?.(value) ? 0 : Date.parse(value.retrieved_at) + spec.every }
    } catch { /* First use, or a damaged file: read it again from the SEC. */ }
  })()
  const time = (ms: number) => new Date(ms).toISOString()
  const stopped = () => closed || providerDeployPending(path.dirname(file))
  const check = () => { if (stopped()) throw new Error('stopped') }
  /** One request, asked a second time after a short wait: a hundred in a row must not be lost to one bad moment. */
  const twice = async <R>(request: () => Promise<R>): Promise<R> => {
    await wait(GAP_MS)
    check()
    asked++
    try { return await request() }
    catch (first) {
      if (spec.no?.test(String(first))) { refused = true; throw first }
      await wait(10 * GAP_MS); if (stopped()) throw first
      try { return await request() } catch (error) { if (/HTTP (403|429)/.test(`${first} ${error}`)) refused = true; throw error }
    }
  }
  const drop = async (part: string) => { open.delete(path.basename(part)); for (const p of [part, `${part}.mark`]) await fs.rm(p, { force: true }).catch(() => {}) }
  const sec: Source = {
    json: (url) => twice(() => (deps.fetchJson ?? fetchSecJson)(url, closing.signal)),
    text: (url) => twice(() => (deps.fetchText ?? fetchSecText)(url, closing.signal)),
    async file(url, use) {
      await fs.mkdir(path.dirname(file), { recursive: true })
      const to = `${file}.${createHash('sha256').update(url).digest('hex').slice(0, 12)}.part`
      open.add(path.basename(to))
      if (!await twice(() => (deps.download ?? downloadSec)(url, to, closing.signal))) { await drop(to); return null }
      // Read to its end or not usable: either way it is not kept. A stop in the middle keeps it for the next start.
      try { const value = await use(to); await drop(to); return value }
      catch (error) { if (!stopped()) await drop(to); throw error }
    },
    check,
    step: (what) => { step = what },
    missed: (what, part) => { missing.push({ what, part }); console.warn(`[${name}] ${what}`) },
  }
  const save = async (value: T) => {
    const tmp = `${file}.${randomUUID()}.tmp`
    try { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(tmp, JSON.stringify(value)); await fs.rename(tmp, file) }
    finally { await fs.rm(tmp, { force: true }).catch(() => {}) }
    saved = value
  }
  /** What was read so far, or without a part of it: in use, and due again at the next start. */
  const unfinished = (value: T) => save({ ...value, retrieved_at: UNFINISHED, ...(fullAt ? { full_at: fullAt } : {}), ...(Object.keys(partsAt).length ? { parts_at: partsAt } : {}) })
  const again = (why: string) => { error = why; nextAt = now() + (refused ? spec.retry : Math.min(spec.retry, SOON_MS * 2 ** failures++)) }
  const refresh = async () => {
    since = time(now()); step = null; asked = 0; missing = []; refused = false; open.clear()
    // The most companies known, so that a read that breaks off early cannot pass for the whole market.
    const before = saved && fullAt && now() - Date.parse(fullAt) < 7 * spec.every ? { value: saved, size: spec.size(saved) } : null
    try {
      const value = await spec.collect(sec, now(), saved, unfinished)
      if (before && spec.size(value) < before.size * THIN) { if (saved !== before.value) await unfinished(before.value); throw new Error('far fewer companies than the last time.') }
      if (missing.length) {
        for (const id of Object.keys(spec.parts ?? {})) if (missing.every((m) => m.part && m.part !== id)) partsAt = { ...partsAt, [id]: value.retrieved_at }
        await unfinished(value); again(missing.map((m) => m.what).join(' ')); return
      }
      await save(value)
      fullAt = value.retrieved_at; partsAt = {}; error = null; failures = 0
      nextAt = now() + spec.every
      for (const left of await fs.readdir(path.dirname(file)).catch(() => [])) if (left.startsWith(`${path.basename(file)}.`) && left.endsWith('.part') && !open.has(left)) await drop(path.join(path.dirname(file), left))
    } catch (e) {
      if (stopped()) return // a shutdown or a deployment, no fault of the source
      const why = [...missing.map((m) => m.what), e instanceof Error ? e.message : String(e)].join(' '); missing = []; again(why) // the last good file stays in use, with its own dates on every figure
      console.warn(`[${name}] not read: ${error}`)
    } finally { step = null }
  }
  const read = async (): Promise<T | null> => {
    await load()
    if (!stopped() && !pending && now() >= nextAt) pending = refresh().finally(() => { pending = null })
    return saved
  }
  /** Where the reading stands, for a screen that says so. */
  const status = (): SourceStatus => {
    const whole = !!saved && saved.retrieved_at !== UNFINISHED
    return { state: pending ? 'reading' : error ? (missing.length ? 'partly' : 'failed') : whole ? 'read' : 'waiting',
      step: pending ? step ?? (asked ? `file ${asked}` : null) : null, since, read_at: fullAt, whole, error, retry_at: pending || !nextAt ? null : time(Math.max(nextAt, now())), every_hours: spec.every / 3_600_000 }
  }
  return {
    read,
    status,
    rows(listed?: Listed): SourceStatusRow[] {
      const { step, since, retry_at, ...all } = status()
      return Object.entries(spec.parts ?? {}).map(([id, part]) => {
        // Where a read missed something, its other parts are as new as in a full one.
        const mine = missing.filter((m) => !m.part || m.part === id)
        const { state, error } = all.state !== 'partly' ? all : mine.length ? { state: all.state, error: mine.map((m) => m.what).join(' ') } : { state: 'read', error: null }
        const read_at = partsAt[id] ?? all.read_at
        const found = (saved ? part.days(saved, now()) : []).flatMap(([who, day]) => (day ? [{ who, day }] : []))
        // Nobody read, or nobody to count them by yet, is unknown and never zero.
        const counted = !found.length && state !== 'read' || part.screened && !listed ? null : new Set(found.flatMap(({ who }) => (part.screened ? listed!.company(who) ?? [] : who))).size
        const of = part.of ?? (part.screened === 'all' ? listed?.of : undefined)
        const out: Record<string, number> = {}
        for (const why of saved && part.left_out?.(saved) || []) out[why] = (out[why] ?? 0) + 1
        const left = Object.entries(out).sort(([, a], [, b]) => b - a).map(([why, n]) => `${why} ${n}`).join(', ')
        // A read that failed leaves what was read before in use, with the days of then.
        const has = found.length > 0
        const reason = [state === 'reading' ? step && sentence(step) : error ? sentence(error) : state === 'waiting' && has ? 'Not read to the end yet.' : '', left && `Not in the screen: ${left}.`].filter(Boolean).join(' ')
        return { id: `${name}:${id}`, name: part.name, url: part.url, ...(counted === null ? {} : { companies: counted }), ...(of ? { of } : {}),
          state: state === 'reading' ? 'running' : !has ? (error ? 'failed' : state === 'read' ? 'nothing_recent' : 'not_tried') : state === 'read' ? 'current' : state === 'failed' ? 'stale' : 'part',
          ...(reason ? { reason } : {}), ...(since ? { last_try: since } : {}), ...(read_at ? { last_success: read_at } : {}), ...(has ? { data_as_of: found.reduce((newest, { day }) => (day > newest ? day : newest), '') } : {}), ...(retry_at ? { next_run: retry_at } : {}) }
      })
    },
    /** Look once a minute whether the next read is due, so the first person to open the screen has numbers. */
    start() { if (!timer && !closed) { void read(); timer = setInterval(() => void read(), 60_000); timer.unref() } },
    async settled() { await pending },
    async close() { closed = true; closing.abort(); if (timer) clearInterval(timer); timer = null; await pending },
  }
}
