// The live price behind the Data pool panel and a research run (market-price.ts). The cases that matter most are
// the refusals: a wrong company, a wrong country, a wrong unit or an old price must come back as nothing, with a
// reason, never as a number. Then: the second source, the note a run reads, and that the note is never mistaken for
// a document that arrived. Temp folders and stubbed sources; no network.
// Run: npx tsx test/market-price.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
delete process.env.NEWS_QUOTE_ENABLED
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'market-price-'))
process.env.ENGINE_REPO_ROOT = TMP
// The real list of a swarm whose subjects are not companies, for the folders that share the root with them.
for (const file of ['.claude/agents/commodity/SWARM.md', 'frameworks/commodity/COMMODITY_PROFILES.md']) {
  fs.mkdirSync(path.dirname(path.join(TMP, file)), { recursive: true })
  fs.copyFileSync(path.join(import.meta.dirname, '../../..', file), path.join(TMP, file))
}
const { countryCurrency, listingCountry } = await import('../src/news/equity-quote')
const { identifyListing, knownListing, marketPrice, poolMarketPrice, priceState, renderPriceNote, textTags, writePriceNote } = await import('../src/market-price')
const { analyzeTicker, poolDocuments, quoteAsOfMonths } = await import('../src/data-status')
const { dataPoolNewest } = await import('../src/completion')
const { intakePoolNewest } = await import('../src/intake')
const { PRICE_NOTE } = await import('../src/config')
type Deps = import('../src/market-price').MarketPriceDeps
type Doc = import('../src/market-price').PoolDocument

