// Tests for the forward EVENTS CALENDAR (news/events-calendar.ts): the pure parsers (Nasdaq JSON,
// BEA iCalendar) and — the point of the design — the RESILIENCE:
// a source that fails keeps last-good + is marked unhealthy + flags the snapshot stale, and the calendar
// degrades to the sources that still work instead of crashing or faking.
import assert from 'node:assert'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  parseNasdaqEarnings, parseBeaIcs,
  buildNasdaqEarningsUrl, getCalendar, _resetCalendarCache, INDIA_FEED, meetingDay, noteIndiaResults,
} from '../src/news/events-calendar'

let passed = 0
function check(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; console.log(`  ok  ${name}`) })
    .catch((e) => { console.error(`  ✗   ${name}\n      ${(e as Error).message}`); process.exitCode = 1 })
}

// ---- pure parsers ----
await check('parseNasdaqEarnings: rows → US earnings events; empty/missing → []', () => {
  const json = { data: { asOf: '2026-07-13', rows: [
    { symbol: 'FBK', name: 'FB Financial Corp', time: 'time-after-hours', epsForecast: '$1.14', noOfEsts: '3' },
    { symbol: 'AAA', name: 'Acme A', time: 'time-before-open', epsForecast: '', noOfEsts: '' },
  ] } }
  const ev = parseNasdaqEarnings(json, '2026-07-13')
  assert.equal(ev.length, 2)
  assert.equal(ev[0].kind, 'earnings'); assert.equal(ev[0].region, 'US'); assert.equal(ev[0].source, 'nasdaq')
  assert.equal(ev[0].ticker, 'FBK'); assert.equal(ev[0].time, 'amc'); assert.equal(ev[0].detail, 'EPS est $1.14 (3 ests)')
  assert.equal(ev[1].time, 'bmo'); assert.equal(ev[1].detail, null, 'no EPS → no detail')
  assert.deepEqual(parseNasdaqEarnings({ data: { rows: [] } }, '2026-07-13'), [])
  assert.deepEqual(parseNasdaqEarnings({}, '2026-07-13'), [])
  assert.deepEqual(parseNasdaqEarnings(null, '2026-07-13'), [])
})

