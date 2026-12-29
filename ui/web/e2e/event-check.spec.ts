import { expect, test, type BrowserContext, type Page } from '@playwright/test'

// The event-check stage in a real browser. A finished check shows how it ended as a path of steps; the
// defect this pins is an idea the stress test rejected AFTER it was locked, which the stage used to show
// as "early idea" because it read the status saved at the lock. No engine and no network: the pipeline,
// the board and the saved run are answered here.

const STEPS = ['signal-gate', 'thesis-structure', 'edge-definition', 'thesis-integrity', 'candidate-surfacing']
const agent = (module: string, nn: string, slug: string, layer: number) => ({
  key: `${module}/${nn}_${slug}`, module, nn, name: `screener-${slug}`, slug, layer, failFast: false,
  description: '', tools: ['Read'], requiredUpstream: [], soloRunnable: true, isSynthesis: nn === '99',
})
/** The discovered pipeline. `named`: the fourth step sends its own plain name (a current server). */
const pipeline = (named: boolean) => ({
  modules: STEPS.map((name, order) => ({
    name, order, dependsOn: order ? [STEPS[order - 1]] : [], agentCount: 3, exactResume: false, swarmId: 'screener',
    ...(named && name === 'thesis-integrity' ? { label: 'stress test' } : {}),
    layers: { '1': [agent(name, '01', 'check-a', 1), agent(name, '02', 'check-b', 1)], '2': [agent(name, '99', `${name}-synthesis`, 2)] },
  })),
  masterSynthesizer: { name: 'none', description: '' },
  totals: { modules: 5, agents: 15, specialists: 10, synthesis: 5 },
  swarm: { id: 'screener', label: 'Screener', color: '#1499ab', unit: 'signal', layout: 'flow', order: 2 },
})

const SIG = 'SIG-20260804-da21208a'
const HEADLINE = "Singapore's Grab lifts annual forecasts as AI, incentives drive growth"
const NOTE = 'The one test built to prove this idea wrong asks for a bigger, faster slowdown in growth than the company has ever shown, so in practice nothing would trip it.'

/** A saved run: every step that finished, each with its own routing call on its synthesis. */
function savedRun(calls: Record<string, string>, rest: Record<string, unknown>) {
  const modules = Object.fromEntries(Object.entries(calls).map(([mod, routing]) => [mod, [
    { agentKey: `${mod}/01_check-a`, name: 'check-a', verdict: null, routing: null },
    { agentKey: `${mod}/02_check-b`, name: 'check-b', verdict: null, routing: null },
    { agentKey: `${mod}/99_${mod}-synthesis`, name: `${mod}-synthesis`, verdict: null, routing },
  ]]))
  return { runRoot: `screener/runs/${SIG}`, modules, runMetadata: false, intake: { signal_id: SIG, headline: HEADLINE }, signalPayload: null, thesisRecord: null, candidates: null, ...rest }
}
const LOCKED = { meta: { status: 'provisional', locked: true }, M0_6_6: { final_score: 67 } }
const REJECTED = savedRun(
  { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'thesis-integrity': 'watchlist_integrity_broken' },
  {
    signalPayload: { routing: 'PROMOTE', materiality_score: 86 }, thesisRecord: LOCKED,
    integrityReview: { file: 'thesis_integrity_review.json', verdict: 'Thesis broken', routing: 'watchlist_integrity_broken', reviewed_at: '2026-08-05T00:00:00Z', confidence_note: NOTE, reviewer: 'screener-thesis-integrity-synthesis' },
  },
)
// The published board as it really is for this run: the signal row has no headline and still carries the
// status saved at the lock; only the idea's own row has the headline and the status now in force.
const BOARD = {
  generated_at: '2026-08-05T16:30:00Z', inbox: [], handoffs: [], counts: {}, live: [],
  signals: [{ signal_id: SIG, headline: '', source_name: 'Reuters', processed_at: '2026-08-05T16:30:00Z', status: 'provisional', thesis_id: `THS-${SIG}-v1` }],
  theses: [{ thesis_id: `THS-${SIG}-v1`, signal_id: SIG, headline: HEADLINE, status: 'provisional', effective_status: 'watchlist_integrity_broken', edge_score: 67, locked: true }],
}

async function serve(context: BrowserContext, run: unknown, opts: { named?: boolean; board?: unknown } = {}) {
  await context.route('**/api/**', (route) => route.fulfill({ status: 404, json: { error: 'not in fixture' } }))
  await context.route('**/api/swarm?*', (route) => route.fulfill({ json: pipeline(opts.named !== false) }))
  await context.route('**/api/screener/board', (route) => route.fulfill({ json: opts.board ?? BOARD }))
  await context.route('**/api/screener/run?*', (route) => route.fulfill({ json: run }))
}
const steps = (page: Page) => page.getByRole('list', { name: 'The steps of the check, in order' }).getByRole('listitem')
const stepStates = (page: Page) => steps(page).evaluateAll((items) => items.map((li) => li.getAttribute('data-state')))
const openedReport = (page: Page) => page.evaluate(() => window.__checkStore!.getState().openOutput?.path ?? null)

