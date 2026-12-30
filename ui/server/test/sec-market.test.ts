// What the large investors hold of each share and what it closed at a year ago, from the SEC's files (sec-market.ts).
// It proves: the files are found by their links and read out of a zip line by line; a share is followed through a new
// number and a new ticker, never into another company; a split shows as a jump; a corrected fund report replaces the
// first one and an added one joins it; options, bonds and typing errors are not shares; a hundred megabytes are read
// once a quarter; a failed or thin read keeps the last good file.
// Run: npx tsx test/sec-market.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CLOSES_PAGE, FUNDS_PAGE, closeFiles, createSecMarket, fundsFile, isSecMarket, marketLines, secDate, splitIn, recentClose, type Share } from '../src/sec-market'
import { zipLines, zipTable } from '../src/zip-lines'
import { zip } from './zip-file'

const DAY = 86_400_000

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-market-'))
try {
  { // 1. Zips.
    const file = path.join(dir, 'a.zip')
    const long = Array.from({ length: 40_000 }, (_, i) => `${i}\tname ${i}`).join('\r\n')
    for (const stored of [false, true]) {
      fs.writeFileSync(file, zip({ 'README.htm': 'no', 'set/TABLE.TSV': `ID\tNAME\n${long}` }, stored))
      const rows: string[][] = []; let looks = 0
      await zipTable(file, /^table\.tsv$/i, '\t', ['NAME', 'ID'], (...row) => rows.push(row), () => { looks++ })
      assert.deepEqual([rows.length, rows[0], rows[39_999]], [40_000, ['name 0', '0'], ['name 39999', '39999']], 'across the pieces a file is read in'); assert.ok(looks > 1)
    }
    await assert.rejects(zipTable(file, /^table\.tsv$/i, '\t', ['CUSIP'], () => {}), /columns/); await assert.rejects(zipLines(file, /nothing/, () => {}), /expected file/)
    await assert.rejects(zipLines(file, /TABLE/, () => {}, () => { throw new Error('stopped') }), /stopped/, 'a shutdown ends it between two pieces')
    const whole = zip({ 'a.txt': long }); fs.writeFileSync(file, whole.subarray(0, whole.length - 500)); await assert.rejects(zipLines(file, /a/, () => {}), /whole zip/, 'a download that was cut off')
  }
  { // 2. The pages, the days and the jumps.
    const now = Date.parse('2026-12-30T08:00:00Z')
    const page = ['202512a', '202512b', '202601a', '202611b', '202611a'].map((h) => `<a href="/files/data/fails-deliver-data/cnsfails${h}.zip">x</a>`).join('') + '<a href="https://elsewhere.example/cnsfails202610a.zip">x</a>'
    assert.deepEqual(closeFiles(page, now).map((u) => u.slice(-11, -4)), ['202512b', '202601a', '202611a', '202611b'], 'from the half month that holds the day a year ago')
    assert.deepEqual(closeFiles(page, now, 46).map((u) => u.slice(-11, -4))[0], '202512a', 'and further back for the close a year before one that is late itself')
    assert.match(closeFiles(page, now)[0], /^https:\/\/www\.sec\.gov\/files\/data\/fails-deliver-data\//)
    assert.equal(fundsFile('<a href="/files/structureddata/01mar2026-31may2026_form13f.zip">x</a><a href="/files/datastandardsinnovation/01sep2026-30nov2026_form13f.zip">x</a><a href="/files/2023q4_form13f.zip">x</a>'), 'https://www.sec.gov/files/datastandardsinnovation/01sep2026-30nov2026_form13f.zip')
    assert.equal(fundsFile('<p>'), null)
    assert.deepEqual(['30-SEP-2026', '2026-09-30', '9-sep-2026', '30-XXX-2026', ''].map(secDate), ['2026-09-30', '2026-09-30', '2026-09-09', null, null])
    assert.deepEqual([splitIn(100, 49), splitIn(100, 66), splitIn(1200, 118), splitIn(3, 31), splitIn(100, 80), splitIn(100, 59)], [2, 1.5, 10, 0.1, 1, 1], 'two for one, three for two, ten for one, one for ten, and two ordinary days')
  }

  // 3. A year of files. Every half month has a day of every share, as the real ones nearly do.
  const file = path.join(dir, 'state', 'sec-market.json')
  let clock = Date.parse('2026-12-30T08:00:00Z')
  const halves = ['202511b', '202512a', ...Array.from({ length: 23 }, (_, i) => { const m = 11 + (i + 1 >> 1); return `${2025 + Math.floor(m / 12)}${String(m % 12 + 1).padStart(2, '0')}${i % 2 ? 'a' : 'b'}` })]
  assert.deepEqual([halves[2], halves[3], halves[24]], ['202512b', '202601a', '202611b'])
  const rows = (half: string) => {
    const month = `${half.slice(0, 6)}`; const day = half.endsWith('a') ? '08' : '29'; const n = halves.indexOf(half) - 2
    const late = n > 12 // from the second half of June
    return ['SETTLEMENT DATE|CUSIP|SYMBOL|QUANTITY (FAILS)|DESCRIPTION|PRICE',
      `${month}${day}|037833100|AAPL|69|APPLE INC;COM NPV|${200 + n}`,
      `${month}${day}|084670702|BRKB|1|BERKSHIRE HATHAWAY INC CL B|480.00`,
      late ? `${month}${day}|30233Q108|XOM|5|EXXON MOBIL CORP|110` : `${month}${day}|30231G102|XOM|5|EXXON MOBIL CORP|100`,
      ...(late ? [`${month}${day}|30231G102|XOMXXXX|5|EXXON MOBIL CORP|.`] : []),
      `${month}${day}|67066G104|${late ? 'NVDA' : 'NVDO'}|5|NVIDIA CORP|${late ? 60 : 118}`, // split two for one, and a new ticker
      late ? `${month}${day}|111111111|DUP|5|NEWCO INC|30` : `${month}${day}|222222222|DUP|5|OLDCO LTD|7`, // another company took the ticker over
      `${month}${day}|333333333|HALF|5|HALF INC|${n > 20 ? 20 : 40}`,
      `${month}${day}|444444444|NOPX|5|NO PRICE INC|.`,
      `${month}${day}|555555555|ONCO|5|ONCO AG|100`, `${month}${day}|666666666|CERT|5|CERT PLC SPONSORED ADR|8`,
      'Trailer record count 7', 'Trailer total quantity of shares 91'].join('\r\n')
  }
  const table = (names: string[], values: (string | number)[][]) => [names, ...values].map((r) => r.join('\t')).join('\n')
  const reports = [ // manager 1 corrects its report, manager 2 adds to it, manager 3 is late with an older quarter
    ['a1', '10-NOV-2026', '13F-HR', '0000000001', '30-SEP-2026'], ['a2', '12-NOV-2026', '13F-HR', '0000000002', '30-SEP-2026'], ['a3', '12-NOV-2026', '13F-HR', '0000000003', '30-JUN-2026'],
    ['a4', '20-NOV-2026', '13F-HR/A', '1', '30-SEP-2026'], ['a5', '21-NOV-2026', '13F-HR/A', '2', '30-SEP-2026'], ['a6', '12-NOV-2026', '13F-NT', '0000000004', '30-SEP-2026']]
  const apple = '037833100'
  const held = [
    ['a1', apple, 217 * 900, 900, 'SH', ''], ['a4', apple, 217 * 100, 100, 'SH', ''], ['a2', apple, 217 * 40, 40, 'SH', ''], ['a5', apple, 217 * 5, 5, 'SH', ''], ['a3', apple, 217 * 7000, 7000, 'SH', ''],
    ['a2', apple, 217 * 60, 60, 'SH', 'Call'], ['a2', apple, 5000, 5000, 'PRN', ''], // an option and a bond
    ['a2', apple, 217 * 10, 1000, 'SH', ''], ['a2', apple, 2, 10, 'SH', ''], // a hundred times too many shares; and dollars in thousands
    ['a2', '30233q108', 1100, 10, 'SH', ''], ['a4', '30231G102', 300, 3, 'SH', ''], ['a4', '67066G104', 600, 10, 'SH', ''], ['a4', '333333333', 400, 10, 'SH', ''], ['a4', '84670702', 480, 1, 'SH', ''],
    ['a1', '555555555', 900, 9, 'SH', '', 'COM'], ['a4', '555555555', 900, 9, 'SH', '', 'COM'], ['a2', '555555555', 100, 1, 'SH', '', 'SPONSORED ADS']]
  const funds = zip({ 'x/SUBMISSION.tsv': table(['ACCESSION_NUMBER', 'FILING_DATE', 'SUBMISSIONTYPE', 'CIK', 'PERIODOFREPORT'], reports),
    'x/COVERPAGE.tsv': table(['ACCESSION_NUMBER', 'AMENDMENTTYPE'], [['a4', 'RESTATEMENT'], ['a5', 'NEW HOLDINGS']]),
    'x/INFOTABLE.tsv': table(['ACCESSION_NUMBER', 'CUSIP', 'VALUE', 'SSHPRNAMT', 'SSHPRNAMTTYPE', 'PUTCALL', 'TITLEOFCLASS'], held.map((h) => (h.length === 7 ? h : [...h, 'COM']))) })
  const asked: string[] = []
  let broken = ''; let fundsLink = '01sep2026-30nov2026'
  const deps = { now: () => clock, wait: async () => {},
    fetchText: async (url: string) => { asked.push(url); if (broken === url) throw new Error('HTTP 503')
      return url === CLOSES_PAGE ? halves.map((h) => `<a href="/files/data/fails-deliver-data/cnsfails${h}.zip">x</a>`).join('') : `<a href="/files/sets/${fundsLink}_form13f.zip">x</a>` },
    download: async (url: string, to: string) => { asked.push(url); if (broken && url.includes(broken)) throw new Error('HTTP 503')
      const half = /cnsfails(\w+)\.zip/.exec(url)?.[1]
      if (half === '202603a') return false // one that is missing does not cost the year
      fs.writeFileSync(to, half ? zip({ [`cnsfails${half}${half.endsWith('a') ? '.txt' : ''}`]: (half === '202511b' ? '\u00ef\u00bb\u00bf' : '') + rows(half) }) : funds); return true } }
  const reader = createSecMarket(file, deps)
  assert.equal(await reader.read(), null, 'nobody waits for the download'); await reader.settled()
  const value = (await reader.read())!
  assert.ok(isSecMarket(value)); assert.ok(isSecMarket(JSON.parse(fs.readFileSync(file, 'utf8'))))
  const { AAPL, BRKB, XOM, NVDA, DUP, HALF } = value.lines
  assert.deepEqual(AAPL, { last: ['2026-11-27', 222], year_ago: [['2025-12-26', 200], ['2026-01-07', 201]], split: 1, funds: 155, before: ['2025-11-28', 198] }, '100 corrected, 40, 5 added, and 10 whose value is in thousands; the price is the close of the weekday before')
  assert.equal(value.funds!.end, '2026-09-30', 'the quarter most managers report on')
  assert.equal(BRKB.funds, 1, 'a number that lost its first nought'); assert.equal(value.lines['BRK-B'], undefined)
  assert.deepEqual([XOM.year_ago[0], XOM.last[1], XOM.funds, XOM.split], [['2025-12-26', 100], 110, 13, 1], 'one company under two numbers, and both are held')
  assert.deepEqual([NVDA.year_ago[0], NVDA.split, NVDA.funds, value.lines.NVDO], [['2025-12-26', 118], 2, 10, undefined], 'a share keeps its past under a new ticker, and the split was before the funds counted')
  assert.deepEqual([DUP.year_ago, DUP.last[1]], [[], 30], 'the past of another company is not its own')
  assert.deepEqual([HALF.split, HALF.funds], [2, undefined], 'shares counted before a split are not today’s shares')
  assert.equal(value.lines.NOPX, undefined)
  assert.deepEqual([value.lines.ONCO.ads, value.lines.CERT.ads, AAPL.ads], [true, true, undefined], 'a certificate, by the title the funds give it or by its name in the list of closes')
  { // The highest close of the year to the newest one: not where two weeks of it are missing, or a jump can be a split.
    const day = (iso: string) => Date.parse(iso) / DAY; const at = Date.parse('2026-12-30T00:00:00Z')
    const share = (price: (d: number) => number | null): Share => { const days = Array.from({ length: 380 }, (_, i) => day('2025-11-28') + i).filter((d) => price(d) !== null); return { symbol: 'X', name: 'X INC', seen: days[days.length - 1], days, prices: days.map((d) => price(d)!) } }
    const high = async (price: (d: number) => number | null) => (await marketLines(new Map([['1', share(price)]]), null, at)).X.high
    const peak = day('2026-05-05'); const flat = (d: number) => (d === peak ? 118 : d < day('2025-12-10') ? 130 : 100)
    assert.deepEqual(await high(flat), ['2026-05-05', 118], 'what was higher before the year does not count')
    assert.deepEqual(await high((d) => (d >= peak && d < peak + 10 ? null : flat(d))), ['2026-12-12', 100], 'a few days without a close'); assert.equal(await high((d) => (d >= peak && d < peak + 20 ? null : flat(d))), undefined, 'a higher one can be among them')
    for (const after of [60, 52, 96, 150]) assert.equal(await high((d) => (d > peak ? after : 120)), undefined, `from 120 to ${after} can be a split, with a move of its own`)
    assert.deepEqual(await high((d) => (d > peak ? 104 : 120)), ['2026-05-05', 120], 'a bad day')
  }
  // The change over a year from these files alone: only where nothing in between looks like a split.
  assert.deepEqual([XOM.before, XOM.jump, NVDA.before, HALF.before, HALF.jump, DUP.before], [['2025-11-28', 100], undefined, undefined, undefined, '2026-11-06', undefined])
  assert.deepEqual(fs.readdirSync(os.tmpdir()).filter((d) => /^sec-[A-Za-z0-9]{6}$/.test(d)), [], 'the downloads are gone')

  // The next week: the closes again, and the fund reports only when a new set is out.
  const count = () => asked.filter((u) => u.includes('form13f')).length
  const first = asked.length; assert.equal(count(), 1)
  clock += 7 * DAY - 1000; await reader.read(); await reader.settled(); assert.equal(asked.length, first, 'once a week')
  clock += 2000; await reader.read(); await reader.settled(); assert.ok(asked.length > first); assert.equal(count(), 1); assert.equal((await reader.read())!.lines.AAPL.funds, 155)
  fundsLink = '01dec2026-28feb2027'; broken = 'form13f'; clock += 7 * DAY; await reader.read(); await reader.settled()
  assert.deepEqual([(await reader.read())!.funds!.file, (await reader.read())!.lines.AAPL.last], [value.funds!.file, AAPL.last], 'a fund file that fails costs the prices nothing')
  // It is no full read either: which shares are certificates is in there, and without that there is no company list.
  const partly = reader.status(); assert.deepEqual([partly.state, partly.error], ['partly', 'Fund reports not read: HTTP 503.']); assert.ok(Date.parse(partly.retry_at!) - clock <= 6 * 3_600_000, 'not a week later')
  const known = Object.fromEntries(Object.keys(value.lines).map((ticker) => [ticker, {}])); const listed = { of: 99, company: (ticker: string) => known[ticker] }
  assert.deepEqual(reader.rows(listed).map((r) => [r.id, r.state, r.reason, r.companies, r.of]), [['sec-market:prices', 'current', undefined, Object.values(value.lines).filter((l) => recentClose(l, clock)).length, 99],
    ['sec-market:funds', 'part', 'Fund reports not read: HTTP 503.', Object.values(value.lines).filter((l) => l.funds !== undefined).length, 99]], 'a close of months ago is no price')
  // Without the closes there is nothing to read, and the last good file stays.
  const kept = await reader.read(); broken = CLOSES_PAGE; clock += 7 * DAY; await reader.read(); await reader.settled(); assert.deepEqual(await reader.read(), kept)
  halves.splice(0, 6); broken = ''; clock += 6 * 3_600_000; await reader.read(); await reader.settled(); assert.deepEqual(await reader.read(), kept, 'nor when the page lists only part of the year')
  await reader.close()
  for (const damage of ['{', JSON.stringify({ ...value, lines: { A: { last: ['2026-11-27', 0], year_ago: [], split: 1 } } })]) assert.equal(isSecMarket((() => { try { return JSON.parse(damage) } catch { return null } })()), false)
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['sec-market.json'])
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('sec-market: links, zips, fund reports with corrections, closes of a year ago, splits, last good file kept')
