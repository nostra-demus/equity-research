// Our own hype cycle, as data for the screen (lib/hypeReadings.ts). Run: npx tsx src/lib/hypeReadings.test.ts
import assert from 'node:assert/strict'
import {
  HYPE_AGREEMENT_LABEL, HYPE_AGREEMENT_MEANING, HYPE_AGREEMENT_SHORT, HYPE_MAPPING_LABEL, HYPE_REPORT_KIND_LABEL, firmReports, firmsOf, isCombinedBoard,
  joinReading, markerLook, movedByWords, movedWords, placeBasisWords, rangeWidth, rangeWords, readFrom, readingsBySlot, shortOfWords, slotWords, sourceCount, sourceCountWords,
  themeReadings, themesByReading,
} from './hypeReadings'
import {
  HYPE_AGREEMENTS, HYPE_MAPPINGS, HYPE_REPORT_KINDS, type HypeBoard, type HypePhase, type HypePlacement, type HypePosition, type HypeReport, type ThemeHype,
} from '../../../shared/theme-board'

// ---- every value the board may carry has words on the screen ----
for (const a of HYPE_AGREEMENTS) { assert.ok(HYPE_AGREEMENT_LABEL[a]); assert.ok(HYPE_AGREEMENT_MEANING[a]); assert.equal(typeof HYPE_AGREEMENT_SHORT[a], 'string') }
for (const m of HYPE_MAPPINGS) assert.ok(HYPE_MAPPING_LABEL[m])
for (const k of HYPE_REPORT_KINDS) assert.ok(HYPE_REPORT_KIND_LABEL[k])
assert.equal(new Set(Object.values(HYPE_AGREEMENT_LABEL)).size, HYPE_AGREEMENTS.length, 'the four agreement words are told apart')

// ---- a small board: three firms, one of them with two publications ----
const report = (report_id: string, publisher: string, kind: HypeReport['kind']): HypeReport =>
  ({ report_id, title: `${publisher} report ${report_id}`, publisher, published: '2026-10-01', access: 'public', kind })
const reading = (reading_id: string, technology_id: string, report_id: string, phase: HypePhase, position: HypePosition, extra: Partial<HypePlacement> = {}): HypePlacement => ({
  reading_id, technology_id, technology: technology_id, phase, position, time_to_plateau: 'not_stated', report_id, evidence: 'publisher_page',
  source_name: 'Its own site', url: 'https://example.com/r', published: '2026-10-01', retrieved: '2026-12-28', mapping: 'translated', stage_in_source: 'Piloting', ...extra,
})
const reference: HypeBoard['hype_cycle_reference'] = {
  note: 'Our own hype cycle.',
  reports: [report('g-ai', 'Gartner', 'hype_cycle'), report('mck', 'McKinsey', 'maturity_survey'), report('g-sec', 'Gartner', 'hype_cycle'), report('tw', 'Thoughtworks', 'technology_radar')],
  placements: [
    reading('tw-agents', 'agents', 'tw', 'slope_of_enlightenment', 'mid'),
    reading('g-agents', 'agents', 'g-ai', 'peak_of_inflated_expectations', 'late', { mapping: 'own_hype_cycle', evidence: 'secondary_report', source_name: 'A blog' }),
    reading('mck-agents', 'agents', 'mck', 'peak_of_inflated_expectations', 'mid'),
    reading('g-agents-2', 'agentic', 'g-sec', 'peak_of_inflated_expectations', 'mid', { mapping: 'own_hype_cycle', evidence: 'gartner_page', source_name: 'Gartner' }),
    reading('mck-robots', 'robots', 'mck', 'innovation_trigger', 'late'),
  ],
}
const hype = (extra: Partial<ThemeHype>): ThemeHype => ({ phase: 'peak_of_inflated_expectations', position: 'mid', basis: 'combined', rationale: 'Why.', ...extra })
const agents = { theme_id: 'agents', hype_cycle: hype({
  reading_refs: ['tw-agents', 'g-agents', 'mck-agents', 'g-agents-2'], own_reading: { phase: 'peak_of_inflated_expectations', position: 'late' },
  range: { low: { phase: 'peak_of_inflated_expectations', position: 'mid' }, high: { phase: 'slope_of_enlightenment', position: 'mid' } }, agreement: 'mixed',
}) }
const robots = { theme_id: 'robots', hype_cycle: hype({
  phase: 'innovation_trigger', position: 'late', reading_refs: ['mck-robots'], own_reading: { phase: 'innovation_trigger', position: 'late' },
  range: { low: { phase: 'innovation_trigger', position: 'late' }, high: { phase: 'innovation_trigger', position: 'late' } }, agreement: 'single',
}) }
const alone = { theme_id: 'alone', hype_cycle: hype({ basis: 'inference', phase: 'plateau_of_productivity', position: 'early' }) }
const copied = { theme_id: 'copied', hype_cycle: hype({ basis: 'gartner', gartner_ref: 'agents' }) }
const combined = { themes: [agents, robots, alone], hype_cycle_reference: reference } as unknown as HypeBoard
const older = { themes: [copied, alone], hype_cycle_reference: reference } as unknown as HypeBoard

