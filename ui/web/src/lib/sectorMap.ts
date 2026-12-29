// The "who gains and who loses" map of one theme (components/screener/SectorMap.tsx), as pure data.
//
// What the map can honestly plot is decided by what the board records for a sector row: which side the
// sources put it on, and which sources say so. Nothing on the board measures how large the effect is or
// when it arrives, so neither is drawn. The form is therefore a back-to-back bar chart: losers to the left
// of a centre line, gainers to the right, one block per source that says it, and one band per sector so a
// sector that sits on both sides is seen at a glance.

import { GICS_SECTORS, type GicsSector, type InvestorTheme, type SectorRow, type SectorSide, type ThemeCompany } from '../../../shared/theme-board'

/** The most blocks one bar draws. A row said by more sources still prints its true count beside the bar. */
export const MAX_BLOCKS = 10

export interface MapRow {
  /** Stable within a theme: where the row is in the board's own list. */
  key: string
  row: SectorRow
  /** How many sources say it. 0 for a row that is the engine's own inference, whichever sources that
   *  reasoning builds on: a source it builds on did not say this industry gains or loses. */
  weight: number
  /** Blocks to draw: the weight, capped at MAX_BLOCKS. */
  blocks: number
  /** Companies the sources name that the board files under this row. */
  companies: ThemeCompany[]
}

export type LaneStanding = 'gains' | 'split' | 'loses'

export interface MapLane {
  sector: GicsSector
  gains: MapRow[]
  loses: MapRow[]
  standing: LaneStanding
}

export interface SectorMapModel {
  lanes: MapLane[]
  /** Blocks reserved on each side of the centre line, so every bar shares one scale. */
  scale: number
  /** Standard sectors the theme names nowhere, in the standard order. */
  untouched: GicsSector[]
  gainRows: number
  loseRows: number
  /** Sectors with rows on both sides. */
  split: GicsSector[]
}

export const mapRowKey = (index: number): string => `row-${index}`

/** The index of the sector row a company is tied to, or -1. When the same sub-sector is on both sides, the
 *  row on the company's own side wins; a company the sources are in two minds about takes the first. */
export function companyRowIndex(theme: Pick<InvestorTheme, 'sectors'>, company: Pick<ThemeCompany, 'sector' | 'sub_sector' | 'side'>): number {
  if (!company.sector || !company.sub_sector) return -1
  const matches = theme.sectors
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.sector === company.sector && row.sub_sector === company.sub_sector)
  if (!matches.length) return -1
  const sameSide = matches.find(({ row }) => row.side === company.side)
  return (sameSide ?? matches[0]).index
}

const sum = (rows: readonly MapRow[]): number => rows.reduce((total, r) => total + r.weight, 0)

/** Build the map: a band per sector the theme names. Bands that only gain come first, then bands on both
 *  sides, then bands that only lose; inside each of those the heavier net weight leads, and the board's own
 *  order breaks ties. Inside a band, rows said by more sources come first. Nothing is dropped. */
export function buildSectorMap(theme: Pick<InvestorTheme, 'sectors' | 'companies'>): SectorMapModel {
  const companiesByRow = new Map<number, ThemeCompany[]>()
  for (const company of theme.companies) {
    const index = companyRowIndex(theme, company)
    if (index < 0) continue
    companiesByRow.set(index, [...(companiesByRow.get(index) ?? []), company])
  }
  const rows: MapRow[] = theme.sectors.map((row, index) => {
    const weight = row.basis === 'inference' ? 0 : new Set(row.source_refs).size
    return { key: mapRowKey(index), row, weight, blocks: Math.min(weight, MAX_BLOCKS), companies: companiesByRow.get(index) ?? [] }
  })
  const byWeight = (side: SectorSide, sector: GicsSector): MapRow[] =>
    rows.filter((r) => r.row.side === side && r.row.sector === sector).sort((a, b) => b.weight - a.weight) // Array.sort is stable

  const order: LaneStanding[] = ['gains', 'split', 'loses']
  const found: MapLane[] = []
  for (const sector of GICS_SECTORS) {
    const gains = byWeight('beneficiary', sector)
    const loses = byWeight('harmed', sector)
    if (!gains.length && !loses.length) continue
    found.push({ sector, gains, loses, standing: gains.length && loses.length ? 'split' : gains.length ? 'gains' : 'loses' })
  }
  const lanes = found
    .map((lane) => ({
      lane,
      standing: order.indexOf(lane.standing),
      net: sum(lane.gains) - sum(lane.loses),
      firstSeen: theme.sectors.findIndex((r) => r.sector === lane.sector),
    }))
    .sort((a, b) => a.standing - b.standing || b.net - a.net || a.firstSeen - b.firstSeen)
    .map((entry) => entry.lane)

  return {
    lanes,
    scale: Math.max(1, ...rows.map((r) => r.blocks)),
    untouched: GICS_SECTORS.filter((sector) => !lanes.some((lane) => lane.sector === sector)),
    gainRows: rows.filter((r) => r.row.side === 'beneficiary').length,
    loseRows: rows.filter((r) => r.row.side === 'harmed').length,
    split: lanes.filter((lane) => lane.standing === 'split').map((lane) => lane.sector),
  }
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
const listed = (names: readonly string[]): string =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** The map in one or two plain sentences, for the line above it and for anyone who cannot see it. */
export function sectorMapSummary(model: SectorMapModel): string {
  const head = `${plural(model.gainRows, 'industry', 'industries')} likely to gain and ${model.loseRows} likely to lose, across ${plural(model.lanes.length, 'sector', 'sectors')}.`
  if (!model.split.length) return head
  return `${head} ${listed(model.split)} ${model.split.length === 1 ? 'has' : 'have'} industries on both sides.`
}

/** How many sources back a row, in words. */
export function weightLabel(row: Pick<MapRow, 'weight'>): string {
  return row.weight === 0 ? 'our inference, no source' : plural(row.weight, 'source', 'sources')
}
