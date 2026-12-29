// Watchlist merge + archive durability (src/watchlist.ts).
//
// The two properties worth pinning are the ones a naive implementation gets wrong:
//   - MEMBERSHIP survives a regenerated engine source. Archiving must mute the ASSERTION, so a sizing
//     file rewritten identically (which happens most days — the standing ledger is often byte-identical
//     to yesterday's) does not resurrect the row, while a genuinely CHANGED call does come back.
//   - IDENTITY is ticker AND currency. The live ledger repeats a ticker when two runs are standing
//     (UBER, 2026-08-16), and the same symbol trades in different currencies as different companies.
// Run: npx tsx test/watchlist-merge.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import {
  fingerprintEngineRow,
  lastLook,
  listingKey,
  makeListing,
  mergeWatchlist,
  readEngineWatch,
  type EngineWatchRow,
  type StandingCall,
  type WatchEntry,
} from '../src/watchlist'

let passed = 0
async function check(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn()
    passed++
    console.log('  ok ', name)
  } catch (e) {
    console.error('  FAIL', name)
    console.error('   ', e)
    process.exitCode = 1
  }
}

const TODAY = '2026-08-18'

function entry(over: Partial<WatchEntry> & { ticker: string; currency: string | null }): WatchEntry {
  const listing = makeListing({ ticker: over.ticker, currency: over.currency })
  return {
    schema_version: 'watchlist-entry/v1',
    entry_id: over.entry_id ?? `WL-20260818-${over.ticker.toLowerCase().padEnd(8, '0').slice(0, 8)}`,
    origin: over.origin ?? 'manual',
    listing,
    engine_ref: over.engine_ref ?? null,
    why: over.why ?? 'because',
    conviction: over.conviction ?? null,
    review_date: over.review_date ?? null,
    tags: over.tags ?? [],
    triggers: over.triggers ?? [],
    attachments: over.attachments ?? [],
    archive: over.archive ?? null,
    history: over.history ?? [],
    created_at: over.created_at ?? '2026-08-01T00:00:00Z',
    created_by: 'test',
    updated_at: '2026-08-01T00:00:00Z',
  }
}

const call = (over: Partial<StandingCall> & { ticker: string; run_root: string }): StandingCall => ({
  company: `${over.ticker} Inc`,
  currency: 'USD',
  basket: 'Watchlist',
  decision: 'Watchlist',
  decision_date: '2026-08-01',
  entry_price: 100,
  ...over,
})

const deco = (rows: { ticker: string; size_in_trigger?: string; next_review?: string }[]) => ({
  file: '2026-08-16_sizing.json',
  generated_at: '2026-08-16',
  byTicker: new Map(rows.map((r) => [r.ticker, [r]])),
})

// ---- membership ----

await check('a Selected basket holds a position, so it is not on watch', () => {
  const rows = readEngineWatch(
    [call({ ticker: 'AAA', run_root: 'analyses/AAA_2026-08-01', basket: 'Selected' }), call({ ticker: 'BBB', run_root: 'analyses/BBB_2026-08-01' })],
    deco([]),
  )
  assert.deepEqual(rows.map((r) => r.ticker ?? r.listing.ticker), ['BBB'])
})

await check('a Selected name the sizing book still lists IS on watch (the skill knows more than the basket)', () => {
  const rows = readEngineWatch(
    [call({ ticker: 'AAA', run_root: 'analyses/AAA_2026-08-01', basket: 'Selected' })],
    deco([{ ticker: 'AAA', size_in_trigger: 'no proven edge yet' }]),
  )
  assert.equal(rows.length, 1, 'the sizing book overrides the basket floor')
  assert.equal(rows[0].size_in_trigger, 'no proven edge yet')
})

await check('two standing runs for one ticker yield ONE row, not a silent drop or a duplicate', () => {
  const rows = readEngineWatch(
    [
      call({ ticker: 'UBER', run_root: 'analyses/UBER_2026-08-09', decision_date: '2026-08-09' }),
      call({ ticker: 'UBER', run_root: 'analyses/UBER_2026-08-06', decision_date: '2026-08-06' }),
    ],
    deco([{ ticker: 'UBER' }]),
  )
  assert.equal(rows.length, 1)
  assert.equal(rows[0].run_root, 'analyses/UBER_2026-08-09', 'the newest standing run wins')
})

