// How good the numbers behind the Screening funnel are: for each number, how many companies have it from two sources
// that agree, from one, from two that differ, from a read that is old, or not at all. It is counted from the sources
// that travel with every number, so it is as current as the numbers themselves.

import type { ScreenCompany, SourceId, Sourced } from '../../../shared/theme-screen'
import { money, percent, signed, times } from './themeScreen'

export type DataState = 'agree' | 'one' | 'differ' | 'old' | 'missing'
export const DATA_STATES: { id: DataState; label: string; long: string }[] = [
  { id: 'agree', label: 'Two agree', long: 'two sources agree' }, { id: 'one', label: 'One source', long: 'one source' },
  { id: 'differ', label: 'Differ', long: 'sources differ' }, { id: 'old', label: 'Old', long: 'old' }, { id: 'missing', label: 'No number', long: 'no number' },
]
export interface Check { key: Sourced; label: string; value: (c: ScreenCompany) => number | null; say: (v: number) => string }
export const CHECKS: Check[] = [
  { key: 'size', label: 'Size', value: (c) => c.market_cap_musd, say: money },
  { key: 'sales', label: 'Sales', value: (c) => c.sales_musd, say: money },
  { key: 'growth', label: 'Sales growth', value: (c) => c.sales_growth_pct, say: (v) => signed(v) },
  { key: 'return', label: 'Return', value: (c) => c.return_pct, say: percent },
  { key: 'margin', label: 'Gross margin', value: (c) => c.gross_margin_pct, say: percent },
  { key: 'earnings', label: 'P/E', value: (c) => c.forward_pe ?? c.trailing_pe, say: times },
  { key: 'owners', label: 'Funds own', value: (c) => c.institutions_own_pct, say: percent },
  { key: 'price', label: 'Price, 1 year', value: (c) => c.price_change_1y_pct, say: (v) => signed(v) },
  { key: 'trades', label: 'Insider buying', value: (c) => c.insider_trades?.bought ?? null, say: (v) => `${v || 'None'} bought` },
]

const DAY = 86_400_000
/** Finviz was read every day, and CNBC and Yahoo are read twice a day. The SEC prints a share's close two to six weeks late. Companies and funds report every three months, and the SEC collects the insiders' reports by quarter, and have about forty days to do it. The
 *  Taiwan exchange gives prices and reports both, and closes for up to ten days at Lunar New Year. A European company
 *  reports once a year, up to four months after it. */
const OLD_AFTER = { finviz: 7 * DAY, cnbc: 7 * DAY, yahoo: 7 * DAY, closes: 50 * DAY, filing: 200 * DAY, funds: 200 * DAY, insiders: 200 * DAY, twse: 200 * DAY, annual: 490 * DAY }
const oldAfter = (from: SourceId, key: Sourced) => (from === 'twse' && (key === 'size' || key === 'earnings') ? 14 * DAY : OLD_AFTER[from])
export function dataState(c: ScreenCompany, check: Check, now = Date.now()): DataState {
  // A company that loses money has no price to earnings, and that is an answer.
  if (check.key === 'earnings' && c.loss_making) return 'one'
  const source = c.sources[check.key]
  if (check.value(c) === null || !source) return 'missing'
  if (source.agrees === false) return 'differ'
  if (now - Date.parse(source.at) > oldAfter(source.from, check.key)) return 'old'
  return source.agrees ? 'agree' : 'one'
}
export type Counted = { check: Check; of: Record<DataState, ScreenCompany[]> }
export const countData = (companies: ScreenCompany[], now = Date.now()): Counted[] => CHECKS.map((check) => {
  const of: Counted['of'] = { agree: [], one: [], differ: [], old: [], missing: [] }
  for (const c of companies) of[dataState(c, check, now)].push(c)
  return { check, of }
})
/** What to look at first: the number the sources differ on most, or else the one that is missing most. */
export function worst(counted: Counted[]): { key: Sourced; state: DataState } {
  for (const state of ['differ', 'missing', 'old', 'one'] as const) {
    const most = [...counted].sort((a, b) => b.of[state].length - a.of[state].length)[0]
    if (most?.of[state].length) return { key: most.check.key, state }
  }
  return { key: 'size', state: 'agree' }
}
