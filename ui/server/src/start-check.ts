// The engine's own proof that a run can start, taken before anybody clicks Run.
//
// Four times in a row a run stopped between the click and the provider starting (a readiness check that timed
// out, a button that stayed dead, a model list OpenAI changed, a launch check that refused two whole tabs for
// four months), and every time a person found it by clicking. So the engine now asks the question itself:
//
//  1. After every restart it rehearses a run start in every tab with every provider (start-rehearsal.ts). The
//     update watcher reads the verdict from /api/health and undoes an update whose rehearsal failed when the
//     one before it passed (scripts/ops/deploy.sh, start_check_gate).
//  2. Every hour it takes the same readiness proof a click takes, for each provider, and a few times a day it
//     proves each sign-in by asking it something real (one word to the smallest Claude model; a free question
//     to the Codex account). What it finds is what /api/providers reports, so the page has already moved to
//     the provider that can run.
//  3. A run that could not reach its provider is kept here with its reason, so the Status menu names it.
//
// It never starts, retries or moves a run by itself: it only keeps what the page reads true.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execa } from 'execa'
import { STATE_DIR } from './config'
import { getProviderAdapter, isProviderEnabled, isRunProvider, listProviderAdapters } from './providers/registry'
import type { ProviderSignInProof, RunProvider } from './providers/types'
import type { CreditPreflight } from './types'

export interface RehearsalCase {
  /** `<swarm> <kind> on <provider>` */
  id: string
  swarm: string
  kind: string
  provider: string
  ok: boolean
  /** Why the provider never started, in the engine's own saved words. */
  reason?: string
  /** The run was still going when the wait ran out: no verdict, never a failure. */
  inconclusive?: boolean
}

export interface RehearsalReport {
  /** failed: at least one run could not reach its provider. unknown: the rehearsal itself could not be set up. */
  state: 'passed' | 'failed' | 'unknown'
  cases: RehearsalCase[]
  reason?: string
  ms: number
}

/** The last rehearsal that reached a verdict. One that could not be set up never replaces it. */
interface SavedRehearsal { state: 'passed' | 'failed'; at: number; reason?: string }

export interface ProviderCheck {
  /** The readiness proof a click takes. */
  ready: 'yes' | 'no' | 'unknown'
  readyReason?: string
  readyAt: number
  /** When the readiness proof last changed its answer. */
  readySince: number
  /** The sign-in asked something real. unknown: no answer either way. */
  signIn?: 'yes' | 'no' | 'unknown'
  signInReason?: string
  signInAt?: number
  /** Refusals in a row. One may be a passing fault at the provider; two, minutes apart, is a sign-in that is out. */
  signInRefusals?: number
}

export interface FailedStart { at: number; provider: string; what: string; reason: string }

interface Saved {
  v: 1
  rehearsal: SavedRehearsal | null
  providers: Record<string, ProviderCheck>
  failedStarts: FailedStart[]
}

const FILE = 'start-check.json'
const REHEARSAL_TIMEOUT_MS = 100_000
const CHECK_EVERY_MS = 60 * 60_000
const FIRST_CHECK_MS = 3 * 60_000
const RETRY_MS = 5 * 60_000
const SIGN_IN_EVERY_MS = 6 * 60 * 60_000
const SIGN_IN_REFUSALS_TO_CLOSE = 2
const FAILED_STARTS_KEPT = 5
const FAILED_START_SHOWN_MS = 24 * 60 * 60_000

let stateDir = STATE_DIR
let saved: Saved | null = null
/** This start of the engine. off: a developer's copy, which is never rehearsed. */
let boot: { state: 'off' | 'running' | 'passed' | 'failed' | 'unknown'; at: number; reason?: string; cases?: number; failed?: string[]; undoUpdate: boolean } =
  { state: 'off', at: Date.now(), undoUpdate: false }

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const answers = (value: unknown): value is 'yes' | 'no' | 'unknown' => value === 'yes' || value === 'no' || value === 'unknown'