await check('engine prose is carried verbatim and never parsed into a number', () => {
  const prose = 'Track at $190-200 for re-entry (>12% margin of safety on base fair value $210).'
  const rows = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-07-10' })], deco([{ ticker: 'AMZN', size_in_trigger: prose }]))
  assert.equal(rows[0].size_in_trigger, prose)
  assert.deepEqual(rows[0].listing.currency, 'USD')
})

// ---- identity ----

await check('same ticker, different currency stays TWO rows', () => {
  const eng: EngineWatchRow[] = readEngineWatch(
    [call({ ticker: 'HCG', run_root: 'analyses/HCG_2026-08-01', currency: 'INR' })],
    deco([{ ticker: 'HCG' }]),
  )
  const { rows } = mergeWatchlist({ entries: [entry({ ticker: 'HCG', currency: 'USD' })], engine: eng, today: TODAY })
  assert.equal(rows.length, 2, 'INR and USD listings are different securities')
  assert.deepEqual(rows.map((r) => r.origin).sort(), ['engine', 'manual'])
})

await check('same ticker AND currency merges into one row badged both', () => {
  const eng = readEngineWatch([call({ ticker: 'BG', run_root: 'analyses/BG_2026-08-01' })], deco([{ ticker: 'BG' }]))
  const { rows } = mergeWatchlist({ entries: [entry({ ticker: 'BG', currency: 'USD', why: 'crush margins' })], engine: eng, today: TODAY })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].origin, 'both')
  assert.equal(rows[0].why, 'crush margins', 'the human half supplies the reason')
  assert.ok(rows[0].engine, 'the engine half is still attached')
})

// ---- archive durability: the core guarantee ----

const archivedEntry = (fp: string, scope: 'assertion' | 'listing' = 'assertion') =>
  entry({
    ticker: 'AMZN',
    currency: 'USD',
    archive: { at: '2026-08-17T10:00:00Z', by: 'me', reason: 'too expensive', muted_fingerprint: fp, mute_scope: scope },
  })

await check('an identical regenerated engine list does NOT resurrect an archived row', () => {
  const mk = () => readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-07-10' })], deco([{ ticker: 'AMZN', size_in_trigger: 'track at $190-200' }]))
  const first = mk()
  const e = archivedEntry(first[0].fingerprint)
  // regenerate the engine source from scratch — a different object, identical content
  const second = mk()
  const { rows, archived } = mergeWatchlist({ entries: [e], engine: second, today: TODAY })
  assert.equal(rows.length, 0, 'still hidden')
  assert.equal(archived.length, 1)
  assert.equal(archived[0].resurfaced, false)
})

await check('a REWORDED engine trigger brings the row back, badged', () => {
  const before = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-07-10' })], deco([{ ticker: 'AMZN', size_in_trigger: 'track at $190-200' }]))
  const e = archivedEntry(before[0].fingerprint)
  const after = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-07-10' })], deco([{ ticker: 'AMZN', size_in_trigger: 'now buy at $240 — thesis changed' }]))
  const { rows, archived } = mergeWatchlist({ entries: [e], engine: after, today: TODAY })
  assert.equal(archived.length, 0)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].resurfaced, true, 'the engine changed its view, so the mute no longer applies')
})

await check('a NEW run for the same name brings the row back', () => {
  const before = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-07-10' })], deco([{ ticker: 'AMZN' }]))
  const e = archivedEntry(before[0].fingerprint)
  const after = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-08-24' })], deco([{ ticker: 'AMZN' }]))
  const { rows } = mergeWatchlist({ entries: [e], engine: after, today: TODAY })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].resurfaced, true)
})

await check('mute_scope listing stays hidden even when the engine changes its view', () => {
  const before = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-07-10' })], deco([{ ticker: 'AMZN', size_in_trigger: 'a' }]))
  const e = archivedEntry(before[0].fingerprint, 'listing')
  const after = readEngineWatch([call({ ticker: 'AMZN', run_root: 'analyses/AMZN_2026-08-24' })], deco([{ ticker: 'AMZN', size_in_trigger: 'b' }]))
  const { rows, archived } = mergeWatchlist({ entries: [e], engine: after, today: TODAY })
  assert.equal(rows.length, 0, 'an explicit permanent mute is honoured')
  assert.equal(archived.length, 1)
})

