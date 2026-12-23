// AS (forecast overdue) / AW (kill-criteria overdue): live TS port of scripts/eval.py's
// eval_as_forecast_overdue / eval_aw_kill_criteria_overdue (PR #435's suggested next step — surface
// both in GET /api/calls / /research:track without waiting for a manual `/research:eval` run).
// Fixture dates are pinned far in the past (2020) / far in the future (2099) so the assertions never
// drift with the real clock. Run: npx tsx test/calls-needs-attention.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { forecastReversalsOpen, forecastsOverdue, killCriteriaOverdue, listAllCalls } from '../src/outputs'
import type { ReviewForecastSource, ReviewKillCriteriaSource, ReviewReversalSource } from '../src/outputs'
import type { PublishedTreeAuthority } from '../src/published-git'

const DATE = '2020-01-01'

let passed = 0
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn()
    passed++
    console.log(`  ok  ${name}`)
  } catch (e: any) {
    console.error(`FAIL  ${name}\n      ${e?.message || e}`)
    process.exitCode = 1
  }
}

const files = new Map<string, Buffer>()

function mkCallDir(ticker: string, record: Record<string, unknown>): string {
  const root = `analyses/${ticker}_${DATE}`
  files.set(`${root}/decision_record.json`, Buffer.from(JSON.stringify(record, null, 2)))
  files.set(`${root}/final_thesis.md`, Buffer.from(`# ${ticker}\n`))
  return root
}

function authority(): PublishedTreeAuthority {
  const snapshot = new Map(files)
  return {
    commit: 'a'.repeat(40),
    paths: new Set(snapshot.keys()),
    readRequired(repoPath: string): Buffer {
      const value = snapshot.get(repoPath)
      if (!value) throw Object.assign(new Error('missing test blob'), { code: 'CALLS_AUTHORITY_UNAVAILABLE' })
      return value
    },
    async loadRequired(repoPaths: Iterable<string>): Promise<void> {
      for (const repoPath of repoPaths) {
        const value = snapshot.get(repoPath)
        if (!value) throw Object.assign(new Error('missing test blob'), { code: 'CALLS_AUTHORITY_UNAVAILABLE' })
      }
    },
  }
}

await check('an overdue, still-open forecast_ledger entry is reported with its due date and index', async () => {
    mkCallDir('ZZATTA', {
      ticker: 'ZZATTA', company_name: 'Attention Co A', decision_date: DATE, decision: 'Watchlist',
      forecast_ledger: [
        { prediction: 'thing happens', status: 'open', time_window: 'By 2020-02-01' },
        { prediction: 'later thing', status: 'open', time_window: 'By 2099-01-01' }, // not yet due
        { prediction: 'settled thing', status: 'confirmed', time_window: 'By 2020-02-01' }, // resolved
      ],
    })
    const { calls, needs_attention } = await listAllCalls(authority())
    const c = calls.find((c: any) => c.ticker === 'ZZATTA')
    assert.ok(c, 'call must appear in listAllCalls()')
    assert.equal(c.needs_attention.forecasts_overdue.length, 1, 'only the overdue, still-open entry is flagged')
    assert.equal(c.needs_attention.forecasts_overdue[0].due_date, '2020-02-01')
    assert.match(c.needs_attention.forecasts_overdue[0].description, /forecast_ledger\[0\]/)
    assert.equal(c.needs_attention.kill_criteria_overdue.length, 0)
    const na = needs_attention.filter((n: any) => n.ticker === 'ZZATTA')
    assert.equal(na.length, 1, 'the top-level ranked list must carry the same overdue item')
    assert.equal(na[0].type, 'forecast')
    assert.equal(na[0].run_root, 'analyses/ZZATTA_2020-01-01')
})

