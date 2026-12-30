import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseTrustedSources } from '../../shared/theme-board'
import { isThemeScreenRead, type ScreenCompany, type ThemeScreenRead } from '../../shared/theme-screen'

// The Screening panel in a real browser, against the frozen board fixture and companies made up here. No engine
// and no network: both answers are served by this file, and nothing in the panel can start a run.

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const board = JSON.parse(fs.readFileSync(path.join(repo, 'frameworks/screener/fixtures/theme_board.json'), 'utf8'))
const trusted = parseTrustedSources(JSON.parse(fs.readFileSync(path.join(repo, 'frameworks/screener/theme_sources.json'), 'utf8')))
const theme = board.themes[0]
const gains = theme.sectors.findIndex((s: { side: string }) => s.side === 'beneficiary')
const loses = theme.sectors.findIndex((s: { side: string }) => s.side === 'harmed')
const supplier = theme.sectors.length

const co = (ticker: string, extra: Partial<ScreenCompany> = {}): ScreenCompany => ({
  ticker, name: `${ticker} Works`, industry: 'Electrical Equipment & Parts', country: 'USA', groups: [gains], named: false, covered: true, market_cap_musd: 8000, return_pct: 20, return_basis: 'capital', gross_margin_pct: 40,
  sales_rank: 3, sales_share_pct: 9, industry_size: 24, forward_pe: 18, loss_making: false, pe_vs_peers_pct: -10, peer_pe: 20, sales_growth_pct: 15, sales_growth_5y_pct: 9, order_book: null, plant: null,
  insider_own_pct: 2, insider_change_pct: 0, institutions_own_pct: 70, price_change_1y_pct: 20, ai_undercut: false, contracts: [], guidance: [], red_flags: [], capacity: [], ...extra })