await check('a purely manual archived row stays archived and is restorable', () => {
  const e = entry({ ticker: 'EMAAR', currency: 'AED', archive: { at: '2026-08-09T00:00:00Z', by: 'me', reason: 'dropped coverage', muted_fingerprint: null, mute_scope: 'assertion' } })
  const { rows, archived } = mergeWatchlist({ entries: [e], engine: [], today: TODAY })
  assert.equal(rows.length, 0)
  assert.equal(archived.length, 1)
  assert.equal(archived[0].origin, 'manual')
})

await check('the fingerprint is whitespace-stable but content-sensitive', () => {
  const a = fingerprintEngineRow({ run_root: 'r', decision: 'Watchlist', size_in_trigger: 'buy  at   100', next_review: '2026-09-01' })
  const b = fingerprintEngineRow({ run_root: 'r', decision: 'Watchlist', size_in_trigger: 'buy at 100', next_review: '2026-09-01' })
  const c = fingerprintEngineRow({ run_root: 'r', decision: 'Watchlist', size_in_trigger: 'buy at 101', next_review: '2026-09-01' })
  assert.equal(a, b, 'reflowed whitespace is not a change of view')
  assert.notEqual(a, c, 'a different number is')
})

// ---- regression: the quote fan-out must not cross listings ----
// getQuotes keys its result Map on the TICKER alone, so the route batches one listing per ticker per
// round. This pins the property the route depends on: a row is only ever handed the quote for ITS OWN
// listing_key, so a GBP row can never display the USD listing's price.

await check('a quote is matched to its own listing, never another currency of the same ticker', () => {
  const usd = makeListing({ ticker: 'HCG', currency: 'USD' })
  const inr = makeListing({ ticker: 'HCG', currency: 'INR' })
  assert.notEqual(usd.listing_key, inr.listing_key, 'the two listings are distinct keys')
  const q = (price: number, currency: string) => ({
    quote: { ticker: 'HCG', symbol: 'HCG', name: 'HCG', exchange: 'X', currency, price, as_of: null, as_of_is_close: false, delayed: false, source: 'cnbc' as const, stale: false },
    reason: null,
  })
  const quotes = new Map([[usd.listing_key, q(12.5, 'USD')], [inr.listing_key, q(604.2, 'INR')]])
  const { rows } = mergeWatchlist({
    entries: [entry({ ticker: 'HCG', currency: 'USD' }), entry({ ticker: 'HCG', currency: 'INR', entry_id: 'WL-20260818-99999999' })],
    engine: [], quotes, today: TODAY,
  })
  assert.equal(rows.length, 2)
  const byCur = new Map(rows.map((r) => [r.currency, r.quote?.price]))
  assert.equal(byCur.get('USD'), 12.5)
  assert.equal(byCur.get('INR'), 604.2, 'each row kept its OWN listing price')
})

await check('a manual row archived BEFORE the engine covered it comes back when the engine speaks', () => {
  // archived while nothing engine-side existed, so there was no assertion to fingerprint
  const e = entry({
    ticker: 'META', currency: 'USD',
    archive: { at: '2026-08-01T00:00:00Z', by: 'me', reason: 'too rich', muted_fingerprint: null, mute_scope: 'assertion' },
  })
  // nothing from the engine yet -> stays archived
  const before = mergeWatchlist({ entries: [e], engine: [], today: TODAY })
  assert.equal(before.rows.length, 0)
  assert.equal(before.archived.length, 1)

  // a research run now produces a call on it -> the one event most worth seeing must not stay hidden
  const eng = readEngineWatch([call({ ticker: 'META', run_root: 'analyses/META_2026-08-20' })], deco([{ ticker: 'META' }]))
  const after = mergeWatchlist({ entries: [e], engine: eng, today: TODAY })
  assert.equal(after.archived.length, 0)
  assert.equal(after.rows.length, 1)
  assert.equal(after.rows[0].resurfaced, true, 'null fingerprint vs a real one IS a material change')
})

await check('an explicit listing mute still outranks a first engine call', () => {
  const e = entry({
    ticker: 'META', currency: 'USD',
    archive: { at: '2026-08-01T00:00:00Z', by: 'me', reason: 'never again', muted_fingerprint: null, mute_scope: 'listing' },
  })
  const eng = readEngineWatch([call({ ticker: 'META', run_root: 'analyses/META_2026-08-20' })], deco([{ ticker: 'META' }]))
  const { rows, archived } = mergeWatchlist({ entries: [e], engine: eng, today: TODAY })
  assert.equal(rows.length, 0, 'a deliberate permanent mute is still honoured')
  assert.equal(archived.length, 1)
})