test('an idea the stress test rejected ends at that step, says so, and gives the reason', async ({ page, context }) => {
  await serve(context, REJECTED)
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Rejected in the stress test')
  // The headline comes from the idea's row: the signal row on the board has none.
  await expect(result.getByRole('heading', { level: 2 })).toHaveText(HEADLINE)
  await expect(result.getByText('Reuters', { exact: true })).toBeVisible()
  await expect(result.getByText(/^Checked /)).toBeVisible()

  // The path: three steps passed, the fourth is where it broke, the fifth was never reached.
  await expect(steps(page)).toHaveCount(5)
  expect(await stepStates(page)).toEqual(['passed', 'passed', 'passed', 'broke', 'unreached'])
  await expect(steps(page).nth(2)).toContainText('Is it mispriced?')
  await expect(steps(page).nth(2)).toContainText('Passed, 67 out of 100')
  await expect(steps(page).nth(3)).toContainText('Stress test')
  await expect(steps(page).nth(3)).toContainText('The idea broke here')
  await expect(steps(page).nth(4)).toContainText('Pick companies')
  await expect(steps(page).nth(4)).toContainText('Not reached')
  // The step that never ran has no report to open; the others do.
  await expect(steps(page).nth(4).getByRole('button')).toHaveCount(0)
  await expect(steps(page).nth(0).getByRole('button', { name: 'Open the report for first checks' })).toBeVisible()

  // One short line of why, in the review's own plain sentence.
  await expect(result.getByRole('heading', { name: 'Why it broke' })).toBeVisible()
  await expect(result.getByTestId('runpath-why')).toHaveText(NOTE)
  // Nothing on the result calls it an early idea, and nothing offers to continue a rejected run.
  await expect(result.getByText(/early idea/i)).toHaveCount(0)
  await expect(result.getByRole('button', { name: /Continue|Override/ })).toHaveCount(0)

  // "Read the review" opens the report of the step that rejected it.
  await result.getByRole('button', { name: 'Read the review' }).click()
  expect(await openedReport(page)).toBe(`screener/runs/${SIG}/thesis-integrity/99_thesis-integrity-synthesis.md`)
  // A step opens its own report.
  await steps(page).nth(1).getByRole('button').click()
  expect(await openedReport(page)).toBe(`screener/runs/${SIG}/thesis-structure/99_thesis-structure-synthesis.md`)

  // "How it ran" is the constellation, and it tells the same truth: the exit that is lit is "watch", not
  // "early idea", the header says rejected, and the step is named in its own words.
  await result.getByRole('button', { name: 'How it ran' }).click()
  await expect(result).toHaveCount(0)
  await expect(page.locator('.switchyard__exit--lit')).toHaveCount(1)
  await expect(page.locator('.switchyard__exit--lit')).toHaveText(/watch/i)
  await expect(page.locator('.scsignal__outcome')).toHaveText('Rejected in the stress test')
  await expect(page.locator('.scsignal__headline')).toHaveText(HEADLINE)
  await expect(page.locator('.cluster__name').nth(3)).toHaveText(/stress test/i)
  // The step that turned it down is the one marked, and the step after it is not "waiting" for anything.
  await expect(page.locator('.cluster__route--stop')).toHaveCount(1)
  await expect(page.locator('.cluster__label').nth(3).locator('.cluster__route--stop')).toHaveCount(1)
  await expect(page.locator('.cluster__label').nth(4)).toContainText('not reached')
  await expect(page.getByText('waiting', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Continue|Override/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to the result' }).click()
  await expect(page.getByTestId('runpath-outcome')).toHaveText('Rejected in the stress test')
})

test('an older server (no review, no step name) still says rejected, in plain fallback words', async ({ page, context }) => {
  const { integrityReview: _dropped, ...older } = REJECTED as Record<string, unknown>
  await serve(context, older, { named: false })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Rejected in the stress test')
  expect(await stepStates(page)).toEqual(['passed', 'passed', 'passed', 'broke', 'unreached'])
  await expect(steps(page).nth(3)).toContainText('Thesis integrity') // its slug in words: no name was sent
  await expect(result.getByTestId('runpath-why')).toHaveText('The idea broke under its own stress test.')
  await expect(result.getByRole('button', { name: 'Read the report' })).toBeVisible()
  await expect(result.getByRole('button', { name: 'Read the review' })).toHaveCount(0)
})

test('a check that went all the way is an early idea, and the early-idea exit is the one lit', async ({ page, context }) => {
  const run = savedRun(
    { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'provisional', 'thesis-integrity': 'Proceed', 'candidate-surfacing': 'provisional' },
    { signalPayload: { routing: 'PROMOTE', materiality_score: 84 }, thesisRecord: { meta: { status: 'provisional', locked: true }, M0_6_6: { final_score: 79 } }, candidates: { candidates: [{}, {}, {}, {}] } },
  )
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE }], theses: [{ ...BOARD.theses[0], effective_status: 'provisional' }] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Early idea')
  expect(await stepStates(page)).toEqual(['passed', 'passed', 'passed', 'passed', 'passed'])
  await expect(steps(page).nth(2)).toContainText('Passed, 79 out of 100')
  await expect(steps(page).nth(4)).toContainText('4 companies picked')
  await expect(result.getByTestId('runpath-why')).toHaveCount(0)
  await expect(result.getByRole('button', { name: /Read the/ })).toHaveCount(0)

  // A finished check has nothing left to continue, on either view.
  await expect(result.getByRole('button', { name: /Continue|Override/ })).toHaveCount(0)

  await result.getByRole('button', { name: 'How it ran' }).click()
  await expect(page.locator('.switchyard__exit--lit')).toHaveText(/early idea/i)
  await expect(page.locator('.cluster__route--stop')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Continue|Override/ })).toHaveCount(0)
})

