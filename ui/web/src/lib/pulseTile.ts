// What a pulse tile SAYS (components/wire/SubjectPulse.tsx). Every line answers one of the questions a
// commodity desk asks first, in plain words: what does it cost and is it moving, is supply tight, and which
// way are the big funds betting. A line whose data is missing is not said at all — never guessed, never
// shown as zero. The numbers behind each line are in its `why`, which the tile shows on hover.

import type { WirePulseCot, WirePulseCurve, WirePulsePrice, WirePulseSubject } from './wire'

/** A line of the tile: the short answer, and the numbers and source behind it. */
export interface TileLine { text: string; why: string }

/** 'CRUDE-OIL' → 'Crude oil' */
export function subjectName(subject: string): string {
  const words = subject.replace(/[-_]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const UNIT_WORDS: Record<string, string> = { bbl: 'barrel', 'troy oz': 'ounce', lb: 'pound', bu: 'bushel', t: 'tonne', MMBtu: 'million Btu' }

/** 5637 + 'USD/t' → '$5,637' 'a tonne'. A unit it does not know is shown exactly as it came. */
export function priceText(last: number, unit: string): { amount: string; per: string } {
  const n = new Intl.NumberFormat('en', { minimumFractionDigits: last < 100 ? 2 : 0, maximumFractionDigits: last >= 1000 ? 0 : last >= 100 ? 1 : 2 }).format(last)
  const m = /^(USD|US¢)\/([^(]+)/.exec(unit)
  if (!m) return { amount: n, per: unit }
  const per = m[2].trim()
  const word = UNIT_WORDS[per] ?? per
  return { amount: m[1] === 'USD' ? `$${n}` : `${n}¢`, per: `${/^[aeio]/i.test(word) ? 'an' : 'a'} ${word}` }
}

export interface Move { dir: 'up' | 'down' | 'flat'; text: string }

/** `digits`: one decimal for a day, none for a year. A move that rounds to nothing is "no change", with no arrow. */
export function moveText(pct: number, digits: 0 | 1): Move {
  const size = Math.abs(pct).toFixed(digits)
  if (Number(size) === 0) return { dir: 'flat', text: 'No change' }
  return { dir: pct > 0 ? 'up' : 'down', text: `${size}%` }
}

const DAY = 86_400_000
const shortDate = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/**
 * The latest move and which day it is about. An engine that does not say whether the session has ended
 * cannot be trusted with a 0% (it compared a close with itself), so its move is left out.
 */
export function dayMove(price: WirePulsePrice, now: number): (Move & { when: string }) | null {
  if (typeof price.settled !== 'boolean' || price.change_pct == null) return null
  const age = now - Date.parse(price.as_of)
  const when = age > 5 * DAY ? shortDate(price.as_of) : price.settled || age > DAY ? 'Last close' : 'Today'
  return { ...moveText(price.change_pct, 1), when }
}

const SUPPLY: Record<WirePulseCurve['state'], string> = { tight: 'Tight', balanced: 'Balanced', plentiful: 'Plentiful' }

export function supplyLine(curve: WirePulseCurve | undefined): TileLine | null {
  if (!curve || !SUPPLY[curve.state]) return null
  const gap = `${Math.abs(curve.spread_pct).toFixed(1)}%`
  const paid = curve.spread_pct >= 0 ? `${gap} more for delivery now than a year later` : `${gap} less for delivery now than a year later`
  return {
    text: SUPPLY[curve.state],
    why: `Buyers pay ${paid} (${curve.near} against ${curve.far}, close of ${shortDate(curve.settle_date)}). `
      + 'Paying more for now is what happens when supply is short. This is read from prices, not from a stock count.',
  }
}

const HEAVY = 90 // the top tenth of its own three years
const NO_BET_PCT = 2 // net position under 2% of all open contracts: no real lean

export function fundsLine(cot: WirePulseCot | undefined): TileLine | null {
  if (!cot) return null
  const share = cot.net_share_pct
  const rise = cot.managed_money_net > 0
  const way = rise ? 'a rise' : 'a fall'
  // how strong THIS bet is against its own three years: a rise ranks from the bottom, a fall from the top
  const strength = cot.percentile == null ? null : rise ? cot.percentile : 100 - cot.percentile
  const text = share != null && Math.abs(share) < NO_BET_PCT ? 'No clear bet'
    : strength != null && strength >= HEAVY ? `Heavy bets on ${way}`
    : strength != null && strength <= 100 - HEAVY ? `Few bets on ${way}`
    : `Betting on ${way}`
  const size = new Intl.NumberFormat('en').format(Math.abs(cot.managed_money_net))
  return {
    text,
    why: `Big funds hold ${size} more contracts that gain if the price ${rise ? 'rises than ones that gain if it falls' : 'falls than ones that gain if it rises'}`
      + `${share == null ? '' : `, ${Math.abs(share).toFixed(1)}% of the market`}.`
      + `${strength == null ? '' : ` That is a stronger bet that way than in ${Math.min(99, strength)}% of the last ${cot.weeks} weeks.`}`
      + ` US regulator (CFTC) count of ${shortDate(cot.report_date)}, published weekly.`,
  }
}

/** The engine's own last call. A run that could not reach one says so instead of naming an internal verdict. */
export function callLine(verdict: WirePulseSubject['verdict']): TileLine | null {
  if (!verdict) return null
  const undecided = /^research more$/i.test(verdict.action)
  return {
    text: undecided ? 'No call yet' : `Our call: ${verdict.action}`,
    why: `Last full run${verdict.at ? `, ${shortDate(verdict.at)} ${verdict.at.slice(0, 4)}` : ''}: ${verdict.action}${undecided ? ' (not enough evidence for a call)' : ''}`,
  }
}

/** The tiles in the order the engine lists them, under its headings; a subject it has no data for goes last. */
export function tileGroups(subjects: string[], pulse: Record<string, WirePulseSubject>): { group: string; subjects: string[] }[] {
  const known = new Set(subjects)
  const order = [...Object.keys(pulse).filter((s) => known.has(s)), ...subjects.filter((s) => !pulse[s])]
  const groups = new Map<string, string[]>()
  for (const s of order) {
    const g = pulse[s]?.group ?? ''
    groups.set(g, [...(groups.get(g) ?? []), s])
  }
  return [...groups].map(([group, list]) => ({ group, subjects: list }))
}

export const LINE_BOX = { w: 72, h: 26 }

/** The year's line as an SVG path inside LINE_BOX, with room for the 2px stroke and the end dot. */
export function linePath(points: number[]): { d: string; end: { x: number; y: number } } | null {
  if (points.length < 2) return null
  const lo = Math.min(...points)
  const span = Math.max(...points) - lo || 1
  const pad = 3
  const at = points.map((v, i) => ({
    x: +(pad + (i * (LINE_BOX.w - pad * 2)) / (points.length - 1)).toFixed(1),
    y: +(LINE_BOX.h - pad - ((v - lo) / span) * (LINE_BOX.h - pad * 2)).toFixed(1),
  }))
  return { d: at.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(''), end: at.at(-1)! }
}
