import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseTrustedSources } from '../../shared/theme-board'
import { isThemeScreenRead, type ScreenCompany, type ScreenLink, type ThemeScreenRead } from '../../shared/theme-screen'
import type { SourceStatusRow } from '../../shared/source-status'
import type { ScreenImpact } from '../../shared/theme-impact'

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
const BOTH: ScreenCompany['sources'] = { size: { ...READ, agrees: true }, sales: { ...READ, agrees: true }, growth: FILED, return: FILED, margin: FILED, earnings: READ, owners: { ...READ, agrees: true, other: 66, other_at: '2026-09-30' }, price: { ...READ, agrees: true, other: 21, other_at: '2026-12-30' }, trades: { from: 'insiders', at: '2026-09-30' } }
const co = (ticker: string, extra: Partial<ScreenCompany> = {}): ScreenCompany => ({
  ticker, name: `${ticker} Works`, industry: 'Electrical Equipment & Parts', country: 'USA', exchange: 'NYSE', groups: [gains], named: false, covered: true, sources: BOTH, filing: { end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/3/4/' }, market_cap_musd: 8000, sales_musd: 2000, return_pct: 20, return_basis: 'capital', gross_margin_pct: 40,
  sales_rank: 3, sales_share_pct: 9, industry_size: 24, forward_pe: 18, trailing_pe: null, loss_making: false, pe_vs_peers_pct: -10, peer_pe: 20, sales_growth_pct: 15, sales_growth_5y_pct: 9, order_book: null, plant: null,
  insider_own_pct: 2, insider_trades: { bought: 3, sold: 5 }, institutions_own_pct: 70, price_change_1y_pct: 20, more: { from: 'finviz', at: '2026-12-30', values: { operating_margin: 18, dividend: 1 } }, in_news: true, ai_undercut: false, contracts: [], guidance: [], red_flags: [], legal: [], capacity: [], ...extra })
const flag = { headline: 'Auditor resigns', url: 'https://example.com/auditor', source: 'Reuters', reported_at: '2026-12-02T00:00:00Z', direction: 'negative' as const }
const screen: Extract<ThemeScreenRead, { state: 'ok' }> = {
  state: 'ok', theme_id: theme.theme_id, scope: { total: 7, home: [{ market: 'Taiwan', companies: 167 }, { market: 'Europe', companies: null, reading: { step: 'fund reports, 2 of 3', failed: false, retry_at: null } }], oldest: '2026-12-30T05:00:00Z', newest: '2026-12-30T05:00:00Z' }, filings_end: '2026-09-30', news: { state: 'read', days: 90, reports: 51_200, newest: '2026-12-30T04:40:00Z' }, undercut_by: [{ theme: 'AI disrupts software', rows: ['Application software', 'IT outsourcing'] }],
  groups: [...theme.sectors.map((s: any) => ({ side: s.side, sector: s.sector, label: s.sub_sector, industries: ['Electrical Equipment & Parts'] })), { side: 'supplier', sector: null, label: 'Copper miners', feeds: 'grid makers', industries: ['Copper'] }],
  companies: [
    co('BEST', { order_book: { now: 3e9, prior: 2e9, end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/1/000000000126000002/0000000001-26-000002-index.htm' } }), co('LOWR', { return_pct: 6 }), co('GAPS', { return_pct: null, return_basis: 'capital', sources: { ...BOTH, return: undefined } }),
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
  // Who is looked at, then the tests, each named after its number with his own word and the period under it.
  await expect(panel(page).getByRole('list', { name: 'Which companies' }).locator('.screen__name')).toHaveText([/^Marketby home country$/, /^Sector\d+ of \d+ subsectors$/, /^Supplierssell to the likely winners$/])
  await expect(panel(page).getByRole('list', { name: 'Filters', exact: true }).locator('.screen__name')).toHaveText(['Return on capitalMoat · past 12 months', 'Sales rank in industryMonopoly · past 12 months', 'Price to earningsValuation · past 12 months', 'P/E against industryPeers · same or cheaper', 'Sales growthScale · latest quarter on a year ago',
    'Order book growthOrder book · on a year ago', 'Bad governance newsGovernance · past 90 days', 'Results and outlook newsGuidance · past 90 days', 'Share price changeDiscovered · past 12 months', 'Plant and equipmentCapacity · book value, on a year ago'])
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, by home country, All: 7 left')
  await expect(row(page, 'Sector')).toHaveAccessibleName(/6 left, 1 removed, incl\. 1 supplier$/)
  await expect(row(page, 'Return on capital')).toHaveAccessibleName('Return on capital, Moat · past 12 months, 15% or more: 5 left, 1 removed, incl. 1 not known')
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName(/4 left, 1 removed/)
  await expect(row(page, 'Bad governance news')).toHaveAccessibleName(/3 left, 1 removed/)
  await expect(row(page, 'Order book growth')).toHaveAccessibleName(/, off: /)
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('3 companies')
  await expect(listed(page)).toHaveText(['BEST Works', 'MINE Works', 'GAPS Works'])

  // A step opens on its levels, with who is left there and who fell out there.
  await row(page, 'Return on capital').click()
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('5 companies left after Return on capital')
  await panel(page).getByRole('button', { name: 'Removed', exact: true }).click()
  await expect(listed(page)).toHaveText(['LOWR Works'])
  const none = step(page, 'Return on capital').getByRole('button', { name: /^\d+ Not known$/ })
  await expect(none).toHaveAttribute('aria-pressed', 'true')
  await none.click()
  await expect(row(page, 'Return on capital')).toHaveAccessibleName('Return on capital, Moat · past 12 months, 15% or more: 4 left, 2 removed, 1 not known left out')
  await none.click()
  await expect(row(page, 'Return on capital')).toHaveAccessibleName(/5 left, 1 removed, incl. 1 not known/)
})

test('a level is set in its row, on the picture or by keyboard, and the switch remembers it', async ({ page, context }) => {
  await open(page, context)
  // Typed: the funnel follows every key, and Escape puts back what was there.
  await level(page, 'Price to earnings').click()
  await page.keyboard.type('6')
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName('Price to earnings, Valuation · past 12 months, 6× or less: 0 left, 5 removed')
  await page.keyboard.type('0')
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName('Price to earnings, Valuation · past 12 months, 60× or less: 5 left')
  await page.keyboard.press('Escape')
  await expect(level(page, 'Price to earnings')).toHaveValue('30')
  await level(page, 'Price to earnings').fill('60')
  await page.keyboard.press('Enter')

  // Dragged: the handle is where the level is, and the bars it passes leave.
  const slider = step(page, 'Price to earnings').getByRole('slider')
  await expect(slider).toHaveValue('60')
  const plot = (await step(page, 'Price to earnings').locator('.screen__plot').boundingBox())!
  const place = (times: number) => plot.x + plot.width * (times / 3) / 21 // twenty bars of 3× and one for what is over 60×
  await page.mouse.move(place(60), plot.y + 40)
  await page.mouse.down()
  await page.mouse.move(place(33), plot.y + 30, { steps: 5 })
  await expect(level(page, 'Price to earnings')).toHaveValue('33')
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName('Price to earnings, Valuation · past 12 months, 33× or less: 4 left, 1 removed')
  await page.mouse.move(place(15), plot.y + 30, { steps: 5 })
  await page.mouse.up()
  await expect(level(page, 'Price to earnings')).toHaveValue('15')
  await expect(slider).toHaveAttribute('aria-valuetext', '15× or less')
  await page.keyboard.press('ArrowRight')
  await expect(level(page, 'Price to earnings')).toHaveValue('16')
  // The bar under the pointer says what it holds.
  await page.mouse.move(place(16.5), plot.y + 60)
  await expect(step(page, 'Price to earnings').locator('.screen__measure')).toContainText('15× to 18×4')

  // Off drops nobody and keeps the level; a move of the level switches the step on again.
  const onOff = step(page, 'Price to earnings').getByRole('switch')
  await onOff.click()
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName(/, off: 5 left$/)
  await expect(level(page, 'Price to earnings')).toHaveCount(0) // a row that is off is its name alone
  await expect(slider).toHaveValue('16')
  await onOff.click()
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName('Price to earnings, Valuation · past 12 months, 16× or less: 0 left, 5 removed')
  await onOff.click()
  await slider.fill('20')
  await expect(onOff).toHaveAttribute('aria-checked', 'true')

  // Kept over a reload and in the next theme; Reset puts the framework back.
  await page.reload()
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName(/, 20× or less: 4 left/)
  await panel(page).getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(level(page, 'Price to earnings')).toHaveValue('30')
  await expect(panel(page).getByRole('button', { name: 'Reset', exact: true })).toHaveCount(0)
})

test('one market is picked in one click, and kept for the next theme', async ({ page, context }) => {
  // DEAR is Eaton's case: a legal seat in Ireland, but a member of the index that takes only US-run companies.
  const seats: Record<string, Partial<ScreenCompany>> = { DEAR: { country: 'Ireland', american: true }, GAPS: { country: 'Taiwan' }, LOWR: { country: 'Germany' }, MINE: { country: 'Canada' } }
  let companies = screen.companies.map((c) => ({ ...c, ...seats[c.ticker] }))
  await open(page, context, () => ({ json: { ...screen, companies } }))
  await row(page, 'Market').click()
  const markets = step(page, 'Market').getByRole('button').filter({ has: page.locator('.screen__tick') })
  await expect(markets).toHaveText(['All markets7', 'US4', 'Canada1', 'Europe1', 'Taiwan1'])
  await expect(markets.first()).toHaveAttribute('aria-pressed', 'true')
  await markets.nth(1).click()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, by home country, US: 4 left, 3 removed')
  await expect(markets.nth(1)).toHaveAttribute('aria-pressed', 'true'); await expect(markets.first()).toHaveAttribute('aria-pressed', 'false')
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('4 companies in the US')
  await panel(page).getByRole('button', { name: 'Removed', exact: true }).click()
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('3 companies in the other markets')
  // The steps below count that market only.
  await row(page, 'Suppliers').click()
  await expect(step(page, 'Suppliers').getByText('None in the US')).toBeVisible()

  // Kept over a reload. Where nobody is in it the page says so, and does not show other markets in its place.
  await page.reload()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, by home country, US: 4 left, 3 removed')
  companies = companies.map((c) => ({ ...c, country: 'Taiwan', american: undefined }))
  await page.reload()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, by home country, US: 0 left, 7 removed')
  await expect(panel(page).getByText('No company in the US for this theme.')).toBeVisible()
  const data = panel(page).getByRole('button', { name: /^Data/ })
  await data.click()
  await expect(panel(page).getByText('No company in the US for this theme.')).toBeVisible()
  await expect(panel(page).locator('.screen__check')).toHaveCount(0)
  await data.click()
  await row(page, 'Market').click()
  await expect(markets).toHaveText(['All markets7', 'Taiwan7', 'US0'])
  await markets.first().click()
  await expect(row(page, 'Market')).toHaveAccessibleName('Market, by home country, All: 7 left')
  await expect(panel(page).getByRole('button', { name: 'Reset', exact: true })).toHaveCount(0)
})

test('a step with no scale is picked by its groups, and adoption shows the curve', async ({ page, context }) => {
  await open(page, context)
  await row(page, 'Bad governance news').click()
  const flagged = step(page, 'Bad governance news').getByRole('button', { name: /Bad report/ })
  await expect(flagged).toHaveAttribute('aria-pressed', 'false')
  await flagged.click()
  await expect(step(page, 'Bad governance news').getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  await expect(row(page, 'Bad governance news')).toHaveAccessibleName(/, off: 4 left$/)
  await expect(listed(page)).toContainText(['FLAG Works'])
  // Adoption is about the theme. It stands apart from the filters, and opening it leaves the list as it is.
  const about = panel(page).locator('.screen__about')
  await expect(about).toContainText('not a filter')
  await about.getByRole('button', { name: /^Adoption/ }).click()
  await expect(about.locator('svg')).toBeVisible()
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('4 companies left after Bad governance news')
})

test('no news is not a clean record, and an open filter says what it measures and from where', async ({ page, context }) => {
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, co('HUSH', { in_news: false })] } }))
  await expect(row(page, 'Bad governance news')).toHaveAccessibleName('Bad governance news, Governance · past 90 days, None: 4 left, 1 removed, incl. 1 not known')
  await expect(panel(page).getByText('2 passed, 2 not known')).toBeVisible()
  await row(page, 'Bad governance news').click()
  await expect(step(page, 'Bad governance news').locator('.screen__tile')).toHaveText(['3News, none bad', '1Bad report', '✓1Not known'])
  await expect(step(page, 'Bad governance news').locator('.screen__facts')).toContainText('No important news on the company')
  // How much was read, and why each company without an answer has none.
  await expect(step(page, 'Bad governance news').locator('.screen__facts')).toContainText(/90 days, 51,200 reports, the newest from 30 Dec/)
  await expect(step(page, 'Bad governance news').locator('.screen__facts')).toContainText('No important news in 90 days: 1')
  await panel(page).getByRole('button', { name: /^HUSH Works/ }).click()
  await expect(panel(page).locator('.screen__answers')).toContainText('No important news in 90 days')
  await row(page, 'Return on capital').click()
  const facts = step(page, 'Return on capital').locator('.screen__facts')
  await expect(facts).toContainText('not averaged. Other owners’ share of subsidiaries is in neither income nor equity')
  await expect(facts.locator('dt')).toHaveText(['Measures', 'Keeps', 'Source', 'Not known'])
  await expect(facts).toContainText('15% or more'); await expect(facts).toContainText('Filing 6 · periods ending 30 Sept 2026')
})

