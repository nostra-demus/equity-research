// Commodity pulse (news/commodity-pulse.ts) — the per-subject snapshot behind /api/swarm/pulse.
// Tests the pure parsers (CNBC restQuote batch rows with comma-thousands numbers, CFTC COT rows matched on
// the exact contract code and ranked against three years, the recurring-reports calendar with a frozen
// clock), the reads a tile is made of (the move of a settled session, the year, tight-or-plentiful),
// config sanitization (hosts can
// never come from config), the shipped frameworks/commodity/pulse_sources.json shape, and the full
// getPulse flow with injected deps: happy path, honest absence (a dead-contract row like @ALI.1, a
// symbol missing from a good batch, unmatched COT market, null previous close → null change),
// serve-cached within TTL (no refetch), keep-previous + stale:true on batch failure, and the
// single-flight guard (two concurrent calls, one fetch per source). Isolated tmpdirs, stubbed fetch,
// no network. Run: npx tsx test/commodity-pulse.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { NEWS } from '../src/config'
import { canonicalJsonText } from '../src/canonical-json'
import {
  getPulse,
  loadPulseConfig,
  parseCnbcQuotes,
  parseCotRows,
  nextReports,
  buildCotUrl,
  buildCnbcQuoteUrl,
  readCurve,
  readTrend,
  withSettledMove,
  yearOutSymbols,
  type CnbcQuote,
  type PulseDeps,
  type PulsePrice,
} from '../src/news/commodity-pulse'
import { buildCnbcYearChartUrl, parseCnbcBars } from '../src/news/cnbc-quote'