await check('an overdue kill_criteria monitor event (free-text month) is reported; an undateable one is not', async () => {
    mkCallDir('ZZATTB', {
      ticker: 'ZZATTB', company_name: 'Attention Co B', decision_date: DATE, decision: 'Watchlist',
      kill_criteria: [
        { criterion: 'auditor resigns', monitor: 'FY2020 results release (~Feb 2020)' }, // overdue (bare month closes on the 28th)
        { criterion: 'regulator acts', monitor: 'a ruling sometime in the future (~Dec 2099)' }, // not yet due
        { criterion: 'no date at all', monitor: 'ongoing management commentary' }, // undateable — never flagged
        'a legacy plain-string kill criterion with no monitor field at all', // undateable — never flagged, never crashes
      ],
    })
    const { calls } = await listAllCalls(authority())
    const c = calls.find((c: any) => c.ticker === 'ZZATTB')
    assert.ok(c)
    assert.equal(c.needs_attention.kill_criteria_overdue.length, 1)
    assert.equal(c.needs_attention.kill_criteria_overdue[0].due_date, '2020-02-28')
    assert.match(c.needs_attention.kill_criteria_overdue[0].description, /kill_criteria\[0\]/)
    assert.match(c.needs_attention.kill_criteria_overdue[0].description, /auditor resigns/)
})

await check('an invalid calendar date embedded in free text (Feb 30) is never returned as a due date', async () => {
    mkCallDir('ZZATTC', {
      ticker: 'ZZATTC', company_name: 'Attention Co C', decision_date: DATE, decision: 'Watchlist',
      forecast_ledger: [{ prediction: 'bad date', status: 'open', time_window: 'By 2020-02-30' }],
    })
    const { calls } = await listAllCalls(authority())
    const c = calls.find((c: any) => c.ticker === 'ZZATTC')
    assert.equal(c.needs_attention.forecasts_overdue.length, 0, 'an invalid calendar date must fall through to undateable, never overdue')
})

await check('a window is open until it ENDS: range, window_end and approximate forms match the Python reader', async () => {
    mkCallDir('ZZATTW', {
      ticker: 'ZZATTW', company_name: 'Attention Co W', decision_date: DATE, decision: 'Watchlist',
      forecast_ledger: [
        { prediction: 'open range', status: 'open', time_window: '2020-02-01 to 2099-01-01' },   // closes 2099
        { prediction: 'open window_end', status: 'open', time_window: '2020-02-01 onward', window_end: '2099-01-01T23:59:59Z' },
        { prediction: 'closed range', status: 'open', time_window: '2020-02-01 to 2020-02-10' }, // closed
        { prediction: 'approx past', status: 'open', time_window: 'by FY20 annual report (~mid-2020)' },
        { prediction: 'approx future', status: 'open', time_window: 'By mid-2099' },
      ],
    })
    const { calls } = await listAllCalls(authority())
    const c = calls.find((c: any) => c.ticker === 'ZZATTW')
    const due = c.needs_attention.forecasts_overdue.map((f: any) => f.due_date).sort()
    assert.deepEqual(due, ['2020-02-10', '2020-08-31'], 'only windows that have closed are overdue, at their closing date')
})

await check('the top-level needs_attention list is ranked oldest-due-date first, across tickers', async () => {
    mkCallDir('ZZATTD', {
      ticker: 'ZZATTD', company_name: 'Attention Co D', decision_date: DATE, decision: 'Watchlist',
      forecast_ledger: [{ prediction: 'later', status: 'open', time_window: 'By 2020-06-01' }],
    })
    mkCallDir('ZZATTE', {
      ticker: 'ZZATTE', company_name: 'Attention Co E', decision_date: DATE, decision: 'Watchlist',
      forecast_ledger: [{ prediction: 'earlier', status: 'open', time_window: 'By 2020-03-01' }],
    })
    const { needs_attention } = await listAllCalls(authority())
    const idxD = needs_attention.findIndex((n: any) => n.ticker === 'ZZATTD')
    const idxE = needs_attention.findIndex((n: any) => n.ticker === 'ZZATTE')
    assert.ok(idxE >= 0 && idxD >= 0)
    assert.ok(idxE < idxD, 'the earlier (more overdue) due date must rank first')
})