test('news that was not read is not a result, and the page asks again', async ({ page, context }) => {
  await page.clock.install()
  const blank = screen.companies.map((c) => ({ ...c, in_news: false, contracts: null, guidance: null, red_flags: null, legal: null, capacity: null }))
  let answer: ThemeScreenRead = { ...screen, companies: blank, news: { state: 'reading', days: 0, reports: 0, newest: null } }
  await open(page, context, () => ({ json: answer }))
  await expect(step(page, 'Bad governance news').locator('.screen__kept')).toHaveText('News not read yet')
  // Then nobody has passed. What holds for all of them stands once over the list, and a row says only what is its own.
  const kept = panel(page).getByRole('list', { name: 'Kept, something not known for all: Bad governance news' })
  await expect(kept.locator('.screen__coname')).toHaveCount(4); await expect(kept.locator('.screen__gaps')).toHaveText(['Not known: Return on capital'])
  await row(page, 'Bad governance news').click()
  await expect(step(page, 'Bad governance news').locator('.screen__facts')).toContainText('News not read yet: 4')
  answer = { ...answer, news: { state: 'old', days: 90, reports: 50_000, newest: '2026-12-24T09:00:00Z' } }
  await page.clock.fastForward(15_000)
  await expect(step(page, 'Bad governance news').locator('.screen__kept')).toHaveText('No new report for two days, so the news says nothing')
  await expect(step(page, 'Bad governance news').locator('.screen__facts')).toContainText(/90 days, 50,000 reports, the newest from 24 Dec/)
  answer = screen
  await page.clock.fastForward(10 * 60_000)
  await expect(row(page, 'Bad governance news')).toHaveAccessibleName(/3 left, 1 removed$/)
})

test('a regulator’s news stands apart from governance, and a headline never moves a number from a filing', async ({ page, context }) => {
  const said = (headline: string, direction: 'positive' | 'negative') => ({ ...flag, headline, url: `https://example.com/${headline.length}`, direction })
  const gate = co('GATE', { legal: [said('EU names its cloud a gatekeeper', 'negative')], contracts: [said('Cloud outage hits customers', 'negative')], order_book: screen.companies[0].order_book, plant: { now: 347e9, prior: 231e9, end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/1/000000000126000002/' } })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, gate] } }))
  await panel(page).getByRole('button', { name: /^GATE Works/ }).click()
  const answer = (name: string) => panel(page).locator('.screen__answers > div').filter({ has: page.locator('dt', { hasText: name }) })
  await expect(answer('Bad governance news').getByLabel('passes')).toBeVisible()
  await expect(answer('Bad governance news')).toContainText('No bad report on management or accounts in 90 days of news'); await expect(answer('Bad governance news')).toContainText(/Lawsuits and regulators, not counted here.*EU names its cloud a gatekeeper/)
  await expect(answer('Order book growth').getByLabel('passes')).toBeVisible()
  await expect(answer('Order book growth')).toContainText(/all years ahead: \$3\.0bn, \+50% in a year.*Contract news, not part of the number.*Cloud outage/)
  await expect(answer('Plant and equipment')).toContainText('Plant and equipment, net book value $347bn, +50% in a year')
  // As a filter of its own it removes the company.
  await panel(page).getByRole('button', { name: 'Add a filter' }).click()
  await panel(page).getByRole('button', { name: 'Lawsuits and regulators' }).click()
  await expect(row(page, 'Lawsuits and regulators')).toHaveAccessibleName('Lawsuits and regulators, past 90 days, None: 3 left, 1 removed')
  await expect(step(page, 'Lawsuits and regulators').locator('.screen__facts')).toContainText('not proof of wrongdoing')
})

test('the tick on what AI undercuts says what it is and what it removes, and a fixed group is no checkbox', async ({ page, context }) => {
  const soft = (ticker: string, return_pct: number) => co(ticker, { ai_undercut: true, return_pct })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, soft('SOFT', 30), soft('WEAK', 4), co('LOSS', { loss_making: true, forward_pe: null })] } }))
  await row(page, 'Return on capital').click()
  const moat = step(page, 'Return on capital'); const tick = moat.getByRole('button', { name: /Undercut by AI/ }); const facts = moat.locator('.screen__facts').first()
  await expect(tick).toHaveText('✓Undercut by AI2')
  await expect(facts).toContainText('Not a finding on the company'); await expect(facts).toContainText('“AI disrupts software”'); await expect(facts).toContainText('Application software · IT outsourcing')
  await expect(facts).toContainText('2 of the 9 that reach this filter, before its level'); await expect(facts).toContainText('Untick it and 1 more go, which 15% or more keeps now')
  await expect(row(page, 'Return on capital')).toHaveAccessibleName(/: 7 left, 2 removed/)
  await tick.click()
  await expect(row(page, 'Return on capital')).toHaveAccessibleName(/, 15% or more, after AI: 6 left, 3 removed/)
  await expect(facts).toContainText('Not ticked: all 2 are removed, also the 1 that 15% or more would keep')
  await tick.click()
  await expect(row(page, 'Return on capital')).toHaveAccessibleName(/: 7 left, 2 removed/)
  // A company that loses money goes by the rule: nothing to click, and nothing that looks like it.
  await row(page, 'Price to earnings').click()
  const loss = step(page, 'Price to earnings').locator('.screen__tile--loss')
  await expect(loss).toHaveText('1Lose money, removed'); await expect(loss.locator('.screen__tick')).toHaveCount(0); expect(await loss.evaluate((e) => e.tagName)).toBe('SPAN')
})