test('an older finished check with no stress-test step on record is still finished, with nothing to continue', async ({ page, context }) => {
  // Checks from before the stress test existed: four steps have reports, the companies were picked.
  const run = savedRun(
    { 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed', 'edge-definition': 'full_machine', 'candidate-surfacing': 'full_machine' },
    { signalPayload: { routing: 'PROMOTE', materiality_score: 90 }, thesisRecord: { meta: { status: 'full_machine', locked: true }, M0_6_6: { final_score: 84 } }, candidates: { candidates: [{}, {}] } },
  )
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE, status: 'full_machine' }], theses: [{ ...BOARD.theses[0], status: 'full_machine', effective_status: 'full_machine' }] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Strong idea')
  await expect(steps(page).nth(3)).toContainText('Not run in this check') // said as it is: nothing claims it passed
  await expect(steps(page).nth(4)).toContainText('2 companies picked')
  await expect(result.getByRole('button', { name: /Continue|Override/ })).toHaveCount(0)
})

test('a check that stopped partway says so and can be continued', async ({ page, context }) => {
  const run = savedRun({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed' }, { signalPayload: { routing: 'PROMOTE', materiality_score: 81 } })
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE, status: 'PROMOTE', thesis_id: null }], theses: [] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Stopped partway')
  expect(await stepStates(page)).toEqual(['passed', 'passed', 'todo', 'todo', 'todo'])
  await expect(result.getByText('Your finished checks are saved.')).toBeVisible()
  await expect(result.getByRole('button', { name: /^Continue/ })).toBeVisible()
  await expect(result.getByRole('button', { name: /Override/ })).toHaveCount(0)
})

test('a first-step hold someone ran past is not offered a plain Continue until the idea is locked', async ({ page, context }) => {
  // The hold is still on disk; the next step ran. A plain Continue would stop at the same gate again.
  const run = savedRun({ 'signal-gate': 'LOG', 'thesis-structure': 'Proceed' }, { signalPayload: { routing: 'LOG', materiality_score: 38 } })
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE, status: 'LOG', thesis_id: null }], theses: [] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Stopped partway')
  await expect(steps(page).nth(0)).toContainText('Held, then overridden')
  await expect(result.getByRole('button', { name: /Continue|Override/ })).toHaveCount(0)
})

test('a check set aside at the first step is held, not rejected, and can be run on', async ({ page, context }) => {
  const run = savedRun({ 'signal-gate': 'PARK' }, { signalPayload: { routing: 'PARK', materiality_score: 45 } })
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE, status: 'PARK', thesis_id: null }], theses: [] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Set aside for now')
  expect(await stepStates(page)).toEqual(['held', 'unreached', 'unreached', 'unreached', 'unreached'])
  await expect(result.getByRole('heading', { name: 'How it scored' })).toBeVisible()
  await expect(result.getByTestId('runpath-why')).toHaveText('45 out of 100 for how much this news matters.')
  await expect(result.getByRole('button', { name: /Override & run forward/ })).toBeVisible()
  await result.getByRole('button', { name: 'How it ran' }).click()
  await expect(page.locator('.switchyard__exit--lit')).toHaveCount(0) // set aside is not on the watchlist
})

