// The hype cycle drawing rules (lib/hypeCurve.ts). Run: npx tsx src/lib/hypeCurve.test.ts
import assert from 'node:assert/strict'
import {
  ALL_SLOTS, HYPE_BASELINE_Y, HYPE_BOX, PHASE_SPAN, SLOT_T, hypeCurvePath, hypeHeight, hypeLift, hypeRangePath, hypeX, hypeY, inPhaseOrder, phaseColumnWidths,
  placeOnCurve, pointedOutLast, slotIndex, slotT,
} from './hypeCurve'
import { HYPE_PHASES, HYPE_POSITIONS, type HypePhase } from '../../../shared/theme-board'

// ---- the curve has the shape a reader expects ----
const at = (phase: HypePhase, position: 'early' | 'mid' | 'late') => hypeHeight(slotT(phase, position))
const samples = Array.from({ length: 1001 }, (_, i) => hypeHeight(i / 1000))
const peakAt = samples.indexOf(Math.max(...samples)) / 1000
assert.ok(Math.abs(peakAt - slotT('peak_of_inflated_expectations', 'mid')) < 0.01, 'the top of the curve is "mid" of the peak phase')
const [troughFrom, troughTo] = PHASE_SPAN.trough_of_disillusionment
const afterPeak = samples.map((h, i) => ({ h, t: i / 1000 })).filter((p) => p.t > peakAt)
const lowest = afterPeak.reduce((a, b) => (b.h < a.h ? b : a))
assert.ok(lowest.t > troughFrom && lowest.t < troughTo, 'the low point after the peak falls inside the trough phase')
assert.ok(Math.abs(lowest.t - slotT('trough_of_disillusionment', 'mid')) < 0.03, '"mid" of the trough sits at the low point')
assert.ok(hypeHeight(0) < 0.05, 'the curve starts near the floor')
assert.ok(at('slope_of_enlightenment', 'early') < at('slope_of_enlightenment', 'mid') && at('slope_of_enlightenment', 'mid') < at('slope_of_enlightenment', 'late'), 'the slope climbs')
assert.ok(at('plateau_of_productivity', 'late') > at('trough_of_disillusionment', 'mid') * 3, 'the plateau is well above the trough')
assert.ok(at('plateau_of_productivity', 'late') < at('peak_of_inflated_expectations', 'mid') * 0.7, 'the plateau stays below the peak')

// ---- phases meet edge to edge and every slot sits inside its own phase, in order ----
let edge = 0
for (const phase of HYPE_PHASES) {
  const [from, to] = PHASE_SPAN[phase]
  assert.equal(from, edge, `${phase} starts where the previous phase ends`)
  assert.ok(to > from, `${phase} has width`)
  edge = to
  const ts = HYPE_POSITIONS.map((p) => SLOT_T[phase][p])
  assert.ok(ts[0] < ts[1] && ts[1] < ts[2], `${phase}: early < mid < late`)
  for (const t of ts) assert.ok(t > from && t < to, `${phase}: slot ${t} is inside the phase`)
}
assert.equal(edge, 1, 'the phases cover the whole width')
const slotXs = ALL_SLOTS.map((s) => hypeX(slotT(s.phase, s.position)))
assert.equal(slotXs.length, 15)
for (let i = 1; i < slotXs.length; i++) {
  assert.ok(slotXs[i] - slotXs[i - 1] >= 34, `slots ${i - 1} and ${i} are far enough apart that two 26px markers never touch at the 900px minimum width`)
}

// ---- the drawing stays inside its box ----
for (const s of ALL_SLOTS) {
  const t = slotT(s.phase, s.position)
  assert.ok(hypeX(t) > HYPE_BOX.left && hypeX(t) < HYPE_BOX.width - HYPE_BOX.right)
  assert.ok(hypeY(t) >= HYPE_BOX.top - 0.001 && hypeY(t) <= HYPE_BASELINE_Y + 0.001)
}
assert.ok(Math.abs(hypeY(peakAt) - HYPE_BOX.top) < 0.5, 'the peak touches the top of the plot')
const path = hypeCurvePath(40)
assert.ok(path.startsWith('M') && path.split('L').length === 41, 'the path has one point per step')
assert.ok(!/NaN|Infinity/.test(path))

// ---- placing: shared slots stack straight up, in input order; nothing is dropped or moved sideways ----
const items = [
  { id: 'a', phase: 'peak_of_inflated_expectations', position: 'early' },
  { id: 'b', phase: 'trough_of_disillusionment', position: 'mid' },
  { id: 'c', phase: 'peak_of_inflated_expectations', position: 'early' },
  { id: 'd', phase: 'peak_of_inflated_expectations', position: 'early' },
] as const
const placed = placeOnCurve(items, 32)
assert.deepEqual(placed.map((m) => m.item.id), ['a', 'b', 'c', 'd'], 'every item is placed, in the order given')
assert.deepEqual(placed.map((m) => m.stack), [0, 0, 1, 2])
const [a, b, c, d] = placed
assert.equal(a.y, a.anchorY, 'the first item of a slot sits on the curve')
assert.equal(a.x, c.x); assert.equal(c.x, d.x)
assert.equal(c.y, a.y - 32); assert.equal(d.y, a.y - 64)
assert.equal(c.anchorY, a.anchorY, 'a stacked item remembers the point on the curve it belongs to')
assert.notEqual(b.x, a.x)
assert.deepEqual(placeOnCurve([], 32), [])