test('a company that passed stands apart from one that is only kept, in the list, the table and the file', async ({ page, context }) => {
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, co('HUSH', { in_news: false }), co('TORN', { sources: { ...BOTH, return: { ...FILED, agrees: false, other: 9, other_at: '2026-12-30' } } })] } }))
  // BEST and MINE have a number for every filter that is on. Of the others each says which filter it did not pass.
  const passed = panel(page).getByRole('list', { name: 'Passed every filter that is on' }); const kept = panel(page).getByRole('list', { name: 'Kept, something not known' })
  await expect(passed.locator('.screen__coname')).toHaveText(['BEST Works', 'MINE Works'])
  await expect(passed.locator('.screen__gaps')).toHaveCount(0)
  await expect(kept.locator('.screen__cobtn').filter({ hasText: 'GAPS' }).locator('.screen__gaps')).toHaveText('Not known: Return on capital')
  await expect(kept.locator('.screen__cobtn').filter({ hasText: 'HUSH' }).locator('.screen__gaps')).toHaveAttribute('title', 'Kept, not passed: Bad governance news (no news to go by)')
  await expect(kept.locator('.screen__cobtn').filter({ hasText: 'TORN' }).locator('.screen__gaps')).toHaveAttribute('title', 'Kept, not passed: Return on capital (two sources disagree)')
  // At an open step only what was asked so far counts against a company. HUSH lacks news, and that comes later.
  await row(page, 'Return on capital').click()
  await expect(kept.locator('.screen__coname')).toHaveText(['GAPS Works', 'TORN Works'])
  // And nobody has passed every filter there: some of these fail a later one. The list and the table both say so.
  const soFar = panel(page).getByRole('list', { name: 'Passed the filters so far' })
  await expect(passed).toHaveCount(0); expect(await soFar.locator('.screen__coname').count()).toBeGreaterThan(2)
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  await expect(panel(page).getByRole('table').locator('tbody th').first()).toHaveText('Passed the filters so far')
  await expect(panel(page).getByText('Passed every filter that is on')).toHaveCount(0)
  await panel(page).getByRole('button', { name: 'Leave full screen' }).click()
  await row(page, 'Return on capital').click()
  // In the table those that passed stay first in every order.
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  const table = panel(page).getByRole('table'); const order = table.locator('tbody th')
  const parts = ['Passed every filter that is on', /^BEST/, /^MINE/, 'Kept, something not known', /^GAPS/, /^HUSH/, /^TORN/]
  await expect(order).toHaveText(parts)
  await table.getByRole('button', { name: 'Return on capital' }).click()
  await expect(order.first()).toHaveText('Passed every filter that is on'); await expect(order.nth(3)).toHaveText('Kept, something not known')
  const [file] = await Promise.all([page.waitForEvent('download'), panel(page).getByRole('button', { name: 'Download' }).click()])
  const text = fs.readFileSync((await file.path())!, 'utf8')
  expect(text).toMatch(/\nBEST Works,[^\n]*,Passes all,/); expect(text).toMatch(/\nHUSH Works,[^\n]*,Not known: Bad governance news,/)
})

test('the score counts what is not known, and a number that is too old says so', async ({ page, context }) => {
  const old = (c: ScreenCompany): ScreenCompany => ({ ...c, more: { from: 'finviz', at: '2026-12-30', values: { debt: 0.61 }, old: { below_high: '2026-12-11' } } })
  await open(page, context, () => ({ json: { ...screen, companies: screen.companies.map(old) } }))
  // The score is out of every filter in the list, so two that are not known can never look like a full pass.
  const best = panel(page).getByRole('button', { name: /^BEST Works/ })
  await expect(best.locator('.screen__score')).toHaveText(/^\d+\/10\d+ not known$/)
  await expect(best.locator('.screen__score')).toHaveAttribute('title', /of the 10 filters in the list, on or off\. \d+ not known$/)
  for (const name of ['Below its high', 'Debt to equity']) {
    await panel(page).getByRole('button', { name: 'Add a filter' }).click()
    await panel(page).getByRole('button', { name, exact: true }).click()
  }
  await expect(row(page, 'Below its high')).toHaveAccessibleName('Below its high, past 52 weeks · all too old to use, 20% or more: 3 left, incl. 3 not known')
  await expect(step(page, 'Debt to equity').locator('.screen__facts')).toContainText('Finviz 3 · read 30 Dec 2026')
  await row(page, 'Below its high').click()
  await expect(step(page, 'Below its high').locator('.screen__facts')).toContainText('Too old to use: 3, read 11 Dec')
  await best.click()
  const answers = panel(page).locator('.screen__answers > div')
  await expect(answers.filter({ hasText: 'Below its high' })).toContainText('Too old to use Finviz, read 11 Dec'); await expect(answers.filter({ hasText: 'Debt to equity' })).toContainText('Finviz, read 30 Dec')
})

test('subsectors are ticked inside their sector, alone or together, and kept', async ({ page, context }) => {
  const industry: Record<string, string> = { DEAR: 'Building Products & Equipment', FLAG: 'Building Products & Equipment' }
  // One of them is listed only in Taiwan: a subsector is the same choice in every market.
  const hon = co('2317.TW', { name: 'Hon Hai (Foxconn)', country: 'Taiwan', exchange: 'TWSE', industry: 'Electronic Components' })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies.map((c) => ({ ...c, industry: industry[c.ticker] ?? c.industry })), hon] } }))
  const label = theme.sectors[gains].sub_sector
  await row(page, 'Sector').click()
  const sector = step(page, 'Sector')
  const whole = sector.getByRole('button', { name: label, exact: false }).and(page.locator('.screen__group')).first()
  const inside = sector.getByRole('list', { name: `Subsectors of ${label}` })
  await sector.getByRole('button', { name: `Subsectors of ${label}` }).click()
  await expect(inside.locator('.screen__group')).toHaveText(['✓Electrical Equipment & Parts3', '✓Building Products & Equipment2', '✓Electronic Components1'])
  await inside.getByRole('button', { name: /^✓?\s*Building Products/ }).click()
  await expect(whole).toHaveAttribute('aria-pressed', 'mixed')
  await expect(row(page, 'Sector')).toHaveAccessibleName(/^Sector, 2 of \d subsectors.*: 5 left, 3 removed, incl\. 1 supplier$/)
  await expect(listed(page)).not.toContainText(['DEAR Works'])

  // Kept over a reload, by name.
  await page.reload()
  await expect(row(page, 'Sector')).toHaveAccessibleName(/: 5 left, 3 removed/)
  await row(page, 'Sector').click()
  await expect(sector.getByRole('button', { name: `Subsectors of ${label}` })).toHaveText('2 of 3 subsectors ▸')
  await sector.getByRole('button', { name: `Subsectors of ${label}` }).click()

  // "Only" is that subsector alone, and takes the suppliers out with the rest.
  await inside.getByRole('button', { name: 'Only Electronic Components' }).click()
  await expect(listed(page)).toHaveText(['Hon Hai (Foxconn)'])
  await expect(row(page, 'Suppliers')).toHaveAccessibleName('Suppliers, sell to the likely winners, Left out: 1 left')
  // The whole row again, then its last subsector out: the row is off.
  await whole.click()
  await expect(whole).toHaveAttribute('aria-pressed', 'true')
  for (const name of [/Electrical/, /Building/, /Electronic/]) await inside.locator('.screen__group').filter({ hasText: name }).click()
  await expect(whole).toHaveAttribute('aria-pressed', 'false')
  await whole.click()
  await inside.locator('.screen__group').filter({ hasText: /Building/ }).click()
  const chosen = await row(page, 'Sector').getAttribute('aria-label')
  await panel(page).getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(row(page, 'Sector')).toHaveAccessibleName(/7 left, 1 removed/)
  // A reset by mistake is taken back exactly, also after a reload, and only once.
  await page.reload()
  await panel(page).getByRole('button', { name: 'Undo reset' }).click()
  await expect(row(page, 'Sector')).toHaveAttribute('aria-label', chosen!); expect(chosen).not.toMatch(/7 left, 1 removed/)
  await expect(panel(page).getByRole('button', { name: 'Undo reset' })).toHaveCount(0); await expect(panel(page).getByRole('button', { name: 'Reset', exact: true })).toHaveCount(1)
  // It lasts until something else is changed, and works where the browser keeps nothing. Looking at a level is no change.
  await panel(page).getByRole('button', { name: 'Reset', exact: true }).click()
  await panel(page).getByRole('textbox', { name: 'Return on capital, level' }).click(); await page.keyboard.press('Escape')
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full') }; localStorage.clear() })
  await panel(page).getByRole('button', { name: 'Undo reset' }).click()
  await expect(row(page, 'Sector')).toHaveAttribute('aria-label', chosen!)
  await panel(page).getByRole('button', { name: 'Reset', exact: true }).click()
  await row(page, 'Return on capital').getByRole('switch').or(step(page, 'Return on capital').getByRole('switch')).first().click()
  await expect(panel(page).getByRole('button', { name: 'Undo reset' })).toHaveCount(0)
})