await check('a forecast resolved by a filed review is not overdue; a walked-back resolution is flagged', async () => {
    const root = mkCallDir('ZZATTF', {
      ticker: 'ZZATTF', company_name: 'Attention Co F', decision_date: DATE, decision: 'Watchlist',
      forecast_ledger: [
        { prediction: 'Revenue beats', status: 'open', time_window: 'By 2020-02-01' }, // resolved by text
        { prediction: 'Margin holds', status: 'open', time_window: 'By 2020-02-01' },  // resolved by forecast_index
        { prediction: 'Capex cut', status: 'open', time_window: 'By 2020-02-01' },     // confirmed, then walked back
        { prediction: 'Dup', status: 'open', time_window: 'By 2020-02-01' },           // ambiguous text — never linked
        { prediction: 'dup', status: 'open', time_window: 'By 2020-02-01' },
      ],
    })
    const review = (date: string, rows: unknown[], suffix = '') =>
      files.set(`${root}/reviews/${date}_30d_decision_review${suffix}.json`,
        Buffer.from(JSON.stringify({ review_date: date, review_window: '30d', forecast_results: rows })))
    review('2020-03-01', [
      { prediction: '  revenue   BEATS ', status: 'Confirmed' },
      { prediction: 'see ledger', forecast_index: 2, status: 'falsified' },
      { prediction: 'Capex cut', status: 'confirmed' },
      { prediction: 'DUP', status: 'confirmed' },
    ])
    review('2020-03-01', [{ prediction: 'forecast #3', status: 'not assessable' }], '_v2')
    const { calls } = await listAllCalls(authority())
    const c = calls.find((c: any) => c.ticker === 'ZZATTF')
    const owed = c.needs_attention.forecasts_overdue
    assert.deepEqual(owed.map((o: any) => o.description.match(/forecast_ledger\[(\d+)\]/)[1]), ['2', '3', '4'])
    assert.match(owed[0].description, /CONTRADICTION — the 2020-03-01 review recorded 'confirmed'/)
    assert.deepEqual(owed[0].contradicted_resolution, { status: 'confirmed', date: '2020-03-01' })
    assert.deepEqual(owed[0].last_review, { date: '2020-03-01', status: 'not assessable' })
    assert.equal(owed[1].last_review, undefined, 'ambiguous duplicate text is never linked')
})

const openForecast = (prediction: unknown, probability: unknown = 55) => ({
  prediction, probability, status: 'open', due_date: '2020-02-01',
})
const filedReview = (rows: unknown[], date = '2020-03-01', suffix = ''): ReviewForecastSource => ({
  review_date: date, basename: `${date}_30d_decision_review${suffix}.json`, forecast_results: rows,
})

await check('the filed HCG identity pair links once without rewriting either original prediction', () => {
  // Frozen identity from HCG_2026-06-01 ledger[2] and its 2026-09-02 90d review[2].
  // Due dates below are synthetic; this tests identity, not source timing or financial outcomes.
  const original = 'FQ1 FY27 revenue misses the ~INR 7,340.9M (~+20% implied) consensus bar'
  const reviewed = 'FQ1 FY27 revenue misses the ~INR 7,340.9M (~+20% implied) consensus bar.'
  const ledger = [openForecast('Debt rises'), openForecast('Margin holds'), openForecast(original)]
  const before = forecastsOverdue(ledger, '2026-09-03')
  const after = forecastsOverdue(ledger, '2026-09-03', [filedReview([
    { prediction: reviewed, status: 'confirmed' },
  ], '2026-09-02')])
  assert.equal(before.length, 3)
  assert.equal(after.length, 2, 'one filed outcome clears exactly its original forecast')
  assert.deepEqual(after, before.slice(0, 2), 'other original forecasts remain owed')
  assert.equal(ledger[2].prediction, original)
})

