// What a finished call says, in the order a person asks: what is the call, what is it worth, what did the
// checks find, what could break it, what to look at next. Everything here is read off the decision record.
// Nothing is scored, weighed or worked out again: where the record is silent, this returns nothing.
import { resolveVerdict, resolveVerdictOriginal, verdictIsCapped } from './format'

type Loose = Record<string, any>
const num = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null
const str = (value: unknown): string => typeof value === 'string' ? value.trim() : ''
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

// ---------------------------------------------------------------- words

const SHORT_FORMS = /(?:\b(?:vs|approx|est|incl|excl|no|co|inc|ltd|corp|e\.g|i\.e|u\.s|u\.k|fig|sec|dr|mr|ms)|\b[A-Z])\.$/i

/** The first sentence. A dot inside a number, a name or a short form does not end one. */
export function firstSentence(value: unknown): string {
  const text = str(value)
  for (const match of text.matchAll(/[.!?](?=\s+["“(]?[A-Z0-9$€£₹])/g)) {
    const upTo = text.slice(0, match.index! + 1)
    if (upTo.length >= 24 && !SHORT_FORMS.test(upTo)) return upTo
  }
  return text
}

const SIGNS: Record<string, string> = { USc: '¢', USX: '¢', GBp: 'p', GBX: 'p' }

/** "$364", "₹1,785", "AED 12.20", "632¢". Rounded for reading: the exact figure belongs in a tooltip. */
export function priceText(currency: unknown, value: number, exact = false): string {
  const code = str(currency)
  const digits = exact ? 2 : Math.abs(value) >= 100 ? 0 : 2
  const plain = value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  if (SIGNS[code]) return `${plain}${SIGNS[code]}`
  if (!/^[A-Z]{3}$/.test(code)) return code ? `${plain} ${code}` : plain
  return value.toLocaleString('en-US', { style: 'currency', currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** A signed percent, one decimal, with a real minus sign. The record can hold fourteen decimals. */
export function percentText(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded)}%`
}

/** How old a call is, once it is old enough to matter (four months). */
export function callAge(date: unknown, now: number): string | null {
  const made = Date.parse(str(date))
  if (!Number.isFinite(made)) return null
  const days = Math.floor((now - made) / 86_400_000)
  if (days < 120) return null
  const months = Math.round(days / 30.44)
  return months < 18 ? `${months} months old` : `${(days / 365.25).toFixed(1).replace(/\.0$/, '')} years old`
}

// ---------------------------------------------------------------- the call

/** What is said under the call: what to do about it, or how it came to be what it is. */
export function callLine(decision: Loose, verdictField?: string | null): string {
  if (verdictIsCapped(decision, verdictField)) {
    return `Started as ${resolveVerdictOriginal(decision, verdictField)}. A second look cut it to ${resolveVerdict(decision, verdictField)}.`
  }
  return str(decision.suggested_action) || str(decision.thesis_summary)
}

/** "12 months" out of "12 months (primary scenarios); structural-erosion tail plays out over 24-36 months". */
export function horizonText(value: unknown): string | null {
  return str(value).match(/^\d+(?:\s*[-–]\s*\d+)?\s*(?:months?|years?|weeks?|days?)\b/i)?.[0].replace(/\s*[-–]\s*/, ' to ') ?? null
}

// ---------------------------------------------------------------- the price picture

export interface PricePoint {
  key: string
  price: number
  name: string
  /** what is said beside the name, e.g. "30% chance" */
  note: string | null
  tone: 'good' | 'mid' | 'bad' | 'none'
}
export interface PricePicture {
  /** marks under the line: the cases the call modelled, or the levels it named */
  marks: PricePoint[]
  /** pointers above the line: the price at the call, and the newest price there is */
  prices: PricePoint[]
  /** does moving right mean the call's own good outcome? Only then may the line carry a colour ramp */
  ramp: boolean
}

const FAMILY: [RegExp, PricePoint['tone']][] = [[/^bull|^upside/i, 'good'], [/^base|^central|^middle/i, 'mid'], [/^bear|^downside/i, 'bad']]

function casePoints(decision: Loose, short: boolean): PricePoint[] {
  const cases = (Array.isArray(decision.scenarios) ? decision.scenarios as Loose[] : [])
    .map((scenario) => ({ label: str(scenario?.label) || str(scenario?.scenario_id), price: num(scenario?.price_target), probability: num(scenario?.probability) }))
    .filter((entry): entry is { label: string; price: number; probability: number | null } => !!entry.label && entry.price !== null && entry.price >= 0)
  const toneOf = (label: string) => FAMILY.find(([pattern]) => pattern.test(label))?.[1] ?? 'none'
  const top = Math.max(...cases.map((entry) => entry.probability ?? -1))
  const alone = cases.filter((entry) => entry.probability === top).length === 1
  return cases.map((entry, index) => {
    const tone = toneOf(entry.label)
    const siblings = cases.filter((other) => toneOf(other.label) === tone).length
    const rest = entry.label.replace(/[_-]+/g, ' ').replace(/[()]/g, '').trim()
    const detail = rest.replace(/^\S+\s*/, '')
    const name = tone === 'good' ? (short ? 'If the company does well' : 'If it goes well')
      : tone === 'bad' ? (short ? 'If the company does badly' : 'If it goes badly')
        : tone === 'mid' ? (alone && entry.probability === top ? 'Most likely' : 'Middle case')
          : capital(rest)
    return {
      key: `${index}:${entry.label}`, price: entry.price, tone,
      name: tone !== 'none' && siblings > 1 && detail ? `${name}: ${detail}` : name,
      note: entry.probability === null ? null : `${Math.round(entry.probability)}% chance`,
    }
  })
}

/** The levels a commodity call names, against the price it was made at. */
function levelPoints(decision: Loose): PricePoint[] {
  const floor = num(decision.key_levels?.support), ceiling = num(decision.key_levels?.resistance)
  if (floor !== null && ceiling !== null && floor >= ceiling) return []
  return [
    ...(floor === null ? [] : [{ key: 'floor', price: floor, name: 'Likely floor', note: null, tone: 'none' as const }]),
    ...(ceiling === null ? [] : [{ key: 'ceiling', price: ceiling, name: 'Likely ceiling', note: null, tone: 'none' as const }]),
  ]
}

/** Where the call says the price is worth going: its cases weighted by their chances. The engine's own
 *  figure first, else the same sum over the same frozen cases. Null when the chances do not add up. */
export function weightedTarget(decision: Loose, implied?: unknown): number | null {
  if (num(implied) !== null) return num(implied)
  let sum = 0, chances = 0
  for (const scenario of Array.isArray(decision.scenarios) ? decision.scenarios : []) {
    const chance = num(scenario?.probability), price = num(scenario?.price_target)
    if (chance === null || price === null) return null
    sum += chance / 100 * price
    chances += chance
  }
  return chances > 99 && chances < 101 ? sum : null
}

export const isShortCall = (verdict: string | null): boolean => /\bshort\b/i.test(verdict ?? '')

export function pricePicture(decision: Loose, verdict: string | null, latest: { price: number; name: string } | null): PricePicture | null {
  const short = isShortCall(verdict)
  const cases = casePoints(decision, short)
  const marks = cases.length ? cases : levelPoints(decision)
  const entry = num(decision.entry_price) ?? num(decision.current_price?.value)
  if (entry === null || entry <= 0 || !marks.length) return null
  const prices: PricePoint[] = [{ key: 'entry', price: entry, name: 'Price at the call', note: null, tone: 'none' }]
  if (latest && latest.price > 0) prices.push({ key: 'latest', price: latest.price, name: latest.name, note: null, tone: 'none' })
  return { marks: marks.sort((a, b) => a.price - b.price), prices, ramp: !short && cases.some((c) => c.tone === 'good') && cases.some((c) => c.tone === 'bad') }
}

/** Where each price sits on the line, 0 to 100, with room at both ends for a label. */
export function pricePositions(picture: PricePicture, edge = 8): Map<string, number> {
  const all = [...picture.marks, ...picture.prices]
  const low = Math.min(...all.map((point) => point.price)), high = Math.max(...all.map((point) => point.price))
  const span = high - low || 1
  return new Map(all.map((point) => [point.key, edge + (100 - 2 * edge) * (point.price - low) / span]))
}

export interface LabelPlace { left: number; row: number }

/** Labels centred on their mark, kept inside the line, and moved a row on when they would touch the one
 *  before. All in pixels; `at` runs left to right. */
export function placeLabels(at: number[], widths: number[], room: number, gap = 18): LabelPlace[] {
  const ends: number[] = []
  return at.map((x, index) => {
    const left = Math.max(0, Math.min(x - widths[index] / 2, room - widths[index]))
    let row = ends.findIndex((end) => left - end >= gap)
    if (row < 0) row = ends.length
    ends[row] = left + widths[index]
    return { left, row }
  })
}

// ---------------------------------------------------------------- what the checks found

export type Stance = 'for' | 'mixed' | 'against' | 'unsorted' | 'unchecked'
export interface CheckRow { key: string; name: string; stance: Stance; words: string; full: string }

// Each check ends in one of a few set phrases, always at the start of its verdict. The phrase decides the
// side and nothing else does: not the score, which measures a different thing in each check, and not the
// name of the check, so a new one sorts itself. A phrase nobody listed is shown as written, on no side.
const UNCHECKED = /^(?:not assessable|insufficient|intentional fail-fast|not checked)/i
const AGAINST = /\b(?:low-quality|serious|misaligned|weak|distress(?:ed)?|stretched|overvalued|decelerating|negative(?:ly)?|critical|no proven)\b/i
const FOR = /\b(?:high-quality|fortress|solid|aligned|owner-operator|undervalued|accelerating|positive(?:ly)?)\b/i
const MIXED = /\b(?:average|cyclical|mixed|standard|adequate|fairly valued|vague|long-dated|dated|balanced|neutral|stable)\b/i

const CLAUSE = /\s(?:—|–|--|-)\s|;\s*/
/** Notes the checks leave for one another: which gate passed, whether the next step should run. */
const INTERNAL = /deeper work|carried from|^fresh \d|^unchanged|gate pass|directional weight|disqualifier-lock|% coverage$/i

export function checkStance(verdict: string | null): Stance {
  const text = str(verdict)
  if (!text) return 'unsorted'
  if (UNCHECKED.test(text)) return 'unchecked'
  const lead = text.split(CLAUSE)[0].split(/[(:,]/)[0]
  return AGAINST.test(lead) ? 'against' : FOR.test(lead) ? 'for' : MIXED.test(text.split(CLAUSE)[0]) ? 'mixed' : 'unsorted'
}

export function checkWords(verdict: string | null): string {
  const clauses = str(verdict).split(CLAUSE).map((clause) => clause.trim().replace(/,\s*(?:worth )?deeper work.*$/i, '').replace(/\.$/, '')).filter(Boolean)
  const kept = clauses.filter((clause) => !INTERNAL.test(clause))
  return capital((kept.length ? kept : clauses.slice(0, 1)).join('; '))
}

const STANCE_ORDER: Stance[] = ['for', 'mixed', 'against', 'unsorted', 'unchecked']

export function checkRows(decision: Loose): CheckRow[] {
  const scores = decision.module_scores
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) return []
  return Object.entries(scores as Loose).map(([key, value]) => {
    // older records hold a bare score out of 100, with no verdict to place on a side
    const verdict = str(value?.verdict), score = num(value) ?? num(value?.score)
    return {
      key, name: capital(key.replace(/-/g, ' ')), stance: checkStance(verdict),
      words: checkWords(verdict) || (score === null ? 'No verdict was recorded' : `Scored ${score} out of 100, no verdict recorded`),
      full: verdict,
    }
  }).sort((a, b) => STANCE_ORDER.indexOf(a.stance) - STANCE_ORDER.indexOf(b.stance))
}

// ---------------------------------------------------------------- what pushes a price

export interface ForceRow { key: string; name: string; push: 'up' | 'down' | 'none'; words: string }

// The record gives each force a direction, never a size, so the picture draws a direction and no size.
const FORCES: { key: string; name: string; words: [RegExp, ForceRow['push'], string][] }[] = [
  { key: 'net_macro', name: 'Economy and interest rates', words: [
    [/headwind|adverse|negative/i, 'down', 'Working against it'], [/supportive|tailwind|positive/i, 'up', 'Helping it'], [/mixed|neutral/i, 'none', 'Mixed'],
  ] },
  { key: 'positioning', name: 'Who already owns it', words: [
    [/crowded long/i, 'down', 'Crowded: many buyers are already in'], [/crowded short/i, 'up', 'Crowded: many are betting against it'],
    [/net short/i, 'none', 'More traders bet against it than on it'], [/net long/i, 'none', 'More traders own it than bet against it'], [/neutral|balanced|mixed/i, 'none', 'No clear lean'],
  ] },
  { key: 'curve', name: 'Cost of holding it', words: [
    [/contango/i, 'down', 'Holding costs money'], [/backward/i, 'up', 'Holding pays'], [/flat/i, 'none', 'Costs nothing either way'],
  ] },
  { key: 'balance', name: 'Supply and demand', words: [
    [/surplus/i, 'down', 'More is made than used'], [/deficit/i, 'up', 'More is used than made'], [/balanced/i, 'none', 'In balance'],
  ] },
]

export function forceRows(decision: Loose): ForceRow[] {
  return FORCES.flatMap(({ key, name, words }) => {
    const value = str(decision[key])
    if (!value) return []
    const known = words.find(([pattern]) => pattern.test(value))
    return [{ key, name, push: known?.[1] ?? 'none', words: known?.[2] ?? capital(value) }]
  })
}

// ---------------------------------------------------------------- what could break it, what to look at

export function biggestRisk(decision: Loose): string {
  return str(decision.killer_risk) || str(Array.isArray(decision.key_risks) ? decision.key_risks[0] : '')
}

export interface WatchPoint { what: string; note: string }

/** The tests the call set for itself. Written three ways over the years; read as one. */
export function watchPoints(decision: Loose): WatchPoint[] {
  return (Array.isArray(decision.kill_criteria) ? decision.kill_criteria : []).flatMap((entry: unknown) => {
    if (typeof entry === 'string') {
      const [what, ...rest] = entry.split(/\s(?:—|–|--|-(?=\s[a-z]))\s/)
      return what.trim() ? [{ what: what.trim(), note: capital(rest.join(' — ').trim()) }] : []
    }
    const row = (entry ?? {}) as Loose
    const what = str(row.condition) || str(row.criterion)
    return what ? [{ what, note: str(row.what_it_means) || str(row.meaning) || str(row.monitor) || str(row.monitor_via) }] : []
  })
}
