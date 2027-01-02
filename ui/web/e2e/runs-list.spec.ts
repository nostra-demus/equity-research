import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { CODEX_EXECUTION_PROFILE } from '../src/lib/testProfiles'

// The tracked-ideas list in a real browser. The defect this pins: all eight tracked ideas said "overdue,
// action required" in red, one of them a month late and seven of them four to seven months late, under 21
// filter chips. Now red is kept for a check missed in the last 30 days, older misses are "Gone stale" and
// cleared in one click (hidden, never deleted), and every filter waits behind one button. No engine and no
// network: the board and the hide calls are answered here, with dates counted back from now.

const DAY = 86_400_000
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString()
/** A check date as the engine writes it: a plain calendar day, counted back from today on this machine's
 *  own calendar (the page under test runs on the same clock). */
function dueDate(daysLate: number): string {
  const t = new Date()
  const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - daysLate)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface Idea { id: string; headline: string; late: number | null; metric: string; score: number; signalHeadline?: string }
/** The real book of 29 Dec 2026: how late each idea was, and what it was waiting on. */
const BOOK: Idea[] = [
  { id: 'jio', headline: 'Jio Files For Mega IPO: Debt Reduction, AI Ambitions And A New Valuation Story', late: 29, metric: 'SEBI public-issues register: status of the Jio Platforms filing', score: 70 },
  { id: 'tcs', headline: 'TCS To Take $70 Million Exceptional Charge In Q1FY27', late: 196, metric: 'TCS Q1 FY27 quarterly financial results filed with BSE/NSE', score: 35 },
  { id: 'modern', headline: 'MODERN INNO DT (02322): PROFIT WARNING', late: 195, metric: 'FY2026 annual results announcement filed on HKEXnews', score: 53 },
  { id: 'honeywell', headline: 'HONEYWELL BOARD OF DIRECTORS APPROVES SPIN-OFF OF HONEYWELL AEROSPACE', late: 183, metric: 'HONA regular-way opening price on Nasdaq', score: 71 },
  { id: 'intel', headline: 'Intel Just Got a Rare Double Upgrade From Bank of America', late: 160, metric: 'Intel Q2 2026 preliminary revenue or margin guidance update', score: 64 },
  // this event came in without a headline of its own: the row is named by the idea it produced
  { id: 'carvana', headline: "Prediction: Carvana's New-Car Business Will Work. Early Numbers Are Stunning.", signalHeadline: '', late: 153, metric: 'Carvana Q2 2026 earnings release', score: 61 },
  { id: 'rbi', headline: "RBI's Monetary Policy Committee cuts repo rate 50 bps to 5.00% in surprise move", late: 151, metric: 'RBI monthly lending-rate data showing transmission', score: 79 },
  { id: 'lng', headline: 'Major Gulf LNG producer declares force majeure on June-July cargo loadings', late: 136, metric: 'JKM front-month LNG spot price', score: 74 },
]
const sigId = (id: string) => `SIG-20260601-${id}`
const signal = (id: string, headline: string, extra: Record<string, unknown> = {}) => ({
  signal_id: sigId(id), headline, source_name: 'Reuters', processed_at: ago(200), status: 'provisional', hidden: false, event_types: ['debt_credit'], ...extra,
})
const idea = (i: Idea) => ({
  thesis_id: `THS-${sigId(i.id)}-v1`, signal_id: sigId(i.id), headline: i.headline, status: 'provisional', effective_status: 'provisional', edge_score: i.score, locked: true,
  candidate_count: i.id === 'jio' ? 3 : 0, candidates: [], horizon: 'medium_weeks_3months',
  conviction: {
    state: 'provisional', edge_score_live: i.score, rank_score: i.score / 2, validated: false, stale: true, insufficient: false, archived: false, upgrade_velocity: 0,
    next_checkpoint: i.late === null ? null : { checkpoint_id: 'c1', metric_name: i.metric, kind: 'kill_metric', due_at: dueDate(i.late) },
  },
})
/** Checked events that did not become a tracked idea: set aside, noted, and one the stress test rejected. */
const OTHERS = {
  signals: [
    signal('iran', 'Iran threatens to close more vital seaways', { status: 'PARK', processed_at: ago(166) }),
    signal('dubai', 'Housing Sales in Dubai Declines 16 Pc in Jan-Jun', { status: 'LOG', processed_at: ago(166) }),
    signal('grab', '', { status: 'provisional', processed_at: ago(146) }),
  ],
  theses: [{ thesis_id: `THS-${sigId('grab')}-v1`, signal_id: sigId('grab'), headline: "Singapore's Grab lifts annual forecasts as AI, incentives drive growth", status: 'provisional', effective_status: 'watchlist_integrity_broken', edge_score: 67, locked: true }],
}
function boardOf(ideas: Idea[], hidden: Set<string>, others = OTHERS) {
  const signals = [...ideas.map((i) => signal(i.id, i.signalHeadline ?? i.headline)), ...others.signals].map((s) => ({ ...s, hidden: hidden.has(s.signal_id) }))
  return {
    generated_at: ago(0), inbox: [], handoffs: [], live: [], signals, theses: [...ideas.map(idea), ...others.theses],
    counts: { signals_total: signals.length, provisional: ideas.length, full_machine: 0, handed_off: 0 },
    book_momentum: { live_count: ideas.length, upgrading_count: 0, decaying_count: 0, mean_upgrade_velocity: 0, confirmed_count: 0, fading_count: 0, stale_count: ideas.length, archived_count: 0 },
  }
}