test('a reset can no longer be taken back once a filter was changed in another theme', async ({ page, context }) => {
  await open(page, context)
  await context.route('**/api/swarm/theme-screen?*', (route) => route.fulfill({ json: { ...screen, theme_id: new URL(route.request().url()).searchParams.get('theme') } }))
  const toggle = () => step(page, 'Return on capital').getByRole('switch').click()
  const undo = panel(page).getByRole('button', { name: 'Undo reset' }); const themes = page.locator('.tdesk__item')
  await toggle(); await panel(page).getByRole('button', { name: 'Reset', exact: true }).click()
  await themes.nth(1).click(); await expect(themes.nth(1)).toHaveAttribute('aria-current', 'page'); await expect(row(page, 'Return on capital')).toBeVisible(); await expect(undo).toHaveCount(0)
  await themes.nth(0).click(); await expect(undo).toHaveCount(1)
  await themes.nth(1).click(); await expect(undo).toHaveCount(0); await toggle(); await toggle()
  await themes.nth(0).click(); await expect(themes.nth(0)).toHaveAttribute('aria-current', 'page'); await expect(row(page, 'Return on capital')).toBeVisible(); await expect(undo).toHaveCount(0)
})

test('a filter is added, turned round and removed again', async ({ page, context }) => {
  await open(page, context, () => ({ json: { ...screen, companies: screen.companies.map((c) => (c.ticker === 'BEST' ? { ...c, market_cap_musd: 60_000 } : c)) } }))
  await panel(page).getByRole('button', { name: 'Add a filter' }).click()
  await panel(page).getByRole('button', { name: 'Market value', exact: true }).click()
  await expect(row(page, 'Market value')).toHaveAccessibleName('Market value, at the newest price, $10bn or more: 1 left, 2 removed')
  await expect(listed(page)).toHaveText(['BEST Works'])
  // Its scale runs over several powers of ten, so the slider goes from stop to stop.
  const slider = step(page, 'Market value').getByRole('slider')
  await slider.focus(); await page.keyboard.press('ArrowRight')
  await expect(level(page, 'Market value')).toHaveValue('20')
  await step(page, 'Market value').getByRole('button', { name: 'Market value: at least' }).click()
  await expect(row(page, 'Market value')).toHaveAccessibleName('Market value, at the newest price, $20bn or less: 2 left, 1 removed')
  // Kept over a reload, and one more answer on the card.
  await page.reload()
  await expect(row(page, 'Market value')).toHaveAccessibleName(/\$20bn or less/)
  await panel(page).getByRole('button', { name: /^MINE Works/ }).click()
  await expect(panel(page).locator('.screen__answers dt')).toHaveCount(11)
  await panel(page).getByRole('button', { name: 'Remove the filter Market value' }).click()
  await expect(row(page, 'Market value')).toHaveCount(0)
  await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText('3 companies')
  await expect(panel(page).getByRole('button', { name: 'Reset', exact: true })).toHaveCount(0)
})

test('insiders who bought: a zero is an answer, no report is not', async ({ page, context }) => {
  const trades = { BEST: { bought: 0, sold: 2 }, MINE: null } as Record<string, ScreenCompany['insider_trades']>
  await open(page, context, () => ({ json: { ...screen, companies: screen.companies.map((c) => (c.ticker in trades ? { ...c, insider_trades: trades[c.ticker], ...(trades[c.ticker] ? {} : { sources: { ...c.sources, trades: undefined } }) } : c)) } }))
  await panel(page).getByRole('button', { name: 'Add a filter' }).click()
  await panel(page).getByRole('button', { name: 'Insiders who bought', exact: true }).click()
  await expect(row(page, 'Insiders who bought')).toHaveAccessibleName('Insiders who bought, in a year, 1 or more: 2 left, 1 removed, incl. 1 not known')
  await expect(step(page, 'Insiders who bought').locator('.screen__facts')).toContainText('the year to 30 Sept 2026'); await expect(step(page, 'Insiders who bought').getByRole('button', { name: 'Insiders who bought: at least' })).toHaveCount(0)
  await panel(page).getByRole('button', { name: /^MINE Works/ }).click()
  await expect(panel(page).locator('.screen__answers > div').last()).toContainText('No number yet')
})

test('sectors and second-order suppliers are switched by group', async ({ page, context }) => {
  await open(page, context)
  await row(page, 'Sector').click()
  const losing = step(page, 'Sector').locator('.screen__group').filter({ hasText: theme.sectors[loses].sub_sector })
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
  await expect(answers).toContainText('Contracted sales still to come, all years ahead: $3.0bn, +50% in a year (30 Sept 2026)')
  await expect(answers.getByRole('link', { name: 'Filing ↗' }).last()).toHaveAttribute('href', '/api/screener/filing/1/0000000001-26-000002')
  await expect(answers).toContainText('No number yet') // capacity: no filing and no news
  await row(page, 'Bad governance news').click()
  await panel(page).getByRole('button', { name: 'Removed', exact: true }).click()
  await panel(page).getByRole('button', { name: /^FLAG Works/ }).click()
  await expect(answers.getByRole('link', { name: /Auditor resigns/ })).toHaveAttribute('href', flag.url)
})