await check('a listing the price batch never answered for still says why it has no price', () => {
  // On the live list one name in ten had no quote AND no reason, so the row showed "no price" with nothing
  // behind it: the batch simply came back without that listing in it.
  const { rows } = mergeWatchlist({ entries: [entry({ ticker: 'NVO', currency: 'USD' })], engine: [], today: TODAY, quotes: new Map() })
  assert.equal(rows[0].quote, null)
  assert.equal(rows[0].quote_reason, 'not_quoted')
  const noCurrency = mergeWatchlist({ entries: [entry({ ticker: 'NVO', currency: null })], engine: [], today: TODAY, quotes: new Map() })
  assert.equal(noCurrency.rows[0].quote_reason, 'no_currency', 'and a listing with no currency says that instead')
})

await check('the key the acknowledge route derives is byte-identical to the row it must match', () => {
  // POST /api/watchlist/condition-seen stores under listingKey(ticker, currency); decorate() reads under
  // MergedWatchRow.listing_key. If those ever drifted the write would land under a key nobody reads, the
  // route would still answer {ok:true}, and nothing would be acknowledged — a silent no-op.
  const cases: [string, string | null][] = [['nu', 'usd'], ['NU', 'USD'], [' bp.l ', 'GBp'], ['BP.L', 'GBP'], ['X', null]]
  for (const [t, c] of cases) {
    assert.equal(listingKey(t, c), makeListing({ ticker: t, currency: c }).listing_key, `${t}|${c}`)
  }
  // Both sides normalise case the same way, so a client that sends the feed's own "GBp" still reaches the
  // row keyed "GBP" rather than writing under a key nobody reads. (Pence vs pounds is settled by the major
  // unit divisor in equity-quote, not by this key — the key must not split one listing in two.)
  assert.equal(listingKey('BP.L', 'GBp'), makeListing({ ticker: 'BP.L', currency: 'GBP' }).listing_key)
})

await check('a name says when it was last looked at, from the reviews and not from the sizing file', () => {
  const listing = makeListing({ ticker: 'BG', currency: 'USD' })
  const bunge: StandingCall = {
    ticker: 'BG', currency: 'USD', run_root: 'analyses/BG_2026-06-01', decision_date: '2026-06-01', latest_review_date: '2026-12-09',
    latest_action_now: { label: 'Keep watching' }, next_checkpoint: { due_date: '2027-06-01', status: 'upcoming' },
    latest_review_price: { value: 88.39, on: '2026-12-09' },
  }
  assert.deepEqual(lastLook([bunge], listing, '2026-12-29'), {
    on: '2026-12-09', said: 'Keep watching', price: { value: 88.39, currency: 'USD', on: '2026-12-09' }, next: { on: '2027-06-01', overdue: false },
  })
  assert.equal(lastLook([{ ...bunge, currency: 'INR' }], listing, '2026-12-29'), null, 'the same symbol in another currency is another company')
  assert.deepEqual(lastLook([{ ticker: 'BG', run_root: 'analyses/BG_2026-06-01', decision_date: '2026-06-01' }], listing, '2026-12-29'), { on: '2026-06-01', said: null, price: null, next: null },
    'a call with no review was last looked at the day it was made')
  const asked = { ...bunge, latest_next_check: { date: '2026-11-30' } }
  assert.deepEqual(lastLook([asked], listing, '2026-11-29')?.next, { on: '2026-11-30', overdue: false }, 'the day the last review asked for comes before the calendar from the day of the call')
  assert.deepEqual(lastLook([asked], listing, '2026-12-29')?.next, { on: '2026-11-30', overdue: true }, 'and it is late once it has passed')
  assert.deepEqual(lastLook([{ ...bunge, latest_next_check: { date: null } }], listing, '2026-12-29')?.next, { on: '2027-06-01', overdue: false }, 'a next check with no day falls back to the calendar')
  assert.equal(lastLook([], listing, '2026-12-29'), null, 'a name nobody researched was never looked at')
})

console.log(`\nwatchlist-merge.test.ts: ${passed} passed`)
