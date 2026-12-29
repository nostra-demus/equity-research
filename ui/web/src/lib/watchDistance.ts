// How close a watched name is to the price it is waiting for, in one line a person can read down a list.
// Pure, so the rules are tested without a DOM (watchDistance.test.ts).
import { priceText } from './answer'
import { shortDay } from './format'
import { triggerTarget } from './watchlistView'
import { NEEDS_YOU, rowStatus, statusRank } from './watchStatus'
import type { WatchRow } from './types'

/** Whose price it is. A review price and a fair value are places to look again, not prices to buy at. */
type LevelKind = 'yours' | 'buy' | 'look_again' | 'fair'
const NAMED: Record<LevelKind, string> = { yours: 'your price', buy: 'the buy price', look_again: 'the review price', fair: 'the fair value' }
const WAITS: Record<LevelKind, string> = { yours: 'Buy at or below', buy: 'Buy at or below', look_again: 'Look again at', fair: 'Fair value' }

export interface Closeness {
  level: number
  /** how far the price is above the level, in percent; negative is below it. Null when there is no price to compare */
  gap: number | null
  words: string
  /** good: at or under a price to buy at. near: within 10%, or under a price to look again at */
  tone: 'good' | 'near' | 'far'
}

function levelOf(row: WatchRow): { kind: LevelKind; value: number; currency: string } | null {
  const own = (row.triggers ?? [])
    .filter((t) => t.kind === 'pct_drop' || (t.kind === 'price_level' && t.direction === 'at_or_below'))
    .flatMap((t) => triggerTarget(t) ?? [])
    .sort((a, b) => b.value - a.value)[0] // the one the price reaches first on its way down
  if (own) return { kind: 'yours', value: own.value, currency: own.currency }
  const prices = (row.watch?.plan?.items ?? []).flatMap((i) => (i.kind === 'price' ? [i] : []))
  for (const kind of ['buy', 'look_again', 'fair'] as const) {
    const tops = prices.filter((i) => i.role === kind).map((i) => ({ kind, value: i.high ?? i.low, currency: i.currency }))
    if (tops.length) return tops.sort((a, b) => b.value - a.value)[0]
  }
  return null
}

/** The live price, else the one the last review recorded, always saying which. */
function priceOf(row: WatchRow, currency: string): { value: number; words: string } | null {
  const q = row.quote
  if (q) return q.currency === currency ? { value: q.price, words: `${q.stale || q.as_of_is_close ? 'last' : 'now'} ${priceText(currency, q.price, true)}${q.delayed && !q.stale && !q.as_of_is_close ? ', delayed' : ''}` } : null
  const seen = row.looked?.price
  return seen && seen.currency === currency ? { value: seen.value, words: `last ${priceText(currency, seen.value, true)}, ${shortDay(seen.on)}` } : null
}

/** Null when nobody has named a price for this row. */
export function closeness(row: WatchRow): Closeness | null {
  const level = levelOf(row)
  if (!level) return null
  const at = priceText(level.currency, level.value, !Number.isInteger(level.value))
  const price = priceOf(row, level.currency)
  if (!price) return { level: level.value, gap: null, words: `${WAITS[level.kind]} ${at}. Waiting for a price`, tone: 'far' }
  const gap = (price.value / level.value - 1) * 100
  const buys = level.kind === 'yours' || level.kind === 'buy'
  const shown = Math.abs(gap) < 1 ? 'Less than 1%' : `${Math.round(Math.abs(gap))}%`
  return {
    level: level.value, gap,
    words: `${gap > 0 ? `${shown} above` : gap < 0 ? 'Below' : 'At'} ${NAMED[level.kind]} of ${at} (${price.words})`,
    // A broken bad case or deal-breaker outranks a good price: it is a warning, never a buy signal.
    tone: gap <= 0 ? (buys && rowStatus(row) !== 'warning' ? 'good' : 'near') : gap <= 10 ? 'near' : 'far',
  }
}

/** Where the bar sits on its track, in percent of the track. The level is a fixed mark at 30%, so a list of rows
 *  lines up on it; the price runs left of it when below and right when above, on one scale for every row. */
export const LEVEL_AT = 30
export function barSpan(gap: number): { left: number; width: number } {
  const end = Math.max(0, Math.min(100, LEVEL_AT + gap * 1.7))
  return { left: Math.min(end, LEVEL_AT), width: Math.max(1.5, Math.abs(end - LEVEL_AT)) }
}

/** When it was last looked at, and what comes next. `late` marks a date that passed and waits for a person. */
export function lookWords(row: WatchRow, today: string): { on: string; then: string; late: boolean; what?: string } {
  const looked = row.looked ?? null
  const on = looked ? shortDay(looked.on) : 'Not yet'
  const own = row.origin !== 'engine' && row.review_date !== row.engine?.next_review ? row.review_date : null
  if (own && own < today) return { on, then: `your ${shortDay(own)} date passed`, late: true }
  const next = looked?.next
  if (next && next.on < today) {
    const days = Math.round((Date.parse(today) - Date.parse(next.on)) / 86_400_000)
    return { on, then: days === 1 ? 'due yesterday' : `was due ${shortDay(next.on)}`, late: true }
  }
  if ((closeness(row)?.gap ?? 1) <= 0 && looked?.said) return { on, then: `said ${looked.said.toLowerCase()}`, late: false }
  const event = row.watch?.next_date
  const then = [
    { on: own, what: 'Your own date', about: '' },
    { on: next?.on, what: 'The next review', about: '' },
    { on: event?.date, what: event?.label, about: event?.estimated ? '~' : '' }, // a day the research only estimates
  ].filter((d) => d.on && d.on >= today).sort((a, b) => a.on!.localeCompare(b.on!))[0]
  return { on, then: then ? (then.on === today ? 'due today' : `next ${then.about}${shortDay(then.on)}`) : 'no date set', late: false, what: then?.what }
}

/** Closest to its price first, the ones already under it on top; then the ones with a price but nothing to
 *  compare it with; then the ones with no price. A name that needs you keeps the order of how much. */
export function byCloseness(rows: WatchRow[]): WatchRow[] {
  const rank = (r: WatchRow) => (NEEDS_YOU.has(rowStatus(r)) ? statusRank(rowStatus(r)) : NEEDS_YOU.size)
  const near = new Map(rows.map((r) => { const c = closeness(r); return [r, c ? c.gap ?? 1e6 : 1e7] as const }))
  return [...rows].sort((a, b) => rank(a) - rank(b) || near.get(a)! - near.get(b)! || a.ticker.localeCompare(b.ticker))
}
