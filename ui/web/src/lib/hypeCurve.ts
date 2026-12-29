// Geometry of the hype cycle view (ui/web/DESIGN.md "Themes desk"). Pure and dependency-free so the
// placement rules are unit-tested without a browser.
//
// The curve is OUR OWN drawing of the familiar shape — a sharp early peak, a trough, then a slow climb to a
// plateau. It is not Gartner's artwork and it carries no data of its own: a marker's horizontal slot (which
// phase, and early / mid / late inside it) is the only thing the board states, so every slot is a fixed
// place on the curve and two themes in the same slot share it (they stack, they are never nudged sideways
// into a neighbouring slot, because that would say something the board did not).

import { HYPE_PHASES, HYPE_POSITIONS, type HypePhase, type HypePosition } from '../../../shared/theme-board'

/** Height of the curve at t (0 = far left, 1 = far right): a narrow bump for the peak plus a logistic
 *  rise for the recovery. Roughly 0 at the start, 1 at the peak, 0.1 in the trough, 0.55 on the plateau. */
export function hypeHeight(t: number): number {
  const bump = Math.exp(-(((t - 0.22) / 0.085) ** 2))
  const recovery = 0.55 / (1 + Math.exp(-(t - 0.52) / 0.09))
  return bump + recovery
}

/** The five phases as spans of t. They meet edge to edge and cover the whole width. */
export const PHASE_SPAN: Record<HypePhase, readonly [number, number]> = {
  innovation_trigger: [0, 0.16],
  peak_of_inflated_expectations: [0.16, 0.285],
  trough_of_disillusionment: [0.285, 0.49],
  slope_of_enlightenment: [0.49, 0.74],
  plateau_of_productivity: [0.74, 1],
}

/** Where early / mid / late sit inside each phase. Hand-placed rather than even thirds so that "mid" of
 *  the peak is the very top of the curve and "mid" of the trough is its lowest point. */
export const SLOT_T: Record<HypePhase, Record<HypePosition, number>> = {
  innovation_trigger: { early: 0.035, mid: 0.085, late: 0.135 },
  peak_of_inflated_expectations: { early: 0.18, mid: 0.22, late: 0.26 },
  trough_of_disillusionment: { early: 0.315, mid: 0.385, late: 0.455 },
  slope_of_enlightenment: { early: 0.53, mid: 0.615, late: 0.7 },
  plateau_of_productivity: { early: 0.79, mid: 0.87, late: 0.95 },
}

export const slotT = (phase: HypePhase, position: HypePosition): number => SLOT_T[phase][position]

/** The drawing box, in the SVG's own units. The plot is inset so stacked markers have room above the peak. */
export const HYPE_BOX = { width: 1000, height: 410, left: 46, right: 18, top: 86, bottom: 58 } as const
const PLOT_W = HYPE_BOX.width - HYPE_BOX.left - HYPE_BOX.right
const PLOT_H = HYPE_BOX.height - HYPE_BOX.top - HYPE_BOX.bottom
/** The curve's highest value (a little over 1, where the bump and the first of the recovery overlap). */
const PEAK_HEIGHT = Math.max(...Array.from({ length: 401 }, (_, i) => hypeHeight(i / 400)))

export const hypeX = (t: number): number => HYPE_BOX.left + t * PLOT_W
export const hypeY = (t: number): number => HYPE_BOX.top + (1 - hypeHeight(t) / PEAK_HEIGHT) * PLOT_H
export const HYPE_BASELINE_Y = HYPE_BOX.top + PLOT_H

/** The curve as an SVG path. */
export function hypeCurvePath(steps = 200): string {
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    pts.push(`${i === 0 ? 'M' : 'L'}${hypeX(t).toFixed(1)} ${hypeY(t).toFixed(1)}`)
  }
  return pts.join(' ')
}

