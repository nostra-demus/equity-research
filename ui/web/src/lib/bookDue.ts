// Where each tracked idea stands against its next check, for the tracked-ideas list (the Activity drawer of
// a flow swarm). Pure: the list draws it, tests pin it.
//
// Why this exists: every idea whose check date had passed said "overdue — action required" in red, whether
// it was a month late or half a year late, so the one idea worth a look was lost among seven that had long
// gone stale. Red is now kept for a check missed in the last 30 days; anything older is "gone stale", a
// group of its own that can be cleared in one go (hidden, never deleted).
import type { BoardSignal, BoardThesis, BookFilterState, ScreenerBoard } from './types'
import { plainTheme } from './plain'

/** One row of the list: a checked event joined to the idea it produced, if it produced one. */
export interface DueRow { s: BoardSignal; t?: BoardThesis }

/** Every checked event joined to the idea it produced, split by where it sits in the drawer: on the list,
 *  closed by the engine's own rules, or hidden by the person. An event still being checked is left out. */
export function bookRows(board: { signals?: BoardSignal[]; theses?: BoardThesis[] } | null | undefined): { live: DueRow[]; archived: DueRow[]; hidden: DueRow[] } {
  const ideaOf = new Map((board?.theses || []).map((t) => [t.signal_id, t]))
  const all: DueRow[] = (board?.signals || []).filter((s) => s.processed_at).map((s) => ({ s, t: ideaOf.get(s.signal_id) }))
  const shown = all.filter((r) => !r.s.hidden)
  return {
    live: shown.filter((r) => !r.t?.conviction?.archived),
    archived: shown.filter((r) => r.t?.conviction?.archived),
    hidden: all.filter((r) => r.s.hidden),
  }
}

const DAY = 86_400_000
/** A check missed within this many days is "late"; missed longer ago than this it has "gone stale". */
export const LATE_WINDOW_DAYS = 30

/** A calendar day as a count of days, so two days subtract cleanly. */
const dayNumber = (year: number, month: number, day: number) => Math.round(Date.UTC(year, month, day) / DAY)
/** The calendar day a check falls on. A date written without a time ("2026-11-30") is that day, wherever
 *  the reader is; a full timestamp is the day it falls on in the reader's own calendar. */
