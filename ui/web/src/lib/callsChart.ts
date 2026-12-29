// The calls chart: one row per company, how far the price has moved since the call, and whether that is the
// way the call pointed. Pure, so the arithmetic can be tested without a DOM.
//
// It answers one question and claims no more than it can show. The move is price alone, read at the call's
// last review that recorded one, not today and not against the market. A call that took no side has nothing
// to be right about, so it is drawn grey and never scored.
import { completedReviews } from './callsTracking'
import type { CallSummary } from './types'

/** Moves this small, either way, say nothing about the call. */
export const FLAT_PCT = 2

export type CallOutcome = 'ours' | 'against' | 'flat'
export interface CallRow {
  call: CallSummary
  /** the decision in one word or two */
  label: string
  /** which way the call expected the price to go; null when it took no side */
  side: 'up' | 'down' | null
  /** price move since the call, in percent; null when no review has recorded a price */
  move: number | null
  /** the review the move was read at */
  asOf: string | null
  price: number | null
  outcome: CallOutcome | null
  /** some figures in that report have not passed the engine's own checks */
  unchecked: boolean
}
export interface CallChart {
  sided: CallRow[]
  watching: CallRow[]
  tally: Record<CallOutcome, number>
  /** the move that fills half the chart, the same for every row so the bars compare */
  scale: number
}

/** Read off the decision on screen, so the colour can never disagree with the word beside it. */
export function callSide(decision: string | null | undefined): CallRow['side'] {
  const d = (decision || '').trim().toLowerCase()
  if (d === 'avoid' || d.startsWith('short')) return 'down'
  return ['strong buy', 'buy', 'starter position only'].includes(d) ? 'up' : null
}

function row(call: CallSummary): CallRow {
  const read = completedReviews(call.timeline).find((r) => Number.isFinite(r.absolute_return_pct as number))
  const move = read ? (read.absolute_return_pct as number) : null
  const side = callSide(call.decision)
  const outcome = move === null || !side ? null
    : Math.abs(move) < FLAT_PCT ? 'flat'
      : (move > 0) === (side === 'up') ? 'ours' : 'against'
  return {
    call, side, move, outcome,
    label: (call.decision || 'No decision').replace(/^Short Candidate$/i, 'Short').replace(/^Starter Position Only$/i, 'Small buy').replace(/^Insufficient Data.*$/i, 'Not rated'),
    asOf: read?.review_date ?? null,
    price: read?.review_price ?? null,
    unchecked: call.integrity_status !== 'verified',
  }
}

const toOurs = (r: CallRow) => (r.move === null ? -Infinity : r.side === 'down' ? -r.move : r.move)
const byMove = (a: CallRow, b: CallRow) => (toOurs(b) === toOurs(a) ? a.call.ticker.localeCompare(b.call.ticker) : toOurs(b) > toOurs(a) ? 1 : -1)

/** `calls` is one call per company (`currentCalls`). Sided calls run from most our way to most against us. */
export function callChart(calls: CallSummary[]): CallChart {
  const rows = calls.map(row)
  const tally = { ours: 0, against: 0, flat: 0 }
  for (const r of rows) if (r.outcome) tally[r.outcome] += 1
  return {
    sided: rows.filter((r) => r.side).sort(byMove),
    watching: rows.filter((r) => !r.side).sort(byMove),
    tally,
    scale: Math.max(10, ...rows.map((r) => Math.abs(r.move ?? 0))),
  }
}

/** An overdue check in the words a person can act on: the ledger's own index and status are not part of it.
 *  The engine sends the first 110 characters of what was predicted, so a text that long was cut. */
export function overdueText(description: string): string {
  const said = description
    .replace(/^(forecast_ledger|kill_criteria)\[\d+\](?:[^:[]|\[[^\]]*\])*:\s*/, '')
    .replace(/\s*\[last reviewed [^\]]*\]\s*$/, '')
  return (said.length >= 110 ? `${said.trimEnd()}…` : said.trim()) || description
}