let passed = 0
async function check(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn()
    passed++
    console.log(`  ok  ${name}`)
  } catch (e: any) {
    console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`)
    process.exitCode = 1
  }
}

// getPulse is gated on NEWS.pulseEnabled, which freezes at config import — a hostile env would make
// every check below fail for the wrong reason, so bail out honestly instead.
if (!NEWS.pulseEnabled) {
  console.log('commodity-pulse.test.ts: skipped (NEWS_PULSE_ENABLED=0 in this environment)')
  process.exit(0)
}

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// 2026-07-08 is a Wednesday (UTC day 3) — the frozen clock every calendar assertion keys off.
const T0 = Date.parse('2026-07-08T12:00:00Z')
const WED = new Date(T0)
const tmpdirs: string[] = []
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-')); tmpdirs.push(d); return d }

// ---- pure parser: CNBC restQuote batch ----

// CNBC's last_time carries a UTC offset ("-0400") — 07:59:02-0400 is 11:59:02Z.
const GC_ROW = { symbol: '@GC.1', name: "Gold COMEX (Aug'26)", last: '3,340.50', previous_day_closing: '3,325.00', last_time: '2026-07-08T07:59:02.000-0400' }
const SB_ROW = { symbol: '@SB.1', name: "Sugar #11 (Oct'26)", last: '14.86', last_time: '2026-07-08T07:59:02.000-0400' } // no previous_day_closing
const SB_NO_TIME_ROW = { symbol: '@SB.1', name: "Sugar #11 (Oct'26)", last: '14.86' }
const NG_DEAD_ROW = { symbol: '@NG.1', name: "Natural Gas (Nov'20)" } // dead contract: no last / no time
const cnbcBody = (rows: unknown) => JSON.stringify({ FormattedQuoteResult: { FormattedQuote: rows } })

await check('parseCnbcQuotes strips comma thousands separators and normalizes last_time to ISO UTC', () => {
  const m = parseCnbcQuotes(JSON.parse(cnbcBody([GC_ROW, SB_ROW])))
  assert.equal(m.size, 2)
  const noSettle = { settlePrice: null, settleDate: null, expirationDate: null, settled: false }
  assert.deepEqual(m.get('@GC.1'), { symbol: '@GC.1', last: 3340.5, prevClose: 3325.0, asOf: '2026-07-08T11:59:02.000Z', name: "Gold COMEX (Aug'26)", ...noSettle })
  assert.deepEqual(m.get('@SB.1'), { symbol: '@SB.1', last: 14.86, prevClose: null, asOf: '2026-07-08T11:59:02.000Z', name: "Sugar #11 (Oct'26)", ...noSettle }, 'missing previous_day_closing → null, not 0')
})

await check('parseCnbcQuotes: a dead-contract row (no usable last) gets NO entry — honest absence', () => {
  const m = parseCnbcQuotes(JSON.parse(cnbcBody([GC_ROW, NG_DEAD_ROW])))
  assert.equal(m.size, 1)
  assert.equal(m.get('@NG.1'), undefined, "the @ALI.1-style dead row is omitted, never faked")
})

await check('parseCnbcQuotes: a single bare FormattedQuote object (not array) still parses; garbage → empty', () => {
  const single = parseCnbcQuotes(JSON.parse(JSON.stringify({ FormattedQuoteResult: { FormattedQuote: GC_ROW } })))
  assert.equal(single.size, 1)
  assert.equal(single.get('@GC.1')!.last, 3340.5)
  assert.equal(parseCnbcQuotes({ FormattedQuoteResult: {} }).size, 0)
  assert.equal(parseCnbcQuotes('garbage').size, 0)
  assert.equal(parseCnbcQuotes(null).size, 0)
  // a non-numeric last ("N/A", "unch") is not a price
  assert.equal(parseCnbcQuotes(JSON.parse(cnbcBody([{ symbol: '@X.1', last: 'N/A' }]))).size, 0)
})

// ---- pure parser: CFTC COT rows ----

const gold = (date: string, long: string, short: string, open = '500000', code = '088691') => ({
  market_and_exchange_names: 'GOLD - COMMODITY EXCHANGE INC.',
  cftc_contract_market_code: code,
  report_date_as_yyyy_mm_dd: `${date}T00:00:00.000`,
  m_money_positions_long_all: long,
  m_money_positions_short_all: short,
  open_interest_all: open,
})
const COT_ROWS = [gold('2026-07-07', '250000', '50000'), gold('2026-06-30', '240000', '60000')]
const dayBefore = (iso: string, days: number) => new Date(Date.parse(iso) - days * 86_400_000).toISOString().slice(0, 10)

await check('parseCotRows: net from latest report, prev/change from the prior one', () => {
  const cot = parseCotRows(COT_ROWS, '088691', WED)
  assert.deepEqual(cot, {
    market: 'GOLD - COMMODITY EXCHANGE INC.', managed_money_net: 200000, prev_net: 180000, change: 20000,
    report_date: '2026-07-07', source: 'cftc', net_share_pct: 40, percentile: null, weeks: 2,
  }, 'two weeks of history cannot rank anything, so the rank is null')
})

await check('parseCotRows takes only the exact contract, however alike the names are', () => {
  const rows = [...COT_ROWS, gold('2026-07-07', '9000', '1000', '20000', '088695')]
  assert.equal(parseCotRows(rows, '088691', WED)!.managed_money_net, 200000)
  assert.equal(parseCotRows(rows, '088695', WED)!.managed_money_net, 8000)
  assert.equal(parseCotRows(COT_ROWS, '080732', WED), null)
})

await check('parseCotRows ranks the share of open contracts, not the raw count', () => {
  // 120 weeks at 10% net of a 100k market, then 12k net of a 400k market: the biggest count, the smallest share
  const rows = Array.from({ length: 120 }, (_, i) => gold(dayBefore('2026-06-30', i * 7), '11000', '1000', '100000'))
  const cot = parseCotRows([gold('2026-07-07', '13000', '1000', '400000'), ...rows], '088691', WED)!
  assert.equal(cot.net_share_pct, 3)
  assert.equal(cot.weeks, 121)
  assert.equal(cot.percentile, 1, 'the lowest share of the window')
})

await check('parseCotRows: honest nulls — single report, a contract no longer reported, non-array input', () => {
  const one = parseCotRows([gold('2026-07-07', '100', '40')], '088691', WED)
  assert.equal(one!.managed_money_net, 60)
  assert.equal(one!.prev_net, null)
  assert.equal(one!.change, null)
  assert.equal(parseCotRows([gold('2026-05-26', '100', '40')], '088691', WED), null, 'six weeks old is not a current position')
  assert.equal(parseCotRows({ not: 'an array' }, '088691', WED), null)
})

// ---- the reads a tile is made of ----

// A real row shape (WTI, evening of 2026-10-01: the day has settled and the next session is trading).
const CL_ROW = {
  symbol: '@CL.1', name: "WTI Crude (Nov'26)", last: '93.01', previous_day_closing: '92.87', last_time: '2026-10-01T18:41:09.000-0400',
  settlePrice: '92.87', settleDate: '2026-10-01', expiration_date: '2026-10-20',
}
const quote = (row: object) => [...parseCnbcQuotes(JSON.parse(cnbcBody([row]))).values()][0]

await check('a quote knows whether its session has settled', () => {
  assert.equal(quote(CL_ROW).settled, false, 'evening trade on the settlement date belongs to the next session')
  assert.equal(quote({ ...CL_ROW, last_time: '2026-10-01T13:29:00.000-0400' }).settled, true, 'the same date before the close')
  assert.equal(quote({ ...CL_ROW, last_time: '2026-10-01' }).settled, true, 'a bare date is a close')
  assert.equal(quote({ ...CL_ROW, last_time: '2026-10-02T03:10:00.000-0400' }).settled, false, 'the next morning is live')
  assert.equal(quote({ ...CL_ROW, settleDate: undefined }).settled, false)
})

await check('parseCnbcBars: dated closes, oldest first; no-price markers and junk are dropped', () => {
  const bar = (tradeTime: string, close: string) => ({ tradeTime, close, tradeTimeinMills: 0 })
  const bars = parseCnbcBars({ barData: { priceBars: [bar('20261228000000', '5,637'), bar('20261224000000', '5700.0000'), bar('20261223000000', '-9999401.0000'), { close: '1' }] } })
  assert.deepEqual(bars, [{ date: '2026-12-24', close: 5700 }, { date: '2026-12-28', close: 5637 }])
  assert.deepEqual(parseCnbcBars('garbage'), [])
  assert.equal(buildCnbcYearChartUrl('@CC.1'), 'https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol=%40CC.1')
})

const price = (over: Partial<PulsePrice> = {}): PulsePrice => ({
  symbol: '@CC.1', last: 5637, prev_close: null, change_pct: null, unit: 'USD/t', as_of: '2026-12-28T18:29:00.000Z', source: 'cnbc',
  settled: true, settle_date: '2026-12-28', contract_since: null, ...over,
})
const year = (first: number, last: number, end = '2026-12-28'): { date: string; close: number }[] =>
  Array.from({ length: 366 }, (_, i) => ({ date: dayBefore(end, 365 - i), close: first + ((last - first) * i) / 365 }))

await check('withSettledMove: a finished day is measured from the close before it', () => {
  const bars = [{ date: '2026-12-24', close: 5700 }, { date: '2026-12-28', close: 5637 }]
  const moved = withSettledMove(price(), bars)
  assert.equal(moved.prev_close, 5700)
  assert.equal(moved.change_pct, -1.11)
  assert.equal(withSettledMove(price(), undefined).change_pct, null, 'no closes → no claim')
  assert.equal(withSettledMove(price(), [{ date: '2026-12-15', close: 5700 }]).change_pct, null, 'a close from another week is not the one before')
  const wed = price({ last: 110, settle_date: '2026-12-16' })
  const mon = { date: '2026-12-14', close: 100 }
  assert.equal(withSettledMove(wed, [mon]).change_pct, null, 'Tuesday is missing: two days are never shown as one')
  assert.equal(withSettledMove(price(), [bars[0]]).change_pct, null, 'the closes stop before the session: a holiday and a missing day look the same')
  assert.equal(withSettledMove(price({ settle_date: '2026-12-21' }), [{ date: '2026-12-18', close: 5700 }]).change_pct, -1.11, 'only a weekend in between')
  assert.equal(withSettledMove(price({ contract_since: '2026-12-25' }), bars).change_pct, null, 'the step between two contracts is not a price move')
  assert.equal(withSettledMove(price({ contract_since: '2026-12-24' }), bars).change_pct, -1.11)
  const live = price({ settled: false, prev_close: 5700, change_pct: -1.11 })
  assert.equal(withSettledMove(live, bars), live)
})

await check('readTrend: a year ending at the current price, or nothing', () => {
  const t = readTrend(price(), year(6000, 5650))!
  assert.equal(t.from, '2025-12-28')
  assert.equal(t.change_pct, -6.05)
  assert.ok(t.points.length <= 61)
  assert.equal(t.points[0], 6000)
  assert.equal(t.points.at(-1), 5637, 'the line ends where the price is')
  assert.equal(readTrend(price(), year(6000, 5650).slice(60)), undefined, 'ten months is not a year')
  assert.equal(readTrend(price(), year(6000, 5650, '2026-12-10')), undefined, 'closes that stopped weeks ago')
  assert.equal(readTrend(price(), year(60, 56.5)), undefined, 'closes in another unit')
})

await check('readCurve compares the same delivery month a year apart, both settled the same day', () => {
  const front = quote(CL_ROW)
  const far = (settlePrice: string, over: object = {}): CnbcQuote =>
    quote({ ...CL_ROW, symbol: '@CL.13', name: "WTI Crude (Nov'27)", settlePrice, expiration_date: '2027-10-20', ...over })
  assert.deepEqual(readCurve(front, [far('74.30')]), { state: 'tight', spread_pct: 24.99, near: "WTI Crude (Nov'26)", far: "WTI Crude (Nov'27)", settle_date: '2026-10-01' })
  assert.equal(readCurve(front, [far('97.00')])!.state, 'plentiful')
  assert.equal(readCurve(front, [far('93.50')])!.state, 'balanced')
  assert.equal(readCurve(front, [far('74.30', { settleDate: '2026-09-30' })]), undefined, 'two different days')
  assert.equal(readCurve(front, [far('74.30', { expiration_date: '2027-08-20' })]), undefined, 'another season')
  assert.equal(readCurve(front, [undefined]), undefined)
  assert.deepEqual(yearOutSymbols('@CL.1', 12), ['@CL.12', '@CL.13', '@CL.14'])
  assert.deepEqual(yearOutSymbols('@SB.1', 4), ['@SB.4', '@SB.5', '@SB.6'])
})

// ---- pure parser: the recurring-reports calendar (frozen Wednesday) ----

await check('nextReports: weekday → the next such day AFTER now; cadence words → null; never invents dates', () => {
  const entries = 'CFTC Commitments of Traders (weekly, Friday); EIA weekly storage (Thursday); USDA WASDE (monthly); Some Report.'
  const reports = nextReports(entries, WED)
  assert.equal(reports.length, 4)
  assert.deepEqual(reports[0], { name: 'CFTC Commitments of Traders (weekly, Friday)', cadence: 'weekly', next: '2026-07-10' })
  assert.deepEqual(reports[1], { name: 'EIA weekly storage (Thursday)', cadence: 'weekly', next: '2026-07-09' })
  assert.deepEqual(reports[2], { name: 'USDA WASDE (monthly)', cadence: 'monthly', next: null })
  assert.deepEqual(reports[3], { name: 'Some Report', cadence: 'scheduled', next: null })
})

await check('nextReports: today never counts as "next"; COT implies Friday; abbreviations and plurals work', () => {
  const r = nextReports('Mid-week report (Wednesday); weekly CFTC COT; Baker Hughes rig count (Fri)', WED)
  assert.equal(r[0].next, '2026-07-15', 'a Wednesday report seen on Wednesday points to NEXT week, never today')
  assert.equal(r[1].next, '2026-07-10', "'COT' with no weekday named still resolves to the CFTC Friday")
  assert.equal(r[2].next, '2026-07-10', "'(Fri)' abbreviation resolves")
  // 'COTTON monthly review' must NOT read 'COT' out of 'COTTON'
  const cotton = nextReports('COTTON monthly review', WED)
  assert.deepEqual(cotton[0], { name: 'COTTON monthly review', cadence: 'monthly', next: null })
})

await check('nextReports parses a real profile section: marker line, wrapped entries, section fences', () => {
  const section = [
    '',
    '- **Benchmark / grade:** LBMA Gold Price.',
    '',
    '**Recurring reports (catalysts):** FOMC decisions + dot plot; weekly CFTC COT (Fridays); WGC quarterly Gold Demand',
    'Trends; UNICA Centre-South bi-weekly data.',
    '',
    '---',
  ].join('\n')
  const r = nextReports(section, WED)
  assert.equal(r.length, 4)
  assert.deepEqual(r[0], { name: 'FOMC decisions + dot plot', cadence: 'scheduled', next: null })
  assert.deepEqual(r[1], { name: 'weekly CFTC COT (Fridays)', cadence: 'weekly', next: '2026-07-10' })
  assert.deepEqual(r[2], { name: 'WGC quarterly Gold Demand Trends', cadence: 'quarterly', next: null }, 'the wrapped line is rejoined')
  assert.deepEqual(r[3], { name: 'UNICA Centre-South bi-weekly data', cadence: 'fortnightly', next: null })
})

// ---- config loading + sanitization ----

await check('loadPulseConfig ignores any value containing :// — hosts can never come from config', () => {
  const dir = tmp()
  const file = path.join(dir, 'pulse_sources.json')
  fs.writeFileSync(file, JSON.stringify({
    cot_dataset: 'https://evil.example/resource/x.json',
    subjects: {
      GOLD: { cnbc: 'https://evil.example/gc', unit: 'USD/troy oz', cot_code: '088691' },
      SUGAR: { cnbc: '@sb.1', unit: 'US¢/lb', cot_code: "0') OR 1=1", contracts_per_year: 99 },
    },
  }))
  const cfg = loadPulseConfig(file)
  assert.ok(cfg)
  assert.equal(cfg!.subjects.GOLD.cnbc, undefined, 'a URL-shaped symbol is dropped')
  assert.equal(cfg!.subjects.GOLD.cotCode, '088691')
  assert.equal(cfg!.subjects.SUGAR.cotCode, undefined, 'a contract code is quoted into the query, so only plain codes pass')
  assert.equal(cfg!.subjects.SUGAR.contractsPerYear, undefined)
  assert.equal(cfg!.subjects.SUGAR.cnbc, '@SB.1', 'symbols normalize to CNBC uppercase')
  assert.equal(cfg!.cotResource, '/resource/72hh-3qpy.json', 'a ://-carrying dataset falls back to the default resource')
  assert.equal(loadPulseConfig(path.join(dir, 'missing.json')), null)
  const cot = new URL(buildCotUrl('2026-06-17', ['088691', '067651'], cfg!.cotResource))
  assert.equal(cot.origin + cot.pathname, 'https://publicreporting.cftc.gov/resource/72hh-3qpy.json')
  assert.equal(cot.searchParams.get('$where'), "report_date_as_yyyy_mm_dd > '2026-06-17' AND cftc_contract_market_code in('088691','067651')")
  assert.equal(
    buildCnbcQuoteUrl(['@GC.1', '@SB.1']),
    'https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol?symbols=%40GC.1%7C%40SB.1&requestMethod=itv&noform=1&partnerId=2&fund=1&output=json',
    'symbols pipe-joined then URL-encoded, host hardcoded',
  )
})

await check('the shipped frameworks/commodity/pulse_sources.json carries all 12 subjects, fully specified', () => {
  const cfg = loadPulseConfig(path.join(REPO, 'frameworks', 'commodity', 'pulse_sources.json'))
  assert.ok(cfg, 'shipped config loads')
  const expect = ['GOLD', 'SUGAR', 'CRUDE-OIL', 'NATURAL-GAS', 'COPPER', 'ALUMINIUM', 'WHEAT', 'CORN', 'SOYBEANS', 'COFFEE', 'COCOA', 'COTTON']
  assert.deepEqual(Object.keys(cfg!.subjects).sort(), [...expect].sort())
  for (const s of expect) {
    const src = cfg!.subjects[s]
    assert.ok(src.cnbc, `${s} has a CNBC symbol`)
    assert.match(src.cnbc!, /^@[A-Z0-9.]+$/, `${s} symbol looks like a CNBC front-month symbol`)
    assert.ok(src.unit, `${s} has a quote unit`)
    assert.ok(src.group, `${s} has a heading`)
    if (s !== 'ALUMINIUM') assert.ok(src.cotCode, `${s} has a CFTC contract code`)
  }
  assert.equal(cfg!.subjects.GOLD.cnbc, '@GC.1')
  assert.equal(cfg!.subjects.WHEAT.cnbc, '@W.1')
  assert.equal(cfg!.subjects.ALUMINIUM.cnbc, '@ALI.1', 'kept as the seed even though currently a dead contract')
  assert.equal(cfg!.subjects['CRUDE-OIL'].cotCode, '067651', 'NYMEX WTI, the contract the price comes from — not ICE Europe WTI')
  assert.equal(cfg!.subjects.GOLD.contractsPerYear, undefined, "gold's futures gap follows interest rates, not supply")
  assert.equal(cfg!.cotResource, '/resource/72hh-3qpy.json')
})

// ---- getPulse: fixture repo + stubbed fetch ----

function makeRepo(): string {
  const repo = tmp()
  const fw = path.join(repo, 'frameworks', 'commodity')
  fs.mkdirSync(fw, { recursive: true })
  fs.writeFileSync(path.join(fw, 'pulse_sources.json'), JSON.stringify({
    price_source: 'cnbc',
    cot_dataset: 'publicreporting.cftc.gov/resource/72hh-3qpy.json',
    subjects: {
      GOLD: { cnbc: '@GC.1', unit: 'USD/troy oz', group: 'Metals', cot_code: '088691' },
      'NATURAL-GAS': { cnbc: '@NG.1', unit: 'USD/MMBtu', contracts_per_year: 12, cot_code: '023651' },
      SUGAR: { cnbc: '@SB.1', unit: 'US¢/lb', contracts_per_year: 4, cot_code: '080732' },
    },
  }))
  fs.writeFileSync(path.join(fw, 'COMMODITY_PROFILES.md'), [
    '# Commodity Profiles',
    '',
    '## GOLD',
    '',
    '- **Benchmark / grade:** LBMA Gold Price.',
    '',
    '**Recurring reports (catalysts):** weekly CFTC COT (Fridays); USDA WASDE (monthly).',
    '',
    '---',
    '',
    '## NATURAL-GAS',
    '',
    '**Recurring reports (catalysts):** EIA weekly storage (Thu 10:30 ET); weekly CFTC COT.',
  ].join('\n'))
  const run = path.join(repo, 'commodity', 'runs', 'GOLD')
  fs.mkdirSync(run, { recursive: true })
  fs.writeFileSync(path.join(run, 'decision_record.json'), JSON.stringify({ action: 'Hold', post_mortem_action: 'Trim', decision_date: '2026-07-01' }))
  return repo
}

function makeManifest(id: string) {
  // a variable (not an inline literal) so the extra subjectsSource key — which the real SwarmManifest
  // carries and the pulse reads for the reports calendar — passes into PulseDeps structurally
  return {
    id,
    wire: { pulse: 'frameworks/commodity/pulse_sources.json' },
    runsRoot: 'commodity/runs',
    runRootTemplate: 'commodity/runs/{COMMODITY}',
    placeholder: 'COMMODITY',
    subjectsSource: 'frameworks/commodity/COMMODITY_PROFILES.md',
  }
}

function makeFetch() {
  const calls = { cnbc: 0, cftc: 0, chart: 0 }
  const state = { fail: false }
  const fetchFn = (async (input: any) => {
    const url = String(input)
    // route by the PARSED host, not a substring — matches how production pins its hosts (and keeps
    // CodeQL's incomplete-url-substring-sanitization check quiet, even though this is only a stub)
    const host = new URL(url).host
    if (host === 'quote.cnbc.com') {
      calls.cnbc++
      if (state.fail) throw new Error('stub network down')
      // the batch answers for GC + SB; NG is a dead contract (row present, no usable quote)
      return new Response(cnbcBody([GC_ROW, SB_ROW, NG_DEAD_ROW]), { status: 200 })
    }
    if (host === 'publicreporting.cftc.gov') {
      calls.cftc++
      if (state.fail) throw new Error('stub network down')
      return new Response(JSON.stringify(COT_ROWS), { status: 200 })
    }
    if (host === 'ts-api.cnbc.com') {
      calls.chart++
      if (state.fail || !url.includes('%40GC.1')) return new Response('Access Denied', { status: 403 })
      return new Response(JSON.stringify({ barData: { priceBars: year(2900, 3325, '2026-07-07').map((b) => ({ tradeTime: `${b.date.replaceAll('-', '')}000000`, close: b.close.toFixed(4) })) } }), { status: 200 })
    }
    throw new Error(`unexpected url: ${url}`)
  }) as typeof fetch
  return { fetchFn, calls, state }
}

const at = (ms: number) => () => new Date(ms)
const PRICE_TTL_MS = NEWS.pulsePriceTtlMin * 60_000
const COT_TTL_MS = NEWS.pulseCotTtlHours * 3_600_000

await check('getPulse returns null for an unknown swarm and for a manifest with no wire.pulse', async () => {
  assert.equal(await getPulse('definitely-not-a-swarm'), null)
  assert.equal(await getPulse('x', { manifest: { id: 'x' } }), null)
})

// NOTE: the NEWS.pulseEnabled=false → null branch is intentionally NOT exercised here. NEWS freezes
// from process.env at config import, and PulseDeps (a fixed public contract) carries no enabled knob —
// flipping it would need a subprocess with NEWS_PULSE_ENABLED=0, which isn't worth a one-line guard.

// shared fixture across the next three checks: happy path → within-TTL reuse → batch failure keeps cache
const repo = makeRepo()
const stateDir = tmp()
const manifest = makeManifest('pulse-test')
const { fetchFn, calls, state } = makeFetch()
const deps = (nowMs: number): PulseDeps => ({ manifest, fetchFn, now: at(nowMs), stateDir, repoRoot: repo })

await check('getPulse happy path: prices, COT, reports, verdict — and honest absence per subject', async () => {
  const snap = await getPulse('pulse-test', deps(T0))
  assert.ok(snap)
  assert.equal(snap!.swarm, 'pulse-test')
  assert.equal(snap!.stale, false)
  assert.equal(snap!.as_of, new Date(T0).toISOString())
  assert.deepEqual(Object.keys(snap!.subjects).sort(), ['GOLD', 'NATURAL-GAS', 'SUGAR'])

  const goldSub = snap!.subjects.GOLD
  assert.deepEqual(goldSub.price, {
    symbol: '@GC.1', last: 3340.5, prev_close: 3325, change_pct: 0.47,
    unit: 'USD/troy oz', as_of: '2026-07-08T11:59:02.000Z', source: 'cnbc', label: "Gold COMEX (Aug'26)",
    settled: false, settle_date: null, contract_since: null,
  }, 'comma-separated strings parsed; change recomputed from last/prev; contract label carried')
  assert.deepEqual(goldSub.cot, {
    market: 'GOLD - COMMODITY EXCHANGE INC.', managed_money_net: 200000, prev_net: 180000,
    change: 20000, report_date: '2026-07-07', source: 'cftc', net_share_pct: 40, percentile: null, weeks: 2,
  })
  assert.equal(goldSub.group, 'Metals')
  assert.equal(goldSub.trend!.change_pct, 15.19, 'a year of closes, ending at the live price')
  assert.equal(snap!.subjects.SUGAR.trend, undefined, 'a refused chart is an absent line, and nothing else is lost')
  assert.deepEqual(goldSub.reports, [
    { name: 'weekly CFTC COT (Fridays)', cadence: 'weekly', next: '2026-07-10' },
    { name: 'USDA WASDE (monthly)', cadence: 'monthly', next: null },
  ])
  assert.deepEqual(goldSub.verdict, { action: 'Trim', at: '2026-07-01' }, 'the call after the second look, as on its own page')

  const sugar = snap!.subjects.SUGAR
  assert.deepEqual(sugar.price, {
    symbol: '@SB.1', last: 14.86, prev_close: null, change_pct: null,
    unit: 'US¢/lb', as_of: '2026-07-08T11:59:02.000Z', source: 'cnbc', label: "Sugar #11 (Oct'26)",
    settled: false, settle_date: null, contract_since: null,
  }, 'null previous close → change_pct null, never a fake 0-based move')
  assert.equal(sugar.cot, undefined, 'no matching COT market → omitted')
  assert.equal(sugar.reports, undefined, 'no profile section → omitted')

  const ng = snap!.subjects['NATURAL-GAS']
  assert.equal(ng.price, undefined, 'a dead-contract row in a good batch is omitted, never faked')
  assert.equal(ng.cot, undefined)
  assert.equal(ng.verdict, undefined, 'no decision_record.json yet → omitted')
  assert.deepEqual(ng.reports, [
    { name: 'EIA weekly storage (Thu 10:30 ET)', cadence: 'weekly', next: '2026-07-09' },
    { name: 'weekly CFTC COT', cadence: 'weekly', next: '2026-07-10' },
  ])

  assert.equal(calls.cnbc, 1, 'ONE batch call covers every symbol')
  assert.equal(calls.cftc, 1)
  const persisted = JSON.parse(fs.readFileSync(path.join(stateDir, 'commodity-pulse.json'), 'utf8'))
  assert.ok(persisted['pulse-test']?.prices?.GOLD, 'snapshot persisted under the state dir for restart warm-start')
  assert.equal(
    fs.existsSync(path.join(stateDir, 'commodity-pulse-history')), false,
    'ordinary cockpit polling does not create an unbounded point-in-time archive',
  )
})

await check('a quote without last_time is stamped at its archived price snapshot, never after it', async () => {
  const repoNoTime = makeRepo()
  const stateNoTime = tmp()
  const manifestNoTime = makeManifest('pulse-no-last-time')
  const fetchNoTime = (async (input: any) => {
    const host = new URL(String(input)).host
    if (host === 'quote.cnbc.com') {
      return new Response(cnbcBody([GC_ROW, SB_NO_TIME_ROW]), { status: 200 })
    }
    if (host === 'publicreporting.cftc.gov') {
      return new Response(JSON.stringify(COT_ROWS), { status: 200 })
    }
    throw new Error(`unexpected url: ${String(input)}`)
  }) as typeof fetch
  let clockReads = 0
  const advancingNow = () => new Date(clockReads++ < 3 ? T0 : T0 + 5_000)
  const snap = await getPulse('pulse-no-last-time', {
    manifest: manifestNoTime, fetchFn: fetchNoTime, now: advancingNow,
    stateDir: stateNoTime, repoRoot: repoNoTime, requirePriceHistory: true,
  })
  assert.ok(snap)
  assert.equal(snap!.subjects.SUGAR.price!.as_of, new Date(T0).toISOString())
  const historyDir = path.join(
    stateNoTime, 'commodity-pulse-history', createHash('sha256').update('pulse-no-last-time').digest('hex'),
  )
  const historical = JSON.parse(fs.readFileSync(path.join(historyDir, fs.readdirSync(historyDir)[0]), 'utf8'))
  assert.equal(historical.priceAt, T0)
  assert.ok(Date.parse(historical.prices.SUGAR.as_of) <= historical.priceAt)
})

await check('headless preflight archives exactly the within-TTL price half it will use', async () => {
  const snap = await getPulse('pulse-test', { ...deps(T0 + 30_000), requirePriceHistory: true })
  assert.ok(snap)
  const historyDir = path.join(
    stateDir, 'commodity-pulse-history', createHash('sha256').update('pulse-test').digest('hex'),
  )
  const historyFiles = fs.readdirSync(historyDir)
  assert.equal(historyFiles.length, 1, 'the exact price half is retained for point-in-time research')
  const historical = JSON.parse(fs.readFileSync(path.join(historyDir, historyFiles[0]), 'utf8'))
  const material = { swarm: historical.swarm, priceAt: historical.priceAt, prices: historical.prices }
  const digest = createHash('sha256').update(canonicalJsonText(material)).digest('hex')
  assert.equal(historical.snapshot_sha256, `sha256:${digest}`)
  assert.equal(historyFiles[0], `${T0}-${digest}.json`, 'the immutable filename binds time and content')
})

await check('getPulse serves the cache within TTL — no refetch', async () => {
  const snap = await getPulse('pulse-test', deps(T0 + 60_000))
  assert.ok(snap)
  assert.equal(snap!.stale, false)
  assert.equal(snap!.subjects.GOLD.price!.last, 3340.5)
  assert.equal(calls.cnbc, 1, 'no second batch call inside the price TTL')
  assert.equal(calls.cftc, 1, 'no second CFTC call inside the COT TTL')
})

await check('getPulse keeps the previous data and reports stale:true when a due refresh fails', async () => {
  state.fail = true
  const later = T0 + Math.max(PRICE_TTL_MS, COT_TTL_MS) + 3_600_000 // both halves past TTL
  const snap = await getPulse('pulse-test', deps(later))
  assert.ok(snap)
  assert.equal(snap!.stale, true, 'a failed refresh is declared, not hidden')
  assert.equal(snap!.subjects.GOLD.price!.last, 3340.5, 'the previous price half is kept')
  assert.equal(snap!.subjects.SUGAR.price!.last, 14.86)
  assert.equal(snap!.subjects.GOLD.cot!.managed_money_net, 200000, 'the previous COT half is kept')
  assert.ok(calls.cnbc > 1, 'a refresh was actually attempted')
  state.fail = false
})

await check('a refusal of the prices keeps the last ones, marked old, and is not asked about for an hour', async () => {
  const f = makeFetch()
  const names = new Set<string>()
  let refuses = false
  let asked = 0
  const fetchFn = (async (input: any, init: any) => {
    const host = new URL(String(input)).host
    if (host === 'quote.cnbc.com' || host === 'ts-api.cnbc.com') names.add(String(init?.headers?.['user-agent']))
    if (host !== 'quote.cnbc.com') return f.fetchFn(input, init)
    asked++
    return refuses ? new Response('Access Denied', { status: 403 }) : f.fetchFn(input, init)
  }) as typeof fetch
  const d = { manifest: makeManifest('pulse-no'), fetchFn, stateDir: tmp(), repoRoot: makeRepo() }
  const read = async (ms: number) => (await getPulse('pulse-no', { ...d, now: at(ms) }))!
  const first = T0 + PRICE_TTL_MS + 60_000
  await read(T0)
  refuses = true
  const old = await read(first)
  assert.deepEqual([old.stale, old.subjects.GOLD.price!.last, asked], [true, 3340.5, 2], 'one request, no second try')
  refuses = false
  assert.equal((await read(first + 59 * 60_000)).stale, true)
  assert.equal(asked, 2)
  assert.equal((await read(first + 61 * 60_000)).stale, false)
  assert.deepEqual([asked, [...names]], [3, ['company-data-reader/1.0']])
})

await check('getPulse single-flight: two concurrent calls share ONE fetch per source', async () => {
  const repo2 = makeRepo()
  const state2 = tmp()
  const m2 = makeManifest('pulse-sf')
  const f2 = makeFetch()
  const d: PulseDeps = { manifest: m2, fetchFn: f2.fetchFn, now: at(T0), stateDir: state2, repoRoot: repo2 }
  const [a, b] = await Promise.all([getPulse('pulse-sf', d), getPulse('pulse-sf', d)])
  assert.ok(a && b)
  assert.equal(f2.calls.cnbc, 1, 'one batch call for two concurrent callers')
  assert.equal(f2.calls.cftc, 1, 'one CFTC fetch for two concurrent callers')
  assert.deepEqual(a!.subjects.GOLD.price, b!.subjects.GOLD.price)
})

await check('a settled session shows its own move, not the 0% of a close compared with itself', async () => {
  // Cocoa on 2026-12-28 as CNBC serves it that evening: last, settlement and "previous close" are one number.
  const evening = Date.parse('2026-12-29T00:33:00Z')
  const cocoa = {
    symbol: '@CC.1', name: "Cocoa (Mar'27)", last: '5,637', previous_day_closing: '5,637', last_time: '2026-12-28T13:29:00.000-0500',
    settlePrice: '5,637', settleDate: '2026-12-28', expiration_date: '2027-03-15',
  }
  const repo5 = makeRepo()
  fs.writeFileSync(path.join(repo5, 'frameworks', 'commodity', 'pulse_sources.json'), JSON.stringify({ subjects: { COCOA: { cnbc: '@CC.1', unit: 'USD/t' } } }))
  let chartUp = false
  let charts = 0
  const fetchFn = (async (input: any) => {
    if (new URL(String(input)).host !== 'ts-api.cnbc.com') return new Response(cnbcBody([cocoa]), { status: 200 })
    charts++
    if (!chartUp) return new Response('Access Denied', { status: 403 })
    const closes = [...year(6231, 5700, '2026-12-24'), { date: '2026-12-28', close: 5637 }]
    return new Response(JSON.stringify({ barData: { priceBars: closes.map((b) => ({ tradeTime: `${b.date.replaceAll('-', '')}000000`, close: String(b.close) })) } }), { status: 200 })
  }) as typeof fetch
  const read = async (ms: number) => (await getPulse('pulse-settled', { manifest: makeManifest('pulse-settled'), fetchFn, now: at(ms), stateDir: tmpState, repoRoot: repo5 }))!.subjects.COCOA
  const tmpState = tmp()

  const first = await read(evening)
  assert.equal(first.price!.settled, true)
  assert.equal(first.price!.change_pct, null, 'without the close before it, the move is unknown, never 0%')
  const asked = charts
  await read(evening + 60_000)
  assert.equal(charts, asked, 'a chart service that refused is not asked again on every poll')
  assert.equal(asked, 1, 'nor a second time at once')

  chartUp = true
  await read(evening + PRICE_TTL_MS + 60_000)
  assert.equal(charts, asked, 'nor for the hour after it')
  const later = await read(evening + 61 * 60_000)
  assert.equal(charts, asked + 1)
  assert.equal(later.price!.prev_close, 5700)
  assert.equal(later.price!.change_pct, -1.11)
  assert.equal(later.trend!.points.at(-1), 5637)
})

await check('a source that hangs costs the tile its own line, never the prices', async () => {
  const read = async (hang: string, waitMs: number) => {
    const id = `pulse-hang-${hang}`
    const { fetchFn } = makeFetch()
    let release = () => {}
    const gate = new Promise<void>((done) => { release = done })
    const slow = (async (input: any, init: any) => { if (new URL(String(input)).host === hang) await gate; return fetchFn(input, init) }) as typeof fetch
    const d: PulseDeps = { manifest: makeManifest(id), fetchFn: slow, now: at(T0), stateDir: tmp(), repoRoot: makeRepo() }
    mock.timers.enable({ apis: ['setTimeout'] })
    try {
      const pending = getPulse(id, d)
      await new Promise((r) => setImmediate(r))
      await new Promise((r) => setImmediate(r))
      mock.timers.tick(waitMs)
      const early = (await pending)!
      release()
      for (let i = 0; i < 5; i++) { await new Promise((r) => setImmediate(r)); mock.timers.tick(500) }
      return { early, later: (await getPulse(id, d))! }
    } finally { mock.timers.reset() }
  }
  const chart = await read('ts-api.cnbc.com', 3_000)
  assert.equal(chart.early.subjects.GOLD.price!.last, 3340.5)
  assert.equal(chart.early.subjects.GOLD.trend, undefined)
  assert.equal(chart.later.subjects.GOLD.trend!.change_pct, 15.19, 'the late answer is kept for the next read')
  const funds = await read('publicreporting.cftc.gov', 12_000)
  assert.equal(funds.early.subjects.GOLD.price!.last, 3340.5)
  assert.equal(funds.early.subjects.GOLD.cot, undefined)
  assert.equal(funds.early.stale, true)
  assert.equal(funds.later.subjects.GOLD.cot!.managed_money_net, 200000)
})

await check('positions saved before they were matched by contract code are read again, not shown', async () => {
  const state6 = tmp()
  const id = 'pulse-old-cots'
  const old = { market: 'CRUDE OIL, LIGHT SWEET-WTI - ICE FUTURES EUROPE', managed_money_net: 1, prev_net: null, change: null, report_date: '2026-07-07', source: 'cftc' }
  fs.writeFileSync(path.join(state6, 'commodity-pulse.json'), JSON.stringify({ [id]: { priceAt: T0, prices: {}, cotAt: T0, cots: { GOLD: old } } }))
  const f6 = makeFetch()
  const snap = await getPulse(id, { manifest: makeManifest(id), fetchFn: f6.fetchFn, now: at(T0), stateDir: state6, repoRoot: makeRepo() })
  assert.equal(f6.calls.cnbc, 0, 'the saved file was read: its fresh price half is reused')
  assert.equal(f6.calls.cftc, 1)
  assert.equal(snap!.subjects.GOLD.cot!.managed_money_net, 200000)
})

await check('headless refresh fails closed before replacing the mutable cache when price history cannot be archived', async () => {
  const repo3 = makeRepo()
  const state3 = tmp()
  fs.writeFileSync(path.join(state3, 'commodity-pulse-history'), 'not a directory')
  const m3 = makeManifest('pulse-history-fail')
  const f3 = makeFetch()
  await assert.rejects(
    getPulse('pulse-history-fail', {
      manifest: m3, fetchFn: f3.fetchFn, now: at(T0), stateDir: state3, repoRoot: repo3,
      requirePriceHistory: true,
    }),
    /not a directory|ENOTDIR/i,
  )
  assert.equal(
    fs.existsSync(path.join(state3, 'commodity-pulse.json')), false,
    'the warm-start cache cannot become the only surviving copy of the refreshed price half',
  )
})

await check('headless refresh rejects an existing malformed content-addressed history target', async () => {
  const repo4 = makeRepo()
  const state4 = tmp()
  const m4 = makeManifest('pulse-history-corrupt')
  const f4 = makeFetch()
  const base: PulseDeps = {
    manifest: m4, fetchFn: f4.fetchFn, now: at(T0), stateDir: state4, repoRoot: repo4,
    requirePriceHistory: true,
  }
  assert.ok(await getPulse('pulse-history-corrupt', base))
  const historyDir = path.join(
    state4, 'commodity-pulse-history', createHash('sha256').update('pulse-history-corrupt').digest('hex'),
  )
  const target = path.join(historyDir, fs.readdirSync(historyDir)[0])
  fs.writeFileSync(target, '{"wrong":true}\n')
  await assert.rejects(
    getPulse('pulse-history-corrupt', { ...base, now: at(T0 + 60_000), requirePriceHistory: true }),
    /not the expected immutable snapshot/,
  )
})

for (const d of tmpdirs) fs.rmSync(d, { recursive: true, force: true })
console.log(`\ncommodity-pulse.test.ts: ${passed} passed`)