function dueDay(iso: string | null | undefined): number | null {
  if (!iso) return null
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (plain) return dayNumber(+plain[1], +plain[2] - 1, +plain[3])
  const d = new Date(iso)
  return isNaN(d.getTime()) ? null : dayNumber(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Calendar days from today to a check date: 0 on the day itself, negative from the day after, null when
 *  there is no readable date. Counted in whole calendar days, never rounded hours: the engine calls a check
 *  due ON its date, so it is "due today" all that day and "1 day late" only from the next. The one rule for
 *  the list, its filters and its labels (ConvictionCard.daysUntil calls this). */
export function daysFromNow(iso: string | null | undefined, now: number = Date.now()): number | null {
  const due = dueDay(iso)
  if (due == null) return null
  const today = new Date(now)
  return due - dayNumber(today.getFullYear(), today.getMonth(), today.getDate())
}

/** late = missed in the last 30 days; stale = missed longer ago; ahead = the check is today or still to
 *  come; unset = a tracked idea with no dated check; untracked = a checked event that is not being tracked. */
export type DueState = 'late' | 'stale' | 'ahead' | 'unset' | 'untracked'
export interface DueRead {
  state: DueState
  /** Whole days past the check date. 0 unless late or stale. */
  daysLate: number
  /** Whole days until the check date. 0 unless ahead. */
  daysAhead: number
  dueAt: string | null
  /** What is to be checked, in the idea's own words. */
  metric: string | null
}

/** Where one check date stands: the 30-day rule, for a row of the list and for a point on an idea's own
 *  timeline alike. */
export function checkDue(dueAt: string | null | undefined, now: number = Date.now()): Pick<DueRead, 'daysLate' | 'daysAhead'> & { state: 'late' | 'stale' | 'ahead' | 'unset' } {
  const d = daysFromNow(dueAt, now)
  if (d == null) return { state: 'unset', daysLate: 0, daysAhead: 0 }
  if (d >= 0) return { state: 'ahead', daysLate: 0, daysAhead: d }
  return { state: -d <= LATE_WINDOW_DAYS ? 'late' : 'stale', daysLate: -d, daysAhead: 0 }
}

export function dueRead(row: DueRow, now: number = Date.now()): DueRead {
  const c = row.t?.conviction
  if (!c) return { state: 'untracked', daysLate: 0, daysAhead: 0, dueAt: null, metric: null }
  const nc = c.next_checkpoint
  const due = checkDue(nc?.due_at, now)
  return { ...due, dueAt: due.state === 'unset' ? null : nc!.due_at, metric: nc?.metric_name?.trim() || null }
}

export interface BookGroups<R extends DueRow = DueRow> {
  /** Missed its check in the last 30 days: the only rows in red. */
  late: R[]
  /** The next check is today, still to come, or not dated. */
  onTime: R[]
  /** Missed its check more than 30 days ago. */
  stale: R[]
  /** Checked events that are not tracked as an idea (set aside, turned down, or never locked). */
  other: R[]
  /** The longest lateness among the late and stale rows, for one common bar scale. */
  maxDaysLate: number
  /** The range of lateness in the stale group. */
  staleRange: { min: number; max: number } | null
}

/** Split rows into the list's groups, keeping the order they came in (the list's own sort). */
export function groupByDue<R extends DueRow>(rows: R[], now: number = Date.now()): BookGroups<R> {
  const g: BookGroups<R> = { late: [], onTime: [], stale: [], other: [], maxDaysLate: 0, staleRange: null }
  for (const row of rows) {
    const d = dueRead(row, now)
    if (d.state === 'untracked') g.other.push(row)
    else if (d.state === 'late') g.late.push(row)
    else if (d.state === 'stale') {
      g.stale.push(row)
      g.staleRange = g.staleRange ? { min: Math.min(g.staleRange.min, d.daysLate), max: Math.max(g.staleRange.max, d.daysLate) } : { min: d.daysLate, max: d.daysLate }
    } else g.onTime.push(row)
    if (d.daysLate > g.maxDaysLate) g.maxDaysLate = d.daysLate
  }
  return g
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

/** How long ago the stale group missed its checks: "4 to 7 months". Months of 30 days, the range rounded
 *  outward, so the words never claim more precision than "N days late" on each row gives. */
export function staleSpan(range: { min: number; max: number }): string {
  const lo = Math.floor(range.min / 30)
  const hi = Math.ceil(range.max / 30)
  if (hi <= 2) return 'more than 30 days'
  if (lo < 2) return `up to ${hi} months`
  return lo === hi ? `${lo} months` : `${lo} to ${hi} months`
}

/** The line under the title: how many ideas are tracked and how many have missed their next check. Counts
 *  the whole book, never a filtered view of it. */
export function bookSummary(g: Pick<BookGroups, 'late' | 'onTime' | 'stale' | 'other'>): string {
  const tracked = g.late.length + g.onTime.length + g.stale.length
  const missed = g.late.length + g.stale.length
  if (!tracked) return g.other.length ? `No tracked ideas. ${g.other.length} checked ${plural(g.other.length, 'event', 'events')} below.` : 'No tracked ideas.'
  const head = `${tracked} ${plural(tracked, 'idea', 'ideas')}.`
  if (!missed) return `${head} ${tracked === 1 ? 'It has not missed a check.' : 'None has missed a check.'}`
  if (missed === tracked) return `${head} ${tracked === 1 ? 'It has missed its next check.' : 'Every one has missed its next check.'}`
  return `${head} ${missed} ${plural(missed, 'has missed its', 'have missed their')} next check.`
}

/** How full a row's days-late bar is, on one scale for the whole list. The scale never drops below 90 days,
 *  so a list with one idea a week late does not draw it as a full bar. */
export function lateFraction(daysLate: number, maxDaysLate: number): number {
  if (daysLate <= 0) return 0
  return Math.min(1, daysLate / Math.max(90, maxDaysLate))
}

/** "Due 30 Nov": the same calendar day the count above uses, so the date and "N days late" always agree. */
export function dueLabel(iso: string | null): string {
  const day = dueDay(iso)
  return day == null ? '' : `Due ${new Date(day * DAY).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
}
/** "29 days late", "due today", "in 12 days". */
export function dueWords(d: Pick<DueRead, 'state' | 'daysLate' | 'daysAhead'>): string {
  if (d.state === 'late' || d.state === 'stale') return `${d.daysLate} ${plural(d.daysLate, 'day', 'days')} late`
  if (d.state === 'ahead') return d.daysAhead === 0 ? 'due today' : `in ${d.daysAhead} ${plural(d.daysAhead, 'day', 'days')}`
  return ''
}

// ---- what the Filter panel is doing to the list, in words ----
const STAGE_WORDS: Record<string, string> = { provisional: 'early ideas', full_machine: 'strong ideas', handed_off: 'sent to research', watching: 'watching' }
const HORIZON_WORDS: Record<string, string> = { short: 'days to weeks', medium: 'weeks to 3 months', long: '3 months or more' }
const CHECK_WORDS: Record<string, string> = { overdue: 'check overdue', soon: 'check due within 7 days', month: 'check due within 30 days' }

/** Every filter in force, as the words shown beside "Only" while the panel is closed. The search box shows
 *  its own text, so it is not repeated here. The count on the Filter button is this list's length. */
export function narrowingWords(f: BookFilterState): string[] {
  return [
    f.stage ? STAGE_WORDS[f.stage] || f.stage : '',
    ...[...f.themes].map((t) => plainTheme(t)),
    f.climbing ? 'climbing' : '',
    f.cooling ? 'cooling' : '',
    f.proven ? 'has proof' : '',
    f.strong ? 'strength 80 or more' : '',
    f.needsAttention ? 'needs attention' : '',
    f.hasCompanies ? 'has companies' : '',
    f.horizon ? HORIZON_WORDS[f.horizon] || f.horizon : '',
    f.checkpoint ? CHECK_WORDS[f.checkpoint] || f.checkpoint : '',
    f.source ? f.source : '',
  ].filter(Boolean)
}

/** Can this idea's due check be started by hand, or is one running for it? The engine says both
 *  (`dueChecks`), by the rule its own route enforces. Each answer is matched exactly: a board without the
 *  list, from an engine that has no such route, or an entry that says neither, offers nothing. */
export function manualCheck(board: ScreenerBoard | null | undefined, thesisId: string | undefined):
  { state: 'none' | 'running' } | { state: 'offered'; checkpointId: string } {
  const due = thesisId && Array.isArray(board?.dueChecks) ? board.dueChecks.find((d) => d?.thesisId === thesisId) : undefined
  if (due?.running === true) return { state: 'running' }
  return due?.running === false && typeof due.checkpointId === 'string' && due.checkpointId
    ? { state: 'offered', checkpointId: due.checkpointId }
    : { state: 'none' }
}