/**
 * Read a saved state, keeping only what is whole. Anything else in the file is dropped, part by part: a
 * provider entry without its times, a failed start without its reason, a verdict that is neither pass nor
 * fail. /api/health serves this state, so nothing unusable may ever reach it, and one bad entry must not cost
 * the last verdict (which is what lets a broken update be undone).
 */
export function readSavedStartCheck(raw: string | null): Saved {
  const fresh: Saved = { v: 1, rehearsal: null, providers: {}, failedStarts: [] }
  let parsed: any = null
  try { parsed = raw ? JSON.parse(raw) : null } catch { return fresh }
  if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) return fresh
  const verdict = parsed.rehearsal
  if (verdict && (verdict.state === 'passed' || verdict.state === 'failed') && finite(verdict.at)) {
    fresh.rehearsal = { state: verdict.state, at: verdict.at, ...(typeof verdict.reason === 'string' ? { reason: verdict.reason } : {}) }
  }
  const providers = parsed.providers && typeof parsed.providers === 'object' && !Array.isArray(parsed.providers) ? parsed.providers : {}
  for (const [provider, check] of Object.entries<any>(providers)) {
    if (!check || typeof check !== 'object' || !answers(check.ready) || !finite(check.readyAt) || !finite(check.readySince)) continue
    fresh.providers[provider] = {
      ready: check.ready, readyAt: check.readyAt, readySince: check.readySince,
      ...(typeof check.readyReason === 'string' ? { readyReason: check.readyReason } : {}),
      ...(answers(check.signIn) ? { signIn: check.signIn } : {}),
      ...(typeof check.signInReason === 'string' ? { signInReason: check.signInReason } : {}),
      ...(finite(check.signInAt) ? { signInAt: check.signInAt } : {}),
      ...(finite(check.signInRefusals) ? { signInRefusals: check.signInRefusals } : {}),
    }
  }
  for (const entry of Array.isArray(parsed.failedStarts) ? parsed.failedStarts : []) {
    if (!entry || !finite(entry.at) || typeof entry.provider !== 'string' || typeof entry.what !== 'string' || typeof entry.reason !== 'string') continue
    fresh.failedStarts.push({ at: entry.at, provider: entry.provider, what: entry.what, reason: entry.reason })
  }
  fresh.failedStarts = fresh.failedStarts.slice(0, FAILED_STARTS_KEPT)
  return fresh
}

/** The file is there and could not be read just now (not "missing", not "corrupt"). */
let unreadable = false

function load(): Saved {
  if (saved) return saved
  let raw: string | null = null
  try {
    raw = fs.readFileSync(path.join(stateDir, FILE), 'utf8')
  } catch (error: any) {
    if (error?.code !== 'ENOENT') {
      // A passing fault (too many open files, a disk that blinked) is not an empty state. Work from nothing
      // for this one call, read again next time, and never write over a file that could not be read.
      unreadable = true
      return readSavedStartCheck(null)
    }
  }
  unreadable = false
  saved = readSavedStartCheck(raw)
  return saved
}

