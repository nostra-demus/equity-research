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

const FILED = { from: 'filing' as const, at: '2026-09-30', agrees: true }
const READ = { from: 'finviz' as const, at: '2026-12-30' }
const BOTH: ScreenCompany['sources'] = { size: { ...READ, agrees: true }, sales: { ...READ, agrees: true }, growth: FILED, return: FILED, margin: FILED, earnings: READ, owners: { ...READ, agrees: true, other: 66, other_at: '2026-09-30' }, price: { ...READ, agrees: true, other: 21, other_at: '2026-12-30' } }
const co = (ticker: string, extra: Partial<ScreenCompany> = {}): ScreenCompany => ({
  ticker, name: `${ticker} Works`, industry: 'Electrical Equipment & Parts', country: 'USA', exchange: 'NYSE', index: null, groups: [gains], named: false, covered: true, sources: BOTH, filing: { end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/3/4/' }, market_cap_musd: 8000, sales_musd: 2000, return_pct: 20, return_basis: 'capital', gross_margin_pct: 40,
  sales_rank: 3, sales_share_pct: 9, industry_size: 24, forward_pe: 18, trailing_pe: null, loss_making: false, pe_vs_peers_pct: -10, peer_pe: 20, sales_growth_pct: 15, sales_growth_5y_pct: 9, order_book: null, plant: null,
  insider_own_pct: 2, insider_change_pct: 0, institutions_own_pct: 70, price_change_1y_pct: 20, ai_undercut: false, contracts: [], guidance: [], red_flags: [], capacity: [], ...extra })
const flag = { headline: 'Auditor resigns', url: 'https://example.com/auditor', source: 'Reuters', reported_at: '2026-12-02T00:00:00Z', direction: 'negative' as const }
const screen: Extract<ThemeScreenRead, { state: 'ok' }> = {
  state: 'ok', theme_id: theme.theme_id, scope: { total: 7, home: ['Taiwan'], oldest: '2026-12-30T05:00:00Z', newest: '2026-12-30T05:00:00Z' }, filings_end: '2026-09-30', news_days: 90,
  groups: [...theme.sectors.map((s: any) => ({ side: s.side, sector: s.sector, label: s.sub_sector, industries: ['Electrical Equipment & Parts'] })), { side: 'supplier', sector: null, label: 'Copper miners', feeds: 'grid makers', industries: ['Copper'] }],
  companies: [
    co('BEST', { order_book: { now: 3e9, prior: 2e9, end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/1/2/' } }), co('LOWR', { return_pct: 6 }), co('GAPS', { return_pct: null, return_basis: 'capital', sources: { ...BOTH, return: undefined } }),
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
/** The row itself is one button; the switch and the level lie in it. */
const row = (page: Page, name: string) => step(page, name).locator('.screen__name')
const level = (page: Page, name: string) => step(page, name).getByRole('textbox')
const listed = (page: Page) => panel(page).locator('.screen__coname')

test('the funnel counts each step from the one before, and a missing number drops nobody', async ({ page, context }) => {
  await open(page, context)
  // The market, the sector, then his own points in his own order.
  await expect(panel(page).locator('.screen__point')).toHaveText(['', '', ...Array.from({ length: 12 }, (_, i) => String(i + 1))])
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, All: 7 left')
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
  const none = step(page, 'Moat').getByRole('button', { name: 'Not known' })
  await expect(none).toHaveAttribute('aria-pressed', 'true')
  await none.click()
  await expect(row(page, 'Moat')).toHaveAccessibleName('Moat, 15%+: 4 left, 2 dropped')
  await none.click()
  await expect(row(page, 'Moat')).toHaveAccessibleName(/5 left, 1 dropped, 1 without/)
})

test('a level is set in its row, on the picture or by keyboard, and the switch remembers it', async ({ page, context }) => {
  await open(page, context)
  // Typed: the funnel follows every key, and Escape puts back what was there.
  await level(page, 'Valuation').click()
  await page.keyboard.type('6')
  await expect(row(page, 'Valuation')).toHaveAccessibleName('Valuation, Under 6×: 0 left, 5 dropped')
  await page.keyboard.type('0')
  await expect(row(page, 'Valuation')).toHaveAccessibleName('Valuation, Under 60×: 5 left')
  await page.keyboard.press('Escape')
  await expect(level(page, 'Valuation')).toHaveValue('30')
  await level(page, 'Valuation').fill('60')
  await page.keyboard.press('Enter')

  // Dragged: the handle is where the level is, and the bars it passes leave.
  const slider = step(page, 'Valuation').getByRole('slider')
  await expect(slider).toHaveValue('60')
  const plot = (await step(page, 'Valuation').locator('.screen__plot').boundingBox())!
  const place = (times: number) => plot.x + plot.width * (times / 3) / 21 // twenty bars of 3× and one for what is over 60×
  await page.mouse.move(place(60), plot.y + 40)
  await page.mouse.down()
  await page.mouse.move(place(33), plot.y + 30, { steps: 5 })
  await expect(level(page, 'Valuation')).toHaveValue('33')
  await expect(row(page, 'Valuation')).toHaveAccessibleName('Valuation, Under 33×: 4 left, 1 dropped')
  await page.mouse.move(place(15), plot.y + 30, { steps: 5 })
  await page.mouse.up()
  await expect(level(page, 'Valuation')).toHaveValue('15')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Under 15×')
  await page.keyboard.press('ArrowRight')
  await expect(level(page, 'Valuation')).toHaveValue('16')
  // The bar under the pointer says what it holds.
  await page.mouse.move(place(16.5), plot.y + 60)
  await expect(step(page, 'Valuation').locator('.screen__measure')).toContainText('15× to 18×4')

  // Off drops nobody and keeps the level; a move of the level switches the step on again.
  const onOff = step(page, 'Valuation').getByRole('switch')
  await onOff.click()
  await expect(row(page, 'Valuation')).toHaveAccessibleName(/^Valuation, off: 5 left$/)
  await expect(level(page, 'Valuation')).toHaveValue('16')
  await onOff.click()
  await expect(row(page, 'Valuation')).toHaveAccessibleName('Valuation, Under 16×: 0 left, 5 dropped')
  await onOff.click()
  await level(page, 'Valuation').fill('20')
  await expect(onOff).toHaveAttribute('aria-checked', 'true')

  // Kept over a reload and in the next theme; Reset puts the framework back.
  await page.reload()
  await expect(row(page, 'Valuation')).toHaveAccessibleName(/^Valuation, Under 20×: 4 left/)
  await panel(page).getByRole('button', { name: 'Reset' }).click()
  await expect(level(page, 'Valuation')).toHaveValue('30')
  await expect(panel(page).getByRole('button', { name: 'Reset' })).toHaveCount(0)
})

test('one market is picked in one click, and kept for the next theme', async ({ page, context }) => {
  // DEAR is Eaton's case: a legal seat in Ireland, but a member of the index that takes only US-run companies.
  const seats: Record<string, Partial<ScreenCompany>> = { DEAR: { country: 'Ireland', index: 'S&P 500' }, GAPS: { country: 'Taiwan' }, LOWR: { country: 'Germany' }, MINE: { country: 'Canada' } }
  let companies = screen.companies.map((c) => ({ ...c, ...seats[c.ticker] }))
  await open(page, context, () => ({ json: { ...screen, companies } }))
  await row(page, 'Market').click()
  const markets = step(page, 'Market').getByRole('button').filter({ has: page.locator('.screen__tick') })
  await expect(markets).toHaveText(['All markets7', 'US4', 'Canada1', 'Europe1', 'Taiwan1'])
  await expect(markets.first()).toHaveAttribute('aria-pressed', 'true')
  await markets.nth(1).click()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, US: 4 left, 3 dropped')
  await expect(markets.nth(1)).toHaveAttribute('aria-pressed', 'true'); await expect(markets.first()).toHaveAttribute('aria-pressed', 'false')
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('4 companies in the US')
  await panel(page).getByRole('button', { name: 'Dropped', exact: true }).click()
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('3 companies in the other markets')
  // The steps below count that market only.
  await row(page, 'Suppliers').click()
  await expect(step(page, 'Suppliers').getByText('None in the US')).toBeVisible()

  // Kept over a reload. Where nobody is in it the page says so, and does not show other markets in its place.
  await page.reload()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, US: 4 left, 3 dropped')
  companies = companies.map((c) => ({ ...c, country: 'Taiwan', index: null }))
  await page.reload()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, US: 0 left, 7 dropped')
  await expect(panel(page).getByText('No company in the US for this theme.')).toBeVisible()
  const data = panel(page).getByRole('button', { name: /^Data/ })
  await data.click()
  await expect(panel(page).getByText('No company in the US for this theme.')).toBeVisible()
  await expect(panel(page).locator('.screen__check')).toHaveCount(0)
  await data.click()
  await row(page, 'Market').click()
  await expect(markets).toHaveText(['All markets7', 'Taiwan7', 'US0'])
  await markets.first().click()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, All: 7 left')
  await expect(panel(page).getByRole('button', { name: 'Reset' })).toHaveCount(0)
})

test('a step with no scale is picked by its groups, and adoption shows the curve', async ({ page, context }) => {
  await open(page, context)
  await row(page, 'Governance').click()
  const flagged = step(page, 'Governance').getByRole('button', { name: /Red flag/ })
  await expect(flagged).toHaveAttribute('aria-pressed', 'false')
  await flagged.click()
  await expect(step(page, 'Governance').getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await expect(row(page, 'Governance')).toHaveAccessibleName('Governance, off: 4 left')
  await expect(listed(page)).toContainText(['FLAG Works'])
  await row(page, 'Adoption').click()
  await expect(step(page, 'Adoption').locator('svg')).toBeVisible()
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('4 companies')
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
    await expect(step(page, 'Sector').getByText('No company in our numbers').first()).toBeVisible()
  }
  // One click for the whole side.
  const side = step(page, 'Sector').getByRole('checkbox', { name: 'Likely to lose' })
  await expect(side).toHaveAttribute('aria-checked', 'true')
  await side.click()
  await expect(losing).toHaveAttribute('aria-pressed', 'false')
  await losing.click()

  await row(page, 'Suppliers').click()
  const supplies = step(page, 'Suppliers').getByRole('button', { name: /Suppliers$/ })
  const supplied = step(page, 'Suppliers').getByRole('button', { name: /they supply$/ })
  await supplied.click()
  await expect(listed(page)).toHaveText(['MINE Works'])
  // The last one left cannot go: the other comes back in its place.
  await supplies.click()
  await expect(supplied).toHaveAttribute('aria-pressed', 'true')
  await expect(listed(page)).not.toContainText(['MINE Works'])
})

test('a company opens on every point, with its number and its source', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: /^BEST Works/ }).click()
  const answers = panel(page).locator('.screen__answers')
  await expect(answers.locator('dt')).toHaveCount(10)
  await expect(answers).toContainText('20% return on capital')
  const google = panel(page).getByRole('link', { name: 'Google Finance' })
  await expect(google).toHaveAttribute('href', 'https://www.google.com/finance/quote/BEST:NYSE')
  await expect(google).toHaveAttribute('target', '_blank')
  await expect(answers).toContainText('Signed orders $3.0bn, +50% in a year (30 Sept 2026)')
  await expect(answers.getByRole('link', { name: 'Filing ↗' }).last()).toHaveAttribute('href', /^https:\/\/www\.sec\.gov\//)
  await expect(answers).toContainText('No number yet') // capacity: no filing and no news
  await row(page, 'Governance').click()
  await panel(page).getByRole('button', { name: 'Dropped', exact: true }).click()
  await panel(page).getByRole('button', { name: /^FLAG Works/ }).click()
  await expect(answers.getByRole('link', { name: /Auditor resigns/ })).toHaveAttribute('href', flag.url)
})

test('a company listed only in Taiwan shows what its exchange publishes, and leaves the rest open', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z')
  const twse = (at: string) => ({ from: 'twse' as const, at })
  const hon = co('2317.TW', { name: 'Hon Hai (Foxconn)', country: 'Taiwan', exchange: 'TWSE', industry: 'Electronic Components', filing: null, market_cap_musd: 97_560, sales_musd: null, return_pct: 19.3, gross_margin_pct: 6.1, sales_rank: null, sales_share_pct: null, industry_size: null,
    forward_pe: null, trailing_pe: 13.49, pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: 41.4, sales_growth_5y_pct: null, insider_own_pct: null, insider_change_pct: null, institutions_own_pct: null, price_change_1y_pct: null, contracts: null, guidance: null, red_flags: null, capacity: null,
    sources: { size: twse('2026-12-29'), return: twse('2026-09-30'), margin: twse('2026-09-30'), earnings: twse('2026-12-28'), growth: twse('2026-11-30') } })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, hon] } }))
  await expect(panel(page).locator('.screen__scope')).toHaveText('Over $2bn, US-listed and Taiwan')
  await row(page, 'Market').click()
  await step(page, 'Market').getByRole('button', { name: /^Taiwan/ }).click()
  await panel(page).getByRole('button', { name: /^Hon Hai/ }).click()
  const answers = panel(page).locator('.screen__answers > div')
  await expect(answers.first()).toContainText('19% return on capital, 6.1% gross margin Taiwan Stock Exchange, 30 Sept')
  await expect(answers.nth(2)).toContainText('13.5× last year’s earnings Taiwan Stock Exchange, 28 Dec')
  await expect(answers.nth(4)).toContainText('Sales January to November 2026 +41% on a year ago Taiwan Stock Exchange, 30 Nov')
  await expect(answers.nth(6)).toContainText('No number yet')
  await expect(panel(page).getByRole('link', { name: /Google Finance/ })).toHaveAttribute('href', 'https://www.google.com/finance/quote/2317:TPE')
  await panel(page).getByRole('button', { name: /^Data/ }).click()
  await panel(page).getByRole('button', { name: /^Size:/ }).click()
  await expect(panel(page).locator('.screen__sources li')).toHaveText(['Hon Hai (Foxconn) 2317.TW$98bn Taiwan Stock Exchange, 29 Dec'])
})

