import assert from 'node:assert/strict'
import type { CoverageGroup } from './types'
import { documentAge, documentBands, documentBar, gapCounts, gapLine, needOf } from './documents'

const doc = (key: string, tier: string, over: Partial<CoverageGroup> = {}): CoverageGroup => ({
  key, label: key, tier: tier as CoverageGroup['tier'], helps: `why ${key}`, present: false, via: null,
  filename: null, sheet: null, ageMonths: null, stale: false, ...over,
})

const pool = [
  doc('price', 'critical'),
  doc('annual', 'core', { present: true, stale: true, ageMonths: 21.6 }),
  doc('interim', 'core', { present: true, ageMonths: 3 }),
  doc('governance', 'core'),
  doc('credit', 'recommended'),
  doc('deck', 'optional'),
]

const bands = documentBands(pool)
assert.deepEqual(bands.map((b) => b.label), ['Must have', 'Should have', 'Nice to have'], 'most important first')
assert.deepEqual(bands[1].gaps.map((g) => g.key), ['annual', 'governance'], 'a document that is in place and fresh is not a gap')
assert.equal(gapCounts(bands[1].gaps), '1 missing, 1 old')
assert.equal(gapCounts(bands[2].gaps), '2 missing', 'recommended and optional read as one group')

assert.deepEqual(documentBands([doc('interim', 'core', { present: true })]), [], 'a band with nothing to do is not shown')
assert.equal(needOf('something-new'), 'nice', 'a tier this build does not know is never made to look urgent')

assert.deepEqual(documentBar(pool), ['ok', 'old', 'missing', 'missing', 'missing', 'missing'],
  'one part per document, in place first')
assert.equal(gapLine(pool[1]), 'In place, but 1.8 years old')
assert.equal(gapLine(pool[0]), 'why price')
assert.equal(gapLine(doc('x', 'core', { present: true, stale: true })), 'In place, but out of date', 'an undated old file claims no age')
assert.equal(documentAge(0.4), 'less than a month old')
assert.equal(documentAge(1), '1 month old')
assert.equal(documentAge(12), '1 year old')
assert.equal(documentAge(null), '')

console.log('documents list: bands, counts, ages and the progress bar passed')