test('a step cut off after its first check is not called passed', async ({ page, context }) => {
  // Only the first check of the first step saved its output, with its own "proceed". The step never decided.
  const run = { ...savedRun({}, {}), modules: { 'signal-gate': [{ agentKey: 'signal-gate/01_check-a', name: 'check-a', verdict: null, routing: 'Proceed' }] } }
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE, status: '', thesis_id: null }], theses: [] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Stopped partway')
  expect(await stepStates(page)).toEqual(['todo', 'todo', 'todo', 'todo', 'todo'])
  await expect(steps(page).nth(0)).toContainText('Stopped partway')
  await expect(result.getByText('Passed')).toHaveCount(0)
  await expect(steps(page).nth(0).getByRole('button')).toHaveCount(0) // no report was saved for the step
  await expect(result.getByRole('button', { name: /^Continue/ })).toBeVisible()

  // The constellation says the same: no "passed" under a step that never decided.
  await result.getByRole('button', { name: 'How it ran' }).click()
  await expect(page.locator('.cluster__label').nth(0)).toContainText('stopped partway')
  await expect(page.locator('.cluster__route')).toHaveCount(0)
})

test('a review that rejects an idea after its companies were picked still ends the path at the stress test', async ({ page, context }) => {
  // The static showcase reads no step calls at all (every routing is null), and here every step has a
  // report. The review names the check that wrote it; that is how its step is found.
  const all = Object.fromEntries(STEPS.map((step) => [step, '']))
  const base = savedRun(all, { signalPayload: { routing: 'PROMOTE', materiality_score: 86 }, thesisRecord: LOCKED, candidates: { candidates: [{}, {}, {}] }, integrityReview: (REJECTED as any).integrityReview })
  const run = { ...base, modules: Object.fromEntries(Object.entries(base.modules).map(([mod, agents]) => [mod, agents.map((a) => ({ ...a, routing: null }))])) }
  await serve(context, run)
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)

  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Rejected in the stress test')
  expect(await stepStates(page)).toEqual(['passed', 'passed', 'passed', 'broke', 'unreached'])
  await expect(steps(page).nth(4)).toContainText('Done before this')
  await expect(result.getByTestId('runpath-why')).toHaveText(NOTE)
  await result.getByRole('button', { name: 'Read the review' }).click()
  expect(await openedReport(page)).toBe(`screener/runs/${SIG}/thesis-integrity/99_thesis-integrity-synthesis.md`)
})

test('a check the engine is still running is never shown as a result', async ({ page, context }) => {
  // The saved run reads as "stopped partway" while its last results are still being written.
  const run = savedRun({ 'signal-gate': 'PROMOTE', 'thesis-structure': 'Proceed' }, { signalPayload: { routing: 'PROMOTE', materiality_score: 81 } })
  const board = { ...BOARD, signals: [{ ...BOARD.signals[0], headline: HEADLINE, status: 'PROMOTE', thesis_id: null }], theses: [] }
  await serve(context, run, { board })
  await page.goto(`/e2e/event-check.html?sig=${SIG}`)
  const result = page.getByRole('region', { name: 'How this check ended' })
  await expect(result).toBeVisible()

  await page.evaluate((sig) => window.__checkStore!.setState({ activeRunsByTicker: new Set([sig]) }), SIG)
  await expect(result).toHaveCount(0)
  await expect(page.locator('.scsignal__headline')).toHaveText(HEADLINE)
  await expect(page.getByRole('button', { name: 'Back to the result' })).toHaveCount(0)

  await page.evaluate(() => window.__checkStore!.setState({ activeRunsByTicker: new Set() }))
  await expect(result.getByTestId('runpath-outcome')).toHaveText('Stopped partway')
})

test('in a narrow pane the path runs down the page, one step to a line', async ({ page, context }) => {
  await serve(context, REJECTED)
  await page.setViewportSize({ width: 600, height: 900 })
  await page.goto(`/e2e/event-check.html?sig=${SIG}&theme=light`)
  await expect(page.getByTestId('runpath-outcome')).toHaveText('Rejected in the stress test')
  const boxes = await steps(page).evaluateAll((items) => items.map((li) => { const r = li.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right) } }))
  expect(new Set(boxes.map((b) => b.x)).size).toBe(1) // every step starts at the same left edge
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].y).toBeGreaterThan(boxes[i - 1].y)
  for (const b of boxes) expect(b.right).toBeLessThanOrEqual(600)
  // nothing is cut off sideways
  expect(await page.evaluate(() => document.querySelector('.runpath')!.scrollWidth <= document.querySelector('.runpath')!.clientWidth)).toBe(true)
})
