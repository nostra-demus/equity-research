// Our own hype cycle, as pure data (ui/web/DESIGN.md "Themes desk"; rules: frameworks/screener/THEME_BOARD.md §7).
//
// A theme whose place is `combined` was worked out by the publish gate from what several firms publish
// about how far a story has run, plus our own reading. The screen never repeats that sum. It shows the
// result the board carries: the best guess, how far apart the votes are, and each firm's reading in the
// firm's own words. A board written before this (a `gartner` or `inference` place) still reads; these
// helpers then return nothing to show.

import {
  HYPE_PHASE_LABEL, type HypeAgreement, type HypeBoard, type HypeMapping, type HypePlacement, type HypeReport, type HypeReportKind,
  type HypeSlot, type HypeTheme,
} from '../../../shared/theme-board'
import { ALL_SLOTS, slotIndex } from './hypeCurve'

export const HYPE_AGREEMENT_LABEL: Record<HypeAgreement, string> = {
  agree: 'Firms agree', mixed: 'Firms differ', split: 'Firms far apart', single: 'One firm only',
}

/** What each word means, in the words of the rule: the curve has 15 places, and the gap is counted between
 *  the earliest and the latest vote, ours included. */
/** Said in a heading, in three words, wherever our own hype cycle is drawn (THEME_BOARD.md §7: the screen says
 *  it is not Gartner's chart). */
export const OWN_HYPE_CYCLE_TAG = 'Our own, not Gartner’s'

/** How a place is worked out. A tooltip on the range's key in both views: the rule is not printed on the page. */
export const HYPE_VOTE_RULE = 'One vote per firm, plus our own. A firm with several readings votes with its middle one, so a reading can sit outside the range. A firm that drew the theme on its own hype-cycle chart counts twice. The place is where half the votes are reached, never an average.'

export const HYPE_AGREEMENT_MEANING: Record<HypeAgreement, string> = {
  agree: 'The earliest and the latest vote are 3 places apart or fewer, out of 15 on the curve.',
  mixed: 'The earliest and the latest vote are 4 to 6 places apart, out of 15 on the curve.',
  split: 'The earliest and the latest vote are more than 6 places apart, out of 15 on the curve.',
  single: 'Only one firm places this theme, so there is nothing to check it against but our own reading.',
}

/** The same four, short, for after a count of firms: "7 firms differ". `single` adds nothing to "1 firm". */
export const HYPE_AGREEMENT_SHORT: Record<HypeAgreement, string> = { agree: 'agree', mixed: 'differ', split: 'far apart', single: '' }

export const HYPE_REPORT_KIND_LABEL: Record<HypeReportKind, string> = {
  hype_cycle: 'Hype-cycle chart',
  maturity_survey: 'Maturity score or adoption survey',
  technology_radar: 'Technology radar',
  market_positioning: 'Investor survey or holdings',
  data_check: 'Data that test the story',
}

export const HYPE_MAPPING_LABEL: Record<HypeMapping, string> = {
  own_hype_cycle: 'Drawn on its own hype cycle (counts twice)',
  translated: 'Translated from its own scale',
}

/** "Peak of inflated expectations, mid". */
export const slotWords = (slot: HypeSlot): string => `${HYPE_PHASE_LABEL[slot.phase]}, ${slot.position}`

/** The range of a combined place in words: one place, or the earliest and the latest. */
export function rangeWords(range: { low: HypeSlot; high: HypeSlot }): string {
  return slotIndex(range.low) === slotIndex(range.high) ? slotWords(range.low) : `${slotWords(range.low)} to ${slotWords(range.high)}`
}

/** How many of the 15 places lie between the earliest and the latest vote (0 when they are the same place). */
export const rangeWidth = (range: { low: HypeSlot; high: HypeSlot }): number => Math.max(0, slotIndex(range.high) - slotIndex(range.low))

/** True when any theme's place is our own combined one: the board is then our own hype cycle, not Gartner's. */
export const isCombinedBoard = (board: Pick<HypeBoard, 'themes'>): boolean => board.themes.some((t) => t.hype_cycle.basis === 'combined')

export interface FirmReading {
  reading: HypePlacement
  /** The publication the reading comes from. Null only on a board whose own cross-check has failed. */
  report: HypeReport | null
  /** The firm, written one way everywhere so one firm is one vote. */
  firm: string
}

type Reference = HypeBoard['hype_cycle_reference']

/** One firm reading joined to its publication. A reading with no known report is named after its source. */
export function joinReading(reading: HypePlacement, reference: Pick<Reference, 'reports'>): FirmReading {
  const report = reference.reports.find((r) => r.report_id === reading.report_id) ?? null
  return { reading, report, firm: report?.publisher ?? reading.source_name }
}

/** The firms' readings a combined place was worked out from, earliest on the curve first; inside one place
 *  they keep the board's order. Empty for a place that is not combined. A reference the board does not
 *  carry is left out, never invented. */