const flag = { headline: 'Auditor resigns', url: 'https://example.com/auditor', source: 'Reuters', reported_at: '2026-12-02T00:00:00Z', direction: 'negative' as const }
const screen: Extract<ThemeScreenRead, { state: 'ok' }> = {
  state: 'ok', theme_id: theme.theme_id, scope: { total: 7, oldest: '2026-12-30T05:00:00Z', newest: '2026-12-30T05:00:00Z' }, filings_end: '2026-09-30', news_days: 90,
  groups: [...theme.sectors.map((s: any) => ({ side: s.side, sector: s.sector, label: s.sub_sector, industries: ['Electrical Equipment & Parts'] })), { side: 'supplier', sector: null, label: 'Copper miners', feeds: 'grid makers', industries: ['Copper'] }],
  companies: [
    co('BEST', { order_book: { now: 3e9, prior: 2e9, end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/1/2/' } }), co('LOWR', { return_pct: 6 }), co('GAPS', { return_pct: null, return_basis: 'capital' }),
    co('DEAR', { forward_pe: 55 }), co('FLAG', { red_flags: [flag] }), co('MINE', { groups: [supplier] }), co('LOSE', { groups: [loses] }),
  ],
}
if (!isThemeScreenRead(screen)) throw new Error('the sample companies do not have the form the page accepts')

async function open(page: Page, context: BrowserContext, answer: () => { status?: number; json: unknown } = () => ({ json: screen }), query = '') {
  await context.route('**/api/swarm/theme-board?*', (route) => route.fulfill({ json: { state: 'ok', board, trusted, refresh_command: null } }))
  await context.route('**/api/swarm/theme-screen?*', (route) => { const a = answer(); return route.fulfill({ status: a.status ?? 200, json: a.json }) })
  await page.setViewportSize({ width: 1600, height: 950 })
  await page.goto(`/e2e/themes.html?screening=1${query}`)
}
const panel = (page: Page) => page.getByRole('complementary', { name: 'Screening' })
const step = (page: Page, name: string) => panel(page).locator('.screen__step').filter({ has: page.locator('.screen__name', { hasText: new RegExp(`^${name}`) }) })
const row = (page: Page, name: string) => step(page, name).locator('> .screen__row')
const listed = (page: Page) => panel(page).locator('.screen__coname')

test('the funnel counts each step from the one before, and a missing number drops nobody', async ({ page, context }) => {
  await open(page, context)
  // His own points in his own order, after the sector step.
  await expect(panel(page).locator('.screen__point')).toHaveText(['', '', ...Array.from({ length: 12 }, (_, i) => String(i + 1))])
  await expect(row(page, 'All companies')).toHaveAccessibleName('All companies, everyone: 7 left')
  await expect(row(page, 'Sector')).toHaveAccessibleName(/6 left, 1 dropped/)
  await expect(row(page, 'Moat')).toHaveAccessibleName('Moat, 15%+: 5 left, 1 dropped, 1 without a number')
  await expect(row(page, 'Valuation')).toHaveAccessibleName(/4 left, 1 dropped/)
  await expect(row(page, 'Governance')).toHaveAccessibleName(/3 left, 1 dropped/)
  await expect(row(page, 'Order book')).toHaveAccessibleName(/^Order book, off/)
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('3 companies')
  await expect(listed(page)).toHaveText(['BEST Works', 'MINE Works', 'GAPS Works'])

  // A step opens on its levels, with who is left there and who fell out there.
  await row(page, 'Moat').click()
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('5 companies left after Moat')
  await panel(page).getByRole('button', { name: 'Dropped', exact: true }).click()
  await expect(listed(page)).toHaveText(['LOWR Works'])
  await step(page, 'Moat').getByRole('button', { name: 'Leave out 1 with no number' }).click()
  await expect(row(page, 'Moat')).toHaveAccessibleName('Moat, 15%+: 4 left, 2 dropped')
  await step(page, 'Moat').getByRole('button', { name: 'Only with a number' }).click()
  await step(page, 'Moat').getByRole('button', { name: 'Off', exact: true }).click()
  await expect(row(page, 'Moat')).toHaveAccessibleName(/^Moat, off: 6 left/)
  // A level of the reader's own.
  await row(page, 'Valuation').click()
  await step(page, 'Valuation').getByRole('spinbutton').fill('60')
  await step(page, 'Valuation').getByRole('spinbutton').press('Enter')
  await expect(row(page, 'Valuation')).toHaveAccessibleName('Valuation, Under 60×: 6 left')

  // The choice is kept, and Reset puts the framework back.
  await page.reload()
  await expect(row(page, 'Valuation')).toHaveAccessibleName('Valuation, Under 60×: 6 left')
  await panel(page).getByRole('button', { name: 'Reset' }).click()
  await expect(row(page, 'Moat')).toHaveAccessibleName(/15%\+: 5 left/)
  await expect(panel(page).getByRole('button', { name: 'Reset' })).toHaveCount(0)
})

test('sectors and second-order suppliers are switched by group', async ({ page, context }) => {
  await open(page, context)
  await row(page, 'Sector').click()
  const losing = step(page, 'Sector').getByRole('button', { name: theme.sectors[loses].sub_sector })
  await expect(losing).toHaveAttribute('aria-pressed', 'false')
  await losing.click()
  await expect(row(page, 'Sector')).toHaveAccessibleName(/7 left/)
  // Sectors with no listed company say so and cannot be switched.
  const empty = theme.sectors.findIndex((_: unknown, i: number) => i !== gains && i !== loses)
  if (empty >= 0) {
    await expect(step(page, 'Sector').getByRole('button', { name: theme.sectors[empty].sub_sector })).toBeDisabled()
    await expect(step(page, 'Sector').getByText('No US-listed company over $2bn').first()).toBeVisible()
  }
  await row(page, 'Suppliers').click()
  await step(page, 'Suppliers').getByRole('button', { name: 'Only suppliers' }).click()
  await expect(listed(page)).toHaveText(['MINE Works'])
  await step(page, 'Suppliers').getByRole('button', { name: 'Left out' }).click()
  await expect(listed(page)).not.toContainText(['MINE Works'])
})

test('a company opens on every point, with its number and its source', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: /^BEST Works/ }).click()
  const answers = panel(page).locator('.screen__answers')
  await expect(answers.locator('dt')).toHaveCount(10)
  await expect(answers).toContainText('20% return on capital')
  await expect(answers).toContainText('Signed orders $3.0bn, +50% in a year (30 Sept 2026)')
  await expect(answers.getByRole('link', { name: 'Filing ↗' })).toHaveAttribute('href', /^https:\/\/www\.sec\.gov\//)
  await expect(answers).toContainText('No number yet') // capacity: no filing and no news
  await row(page, 'Governance').click()
  await panel(page).getByRole('button', { name: 'Dropped', exact: true }).click()
  await panel(page).getByRole('button', { name: /^FLAG Works/ }).click()
  await expect(answers.getByRole('link', { name: /Auditor resigns/ })).toHaveAttribute('href', flag.url)
})

test('full screen: a table to sort, search and download; Escape goes back', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  const box = (await panel(page).boundingBox())!
  expect(box.x).toBe(0); expect(box.width).toBe(1600)
  await row(page, 'All companies').click()
  const names = panel(page).locator('tbody th button')
  await expect(names).toHaveCount(7)
  await panel(page).getByRole('button', { name: 'Valuation', exact: true }).click()
  await expect(panel(page).getByRole('columnheader', { name: /Valuation/ })).toHaveAttribute('aria-sort', 'ascending')
  await expect(names.last()).toHaveText('DEAR Works')
  await panel(page).getByRole('searchbox').fill('mine')
  await expect(names).toHaveText(['MINE Works'])
  const [file] = await Promise.all([page.waitForEvent('download'), panel(page).getByRole('button', { name: 'Download' }).click()])
  expect(file.suggestedFilename()).toBe(`${theme.theme_id}-screen.csv`)
  expect(fs.readFileSync((await file.path())!, 'utf8')).toMatch(/^\ufeffCompany,Ticker,[\s\S]*MINE Works,MINE,/)
  await names.first().click()
  await expect(panel(page).locator('.screen__answers')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel(page).getByRole('table')).toHaveCount(0)
})

