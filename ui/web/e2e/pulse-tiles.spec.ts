import { expect, test, type Locator, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The price tiles in a real browser: plain words, one color meaning, and a missing number that is left out
// instead of shown as zero. The pulse API is answered here; no engine and no network.

const fixture = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'pulse.json'), 'utf8'))
const copy = () => structuredClone(fixture)

async function open(page: Page, answer: () => { status?: number; json: unknown }, query = '') {
  await page.clock.setFixedTime('2026-12-29T02:00:00Z')
  await page.route('**/api/swarm/pulse?*', (route) => { const a = answer(); return route.fulfill({ status: a.status ?? 200, json: a.json }) })
  await page.goto(`/e2e/pulse.html${query}`)
}
const tile = (page: Page, name: string): Locator => page.getByRole('article', { name, exact: true })
const row = (t: Locator, label: string): Locator => t.locator('dl > div').filter({ has: t.page().locator('dt', { hasText: label }) }).locator('dd')

test('each tile says price, move, year, supply and funds in plain words, in groups', async ({ page }) => {
  const data = copy()
  data.subjects.CORN.cot.percentile = 4 // near the most bearish in three years
  await open(page, () => ({ json: data }))

  const copper = tile(page, 'Copper')
  await expect(copper).toContainText('$5.48 a pound')
  await expect(row(copper, 'Today')).toHaveText('▲ 0.5%')
  await expect(row(copper, 'Past year')).toHaveText('▼ 6%')
  await expect(row(copper, 'Supply')).toHaveText('Balanced')
  await expect(row(copper, 'Funds')).toHaveText('Betting on a rise')
  await expect(copper).toContainText('Our call: Hold')

  const cocoa = tile(page, 'Cocoa')
  await expect(cocoa).toContainText('$5,637 a tonne')
  await expect(row(cocoa, 'Last close')).toHaveText('▼ 0.9%')
  await expect(row(tile(page, 'Corn'), 'Funds')).toHaveText('Heavy bets on a fall')
  await expect(row(tile(page, 'Crude oil'), 'Funds')).toHaveText('No clear bet')
  await expect(tile(page, 'Gold')).toContainText('No call yet')
  await expect(row(tile(page, 'Gold'), 'Supply')).toHaveCount(0)
  await expect(tile(page, 'Aluminium')).toContainText('No free live price')

  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Energy', 'Metals', 'Grains', 'Soft crops'])
  await expect(page.getByRole('heading', { level: 4 }).first()).toHaveText('Crude oil')
  const strip = page.getByRole('region', { name: 'Prices at a glance' })
  for (const jargon of ['spec', 'w/w', 'CFTC', 'COT', 'COMEX', 'undefined', 'NaN']) await expect(strip).not.toContainText(jargon)
})

for (const theme of ['dark', 'light']) {
  test(`up, down and unchanged never share a color, and nothing is cut off (${theme})`, async ({ page }) => {
    const data = copy()
    data.subjects.GOLD.price.change_pct = 0.01
    data.subjects.CORN.cot.percentile = 4
    await open(page, () => ({ json: data }), `?theme=${theme}`)
    const colorOf = (t: Locator, label: string) => row(t, label).locator('.subjectpulse__move').evaluate((el) => getComputedStyle(el).color)
    await expect(row(tile(page, 'Gold'), 'Today')).toHaveText('No change')
    const colors = [await colorOf(tile(page, 'Copper'), 'Today'), await colorOf(tile(page, 'Natural gas'), 'Today'), await colorOf(tile(page, 'Gold'), 'Today')]
    expect(new Set(colors).size).toBe(3)
    const accent = await tile(page, 'Copper').getByRole('button').evaluate((el) => getComputedStyle(el).color)
    expect(colors).not.toContain(accent)
    const overflow = await page.locator('.subjectpulse__card').evaluateAll((cards) => cards.flatMap((card) => {
      const edge = card.getBoundingClientRect()
      return [...card.querySelectorAll('*')].filter((el) => { const r = el.getBoundingClientRect(); return r.right > edge.right + 0.5 || r.bottom > edge.bottom + 0.5 })
        .map((el) => `${card.getAttribute('aria-label')}: ${el.className} "${el.textContent}"`)
    }))
    expect(overflow).toEqual([])
  })
}

test('an older engine that compares a close with itself does not put 0% on the tile', async ({ page }) => {
  const data = copy()
  const cocoa = data.subjects.COCOA
  data.subjects.COCOA = {
    subject: 'COCOA',
    price: { symbol: '@CC.1', last: 5637, prev_close: 5637, change_pct: 0, unit: 'USD/t', as_of: cocoa.price.as_of, source: 'cnbc' },
    cot: { market: 'COCOA', managed_money_net: -10373, prev_net: -18600, change: 8227, report_date: '2026-12-21', source: 'cftc' },
  }
  await open(page, () => ({ json: data }))
  await expect(tile(page, 'Cocoa')).toContainText('$5,637 a tonne')
  await expect(row(tile(page, 'Cocoa'), 'Funds')).toHaveText('Betting on a fall')
  await expect(tile(page, 'Cocoa').locator('.subjectpulse__move')).toHaveCount(0)
})

test('Run full starts from the tile, and a failed read can be tried again', async ({ page }) => {
  let ok = false
  await open(page, () => (ok ? { json: copy() } : { status: 500, json: { error: 'down' } }))
  await expect(page.getByText('Prices could not be loaded')).toBeVisible()
  ok = true
  await page.getByRole('button', { name: 'Try again' }).click()
  await tile(page, 'Copper').getByRole('button', { name: 'Run full' }).click()
  expect(await page.evaluate(() => window.__runs)).toEqual(['COPPER'])
})