const thesisOf = (id: string) => `THS-${sigId(id)}-v1`
/** The run choices the harness seeds, as the engine echoes them on a started run. */
const PROFILES: Record<string, unknown> = { claude: { key: 'claude:opus:default', parentModel: 'opus', parentReasoning: 'default' }, codex: CODEX_EXECUTION_PROFILE }
interface CheckAsk { thesisId: string; checkpointId: string; provider: string; expectedProfileKey?: string }

/** Answer the board, the hide calls and "Check now". Returns what was asked of the engine, to prove nothing
 *  was deleted and how many checks were started. `offer` is the ideas whose due check the engine will start
 *  by hand; leave it out for an engine from before "Check now", which sends no such list. `refuse` makes the
 *  engine turn a press down. No run is started anywhere: the answer to a press is written here. */
async function serve(context: BrowserContext, ideas: Idea[] = BOOK, others = OTHERS, offer?: string[], refuse?: { error: string; code: string }) {
  const hidden = new Set<string>()
  const running = new Set<string>()
  const checks: CheckAsk[] = []
  const asked: { method: string; path: string; action?: string }[] = []
  await context.route('**/api/**', (route) => route.fulfill({ status: 404, json: { error: 'not in fixture' } }))
  await context.route('**/api/screener/board', (route) => route.fulfill({ json: {
    ...boardOf(ideas, hidden, others),
    ...(offer ? { dueChecks: offer.filter(() => !(refuse && checks.length)).map((id) => ({ thesisId: thesisOf(id), checkpointId: 'c1', running: running.has(id) })) } : {}),
  } }))
  await context.route('**/api/screener/conviction/*/check', (route) => {
    const req = route.request()
    const thesisId = decodeURIComponent(new URL(req.url()).pathname.split('/').at(-2)!)
    const body = req.postDataJSON() as Omit<CheckAsk, 'thesisId'> & { model?: string; reasoningLevel?: string }
    checks.push({ thesisId, checkpointId: body.checkpointId, provider: body.provider, expectedProfileKey: body.expectedProfileKey })
    if (refuse) return route.fulfill({ status: 409, json: refuse })
    const id = ideas.find((i) => thesisOf(i.id) === thesisId)!.id
    running.add(id)
    return route.fulfill({ json: { runId: `run-${id}`, preflight: { provider: body.provider, profileKey: body.expectedProfileKey, model: body.model, reasoningLevel: body.reasoningLevel, executionProfile: PROFILES[body.provider] } } })
  })
  await context.route('**/api/screener/signal/*/hide', (route) => {
    const req = route.request()
    const id = decodeURIComponent(new URL(req.url()).pathname.split('/').at(-2)!)
    const action = (req.postDataJSON() as { action: string }).action
    asked.push({ method: req.method(), path: new URL(req.url()).pathname, action })
    action === 'hide' ? hidden.add(id) : hidden.delete(id)
    return route.fulfill({ json: { ok: true } })
  })
  context.on('request', (req) => { if (!['GET', 'POST'].includes(req.method())) asked.push({ method: req.method(), path: new URL(req.url()).pathname }) })
  return { asked, hidden, checks }
}
const group = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const rows = (page: Page, name: string) => group(page, name).getByRole('listitem')
const headlines = (page: Page, name: string) => rows(page, name).locator('.bookrow__headline').allTextContents()

