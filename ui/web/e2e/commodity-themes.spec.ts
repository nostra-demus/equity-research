import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseThemeBoard, parseTrustedSources, themeTally, type ThemeBoard } from '../../shared/theme-board'
import { companyReach } from '../src/lib/leadingCompanies'
import { formatPrice } from '../src/lib/priceOutlook'

// The commodity themes board inside the wire surface, in a real browser, against its frozen fixture. It is the
// second kind of board: a price outlook where the Screener's has the hype cycle, and the leading listed
// companies where the Screener's names only what a source names. No engine and no network.

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const rawBoard = readJson('frameworks/commodity/fixtures/theme_board.json')
const parsed = parseThemeBoard(rawBoard)
if (!parsed.ok) throw new Error(`fixture board is invalid: ${parsed.errors.join('; ')}`)
const board: ThemeBoard = parsed.board
const trusted = parseTrustedSources(readJson('frameworks/commodity/theme_sources.json'))
const okRead = { state: 'ok', board: rawBoard, trusted, refresh_command: '/commodity:themes' }
const priced = board.themes.filter((t) => t.price_outlook)
const forecasts = priced.flatMap((t) => t.price_outlook!.flatMap((p) => p.forecasts))

async function openDesk(page: Page, context: BrowserContext) {
  await context.route('**/api/**', (route) => (route.request().url().includes('/api/swarm/theme-board?') ? route.fulfill({ json: okRead }) : route.abort()))
  await page.goto('/e2e/themes.html?stage=wire&swarm=commodity')
  const bar = page.getByRole('navigation', { name: 'Commodity themes' })
  await expect(bar.getByRole('listitem')).toHaveCount(board.themes.length)
  return bar
}
const literal = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

test('the Themes tab opens the commodity board beside the news rail, under its own name and with its own voices', async ({ page, context }) => {
  const bar = await openDesk(page, context)
  await expect(bar.getByRole('heading', { name: 'Commodity themes' })).toBeVisible()
  // Whose views these are is the name's tooltip; the bar shows the period, the date and how much was read.
  await expect(bar.getByRole('heading', { name: 'Commodity themes' })).toHaveAttribute('title', /^What agencies, banks and producers expect over the /)
  await expect(bar.getByText('What agencies, banks and producers expect', { exact: false })).toHaveCount(0)
  await expect(bar.locator('.tdesk__barhead p').first()).toHaveText(board.horizon.charAt(0).toUpperCase() + board.horizon.slice(1))
  await expect(bar.locator('.tdesk__asof')).toContainText(/^As of .+ · \d+ of \d+ sources read(, \d+ not in full)?$/)
  await expect(page.getByRole('button', { name: 'Resize or collapse the events rail' })).toBeVisible()
  // The views this board has, and not the one it lacks. No link to news themes while there are none.
  await expect(bar.locator('.tdesk__view')).toHaveText(['Where prices are heading', 'Leading companies worldwide', 'Minority views and risks', 'Sources we read'])
  await expect(bar.getByRole('button', { name: /Themes from the news/ })).toHaveCount(0)
  await expect(page.getByText('No validated theme yet', { exact: false })).toHaveCount(0)
})

