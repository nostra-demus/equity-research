// The newest prices of a list of companies (share-prices.ts, news/yahoo-quote.ts): asked for in as few requests as a source
// allows, under a plain name, and kept only where they fit the company. A no from a source ends the read and is not worked
// around. Stubbed answers; no network. Run: npx tsx test/share-prices.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { QuoteSubject } from '../src/news/equity-quote'
import { isNo, isPage, leaveAlone } from '../src/news/left-alone'
import { buildYahooUrl, parseYahooRows, yahooSymbols } from '../src/news/yahoo-quote'
import { createSharePrices, newestPrice, sameMoment, type PriceFeed, type SharePrices } from '../src/share-prices'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'share-prices-'))
const warn = console.warn; console.warn = () => {}
const NOW = Date.parse('2026-12-31T08:00:00Z')
const CLOSE = Date.parse('2026-12-30T21:00:01Z') / 1000
const us = (ticker: string, companyName: string, entryPrice: number | null = null): QuoteSubject => ({ ticker, currency: 'USD', companyName, entryPrice })

{ // How Yahoo writes a listing.
  const of = (ticker: string, exchange: string | null, currency: string | null = null) => yahooSymbols({ ticker, exchange, currency })
  assert.deepEqual(of('BRK.B', null, 'USD'), ['BRK-B'])
  assert.deepEqual(of('AAL', 'London Stock Exchange'), ['AAL.L'])
  assert.deepEqual(of('SU.PA', 'Euronext Paris'), ['SU.PA'], 'a ticker that carries its market stays as it is')
  for (const hk of ['700', '0700', '00700', '700.HK']) assert.deepEqual(of(hk, 'Hong Kong Stock Exchange'), ['0700.HK'])
  assert.deepEqual(of('247540', 'KOSDAQ', 'KRW'), ['247540.KQ'])
  assert.deepEqual(of('005930', null, 'KRW'), ['005930.KS', '005930.KQ'], 'the main market first where nothing says which')
  assert.deepEqual(of('SU', null, 'EUR'), [], 'euros alone name no country')
  assert.deepEqual(of('A&B?x=1', null, 'USD'), [])
  assert.ok(buildYahooUrl(['BRK-B', 'AAL.L']).includes('symbols=BRK-B,AAL.L&'))
}

const meta = (symbol: string, price: number, more: Record<string, unknown> = {}) => ({ symbol, regularMarketPrice: price, regularMarketTime: CLOSE, currency: 'USD', longName: `${symbol} Holdings Inc`, fullExchangeName: 'NYSE',
  currentTradingPeriod: { regular: { start: CLOSE - 23_401, end: CLOSE - 1 } }, fiftyTwoWeekHigh: price * 1.25, ...more })
const spark = (...found: ReturnType<typeof meta>[]) => ({ spark: { result: found.map((m) => ({ symbol: m.symbol, response: [{ meta: m }] })), error: null } })
{ // What Yahoo answers with.
  const rows = parseYahooRows(spark(meta('AAA', 20), meta('BBB', 0), meta('CCC', 5, { regularMarketTime: CLOSE - 3600 })))
  assert.deepEqual([...rows.keys()], ['AAA', 'CCC'], 'no price is no answer')
  assert.deepEqual([rows.get('AAA')!.dateOnly, rows.get('CCC')!.dateOnly, rows.get('AAA')!.asOf, rows.get('AAA')!.yearHigh], [true, false, '2026-12-30T21:00:01.000Z', 25])
  for (const junk of [null, 'x', {}, { spark: { result: [null, { response: [] }] } }]) assert.equal(parseYahooRows(junk).size, 0)
}