await check('parseBeaIcs: VEVENT → US macro events; unfolds folded lines, unescapes, forward-only, importance', () => {
  // note the folded SUMMARY (continuation line starts with a space) + escaped comma \, — both must resolve
  const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
SUMMARY:Gross Domestic Product\\, 4th Quarter and Year 2026 (Advance Estima
 te)
DTSTART;VALUE=DATE-TIME:20260730T133000Z
END:VEVENT
BEGIN:VEVENT
SUMMARY:U.S. International Trade in Goods and Services\\, June 2026
DTSTART;VALUE=DATE-TIME:20260805T123000Z
END:VEVENT
BEGIN:VEVENT
SUMMARY:Ancient GDP release
DTSTART;VALUE=DATE-TIME:20200101T133000Z
END:VEVENT`
  const ev = parseBeaIcs(ics, '2026-07-13')
  assert.equal(ev.length, 2, 'the 2020 row is forward-filtered out')
  assert.equal(ev[0].kind, 'macro'); assert.equal(ev[0].region, 'US'); assert.equal(ev[0].source, 'bea')
  assert.equal(ev[0].date, '2026-07-30'); assert.equal(ev[0].time, '13:30')
  assert.equal(ev[0].title, 'Gross Domestic Product, 4th Quarter and Year 2026 (Advance Estimate)', 'unfolded + unescaped')
  assert.equal(ev[0].importance, 'high', 'GDP is high-impact')
  assert.equal(ev[1].importance, 'medium', 'trade is medium')
  assert.deepEqual(parseBeaIcs('', '2026-07-13'), [])
  assert.deepEqual(parseBeaIcs(null, '2026-07-13'), [])
})

await check('url builder', () => {
  assert.equal(buildNasdaqEarningsUrl('2026-07-13'), 'https://api.nasdaq.com/api/calendar/earnings?date=2026-07-13')
})

// ---- getCalendar: resilience + merge/sort (with a mock fetch + isolated state dir) ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cal-'))
const NOW = () => new Date('2026-07-13T12:00:00Z')

// a mock fetch that serves canned responses per URL, or FAILS on demand
function mockFetch(opts: { failMacro?: boolean; failUs?: boolean } = {}): typeof fetch {
  return (async (url: string) => {
    // route on the parsed HOSTNAME, not a substring of the URL — a substring host check
    // (u.includes('api.nasdaq.com')) is exactly the incomplete-sanitization pattern CodeQL flags.
    let host = ''
    try { host = new URL(String(url)).hostname } catch { host = '' }
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) })
    const okText = (s: string) => ({ ok: true, status: 200, json: async () => ({}), text: async () => s })
    const fail = { ok: false, status: 500, json: async () => ({}), text: async () => '' }
    if (host === 'api.nasdaq.com') {
      if (opts.failUs) return fail as any
      return ok({ data: { rows: [{ symbol: 'AAPL', name: 'Apple', time: 'time-after-hours', epsForecast: '1.5', noOfEsts: '20' }] } }) as any
    }
    if (host === 'www.bea.gov') {
      if (opts.failMacro) return fail as any
      return okText('BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Gross Domestic Product\\, Q2 2026\nDTSTART;VALUE=DATE-TIME:20260713T133000Z\nEND:VEVENT\nEND:VCALENDAR') as any
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' } as any
  }) as unknown as typeof fetch
}

// India's half costs no request: a news cycle leaves what NSE's feed of board meetings said, and how the feed answered.
const notice = (title: string, snippet: string, seendate = '2026-07-10T06:00:00Z') => ({ title, snippet, seendate, url: 'https://nsearchives.nseindia.com/corporate/X.pdf', domain: 'nsearchives.nseindia.com', via: 'rss' as const, source_name: 'NSE India — Board Meetings (RSS)' })
const feedRead = (dir: string, lastOkAt: string) => fs.writeFileSync(path.join(dir, 'news-source-health.json'), JSON.stringify({ [INDIA_FEED]: { status: 'unchanged', at: lastOkAt, lastOkAt } }))
const india = (dir: string) => { _resetCalendarCache(); return getCalendar({ fetchFn: mockFetch(), now: NOW, stateDir: dir }).then((snap) => ({ snap: snap!, dates: snap!.events.filter((e) => e.source === 'nse').map((e) => [e.title, e.date]), health: snap!.health.find((h) => h.source === 'nse')! })) }

await check('getCalendar: all sources good → merged, forward, date-sorted, all-healthy', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'a'))
  noteIndiaResults(dir, [notice('Acme Limited: board meeting 15-Jul-2026, Financial Results', 'Financial Results |Meeting Date: 15-Jul-2026')], NOW()); feedRead(dir, '2026-07-13T11:55:00Z')
  const { snap, health } = await india(dir)
  assert.equal(snap.stale, false, 'all fresh')
  assert.ok(snap.events.length >= 3)
  // sorted soonest-first, and the macro release first within a day
  assert.ok(snap.events[0].date <= snap.events[snap.events.length - 1].date)
  assert.equal(snap.events[0].date, '2026-07-13'); assert.equal(snap.events[0].kind, 'macro')
  assert.ok(snap.health.every((h) => h.ok), 'every source healthy')
  assert.deepEqual(snap.events.find((e) => e.source === 'nse'), { id: 'earnings|in|2026-07-15|acme limited|', kind: 'earnings', date: '2026-07-15', time: null, region: 'IN', title: 'Acme Limited', ticker: null, detail: 'Board meets on results', importance: null, source: 'nse' })
  assert.equal(health.note, 'Read since 2026-07-13. Can be missing: a meeting announced earlier, while the app was off, or without its purpose')
})

await check('India: only meetings on results, the newest notice of a company, and nothing past or beyond the window', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'in'))
  assert.deepEqual([meetingDay('Financial Results/Dividend |Meeting Date: 08-Aug-2026'), meetingDay('X LIMITED has informed the Exchange about Board Meeting to be held on 21-Jul-2026 to consider financial results'), meetingDay('Meeting Date: 8-Aug-2026'), meetingDay('Meeting Date: 45-Foo-2026'), meetingDay('Meeting Date: 31-Feb-2026'), meetingDay('AS ON DATE : 31-MAR-2026'),
    meetingDay('X LIMITED has informed the Exchange that the Board Meeting to be held on 07-Aug-2026 has been rescheduled |Meeting Date: 12-Aug-2026')], ['2026-08-08', '2026-07-21', '2026-08-08', null, null, null, '2026-08-12'])
  noteIndiaResults(dir, [
    notice('Beta Limited', 'Financial Results/Dividend |Meeting Date: 16-Jul-2026'), notice('Cash Limited', 'Fund Raising |Meeting Date: 16-Jul-2026'), notice('Done Limited', 'Financial Results |Meeting Date: 10-Jul-2026'),
    notice('Far Limited', 'Financial Results |Meeting Date: 20-Aug-2026'), notice('Moved Limited', 'Financial Results |Meeting Date: 17-Jul-2026'), notice('Strange Limited', 'Board meeting Rescheduled |Meeting Date: 18-Jul-2026')], NOW())
  feedRead(dir, '2026-07-13T11:55:00Z')
  assert.deepEqual((await india(dir)).dates, [['Beta Limited', '2026-07-16'], ['Moved Limited', '2026-07-17']])
  // The feed keeps old notices, in any order: the one filed last counts, and a cycle without the feed changes nothing.
  noteIndiaResults(dir, [notice('Moved Limited', 'Board meeting Rescheduled |Meeting Date: 20-Jul-2026', '2026-07-12T06:00:00Z'), notice('Moved Limited', 'Financial Results |Meeting Date: 17-Jul-2026')], NOW()); noteIndiaResults(dir, [], NOW())
  assert.deepEqual((await india(dir)).dates, [['Beta Limited', '2026-07-16'], ['Moved Limited', '2026-07-20']])
  // The notice that moves a meeting can come before the one that announced it, in the first batch ever read.
  const first = fs.mkdtempSync(path.join(tmp, 'in1'))
  noteIndiaResults(first, [notice('Moved Limited', 'Board meeting Rescheduled |Meeting Date: 20-Jul-2026', '2026-07-12T06:00:00Z'), notice('Moved Limited', 'Financial Results |Meeting Date: 7-Jul-2026', '2026-07-01T06:00:00Z'), notice('Moved Limited', 'Financial Results |Meeting Date: 17-Jul-2026')], NOW())
  assert.deepEqual((await india(first)).dates, [['Moved Limited', '2026-07-20']])
  // The wordings of NSE's own notices of August 2026. A moved meeting with another purpose is another meeting; one that is
  // called off repeats the old day, and goes when that is the day held.
  const other = fs.mkdtempSync(path.join(tmp, 'in4')), at = '2026-07-12T06:00:00Z'
  const off = (day: string, field: string) => `Off Limited has informed the Exchange that the meeting of the Board of Directors of the Company scheduled to be held on ${day} To consider and approve the Quarterly Unaudited Financial results has been deferred |Meeting Date: ${field}`
  const results = (...names: string[]) => names.map((name) => notice(name, 'Financial Results |Meeting Date: 17-Jul-2026'))
  noteIndiaResults(other, [...results('Other Limited', 'Off Limited', 'Later Limited', 'Again Limited', 'Bare Limited'),
    notice('Other Limited', 'OTHER : 14-Jul-2026 : The Company has informed the Exchange that a Board meeting to be held on July 13, 2026 has been re-scheduled. Further, the meeting of the Board of Directors of the Company will be held on July 14, 2026, To consider Fund Raising and other business matters |Meeting Date: 14-Jul-2026', at),
    notice('Off Limited', off('July 17, 2026', '17-Jul-2026'), at), notice('Unknown Limited', off('July 17, 2026', '17-Jul-2026'), at), notice('Later Limited', off('July 17, 2026', '21-Jul-2026'), at),
    notice('Again Limited', off('July 15, 2026', '15-Jul-2026'), at), notice('Bare Limited', 'Board meeting Cancelled |Meeting Date: 17-Jul-2026', at)], NOW())
  assert.deepEqual((await india(other)).dates, [['Again Limited', '2026-07-17'], ['Other Limited', '2026-07-17'], ['Later Limited', '2026-07-21']])
  // An older notice that is read again changes nothing.
  noteIndiaResults(other, results('Later Limited'), NOW())
  assert.deepEqual((await india(other)).dates.at(-1), ['Later Limited', '2026-07-21'])
  // A meeting is moved after its day has come: the notice names no results, so the line it moves must still be there.
  const late = fs.mkdtempSync(path.join(tmp, 'in2'))
  noteIndiaResults(late, [notice('Late Limited', 'Financial Results |Meeting Date: 12-Jul-2026')], new Date('2026-07-11T12:00:00Z'))
  noteIndiaResults(late, [notice('Late Limited', 'Board meeting Rescheduled |Meeting Date: 20-Jul-2026', '2026-07-13T06:00:00Z')], NOW())
  assert.deepEqual((await india(late)).dates, [['Late Limited', '2026-07-20']])
  feedRead(dir, '2026-07-12T06:00:00Z')
  const { snap, dates, health } = await india(dir)
  assert.deepEqual([snap.stale, dates.length, health.ok, health.note], [true, 2, false, 'NSE’s feed of board meetings was not read for a day'], 'the dates stay, and the silence is said')
})

await check('India: a feed that answers with nothing new on a first start is read, not down', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'in0'))
  feedRead(dir, '2026-07-13T11:55:00Z')
  const { snap, dates, health } = await india(dir)
  assert.deepEqual([snap.stale, dates, health.ok, health.note], [false, [], true, 'No notice yet. Can be missing: a meeting announced earlier, while the app was off, or without its purpose'])
})

await check('India: saved dates that cannot be read for a moment are not written over, and unusable ones begin anew', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'in3')), file = path.join(dir, 'india-results-dates.json')
  const beta = [notice('Beta Limited', 'Financial Results |Meeting Date: 16-Jul-2026')], acme = [notice('Acme Limited', 'Financial Results |Meeting Date: 15-Jul-2026')]
  assert.equal(noteIndiaResults(dir, beta, NOW()), true); feedRead(dir, '2026-07-13T11:55:00Z')
  const read = fs.readFileSync
  ;(fs as any).readFileSync = (at: any, ...rest: any[]) => { if (at === file) throw Object.assign(new Error('too many open files'), { code: 'EMFILE' }); return (read as any)(at, ...rest) }
  try {
    assert.equal(noteIndiaResults(dir, acme, NOW()), false, 'the feed has to be sent again')
    const { snap, health } = await india(dir)
    assert.deepEqual([snap.stale, health.ok, health.note], [true, false, 'The saved dates could not be read'])
  } finally { fs.readFileSync = read }
  assert.equal(noteIndiaResults(dir, acme, NOW()), true)
  assert.deepEqual((await india(dir)).dates, [['Acme Limited', '2026-07-15'], ['Beta Limited', '2026-07-16']])
  for (const bad of ['{', 'null', '{"since":"2026-07-13","companies":{"X":null}}']) {
    fs.writeFileSync(file, bad)
    assert.equal(noteIndiaResults(dir, acme, NOW()), true, bad)
    assert.deepEqual((await india(dir)).dates, [['Acme Limited', '2026-07-15']], bad)
  }
})

await check('getCalendar: a failing macro source keeps the others + marks itself unhealthy + stale', async () => {
  _resetCalendarCache()
  const dir = fs.mkdtempSync(path.join(tmp, 'b'))
  const snap = (await getCalendar({ fetchFn: mockFetch({ failMacro: true }), now: NOW, stateDir: dir }))!
  assert.equal(snap.stale, true, 'a failed source → stale')
  const macro = snap.health.find((h) => h.source === 'bea')!
  assert.equal(macro.ok, false); assert.ok(macro.note && macro.note.includes('BEA'))
  // earnings still present — degraded, not down
  assert.ok(snap.events.some((e) => e.source === 'nasdaq'))
  assert.ok(!snap.events.some((e) => e.kind === 'macro'), 'no macro events (source down, no last-good yet)')
})

await check('getCalendar: total outage → empty, all-unhealthy, stale — never throws', async () => {
  _resetCalendarCache()
  const dir = fs.mkdtempSync(path.join(tmp, 'c'))
  const snap = (await getCalendar({ fetchFn: mockFetch({ failMacro: true, failUs: true }), now: NOW, stateDir: dir }))!
  assert.equal(snap.events.length, 0)
  assert.equal(snap.stale, true)
  assert.ok(snap.health.every((h) => !h.ok), 'all sources unhealthy')
})

Promise.resolve().then(() => console.log(`\n${passed} checks passed`))
