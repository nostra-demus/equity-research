// How one saved event check ended, as a path of steps: which steps passed, where it stopped, and why.
//
// Why this exists: the stage used to light the outcome from the status saved when the idea was LOCKED. A
// later step can reject the idea without ever rewriting that locked record, so a rejected idea kept showing
// "early idea". The truth is in the run itself — each step's own call, in pipeline order — and this module
// reads it the same way the server's deriveSignalState does. Pure: the stage draws it, tests pin it.
//
// Nothing here names a step. Steps come from the discovered pipeline; the words come from the routing
// values (the swarm's routing contract) and from each step's own name (CLAUDE.md §26).
import { plainRoute } from './plain'

// Terminal routing values mirror the SWARM.md routing contract. A display heuristic only — the server's
// module-routed events carry the authoritative `terminal` flag; this covers a run seeded from its saved
// folder, where only the routing string is known.
const TERMINAL_ROUTES = new Set(['log', 'park', 'suppress', 'watchlist_no_source', 'watchlist_no_world_change', 'return_to_m0_2', 'watchlist_no_edge', 'watchlist_integrity_downgrade', 'watchlist_integrity_broken'])
export function isTerminalRoute(route: string): boolean {
  return TERMINAL_ROUTES.has(String(route).toLowerCase())
}

const norm = (v: unknown): string => String(v ?? '').toLowerCase().trim()
/** A step sometimes writes its call with a trailing remark ("provisional (restated …)"): compare the code. */
const code = (v: unknown): string => norm(v).split(/[\s(:,]+/)[0]
const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s)

// The two first-gate calls a person can override and run past. The gate's own call stays on disk after an
// override, by design, so a hold that later steps ran past is spent, not live.
const HOLDS = new Set(['park', 'log'])
// The post-lock review's two rejections. Routing values, not step names: the same codes plain.ts words.
const BROKE = 'watchlist_integrity_broken'
const DID_NOT_HOLD = 'watchlist_integrity_downgrade'

/** What the post-lock review concluded. `note` is the one plain sentence it wrote for a person, and
 *  `reviewer` the name of the check that wrote the review (null from a server that does not send it). */
export interface RunReview { routing: string; verdict: string | null; note: string | null; reviewer: string | null }

/** The few facts of a saved run the path needs, read once from the server's saved-run answer. */
export interface RunFacts {
  /** The first gate's own call. It stays on disk even after a person overrides it and runs on. */
  gateRoute: string | null
  /** The status saved when the idea was locked. A later rejection never rewrites it. */
  thesisStatus: string | null
  thesisLocked: boolean
  hasCandidates: boolean
  candidateCount: number | null
  /** The idea's score out of 100, saved when it was locked. */
  edgeScore: number | null
  /** How much the news matters, out of 100, from the first gate. */
  materiality: number | null
  headline: string | null
  review: RunReview | null
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const score = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 ? v : null)

/** Read the facts from the saved-run answer. Every field is matched positively: a server that does not
 *  send one (an older build during a deploy) reads as "not known", never as a guess (DESIGN.md §5). */
export function runFactsOf(manifest: unknown): RunFacts | null {
  if (!manifest || typeof manifest !== 'object') return null
  const m = manifest as Record<string, any>
  const review = m.integrityReview && typeof m.integrityReview === 'object' && text(m.integrityReview.routing)
    ? { routing: text(m.integrityReview.routing)!, verdict: text(m.integrityReview.verdict), note: text(m.integrityReview.confidence_note), reviewer: text(m.integrityReview.reviewer) }
    : null
  const picked = m.candidates && Array.isArray(m.candidates.candidates) ? m.candidates.candidates.length : null
  return {
    gateRoute: text(m.signalPayload?.routing),
    thesisStatus: text(m.thesisRecord?.meta?.status),
    thesisLocked: m.thesisRecord?.meta?.locked === true,
    hasCandidates: !!m.candidates,
    candidateCount: picked,
    edgeScore: score(m.thesisRecord?.M0_6_6?.final_score),
    materiality: score(m.signalPayload?.materiality_score),
    headline: text(m.intake?.headline),
    review,
  }
}