let files = 0
const reader = (feed: PriceFeed, listings: QuoteSubject[], answer: (symbols: string[], url: string) => unknown, file = path.join(dir, `${files++}.json`), now = NOW) => {
  const asked: string[][] = []
  const store = createSharePrices(file, feed, { name: 'US share prices, newest', listings: async () => listings, counts: { screened: 'all' } }, { now: () => now, wait: async () => {},
    fetchJson: async (url: string) => { const symbols = decodeURIComponent(new URL(url).searchParams.get('symbols')!).split(feed === 'cnbc' ? '|' : ','); asked.push(symbols); return answer(symbols, url) } })
  return { file, asked, run: async () => { await store.read(); await store.settled(); const got = await store.read(); const status = store.status(); const rows = store.rows(); await store.close(); return { got, status, rows } } }
}

{ // Forty-five companies are three requests to Yahoo. Only what fits is kept.
  const many = Array.from({ length: 45 }, (_, i) => us(`T${i}`, `T${i} Holdings Inc`))
  const all = reader('yahoo', many, (symbols) => spark(...symbols.map((s) => meta(s, 20))))
  const { got, status } = await all.run()
  assert.deepEqual([all.asked.map((a) => a.length), Object.keys(got!.prices).length, status.state, status.error], [[20, 20, 5], 45, 'read', null])
  assert.deepEqual(got!.prices.T0, { price: 20, at: '2026-12-30T21:00:01.000Z', close: true, high: 25 })

  const mixed = reader('yahoo', [us('AAA', 'AAA Holdings Inc', 19), us('BBB', 'Zenith Mining Corp'), us('CCC', 'CCC Holdings Inc'), us('DDD', 'DDD Holdings Inc'), us('EEE', 'EEE Holdings Inc', 2000), us('FFF', 'FFF Holdings Inc')],
    () => spark(meta('AAA', 20), meta('BBB', 20), meta('CCC', 20, { currency: 'CAD' }), meta('DDD', 20, { regularMarketTime: CLOSE - 9 * 86_400 }), meta('EEE', 20)))
  const kept = await mixed.run()
  assert.deepEqual(Object.keys(kept.got!.prices), ['AAA'], 'not another company, currency, week or unit, and an unknown ticker is just not there')
  assert.equal(kept.status.error, null)
}

{ // A list from other markets: London gives pence, and a Korean share may stand on either of two markets.
  const home = reader('yahoo', [{ ticker: 'AAL.L', exchange: 'London Stock Exchange', currency: 'GBP' }, { ticker: 'SU.PA', exchange: 'Euronext Paris', currency: 'EUR' }, { ticker: '247540', currency: 'KRW' }],
    () => spark(meta('AAL.L', 3100, { currency: 'GBp', fiftyTwoWeekHigh: 3500 }), meta('SU.PA', 240, { currency: 'EUR' }), meta('247540.KQ', 150_000, { currency: 'KRW' })))
  const { got } = await home.run()
  assert.deepEqual(home.asked, [['AAL.L', 'SU.PA', '247540.KS', '247540.KQ']])
  assert.deepEqual([got!.prices['AAL.L'].price, got!.prices['AAL.L'].high, got!.prices['SU.PA'].price, got!.prices['247540'].price], [31, 35, 240, 150_000])
}

{ // CNBC: fifty at a time, a class with a dot, another market by its country.
  const cnbc = reader('cnbc', [us('BRK-B', 'Berkshire Hathaway'), { ticker: 'AAL', exchange: 'London Stock Exchange', currency: 'GBP' }], () => ({ FormattedQuoteResult: { FormattedQuote: [
    { symbol: 'BRK.B', name: 'Berkshire Hathaway Inc', last: '510.25', last_time: '2026-12-30', currencyCode: 'USD', FundamentalData: { yrhiprice: '542.07' } },
    { symbol: 'AAL-GB', name: 'Anglo American PLC', last: '3,100.00', last_time: '2026-12-30', currencyCode: 'GBp' }] } }))
  const { got } = await cnbc.run()
  assert.deepEqual(cnbc.asked, [['BRK.B', 'AAL-GB']])
  assert.deepEqual([got!.prices['BRK-B'].price, got!.prices['BRK-B'].high, got!.prices['BRK-B'].close, got!.prices.AAL.price, got!.prices.AAL.high], [510.25, 542.07, true, 31, undefined])
}

