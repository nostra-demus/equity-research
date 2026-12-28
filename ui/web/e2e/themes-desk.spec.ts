import { expect, test, type BrowserContext } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseThemeBoard, parseTrustedSources, themeTally, type ThemeBoard } from '../../shared/theme-board'

// The themes desk in a real browser, against the frozen board fixture. No engine and no network: the
// board API is answered here, and nothing on the desk can start a run.

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const rawBoard = readJson('frameworks/screener/fixtures/theme_board.json')
const parsed = parseThemeBoard(rawBoard)
if (!parsed.ok) throw new Error(`fixture board is invalid: ${parsed.errors.join('; ')}`)
const board: ThemeBoard = parsed.board
const trusted = parseTrustedSources(readJson('frameworks/screener/theme_sources.json'))
const okRead = { state: 'ok', board: rawBoard, trusted, refresh_command: '/screener:themes' }

type Answer = { status?: number; json: unknown }
async function serveBoard(context: BrowserContext, answer: () => Answer) {
  await context.route('**/api/swarm/theme-board?*', (route) => {
    const a = answer()
    return route.fulfill({ status: a.status ?? 200, json: a.json })
  })
}

test('themes in the left bar, one theme at a time, with gainers, losers, named companies and sources', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')

  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar.getByRole('heading', { name: 'Investor themes' })).toBeVisible()
  const read = board.sources.filter((s) => s.status === 'read').length
  await expect(bar.getByText(`${read} of ${trusted.length} sources read`, { exact: false })).toBeVisible()
  const items = bar.getByRole('listitem')
  await expect(items).toHaveCount(board.themes.length)

  // It opens on the first theme.
  const first = board.themes[0]
  const reader = page.getByRole('article')
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(first.title)
  await expect(items.first().getByRole('button')).toHaveAttribute('aria-current', 'page')
  await expect(reader.getByText(first.summary)).toBeVisible()

  // The second theme, picked from the left bar.
  const second = board.themes[1]
  await bar.getByRole('button', { name: new RegExp(second.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(second.title)
  const tally = themeTally(second, board.sources)
  await expect(reader.getByText(`${tally.sources} sources: ${tally.publicMarket} public-market`, { exact: false })).toBeVisible()

  // Who gains and who loses: both sides, every sub-sector the board names, inference said plainly.
  const gains = reader.locator('.treader__side--beneficiary')
  const loses = reader.locator('.treader__side--harmed')
  await expect(gains.getByRole('heading', { name: /Likely to gain/ })).toBeVisible()
  await expect(loses.getByRole('heading', { name: /Likely to lose/ })).toBeVisible()
  await expect(gains.locator('.treader__sub')).toHaveCount(second.sectors.filter((r) => r.side === 'beneficiary').length)
  await expect(loses.locator('.treader__sub')).toHaveCount(second.sectors.filter((r) => r.side === 'harmed').length)
  const inferred = second.sectors.filter((r) => r.basis === 'inference').length
  await expect(reader.locator('#treader-sectors .treader__inference')).toHaveCount(inferred)

  // Companies: only the ones the sources name.
  const companies = reader.locator('#treader-companies')
  if (second.companies.length) {
    await expect(companies.locator('tbody tr')).toHaveCount(second.companies.length)
    await expect(companies.getByText(second.companies[0].name, { exact: true })).toBeVisible()
  } else {
    await expect(companies.getByText('None of the sources read names a company', { exact: false })).toBeVisible()
  }
  await expect(companies.getByRole('button', { name: /Open research/ })).toHaveCount(0) // nothing in the research pool here

  // Who says what: every source is reachable, each with a link to its document.
  const views = reader.locator('#treader-views')
  for (const more of await views.getByRole('button', { name: /^Show all \d+ sources$/ }).all()) await more.click()
  await expect(views.locator('.treader__source')).toHaveCount(tally.sources)
  const link = views.locator('.treader__doc a').first()
  await expect(link).toHaveAttribute('href', /^https:\/\//)
  await expect(link).toHaveAttribute('target', '_blank')
  if (tally.challenges) {
    await views.getByRole('button', { name: /^Disagree/ }).click()
    await expect(views.locator('.treader__source')).toHaveCount(tally.challenges)
    await views.getByRole('button', { name: /^Everyone/ }).click()
  }
  if (tally.venture) await expect(views.getByText('do not count toward this theme', { exact: false })).toBeVisible()

  // One theme to the next from the bottom of the page.
  const third = board.themes[2]
  await reader.locator('.treader__pager').getByRole('button', { name: new RegExp(third.title.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(third.title)

  // The old tabs are gone from this screen.
  for (const name of ['Events', 'Long', 'Short', 'Chain', 'Idea archives', 'Portfolio', 'Watchlist', 'Universe']) {
    await expect(page.getByRole('tab', { name, exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }

  // The choice survives a reload.
  await page.reload()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(third.title)
})

test('every theme sits on the hype cycle, by mouse and by keyboard, with the Gartner reference in words', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: 'All themes on the hype cycle' }).click()

  const hype = page.getByRole('region', { name: 'All themes on the hype cycle' })
  const markers = hype.locator('.hype__marker')
  await expect(markers).toHaveCount(board.themes.length)
  await expect(hype.locator('.hype__marker--gartner')).toHaveCount(board.themes.filter((t) => t.hype_cycle.basis === 'gartner').length)
  await expect(hype.locator('.hype__marker--inference')).toHaveCount(board.themes.filter((t) => t.hype_cycle.basis === 'inference').length)

  // Markers are real controls: big enough to hit, never on top of each other, and inside the drawing.
  const plot = (await hype.locator('.hype__plot').boundingBox())!
  const boxes = await markers.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }))
  for (const b of boxes) {
    expect(b.w).toBeGreaterThanOrEqual(24); expect(b.h).toBeGreaterThanOrEqual(24)
    expect(b.x).toBeGreaterThanOrEqual(plot.x); expect(b.x + b.w).toBeLessThanOrEqual(plot.x + plot.width + 1)
    expect(b.y).toBeGreaterThanOrEqual(plot.y); expect(b.y + b.h).toBeLessThanOrEqual(plot.y + plot.height + 1)
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]
    const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
    expect(apart, `markers ${i + 1} and ${j + 1} overlap`).toBe(true)
  }

  // Hover and keyboard focus show the same detail.
  const theme = board.themes[0]
  await markers.first().hover()
  await expect(hype.getByRole('status')).toContainText(theme.title)
  await page.mouse.move(2, 2)
  await expect(hype.getByRole('status')).toHaveCount(0)
  await markers.first().focus()
  await expect(hype.getByRole('status')).toContainText(theme.title)

  // Nothing is gated behind the hover: the themes by phase and the Gartner rows are written out.
  await expect(hype.locator('.hype__phases button')).toHaveCount(board.themes.length)
  const placements = board.hype_cycle_reference.placements
  await expect(hype.locator('.hype__table tbody tr')).toHaveCount(placements.length)
  await expect(hype.locator('.hype__lanegrid li')).toHaveCount(placements.length)
  await expect(hype.getByText('unverified', { exact: false }).first()).toBeVisible()
  await expect(hype.locator('.hype__table').getByRole('link', { name: new RegExp(placements[0].source_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first()).toHaveAttribute('href', placements[0].url)

  // Enter on a marker opens the theme.
  await markers.first().press('Enter')
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(theme.title)
})

test('the sources view lists who was read and marks a paywalled source instead of quoting it', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: 'Sources we read' }).click()
  const view = page.getByRole('region', { name: 'Sources we read' })
  await expect(view.locator('.tsources__row')).toHaveCount(trusted.length)
  const paywalled = board.sources.find((s) => s.status === 'paywalled')!
  const row = view.locator('.tsources__row', { hasText: paywalled.name })
  await expect(row.getByText('Behind a paywall')).toBeVisible()
  await expect(row.locator('details')).toHaveCount(0)
  await expect(view.getByText('/screener:themes')).toBeVisible()
  const readSource = board.sources.find((s) => s.status === 'read' && s.documents.length > 0)!
  const readRow = view.locator('.tsources__row', { hasText: readSource.name }).first()
  await readRow.locator('summary').click()
  await expect(readRow.getByRole('link').first()).toHaveAttribute('href', readSource.documents[0].url)
})

test('not published, refused, unreachable and a failed refresh are each said plainly', async ({ page, context }) => {
  let answer: Answer = { json: { state: 'missing', refresh_command: '/screener:themes' } }
  await serveBoard(context, () => answer)
  await page.goto('/e2e/themes.html')
  await expect(page.getByRole('heading', { name: 'No themes board has been published yet' })).toBeVisible()
  await expect(page.getByText('/screener:themes')).toBeVisible()

  answer = { json: { state: 'invalid', errors: ['themes[0].views[0] cites an unknown source x'], refresh_command: '/screener:themes' } }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').getByRole('heading', { name: 'The published themes board did not pass its checks' })).toBeVisible()
  await expect(page.getByText('cites an unknown source x')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0) // a refused board is never shown in part

  // A board the page itself cannot accept (a newer contract) is refused the same way.
  answer = { json: { ...okRead, board: { ...rawBoard, schema_version: 'theme-board/v9' } } }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').getByText('schema_version', { exact: false })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)

  answer = { status: 503, json: { error: 'Engine is restarting' } }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').getByRole('heading', { name: 'The themes board could not be loaded' })).toBeVisible()
  await expect(page.getByText('Engine is restarting')).toBeVisible()

  // It recovers in place.
  answer = { json: okRead }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)

  // A later refresh that fails keeps the board on screen and says so.
  answer = { status: 503, json: { error: 'Engine is restarting' } }
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar.getByText('A newer board could not be loaded', { exact: false })).toBeVisible()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)
  answer = { json: okRead }
  await bar.getByRole('button', { name: 'Try again' }).click()
  await expect(bar.getByText('A newer board could not be loaded', { exact: false })).toHaveCount(0)
})

