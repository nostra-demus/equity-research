// The tracked-ideas list: which ideas are late, which have gone stale, and the words for each.
import assert from 'node:assert/strict'
import { LATE_WINDOW_DAYS, bookRows, checkDue, bookSummary, daysFromNow, dueLabel, dueRead, dueWords, groupByDue, lateFraction, manualCheck, narrowingWords, staleSpan, type DueRow } from './bookDue'
import type { BookFilterState, ScreenerBoard } from './types'

// midday UTC, so "today" is 29 Dec in every time zone a test machine is likely to be set to
const NOW = Date.parse('2026-12-29T12:00:00Z')
let n = 0
/** A tracked idea whose next check is due on `due` (null = no dated check). */
const tracked = (due: string | null, metric = 'the metric'): DueRow => ({
  s: { signal_id: `SIG-${++n}`, headline: `idea ${n}`, processed_at: '2026-06-10T00:00:00Z' } as DueRow['s'],
  t: { thesis_id: `THS-${n}`, signal_id: `SIG-${n}`, status: 'provisional', conviction: { next_checkpoint: due === null ? null : { checkpoint_id: 'c', metric_name: metric, kind: 'kill_metric', due_at: due } } } as unknown as DueRow['t'],
})
const untracked = (): DueRow => ({ s: { signal_id: `SIG-${++n}`, headline: `event ${n}`, processed_at: '2026-07-16T00:00:00Z', status: 'PARK' } as DueRow['s'] })