await check('one terminal ASCII full stop links in either direction with existing whitespace normalization', () => {
  const prediction = 'Q1 FY27 revenue below INR 7,340.9M'
  for (const [ledgerText, reviewText] of [[prediction, prediction + '.'], [prediction + '.', prediction]]) {
    assert.deepEqual(forecastsOverdue([openForecast(ledgerText)], '2020-04-01', [filedReview([
      { prediction: `  ${reviewText.replace('revenue below', 'REVENUE   below')}  `, status: 'confirmed' },
    ])]), [])
  }
})

await check('sparse and malformed ledger rows retain their original forecast indexes', () => {
  const ledger: unknown[] = new Array(8)
  ledger[1] = null
  ledger[2] = ['EPS up']
  ledger[3] = 'EPS up'
  ledger[4] = openForecast('EPS up')
  ledger[5] = { prediction: null }
  ledger[7] = openForecast('Debt rises')
  const resolved = { prediction: 'EPS up.', status: 'confirmed' }
  const owed = forecastsOverdue(ledger, '2020-04-01', [filedReview([resolved])])
  assert.equal(owed.length, 1, 'holes and malformed rows never become identity candidates')
  assert.match(owed[0].description, /forecast_ledger\[7\]/, 'original indexes survive key caching')
  assert.deepEqual(forecastsOverdue(ledger, '2020-04-01', [filedReview([
    resolved, { prediction: 'see ledger', forecast_index: 8, status: 'falsified' },
  ])]), [], 'explicit references still address the original sparse ledger')
})

await check('terminal-full-stop fallback rejects changed claims, other punctuation and malformed identities', () => {
  const prediction = 'Q1 FY27 revenue below INR 7,340.9M by 2020-03-01'
  const changed: unknown[] = [
    prediction.replace('7,340.9', '7,340.8') + '.',
    prediction.replace('below', 'above') + '.',
    prediction.replace('Q1', 'Q2') + '.',
    prediction.replace('FY27', 'FY28') + '.',
    prediction.replace('2020-03-01', '2020-03-02') + '.',
    prediction.replace('below', 'not below') + '.',
    prediction.replace('below', 'materially below') + '.',
    prediction + '!', prediction + '?', prediction + '..', prediction + ' .', prediction + '。',
    null, [], {}, '', '.',
  ]
  for (const text of changed) {
    const owed = forecastsOverdue([openForecast(prediction)], '2020-04-01', [filedReview([
      { prediction: text, status: 'confirmed' },
    ])])
    assert.equal(owed.length, 1, `changed or malformed review remains unmatched: ${JSON.stringify(text)}`)
    assert.equal(owed[0].last_review, undefined, 'no positional fallback')
  }
  for (const [ledgerText, reviewText] of [
    ['Revenue < 100', 'Revenue <= 100.'], ['Revenue < 100', 'Revenue < 100.0.'],
    ['EPS up..', 'EPS up...'], ['EPS up .', 'EPS up'],
    ...['!', '?', '$', '--', '()', '>='].map(token => [token, token + '.']),
  ]) {
    const owed = forecastsOverdue([openForecast(ledgerText)], '2020-04-01', [filedReview([
      { prediction: reviewText, status: 'confirmed' },
    ])])
    assert.equal(owed.length, 1, `unsupported identity stays unmatched: ${ledgerText} / ${reviewText}`)
    assert.equal(owed[0].last_review, undefined)
  }
})