// ---- which kind of board this is ----
assert.equal(isCombinedBoard(combined), true)
assert.equal(isCombinedBoard(older), false, 'a board with only Gartner copies and our own readings is read the old way')

// ---- a theme's readings: joined to their firm, earliest place first, board order inside a place ----
const read = themeReadings(agents, reference)
assert.deepEqual(read.map((r) => r.reading.reading_id), ['mck-agents', 'g-agents-2', 'g-agents', 'tw-agents'])
assert.deepEqual(read.map((r) => r.firm), ['McKinsey', 'Gartner', 'Gartner', 'Thoughtworks'])
assert.deepEqual(firmsOf(read), ['McKinsey', 'Gartner', 'Thoughtworks'], 'one firm is counted once however many readings it has')
assert.deepEqual(themeReadings(alone, reference), [], 'a place that is not combined has no readings to show')
assert.deepEqual(themeReadings({ hype_cycle: hype({ reading_refs: ['gone', 'tw-agents'] }) }, reference).map((r) => r.reading.reading_id), ['tw-agents'], 'a reading the board does not carry is left out, never invented')
assert.equal(joinReading(reading('x', 'x', 'no-such-report', 'innovation_trigger', 'early'), reference).firm, 'Its own site', 'without its report a reading is named after where it was read')

// ---- the range, in words and in places ----
assert.equal(slotWords({ phase: 'slope_of_enlightenment', position: 'mid' }), 'Slope of enlightenment, mid')
assert.equal(rangeWords(agents.hype_cycle.range!), 'Peak of inflated expectations, mid to Slope of enlightenment, mid')
assert.equal(rangeWords(robots.hype_cycle.range!), 'Innovation trigger, late', 'one place is said once')
assert.equal(rangeWidth(agents.hype_cycle.range!), 6)
assert.equal(rangeWidth(robots.hype_cycle.range!), 0)

// ---- how a marker looks, and where a place comes from ----
assert.equal(markerLook(agents, true), 'differ')
assert.equal(markerLook({ hype_cycle: hype({ agreement: 'split' }) }, true), 'differ')
assert.equal(markerLook({ hype_cycle: hype({ agreement: 'agree' }) }, true), 'agree')
assert.equal(markerLook(robots, true), 'thin')
assert.equal(markerLook(alone, true), 'thin', 'on our own hype cycle a theme no firm places is drawn as little to go on')
assert.equal(markerLook(alone, false), 'inference', 'an older board keeps its two looks')
assert.equal(markerLook(copied, false), 'gartner')
assert.equal(placeBasisWords(agents, combined), 'Our best guess from 3 organisations and our own reading: sources differ')
assert.equal(placeBasisWords(robots, combined), 'Our best guess from 1 organisation and our own reading: one source only')
assert.equal(placeBasisWords(alone, combined), 'Nobody we read places this theme: our own reading alone')
assert.equal(placeBasisWords(alone, older), 'Placed by our own reading of the sources')
assert.equal(placeBasisWords(copied, older), 'Placement copied from Gartner’s chart, as reported')