test('one theme: who says what price, the leading companies with proof of size, and whose side is our inference', async ({ page, context }) => {
  const bar = await openDesk(page, context)
  const theme = priced.find((t) => themeTally(t, board.sources).cannotLift.includes('industry_participant'))!
  await bar.getByRole('button', { name: literal(theme.title) }).click()
  const reader = page.getByRole('article')
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(theme.title)
  await expect(reader.getByRole('navigation', { name: 'Sections of this theme' }).getByRole('button'))
    .toHaveText(['What is changing', 'Who disagrees', 'Price forecasts', 'Who gains, who loses', 'Leading companies', 'Who says what'])

  // Every forecaster's own number, its period and a link to the document, all readable without the picture.
  const price = theme.price_outlook![0]
  const card = reader.getByRole('region', { name: price.commodity, exact: true })
  await expect(card.locator('.price__who')).toHaveCount(price.forecasts.length)
  for (const f of price.forecasts) {
    await expect(card.locator('.price__num b').filter({ hasText: formatPrice(f.value, price.unit) }).first()).toBeVisible()
    await expect(card.locator('.price__who small').filter({ hasText: f.period }).first()).toBeVisible()
  }
  await expect(card.locator('.price__who a').first()).toHaveAttribute('href', /^https:\/\//)

  // The companies: a size with its page for each one listed for its size, and our own reasoning said to be ours.
  const companies = reader.locator('#treader-companies')
  await expect(companies.getByRole('columnheader')).toHaveText(['Company', 'Side', 'Why', 'How big'])
  await expect(companies.locator('tbody tr')).toHaveCount(theme.companies.length)
  await expect(companies.locator('.treader__inference')).toHaveCount(theme.companies.filter((c) => !c.source_refs.length).length)
  const big = theme.companies.find((c) => c.proof_of_scale)!
  const row = companies.locator('tbody tr').filter({ hasText: big.name })
  await expect(row).toContainText(big.proof_of_scale!.fact)
  await expect(row.locator(`a[href="${big.proof_of_scale!.url}"]`)).toBeVisible()

  // Producers and users are their own group. That they cannot lift the label is a tooltip on the label and
  // on the group's heading, never a box that explains who they are.
  const views = reader.locator('#treader-views')
  await expect(views.getByRole('heading', { name: /^Producers, users and their trade bodies/ })).toHaveAttribute('title', 'Producers, users and their trade bodies cannot lift a label.')
  await expect(reader.locator('.treader__held .tdesk__label')).toHaveAttribute('title', /Producers, users and their trade bodies cannot lift a label\.$/)
  await expect(reader.locator('.treader__note, .treader__lede')).toHaveCount(0)
  await expect(reader.getByText('they also gain or lose from the answer', { exact: false })).toHaveCount(0)
  // The list of leading companies says in its heading, in a few words, that it is not a ranking.
  await expect(reader.locator('#treader-companies h3')).toContainText('not a ranking')

  // A theme no source gives a number for has no price section, rather than an empty one.
  const unpriced = board.themes.find((t) => !t.price_outlook)!
  await bar.getByRole('button', { name: literal(unpriced.title) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(unpriced.title)
  await expect(reader.getByRole('button', { name: 'Price forecasts' })).toHaveCount(0)
})

test('every price on one chart, by mouse and by keyboard, and each row opens its theme', async ({ page, context }) => {
  const bar = await openDesk(page, context)
  await bar.getByRole('button', { name: 'Where prices are heading' }).click()
  const pane = page.getByRole('article', { name: 'Where prices are heading' })
  const rows = pane.locator('button.price__row')
  await expect(rows).toHaveCount(priced.flatMap((t) => t.price_outlook!).length)
  await expect(pane.locator('.price__board .price__dot')).toHaveCount(forecasts.length)
  await expect(pane.locator('.price__board .price__dot--point')).toHaveCount(forecasts.filter((f) => !/average/i.test(f.period)).length)
  // Every dot and tick stays inside its own track.
  const outside = await pane.locator('.price__board .price__track').evaluateAll((tracks) => tracks.flatMap((t) => {
    const box = t.getBoundingClientRect()
    return [...t.querySelectorAll('.price__dot, .price__middle')].filter((d) => { const r = d.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1 })
  }).length)
  expect(outside).toBe(0)

  // The row says in words what the picture shows, and opens its theme from the keyboard.
  const theme = priced[1]
  const row = pane.getByRole('button', { name: literal(`${theme.price_outlook![0].commodity}: `) })
  await expect(row).toHaveAccessibleName(/The middle one is (?:\d+% (?:above|below)|level with) the latest price of /)
  await rows.first().locator('.price__dot').first().hover()
  await expect(pane.locator('.hype__tip')).toBeVisible()
  await row.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(theme.title)
})

test('the leading companies in one place: filtered by kind of goods, each tag opening the theme it names', async ({ page, context }) => {
  const bar = await openDesk(page, context)
  await bar.getByRole('button', { name: 'Leading companies worldwide' }).click()
  const pane = page.getByRole('article', { name: 'Leading companies worldwide' })
  const reach = companyReach(board)
  await expect(pane.getByText(`${reach.companies} listed companies in ${reach.countries} countries`, { exact: false })).toBeVisible()
  const kinds = pane.getByRole('group', { name: 'Show companies by kind of goods' }).getByRole('button')
  await expect(kinds).toHaveCount(new Set(board.themes.map((t) => t.category)).size + 1)
  await kinds.nth(1).click()
  await expect(pane.locator('section.treader__section')).toHaveCount(1)
  const tag = pane.locator('.leaders__theme').first()
  const title = (await tag.innerText()).replace(/^[^\p{L}\d]+/u, '').trim()
  await tag.click()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(title)
})