let passed = 0
function check(name: string, fn: () => void) {
  try { fn(); passed++ } catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

check('days are calendar days from today, negative once the date has passed, null without a readable date', () => {
  assert.equal(daysFromNow('2026-11-30', NOW), -29)
  assert.equal(daysFromNow('2026-12-29', NOW), 0)
  assert.equal(daysFromNow('2027-01-12', NOW), 14)
  assert.equal(daysFromNow(null, NOW), null)
  assert.equal(daysFromNow('', NOW), null)
  assert.equal(daysFromNow('not a date', NOW), null)
  // a check is due ON its date: it is "today" from the first minute of that day to the last, and one day
  // late only from the next day. (Rounded hours used to call it a day late from midday.)
  const at = (h: number, m = 0) => new Date(2026, 11, 29, h, m).getTime() // the reader's own clock
  assert.equal(daysFromNow('2026-12-29', at(0, 1)), 0)
  assert.equal(daysFromNow('2026-12-29', at(23, 59)), 0)
  assert.equal(daysFromNow('2026-12-28', at(0, 1)), -1)
  assert.equal(daysFromNow('2026-12-30', at(23, 59)), 1)
  assert.ok(Object.is(daysFromNow('2026-12-29', at(13)), 0), 'never -0')
  // a full timestamp counts by the day it falls on in the reader's calendar
  assert.equal(daysFromNow(new Date(2026, 11, 28, 23, 30).toISOString(), at(0, 30)), -1)
  assert.equal(daysFromNow(new Date(2026, 11, 29, 23, 30).toISOString(), at(0, 30)), 0)
})

check('the real book of 29 Dec 2026: one idea late, seven gone stale, and the words the screen shows', () => {
  // the eight due dates on the published board
  const dues = ['2026-07-31', '2026-08-15', '2026-06-29', '2026-11-30', '2026-07-22', '2026-07-29', '2026-06-17', '2026-06-16']
  const rows = dues.map((d) => tracked(d))
  const g = groupByDue([...rows, untracked(), untracked()], NOW)
  assert.equal(g.late.length, 1)
  assert.equal(g.stale.length, 7)
  assert.equal(g.onTime.length, 0)
  assert.equal(g.other.length, 2)
  assert.deepEqual(g.staleRange, { min: 136, max: 196 })
  assert.equal(g.maxDaysLate, 196)
  assert.equal(staleSpan(g.staleRange!), '4 to 7 months')
  assert.equal(bookSummary(g), '8 ideas. Every one has missed its next check.')
  const late = dueRead(g.late[0], NOW)
  assert.equal(late.state, 'late')
  assert.equal(dueWords(late), '29 days late')
  assert.match(dueLabel(late.dueAt), /^Due (30 Nov|Nov 30)$/) // day and month, in the reader's own order
  // the list's own order is kept inside each group
  assert.deepEqual(g.stale.map((r) => r.s.signal_id), rows.filter((r) => r !== g.late[0]).map((r) => r.s.signal_id))
})

check('the 30-day line: day 30 is still late, day 31 has gone stale', () => {
  const at = (days: number) => dueRead(tracked(new Date(NOW - days * 86_400_000).toISOString()), NOW)
  assert.equal(LATE_WINDOW_DAYS, 30)
  assert.equal(at(1).state, 'late')
  assert.equal(at(30).state, 'late')
  assert.equal(at(31).state, 'stale')
  assert.equal(at(0).state, 'ahead') // due today is not late
  assert.equal(dueWords(at(0)), 'due today')
  assert.equal(dueWords(at(1)), '1 day late')
  assert.equal(dueWords(at(-1)), 'in 1 day')
  assert.equal(dueWords(at(-12)), 'in 12 days')
  // the same rule for one point on an idea's own timeline
  assert.deepEqual(checkDue('2026-11-30', NOW), { state: 'late', daysLate: 29, daysAhead: 0 })
  assert.deepEqual(checkDue('2026-06-16', NOW), { state: 'stale', daysLate: 196, daysAhead: 0 })
  assert.deepEqual(checkDue(null, NOW), { state: 'unset', daysLate: 0, daysAhead: 0 })
})

check('a tracked idea with no dated check is on time, never late; an event with no idea is not tracked', () => {
  const none = dueRead(tracked(null), NOW)
  assert.equal(none.state, 'unset')
  assert.equal(dueWords(none), '')
  assert.equal(dueLabel(none.dueAt), '')
  const bad = dueRead(tracked('soon'), NOW)
  assert.equal(bad.state, 'unset') // an unreadable date is not a missed one
  assert.equal(dueRead(untracked(), NOW).state, 'untracked')
  const g = groupByDue([tracked(null), tracked('2027-02-01'), untracked()], NOW)
  assert.equal(g.onTime.length, 2)
  assert.equal(g.other.length, 1)
  assert.equal(g.maxDaysLate, 0)
  assert.equal(g.staleRange, null)
  assert.equal(bookSummary(g), '2 ideas. None has missed a check.')
})

check('the summary counts the whole book in plain words', () => {
  const sum = (late: number, onTime: number, stale: number, other = 0) => bookSummary({
    late: Array.from({ length: late }, () => tracked('2026-12-20')), onTime: Array.from({ length: onTime }, () => tracked('2027-02-01')),
    stale: Array.from({ length: stale }, () => tracked('2026-06-01')), other: Array.from({ length: other }, untracked),
  })
  assert.equal(sum(1, 0, 0), '1 idea. It has missed its next check.')
  assert.equal(sum(0, 1, 0), '1 idea. It has not missed a check.')
  assert.equal(sum(1, 2, 0), '3 ideas. 1 has missed its next check.')
  assert.equal(sum(1, 2, 3), '6 ideas. 4 have missed their next check.')
  assert.equal(sum(0, 0, 0, 3), 'No tracked ideas. 3 checked events below.')
  assert.equal(sum(0, 0, 0, 1), 'No tracked ideas. 1 checked event below.')
  assert.equal(sum(0, 0, 0, 0), 'No tracked ideas.')
})

check('how long ago the stale group missed its checks, rounded outward', () => {
  assert.equal(staleSpan({ min: 31, max: 45 }), 'more than 30 days')
  assert.equal(staleSpan({ min: 40, max: 100 }), 'up to 4 months')
  assert.equal(staleSpan({ min: 90, max: 90 }), '3 months')
  assert.equal(staleSpan({ min: 100, max: 100 }), '3 to 4 months')
  assert.equal(staleSpan({ min: 136, max: 196 }), '4 to 7 months')
})

check('one bar scale for the whole list, never shorter than 90 days', () => {
  assert.equal(lateFraction(0, 196), 0)
  assert.equal(lateFraction(196, 196), 1)
  assert.ok(Math.abs(lateFraction(29, 196) - 29 / 196) < 1e-9)
  assert.ok(Math.abs(lateFraction(7, 7) - 7 / 90) < 1e-9) // one idea a week late is a short bar, not a full one
  assert.equal(lateFraction(400, 196), 1)
})

check('the board splits into the list, the ideas the engine closed, and the ideas the person hid', () => {
  const live = tracked('2026-12-20')
  const closed = tracked('2026-06-01'); (closed.t!.conviction as any).archived = true
  const hid = tracked('2026-06-01'); (hid.s as any).hidden = true
  const hidAndClosed = tracked('2026-06-01'); (hidAndClosed.s as any).hidden = true; (hidAndClosed.t!.conviction as any).archived = true
  const event = untracked()
  const running = untracked(); (running.s as any).processed_at = null // still being checked
  const all = [live, closed, hid, hidAndClosed, event, running]
  const b = bookRows({ signals: all.map((r) => r.s), theses: all.flatMap((r) => (r.t ? [r.t] : [])) })
  assert.deepEqual(b.live.map((r) => r.s.signal_id), [live.s.signal_id, event.s.signal_id])
  assert.deepEqual(b.archived.map((r) => r.s.signal_id), [closed.s.signal_id])
  assert.deepEqual(b.hidden.map((r) => r.s.signal_id), [hid.s.signal_id, hidAndClosed.s.signal_id]) // hidden wins: it is in one place only
  assert.equal(b.live[0].t, live.t) // joined to its idea
  assert.deepEqual(bookRows(null), { live: [], archived: [], hidden: [] })
})

check('the filters in force, in the words shown while the panel is closed', () => {
  const none: BookFilterState = { stage: '', themes: new Set(), climbing: false, cooling: false, proven: false, strong: false, needsAttention: false, hasCompanies: false, horizon: '', checkpoint: '', source: '', text: 'jio' }
  assert.deepEqual(narrowingWords(none), []) // the search box shows its own text
  const some: BookFilterState = { ...none, stage: 'provisional', themes: new Set(['debt_credit']), proven: true, strong: true, horizon: 'short', checkpoint: 'overdue', source: 'Reuters' }
  const words = narrowingWords(some)
  assert.equal(words.length, 7)
  assert.equal(words[0], 'early ideas')
  assert.ok(words.includes('has proof') && words.includes('strength 80 or more') && words.includes('days to weeks') && words.includes('check overdue') && words.includes('Reuters'))
  assert.ok(!words.some((w) => /_/.test(w)), 'a theme is said in plain words, never as its code')
})

check('"Check now" is offered only where the engine says a press would be accepted', () => {
  const A = 'THS-SIG-20260620-aaaaaaaa-v1'
  const B = 'THS-SIG-20260620-bbbbbbbb-v1'
  const board = (extra: Record<string, unknown>) => ({ signals: [], theses: [], ...extra }) as unknown as ScreenerBoard
  const offer = (running: unknown) => [{ thesisId: A, checkpointId: 'CHK-aaaaaaaa-01', running }]
  assert.deepEqual(manualCheck(board({ dueChecks: offer(false) }), A), { state: 'offered', checkpointId: 'CHK-aaaaaaaa-01' })
  assert.deepEqual(manualCheck(board({ dueChecks: offer(true) }), A), { state: 'running' }, 'one is in flight for the idea')
  assert.deepEqual(manualCheck(board({ dueChecks: offer(false) }), B), { state: 'none' }, 'another idea is not offered')
  // an engine from before the route sends no list: no button, whatever the dates on the board say
  assert.deepEqual(manualCheck(board({}), A), { state: 'none' })
  assert.deepEqual(manualCheck(board({ dueChecks: 'yes' }), A), { state: 'none' })
  assert.deepEqual(manualCheck(board({ dueChecks: [null] }), A), { state: 'none' })
  // each answer is matched exactly: an entry that says neither "running" nor "not running" offers nothing
  assert.deepEqual(manualCheck(board({ dueChecks: offer(undefined) }), A), { state: 'none' })
  assert.deepEqual(manualCheck(board({ dueChecks: offer('no') }), A), { state: 'none' })
  assert.deepEqual(manualCheck(board({ dueChecks: [{ thesisId: A, running: false }] }), A), { state: 'none' }, 'an offer that names no check is no offer')
  assert.deepEqual(manualCheck(null, A), { state: 'none' })
  assert.deepEqual(manualCheck(board({ dueChecks: offer(false) }), undefined), { state: 'none' })
  // other runs on the board do not turn an offer into "running": only the engine's own word does
  const live = [{ runId: 'r', kind: 'conviction', subjectId: `${B}::CHK-bbbbbbbb-01`, runRoot: null, startedAt: 0 }]
  assert.deepEqual(manualCheck(board({ dueChecks: offer(false), live }), A).state, 'offered')
})

console.log(`bookDue.test.ts: ${passed} checks passed`)