await check('every original ledger row blocks ambiguous fallback, including invalid probabilities', () => {
  for (const duplicate of ['Margin expands', '  MARGIN   expands  ']) {
    const ledger = [openForecast('Margin expands'), openForecast(duplicate, 0.8)]
    const owed = forecastsOverdue(ledger, '2020-04-01', [filedReview([
      { prediction: 'Margin expands.', status: 'confirmed' },
    ])])
    assert.equal(owed.length, 2, 'invalid-probability duplicates remain identity candidates')
    assert.ok(owed.every(item => item.last_review === undefined))
  }
  const variants = [openForecast('Margin expands'), openForecast('Margin expands.', 0.8)]
  const owed = forecastsOverdue(variants, '2020-04-01', [filedReview([
    { prediction: 'Margin expands.', status: 'confirmed' },
  ])])
  assert.equal(owed.length, 1, 'an exact unique variant still wins before fallback ambiguity')
  assert.match(owed[0].description, /forecast_ledger\[0\]/)
})

await check('existing numeric index, exact-text and # reference precedence stays ahead of fallback', () => {
  const ledger = [openForecast('EPS up'), openForecast('Debt rises')]
  for (const row of [
    { prediction: 'EPS up.', forecast_index: 2.0, status: 'confirmed' },
    { prediction: 'EPS up', forecast_index: 2, status: 'confirmed' },
  ]) {
    const owed = forecastsOverdue(ledger, '2020-04-01', [filedReview([row])])
    assert.equal(owed.length, 1)
    assert.match(owed[0].description, /forecast_ledger\[0\]/, 'explicit index keeps priority')
  }
  const refLedger = [openForecast('forecast #2.'), openForecast('Debt rises')]
  const referred = forecastsOverdue(refLedger, '2020-04-01', [filedReview([
    { prediction: 'forecast #2', status: 'confirmed' },
  ])])
  assert.equal(referred.length, 1)
  assert.match(referred[0].description, /forecast_ledger\[0\]/, '# reference precedes sentence fallback')
  const exact = forecastsOverdue([openForecast('forecast #2'), openForecast('Debt rises')], '2020-04-01', [filedReview([
    { prediction: 'forecast #2', status: 'confirmed' },
  ])])
  assert.equal(exact.length, 1)
  assert.match(exact[0].description, /forecast_ledger\[1\]/, 'unique exact text precedes # reference')
  assert.equal(forecastsOverdue(ledger, '2020-04-01', [filedReview([
    { prediction: 'forecast 2', forecast_index: '2', status: 'confirmed' },
  ])]).length, 2, 'no # or string-index broadening')
})

await check('full-stop fallback preserves latest-per-entry history and walked-back-resolution contradictions', () => {
  const ledger = [openForecast('EPS up'), openForecast('Debt rises')]
  const reviews = [
    filedReview([{ prediction: 'EPS up.', status: 'not assessable' }], '2020-04-01', '_v2'),
    filedReview([{ prediction: 'EPS up.', status: 'confirmed' }], '2020-04-01'),
    filedReview([{ prediction: 'EPS up', status: 'still open' }], '2020-03-01'),
    filedReview([{ prediction: 'Debt rises.', status: 'confirmed' }], '2020-02-15'),
  ]
  const owed = forecastsOverdue(ledger, '2020-05-01', reviews)
  assert.equal(owed.length, 1, 'a later review of another forecast does not erase the earlier debt resolution')
  assert.deepEqual(owed[0].last_review, { date: '2020-04-01', status: 'not assessable' })
  assert.deepEqual(owed[0].contradicted_resolution, { date: '2020-04-01', status: 'confirmed' })
  assert.match(owed[0].description, /CONTRADICTION/)
  assert.deepEqual(forecastsOverdue(ledger, '2020-06-01', [...reviews,
    filedReview([{ prediction: 'EPS up.', status: 'falsified' }], '2020-05-01'),
  ]), [], 'a later resolution clears the contradiction using the existing status policy')
})