test('a European company shows its yearly report and opens it', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z')
  const annual = { from: 'annual' as const, at: '2025-12-31' }; const url = 'https://filings.xbrl.org/969500A1YF1XUYYXS284/2025-12-31/ESEF/FR/0/viewer.html'
  const su = co('SU.PA', { name: 'Schneider Electric', country: 'France', exchange: 'Euronext Paris', industry: 'Specialty Industrial Machinery', filing: { end: '2025-12-31', url }, market_cap_musd: 151_250, sales_musd: 44_000, return_pct: 10, gross_margin_pct: 42.5, forward_pe: null, trailing_pe: 28.65,
    pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: 5.3, sales_growth_5y_pct: null, insider_own_pct: null, insider_change_pct: null, institutions_own_pct: null, price_change_1y_pct: null, contracts: null, guidance: null, red_flags: null, capacity: null,
    sources: { size: { from: 'closes' as const, at: '2026-12-14' }, sales: annual, return: annual, margin: annual, earnings: annual, growth: annual } })
  await open(page, context, () => ({ json: { ...screen, scope: { ...screen.scope, home: ['Taiwan', 'Europe'] }, companies: [...screen.companies, su] } }))
  await row(page, 'Market').click()
  await step(page, 'Market').getByRole('button', { name: /^Europe/ }).click()
  await panel(page).getByRole('button', { name: /^Schneider/ }).click()
  const answers = panel(page).locator('.screen__answers > div')
  await expect(answers.nth(4)).toContainText('Yearly sales +5.3% on a year ago')
  await expect(answers.nth(4).getByRole('link', { name: /Yearly report/ })).toHaveAttribute('href', url)
  await expect(panel(page).getByRole('link', { name: /Google Finance/ })).toHaveAttribute('href', 'https://www.google.com/finance/quote/SU:EPA')
  await panel(page).getByRole('button', { name: /^Data/ }).click()
  await panel(page).getByRole('button', { name: /^Size:/ }).click()
  await expect(panel(page).locator('.screen__sources li')).toHaveText(['Schneider Electric SU.PA$151bn SEC prices, 14 Dec'])
})