{ // A no at once: one request, no prices, and the row in the list of sources says it. The file of the day before stays.
  const folder = () => fs.mkdtempSync(path.join(dir, 'no-'))
  const two = [us('AAA', 'AAA Holdings Inc'), ...Array.from({ length: 25 }, (_, i) => us(`T${i}`, `T${i} Holdings Inc`))]
  const refuse = () => { throw new Error('query1.finance.yahoo.com answered HTTP 429.') }
  const day = (at: number, price: number) => (symbols: string[]) => spark(...symbols.map((s) => meta(s, price, { regularMarketTime: CLOSE + at * 86_400 })))
  const home = path.join(folder(), 'yahoo.json')
  const no = reader('yahoo', two, refuse, home)
  const first = await no.run()
  assert.deepEqual([no.asked.length, first.got, first.status.state], [1, null, 'failed'])
  assert.match(first.status.error!, /429/); assert.match(first.rows[0].reason!, /429/)
  // A new start of the app does not ask again, and after half a day it does.
  const soon = reader('yahoo', two, day(0, 20), home, NOW + 3_600_000)
  assert.deepEqual([(await soon.run()).got, soon.asked.length, soon.asked.length], [null, 0, 0])
  assert.match((await reader('yahoo', two, day(0, 20), home, NOW + 3_600_000).run()).status.error!, /left alone until 2026-12-31 20:00 UTC/)
  const good = reader('yahoo', two, day(0, 20), home, NOW + 13 * 3_600_000)
  assert.equal(Object.keys((await good.run()).got!.prices).length, 26)
  const later = reader('yahoo', two, refuse, home, NOW + 26 * 3_600_000)
  const kept = await later.run()
  assert.deepEqual([later.asked.length, Object.keys(kept.got!.prices).length, kept.got!.prices.AAA.at], [1, 26, '2026-12-30T21:00:01.000Z'])
  assert.match(kept.status.error!, /429/)
  // A no half way: what was read is new, the rest keeps its last price and day, the row says how many were not asked for,
  // and the next read begins with those.
  let calls = 0
  const half = reader('yahoo', two, (symbols) => (calls++ ? refuse() : day(1, 22)(symbols)), home, NOW + 39 * 3_600_000)
  const part = await half.run()
  assert.deepEqual([part.got!.prices.AAA.price, part.got!.prices.T24.price, part.got!.prices.T24.at.slice(0, 10), part.got!.go_on], [22, 20, '2026-12-30', 'T19'])
  assert.match(part.status.error ?? part.rows[0].reason ?? '', /6 of 26 shares were not asked for/)
  const rest = reader('yahoo', two, day(2, 23), home, NOW + 52 * 3_600_000)
  const all = await rest.run()
  assert.deepEqual([rest.asked[0].slice(0, 7), all.got!.prices.T24.price, all.got!.go_on], [['T19', 'T20', 'T21', 'T22', 'T23', 'T24', 'AAA'], 23, undefined])
  // Another reader of the same source is told no in the middle of the read: nothing more is asked for here either.
  const shared = path.join(folder(), 'cnbc.json')
  const quote = (symbols: string[]) => ({ FormattedQuoteResult: { FormattedQuote: symbols.map((s) => ({ symbol: s, name: `${s} Holdings Inc`, last: '20', last_time: '2026-12-30', currencyCode: 'USD' })) } })
  const told = reader('cnbc', Array.from({ length: 120 }, (_, i) => us(`T${i}`, `T${i} Holdings Inc`)), (symbols) => { leaveAlone(path.dirname(shared), 'cnbc', NOW); return quote(symbols) }, shared)
  const stopped = await told.run()
  assert.deepEqual([told.asked.length, Object.keys(stopped.got!.prices).length, stopped.got!.go_on], [1, 50, 'T50'])
  assert.match(stopped.status.error ?? stopped.rows[0].reason ?? '', /left alone until 2026-12-31 09:00 UTC\. 70 of 120 shares/, 'CNBC for an hour')
  // One odd share spoils its own request alone, which is tried twice: those fifty keep their last price and day, all others get a new one.
  const list = Array.from({ length: 120 }, (_, i) => us(`T${i}`, `T${i} Holdings Inc`)); const file = path.join(folder(), 'cnbc.json')
  await reader('cnbc', list, quote, file).run()
  const spoilt = reader('cnbc', list, (symbols) => { if (symbols.includes('T60')) throw new Error('quote.cnbc.com answered HTTP 400.'); return { FormattedQuoteResult: { FormattedQuote: quote(symbols).FormattedQuoteResult.FormattedQuote.map((q) => ({ ...q, last: '21', last_time: '2026-12-31' })) } } }, file, NOW + 13 * 3_600_000)
  const others = await spoilt.run()
  assert.deepEqual([spoilt.asked.length, others.got!.prices.T0.price, others.got!.prices.T60.price, others.got!.prices.T60.at.slice(0, 10), others.got!.prices.T119.price], [4, 21, 20, '2026-12-30', 21])
  assert.match(others.status.error ?? '', /HTTP 400.*50 of 120 shares, T50 to T99/, 'and the list of sources says so')
  // What is a no, and what is not.
  assert.deepEqual([401, 403, 429, 451, 400, 404, 408, 414, 425, 500].map(isNo), [true, true, true, true, false, false, false, false, false, false])
  assert.deepEqual(['<html>', ' Too Many Requests', '', '{"a":', ' [1,'].map(isPage), [true, true, false, false, false])
  // A service that answers and never has a price is not asked for the whole list.
  const many = Array.from({ length: 200 }, (_, i) => us(`T${i}`, `T${i} Holdings Inc`))
  const empty = reader('yahoo', many, () => ({ spark: { result: [] } }), path.join(folder(), 'yahoo.json')); const nothing = await empty.run()
  assert.deepEqual([nothing.got, nothing.status.state, empty.asked.length], [null, 'failed', 3])
}