await check('AW × filed reviews: kill_criteria_results settles a criterion end to end (listAllCalls)', async () => {
  const root = mkCallDir('ZZATTK', {
    ticker: 'ZZATTK', company_name: 'Attention Co K', decision_date: DATE, decision: 'Watchlist',
    kill_criteria: [
      { condition: 'Revenue misses', monitor: 'Q4 print 2020-02-10' },  // settled by index
      { condition: 'Margin breaks', monitor: 'Q4 print 2020-02-10' },   // settled by unique text
      { condition: 'Rolling pair', monitor: 'Q4 print 2020-02-10' },    // read but not settled
      { condition: 'Never read', monitor: 'Q4 print 2020-02-10' },      // no review row at all
    ],
  })
  files.set(`${root}/reviews/2020-03-01_30d_decision_review.json`, Buffer.from(JSON.stringify({
    review_date: '2020-03-01', review_window: '30d', thesis_status: 'on-track',
    kill_criteria_results: [
      { criterion_index: 1, status: 'not triggered' },
      { condition: '  margin   BREAKS ', status: 'Not Triggered' },
      { criterion_index: 3, status: 'not assessable' },
    ],
  })))
  const { calls } = await listAllCalls(authority())
  const owed = calls.find((c: any) => c.ticker === 'ZZATTK').needs_attention.kill_criteria_overdue
  assert.deepEqual(owed.map((o: any) => o.description.match(/kill_criteria\[(\d+)\]/)[1]), ['2', '3'])
  assert.deepEqual(owed[0].last_review, { date: '2020-03-01', status: 'not assessable' })
  assert.match(owed[1].description, /was never checked: Never read/)
})

// Same inputs and expected strings as scripts/eval.py's AW×reviews selftest (Python is the reference).
const kcRow = [{ condition: 'c2', monitor: 'resolves 2026-07-22' }]
const kcReview = (date: string, rows: unknown[], ts = 'on-track', basename?: string): ReviewKillCriteriaSource => ({
  review_date: date, basename: basename ?? `${date}_90d_decision_review.json`, thesis_status: ts, kill_criteria_results: rows,
})
await check('AW × filed reviews: byte-identical to the Python reference on every settling rule', () => {
  const run = (reviews: ReviewKillCriteriaSource[]) => killCriteriaOverdue(kcRow, '2026-08-01', reviews)
  assert.deepEqual(run([kcReview('2026-07-25', [{ criterion_index: 1, status: 'not triggered' }])]), [])
  assert.deepEqual(run([kcReview('2026-07-15', [{ criterion_index: 1, status: 'not triggered' }])]), [{
    due_date: '2026-07-22',
    description: 'kill_criteria[0] monitor event (2026-07-22) has passed and is not settled [last reviewed 2026-07-15 — before the monitor event: not triggered]: c2',
    last_review: { date: '2026-07-15', status: 'not triggered' },
  }])
  assert.deepEqual(run([kcReview('2026-07-25', [{ criterion_index: 1, status: 'Not Assessable' }])]), [{
    due_date: '2026-07-22',
    description: 'kill_criteria[0] monitor event (2026-07-22) has passed and is not settled [last reviewed 2026-07-25: not assessable]: c2',
    last_review: { date: '2026-07-25', status: 'not assessable' },
  }])
  assert.deepEqual(run([kcReview('2026-07-25', [{ criterion_index: 1, status: 'triggered' }], 'broken')]), [])
  assert.deepEqual(run([kcReview('2026-07-25', [{ criterion_index: 1, status: 'triggered' }], 'on-track')]), [{
    due_date: '2026-07-22',
    description: "kill_criteria[0] was recorded TRIGGERED by the 2026-07-25 review, but that review's thesis_status is 'on-track' — a fired kill criterion under an intact thesis is a contradiction; adjudicate (§3/§8): c2",
    last_review: { date: '2026-07-25', status: 'triggered' },
  }])
  assert.deepEqual(run([kcReview('2026-07-25', [{ condition: '  C2 ', status: 'not triggered' }])]), [])
  assert.deepEqual(run([
    kcReview('2026-07-25', [{ criterion_index: 1, status: 'not assessable' }]),
    kcReview('2026-07-25', [{ criterion_index: 1, status: 'not triggered' }], 'on-track', '2026-07-25_90d_decision_review_v2.json'),
  ]), [], 'a same-day _v2 correction is the standing review')
  assert.equal(run([kcReview('2026-07-25', [{ criterion_index: 0, status: 'not triggered' }])]).length, 1, '0 is not a 1-based index')
  assert.equal(killCriteriaOverdue([...kcRow, ...kcRow], '2026-08-01',
    [kcReview('2026-07-25', [{ condition: 'c2', status: 'not triggered' }])]).length, 2, 'ambiguous text is never linked')
})