test('every company says what ties it to the theme, and nobody unchecked reads as checked', async ({ page, context }) => {
  const shown: ScreenLink = { kind: 'page', says: 'It makes transformers for power grids.', gap: 'How much of its sales they are.', url: 'https://example.com/grid', publisher: 'PAGE Works', by: 'company', published: '2026-10-28', opened: '2026-12-30' }
  const links: Record<string, { groups?: number[]; links: ScreenCompany['links'] }> = {
    BEST: { links: { [gains]: { kind: 'named', says: 'Cited for faster work with AI.', source_refs: ['capital-group'], also: shown } } }, LOWR: { links: { [gains]: shown } },
    GAPS: { links: { [gains]: { ...shown, kind: 'part', by: 'press', publisher: 'Example Times', published: null } } }, DEAR: { groups: [gains, loses], links: { [gains]: { kind: 'industry', industry: 'Airlines', condition: 'debt to equity of 2 or more' }, [loses]: shown } },
    FLAG: { links: { [gains]: { kind: 'unchecked', industry: 'Steel' } } }, MINE: { links: { [supplier]: { kind: 'unchecked' } } }, LOSE: { links: { [loses]: { kind: 'a newer kind' } as unknown as ScreenLink } } }
  let companies = screen.companies.map((c) => ({ ...c, ...links[c.ticker] }))
  await open(page, context, () => ({ json: { ...screen, companies } }))
  const co = (ticker: string) => panel(page).locator('.screen__co').filter({ hasText: `${ticker} Works` })
  const tag = (ticker: string) => co(ticker).locator('.screen__cotop .screen__link')

  // One more row after the suppliers, two lines high like the others. It removes nobody and says how many are open.
  await expect(panel(page).getByRole('list', { name: 'Which companies' }).locator('.screen__name')).toHaveText([/^Market/, /^Sector/, /^Suppliers/, 'Link to the themewhy each company is here'])
  await expect(row(page, 'Link to the theme')).toHaveAccessibleName('Link to the theme, why each company is here, All: 6 left, incl. 2 not checked')
  const heights = await Promise.all(['Suppliers', 'Link to the theme'].map(async (name) => (await step(page, name).locator('.screen__row').boundingBox())!.height))
  expect(heights[1]).toBe(heights[0])

  // One tag each: the strongest link in the rows that are ticked. DEAR's page is about the losing row, which is not.
  await row(page, 'Link to the theme').click()
  await expect(tag('BEST')).toHaveText('Named by a source'); await expect(tag('LOWR')).toHaveText('Shown on a page'); await expect(tag('GAPS')).toHaveText('Partly shown')
  await expect(tag('DEAR')).toHaveText('Whole industry'); await expect(tag('FLAG')).toHaveText('Not checked'); await expect(tag('MINE')).toHaveText('Not checked')
  const kinds = step(page, 'Link to the theme').locator('.screen__group')
  await expect(kinds).toHaveText(['✓Named by a source1', '✓Shown on a page1', '✓Partly shown1', '✓Whole industry1', '✓Not checked2'])
  await kinds.last().click()
  await expect(kinds.last()).toHaveAttribute('aria-pressed', 'false')
  await expect(row(page, 'Link to the theme')).toHaveAccessibleName('Link to the theme, why each company is here, 4 of 5: 4 left, 2 removed, 2 not checked left out')
  await panel(page).getByRole('button', { name: 'Removed', exact: true }).click()
  await expect(listed(page)).toHaveText(['MINE Works', 'FLAG Works'])
  // Kept over a reload, and put back by the reset.
  await page.reload()
  await expect(row(page, 'Link to the theme')).toHaveAccessibleName(/4 of 5: 4 left/)
  await panel(page).getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(row(page, 'Link to the theme')).toHaveAccessibleName(/All: 6 left/)

  // The card: a reason for every row it is in, the evidence with whose claim it is and its date, and what it does not show.
  await row(page, 'Link to the theme').click()
  const why = (ticker: string) => co(ticker).getByRole('list', { name: 'Link to the theme' })
  await co('BEST').getByRole('button').first().click()
  await expect(why('BEST')).toContainText('Named by Capital Group: Cited for faster work with AI.')
  await expect(why('BEST')).toContainText('Company’s own claim, PAGE Works, 28 Oct 2026')
  await co('LOWR').getByRole('button').first().click()
  await expect(why('LOWR').locator('p')).toHaveText(['It makes transformers for power grids.', 'Company’s own claim, PAGE Works, 28 Oct 2026 Open the page ↗', 'Does not show: How much of its sales they are.'])
  await expect(why('LOWR').getByRole('link')).toHaveAttribute('href', 'https://example.com/grid')
  await co('GAPS').getByRole('button').first().click()
  await expect(why('GAPS')).toContainText('Press, Example Times, no date on the page')
  await co('DEAR').getByRole('button').first().click()
  await expect(why('DEAR').getByRole('listitem')).toHaveCount(2)
  await expect(why('DEAR')).toContainText('In this theme because its whole industry is: Airlines, for companies with debt to equity of 2 or more. Not checked one by one.')
  await co('FLAG').getByRole('button').first().click()
  await expect(why('FLAG').locator('p')).toHaveText(['Nobody has checked this one yet. It is here through its industry: Steel.'])

  // With the losing side ticked DEAR has a page. A kind this page does not know is a gap, and takes nothing away.
  await row(page, 'Sector').click()
  await step(page, 'Sector').getByRole('checkbox', { name: 'Likely to lose' }).click()
  await expect(tag('DEAR')).toHaveText('Shown on a page'); await expect(tag('LOSE')).toHaveText('Not checked')

  // In full screen it is a column, and the file has it with the page behind it.
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  await expect(panel(page).getByRole('columnheader', { name: 'Link to the theme' })).toBeVisible()
  await expect(panel(page).locator('tbody tr').filter({ hasText: 'DEAR Works' }).locator('.screen__link')).toHaveText('Shown on a page')
  const [file] = await Promise.all([page.waitForEvent('download'), panel(page).getByRole('button', { name: 'Download' }).click()])
  expect(fs.readFileSync((await file.path())!, 'utf8')).toMatch(/Where in the theme,Link to the theme,Evidence link,[\s\S]*,Shown on a page,https:\/\/example\.com\/grid,/)

  // An older engine says nothing about links: no step, no tag, no column, and the card names the rows as before.
  companies = screen.companies
  await page.reload()
  await expect(listed(page).first()).toBeVisible()
  await expect(row(page, 'Link to the theme')).toHaveCount(0); await expect(panel(page).locator('.screen__link')).toHaveCount(0)
  await co('BEST').getByRole('button').first().click()
  await expect(co('BEST').locator('.screen__where')).toContainText(theme.sectors[gains].sub_sector); await expect(co('BEST').locator('.screen__why')).toHaveCount(0)
})

test('a company listed only in Taiwan shows what its exchange publishes, and leaves the rest open', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z')
  const twse = (at: string) => ({ from: 'twse' as const, at })
  const hon = co('2317.TW', { name: 'Hon Hai (Foxconn)', country: 'Taiwan', exchange: 'TWSE', industry: 'Electronic Components', filing: null, market_cap_musd: 97_560, sales_musd: null, return_pct: 19.3, gross_margin_pct: 6.1, sales_rank: null, sales_share_pct: null, industry_size: null,
    forward_pe: null, trailing_pe: 13.49, pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: 41.4, sales_growth_5y_pct: null, insider_own_pct: null, insider_trades: null, institutions_own_pct: null, price_change_1y_pct: null, more: null, in_news: false, contracts: null, guidance: null, red_flags: null, legal: null, capacity: null,
    sources: { size: twse('2026-12-29'), return: twse('2026-09-30'), margin: twse('2026-09-30'), earnings: twse('2026-12-28'), growth: twse('2026-11-30') } })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, hon] } }))
  await expect(panel(page).locator('.screen__scope')).toHaveText('Over $2bn')
  await row(page, 'Market').click()
  const facts = step(page, 'Market').locator('.screen__facts')
  await expect(facts).toContainText('Companies over $2bn: US-listed 7 · Taiwan 167'); await expect(facts).toContainText('MissingEurope is being read now: fund reports, 2 of 3. Nobody listed only there is in the funnel')
  await expect(facts).toContainText('in the US 7 · only in Taiwan 1')
  await step(page, 'Market').getByRole('button', { name: /^Taiwan/ }).click()
  await panel(page).getByRole('button', { name: /^Hon Hai/ }).click()
  const answers = panel(page).locator('.screen__answers > div')
  await expect(answers.first()).toContainText('19% return on capital, 6.1% gross margin Taiwan Stock Exchange, 30 Sept')
  await expect(answers.nth(2)).toContainText('13.5× last year’s earnings Taiwan Stock Exchange, 28 Dec')
  await expect(answers.nth(4)).toContainText('Sales January to November 2026 +41% on a year ago Taiwan Stock Exchange, 30 Nov')
  await expect(answers.nth(5)).toContainText('No number yet'); await expect(answers.nth(6)).toContainText('No news could be matched to it')
  await expect(panel(page).getByRole('link', { name: /Google Finance/ })).toHaveAttribute('href', 'https://www.google.com/finance/quote/2317:TPE')
  await panel(page).getByRole('button', { name: /^Data/ }).click()
  await panel(page).getByRole('button', { name: /^Size:/ }).click()
  await expect(panel(page).locator('.screen__sources li')).toHaveText(['Hon Hai (Foxconn) 2317.TW$98bn Taiwan Stock Exchange, 29 Dec'])
})