test('an event check takes the stage and one link returns to the themes', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar).toBeVisible()
  await expect(bar.getByRole('button', { name: /Open the event check/ })).toHaveCount(0)

  await page.evaluate(() => window.__deskStore!.setState({ scSelectedSignal: 'SIG-TEST-1' }))
  await expect(page.getByTestId('checks-view')).toBeVisible()
  await expect(bar).toHaveCount(0)
  await page.getByRole('button', { name: '← Themes' }).click()
  await expect(page.getByRole('article')).toBeVisible()
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: /Open the event check/ }).click()
  await expect(page.getByTestId('checks-view')).toBeVisible()

  // When the check is cleared from elsewhere, the themes come back by themselves.
  await page.evaluate(() => window.__deskStore!.setState({ scSelectedSignal: null }))
  await expect(page.getByRole('navigation', { name: 'Investor themes' })).toBeVisible()
  await expect(page.getByTestId('checks-view')).toHaveCount(0)

  // An opened company takes the stage; going back closes it, so opening the same one again works.
  const openCompany = () => page.evaluate(() => window.__deskStore!.getState().scFocusCompany({ name: 'Example Industries', ticker: null }))
  await openCompany()
  await expect(page.getByRole('navigation', { name: 'Investor themes' })).toHaveCount(0)
  await page.getByRole('button', { name: '← Themes' }).click()
  await expect(page.getByRole('article')).toBeVisible()
  expect(await page.evaluate(() => window.__deskStore!.getState().scFocusedCompany)).toBeNull()
  await openCompany()
  await expect(page.getByRole('button', { name: '← Themes' })).toBeVisible()
})

test('the app opens on the themes desk only when the swarm says it has a themes board', async ({ page }) => {
  const { liveDesktopShell } = await import('../../server/src/static-shell')
  const { origin } = new URL(test.info().project.use.baseURL!)
  let declared = true
  let boardReads = 0
  await page.route(origin + '/', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: liveDesktopShell(await response.text(), null) })
  })
  await page.route('**/api/swarms', (route) => route.fulfill({ json: [{
    id: 'screener', label: 'Screener', color: '#2bb3bd', unit: 'signal', order: 2, layout: 'flow',
    ...(declared ? { themeBoard: { refreshCommand: '/screener:themes' } } : {}),
  }] }))
  await page.route('**/api/swarm/theme-board?*', (route) => { boardReads++; return route.fulfill({ json: okRead }) })

  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Investor themes' })).toBeVisible()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)
  await expect(page.getByRole('region', { name: 'Companies to follow' })).toHaveCount(0)
  expect(boardReads).toBeGreaterThan(0)

  // An engine that does not declare the board (an older one, mid-deploy): the previous stage, no desk, no board request.
  declared = false
  boardReads = 0
  await page.reload()
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Companies to follow' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Investor themes' })).toHaveCount(0)
  expect(boardReads).toBe(0)
})