test('two sources that disagree give no pass, and the Data view shows both numbers', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z') // how old a number is depends on the day
  const apart = co('SPLT', { return_pct: 22, sources: { ...BOTH, return: { from: 'filing', at: '2026-09-30', agrees: false, other: 8, other_at: '2026-12-30' } } })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, apart] } }))
  await expect(row(page, 'Moat')).toHaveAccessibleName('Moat, 15%+: 6 left, 1 dropped, 2 without a number')
  await panel(page).getByRole('button', { name: /^SPLT Works/ }).click()
  const moat = panel(page).locator('.screen__answers > div').first()
  await expect(moat).toContainText('22% return on capital (to 30 Sept 2026, Finviz says 8%), 40% gross margin')
  await expect(moat.getByLabel('mixed')).toBeVisible()
  await expect(panel(page).locator('.screen__answers > div').nth(2)).toContainText('18× next year’s earnings Finviz, 30 Dec')

  const data = panel(page).getByRole('button', { name: /^Data/ })
  await data.click()
  await expect(panel(page).locator('.screen__check')).toHaveCount(8)
  await expect(panel(page).getByRole('button', { name: 'Return: Two agree 6, Differ 1, No number 1' })).toHaveAttribute('aria-pressed', 'true')
  const rows = panel(page).locator('.screen__sources li')
  await expect(rows).toHaveText(['SPLT Works SPLT22% Filing ↗, 30 Sept · 8% Finviz, 30 Dec'])
  await panel(page).getByRole('button', { name: 'No number 1', exact: true }).click()
  await expect(rows).toHaveText([/^GAPS Works/])
  await panel(page).getByRole('button', { name: /^P\/E:/ }).click()
  await expect(rows).toHaveCount(8)
  await panel(page).getByRole('button', { name: 'Funds own: Two agree 8' }).click()
  await expect(rows.first()).toHaveText(/70% Finviz, 30 Dec · 66% Fund reports, 30 Sept$/)
  await panel(page).getByRole('button', { name: 'Price, 1 year: Two agree 8' }).click()
  await expect(rows.first()).toHaveText(/\+20% Finviz, 30 Dec · \+21% SEC prices, 30 Dec$/)
  await panel(page).getByRole('button', { name: /^Return:/ }).click()
  await data.click()
  await expect(row(page, 'Moat')).toBeVisible()
})

test('full screen: a table to sort, search and download; Escape goes back', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  const box = (await panel(page).boundingBox())!
  expect(box.x).toBe(0); expect(box.width).toBe(1600)
  await row(page, 'Market').click()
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