test('a European company shows its yearly report and opens it', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z')
  const annual = { from: 'annual' as const, at: '2025-12-31' }; const url = 'https://filings.xbrl.org/969500A1YF1XUYYXS284/2025-12-31/ESEF/FR/0/viewer.html'
  const su = co('SU.PA', { name: 'Schneider Electric', country: 'France', exchange: 'Euronext Paris', industry: 'Specialty Industrial Machinery', filing: { end: '2025-12-31', url }, market_cap_musd: 151_250, sales_musd: 44_000, return_pct: 10, gross_margin_pct: 42.5, forward_pe: null, trailing_pe: 28.65,
    pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: 5.3, sales_growth_5y_pct: null, insider_own_pct: null, insider_trades: null, institutions_own_pct: null, price_change_1y_pct: null, contracts: null, guidance: null, red_flags: null, capacity: null,
    sources: { size: { from: 'closes' as const, at: '2026-12-14' }, sales: annual, return: annual, margin: annual, earnings: annual, growth: annual } })
  await open(page, context, () => ({ json: { ...screen, scope: { ...screen.scope, home: [{ market: 'Taiwan', companies: 167 }, { market: 'Europe', companies: 301, reading: { step: null, failed: true, retry_at: '2026-12-30T18:40:00Z' } }] }, companies: [...screen.companies, su] } }))
  await row(page, 'Market').click()
  await expect(step(page, 'Market').locator('.screen__facts')).toContainText(/Europe 301 so farMissingEurope could not be read in full, next try at \d/)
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

test('a company shows its newest share price, who gives it, and where it is an old one', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z')
  const of = (from: 'cnbc' | 'yahoo' | 'closes', at: string, more = {}) => ({ value: 129.4, at, from, close: true as const, ...more })
  const priced: Record<string, Partial<ScreenCompany>> = {
    BEST: { share_price: of('cnbc', '2026-12-29T21:00:00.000Z'), sources: { ...BOTH, size: { from: 'cnbc', at: '2026-12-29', agrees: true, other: 8100, other_at: '2026-12-29', other_from: 'yahoo' } } },
    LOWR: { share_price: of('closes', '2026-12-10') }, DEAR: { share_price: null }, FLAG: { share_price: of('cnbc', '2026-12-29T21:00:00.000Z', { other: { value: 141, from: 'yahoo' } }) },
  }
  await open(page, context, () => ({ json: { ...screen, companies: screen.companies.map((c) => ({ ...c, share_price: of('yahoo', '2026-12-29T21:00:00.000Z'), ...priced[c.ticker] })) } }))
  await expect(panel(page).locator('.screen__stopped')).toHaveText('1 of 6 US share prices is two to six weeks old, from the SEC’s files: CNBC and Yahoo gave none for it.')
  await row(page, 'Market').click()
  const card = async (name: string) => { const button = panel(page).getByRole('button', { name: new RegExp(`^${name}`) }); await button.click(); return panel(page).locator('.screen__price') }
  await expect(await card('BEST')).toHaveText('$129.40 CNBC, close of 29 Dec 2026'); await card('BEST')
  await expect(await card('FLAG')).toHaveText('$129.40 CNBC, close of 29 Dec 2026 Yahoo shows $141.00'); await card('FLAG')
  await expect(await card('LOWR')).toHaveText('$129.40 SEC prices, close of 10 Dec 2026. No newer price'); await card('LOWR')
  await expect(await card('DEAR')).toHaveCount(0)
  await panel(page).getByRole('button', { name: /^Data/ }).click(); await panel(page).getByRole('button', { name: /^Size:/ }).click()
  await expect(panel(page).locator('.screen__sources li').filter({ hasText: 'BEST' })).toHaveText(/\$8\.0bn CNBC, 29 Dec.*\$8\.1bn Yahoo/)
})

test('a source that may not be read any more is said to be so', async ({ page, context }) => {
  const body = { ...screen, scope: { ...screen.scope, stopped: true }, groups: screen.groups.map((g, i) => (i ? g : { ...g, not_known: 'US-listed companies not known: no debt figure' })) }
  await open(page, context, () => ({ json: body }))
  await expect(panel(page).locator('.screen__stopped')).toHaveText('The list of US companies and their industries is the last one read from Finviz, on 30 Dec.')
  await expect(panel(page).getByRole('button', { name: 'Data', exact: true })).toBeVisible()
  // Nobody has a price now, so nobody is dropped or passed on one: all are counted as not known.
  await open(page, context, () => ({ json: { ...body, companies: body.companies.map((c) => ({ ...c, forward_pe: null, trailing_pe: null, loss_making: false, more: null, sources: {} })) } }))
  await expect(row(page, 'Price to earnings')).toHaveAccessibleName(/5 left, incl\. 5 not known/)
  await row(page, 'Price to earnings').click(); await expect(step(page, 'Price to earnings').locator('.screen__facts')).toContainText('at the newest share price from CNBC or Yahoo. Where neither has one, at the SEC’s, which is two to six weeks old')
  // A row that turns on such a number says so, also where it still has companies from elsewhere.
  await row(page, 'Sector').click(); await expect(step(page, 'Sector')).toContainText('US-listed companies not known: no debt figure')
  // An added filter whose empty numbers used to be an answer leaves nobody out now.
  // What no free source gives cannot be added, and says why.
  await panel(page).getByRole('button', { name: 'Add a filter' }).click()
  const short = panel(page).getByRole('button', { name: 'Short interest' }); await expect(short).toBeDisabled(); await expect(short).toHaveAttribute('title', /no other free source/)
  await panel(page).getByRole('button', { name: 'Dividend yield' }).click()
  await expect(row(page, 'Dividend yield')).toHaveAccessibleName(/: (\d) left, incl\. \1 not known/)
  // The same filter kept from before the source closed: let go once, and what the reader chooses after that stands.
  await page.evaluate(() => { const key = 'screening.framework.screener'; const kept = JSON.parse(localStorage.getItem(key)!); localStorage.setItem(key, JSON.stringify({ ...kept, knownOnly: ['dividend'] })); localStorage.removeItem(`${key}.strict`) })
  const nobody = () => ({ json: { ...body, companies: body.companies.map((c) => ({ ...c, more: null })) } })
  await open(page, context, nobody); await expect(row(page, 'Dividend yield')).toHaveAccessibleName(/incl\. \d not known/)
  await page.evaluate(() => { const key = 'screening.framework.screener'; localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), knownOnly: ['dividend'] })) })
  await open(page, context, nobody); await expect(row(page, 'Dividend yield')).toHaveAccessibleName(/: 0 left/)
  // Once the list comes from the SEC's files, only what still leans on the last one is told.
  await open(page, context, () => ({ json: { ...body, scope: { ...body.scope, oldest: null, newest: null, listed: { at: '2026-12-30T08:00:00Z', no_industry: 41, carried: 212 } } } }))
  await expect(panel(page).locator('.screen__stopped')).toHaveText('212 US companies are listed, or put in their industry, by Finviz’s last list, because the SEC’s files leave that open.')
  await row(page, 'Market').click(); await expect(step(page, 'Market')).toContainText('41 US companies whose industry the SEC’s files leave open. They are in no sector')
  await open(page, context, () => ({ json: screen }))
  await expect(panel(page).locator('.screen__scope')).toBeVisible(); await expect(panel(page).locator('.screen__stopped')).toHaveCount(0)
})

test('a return that starts in the yearly report links to both filings, and another source has its own line', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z')
  const url = (n: string) => `https://www.sec.gov/Archives/edgar/data/1164727/00011647272600${n}/0001164727-26-00${n}-index.htm`
  const mine = co('NEWM', { return_pct: 22.7, gross_margin_pct: 55, sources: { return: { from: 'filing', at: '2026-09-30' }, margin: { from: 'annual', at: '2025-12-31' } },
    filing: { end: '2026-09-30', url: url('0090'), return_of: { income: 9240e6, equity: 35675e6, debt: 5087e6, year: { end: '2025-12-31', url: url('0012') } } } })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, mine] } }))
  await panel(page).getByRole('button', { name: /^NEWM Works/ }).click()
  const moat = panel(page).locator('.screen__answers > div').first()
  await expect(moat).toContainText('23% return on capital (to 30 Sept 2026): net income $9.2bn ÷ (equity $35.7bn + long-term debt $5.1bn)')
  await expect(moat.getByRole('link')).toHaveText(['Filing ↗', 'Year to 31 Dec 2025 ↗'])
  await expect(moat.getByRole('link').last()).toHaveAttribute('href', '/api/screener/filing/1164727/0001164727-26-000012')
  await expect(moat.locator('dd > div')).toHaveText('55% gross margin Yearly report to 31 Dec 2025')
})

test('two sources that disagree give no pass, and the Data view shows both numbers', async ({ page, context }) => {
  await page.clock.setFixedTime('2026-12-30T12:00:00Z') // how old a number is depends on the day
  const apart = co('SPLT', { return_pct: 22, sources: { ...BOTH, return: { from: 'filing', at: '2026-09-30', agrees: false, other: 8, other_at: '2026-12-30' } } })
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, apart] } }))
  await expect(row(page, 'Return on capital')).toHaveAccessibleName('Return on capital, Moat · past 12 months, 15% or more: 6 left, 1 removed, incl. 2 not known')
  await panel(page).getByRole('button', { name: /^SPLT Works/ }).click()
  const moat = panel(page).locator('.screen__answers > div').first()
  await expect(moat).toContainText('22% return on capital (to 30 Sept 2026, Finviz says 8%), 40% gross margin')
  await expect(moat.getByLabel('mixed')).toBeVisible()
  await expect(panel(page).locator('.screen__answers > div').nth(2)).toContainText('18× next year’s earnings Finviz, read 30 Dec')

  const data = panel(page).getByRole('button', { name: /^Data/ })
  await data.click()
  await expect(panel(page).locator('.screen__check')).toHaveCount(9)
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
  await panel(page).getByRole('button', { name: 'Insider buying: One source 8' }).click()
  await expect(rows.first()).toHaveText(/3 bought Insider reports, 30 Sept$/)
  await panel(page).getByRole('button', { name: /^Return:/ }).click()
  await data.click()
  await expect(row(page, 'Return on capital')).toBeVisible()
})