/** One step of the pipeline as the stage knows it for the selected run. */
export interface PathModule {
  name: string
  /** The step's plain name. */
  label: string
  /** The step's own report (its synthesis), when one is saved. */
  reportKey: string | null
  /** The step reached its own decision: its report is saved, or one of its checks ended the run. A call
   *  from a check partway through the step ("proceed") is not the step's decision. */
  ran: boolean
  /** At least one of its checks has saved output. */
  started: boolean
  /** The names of the step's checks, to find the step a saved review belongs to. */
  agents?: string[]
}

export type StepState = 'passed' | 'broke' | 'held' | 'unreached' | 'todo'
export interface PathStep { module: string; label: string; state: StepState; note: string; reportKey: string | null }
/** rejected = a step turned the idea down; held = set aside at the first gate (a person can run it on);
 *  backed = it ran to the end and companies were picked; partial = stopped before the end, can continue. */
export type PathKind = 'empty' | 'rejected' | 'held' | 'backed' | 'partial'
export interface RunPath {
  kind: PathKind
  steps: PathStep[]
  /** The step the path ends at, for a rejected or held run. */
  stop: PathStep | null
  /** The outcome in a few words, for the header. */
  chip: string
  /** One short reason, for a rejected or held run. `fromReview` = the review's own sentence. */
  why: { title: string; text: string; fromReview: boolean } | null
  /** The exit to light when the saved status is wrong: set only for an idea rejected after it was locked. */
  exitRoute: string | null
}

const EMPTY: RunPath = { kind: 'empty', steps: [], stop: null, chip: '', why: null, exitRoute: null }

/** The plain reason behind a terminal call, as a sentence: "watching — the market likely knows this
 *  already" → "The market likely knows this already." */
function reasonOf(route: string): string {
  const words = plainRoute(route).replace(/^watching\s+—\s+/i, '').trim()
  return words ? `${cap(words)}.` : ''
}