export function themeReadings(theme: Pick<HypeTheme, 'hype_cycle'>, reference: Reference): FirmReading[] {
  const byId = new Map(reference.placements.filter((p) => p.reading_id).map((p) => [p.reading_id as string, p]))
  return (theme.hype_cycle.reading_refs ?? [])
    .flatMap((id) => (byId.has(id) ? [joinReading(byId.get(id)!, reference)] : []))
    .map((entry) => ({ entry, place: slotIndex(entry.reading) }))
    .sort((a, b) => a.place - b.place) // the sort is stable, so readings in one place keep the board's order
    .map(({ entry }) => entry)
}

/** The distinct firms behind a list of readings, in the order they first appear. */
export const firmsOf = (readings: readonly FirmReading[]): string[] => [...new Set(readings.map((r) => r.firm))]

/** Every firm on the board's reference with its publications, in the order the board lists them. */
export function firmReports(reference: Pick<Reference, 'reports'>): { firm: string; reports: HypeReport[] }[] {
  const out = new Map<string, HypeReport[]>()
  for (const report of reference.reports) out.set(report.publisher, [...(out.get(report.publisher) ?? []), report])
  return [...out].map(([firm, reports]) => ({ firm, reports }))
}

/** Where a reading was read, in words. A copy or description hosted by someone else is said to be unverified. */
export function readFrom(reading: Pick<HypePlacement, 'evidence' | 'source_name'>, firm: string): string {
  if (reading.evidence === 'gartner_page') return 'Gartner’s own page'
  if (reading.evidence === 'publisher_page') return `${firm}’s own page`
  return `reported by ${reading.source_name}, unverified`
}

/** How a theme's marker looks in the all-themes view. On our own hype cycle the look says how sure the place
 *  is: solid when the firms agree, a ring when they differ, a dashed ring when one firm or none places it.
 *  A board from before our own hype cycle keeps its two looks (Gartner's chart, or our reading). */
export type MarkerLook = 'gartner' | 'inference' | 'agree' | 'differ' | 'thin'
export function markerLook(theme: Pick<HypeTheme, 'hype_cycle'>, combinedBoard: boolean): MarkerLook {
  const hype = theme.hype_cycle
  if (hype.basis === 'combined') return hype.agreement === 'agree' ? 'agree' : hype.agreement === 'single' ? 'thin' : 'differ'
  return combinedBoard && hype.basis === 'inference' ? 'thin' : hype.basis
}

/** Where a theme's place comes from, in one sentence without a closing full stop. */
export function placeBasisWords(theme: Pick<HypeTheme, 'hype_cycle'>, board: Pick<HypeBoard, 'themes' | 'hype_cycle_reference'>): string {
  const hype = theme.hype_cycle
  if (hype.basis === 'gartner') return 'Placement copied from Gartner’s chart, as reported'
  if (hype.basis === 'inference') return isCombinedBoard(board) ? 'No firm places this theme: our own reading alone' : 'Placed by our own reading of the sources'
  const firms = firmsOf(themeReadings(theme, board.hype_cycle_reference)).length
  const from = `Our best guess from ${firms} ${firms === 1 ? 'firm' : 'firms'} and our own reading`
  return hype.agreement ? `${from}: ${HYPE_AGREEMENT_LABEL[hype.agreement].toLowerCase()}` : from
}

/** Every firm reading on the board, grouped by the place it lands on, left to right; places with no reading
 *  are left out. Inside a place the firms keep the order the board lists them in, so one firm's readings sit
 *  together. This is the row of dots under the all-themes curve: all the data, on the one graph. */
export function readingsBySlot(reference: Reference): { slot: HypeSlot; readings: FirmReading[] }[] {
  const order = new Map(firmReports(reference).map(({ firm }, at) => [firm, at]))
  const joined = reference.placements.map((p) => joinReading(p, reference))
  return ALL_SLOTS.flatMap((slot) => {
    const here = joined
      .filter(({ reading }) => reading.phase === slot.phase && reading.position === slot.position)
      .map((entry) => ({ entry, firmAt: order.get(entry.firm) ?? order.size }))
      .sort((a, b) => a.firmAt - b.firmAt) // stable: one firm's readings keep the board's order
      .map(({ entry }) => entry)
    return here.length > 0 ? [{ slot: { phase: slot.phase, position: slot.position }, readings: here }] : []
  })
}

/** Which themes each reading feeds, by reading id, in board order. A reading no theme uses has no entry. */
export function themesByReading(themes: readonly Pick<HypeTheme, 'theme_id' | 'hype_cycle'>[]): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const theme of themes) for (const id of theme.hype_cycle.reading_refs ?? []) out.set(id, [...(out.get(id) ?? []), theme.theme_id])
  return out
}
