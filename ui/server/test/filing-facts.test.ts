// The daily read of two balance-sheet lines from the SEC (filing-facts.ts).
// It proves: a figure is compared with the same company's figure a year before; the newest quarter wins and an
// older one fills a gap; a failed read keeps the last good file and waits before it tries again; a good file is
// not fetched again within the day; a changed SEC format stops the read instead of saving nonsense.
// Run: npx tsx test/filing-facts.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SEC_TICKERS_URL, createFilingFacts, frameUrl, isFilingFacts, latestFiledQuarter, parseFrame, parseTickers } from '../src/filing-facts'

const DAY = 86_400_000
const start = Date.parse('2026-12-30T06:00:00Z')
assert.deepEqual(latestFiledQuarter(start), { year: 2026, quarter: 3 })
assert.deepEqual(latestFiledQuarter(Date.parse('2026-11-10T00:00:00Z')), { year: 2026, quarter: 2 }, 'six weeks after a quarter ends most filers are not in yet')
assert.deepEqual(latestFiledQuarter(Date.parse('2027-01-20T00:00:00Z')), { year: 2026, quarter: 3 })
assert.match(frameUrl('order_book', { year: 2026, quarter: 3 }), /us-gaap\/RevenueRemainingPerformanceObligation\/USD\/CY2026Q3I\.json$/)

const TAG = { order_book: 'RevenueRemainingPerformanceObligation', plant: 'PropertyPlantAndEquipmentNet' }
const frame = (line: keyof typeof TAG, ccp: string, rows: [number, number][]) => ({ taxonomy: 'us-gaap', tag: TAG[line], ccp, uom: 'USD', data: rows.map(([cik, val]) => ({ cik, val, end: `${ccp.slice(2, 6)}-0${Number(ccp[7]) * 3}-30`, accn: '0000000001-26-000001' })) })
const facts = parseFrame(frame('plant', 'CY2026Q3I', [[1, 50], [2, 0], [3, -4]]), 'plant', { year: 2026, quarter: 3 })
assert.deepEqual([...facts.keys()], [1, 2], 'a reported zero is a figure, a negative balance is not')
assert.throws(() => parseFrame(frame('plant', 'CY2026Q2I', []), 'plant', { year: 2026, quarter: 3 }), /unexpected form/)
assert.throws(() => parseTickers({}), /empty/)

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'filing-facts-'))
try {
  const file = path.join(dir, 'state', 'filing-facts.json')
  let clock = start
  let broken = false
  const asked: string[] = []
  const table: Record<string, [number, number][]> = {
    'order_book CY2026Q3I': [[10, 150], [40, 0], [50, 9]], 'order_book CY2025Q3I': [[10, 100], [20, 80], [40, 60], [50, 0]], // 20 last gave its order book in June
    'order_book CY2026Q2I': [[10, 999], [20, 120], [40, 90]], 'order_book CY2025Q2I': [[10, 1], [20, 100], [40, 30]],
    'plant CY2026Q3I': [[10, 70], [30, 5]], 'plant CY2025Q3I': [[10, 50]], // 30 is new: nothing to compare with
  }
  const deps = { now: () => clock, wait: async () => {}, fetchJson: async (url: string) => {
    asked.push(url)
    if (broken) throw new Error('HTTP 503')
    if (url === SEC_TICKERS_URL) return { 0: { cik_str: 10, ticker: 'AAA', title: 'A' }, 1: { cik_str: 10, ticker: 'AAA-B', title: 'A' }, 2: { cik_str: 20, ticker: 'BBB', title: 'B' }, 3: { cik_str: 30, ticker: 'CCC', title: 'C' }, 4: { cik_str: 40, ticker: 'DDD', title: 'D' }, 5: { cik_str: 50, ticker: 'EEE', title: 'E' } }
    const [, tag, ccp] = /us-gaap\/(\w+)\/USD\/(CY\d{4}Q\dI)\.json$/.exec(url)!
    const line = tag === TAG.plant ? 'plant' : 'order_book'
    return frame(line, ccp, table[`${line} ${ccp}`] ?? [])
  } }
  const reader = createFilingFacts(file, deps)
  assert.equal(await reader.read(), null, 'the first reader is not held up by the download')
  await reader.settled()
  const value = (await reader.read())!
  assert.ok(isFilingFacts(value)); assert.equal(value.newest_end, '2026-09-30')
  assert.deepEqual([value.companies.AAA.order_book!.now, value.companies.AAA.order_book!.prior], [150, 100], 'the newest quarter, against the same quarter a year before')
  assert.deepEqual([value.companies.DDD.order_book!.now, value.companies.DDD.order_book!.prior], [0, 60], 'an order book that fell to nothing is never replaced by an older, better quarter')
  assert.equal(value.companies.EEE, undefined, 'growth from nothing has no percentage')
  assert.deepEqual(value.companies['AAA-B'], value.companies.AAA, 'both share classes')
  assert.deepEqual([value.companies.BBB.order_book!.now, value.companies.BBB.order_book!.end], [120, '2026-06-30'], 'an older quarter where the newest has none, with its own date')
  assert.equal(value.companies.CCC, undefined)
  assert.equal(value.companies.AAA.plant!.url, 'https://www.sec.gov/Archives/edgar/data/10/000000000126000001/')
  const first = asked.length
  assert.ok(first <= 17, `a whole market for ${first} requests`)

  clock += DAY - 1000; await reader.read(); await reader.settled(); assert.equal(asked.length, first, 'not asked again within the day')
  broken = true; clock += 2000; await reader.read(); await reader.settled()
  assert.equal(asked.length, first + 1); assert.deepEqual(await reader.read(), value, 'a failed read keeps the last good numbers')
  clock += 30 * 60_000; await reader.read(); await reader.settled(); assert.equal(asked.length, first + 1, 'and waits an hour before trying again')
  broken = false; clock += 31 * 60_000; await reader.read(); await reader.settled(); assert.ok(asked.length > first + 2)
  await reader.close()

  const count = asked.length
  const next = createFilingFacts(file, deps)
  assert.equal((await next.read())!.newest_end, '2026-09-30', 'a restart reads the saved file'); await next.settled(); assert.equal(asked.length, count)
  await next.close()
  fs.writeFileSync(file, '{"companies":')
  const damaged = createFilingFacts(file, deps)
  assert.equal(await damaged.read(), null); await damaged.settled(); assert.ok(isFilingFacts(await damaged.read()), 'a damaged file is read again from the filings')
  await damaged.close(); await damaged.read(); await damaged.settled()
  // Closing in the middle of a download ends at once and saves nothing.
  const cut = path.join(dir, 'cut', 'filing-facts.json')
  const slow = createFilingFacts(cut, { ...deps, fetchJson: (_url, closing) => new Promise((_resolve, reject) => { closing.addEventListener('abort', () => reject(closing.reason)) }) })
  await slow.read(); await slow.close(); assert.equal(fs.existsSync(cut), false)
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['filing-facts.json'], 'no half-written file is left behind')
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
console.log('filing-facts: a year apart, newest first, last good file kept, one read a day')
