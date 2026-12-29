// Pure helpers behind the price-outlook views (components/screener/PriceOutlook.tsx): where the sources of a
// theme put a price, beside the latest price. No React, no store — unit-tested as plain data.
//
// Every number is a source's own. The one thing worked out here is the middle forecast (the median), which is
// always shown as such and never as a forecast of ours. A number for a year's average and one for a date are
// different things, so each call keeps which it is and the screen draws the two differently.

import { CATEGORY_LABEL, THEME_CATEGORIES, type InvestorTheme, type PriceOutlook, type ThemeBoard, type ThemeCategory } from '../../../shared/theme-board'

export interface PriceCall {
  source_id: string
  doc_id: string
  value: number
  period: string
  /** true = the average over a period; false = a price at, or by, one point in time. */
  average: boolean
  /** Against the latest price: 0.1 = 10% higher. */
  change: number
}

/** Highest number first; equal numbers keep the board's order. */
export function priceCalls(price: PriceOutlook): PriceCall[] {
  return price.forecasts
    .map((f) => ({ ...f, average: /\baverage\b/i.test(f.period), change: f.value / price.latest.value - 1 }))
    .sort((a, b) => b.value - a.value)
}

/** The middle one of a list: half the numbers are above it and half below. Two middles are averaged. */
export function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const half = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}

/** "$12,052 a tonne", "17.57 US cents a pound". Prices under 100 keep their cents when they have any. */
export function formatPrice(value: number, unit: string): string {
  const digits = value < 100 && !Number.isInteger(value) ? 2 : 0
  const n = value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const m = /^([$€£¥])\s*(.*)$/.exec(unit)
  return m ? `${m[1]}${n} ${m[2]}` : `${n} ${unit}`
}

/** "+8%", "−12%", or "0%". A real minus sign, so it lines up with the plus. */
export function formatChange(change: number): string {
  const pct = Math.round(change * 100)
  return pct === 0 ? '0%' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`
}

/** "12% below", "8% above", "level with": the same change, for a sentence. */
export function changeWords(change: number): string {
  const pct = Math.round(change * 100)
  return pct === 0 ? 'level with' : `${Math.abs(pct)}% ${pct > 0 ? 'above' : 'below'}`
}

export interface PriceScale { min: number; max: number; ticks: number[] }

/** A scale from round steps that holds every value and zero (the latest price), with a little room at both ends. */
export function changeScale(changes: readonly number[]): PriceScale {
  const lo = Math.min(0, ...changes)
  const hi = Math.max(0, ...changes)
  const step = [0.05, 0.1, 0.2, 0.25, 0.5, 1].find((s) => (hi - lo) / s <= 6) ?? Math.ceil(hi - lo) / 4
  const from = Math.floor(lo / step + 1e-9)
  const to = Math.ceil(hi / step - 1e-9)
  const ticks = Array.from({ length: Math.max(to - from, 1) + 1 }, (_, i) => (from + i) * step)
  const pad = (ticks[ticks.length - 1] - ticks[0]) * 0.03
  return { min: ticks[0] - pad, max: ticks[ticks.length - 1] + pad, ticks }
}

/** Where a change sits on the scale, 0 to 100. */
export const onScale = (scale: PriceScale, change: number): number => ((change - scale.min) / (scale.max - scale.min)) * 100

export interface PriceRow { theme: InvestorTheme; price: PriceOutlook; calls: PriceCall[]; middle: number }
export interface PriceGroup { category: ThemeCategory; label: string; rows: PriceRow[] }

/** Every price on the board, one row each, under its theme's group. Groups follow the fixed category order;
 *  rows keep the board's order. */
export function priceGroups(board: Pick<ThemeBoard, 'themes'>): PriceGroup[] {
  return THEME_CATEGORIES.flatMap((category) => {
    const rows = board.themes.filter((t) => t.category === category).flatMap((theme) =>
      (theme.price_outlook ?? []).map((price) => {
        const calls = priceCalls(price)
        return { theme, price, calls, middle: middleOf(calls.map((c) => c.change)) }
      }))
    return rows.length ? [{ category, label: CATEGORY_LABEL[category], rows }] : []
  })
}