test('one idea is late in red, seven have gone stale, and none shouts "action required"', async ({ page, context }) => {
  await serve(context)
  await page.goto('/e2e/runs-list.html')

  await expect(page.getByText('Ideas we are tracking', { exact: true })).toBeVisible()
  await expect(page.getByText('8 ideas. Every one has missed its next check.', { exact: true })).toBeVisible()

  // Late: missed in the last 30 days. The only red on the page.
  await expect(group(page, 'Late')).toContainText('1 missed in the last 30 days')
  await expect(rows(page, 'Late')).toHaveCount(1)
  await expect(rows(page, 'Late')).toContainText('Jio Files For Mega IPO')
  await expect(rows(page, 'Late')).toContainText('29 days late')
  await expect(rows(page, 'Late')).toContainText('SEBI public-issues register')
  await expect(page.locator('.bookrow--late')).toHaveCount(1)

  // Gone stale: missed longer ago, most overdue first, counted in words.
  await expect(group(page, 'Gone stale')).toContainText('7 missed by 4 to 7 months')
  await expect(rows(page, 'Gone stale')).toHaveCount(7)
  const late = await rows(page, 'Gone stale').locator('.bookrow__late').allTextContents()
  expect(late).toEqual(['196 days late', '195 days late', '183 days late', '160 days late', '153 days late', '151 days late', '136 days late'])
  // An event that came in without a headline is named by its idea, never a blank row.
  expect(await headlines(page, 'Gone stale')).toContain("Prediction: Carvana's New-Car Business Will Work. Early Numbers Are Stunning.")

  // One scale for every bar: the month-late idea is a short bar, the oldest is a full one.
  const width = (row: ReturnType<typeof rows>) => row.locator('.bookrow__barfill').evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width)
  const short = await width(rows(page, 'Late'))
  const full = await width(rows(page, 'Gone stale').first())
  expect(short).toBeGreaterThan(0.1)
  expect(short).toBeLessThan(0.2) // 29 of 196 days
  expect(full).toBeGreaterThan(0.98)

  // The old wording is gone, and each row is one compact line pair, not a card.
  await expect(page.getByText(/action required/i)).toHaveCount(0)
  await expect(page.getByText(/overdue/i)).toHaveCount(0)
  const box = (await rows(page, 'Gone stale').first().boundingBox())!
  expect(box.height).toBeLessThan(64)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('the stale group is cleared in one click, kept on record, and comes back with Undo', async ({ page, context }) => {
  const { asked } = await serve(context)
  await page.goto('/e2e/runs-list.html')
  await expect(rows(page, 'Gone stale')).toHaveCount(7)

  await group(page, 'Gone stale').getByRole('button', { name: 'Hide all 7' }).click()
  await expect(group(page, 'Gone stale')).toHaveCount(0)
  await expect(rows(page, 'Late')).toHaveCount(1) // the late idea is not touched
  await expect(page.getByRole('status')).toContainText('7 ideas hidden from your book')
  await expect.poll(() => asked.filter((a) => a.action === 'hide').length).toBe(7)
  // Hidden, never deleted: the seven wait in their tray, and the heading counts what is left.
  const tray = page.getByRole('button', { name: /^Hidden: 7 ideas you took off the list/ })
  await expect(tray).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('1 idea. It has missed its next check.', { exact: true })).toBeVisible()
  await tray.click()
  await expect(page.getByRole('button', { name: /^Restore: / })).toHaveCount(7)

  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  await expect(rows(page, 'Gone stale')).toHaveCount(7)
  await expect.poll(() => asked.filter((a) => a.action === 'restore').length).toBe(7)
  await expect(page.getByText('8 ideas. Every one has missed its next check.', { exact: true })).toBeVisible()
  // Only hide and restore were ever asked of the engine: nothing was deleted.
  expect(asked.every((a) => a.method === 'POST' && /\/signal\/[^/]+\/hide$/.test(a.path))).toBe(true)
})

