import fs from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'

/** When the engine could not answer, so that an "engine offline" on the live address can be held against a fact.
 *  `stalled`: the process ran and was busy with one thing. `stopped`: no process answered, from the last sign of life
 *  (written every ALIVE_MS, so up to that much early) until the next one listened. `in`: where the engine was at 2, 4, 8 …
 *  seconds into a stall, or into the stall that ended in the stop, innermost function first. `starved`: the watcher beside it did not get to run either, so the
 *  computer was asleep or out of room, and the engine's own work is not the cause. */
export type EnginePause = { kind: 'stalled' | 'stopped'; from: string; to: string; seconds: number; in?: string[]; starved?: true }

const TICK_MS = 500
const ALIVE_MS = 10_000
/** The public gate gives the health page 8 seconds and the watchdog 5, so 2 is well before either gives up. */
export const STALL_MS = 2_000
const KEPT = 20
const FILE = 'engine-pauses.json'

const pauses: EnginePause[] = []
export const enginePauses = (): EnginePause[] => [...pauses]

/** Runs beside the engine. A stalled engine cannot say what it is doing, so this asks V8 for its call stack: the engine
 *  stops for an instant at its next step and goes on. Nothing is attached, and no port is open, unless it stalls. */
const WATCHER = `
const { writeFileSync } = require('node:fs')
const { parentPort, workerData } = require('node:worker_threads')
const { Session } = require('node:inspector')
const beats = new Int32Array(workerData.beats)
let beat = -1, since = Date.now(), last = since, gap = 0, next = workerData.stallMs, samples = [], asked = false
// Written while it lasts: the watchdog may kill the engine before it can say so itself.
const write = () => { try { writeFileSync(workerData.file, JSON.stringify(samples)) } catch {} }
setInterval(() => {
  const now = Date.now()
  gap = Math.max(gap, now - last); last = now
  if (Atomics.load(beats, 0) !== beat) { beat = Atomics.load(beats, 0); since = now; gap = 0; next = workerData.stallMs; samples = []; return }
  if (asked || now - since < next) return
  next *= 2
  asked = true
  const sample = { at: now, gap, frames: [['a call to the system that had not come back', '']] }
  samples.push(sample); write()
  try {
    const session = new Session(), files = new Map()
    session.connectToMainThread()
    session.on('Debugger.scriptParsed', ({ params }) => { files.set(params.scriptId, params.url) })
    session.once('Debugger.paused', ({ params }) => {
      session.post('Debugger.resume', () => session.disconnect())
      sample.frames = params.callFrames.map((f) => [f.functionName, files.get(f.location.scriptId) || ''])
      parentPort.postMessage(sample)
      write()
      asked = false
    })
    session.post('Debugger.enable')
    session.post('Debugger.pause')
  } catch { asked = false } // this one goes without its place, the next is asked again
}, 200)
`
type Sample = { at: number; gap: number; frames: [string, string][] }
/** "readFileSync < readFeed (feed.ts) < tick (scheduler.ts)": the innermost call, then the engine's own functions. */
function place(frames: Sample['frames']): string {
  const own = ([, url]: [string, string]) => /\/(?:src|test)\/[^?]*\.[cm]?[jt]s/.test(url) && !url.includes('node_modules')
  const named = frames.filter((f, i) => f[0] && (i === 0 || own(f))).slice(0, 8)
  return named.map((f) => (own(f) ? `${f[0]} (${f[1].split('/').pop()!.replace(/\?.*/, '')})` : f[0])).join(' < ') || 'unnamed code'
}

/** Call once, when the engine listens. Never throws and never waits: a broken disk costs the record, not the engine. */
export function startEnginePauses(stateDir: string, io = { now: Date.now, tickMs: TICK_MS, aliveMs: ALIVE_MS }): () => void {
  const file = path.join(stateDir, FILE)
  const stuck = path.join(stateDir, 'engine-stuck.json')
  let samples: Sample[] = []
  const remember = (kind: EnginePause['kind'], from: number, to: number) => {
    const pause: EnginePause = { kind, from: new Date(from).toISOString(), to: new Date(to).toISOString(), seconds: Math.round((to - from) / 100) / 10 }
    pauses.unshift(pause)
    pauses.splice(KEPT)
    return pause
  }
  const explain = (pause: EnginePause, seen: Sample[]) => {
    const from = Date.parse(pause.from); const to = Date.parse(pause.to)
    const during = seen.filter((s) => s.at >= from && s.at <= to)
    if (during.length) pause.in = [...new Set(during.map((s) => place(s.frames)))]
    if (during.some((s) => s.gap >= (s.at - from) / 2)) pause.starved = true
    console.error(`[engine-pauses] ${pause.kind} for ${pause.seconds}s${pause.in ? ` in ${pause.in.join(' | ')}` : ''}${pause.starved ? ', and so was the watcher beside it' : ''}`)
  }
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')) as { alive_at?: string; pauses?: EnginePause[] }
    if (Array.isArray(saved.pauses)) pauses.splice(0, pauses.length, ...saved.pauses.slice(0, KEPT))
    const alive = Date.parse(saved.alive_at || '')
    if (Number.isFinite(alive) && io.now() - alive >= STALL_MS) {
      const pause = remember('stopped', alive, io.now())
      let seen: Sample[] = []
      try { seen = JSON.parse(fs.readFileSync(stuck, 'utf8')) } catch { /* it did not stall before it stopped */ }
      explain(pause, seen)
    }
  } catch { /* first start, or an unreadable file: there is nothing to compare with */ }
  try { fs.rmSync(stuck, { force: true }) } catch { /* its times tell that it is old */ }

  let writing = false
  const save = async () => {
    if (writing) return
    writing = true
    try {
      await fs.promises.writeFile(`${file}.tmp`, JSON.stringify({ alive_at: new Date(io.now()).toISOString(), pauses }))
      await fs.promises.rename(`${file}.tmp`, file)
    } catch { /* the next beat tries again */ } finally { writing = false }
  }

  const beats = new Int32Array(new SharedArrayBuffer(4))
  let watcher: Worker | null = null
  try {
    watcher = new Worker(WATCHER, { eval: true, execArgv: [], workerData: { beats: beats.buffer, stallMs: STALL_MS, file: stuck } })
    watcher.on('message', (sample: Sample) => { samples.push(sample) })
    watcher.on('error', () => { watcher = null }) // stalls are still timed, without the place
    watcher.unref()
  } catch { /* the same */ }

  let last = io.now(); let saved = 0
  const timer = setInterval(() => {
    const now = io.now()
    Atomics.add(beats, 0, 1)
    if (now - last - io.tickMs >= STALL_MS) {
      const pause = remember('stalled', last, now)
      // The watcher's answers are in the queue behind this tick.
      setTimeout(() => {
        explain(pause, samples)
        samples = []
        void save()
      }, 50).unref()
    }
    last = now
    if (now - saved >= io.aliveMs) { saved = now; void save() }
  }, io.tickMs)
  timer.unref()
  void save()
  return () => { clearInterval(timer); void watcher?.terminate() }
}