function save(): void {
  if (unreadable || !saved) return
  try {
    const file = path.join(stateDir, FILE)
    fs.mkdirSync(stateDir, { recursive: true })
    fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(saved, null, 2)}\n`, { mode: 0o600 })
    fs.renameSync(`${file}.tmp`, file)
  } catch { /* what is in memory stands; the next change writes again */ }
}

/** Only the installed engine service checks itself. A developer's own copy and the tests are left alone. */
export function startChecksEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.ENGINE_START_CHECK) return env.ENGINE_START_CHECK === '1'
  return env.XPC_SERVICE_NAME === 'com.nostradamus.engine'
}

// From its first moment the installed service says "running", so the update watcher, which asks as soon as the
// engine answers at all, waits for the verdict instead of reading "never rehearsed".
if (startChecksEnabled()) boot = { state: 'running', at: Date.now(), undoUpdate: false }

// What the rehearsal may inherit. It runs the engine's launch code in a throwaway copy with stand-in
// providers, so it needs no sign-in, key or path of the real engine, and must not be able to reach one.
const REHEARSAL_ENV = ['PATH', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR', 'ENGINE_CODEX_ENABLED', 'ENGINE_FULL_PER_MODULE'] as const

/** Run the rehearsal in a process of its own and read its one-line report. */
export async function runRehearsal(options: { source?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number } = {}): Promise<RehearsalReport> {
  const started = Date.now()
  const serverDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
  const from = options.env ?? process.env
  const env: NodeJS.ProcessEnv = { START_REHEARSAL_SOURCE: options.source ?? path.join(serverDir, '..', '..') }
  for (const key of REHEARSAL_ENV) if (from[key] !== undefined) env[key] = from[key]
  const unknown = (reason: string): RehearsalReport => ({ state: 'unknown', cases: [], reason: reason.slice(0, 400), ms: Date.now() - started })
  let scratch: string | null = null
  try {
    // A short real path: each run opens a local socket whose whole path must fit in about a hundred characters.
    scratch = fs.mkdtempSync(path.join(fs.realpathSync('/tmp'), 'nsr-'))
    env.START_REHEARSAL_DIR = scratch
    const result = await execa(process.execPath, ['--import', 'tsx', 'src/start-rehearsal.ts'], {
      cwd: serverDir, env, extendEnv: false, reject: false, timeout: options.timeoutMs ?? REHEARSAL_TIMEOUT_MS, stdin: 'ignore',
    })
    const line = String(result.stdout ?? '').trim().split('\n').pop() ?? ''
    let report: any = null
    try { report = JSON.parse(line) } catch { /* no report */ }
    if (report && ['passed', 'failed', 'unknown'].includes(report.state) && Array.isArray(report.cases)) return report
    return unknown(result.timedOut ? 'the rehearsal did not finish in time' : `the rehearsal gave no report: ${String(result.stderr ?? '').trim().split('\n').pop() ?? ''}`)
  } catch (error: any) {
    return unknown(String(error?.message || error))
  } finally {
    if (scratch) try { fs.rmSync(scratch, { recursive: true, force: true }) } catch { /* best effort */ }
  }
}

/**
 * Take a finished rehearsal as this start's verdict. `undoUpdate` is the one thing the update watcher acts on:
 * true only when runs cannot start now AND the last verdict before this one was a pass, which is the signature
 * of an update that broke them. A rehearsal that could not be set up says nothing and changes nothing.
 */
export function settleRehearsal(report: RehearsalReport, now = Date.now()): typeof boot {
  const state = load()
  const failed = report.cases.filter((one) => !one.ok && !one.inconclusive)
  boot = {
    state: report.state, at: now, cases: report.cases.length,
    ...(report.reason ? { reason: report.reason } : {}),
    ...(failed.length ? { failed: failed.slice(0, 5).map((one) => one.id) } : {}),
    undoUpdate: report.state === 'failed' && state.rehearsal?.state === 'passed',
  }
  if (report.state !== 'unknown') {
    state.rehearsal = { state: report.state, at: now, ...(report.reason ? { reason: report.reason } : {}) }
    save()
  }
  return boot
}

const clock = (at: number): string => new Date(at).toISOString()
let enabledNow = (provider: string): boolean => isRunProvider(provider) && isProviderEnabled(provider)

/** Whether this provider may be offered, as far as the checks here know. null: they have nothing against it. */
export function startCheckRefusal(provider: RunProvider): string | null {
  const check = load().providers[provider]
  if (!check || check.signIn !== 'no' || (check.signInRefusals ?? 0) < SIGN_IN_REFUSALS_TO_CLOSE) return null
  return `Its sign-in refused a test message: ${check.signInReason || 'no reason given'}`
}

export interface ProviderCheckDeps {
  providers: () => RunProvider[]
  ready: (provider: RunProvider) => Promise<{ availability: 'available' | 'unavailable' | 'unknown'; reason?: string }>
  signIn: (provider: RunProvider) => Promise<ProviderSignInProof | null>
  /** Keep the plan reading that came back with a sign-in answer. */
  usage: (provider: RunProvider, usage: CreditPreflight) => void
  /** Mask anything secret-shaped in a provider's own words before they are kept or served. */
  redact: (text: string) => string
  log: (message: string) => void
}

const defaultCheckDeps: ProviderCheckDeps = {
  providers: () => listProviderAdapters().map((adapter) => adapter.profile.provider).filter((provider) => isProviderEnabled(provider)),
  ready: async (provider) => await getProviderAdapter(provider).getAvailability({ refresh: true }),
  signIn: async (provider) => await getProviderAdapter(provider).proveSignIn?.() ?? null,
  usage: () => undefined,
  redact: (text) => text,
  log: (message) => console.log(`[start-check] ${message}`), // eslint-disable-line no-console
}

let checking: Promise<unknown> | null = null
/** When each sign-in was last asked, answered or not. */
const signInAsked = new Map<string, number>()

/**
 * Check every provider once. The readiness proof is free and is taken every time. The sign-in is asked when
 * its last answer is older than six hours, when it refused last time, or when `askSignIn` says an update or a
 * person wants it now. Returns true when something needs another look soon.
 */
export async function checkProviders(options: CheckOptions = {}, overrides: Partial<ProviderCheckDeps> = {}): Promise<boolean> {
  return (await checkOnce(options, overrides)).again
}

interface CheckOptions {
  askSignIn?: boolean
  only?: RunProvider
  now?: number
  /** Never ask a sign-in twice within this long. */
  signInGapMs?: number
  /** The timer's own call: leave alone a provider that is well and was proven within the hour. */
  onlyDue?: boolean
}

/** One check. `answers` holds what each sign-in asked in THIS check said: true (answered) or false (refused). */
async function checkOnce(options: CheckOptions, overrides: Partial<ProviderCheckDeps>): Promise<{ again: boolean; answers: Map<string, boolean> }> {
  while (checking) await checking.catch(() => undefined)
  const deps = { ...defaultCheckDeps, ...overrides }
  const work = (async () => {
    const state = load()
    const answers = new Map<string, boolean>()
    let again = false
    for (const provider of deps.providers()) {
      if (options.only && options.only !== provider) continue
      const now = options.now ?? Date.now()
      const before = state.providers[provider]
      if (options.onlyDue && before && before.ready === 'yes' && before.signIn !== 'no' && now - before.readyAt < CHECK_EVERY_MS) continue
      let ready: ProviderCheck['ready'] = 'unknown'
      let readyReason: string | undefined
      try {
        const proof = await deps.ready(provider)
        ready = proof.availability === 'available' ? 'yes' : proof.availability === 'unavailable' ? 'no' : 'unknown'
        readyReason = ready === 'yes' ? undefined : proof.reason
      } catch (error: any) {
        readyReason = String(error?.message || error).slice(0, 300)
      }
      const check: ProviderCheck = {
        ...before,
        ready, readyAt: now, readySince: before?.ready === ready ? before.readySince : now,
        ...(readyReason ? { readyReason } : { readyReason: undefined }),
      }
      if (before && before.ready !== ready) deps.log(`${provider} readiness: ${before.ready} -> ${ready}${readyReason ? ` (${readyReason})` : ''}`)
      const due = (options.askSignIn || check.signIn === 'no' || now - (check.signInAt ?? 0) >= SIGN_IN_EVERY_MS)
        && now - (signInAsked.get(provider) ?? 0) >= (options.signInGapMs ?? 0)
      // A provider that is not ready cannot be asked anything; its readiness reason is the one to read.
      if (ready === 'yes' && due) {
        signInAsked.set(provider, now)
        let proof: ProviderSignInProof | null = null
        try { proof = await deps.signIn(provider) } catch { /* no answer */ }
        if (proof?.usage) deps.usage(provider, proof.usage)
        if (proof) {
          answers.set(provider, proof.ok)
          check.signIn = proof.ok ? 'yes' : 'no'
          check.signInAt = now
          check.signInReason = proof.ok ? undefined : deps.redact(String(proof.reason ?? '')).replace(/\s+/g, ' ').trim().slice(0, 300) || undefined
          check.signInRefusals = proof.ok ? 0 : (before?.signInRefusals ?? 0) + 1
          if (!proof.ok) deps.log(`${provider} sign-in refused a test message (${check.signInRefusals} in a row): ${check.signInReason ?? ''}`)
          else if (before?.signIn === 'no') deps.log(`${provider} sign-in answers again`)
        } else if (check.signIn !== 'no') {
          check.signIn = 'unknown'
        }
      }
      state.providers[provider] = check
      if (ready !== 'yes' || check.signIn === 'no') again = true
    }
    save()
    return { again, answers }
  })()
  checking = work
  try { return await work } finally { checking = null }
}

/**
 * Ask one sign-in now and return what it said THIS time: true (it answered), false (it refused), or null (it
 * was not ready to be asked, or gave no answer). The saved state keeps an earlier refusal through a silence,
 * which is right for what the page is told and wrong for a decision that needs a fresh answer.
 */
export async function askSignIn(provider: RunProvider, overrides: Partial<ProviderCheckDeps> = {}, now?: number): Promise<boolean | null> {
  const { answers } = await checkOnce({ askSignIn: true, only: provider, ...(now !== undefined ? { now } : {}) }, overrides)
  return answers.get(provider) ?? null
}

/**
 * The answer that decides whether a CLI update stays. One refusal can be a passing fault at the provider, so
 * it counts only when the sign-in refuses a second time, a little later. A second ask that gets no answer is
 * not a refusal: the update stays, and the hourly check carries on from there.
 */
export async function confirmSignIn(
  provider: RunProvider,
  overrides: Partial<ProviderCheckDeps> = {},
  wait: () => Promise<void> = () => new Promise((resolve) => setTimeout(resolve, 30_000)),
): Promise<boolean | null> {
  const first = await askSignIn(provider, overrides)
  if (first !== false) return first
  await wait()
  return await askSignIn(provider, overrides)
}

/** What the last sign-in answer was, without asking again: true, false, or null when nothing is known. */
export function signInWorked(provider: RunProvider): boolean | null {
  const check = load().providers[provider]
  return check?.signIn === 'yes' ? true : check?.signIn === 'no' ? false : null
}

/** A run ended without ever reaching its provider. Kept so the Status menu can name the real reason. */
export function recordFailedStart(entry: { provider: string; what: string; reason: string }, now = Date.now()): void {
  const state = load()
  state.failedStarts = [{ at: now, ...entry, reason: entry.reason.slice(0, 400) }, ...state.failedStarts].slice(0, FAILED_STARTS_KEPT)
  save()
}

/** A run reached this provider: whatever stopped its starts before is over. */
export function recordStart(provider: string): void {
  const state = load()
  const kept = state.failedStarts.filter((entry) => entry.provider !== provider)
  if (kept.length === state.failedStarts.length) return
  state.failedStarts = kept
  save()
}

/** The block /api/health serves. `state` comes first: the update watcher reads it as text. */
export function startCheckSnapshot(now = Date.now()) {
  // The two fields the watcher acts on come from this start of the engine alone and are always served. The
  // rest is detail read from the saved state: if any of it cannot be built, it is left out, because a health
  // route that throws reads as an engine that is down.
  const verdict = {
    state: boot.state,
    undoUpdate: boot.undoUpdate,
    at: clock(boot.at),
    ...(boot.reason ? { reason: boot.reason } : {}),
    ...(boot.cases !== undefined ? { cases: boot.cases } : {}),
    ...(boot.failed ? { failed: boot.failed } : {}),
  }
  type Served = { ready: ProviderCheck['ready']; readyReason?: string; readyAt: string; readySince: string; signIn?: ProviderCheck['signIn']; signInReason?: string; signInAt?: string; closed: boolean }
  try {
    const state = load()
    // Only providers that are switched on now: one that was switched off is not "unable to run".
    const providers: Record<string, Served> = Object.fromEntries(Object.entries(state.providers).filter(([provider]) => enabledNow(provider)).map(([provider, check]) => [provider, {
      ready: check.ready,
      ...(check.readyReason ? { readyReason: check.readyReason } : {}),
      readyAt: clock(check.readyAt),
      readySince: clock(check.readySince),
      ...(check.signIn ? { signIn: check.signIn } : {}),
      ...(check.signInReason ? { signInReason: check.signInReason } : {}),
      ...(check.signInAt ? { signInAt: clock(check.signInAt) } : {}),
      closed: startCheckRefusal(provider as RunProvider) !== null,
    }]))
    const failedStart = state.failedStarts.find((entry) => now - entry.at < FAILED_START_SHOWN_MS)
    return { ...verdict, providers, ...(failedStart ? { failedStart: { ...failedStart, at: clock(failedStart.at) } } : {}) }
  } catch {
    return { ...verdict, providers: {} as Record<string, Served>, failedStart: undefined }
  }
}

/** Begin the checks: the rehearsal now, the providers a few minutes in (after the CLIs have had their update), then hourly. */
export function startStartChecks(overrides: Partial<ProviderCheckDeps> = {}): void {
  if (!startChecksEnabled()) return
  boot = { state: 'running', at: Date.now(), undoUpdate: false }
  const log = overrides.log ?? defaultCheckDeps.log
  void (async () => {
    let report = await runRehearsal()
    // A failure can undo an update, so it has to be the same twice. One that passes when repeated was the
    // computer, not the code.
    if (report.state === 'failed') {
      const again = await runRehearsal()
      if (again.state !== 'failed') log(`rehearsal failed once (${report.reason ?? 'no reason'}) and not when repeated`)
      report = again
    }
    const verdict = settleRehearsal(report)
    log(`rehearsal ${verdict.state}${verdict.cases ? ` (${verdict.cases} starts)` : ''}${verdict.reason ? `: ${verdict.reason}` : ''}${verdict.undoUpdate ? ' — the version before this one passed, so this update should be undone' : ''}`)
  })().catch((error: any) => {
    // Never leave the watcher waiting on "running", and never let a check take the engine down.
    try { settleRehearsal({ state: 'unknown', cases: [], reason: String(error?.message || error).slice(0, 300), ms: 0 }) } catch { /* nothing more to do */ }
  })
  const next = (delay: number) => { setTimeout(() => { void tick() }, delay).unref() }
  // The timer looks every five minutes and the check decides what is due: a provider that is well is proven
  // once an hour, one that is not is looked at each time. So trouble found by anything else (a CLI update, a
  // person pressing "Check again") is followed up within minutes, whoever found it.
  const tick = async () => {
    try { await checkProviders({ onlyDue: true }, overrides) } catch { /* the next look is five minutes away */ }
    next(RETRY_MS)
  }
  next(FIRST_CHECK_MS)
}

/** Tests only. `enabled` stands in for which providers are switched on. */
export function resetStartCheckForTest(dir: string, enabled: (provider: string) => boolean = () => true): void {
  enabledNow = enabled
  stateDir = dir
  saved = null
  unreadable = false
  signInAsked.clear()
  boot = { state: 'off', at: Date.now(), undoUpdate: false }
}