let passed = 0
async function check(name: string, fn: () => Promise<void> | void) {
  try { await fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

// Real dates, because the readiness check ages a quote against today.
const NOW = Date.now()
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString()
const YESTERDAY = ago(24).slice(0, 10)
const row = (over: Record<string, unknown> = {}) => ({ symbol: 'ACME', name: 'Acme Holdings Co', last: '129.40', last_time: YESTERDAY, currencyCode: 'USD', exchange: 'NYSE', realTime: 'true', ...over })
let states = 0
function deps(rows: unknown[] | null, over: Partial<Deps> = {}): Deps & { asked: string[] } {
  const asked: string[] = []
  return {
    asked, now: () => new Date(NOW), stateDir: path.join(TMP, `state-${states++}`), repoRoot: TMP, ttlMs: 60_000, maxAgeDays: 7,
    second: null, known: () => null, search: async () => [],
    fetchFn: (async (url: any) => {
      asked.push(decodeURIComponent(String(url)))
      return rows === null ? { ok: false, status: 503, text: async () => '' }
        : { ok: true, status: 200, text: async () => JSON.stringify({ FormattedQuoteResult: { FormattedQuote: rows } }) }
    }) as unknown as typeof fetch,
    ...over,
  }
}
const doc = (name: string, text = ''): Doc => ({ name, text: async () => text })
const ACME = { ticker: 'ACME', exchange: 'NYSE', currency: null, companyName: 'Acme Holdings Co' }
/** What Yahoo says: a finished session's close, unless told otherwise. */
const yahoo = (price: number, as_of = `${YESTERDAY}T21:00:00.000Z`, as_of_is_close = true): NonNullable<Deps['second']> => async () =>
  ({ price, symbol: 'ACME', name: 'Acme Holdings Co', exchange: 'NYSE', as_of, as_of_is_close, retrieved_at: new Date(NOW).toISOString() })

// ---- the price ----

await check('a listing known by exchange and ticker alone gets its price, keyed by country, with both times', async () => {
  const { price, reason } = await marketPrice(ACME, deps([row()]))
  assert.equal(reason, null)
  assert.equal(price?.key, 'US:ACME')
  assert.deepEqual([price?.price, price?.currency, price?.source, price?.as_of_is_close], [129.4, 'USD', 'CNBC', true])
  assert.equal(price?.as_of?.slice(0, 10), YESTERDAY)
  assert.equal(price?.retrieved_at, new Date(NOW).toISOString())
  assert.equal(price?.check, null, 'no second source was there, and that is said')
})
// One fixed week for the rules about trading hours: a Tuesday's close, looked at on the Wednesday.
const at = (now: string, last_time: string, second: ReturnType<typeof yahoo>) => marketPrice(ACME, deps([row({ last_time })], { now: () => new Date(now), second }))
await check('a second source that gives the same session is compared, and disagreement is not hidden', async () => {
  const same = (await at('2026-12-30T12:00:00Z', '2026-12-29', yahoo(129.1, '2026-12-29T21:00:01.000Z'))).price!
  assert.deepEqual([same.source, same.check?.source, same.check?.diff_pct, same.check?.agrees], ['CNBC', 'Yahoo', -0.2, true])
  assert.equal(priceState(same), 'pool-verified')
  assert.ok(renderPriceNote('ACME', same).includes('Second source: Yahoo showed USD 129.1'))
  const off = (await at('2026-12-30T12:00:00Z', '2026-12-29', yahoo(1.29, '2026-12-29T21:00:01.000Z'))).price!
  assert.equal(off.check?.agrees, false)
  assert.equal(priceState(off), 'indicative', 'two sources that disagree prove neither')
})
await check('two prices of different sessions are not compared, however fresh both are', async () => {
  const compared = async (...a: Parameters<typeof at>) => !!(await at(...a)).price?.check
  assert.equal(await compared('2026-12-30T12:00:00Z', '2026-12-29', yahoo(140, '2026-12-28T21:00:01.000Z')), false, 'the close before that one')
  assert.equal(await compared('2026-12-30T18:00:00Z', '2026-12-29', yahoo(142, '2026-12-30T17:59:00.000Z', false)), false, 'the next day trades already')
  assert.equal(await compared('2026-12-30T18:00:00Z', '2026-12-30T12:58:00.000-0500', yahoo(129.1, '2026-12-30T17:40:00.000Z', false)), true, 'both in the open market')
  assert.equal(await compared('2026-12-30T21:30:00Z', '2026-12-30T16:00:00.000-0500', yahoo(129.1, '2026-12-30T17:40:00.000Z', false)), false, 'hours apart in one day')
})
await check('the second source answers when the first one fails, under its own name and time', async () => {
  const { price } = await marketPrice(ACME, deps(null, { second: yahoo(129.1) }))
  assert.deepEqual([price?.source, price?.price, price?.as_of?.slice(0, 10), price?.as_of_is_close, price?.check], ['Yahoo', 129.1, YESTERDAY, true, null])
  assert.ok(renderPriceNote('ACME', price!).includes('Yahoo'))
  assert.equal((await marketPrice(ACME, deps(null))).reason, 'feed_unavailable')
  assert.equal((await marketPrice(ACME, deps([row()], { second: async () => { throw new Error('down') } }))).price?.price, 129.4, 'a second source that breaks takes nothing away')
})
await check('Yahoo\'s own answer goes through the same gates, and a no is not asked about again', async () => {
  const day = Date.parse(`${YESTERDAY}T21:00:00.000Z`) / 1000
  const asked: string[] = []
  const answer = (meta: Record<string, unknown> | number | string) => deps(null, { second: undefined, fetchFn: (async (url: any) => {
    asked.push(String(url))
    if (!String(url).includes('yahoo')) return new Response('', { status: 503 })
    return typeof meta === 'number' ? new Response('Too Many Requests', { status: meta }) : typeof meta === 'string' ? new Response(meta) : new Response(JSON.stringify({ spark: { result: [{ symbol: meta.symbol, response: [{ meta }] }] } }))
  }) as unknown as typeof fetch })
  const meta = { symbol: 'ACME', regularMarketPrice: 129.1, regularMarketTime: day, currency: 'USD', longName: 'Acme Holdings Co', fullExchangeName: 'NYSE', currentTradingPeriod: { regular: { start: day - 23400, end: day } } }
  const good = (await marketPrice(ACME, answer(meta))).price
  assert.deepEqual([good?.source, good?.price, good?.exchange, good?.as_of_is_close], ['Yahoo', 129.1, 'NYSE', true])
  for (const wrong of [{ longName: 'Zenith Mining Corp' }, { currency: 'CAD' }, { regularMarketTime: day - 30 * 86_400 }]) assert.equal((await marketPrice(ACME, answer({ ...meta, ...wrong }))).price, null, JSON.stringify(wrong))
  assert.equal((await marketPrice({ ...ACME, entryPrice: 1.3 }, answer(meta))).price, null, 'a price in the wrong unit')
  assert.equal((await marketPrice(ACME, { ...answer({ ...meta, regularMarketTime: day - 4 * 86_400 }), maxAgeDays: 2 })).price, null, 'the limit on the age of a price holds for both sources')
  for (const no of [429, 403, '<html>Before you continue</html>']) {
    asked.length = 0
    const d = answer(no)
    for (let i = 0; i < 3; i++) assert.equal((await marketPrice(ACME, d)).price, null)
    await marketPrice(ACME, { ...answer(meta), stateDir: d.stateDir })
    assert.equal(asked.filter((u) => u.includes('yahoo')).length, 1, 'after a no it is left alone, also by a new start of the app')
    assert.equal((await marketPrice(ACME, { ...answer(meta), stateDir: d.stateDir, now: () => new Date(NOW + 13 * 3_600_000) })).price?.price, 129.1, 'and is asked again after half a day')
  }
  // An answer that is kept for a quarter of an hour is not one for later.
  let down = false
  const later = answer(meta); const live = later.fetchFn!
  later.fetchFn = (async (url: any) => { if (down) throw new Error('down'); return live(url) }) as unknown as typeof fetch
  assert.equal((await marketPrice(ACME, later)).price?.price, 129.1); down = true
  assert.equal((await marketPrice(ACME, later)).price?.price, 129.1)
  assert.equal((await marketPrice(ACME, { ...later, now: () => new Date(NOW + 16 * 60_000) })).price, null)
})
await check('a listing outside the US is asked for on its own market', async () => {
  let of: unknown = null
  const d = deps([row({ symbol: 'ACME-DE', currencyCode: 'EUR', exchange: 'XETRA' })], { second: async (l) => { of = [l.ticker, l.exchange, l.currency]; return null } })
  const { price } = await marketPrice({ ...ACME, exchange: 'Xetra' }, d)
  assert.deepEqual([price?.key, price?.currency, of], ['DE:ACME', 'EUR', ['ACME', 'Xetra', 'EUR']])
  assert.ok(d.asked[0].includes('ACME-DE'))
})
await check('another company, another currency, an old price: nothing, with the reason', async () => {
  const reason = async (over: Record<string, unknown>) => (await marketPrice(ACME, deps([row(over)]))).reason
  assert.equal(await reason({ name: 'Zenith Mining Corp' }), 'name_mismatch')
  assert.equal(await reason({ currencyCode: 'CAD' }), 'currency_mismatch')
  assert.equal(await reason({ last_time: ago(24 * 30).slice(0, 10) }), 'stale_feed')
})
await check('a market that quotes in hidden hundredths needs a known price to check against', async () => {
  const tlv = { ...ACME, exchange: 'Tel Aviv Stock Exchange' }
  const rows = [row({ symbol: 'ACME-IL', currencyCode: 'ILS', last: '12940' })]
  assert.equal((await marketPrice(tlv, deps(rows))).reason, 'implausible_price')
  assert.equal((await marketPrice({ ...tlv, entryPrice: 128 }, deps(rows))).reason, 'implausible_price', 'and the known price then catches the unit')
})

// ---- which listing a folder is about ----

await check('a data export names its listing in the file name, and no document is opened for it', async () => {
  let opened = 0
  const docs = [doc('notes.txt'), { name: 'Acme Holdings Co NYSE ACME Financials.xls', text: async () => { opened++; return '' } }]
  assert.deepEqual(await identifyListing('ACME', docs, deps([])), { ticker: 'ACME', exchange: 'NYSE', currency: null, companyName: 'Acme Holdings Co' })
  assert.equal(opened, 0)
  assert.equal((await identifyListing('ACME', [doc('Acme_Holdings_Co_NasdaqGS_ACME_Key_Stats.xlsx')], deps([])))?.exchange, 'NasdaqGS')
})
await check('or in how it opens, whatever its name', async () => {
  const l = await identifyListing('ACME', [doc('a1b2.xls', 'Acme Holdings Co (NYSE:ACME) > Financials > Key Stats\nIn millions')], deps([]))
  assert.deepEqual([l?.exchange, l?.companyName], ['NYSE', 'Acme Holdings Co'])
})
await check('documents that name two lines of one company settle nothing, in either order', async () => {
  const [us, de] = [doc('x.txt', 'Acme Holdings Co (NYSE:ACME) results'), doc('y.txt', 'Acme Holdings Co (XTRA:ACME) results')]
  assert.equal(await identifyListing('ACME', [us, de], deps([])), null)
  assert.equal(await identifyListing('ACME', [de, us], deps([])), null)
  const peers = doc('Peer comps.txt', 'Acme Holdings Co (XTRA:ACME), Zenith (XTRA:ZEN)')
  assert.equal((await identifyListing('ACME', [peers, us], deps([])))?.exchange, 'NYSE', 'a list of rivals does not outvote the company\'s own documents')
})
await check('a rival in the same folder is not the subject', async () => {
  const l = await identifyListing('ACME', [doc('Comparable Analysis.xls', 'Zenith (XTRA:ZEN)  Acme Holdings Co (NYSE:ACME)')], deps([]))
  assert.equal(l?.ticker, 'ACME')
  assert.equal(await identifyListing('ACME', [doc('Comparable Analysis.xls', 'Zenith Mining Corp (XTRA:ZEN) > Comps')], deps([])), null)
})
await check('a folder that names its exchange never takes the same letters from another one', async () => {
  const both = [doc('a.xls', 'Acme Holdings Co (NYSE:ACME) > Financials'), doc('b.xls', 'Acme Holdings Co (XTRA:ACME) > Financials')]
  assert.equal(await identifyListing('ACME.DE', both.slice(0, 1), deps([])), null)
  assert.equal(await identifyListing('ACME.DE', [doc('Acme Holdings Co NYSE ACME Financials.xls')], deps([])), null)
  assert.equal((await identifyListing('ACME.DE', both, deps([])))?.exchange, 'Xetra')
})
await check('the folder of a commodity is not a company, whatever ticker its letters are', async () => {
  const docs = [doc('outlook.txt', 'Goldmine Holdings Co (NYSE:GOLD) > Outlook')]
  assert.equal(await identifyListing('GOLD', docs, deps([])), null)
  assert.equal((await identifyListing('GOLD', docs, deps([], { known: () => ACME })))?.ticker, 'ACME', 'unless the engine has settled that it is one')
})
await check('a folder named after the company finds the symbol its exports agree on', async () => {
  const open = (t: string) => `Midland Appliance Group Co., Ltd. (SZSE:${t}) > Financials`
  const l = await identifyListing('MIDLAND', [doc('x.xls', open('000999'))], deps([]))
  assert.deepEqual([l?.ticker, l?.exchange], ['000999', 'Shenzhen Stock Exchange'])
  assert.equal(await identifyListing('OTHERCO', [doc('x.xls', open('000999'))], deps([])), null, 'one export with an unrelated name proves nothing')
  assert.equal(await identifyListing('MIDLAND', [doc('x.xls', open('000999')), doc('y.xls', open('000111'))], deps([])), null, 'two exports that disagree settle nothing')
})
await check('the same letters in two countries is a choice, not a guess', async () => {
  assert.equal(await identifyListing('ACME', [doc('Acme NYSE ACME Financials.xls'), doc('Acme XTRA ACME Financials.xls')], deps([])), null)
})
await check('the symbol directory only proposes: the documents must name the company', async () => {
  const search = async () => [{ name: 'Acme Holdings Co', symbol: 'ACME', exchange: 'NYSE', aliases: ['ACME'], listings: [
    { name: 'Acme Holdings Co', symbol: 'ACME', exchange: 'NYSE' }, { name: 'Acme Holdings Co', symbol: 'ACME.MX', exchange: 'Mexico' }] }]
  const l = await identifyListing('ACME', [doc('10-K 2025.pdf', 'ACME HOLDINGS CO annual report')], deps([], { search }))
  assert.deepEqual([l?.ticker, l?.exchange], ['ACME', 'NYSE'])
  assert.equal(await identifyListing('ACME', [doc('10-K 2025.pdf', 'Zenith Mining Corp annual report')], deps([], { search })), null)
})
await check('ordinary text is not read as an exchange tag', () => {
  assert.deepEqual(textTags('Set: ACME. base: 10. Note: ACME (see p. 4). Source: ACME'), [])
})
await check('every exchange an export can name leads to one country and its currency', () => {
  const src = fs.readFileSync(new URL('../src/market-price.ts', import.meta.url), 'utf8')
  const table = src.slice(src.indexOf('const EXPORT_VENUES'), src.indexOf('const VENUE_CODES'))
  const venues = [...table.matchAll(/[A-Za-z]+: '([^']+)'/g)].map((m) => m[1])
  assert.ok(venues.length > 50)
  for (const v of venues) assert.ok(countryCurrency(listingCountry(v, null)), `${v} has no country or currency`)
  assert.deepEqual(['Nasdaq Stockholm', 'Xetra', 'London AIM', 'Shenzhen Stock Exchange', 'Tokyo Stock Exchange'].map((v) => countryCurrency(listingCountry(v, null))), ['SEK', 'EUR', 'GBP', 'CNY', 'JPY'])
})
await check('the engine\'s own decision settles it, then the Watchlist; two Watchlist lines do not', () => {
  const write = (rel: string, v: unknown) => { const f = path.join(TMP, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v)) }
  write('analyses/NORD_2026-07-19/decision_record.json', { ticker: 'NORD', exchange: 'Oslo Børs (OB:NORD)', currency: 'NOK', company_name: 'Nord Metals ASA', entry_price: 84.96 })
  assert.deepEqual(knownListing('NORD'), { ticker: 'NORD', exchange: 'Oslo Børs (OB:NORD)', currency: 'NOK', companyName: 'Nord Metals ASA', entryPrice: 84.96 })
  const entry = (id: string, currency: string) => ({ entry_id: id, triggers: [], attachments: [], tags: [], history: [],
    listing: { ticker: 'WTCH', ticker_raw: 'WTCH', currency, exchange: null, company_name: 'Watch Co', listing_key: `WTCH|${currency}` } })
  write('watchlist/entries/a.json', entry('a', 'USD'))
  assert.equal(knownListing('WTCH')?.currency, 'USD')
  write('watchlist/entries/b.json', entry('b', 'EUR'))
  assert.equal(knownListing('WTCH'), null)
  assert.equal(knownListing('NOBODY'), null)
})

// ---- the Data pool panel ----

const pool = (ticker: string, files: Record<string, string>) => {
  const dir = path.join(TMP, 'data', ticker)
  fs.mkdirSync(dir, { recursive: true })
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body)
  return dir
}
const priceGroup = (s: Awaited<ReturnType<typeof analyzeTicker>>) => s.coverage.find((g) => g.key === 'price')
const live = (d: Deps) => ({ livePrice: (t: string, docs: Doc[]) => poolMarketPrice(t, docs, d) })