test('the panel hides to a tab, stays hidden, and leaves the theme readable on a smaller window', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: 'Hide the panel' }).click()
  const tab = page.getByRole('button', { name: 'Open Screening, 3 left' })
  await expect(tab).toBeVisible()
  await page.reload()
  await expect(tab).toBeVisible()
  await tab.click()
  await expect(panel(page)).toBeVisible()
  // On a smaller window it starts closed, and opens over the theme instead of squeezing it.
  await page.setViewportSize({ width: 1100, height: 850 })
  await page.reload()
  await tab.click()
  expect((await page.locator('.tdesk__main').boundingBox())!.width).toBeGreaterThan(700)
  await expect(panel(page)).toBeInViewport({ ratio: 1 })
  // The overview pages are about every theme, so there is nothing to screen there.
  await page.getByRole('button', { name: 'All themes on the hype cycle', exact: true }).click()
  await expect(panel(page)).toHaveCount(0)
})

test('loading, failed, not mapped and an older engine are told apart', async ({ page, context }) => {
  let answer: { status?: number; json: unknown } = { json: { state: 'loading' } }
  await open(page, context, () => answer)
  await expect(panel(page).getByRole('status', { name: 'Loading the companies' })).toBeVisible()
  answer = { status: 500, json: { error: 'x' } }
  await page.reload()
  await expect(panel(page).getByRole('alert')).toContainText('The companies could not be loaded.')
  answer = { json: screen }
  await panel(page).getByRole('button', { name: 'Try again' }).click()
  await expect(row(page, 'Moat')).toBeVisible()
  for (const absent of [{ json: { state: 'unmapped' } }, { status: 404, json: { error: 'x' } }, { json: { state: 'ok', companies: 'x' } }]) {
    answer = absent
    await page.reload()
    await expect(page.getByRole('article')).toBeVisible()
    await expect(panel(page)).toHaveCount(0)
    await expect(page.locator('.screentab')).toHaveCount(0)
  }
})

test('an open panel picks up numbers that arrive later, and says when a failed collection is tried again', async ({ page, context }) => {
  await page.clock.install()
  let asked = 0
  let answer: { json: unknown } = { json: { state: 'unavailable', retry_at: '2026-12-30T10:42:00Z' } }
  await open(page, context, () => { asked++; return answer })
  await expect(panel(page).getByRole('status')).toHaveText(/^No company numbers yet\. Next try at .*42.*\.$/)
  // The companies are in before the filings: asked again after 15 seconds, then after twice that.
  answer = { json: { ...screen, filings_end: null, companies: screen.companies.map((c) => ({ ...c, order_book: null })) } }
  await page.clock.fastForward(60_000)
  await panel(page).getByRole('button', { name: /^BEST Works/ }).click()
  await expect(panel(page).locator('.screen__answers')).not.toContainText('Signed orders')
  answer = { json: screen }
  await page.clock.fastForward(15_000)
  await expect(panel(page).locator('.screen__answers')).toContainText('Signed orders $3.0bn') // the open company stays open
  // With everything in, once every ten minutes; and a refresh that fails leaves the dated numbers on screen.
  const settled = asked
  await page.clock.fastForward(5 * 60_000)
  expect(asked).toBe(settled)
  await context.route('**/api/swarm/theme-screen?*', (route) => { asked++; return route.fulfill({ status: 500, json: { error: 'x' } }) })
  await page.clock.fastForward(5 * 60_000)
  await expect.poll(() => asked).toBeGreaterThan(settled)
  await expect(row(page, 'Moat')).toBeVisible()
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
})