export interface HypeSlotItem { phase: HypePhase; position: HypePosition }
export interface PlacedMarker<T> {
  item: T
  t: number
  /** Centre of the marker in SVG units. */
  x: number
  y: number
  /** 0 = sits on the curve; 1, 2, … = stacked above it, in the order the items were given. */
  stack: number
  /** The point on the curve the whole stack belongs to. */
  anchorY: number
}

/** Place every item on its slot. Items that share a slot stack straight up from the curve, `gap` units
 *  apart, in input order — the first one sits on the line. Nothing is dropped and nothing moves sideways. */
export function placeOnCurve<T extends HypeSlotItem>(items: readonly T[], gap: number): PlacedMarker<T>[] {
  const seen = new Map<string, number>()
  return items.map((item) => {
    const key = `${item.phase}/${item.position}`
    const stack = seen.get(key) ?? 0
    seen.set(key, stack + 1)
    const t = slotT(item.phase, item.position)
    const anchorY = hypeY(t)
    return { item, t, x: hypeX(t), y: anchorY - stack * gap, stack, anchorY }
  })
}

/** Move the one item that is being pointed out to the end, keeping the others in order. It then tops its
 *  stack, so a label above it has clear air and covers no other marker. The order inside a stack carries
 *  no meaning (a slot is a place on the curve, not a ranking), so nothing is misstated by this. */
export function pointedOutLast<T>(items: readonly T[], isCurrent: (item: T) => boolean): T[] {
  return [...items.filter((item) => !isCurrent(item)), ...items.filter(isCurrent)]
}

/** How far the drawing must grow upward, in SVG units, so that every marker keeps `clear` units of room
 *  above it and the pointed-out marker (when there is one) keeps `pinClear` for its label. */
export function hypeLift(markers: readonly { y: number }[], clear: number, current: { y: number } | null = null, pinClear = 0): number {
  return Math.max(0, clear - Math.min(HYPE_BOX.top, ...markers.map((m) => m.y)), current ? pinClear - current.y : 0)
}

/** Items of one phase in reading order: early, then mid, then late; ties keep the order given. */
export function inPhaseOrder<T extends HypeSlotItem>(items: readonly T[], phase: HypePhase): T[] {
  return HYPE_POSITIONS.flatMap((position) => items.filter((item) => item.phase === phase && item.position === position))
}

/** The widths of the left margin, the five phases and the right margin, in SVG units — so a row of
 *  columns under the plot lines up with the phase bands exactly. */
export function phaseColumnWidths(): number[] {
  return [HYPE_BOX.left, ...HYPE_PHASES.map((phase) => hypeX(PHASE_SPAN[phase][1]) - hypeX(PHASE_SPAN[phase][0])), HYPE_BOX.right]
}

/** A slot's place among the 15, left to right: 0 is early in the innovation trigger, 14 late on the plateau. */
export const slotIndex = (slot: HypeSlotItem): number =>
  HYPE_PHASES.indexOf(slot.phase) * HYPE_POSITIONS.length + HYPE_POSITIONS.indexOf(slot.position)

/** The stretch of the curve from one slot to a later one, as an SVG path: how far apart two readings of the
 *  same theme are. It follows the curve itself, never a straight line across it, because the readings in
 *  between sit on the curve. Null when the two slots are the same place or given the wrong way round. */
export function hypeRangePath(low: HypeSlotItem, high: HypeSlotItem, steps = 80): string | null {
  const from = slotT(low.phase, low.position)
  const to = slotT(high.phase, high.position)
  if (to <= from) return null
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps
    pts.push(`${i === 0 ? 'M' : 'L'}${hypeX(t).toFixed(1)} ${hypeY(t).toFixed(1)}`)
  }
  return pts.join(' ')
}

/** Every slot in reading order (left to right), for tests. */
export const ALL_SLOTS: readonly HypeSlotItem[] = HYPE_PHASES.flatMap((phase) => HYPE_POSITIONS.map((position) => ({ phase, position })))