await check('a folder with no price file shows the live price, and the valuation stops missing it', async () => {
  pool('ACME', { 'Acme Holdings Co NYSE ACME Financials.txt': 'income statement', 'Peer comps.txt': 'peers' })
  const before = await analyzeTicker('ACME')
  assert.equal(priceGroup(before)?.present, false, 'without the lane it is judged on its files, as a frozen snapshot is')
  assert.match(before.modules.valuation.caps.join(), /no current price/)
  const after = await analyzeTicker('ACME', undefined, live(deps([row()])))
  assert.deepEqual([priceGroup(after)?.present, priceGroup(after)?.via, priceGroup(after)?.price?.price], [true, 'live', 129.4])
  assert.doesNotMatch(after.modules.valuation.caps.join(), /no current price/)
})
await check('a price the second source disputes is shown but does not lift the valuation cap, live or frozen', async () => {
  const disputed = () => deps([row({ last_time: '2026-12-29' })], { now: () => new Date('2026-12-30T12:00:00Z'), second: yahoo(1.29, '2026-12-29T21:00:01.000Z') })
  const dir = pool('DISPUTE', { 'Acme Holdings Co NYSE DISPUTE Financials.txt': 'income statement', 'Peer comps.txt': 'peers' })
  const d = { ...disputed(), known: () => ACME }
  const s = await analyzeTicker('DISPUTE', undefined, live(d))
  assert.equal(priceGroup(s)?.price?.check?.agrees, false)
  assert.match(s.modules.valuation.caps.join(), /no current price/)
  assert.ok(await writePriceNote('DISPUTE', poolDocuments('DISPUTE'), d))
  const frozen = await analyzeTicker('DISPUTE', undefined, { exactDataDir: dir })
  assert.equal(priceGroup(frozen)?.present, false)
  assert.match(frozen.modules.valuation.caps.join(), /no current price/)
})
await check('when there is no price the list says why and what to do', async () => {
  const helps = async (ticker: string, d: Deps) => priceGroup(await analyzeTicker(ticker, undefined, live(d)))?.helps ?? ''
  assert.match(await helps('ACME', deps(null)), /gave no price just now/)
  assert.match(await helps('ACME', deps([row({ name: 'Zenith Mining Corp' })])), /No free source/)
  pool('MYSTERY', { 'thoughts.txt': 'a note about nothing in particular' })
  assert.match(await helps('MYSTERY', deps([row()])), /Watchlist/)
})
await check('a company with no documents is not asked for a price, which comes by itself', async () => {
  pool('EMPTY', {})
  const s = await analyzeTicker('EMPTY', undefined, live(deps([row()])))
  assert.equal(priceGroup(s), undefined)
  assert.ok(s.coverage.some((g) => g.key === 'annual'))
})