{ // The newest of the two, and what the other one says about the same moment.
  const read = (p: Partial<SharePrices['prices'][string]> & { price: number }): SharePrices => ({ version: 1, retrieved_at: '', prices: { AAA: { at: '2026-12-30T21:00:00.000Z', close: true, ...p } } })
  const newest = (cnbc: SharePrices | null, yahoo: SharePrices | null) => newestPrice('AAA', { cnbc, yahoo }, NOW)
  assert.deepEqual([newest(read({ price: 20 }), read({ price: 20.1 }))?.from, newest(read({ price: 20 }), read({ price: 20.1 }))?.other?.agrees], ['cnbc', true])
  assert.equal(newest(read({ price: 20 }), read({ price: 22 }))?.other?.agrees, false)
  const older = newest(read({ price: 20, at: '2026-12-29T21:00:00.000Z' }), read({ price: 22 }))
  assert.deepEqual([older?.from, older?.price, older?.other], ['yahoo', 22, undefined], 'the newer day, and two days are not compared')
  assert.equal(newest(null, read({ price: 22 }))?.from, 'yahoo')
  assert.equal(newest(read({ price: 20, at: '2026-12-20T21:00:00.000Z' }), null), null, 'a price of eleven days ago is no price of now')
  assert.equal(newest(null, null), null)
  const at = (t: string, close?: boolean) => ({ at: `2026-12-30T${t}:00.000Z`, close })
  assert.deepEqual([sameMoment(at('15:00'), at('16:30')), sameMoment(at('15:00'), at('18:00')), sameMoment(at('00:00', true), at('21:00', true)), sameMoment(at('15:00'), at('21:00', true)), sameMoment(at('20:59'), at('21:00', true))], [true, false, true, false, true])
}

console.warn = warn
fs.rmSync(dir, { recursive: true, force: true })
console.log('share-prices: symbols, requests, gates, pence, a no, half a read, the newest of two')