test('what is known only between two bounds counts where it decides, and says why', async ({ page, context }) => {
  const report = { end: '2026-10-31', url: 'https://www.sec.gov/Archives/edgar/data/3/4/' }; const gone = { return_pct: null, sources: { ...BOTH, return: undefined }, filing: report }
  await open(page, context, () => ({ json: { ...screen, companies: [co('BEST'), co('MOST', { ...gone, return_most: 8.4 }), co('OPEN', { ...gone, return_most: 31, sales_rank: null, sales_place: [2, 7] }), co('OLDE', { ...gone, filing: null, old_filing: { end: '2025-12-31', url: report.url }, sales_growth_pct: null, sales_rank: null, sources: {} }), co('YEAR', { filing: { ...report, yearly: true } })] } }))
  await expect(row(page, 'Return on capital')).toHaveAccessibleName('Return on capital, Moat · past 12 months or last full year, 15% or more: 4 left, 1 removed, incl. 2 not known')
  await row(page, 'Return on capital').click()
  await expect(step(page, 'Return on capital').locator('.screen__facts')).toContainText('Too old to use: 1, oldest accounts to 31 Dec 2025')
  await panel(page).getByRole('button', { name: 'Removed', exact: true }).click()
  await listed(page).filter({ hasText: 'MOST Works' }).click()
  const answer = (name: string) => panel(page).locator('.screen__answers > div').filter({ hasText: name })
  await expect(answer('Return on capital')).toContainText('At most 8.4% (to 31 Oct 2026): its filing does not show its long-term debt, which can only lower the return Filing')
  await panel(page).getByRole('button', { name: 'Left', exact: true }).click()
  await listed(page).filter({ hasText: 'OPEN Works' }).click()
  await expect(answer('Sales rank in industry')).toContainText('Between #2 and #7 of 24 by sales: 5 of the others have no sales figure')
  await listed(page).filter({ hasText: 'OLDE Works' }).click()
  await expect(answer('Sales growth')).toContainText('Too old to use: accounts to 31 Dec 2025 Filing')
})

test('unticking a row says who stays through another one', async ({ page, context }) => {
  await open(page, context, () => ({ json: { ...screen, companies: [...screen.companies, co('BOTH', { groups: [gains, supplier] })] } }))
  await row(page, 'Sector').click()
  const line = step(page, 'Sector').locator('.screen__group').filter({ hasText: theme.sectors[gains].sub_sector }).first()
  await expect(line).not.toContainText('still in'); await line.click()
  await expect(line).toContainText('1 still in through another row'); await expect(listed(page)).toHaveText(['MINE Works', 'BOTH Works'], { useInnerText: true })
})

test('a search in full screen says which filter took a company of the theme out', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  const gone = panel(page).locator('.screen__gone'); await expect(gone).toHaveCount(0)
  await panel(page).getByRole('searchbox').fill('lowr')
  await expect(panel(page).locator('.screen__none')).toHaveText('No company matches the search.'); await expect(gone.getByRole('listitem')).toHaveText(['LOWR Works LOWRReturn on capital'])
  await gone.getByRole('button', { name: 'Return on capital' }).click()
  await expect(panel(page).locator('.screen__listhead h3')).toHaveText('1 company removed by Return on capital'); await expect(panel(page).locator('tbody th button')).toHaveText(['LOWR Works'])
  await panel(page).getByRole('searchbox').fill('zzz'); await expect(panel(page).locator('.screen__none')).toHaveText('No company matches the search.'); await expect(gone).toHaveCount(0)
  await row(page, 'Return on capital').click(); await expect(panel(page).locator('.screen__none')).toHaveText(['No company matches the search.', 'It is not in this theme.'])
})

