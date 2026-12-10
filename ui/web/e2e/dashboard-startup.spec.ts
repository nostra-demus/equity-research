import { expect, test } from '@playwright/test'

test('desktop startup stays readable if the entry module fails and can recover on reload', async ({ page }) => {
  await page.route('**/src/main.tsx', route => route.abort('failed'), { times: 1 })
  // The HTML fallback is usable before window.load. Wait for the failed entry request itself
  // so the retry cannot consume the one-shot fault while the first navigation is still starting.
  await Promise.all([
    page.waitForEvent('requestfailed', req => new URL(req.url()).pathname === '/src/main.tsx'),
    page.goto('/', { waitUntil: 'commit' }),
  ])
  const startup = page.getByRole('main', { name: 'Dashboard startup' })
  await expect(startup.getByRole('status')).toHaveText('Loading the research dashboard…')
  await startup.getByRole('link', { name: 'reload the dashboard' }).click()
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(startup).toHaveCount(0)
})

test('live Portfolio opens verified events while the app and company directory are delayed', async ({ page }) => {
  const { liveDesktopShell } = await import('../../server/src/static-shell')
  const { buildDiscoveryEvents, discoveryPage } = await import('../../server/src/news/ideas/ideas-workspace')
  const at = new Date().toISOString()
  const items = buildDiscoveryEvents([], [{ event_id: 'test-one', headline: 'Shipping route reopened',
    source_name: 'Public wire', url: 'https://example.test/report', found_at: at, ts: at, band: 'pick',
    triage_score: 90, scope: 'geopolitical', companies: [], commodities: [] } as import('../../server/src/news/types').FeedItem])
  const first = discoveryPage(items, 'events', [], 'all', 0)
  const { origin } = new URL(test.info().project.use.baseURL!)
  let allowApp!: () => void, allowRefresh!: () => void
  const appHeld = new Promise<void>(done => { allowApp = done })
  const refreshHeld = new Promise<void>(done => { allowRefresh = done })
  let bookReads = 0, membershipReads = 0
  await page.addInitScript(() => localStorage.setItem('nsw.personalScope', 'portfolio'))
  await page.route(origin + '/', async route => {
    const response = await route.fetch()
    await route.fulfill({ response, body: liveDesktopShell(await response.text(), first) })
  })
  await page.route('**/src/main.tsx', async route => { await appHeld; await route.continue() })
  await page.route('**/api/screener/idea-workspace?*', async route => { await refreshHeld; await route.fulfill({ json: first }) })
  await page.route('**/api/news/symbols?*', async route => { await refreshHeld; await route.fulfill({ json: { groups: [] } }) })
  await page.route('**/api/portfolio', route => { bookReads++; return route.abort() })
  await page.route('**/api/portfolio/membership', route => { membershipReads++; return route.fulfill({ json: { asOf: '2026-10-05', positions: [{ symbol: 'ACME', currency: 'USD' }] } }) })
  await page.route('**/api/swarms', route => route.fulfill({ json: [{ id: 'screener', label: 'Screener', layout: 'flow' }] }))
  try {
    await page.goto('/', { waitUntil: 'commit' })
    const preview = page.getByRole('main', { name: 'Developing events' })
    await expect(preview.getByRole('link', { name: 'Read Public wire' })).toBeVisible({ timeout: 1000 })
    await expect(preview.getByText('Shipping route reopened').first()).toBeVisible()
    await expect.poll(() => membershipReads).toBe(1)
    allowApp()
    await expect(page.getByRole('button', { name: 'Portfolio 1' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('tabpanel').getByText('Shipping route reopened').first()).toBeVisible()
    await expect(page.getByText(/holdings as of 2026-10-05/)).toBeVisible()
    expect(bookReads).toBe(0)
    expect(membershipReads).toBe(1)
    allowRefresh()
    await expect(page.getByText('matching additional company names', { exact: false })).toHaveCount(0)
  } finally { allowApp(); allowRefresh() }
})