// ---- pointing one item out: it tops its own stack, and the drawing grows to fit its label ----
const reordered = pointedOutLast(items, (i) => i.id === 'a')
assert.deepEqual(reordered.map((i) => i.id), ['b', 'c', 'd', 'a'], 'the pointed-out item moves to the end; the others keep their order')
assert.deepEqual(pointedOutLast(items, () => false).map((i) => i.id), ['a', 'b', 'c', 'd'], 'with nothing pointed out, nothing moves')
assert.equal(pointedOutLast(items, (i) => i.id === 'a').length, items.length, 'nothing is dropped or repeated')
const pointed = placeOnCurve(reordered, 32)
const top = pointed.find((m) => m.item.id === 'a')!
const sameSlot = pointed.filter((m) => m.x === top.x)
assert.equal(sameSlot.length, 3)
assert.equal(top.stack, 2, 'it sits on top of the other two in its slot')
assert.ok(sameSlot.every((m) => m.y >= top.y), 'so nothing in its slot is above it, and a label over it covers no marker')
assert.equal(top.anchorY, a.anchorY, 'and it still belongs to the same point on the curve')
assert.deepEqual(pointed.filter((m) => m.item.id !== 'a').map((m) => [m.item.id, m.stack]), [['b', 0], ['c', 0], ['d', 1]], 'the rest close up beneath it')

assert.equal(hypeLift([{ y: 200 }, { y: 120 }], 22), 0, 'markers well inside the box need no extra room')
assert.equal(hypeLift([{ y: 10 }, { y: 120 }], 22), 12, 'a marker near the top gets its clear space')
assert.equal(hypeLift([{ y: -30 }], 22), 52, 'and one above the box grows the drawing by that much more')
assert.equal(hypeLift([], 22), 0, 'no markers, no lift')
assert.equal(hypeLift([{ y: 200 }], 22, { y: 200 }, 74), 0, 'a pointed-out marker low on the curve has room for its label already')
assert.equal(hypeLift([{ y: 40 }], 22, { y: 40 }, 74), 34, 'one high on the curve gets room for its label')
assert.equal(hypeLift([{ y: 5 }, { y: 60 }], 22, { y: 60 }, 74), 17, 'whichever needs more — the highest marker or the label — sets the lift')

// ---- reading order inside a phase, and the columns under the plot ----
const order = inPhaseOrder([
  { id: 1, phase: 'slope_of_enlightenment', position: 'late' },
  { id: 2, phase: 'slope_of_enlightenment', position: 'early' },
  { id: 3, phase: 'plateau_of_productivity', position: 'early' },
  { id: 4, phase: 'slope_of_enlightenment', position: 'early' },
] as const, 'slope_of_enlightenment')
assert.deepEqual(order.map((o) => o.id), [2, 4, 1], 'early, then mid, then late; ties keep the given order; other phases are left out')
const widths = phaseColumnWidths()
assert.equal(widths.length, 7, 'left margin, five phases, right margin')
assert.ok(Math.abs(widths.reduce((s, w) => s + w, 0) - HYPE_BOX.width) < 1e-9, 'the columns add up to the full width, so they line up with the phase bands')

// ---- the 15 places in order, and the stretch of the curve between two of them ----
assert.deepEqual(ALL_SLOTS.map(slotIndex), Array.from({ length: 15 }, (_, i) => i), 'the places count 0 to 14, left to right')
assert.equal(slotIndex({ phase: 'peak_of_inflated_expectations', position: 'mid' }), 4)
const peakMid = { phase: 'peak_of_inflated_expectations', position: 'mid' } as const
const slopeMid = { phase: 'slope_of_enlightenment', position: 'mid' } as const
const stretch = hypeRangePath(peakMid, slopeMid, 40)!
const stretchPoints = stretch.split(/[ML]/).filter(Boolean).map((pair) => pair.trim().split(' ').map(Number))
assert.equal(stretchPoints.length, 41)
assert.ok(Math.abs(stretchPoints[0][0] - hypeX(slotT('peak_of_inflated_expectations', 'mid'))) < 0.06, 'the stretch starts at the earlier place')
assert.ok(Math.abs(stretchPoints[40][0] - hypeX(slotT('slope_of_enlightenment', 'mid'))) < 0.06, 'and ends at the later one')
for (const [x, y] of stretchPoints) {
  const t = (x - HYPE_BOX.left) / (HYPE_BOX.width - HYPE_BOX.left - HYPE_BOX.right)
  assert.ok(Math.abs(y - hypeY(t)) < 0.3, 'every point of the stretch lies on the curve, never on a straight line across it')
}
assert.ok(Math.max(...stretchPoints.map(([, y]) => y)) > hypeY(slotT('slope_of_enlightenment', 'mid')) + 20, 'so a stretch from the peak to the slope dips through the trough')
assert.equal(hypeRangePath(peakMid, peakMid), null, 'one place is not a stretch')
assert.equal(hypeRangePath(slopeMid, peakMid), null, 'a range given the wrong way round draws nothing')

console.log('hypeCurve: ok')