test('full screen: a table to sort, search and download; Escape goes back', async ({ page, context }) => {
  await open(page, context)
  await panel(page).getByRole('button', { name: 'Full screen' }).click()
  const box = (await panel(page).boundingBox())!
  expect(box.x).toBe(0); expect(box.width).toBe(1600)
  await row(page, 'Market').click()
  const names = panel(page).locator('tbody th button')
  await expect(names).toHaveCount(7)
  await panel(page).getByRole('button', { name: 'Price to earnings', exact: true }).click()
  await expect(panel(page).getByRole('columnheader', { name: /Price to earnings/ })).toHaveAttribute('aria-sort', 'ascending')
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
  const tab = page.getByRole('button', { name: 'Open Screening, 2 pass, 1 not known' })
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
  await expect(panel(page).getByRole('alert')).toContainText('The companies could not be loaded. The server answered with an error (500). Trying again by itself.')
  // It comes back by itself, or at once by a click.
  answer = { json: screen }
  await expect(row(page, 'Return on capital')).toBeVisible({ timeout: 10_000 })
  answer = { json: { state: 'invalid', errors: ['x'] } }
  await page.reload()
  await expect(panel(page).getByRole('alert')).toContainText('The list of companies has a mistake in it')
  answer = { json: { state: 'unmapped' } }
  await panel(page).getByRole('button', { name: 'Try now' }).click()
  await expect(panel(page).getByRole('status')).toHaveText('No companies are linked to this theme yet.')
  for (const absent of [{ status: 404, json: { error: 'x' } }, { json: { state: 'ok', companies: 'x' } }]) {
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
  await expect(panel(page).locator('.screen__answers')).not.toContainText('Contracted sales')
  answer = { json: screen }
  await page.clock.fastForward(15_000)
  await expect(panel(page).locator('.screen__answers')).toContainText('all years ahead: $3.0bn') // the open company stays open
  // With everything in, once every ten minutes; and a refresh that fails leaves the dated numbers on screen.
  const settled = asked
  await page.clock.fastForward(5 * 60_000)
  expect(asked).toBe(settled)
  await context.route('**/api/swarm/theme-screen?*', (route) => { asked++; return route.fulfill({ status: 500, json: { error: 'x' } }) })
  await page.clock.fastForward(5 * 60_000)
  await expect.poll(() => asked).toBeGreaterThan(settled)
  await expect(row(page, 'Return on capital')).toBeVisible()
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
})

test('the sources of the numbers stand in the Data view, and in its place while there are no companies', async ({ page, context }) => {
  const day = { last_try: '2026-12-30T06:00:00Z', last_success: '2026-12-30T06:00:00Z' }
  const rows: SourceStatusRow[] = [
    { id: 'filing-facts:accounts', name: 'US quarterly and yearly reports (SEC)', url: 'https://www.sec.gov/a', state: 'current', companies: 5412, data_as_of: '2026-11-30', next_run: '2026-12-31T06:00:00Z', ...day },
    { id: 'sec-market:prices', name: 'US share prices (SEC)', url: 'https://www.sec.gov/b', state: 'current', companies: 6120, data_as_of: '2026-12-14', next_run: '2027-01-06T06:00:00Z', ...day },
    { id: 'sec-companies:list', name: 'US company list, countries and industries (SEC)', url: 'https://www.sec.gov/c', state: 'running', reason: 'Filers, file 2 of 5.', last_try: '2026-12-30T06:00:00Z' },
    { id: 'europe-facts:reports', name: 'Europe: yearly reports (filings.xbrl.org)', url: 'https://filings.xbrl.org', state: 'part', reason: '3 of 87 yearly reports not read. Not in the screen: no price 10, no yearly report 6.', companies: 71, of: 87, data_as_of: '2026-06-30', next_run: '2026-12-30T12:10:00Z', ...day },
    { id: 'finviz', name: 'Finviz', state: 'not_used', reason: 'Its rules bar programs.' },
  ]
  let sent: unknown[] = [...rows, { id: 'new', name: 'Newer', state: 'unheard of' }]
  await context.route('**/api/swarm/theme-screen/sources?*', (route) => route.fulfill({ json: { rows: sent } }))
  let answer: unknown = { state: 'loading' }
  await open(page, context, () => ({ json: answer }))
  // Nothing to filter yet: the list says who is being read. A state this page does not know is no row.
  const table = panel(page).getByRole('table', { name: 'Where the company numbers come from' })
  await expect(panel(page).locator('.hype__fold summary')).toHaveText('Sources (5), 1 being read, 1 not complete')
  await expect(table.getByRole('row')).toHaveCount(6)
  await expect(table.getByRole('row', { name: /company list/ })).toContainText('Reading now. Filers, file 2 of 5.')
  answer = screen; await page.reload()
  await expect(row(page, 'Return on capital')).toBeVisible(); await expect(table).toHaveCount(0)
  await panel(page).getByRole('button', { name: /^Data/ }).click()
  await expect(table).toBeHidden()
  await panel(page).locator('.hype__fold summary').click()
  await expect(table.getByRole('columnheader')).toHaveText(['Source', 'State', 'Companies', 'Data as of', 'Last tried', 'Last worked', 'Next run'])
  await expect(table.getByRole('row', { name: /share prices/ }).getByRole('cell')).toHaveText(['Up to date', '6,120', '14 Dec 2026', /./, /./, '6 Jan 2027'])
  await expect(table.getByRole('row', { name: /yearly reports \(filings/ })).toContainText('Read in part. 3 of 87 yearly reports not read. Not in the screen: no price 10, no yearly report 6.71 of 87')
  await expect(table.getByRole('row', { name: /^Finviz/ })).toContainText('Looked at, not used. Its rules bar programs.–')
  // The checks below it can still be reached.
  await expect(panel(page).getByRole('list', { name: 'Where each number comes from' })).toBeInViewport()
  sent = []; await page.reload(); await panel(page).getByRole('button', { name: /^Data/ }).click()
  await expect(panel(page).getByRole('list', { name: 'Where each number comes from' })).toBeVisible(); await expect(panel(page).locator('.hype__fold')).toHaveCount(0)
})

const PAGE = { url: 'https://example.com/guide', publisher: 'BEST, price rules', published: '2026-05-07', opened: '2026-12-31', place: 'p.3' }
const IMPACT: ScreenImpact = {
  state: 'ok',
  driver: { name: 'Brent crude oil', unit: '$ a barrel', period: '2027 average', direction: 'down', low: 77, high: 85, agree: [{ name: 'ING', value: 77, url: 'https://example.com/ing', published: '2026-12-11', via: 'Bloomberg Línea, in Spanish' }, { name: 'EIA', value: 85, published: '2026-12-07' }], against: [{ name: 'IATA (airline budget)', value: 102 }],
    now: { value: 90.8, at: '2026-12-24', name: 'Wire', url: 'https://example.com/now' }, past: { value: 86.3, from: '2025-10-01', to: '2026-09-30', pages: [{ period: 'Q4 2025', value: 63.73, page: PAGE }] } },
  companies: { BEST: { metric: 'Earnings', basis: 'after_tax', currency: 'USD', rule: { price: 'liquids price', unit: '$ a barrel', per: 1, used: 13.8, written: { low: 60, high: 70 }, at: { low: 77, high: 90.8 }, stretched: true }, year: '2026', old: 'A newer one does not open', says: 'A change of $1 a barrel is worth about $600 million a year.', gap: 'A large move can be worth more or less for each dollar.', page: PAGE, assumes: 'It moves by the same dollars as Brent',
    past: { low: -5580, high: -780 }, now: { low: -8280, high: -3480 }, past_of: { low_pct: -28.1, high_pct: -3.9, income_m: 19_850, end: '2026-09-30', url: 'https://www.sec.gov/x' } } },
  looked: { MINE: { why: 'Its outlook gives no effect of a price change', page: PAGE } },
}
const FILINGS = { sources: { ...BOTH, sales: FILED, margin: FILED }, more: { from: 'filing' as const, at: '2026-09-30', values: { operating_margin: 18 } } }

test('what a theme would do to a company’s numbers is a range with its base, its rule and what is not in it', async ({ page, context }) => {
  let impact: unknown = IMPACT
  await open(page, context, () => ({ json: { ...screen, impact, companies: screen.companies.map((c) => (c.ticker === 'GAPS' ? c : { ...c, ...FILINGS })) } }))
  // One row for the theme, which removes nobody.
  const head = panel(page).getByRole('button', { name: /^If it plays out/ })
  await expect(head).toHaveText('If it plays outBrent crude oil at $77 to $85 a barrel1 company')
  await head.click()
  await expect(panel(page).locator('.timpact__worked .screen__facts')).toHaveText(/^2027 average\$77 ING ↗ 11 Dec 2026, via Bloomberg Línea\$85 EIA 7 Dec 2026Disagrees\$102 IATA \(airline budget\) no dateLatest price\$90.8 a barrel, 24 Dec Wire ↗Past year\$86.3 a barrel on average\s+Q4 2025 ↗ BEST, price rules, p.3, 7 May 2026$/)
  await expect(panel(page).getByRole('list', { name: 'Companies with a number' }).getByRole('listitem')).toHaveText(['BEST Works Earnings, after tax, a year, all else held still Rule, 7 May 2026 ↗−$5.6bn to −$780m against the past year−$8.3bn to −$3.5bn against the latest priceStand-inStretchedOld rule'])
  await expect(panel(page).locator('.timpact__worked h4')).toHaveText('Companies with a number a sum, not a forecast')
  await head.click()
  const card = async (name: string) => { await panel(page).locator('.screen__cobtn', { hasText: `${name} Works` }).click(); return panel(page).getByRole('region', { name: 'If the theme plays out' }) }
  let shown = await card('BEST')
  await expect(shown.getByRole('heading')).toHaveText('If the theme plays outa sum, not a forecast')
  await expect(shown.locator('dt')).toHaveText(['Price', 'Earnings, after tax', 'Stand-in', 'Stretched', 'Old rule', 'Rule', 'Held still', 'Not in it', /^Sales/])
  await expect(shown.locator('dd').nth(0)).toHaveText('Brent crude oil at $77 to $85 a barrel 2027 average, 2 of 3 forecasts')
  await expect(shown.locator('dd').nth(1)).toHaveText('Against the past year −$5.6bn to −$780m $86.3 a barrel on average, Oct 2025 to Sept 2026 · −28% to −4% of net income, year to 30 Sept 2026Against the latest price −$8.3bn to −$3.5bn $90.8 a barrel on 24 Dec, held for a year')
  await expect(shown.getByRole('link', { name: 'BEST, price rules, p.3, 7 May 2026 ↗' })).toHaveAttribute('href', PAGE.url)
  await expect(shown.locator('.timpact__flag dd')).toHaveText(['The rule is for liquids price. Assumed: It moves by the same dollars as Brent', 'Written for $60 to $70 a barrel, used at $77 to $90.8 a barrel', 'A newer one does not open'])
  await expect(shown.locator('dd').nth(5)).toContainText('2026 rule for $1 a barrel, used for up to $13.8')
  // His own number: 10% of $2.0bn, at an 18% operating and a 40% gross margin. A word that is no number changes nothing.
  const sales = shown.getByRole('textbox', { name: 'Your change in sales, in percent' })
  await expect(shown.locator('dd').last()).toContainText('Operating profit +$36m to +$80m +10% to +22% · your number, not the theme’s')
  await sales.fill('-20'); await expect(shown.locator('dd').last()).toContainText('−$160m to −$72m −44% to −20%')
  await sales.fill('lots'); await expect(shown.locator('dd').last()).toContainText('−$160m to −$72m'); await sales.blur(); await expect(sales).toHaveValue('-20')
  // Looked at without a rule, and nobody looked: both are gaps, and they do not say the same.
  shown = await card('MINE'); await expect(shown.locator('dd').first()).toHaveText('Not estimated Its outlook gives no effect of a price change Page ↗')
  shown = await card('GAPS'); await expect(shown.locator('dd')).toHaveText(['Not estimated Nobody has looked yet for its rule on Brent crude oil'])
  // What a company expects for itself is a size beside the change. The change is from the latest price, and nothing says otherwise.
  impact = { ...IMPACT, companies: { BEST: { ...(IMPACT as Extract<ScreenImpact, { state: 'ok' }>).companies.BEST, past: undefined, past_of: undefined, now: { low: 132, high: 313 }, now_of: { low_pct: 3.9, high_pct: 9.3, value_m: 3365, period: '2027' } } } }; await page.reload()
  shown = await card('BEST')
  await expect(shown.locator('dd').nth(1)).toHaveText('Against the latest price +$132m to +$313m $90.8 a barrel on 24 Dec, held for a year · +4% to +9% of the $3.4bn it expects for 2027')
  // A theme without a price says so, and an older engine or an unknown shape shows nothing and keeps the screen.
  impact = { state: 'none', why: 'No price or rate behind this theme has been worked out' }; await page.reload()
  await expect(head).toHaveText('If it plays outNot estimatednot a filter'); await head.click(); await expect(panel(page).locator('.timpact__none')).toHaveText('No price or rate behind this theme has been worked out. ')
  impact = { state: 'ok', driver: {} }; await page.reload(); await expect(listed(page).first()).toBeVisible(); await expect(head).toHaveCount(0)
})