test('one row can be hidden by itself and brought back from the tray', async ({ page, context }) => {
  const { asked } = await serve(context)
  await page.goto('/e2e/runs-list.html')
  await rows(page, 'Late').getByRole('button', { name: /^Hide: Jio/ }).click()
  await expect(group(page, 'Late')).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('Idea hidden from your book')
  await page.getByRole('button', { name: /^Hidden: 1 idea you took off the list/ }).click()
  await page.getByRole('button', { name: /^Restore: Jio/ }).click()
  await expect(rows(page, 'Late')).toHaveCount(1)
  expect(asked.map((a) => a.action)).toEqual(['hide', 'restore'])
})

test('every filter waits behind one button, and a narrowed list says so', async ({ page, context }) => {
  await serve(context)
  await page.goto('/e2e/runs-list.html')
  await expect(rows(page, 'Gone stale')).toHaveCount(7)

  // The list opens on search, order and Filter. No chip is on the page until Filter is pressed.
  const filter = page.getByRole('button', { name: /^Filter/ })
  await expect(filter).toHaveText('Filter')
  await expect(filter).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('searchbox', { name: 'Search the ideas by headline or company' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Order of the list' })).toHaveValue('checkpoint')
  await expect(page.locator('.chip')).toHaveCount(0)

  await filter.press('Enter')
  await expect(filter).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.bookpanel .chip')).toHaveCount(21) // 15 themes and 6 states: all of them, in the panel
  await page.getByRole('button', { name: 'Has companies', exact: true }).click()
  await expect(filter).toHaveText('Filter · 1')
  await expect(rows(page, 'Late')).toHaveCount(1)
  await expect(group(page, 'Gone stale')).toHaveCount(0)

  // Closed, the panel still says what it is doing, and the heading still counts the whole book.
  await filter.click()
  await expect(page.locator('.bookpanel')).toHaveCount(0)
  await expect(page.getByText('Only has companies', { exact: true })).toBeVisible()
  await expect(page.getByText('8 ideas. Every one has missed its next check.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(filter).toHaveText('Filter')
  await expect(rows(page, 'Gone stale')).toHaveCount(7)
})

test('a search that finds nothing says so and offers the way back', async ({ page, context }) => {
  await serve(context)
  await page.goto('/e2e/runs-list.html')
  const search = page.getByRole('searchbox', { name: 'Search the ideas by headline or company' })
  await search.fill('carvana') // found through the idea's headline: the event's own is blank
  await expect(rows(page, 'Gone stale')).toHaveCount(1)
  await expect(group(page, 'Late')).toHaveCount(0)
  await search.fill('no such company')
  await expect(page.getByText('Nothing matches', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search and filters' }).click()
  await expect(search).toHaveValue('')
  await expect(rows(page, 'Gone stale')).toHaveCount(7)
})

test('events that are not tracked ideas are folded under the list, and still open', async ({ page, context }) => {
  await serve(context)
  await page.goto('/e2e/runs-list.html')
  const tray = page.getByRole('button', { name: 'Other checked events: 3 that are not tracked as an idea' })
  await expect(tray).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('Iran threatens to close more vital seaways')).toHaveCount(0)
  await tray.click()
  const iran = page.getByRole('listitem').filter({ hasText: 'Iran threatens to close more vital seaways' })
  await expect(iran).toContainText(/^Iran threatens to close more vital seawaysSet aside for now · checked /)
  const grab = page.getByRole('listitem').filter({ hasText: "Singapore's Grab lifts annual forecasts" })
  await expect(grab).toContainText('The idea broke under its own stress test')
  await expect(grab.locator('.bookrow__due')).toHaveCount(0) // no check date, so no "when" and no bar
  // "See the check" opens the event's check on the board and closes the drawer.
  await iran.getByRole('button', { name: 'See the check' }).click()
  await expect.poll(() => page.evaluate(() => { const s = window.__bookStore!.getState(); return [s.scSelectedSignal, s.pipelineOpen] })).toEqual([sigId('iran'), false])
})

test('an idea whose check is still to come is on time, and a week-late idea is a short red bar', async ({ page, context }) => {
  const ideas: Idea[] = [
    { id: 'soon', headline: 'A check still twelve days away', late: -12, metric: 'Second-quarter results', score: 66 },
    { id: 'week', headline: 'A check missed five days ago', late: 5, metric: 'First-quarter guidance', score: 58 },
    { id: 'undated', headline: 'An idea with no dated check', late: null, metric: '', score: 44 },
  ]
  await serve(context, ideas, { signals: [], theses: [] })
  await page.goto('/e2e/runs-list.html')
  await expect(page.getByText('3 ideas. 1 has missed its next check.', { exact: true })).toBeVisible()
  await expect(rows(page, 'Late')).toContainText('5 days late')
  await expect(group(page, 'On time')).toContainText('1 not yet due, 1 with no check date')
  await expect(rows(page, 'On time').first()).toContainText('in 12 days')
  await expect(rows(page, 'On time').first().locator('.bookrow__bar')).toHaveCount(0) // nothing late, nothing to draw
  await expect(rows(page, 'On time').nth(1)).toContainText('No check is scheduled')
  await expect(group(page, 'Gone stale')).toHaveCount(0)
  const fill = await rows(page, 'Late').locator('.bookrow__barfill').evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width)
  expect(fill).toBeLessThan(0.1) // 5 of 90 days: the scale never shrinks to make a small miss look large
  await expect(page.getByRole('button', { name: /^Other checked events/ })).toHaveCount(0)
})

test("an opened idea's own timeline follows the same 30-day rule", async ({ page, context }) => {
  await serve(context)
  const jio = `THS-${sigId('jio')}-v1`
  const point = (id: string, daysLate: number, metric: string) => ({ checkpoint_id: id, thesis_id: jio, kind: 'secondary_trigger', metric_name: metric, due_at: dueDate(daysLate), status: 'pending' })
  await context.route(`**/api/screener/thesis/${jio}`, (route) => route.fulfill({ json: {
    thesis: { meta: { thesis_id: jio, status: 'provisional' }, headline: BOOK[0].headline },
    candidates: { candidates: [] }, handoffs: [],
    conviction: { state: null, events: [], checkpoints: [point('c-stale', 163, 'A check missed months ago'), point('c-late', 29, 'A check missed this month'), point('c-ahead', -12, 'A check still to come')] },
  } }))
  await page.goto('/e2e/runs-list.html')
  await rows(page, 'Late').getByRole('button', { name: /^Jio Files For Mega IPO/ }).click()
  await expect(page.getByText('Analysis', { exact: true })).toBeVisible()

  const node = (metric: string) => page.locator('.tl__node').filter({ hasText: metric })
  await expect(node('A check missed this month')).toContainText('29 days late')
  await expect(node('A check missed this month')).toHaveClass(/tl__node--overdue/) // the only red point
  await expect(node('A check missed months ago')).toContainText('163 days late')
  await expect(node('A check missed months ago')).not.toHaveClass(/tl__node--overdue/)
  await expect(node('A check still to come')).toContainText('in 12 days')
  await expect(page.locator('.tl__node--overdue')).toHaveCount(1)
  // The idea's own strip: late in red, because its next check was missed in the last 30 days.
  await expect(page.locator('.conv__flag--stale')).toHaveText('late')
  await expect(page.getByText(/action required/i)).toHaveCount(0)
  await expect(page.getByText(/overdue/i)).toHaveCount(0)
})

test('a book with no checks says how to start one', async ({ page, context }) => {
  await serve(context, [], { signals: [], theses: [] })
  await page.goto('/e2e/runs-list.html')
  await expect(page.getByText('No checks yet', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Filter/ })).toHaveCount(0)
})

test('in a narrow drawer the date drops under the headline and nothing is cut off sideways', async ({ page, context }) => {
  await page.setViewportSize({ width: 600, height: 900 })
  await serve(context)
  await page.goto('/e2e/runs-list.html')
  const row = rows(page, 'Late')
  await expect(row).toContainText('29 days late')
  const main = (await row.locator('.bookrow__main').boundingBox())!
  const due = (await row.locator('.bookrow__due').boundingBox())!
  expect(due.y).toBeGreaterThanOrEqual(main.y + main.height - 1)
  await expect(row.getByRole('button', { name: /^Hide: Jio/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const list = page.locator('.booklist')
  expect(await list.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})


// ---- "Check now": a person starts an idea's due check by hand. Every answer below is written by this
// file: no engine, no provider and no run is involved.
const ALL = BOOK.map((i) => i.id)
const checkNow = (page: Page, name: string) => rows(page, name).getByRole('button', { name: /^Check now: / })
const strip = (page: Page) => page.getByRole('group', { name: /^Check now: / })

test('"Check now" is on the rows the engine offers, filled only where the check is late, two buttons a row', async ({ page, context }) => {
  await serve(context, BOOK, OTHERS, ['jio', 'tcs', 'lng'])
  await page.goto('/e2e/runs-list.html')
  await expect(checkNow(page, 'Late')).toHaveCount(1)
  await expect(checkNow(page, 'Late')).toHaveClass(/btn--amber/)
  await expect(checkNow(page, 'Gone stale')).toHaveCount(2) // the two the engine named, not all seven
  for (const button of await checkNow(page, 'Gone stale').all()) await expect(button).toHaveClass(/btn--ghost/)
  await expect(checkNow(page, 'Late')).toHaveText('Check now')
  // a tracked idea's row: its check and Hide, nothing else. Its event's check is one step inside the idea.
  await expect(rows(page, 'Late').getByRole('button')).toHaveText([/^Jio Files For Mega IPO/, 'Check now', 'Hide'])
  await expect(page.getByRole('button', { name: 'See the check' })).toHaveCount(0)
  await page.getByRole('button', { name: /^Other checked events/ }).click()
  await expect(page.getByRole('button', { name: 'See the check' })).toHaveCount(3) // events with no idea keep theirs
  await expect(page.getByRole('button', { name: /^Check now: / })).toHaveCount(3) // still three: an event with no idea is never offered a check
})

test('an engine from before "Check now" shows no such button, however late the ideas are', async ({ page, context }) => {
  const { checks } = await serve(context)
  await page.goto('/e2e/runs-list.html')
  await expect(rows(page, 'Gone stale')).toHaveCount(7)
  await expect(page.getByRole('button', { name: /^Check now/ })).toHaveCount(0)
  expect(checks).toEqual([])
})

test('"Check now" asks first: nothing starts on the first press, on a doubled Enter, or after Cancel or Escape', async ({ page, context }) => {
  const { checks } = await serve(context, BOOK, OTHERS, ALL)
  await page.goto('/e2e/runs-list.html')
  const button = checkNow(page, 'Late')
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(strip(page)).toBeVisible()
  await expect(strip(page)).toContainText('Run this idea’s next check now? It is one run on your plan.')
  // what will run it is named beside the question; nobody chooses it
  await expect(strip(page).locator('.provider-mini')).toHaveText('Claude · Opus')
  await expect(strip(page).getByRole('radio')).toHaveCount(0)
  await expect(strip(page).getByRole('combobox')).toHaveCount(0)
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  // focus is on the question, not on Start: a second Enter starts nothing
  await expect(strip(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  expect(checks).toEqual([])

  // Escape closes the question and only the question: the list stays open, and focus goes back to the button
  await page.keyboard.press('Escape')
  await expect(strip(page)).toHaveCount(0)
  await expect(button).toBeFocused()
  expect(await page.evaluate(() => window.__bookStore!.getState().pipelineOpen)).toBe(true)

  // one question at a time: asking on another row moves it there, and Cancel closes it
  await button.click()
  await checkNow(page, 'Gone stale').first().click()
  await expect(strip(page)).toHaveCount(1)
  await expect(strip(page)).toHaveAccessibleName(/^Check now: TCS To Take/)
  await strip(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(strip(page)).toHaveCount(0)
  expect(checks).toEqual([])
})

test('"Start the check" starts exactly one check, on the provider named in the question', async ({ page, context }) => {
  const { checks, asked } = await serve(context, BOOK, OTHERS, ALL)
  await page.goto('/e2e/runs-list.html')
  await checkNow(page, 'Late').click()
  await strip(page).getByRole('button', { name: 'Start the check' }).click()

  await expect(page.getByRole('status')).toContainText('Check started. The idea updates here when it finishes.')
  expect(checks).toEqual([{ thesisId: thesisOf('jio'), checkpointId: 'c1', provider: 'claude', expectedProfileKey: 'claude:opus:default' }])
  // the row now says a check is running and offers no second one; the other ideas keep their button
  await expect(rows(page, 'Late')).toContainText('Checking now')
  await expect(checkNow(page, 'Late')).toHaveCount(0)
  await expect(strip(page)).toHaveCount(0)
  await expect(checkNow(page, 'Gone stale')).toHaveCount(7)
  // Activity opens on admission, and the list the person is reading stays open
  expect(await page.evaluate(() => { const s = window.__bookStore!.getState(); return [s.activityOpen, s.workspaceView, s.pipelineOpen] })).toEqual([true, 'activity', true])
  await page.waitForTimeout(300)
  expect(checks).toHaveLength(1)
  expect(asked.every((a) => a.method === 'POST')).toBe(true) // nothing was deleted or changed any other way
})

test('a question left open closes for good when the engine withdraws the offer', async ({ page, context }) => {
  const { checks } = await serve(context, BOOK, OTHERS, ALL)
  await page.goto('/e2e/runs-list.html')
  await checkNow(page, 'Late').click()
  await expect(strip(page)).toBeVisible()
  // someone else (or the automatic checker) starts this idea's check: the board now says it is running
  const offer = (running: boolean) => ALL.map((id) => ({ thesisId: thesisOf(id), checkpointId: 'c1', running: id === 'jio' ? running : false }))
  let jioRunning = true
  await context.route('**/api/screener/board', (route) => route.fulfill({ json: { ...boardOf(BOOK, new Set(), OTHERS), dueChecks: offer(jioRunning) } }))
  await page.evaluate(() => window.__bookStore!.getState().scRefreshBoard())
  await expect(strip(page)).toHaveCount(0)
  await expect(rows(page, 'Late')).toContainText('Checking now')
  // that check ends and the idea's next one comes due: the button is back, the old question is not
  jioRunning = false
  await page.evaluate(() => window.__bookStore!.getState().scRefreshBoard())
  await expect(checkNow(page, 'Late')).toHaveCount(1)
  await expect(strip(page)).toHaveCount(0)
  expect(checks).toEqual([])
})

test('a press the engine turns down says why in its words, starts nothing, and the button goes away', async ({ page, context }) => {
  const refusal = { error: 'A check is already running for this idea. Nothing new was started.', code: 'check_running' }
  const { checks } = await serve(context, BOOK.slice(0, 1), OTHERS, ['jio'], refusal)
  await page.goto('/e2e/runs-list.html')
  await checkNow(page, 'Late').click()
  await strip(page).getByRole('button', { name: 'Start the check' }).click()
  await expect(page.getByRole('status')).toContainText(refusal.error)
  await expect(checkNow(page, 'Late')).toHaveCount(0) // the board was read again and no longer offers it
  await expect(rows(page, 'Late')).not.toContainText('Checking now')
  expect(checks).toHaveLength(1)
  expect(await page.evaluate(() => window.__bookStore!.getState().activityOpen)).toBe(false)
})

test('in a narrow drawer the question wraps under its row and nothing is cut off sideways', async ({ page, context }) => {
  await page.setViewportSize({ width: 600, height: 900 })
  await serve(context, BOOK, OTHERS, ALL)
  await page.goto('/e2e/runs-list.html')
  await checkNow(page, 'Gone stale').first().click()
  const row = (await rows(page, 'Gone stale').first().boundingBox())!
  const question = (await strip(page).boundingBox())!
  expect(question.x).toBeGreaterThanOrEqual(row.x - 1)
  expect(question.x + question.width).toBeLessThanOrEqual(row.x + row.width + 1)
  await expect(strip(page).getByRole('button', { name: 'Start the check' })).toBeVisible()
  await expect(strip(page).getByRole('button', { name: 'Cancel' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(await page.locator('.booklist').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test("a tracked idea's event check is one step inside the opened idea", async ({ page, context }) => {
  await serve(context, BOOK, OTHERS, ALL)
  const jio = thesisOf('jio')
  await context.route(`**/api/screener/thesis/${jio}`, (route) => route.fulfill({ json: {
    thesis: { meta: { thesis_id: jio, status: 'provisional' }, headline: BOOK[0].headline },
    candidates: { candidates: [] }, handoffs: [], conviction: { state: null, events: [], checkpoints: [] },
  } }))
  await page.goto('/e2e/runs-list.html')
  await rows(page, 'Late').getByRole('button', { name: /^Jio Files For Mega IPO/ }).click()
  await page.getByRole('button', { name: 'see: the event’s check, step by step' }).click()
  await expect.poll(() => page.evaluate(() => { const s = window.__bookStore!.getState(); return [s.scSelectedSignal, s.pipelineOpen] })).toEqual([sigId('jio'), false])
})