// ---- the run's note ----

await check('a run finds the price in its folder as a dated note the readiness check accepts', async () => {
  const p = await writePriceNote('ACME', poolDocuments('ACME'), deps([row()]))
  const text = fs.readFileSync(path.join(TMP, 'data', 'ACME', PRICE_NOTE), 'utf8')
  assert.equal(text, renderPriceNote('ACME', p!))
  for (const part of ['Current price: USD 129.4', `Last Updated: ${YESTERDAY}`, 'Second source: none could be compared', 'Price state: pool-verified', 'US:ACME']) assert.ok(text.includes(part), part)
  assert.notEqual(quoteAsOfMonths(text), null, 'its date is read as the quote date')
  const frozen = await analyzeTicker('ACME', undefined, { exactDataDir: path.join(TMP, 'data', 'ACME') })
  assert.deepEqual([priceGroup(frozen)?.via, priceGroup(frozen)?.filename], ['file', PRICE_NOTE])
  assert.doesNotMatch(frozen.modules.valuation.caps.join(), /no current price/)
})
await check('the note is replaced by the next run, never piled up, and taken out when there is no price', async () => {
  await writePriceNote('ACME', poolDocuments('ACME'), deps([row({ last: '9.5' })]))
  const file = path.join(TMP, 'data', 'ACME', PRICE_NOTE)
  const text = fs.readFileSync(file, 'utf8')
  assert.ok(text.includes('USD 9.5') && !text.includes('129.4'))
  assert.equal(text.match(/Price state/g)?.length, 1, 'a shorter note leaves nothing of the longer one behind')
  assert.equal(await writePriceNote('ACME', poolDocuments('ACME'), deps(null)), null)
  assert.equal(fs.existsSync(file), false, 'an old price must not pass for today\'s')
})
await check('an old note left in the folder is not shown as today\'s price', async () => {
  await writePriceNote('ACME', poolDocuments('ACME'), deps([row()]))
  assert.equal(priceGroup(await analyzeTicker('ACME', undefined, live(deps(null))))?.present, false)
})
await check('the note never makes an empty folder look like it holds something', async () => {
  const file = path.join(pool('GONE', {}), PRICE_NOTE)
  fs.copyFileSync(path.join(TMP, 'data', 'ACME', PRICE_NOTE), file)
  assert.equal(await writePriceNote('GONE', poolDocuments('GONE'), deps([row()])), null)
  assert.equal(fs.existsSync(file), false)
  const hollow = pool('HOLLOW', { 'Acme Holdings Co NYSE HOLLOW Financials.xls': '' })
  assert.equal(await writePriceNote('HOLLOW', poolDocuments('HOLLOW'), deps([row()], { known: () => ACME })), null, 'empty files are no documents')
  assert.equal(fs.existsSync(path.join(hollow, PRICE_NOTE)), false)
})
await check('somebody else\'s file of the same name is left as it is', async () => {
  const file = path.join(pool('MINE', { 'Mine Co NYSE MINE Financials.txt': 'x' }), PRICE_NOTE)
  fs.writeFileSync(file, 'my own numbers')
  await writePriceNote('MINE', poolDocuments('MINE'), deps([row({ symbol: 'MINE', name: 'Mine Co' })]))
  await writePriceNote('MINE', poolDocuments('MINE'), deps(null))
  assert.equal(fs.readFileSync(file, 'utf8'), 'my own numbers')
})
await check('the note is not a document that arrived: a finished call does not turn old because of it', async () => {
  const dir = path.join(TMP, 'data', 'ACME')
  fs.rmSync(path.join(dir, PRICE_NOTE), { force: true })
  const before = [dataPoolNewest('ACME'), intakePoolNewest('ACME', 'another-swarm')]
  await new Promise((r) => setTimeout(r, 20))
  await writePriceNote('ACME', poolDocuments('ACME'), deps([row()]))
  assert.ok(fs.existsSync(path.join(dir, PRICE_NOTE)))
  assert.deepEqual([dataPoolNewest('ACME'), intakePoolNewest('ACME', 'another-swarm')], before)
  const server = fs.readFileSync(new URL('../src/server.ts', import.meta.url), 'utf8')
  const watch = server.slice(server.indexOf('function broadcastData('))
  assert.ok(watch.indexOf('if (isPriceNote(fp)) return') < watch.indexOf('scheduleAutoIntake(ticker)'), 'nor does it start a paid read of new documents')
})

fs.rmSync(TMP, { recursive: true, force: true })
console.log(`\nmarket-price: ${passed} checks passed`)