await check('AW × filed reviews: a fired criterion under an intact thesis surfaces even with no passed monitor date', () => {
  const fired = (ts: string) => [kcReview('2026-07-25', [{ criterion_index: 1, status: 'triggered' }], ts)]
  const contradiction = (crit: string) => [{
    due_date: '2026-07-25',
    description: `kill_criteria[0] was recorded TRIGGERED by the 2026-07-25 review, but that review's thesis_status is 'on-track' — a fired kill criterion under an intact thesis is a contradiction; adjudicate (§3/§8): ${crit}`,
    last_review: { date: '2026-07-25', status: 'triggered' },
  }]
  const undated = [{ condition: 'c3', monitor: 'Rebuild after a sourced required return' }]
  const ahead = [{ condition: 'c4', monitor: 'resolves 2026-09-30' }]
  assert.deepEqual(killCriteriaOverdue(undated, '2026-08-01', fired('on-track')), contradiction('c3'))
  assert.deepEqual(killCriteriaOverdue(ahead, '2026-08-01', fired('on-track')), contradiction('c4'))
  assert.deepEqual(killCriteriaOverdue(undated, '2026-08-01', fired('broken')), [])
  assert.deepEqual(killCriteriaOverdue(undated, '2026-08-01',
    [kcReview('2026-07-25', [{ criterion_index: 1, status: 'not triggered' }])]), [])
})

// Same cases as scripts/eval.py's BR selftest (Python is the reference); the parity check below runs both.
const brLedger = ['Rev beats', 'Margin holds', 'Dup', 'dup'].map((prediction) => ({ prediction }))
const brReview = (date: string, rows: unknown, win = '90d', suffix = ''): ReviewReversalSource => ({
  review_date: date, review_window: win, basename: `${date}_${win}_decision_review${suffix}.json`, forecast_results: rows,
})
const brRow = (status: string, extra: Record<string, unknown> = {}) => [{ prediction: 'Rev beats', status, ...extra }]
const owns = (prior_status: string, reason = 'the first read used a vendor figure') => ({ supersedes_prior_resolution: { prior_status, reason } })
const flip = [brReview('2026-09-01', brRow('confirmed')), brReview('2026-10-01', brRow('falsified'))]
const brCases: [string, ReviewReversalSource[], number][] = [
  ['silent flip', flip, 1],
  ['other direction', [brReview('2026-09-01', brRow('falsified')), brReview('2026-10-01', brRow('confirmed'))], 1],
  ['input order does not matter', [...flip].reverse(), 1],
  ['a non-directional read in between does not reset it', [flip[0], brReview('2026-09-15', brRow('still open')), flip[1]], 1],
  ['owned by the flipping review', [flip[0], brReview('2026-10-01', brRow('falsified', owns('confirmed')))], 0],
  ['blank reason does not own it', [flip[0], brReview('2026-10-01', brRow('falsified', owns('confirmed', '  ')))], 1],
  ['owned by a later review', [...flip, brReview('2026-11-01', brRow('falsified', owns('confirmed')), 'ad-hoc')], 0],
  ['a later bare repeat does not clear it', [...flip, brReview('2026-11-01', brRow('falsified'))], 1],
  ['naming the standing verdict as prior does not clear it', [...flip, brReview('2026-11-01', brRow('falsified', owns('falsified')))], 1],
  ['owning a different forecast does not clear it', [...flip, brReview('2026-11-01', [{ prediction: 'Margin holds', status: 'falsified', ...owns('confirmed') }])], 1],
  ['flip and silent flip back', [...flip, brReview('2026-11-01', brRow('confirmed'))], 2],
  ['flip then an owned flip back settles both', [...flip, brReview('2026-11-01', brRow('confirmed', owns('falsified')))], 0],
  ['administrative close is not a reversal', [flip[0], brReview('2026-10-01', brRow('expired'))], 0],
  ['same-day _v2 is a correction', [brReview('2026-10-01', brRow('confirmed')), brReview('2026-10-01', brRow('falsified'), '90d', '_v2')], 0],
  ['same day, different window is a reversal', [brReview('2026-10-01', brRow('confirmed'), '30d'), brReview('2026-10-01', brRow('falsified'), '90d')], 1],
  ['ambiguous duplicate text never links', [brReview('2026-09-01', [{ prediction: 'Dup', status: 'confirmed' }]), brReview('2026-10-01', [{ prediction: 'Dup', status: 'falsified' }])], 0],
  ['malformed rows are ignored', [brReview('2026-09-01', 'nope'), brReview('2026-10-01', [5, null, { forecast_index: 9, status: 'confirmed' }, { prediction: 'Rev beats', status: 'falsified', supersedes_prior_resolution: 'x' }])], 0],
]
await check('BR: a verdict flipped in silence is listed until a review owns it', () => {
  for (const [name, reviews, want] of brCases) assert.equal(forecastReversalsOpen(brLedger, reviews).length, want, name)
  assert.deepEqual(forecastReversalsOpen(null, flip), [])
})