// ---- firms, and where a reading was read ----
assert.deepEqual(firmReports(reference).map((f) => [f.firm, f.reports.length]), [['Gartner', 2], ['McKinsey', 1], ['Thoughtworks', 1]], 'a firm is listed once, with all its publications')
assert.equal(readFrom({ evidence: 'gartner_page', source_name: 'Gartner' }, { firm: 'Gartner', person: false }), 'Gartner’s own page')
assert.equal(readFrom({ evidence: 'publisher_page', source_name: 'McKinsey' }, { firm: 'McKinsey', person: false }), 'McKinsey’s own page')
assert.equal(readFrom({ evidence: 'secondary_report', source_name: 'A blog' }, { firm: 'Gartner', person: false }), 'reported by A blog, unverified', 'a copy hosted by someone else is said to be unverified')

// ---- every reading under the place it lands on ----
const bySlot = readingsBySlot(reference)
assert.deepEqual(bySlot.map((c) => `${c.slot.phase}/${c.slot.position}`), [
  'innovation_trigger/late', 'peak_of_inflated_expectations/mid', 'peak_of_inflated_expectations/late', 'slope_of_enlightenment/mid',
], 'places run left to right and an empty place is left out')
assert.equal(bySlot.reduce((n, c) => n + c.readings.length, 0), reference.placements.length, 'every reading is drawn exactly once')
assert.deepEqual(bySlot[1].readings.map((r) => r.firm), ['Gartner', 'McKinsey'], 'inside a place the firms keep the order the board lists them in')
const feeds = themesByReading([agents, robots, alone])
assert.deepEqual(feeds.get('mck-robots'), ['robots'])
assert.deepEqual(feeds.get('g-agents'), ['agents'])
assert.equal(feeds.has('nobody-uses-this'), false)

// ---- organisations and people are counted apart, and each name once ----
const withPeople: HypeBoard['hype_cycle_reference'] = {
  note: 'Our own hype cycle.',
  reports: [...reference.reports, { ...report('jane', 'Jane Doe', 'expert_view'), role: 'Economist' }],
  placements: [...reference.placements, reading('jane-agents', 'agents', 'jane', 'trough_of_disillusionment', 'early', { evidence: 'own_words', source_name: 'Example Review' }), reading('jane-agentic', 'agentic', 'jane', 'trough_of_disillusionment', 'mid', { evidence: 'own_words' })],
}
const crowd = themeReadings({ hype_cycle: hype({ reading_refs: ['tw-agents', 'g-agents', 'g-agents-2', 'jane-agents', 'jane-agentic'] }) }, withPeople)
assert.deepEqual(crowd.map((r) => r.person), [false, false, true, true, false])
assert.deepEqual(sourceCount(crowd), { organisations: 2, people: 1 })
assert.equal(sourceCountWords(sourceCount(crowd)), '2 organisations, 1 person')
assert.equal(sourceCountWords({ organisations: 11, people: 5 }), '11 organisations, 5 people')
assert.equal(sourceCountWords({ organisations: 1, people: 0 }), '1 organisation')
assert.equal(sourceCountWords({ organisations: 0, people: 2 }), '2 people')
assert.equal(shortOfWords({ organisations: 12, people: 4 }), '4 of 5 people', 'a theme with 16 sources can still be one person short')
assert.equal(shortOfWords({ organisations: 8, people: 3 }), '8 of 10 organisations, 3 of 5 people')
assert.equal(shortOfWords({ organisations: 10, people: 5 }), '')
assert.equal(readFrom({ evidence: 'publisher_page', source_name: 'Example Funds' }, { firm: 'Jane Doe', person: true }), 'Example Funds’s own page')
assert.equal(readFrom({ evidence: 'own_words', source_name: 'Example Review' }, { firm: 'Jane Doe', person: true }), 'own words, Example Review')

// ---- what the last refresh moved, short, with who moved it for the tooltip ----
const move = { from: { phase: 'peak_of_inflated_expectations', position: 'early' }, since: '2026-12-29', by: [{ voice: 'McKinsey', change: 'new' }, { voice: 'Forrester', change: 'left' }, { voice: 'Jane Doe', change: 'new' }] } as const
assert.equal(movedWords({ ...move, by: [...move.by] }), 'Moved from the peak, early')
assert.equal(movedByWords({ ...move, by: [...move.by] }), 'New: McKinsey, Jane Doe. Left: Forrester.')

console.log('hypeReadings: ok')
