// Where the fund book lives, and the properties that keep it honest: statements are the source of
// truth, the book is always rebuilt from them, a re-upload is a no-op, and an unreadable file never
// reaches the store. Hermetic — points STATE_DIR at a throwaway directory, so nothing touches the real
// .state/ and no real statement is involved.
// Run: npx tsx test/portfolio-store.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'fundbook-state-'))
process.env.ENGINE_STATE_DIR = TMP
process.env.ENGINE_REPO_ROOT = TMP

const here = path.dirname(fileURLToPath(import.meta.url))
const xml = fs.readFileSync(path.join(here, 'fixtures', 'flex-sample.xml'), 'utf8')

// STATE_DIR is resolved at module load, so the import must follow the env assignment.
const store = await import('../src/portfolio-store')

let passed = 0
const fails: string[] = []
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`) }
  catch (e: any) { fails.push(name); console.log(`  FAIL ${name}\n       ${e?.message || e}`) }
}

check('an empty store reports no book rather than an error', () => {
  const read = store.readPortfolio()
  assert.equal(read.statements.length, 0)
  assert.equal(read.book, null)
  assert.deepEqual(store.readPortfolioMembership(), { asOf: null, positions: [] })
  assert.equal(read.error, null)
})

check('a saved statement is listed with the facts the operator needs', () => {
  const { status, statement } = store.saveStatement(xml, 'fund_book.xml')
  assert.equal(status, 'saved')
  assert.equal(statement.filename, 'fund_book.xml')
  assert.equal(statement.accountId, 'U0000000')
  assert.equal(statement.fromDate, '2026-01-01')
  assert.equal(statement.toDate, '2026-01-04')
  assert.equal(statement.trades, 11)
  assert.equal(store.listStatements().length, 1)
})

// A private benchmark calculation uses the same inputs as the synchronous reader, while
// freeing the request thread to answer the next navigation. Two open tabs share an active scan.
const expectedRead = store.readPortfolio()
let ticked = false
const tick = setImmediate(() => { ticked = true })
const [firstRead, secondRead] = await Promise.all([store.readPortfolioAsync(), store.readPortfolioAsync()])
clearImmediate(tick)
assert.equal(ticked, true)
assert.deepEqual(firstRead, expectedRead)
assert.deepEqual(secondRead, expectedRead)

check('the book is REBUILT from the stored statement, not stored as a derived blob', () => {
  const { book } = store.readPortfolio()
  assert.ok(book, 'a stored statement must produce a book')
  assert.equal(book!.reconciliation.ok, true, 'the rebuilt book must reconcile')
  assert.equal(book!.positions.length, 4)
  assert.deepEqual(store.readPortfolioMembership(), { asOf: book!.asOf, positions: book!.positions
    .filter(p => p.symbol && p.quantity !== 0 && p.quantity !== null).map(p => ({ symbol: p.symbol, currency: p.currency })) },
    'the filter gets no account, NAV, balances, trade history, or quantities')
  // Nothing derived is on disk — only the statement and its metadata.
  const files = fs.readdirSync(path.join(TMP, 'portfolio', 'statements')).sort()
  assert.deepEqual(files.map((f) => f.replace(/^[0-9a-f]{16}/, 'ID')), ['ID.json', 'ID.xml'])
})

check('re-uploading the same file changes nothing', () => {
  const again = store.saveStatement(xml, 'fund_book_copy.xml')
  assert.equal(again.status, 'duplicate', 'identical content must not be stored twice')
  assert.equal(store.listStatements().length, 1)
})

check('a file that is not a Flex export never reaches the store', () => {
  assert.throws(() => store.saveStatement('<html><body>not a statement</body></html>', 'wrong.html'), /FlexQueryResponse/)
  assert.throws(() => store.saveStatement(xml.slice(0, xml.indexOf('</Trades>')), 'truncated.xml'), /truncated/)
  assert.equal(store.listStatements().length, 1, 'a rejected upload must leave the store untouched')
})

check('the rebuild is cached, and the cache is invalidated by a write', () => {
  const first = store.readPortfolio().book
  assert.equal(store.readPortfolio().book, first, 'an unchanged store returns the same built book')
  const id = store.listStatements()[0]!.id
  assert.equal(store.deleteStatement(id), true)
  assert.equal(store.readPortfolio().book, null, 'the cache must not survive a delete')
  assert.equal(store.listStatements().length, 0)
})

check('a statement id is never a caller-supplied path', () => {
  assert.equal(store.deleteStatement('../../etc/passwd'), false)
  assert.equal(store.deleteStatement('not-a-hash'), false)
})

check('two accounts are surfaced as an error, with the statements still listed', () => {
  store.saveStatement(xml, 'a.xml')
  store.saveStatement(xml.replace(/accountId="U0000000"/g, 'accountId="U1111111"'), 'b.xml')
  const read = store.readPortfolio()
  assert.equal(read.statements.length, 2)
  assert.equal(read.book, null)
  assert.match(read.error ?? '', /span 2 accounts/)
  assert.throws(() => store.readPortfolioMembership(), /could not be reconciled/)
})

check('one unreadable statement refuses the whole book rather than building a partial one', () => {
  // The dangerous case: several statements listed, one of them corrupt on disk. Building from the rest
  // returns a book that looks complete and reconciles green while silently missing whole months of
  // trades and NAV — and the screen still lists the file that was quietly dropped.
  for (const s of store.listStatements()) store.deleteStatement(s.id)
  store.saveStatement(xml, 'good.xml')
  store.saveStatement(xml.replace('</FlexQueryResponse>', '<SecuritiesInfo/></FlexQueryResponse>'), 'second.xml')
  const statements = store.listStatements()
  assert.equal(statements.length, 2)
  const victim = statements[1]!
  // Corrupt it exactly as a truncated download or a bad copy would.
  fs.writeFileSync(path.join(TMP, 'portfolio', 'statements', `${victim.id}.xml`), '<FlexQueryResponse><Trades>')
  const read = store.readPortfolio()
  assert.equal(read.statements.length, 2, 'both stay listed so the operator can remove the bad one')
  assert.equal(read.book, null, 'no partial book')
  assert.match(read.error ?? '', new RegExp(victim.filename), 'the failing file is named')
  assert.ok(!(read.error ?? '').includes(TMP), 'the error must not leak state paths')
  for (const s of store.listStatements()) store.deleteStatement(s.id)
})

check('a sidecar from an older build gains its section counts on the next read', () => {
  // The store predates section counts, so every statement already on disk carries a sidecar without
  // them. Listing must not fail on those, and must not leave the operator staring at "no sections
  // recorded" forever when the file itself can answer the question.
  for (const s of store.listStatements()) store.deleteStatement(s.id)
  const { statement } = store.saveStatement(xml, 'older.xml')
  const meta = path.join(TMP, 'portfolio', 'statements', `${statement.id}.json`)
  const older = JSON.parse(fs.readFileSync(meta, 'utf8'))
  delete older.sections
  delete older.unmodelled
  fs.writeFileSync(meta, JSON.stringify(older, null, 2))

  const listed = store.listStatements()[0]!
  assert.equal(listed.sections.Trades, 11, 're-derived from the statement itself')
  assert.ok(Array.isArray(listed.unmodelled))
  // Written back, so the work happens once rather than on every read.
  assert.equal(JSON.parse(fs.readFileSync(meta, 'utf8')).sections.Trades, 11)
  for (const s of store.listStatements()) store.deleteStatement(s.id)
})

check('a sidecar whose statement has become unreadable still lists, with empty counts', () => {
  // This row is the only way to REMOVE the bad file — refusing to list it would strand the operator.
  const { statement } = store.saveStatement(xml, 'doomed.xml')
  const meta = path.join(TMP, 'portfolio', 'statements', `${statement.id}.json`)
  const older = JSON.parse(fs.readFileSync(meta, 'utf8'))
  delete older.sections
  delete older.unmodelled
  fs.writeFileSync(meta, JSON.stringify(older, null, 2))
  fs.writeFileSync(path.join(TMP, 'portfolio', 'statements', `${statement.id}.xml`), '<FlexQueryResponse><Trades>')

  const listed = store.listStatements()
  assert.equal(listed.length, 1)
  assert.deepEqual(listed[0]!.sections, {})
  assert.deepEqual(listed[0]!.unmodelled, [])
  for (const s of store.listStatements()) store.deleteStatement(s.id)
})

check('a hand-logged fill is answered by the statement that covers its date, end to end', () => {
  // The whole point of the feature, exercised through the store rather than the pure functions: log a
  // fill inside the fixture's window and one after it, then check what the read payload says.
  for (const s of store.listStatements()) store.deleteStatement(s.id)
  const inWindow = { symbol: 'ACME', side: 'buy', quantity: 5, price: 12.5, currency: 'USD', tradeDate: '2026-01-03' }
  const after = { symbol: 'ACME', side: 'buy', quantity: 7, price: 13, currency: 'USD', tradeDate: '2026-01-20' }
  store.logManualTrade(inWindow)
  store.logManualTrade(after)

  // With no statement at all, nothing can be superseded — both are live and both move the position.
  let read = store.readPortfolio()
  assert.equal(read.book, null)
  assert.equal(read.manual.live, 2)
  assert.equal(read.manual.effects[0]!.delta, 12)

  store.saveStatement(xml, 'jan.xml') // covers 2026-01-01 → 2026-01-04
  read = store.readPortfolio()
  assert.ok(read.book, 'the book still builds — manual entries never enter it')
  assert.equal(read.book!.reconciliation.ok, true, 'and they never touch the reconciliation checks')
  assert.equal(read.manual.live, 1)
  assert.equal(read.manual.superseded, 1)
  assert.equal(read.manual.trades.find((t) => t.tradeDate === '2026-01-03')!.supersededBy!.filename, 'jan.xml')
  assert.equal(read.manual.effects[0]!.delta, 7, 'only the live entry still moves the position')

  // Nothing was thrown away: both are still on disk until the operator clears them.
  assert.equal(read.manual.trades.length, 2)
  assert.equal(store.clearSupersededManual(), 1)
  read = store.readPortfolio()
  assert.equal(read.manual.trades.length, 1)
  assert.equal(read.manual.trades[0]!.tradeDate, '2026-01-20')

  assert.equal(store.removeManualTrade(read.manual.trades[0]!.id), true)
  assert.equal(store.readPortfolio().manual.trades.length, 0)
  for (const s of store.listStatements()) store.deleteStatement(s.id)
})

check('a rejected entry is never stored, and says why', () => {
  assert.throws(
    () => store.logManualTrade({ symbol: 'ACME', side: 'buy', quantity: -1, price: 10, currency: 'USD', tradeDate: '2026-01-03' }),
    /quantity/,
  )
  assert.equal(store.readPortfolio().manual.trades.length, 0)
})

check('a statement is never left both invisible and permanently "already imported"', () => {
  // listStatements reads the .json; the duplicate check reads the .xml. Writing the XML first opened a
  // window where a crash between the two left a statement the list cannot show and the duplicate check
  // will never accept again — unimportable AND undeletable. The sidecar goes down first, so the failure
  // inverts: the row is listed, reported unreadable, removable, and a re-upload repairs it.
  for (const s of store.listStatements()) store.deleteStatement(s.id)
  const { statement } = store.saveStatement(xml, 'ordering.xml')
  const dir = path.join(TMP, 'portfolio', 'statements')
  // Simulate the crash by removing whichever file the interrupted write would not have reached.
  fs.rmSync(path.join(dir, `${statement.id}.xml`), { force: true })

  const listed = store.listStatements()
  assert.equal(listed.length, 1, 'the operator can still SEE it')
  const read = store.readPortfolio()
  assert.equal(read.book, null)
  assert.match(read.error ?? '', /ordering\.xml/, 'and is told which file is the problem')
  assert.equal(store.saveStatement(xml, 'again.xml').status, 'saved', 're-uploading repairs it rather than being refused')
  for (const s of store.listStatements()) store.deleteStatement(s.id)
})

check('a fill dated today in the operator\u2019s own timezone is accepted', () => {
  // The guard compared a LOCAL calendar day from the form against a UTC "today". East of UTC the local
  // day starts hours earlier, so this morning's real fill was rejected as being in the future.
  const now = new Date()
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  assert.doesNotThrow(() => store.logManualTrade({
    symbol: 'ACME', side: 'buy', quantity: 1, price: 10, currency: 'USD', tradeDate: localToday,
  }), `a fill dated ${localToday} is today wherever the operator is`)
  for (const t of store.readPortfolio().manual.trades) store.removeManualTrade(t.id)
})

check('the forward benchmark chain survives a stale statement when the feed itself is unbroken', () => {
  // The gap used to be measured from the fixed statement date `last`. A statement more than the gap
  // ceiling behind the live mark then broke the chain on its FIRST feed row, even with a continuous
  // daily feed all the way through today — dropping the forward level the chart looks up by exact date.
  const last = '2026-01-01'
  const inWindow = [
    { date: '2026-01-01', close: 100 }, // <= last, skipped
    { date: '2026-01-02', close: 101 }, { date: '2026-01-03', close: 102 }, { date: '2026-01-04', close: 103 },
    { date: '2026-01-05', close: 104 }, { date: '2026-01-06', close: 105 }, { date: '2026-01-07', close: 106 },
    { date: '2026-01-08', close: 107 }, { date: '2026-01-09', close: 108 }, { date: '2026-01-10', close: 109 },
    { date: '2026-01-11', close: 110 }, // 10 calendar days past `last` — beyond a single 7-day gap ceiling
  ]
  const levels = store.forwardBenchmarkLevels(inWindow, last, 100)
  assert.equal(levels.length, 10, 'an unbroken daily feed is never broken by elapsed time since the statement')
  assert.equal(levels[levels.length - 1]!.date, '2026-01-11')
  assert.ok(Math.abs(levels[levels.length - 1]!.level - 110) < 1e-9)
})

check('the forward benchmark chain still stops at a real hole in the feed', () => {
  const levels = store.forwardBenchmarkLevels(
    [
      { date: '2026-01-01', close: 100 },
      { date: '2026-01-02', close: 101 },
      { date: '2026-01-20', close: 200 }, // an 18-day hole — a real gap, not a stale statement
    ],
    '2026-01-01',
    100,
  )
  assert.equal(levels.length, 1, 'the chain stops at the hole rather than jumping across it')
  assert.equal(levels[0]!.date, '2026-01-02')
})

check('the cash hurdle is the feed\u2019s own latest rate, carrying the feed\u2019s date', () => {
  // It was a constant: 4.3% as of 2 January, still what every Sharpe, Sortino and Calmar was measured
  // against in September. The same feed that carries the benchmark carries this series daily.
  const rf = store.riskFreeNow({ rows: [{ date: '2026-09-14', close: 4.05 }, { date: '2026-09-15', close: 4.11 }], provider: 'fred' }, '2026-09-16')
  assert.equal(rf.pct, 4.11)
  assert.equal(rf.asOf, '2026-09-15')
  assert.equal(rf.fromFeed, true)
  assert.match(rf.source, /FRED DTB3/)
  assert.doesNotMatch(rf.source, /not refreshed since/, 'a day behind is not stale')
})

check('a zero rate from the feed is a rate, not a missing one', () => {
  const rf = store.riskFreeNow({ rows: [{ date: '2021-01-06', close: 0 }], provider: 'fred' })
  assert.equal(rf.pct, 0)
  assert.equal(rf.fromFeed, true)
})

check('with no feed the hurdle falls back to the dated constant, and says that is what it is', () => {
  const rf = store.riskFreeNow({ rows: [], provider: null })
  assert.equal(rf.pct, store.RISK_FREE.pct)
  assert.equal(rf.asOf, store.RISK_FREE.asOf)
  assert.equal(rf.fromFeed, false)
  assert.match(rf.source, /no feed loaded/)
})

check('a rate that stopped arriving is still used, and the source says how far behind it is', () => {
  // Better than a constant written in January, but it is no longer today's — and the percentage on screen
  // cannot show its own age, so the source line has to.
  const rf = store.riskFreeNow({ rows: [{ date: '2026-08-01', close: 4.4 }], provider: 'fred' }, '2026-09-16')
  assert.equal(rf.pct, 4.4)
  assert.match(rf.source, /not refreshed since, 46 days before the book/)
})

check('a future-dated row (an operator typo) is excluded — the latest USABLE rate wins, not the latest row', () => {
  // A mistyped year (2026-09-20 instead of, say, 2025) sorts last but has not happened yet as of the
  // injected "today" of 2026-09-16. Before the fix this became "the rate now" and the fallback every
  // historical window with no coverage of its own would be charged.
  const rf = store.riskFreeNow(
    { rows: [{ date: '2026-09-14', close: 4.05 }, { date: '2026-09-20', close: 9.99 }], provider: 'fred' },
    '2026-09-14', '2026-09-16',
  )
  assert.equal(rf.pct, 4.05, 'the future row must never be selected as the current rate')
  assert.equal(rf.asOf, '2026-09-14')
})

check('a feed whose every observation is future-dated falls back to the constant, and says why', () => {
  const rf = store.riskFreeNow({ rows: [{ date: '2026-09-20', close: 9.99 }], provider: 'fred' }, '2026-09-14', '2026-09-16')
  assert.equal(rf.pct, store.RISK_FREE.pct)
  assert.equal(rf.fromFeed, false)
  assert.match(rf.source, /dated after today/, 'named separately from "no feed loaded" — the feed IS present, just unusable')
})

check('a rate published from another provider is not attributed to FRED', () => {
  // readRates picks the widest series it can find, which need not be the one usually expected; naming FRED
  // over an operator-dropped file would cite a source the number did not come from (§5).
  const rf = store.riskFreeNow({ rows: [{ date: '2026-09-15', close: 4.11 }], provider: 'operator' }, '2026-09-16')
  assert.match(rf.source, /the operator feed/)
  assert.doesNotMatch(rf.source, /FRED/)
})

check('each window is charged the cash of its OWN period, not of today', () => {
  // A book spanning a rate cycle had its since-inception excess recomputed at the newest yield, so adding
  // tomorrow's observation rewrote what last year earned.
  const rows = [
    { date: '2025-01-02', close: 1 }, { date: '2025-06-02', close: 1 },
    { date: '2026-09-14', close: 5 }, { date: '2026-09-15', close: 5 },
  ]
  const over = store.riskFreeOver(rows)
  assert.equal(over('2025-01-01', '2025-12-31'), 1, 'the year that paid 1% is charged 1%')
  assert.equal(over('2026-09-01', '2026-09-16'), 5)
  assert.equal(over('2025-01-01', '2026-09-16'), 3, 'and a window spanning both is charged the average across it')
  assert.equal(over('2024-01-01', '2024-06-30'), store.RISK_FREE.pct, 'before the feed begins, the dated constant')
  assert.equal(over('2025-07-01', '2025-08-01'), 1, 'a window with no observation takes the rate still standing')
})

try { fs.rmSync(TMP, { recursive: true, force: true }) } catch { /* best effort */ }
console.log(`\n${passed} passed, ${fails.length} failed`)
if (fails.length) { console.error('FAILED: ' + fails.join(', ')); process.exit(1) }