await check('BR: rows are identical to the Python reference in every case', () => {
  const py = spawnSync('python3', ['-c', [
    'import json,sys', `sys.path.insert(0, ${JSON.stringify(fileURLToPath(new URL('../../../scripts', import.meta.url)))})`,
    'from overdue_checks import forecast_reversals_open',
    'p = json.load(sys.stdin)',
    'print(json.dumps([forecast_reversals_open(p["ledger"], [dict(r, _basename=r["basename"]) for r in c]) for c in p["cases"]]))',
  ].join('\n')], { encoding: 'utf8', input: JSON.stringify({ ledger: brLedger, cases: brCases.map((c) => c[1]) }) })
  assert.equal(py.status, 0, py.stderr)
  assert.deepEqual(brCases.map((c) => forecastReversalsOpen(brLedger, c[1])), JSON.parse(py.stdout))
})

await check('BR: a flipped verdict reaches the ranked needs_attention list end to end', async () => {
  const root = mkCallDir('ZZATTR', {
    ticker: 'ZZATTR', company_name: 'Attention Co R', decision_date: DATE, decision: 'Watchlist',
    forecast_ledger: [{ prediction: 'Rev beats', status: 'open', time_window: 'By 2020-02-01' }],
  })
  for (const r of flip) files.set(`${root}/reviews/${r.basename}`, Buffer.from(JSON.stringify(r)))
  const { calls, needs_attention } = await listAllCalls(authority())
  const c = calls.find((c: any) => c.ticker === 'ZZATTR')
  assert.equal(c.needs_attention.forecasts_overdue.length, 0, 'AS is blind to it: both reads are resolved')
  assert.equal(c.needs_attention.forecasts_reversed.length, 1)
  const rows = needs_attention.filter((n: any) => n.ticker === 'ZZATTR')
  assert.equal(rows.length, 1)
  assert.equal(rows[0].type, 'forecast_reversal')
  assert.equal(rows[0].due_date, '2026-10-01')
  assert.deepEqual(rows[0].contradicted_resolution, { status: 'confirmed', date: '2026-09-01' })
})

console.log(`\n${passed} checks passed${process.exitCode ? ' (with failures)' : ''}`)
