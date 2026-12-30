// What the documents list says: which source documents a company has, which are missing and which are old.
// Pure, so the wording and the counts are tested without a browser.

import { priceText } from './answer'
import { shortDay, stampInstant } from './format'
import type { CoverageGroup, ListedPrice } from './types'

export type DocumentNeed = 'must' | 'should' | 'nice'
export interface DocumentBand { need: DocumentNeed; label: string; gaps: CoverageGroup[] }

export const NEED_LABEL: Record<DocumentNeed, string> = { must: 'Must have', should: 'Should have', nice: 'Nice to have' }

// The server's four tiers, in a reader's three. A tier this build does not know is never made to look urgent.
export function needOf(tier: string): DocumentNeed {
  return tier === 'critical' ? 'must' : tier === 'core' ? 'should' : 'nice'
}

export const isOld = (g: CoverageGroup): boolean => g.present && g.stale
export const isGap = (g: CoverageGroup): boolean => !g.present || g.stale

/** Only what needs doing, grouped by how much it matters. A band with nothing to do is left out. */
export function documentBands(coverage: CoverageGroup[]): DocumentBand[] {
  return (['must', 'should', 'nice'] as DocumentNeed[])
    .map((need) => ({ need, label: NEED_LABEL[need], gaps: coverage.filter((g) => needOf(g.tier) === need && isGap(g)) }))
    .filter((band) => band.gaps.length > 0)
}

/** "1 missing, 1 old" */
export function gapCounts(gaps: CoverageGroup[]): string {
  const missing = gaps.filter((g) => !g.present).length
  const old = gaps.length - missing
  return [missing ? `${missing} missing` : '', old ? `${old} old` : ''].filter(Boolean).join(', ')
}

/** "3 months old", "1.8 years old"; empty when the document carries no date. */
export function documentAge(ageMonths: number | null): string {
  if (ageMonths == null) return ''
  if (ageMonths < 1) return 'less than a month old'
  if (ageMonths < 12) { const n = Math.round(ageMonths); return `${n} month${n === 1 ? '' : 's'} old` }
  const years = Number((ageMonths / 12).toFixed(1))
  return `${years} year${years === 1 ? '' : 's'} old`
}

/** What a row says under its name: why it matters when it is missing, how old it is when it is out of date. */
export function gapLine(g: CoverageGroup): string {
  if (!g.present) return g.helps
  const age = documentAge(g.ageMonths)
  return age ? `In place, but ${age}` : 'In place, but out of date'
}

/** One part per document for the progress bar: in place first, then old, then missing. */
export function documentBar(coverage: CoverageGroup[]): ('ok' | 'old' | 'missing')[] {
  const ok = coverage.filter((g) => g.present && !g.stale).length
  const old = coverage.filter(isOld).length
  return coverage.map((_, i) => (i < ok ? 'ok' : i < ok + old ? 'old' : 'missing'))
}

/** The live price in a row: what it is, where and from when, and where it came from as the tooltip. A second
 *  source that disagrees is said out loud: then neither number is proven. */
export function livePriceRow(p: ListedPrice): { price: string; when: string; doubt: string | null; source: string } {
  // A close belongs to its own trading day; a moment is told in the reader's time.
  const when = !p.as_of ? `read ${stampInstant(p.retrieved_at)}` : p.as_of_is_close ? `${shortDay(p.as_of.slice(0, 10))} close` : stampInstant(p.as_of)
  return {
    price: priceText(p.currency, p.price, true),
    when: [p.exchange, `${when}${p.delayed ? ', delayed' : ''}`].filter(Boolean).join(' · '),
    doubt: p.check && !p.check.agrees ? `${p.check.source} shows ${priceText(p.currency, p.check.price, true)}`
      : p.stale ? `${p.source} did not answer; this is its last price` : null,
    source: `${p.source}, read ${stampInstant(p.retrieved_at)}.${p.check?.agrees ? ` ${p.check.source} shows ${priceText(p.currency, p.check.price, true)}.` : ''}`,
  }
}