export function buildRunPath(
  modules: PathModule[],
  routed: Record<string, { route: string; terminal: boolean } | undefined>,
  facts: RunFacts | null,
): RunPath {
  if (!modules.some((m) => m.ran || m.started)) return EMPTY

  const locked = facts?.thesisLocked === true
  const ranAfter = (i: number) => modules.slice(i + 1).some((m) => m.ran || m.started)
  // Where the path ends: the last step, in pipeline order, whose own call is terminal — except a first-gate
  // hold that a person overrode and ran past. "Last", so a review re-run that rejects an idea AFTER companies
  // were picked still ends the path at the review (the picks are stale, not the outcome).
  let stopIndex = -1
  modules.forEach((m, i) => {
    const r = routed[m.name]
    if (!r?.terminal) return
    if (HOLDS.has(code(r.route)) && (locked || ranAfter(i))) return
    stopIndex = i
  })
  let stopRoute = stopIndex >= 0 ? routed[modules[stopIndex].name]!.route : null
  // No step carries a terminal call: a report's routing line could not be read, or this is the static
  // showcase, which does not parse reports. The run's own saved facts still say how it ended. Take the one
  // furthest along — the review, then the idea's saved status, then the first gate's call when no idea was
  // built and nothing ran after it. A rejection by the review ends the path at the review's own step, which
  // the review names by the check that wrote it: a review can be re-run after the companies were picked,
  // and then the last step that ran is not the step that turned the idea down. Anything else, and a review
  // that names no check in this pipeline, ends the path at the last step that ran.
  if (stopIndex < 0 && facts) {
    const lastRan = modules.reduce((at, m, i) => (m.ran ? i : at), -1)
    const onlyTheGateRan = modules.filter((m) => m.ran || m.started).length === 1
    const gateHeld = !facts.thesisStatus && onlyTheGateRan ? facts.gateRoute : null
    const review = facts.review && isTerminalRoute(code(facts.review.routing)) ? facts.review : null
    const saved = review?.routing ?? [facts.thesisStatus, gateHeld].find((r) => !!r && isTerminalRoute(code(r)))
    const reviewStep = review?.reviewer ? modules.findIndex((m) => (m.ran || m.started) && !!m.agents?.includes(review.reviewer!)) : -1
    const at = reviewStep >= 0 ? reviewStep : lastRan
    if (saved && at >= 0) { stopIndex = at; stopRoute = saved }
  }

  const stopCode = code(stopRoute)
  const kind: PathKind = stopIndex >= 0
    ? (HOLDS.has(stopCode) ? 'held' : 'rejected')
    : locked && facts?.hasCandidates ? 'backed' : 'partial'

  // The idea's score belongs to the step that set the saved status: the first step whose own call is that status.
  const statusCode = code(facts?.thesisStatus)
  const scoreAt = facts?.edgeScore != null && statusCode
    ? modules.findIndex((m) => m.ran && code(routed[m.name]?.route) === statusCode)
    : -1
  const outOf100 = (n: number) => `${n} out of 100`

  const steps: PathStep[] = modules.map((m, i) => {
    const base = { module: m.name, label: m.label, reportKey: m.reportKey }
    if (stopIndex >= 0 && i === stopIndex) {
      const note = stopCode === BROKE ? 'The idea broke here'
        : stopCode === DID_NOT_HOLD ? 'The idea did not hold up'
        : kind === 'held' ? cap(plainRoute(stopRoute))
        : i === scoreAt ? `Scored ${outOf100(facts!.edgeScore!)}`
        : 'Stopped here'
      return { ...base, state: kind === 'held' ? 'held' as const : 'broke' as const, note }
    }
    if (stopIndex >= 0 && i > stopIndex) return { ...base, state: 'unreached' as const, note: m.ran ? 'Done before this' : 'Not reached' }
    if (m.ran) {
      const overridden = routed[m.name]?.terminal === true // a hold a person ran past
      const last = kind === 'backed' && i === modules.length - 1 && facts?.candidateCount != null
      const note = overridden ? 'Held, then overridden'
        : last ? `${facts!.candidateCount} ${facts!.candidateCount === 1 ? 'company' : 'companies'} picked`
        : i === scoreAt ? `Passed, ${outOf100(facts!.edgeScore!)}`
        : 'Passed'
      return { ...base, state: 'passed' as const, note }
    }
    // Not finished. A step the run went past is stated as exactly what the saved run shows: nothing of it
    // saved at all (an older run, from before the step existed) was not run in this check; some of it saved
    // but no report is that. Neither is called passed. Anything else is still to do.
    if (stopIndex >= 0 || ranAfter(i)) return { ...base, state: 'unreached' as const, note: m.started ? 'No report saved' : 'Not run in this check' }
    return { ...base, state: 'todo' as const, note: m.started ? 'Stopped partway' : 'Not run yet' }
  })

  const stop = stopIndex >= 0 ? steps[stopIndex] : null
  const inReview = stopCode === BROKE || stopCode === DID_NOT_HOLD
  const chip = kind === 'rejected' ? (inReview ? 'Rejected in the stress test' : `Rejected at “${cap(stop!.label)}”`)
    : kind === 'held' ? cap(plainRoute(stopRoute))
    : kind === 'backed' ? cap(plainRoute(facts?.thesisStatus))
    : 'Stopped partway'

  let why: RunPath['why'] = null
  if (stop && stopRoute) {
    const review = facts?.review
    if (kind === 'held') {
      // The header and the step already say it was set aside. The one thing they do not say is the score
      // the first gate gave the news — stated as the score, not as the cause (a hold can have other reasons).
      if (facts?.materiality != null) why = { title: 'How it scored', text: `${outOf100(facts.materiality)} for how much this news matters.`, fromReview: false }
    } else {
      const title = stopCode === BROKE ? 'Why it broke' : stopCode === DID_NOT_HOLD ? 'Why it did not hold up' : 'Why it stopped here'
      const reason = reasonOf(stopRoute)
      if (review?.note && code(review.routing) === stopCode) why = { title, text: review.note, fromReview: true }
      else if (reason) why = { title, text: reason, fromReview: false }
    }
  }

  // The saved status says "early idea" or "strong idea" for an idea a later step rejected. Light the exit
  // the run actually took. Any other run keeps the saved status as its light.
  const exitRoute = kind === 'rejected' && facts?.thesisStatus && stopRoute ? stopRoute : null
  return { kind, steps, stop, chip, why, exitRoute }
}
