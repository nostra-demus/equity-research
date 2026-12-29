import { expect, test } from '@playwright/test'

test('private memo follows selected research company and opens only the full authorized body', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { __ENGINE_LIVE__: true }) })
  let release!: () => void, announce!: () => void
  const delayed = new Promise<void>(r => { release = r })
  const started = new Promise<void>(r => { announce = r })
  let releaseTest!: () => void
  const testDates = new Promise<void>(r => { releaseTest = r })
  let reads = 0, externalRequests = 0, allowed = true
  await page.route('https://example.invalid/**', route => { externalRequests++; return route.abort() })
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/private-memos/DEMO') {
      announce(); await delayed
      return route.fulfill({ json: { memos: [{ date: '2024-10-07' }] } }).catch(() => {})
    }
    if (path === '/api/private-memos/TEST') { await testDates; return route.fulfill({ json: { memos: [{ date: '2025-04-01' }] } }) }
    if (path === '/api/private-memos/TEST/2025-04-01') {
      reads++
      if (!allowed) return route.fulfill({ status: 403, json: {} })
      return route.fulfill({ json: { markdown: '# Fixture research\n\n| Case | Value |\n| --- | --- |\n| Base | 5 |\n\nA synthetic final paragraph.\n\n[Reference](https://example.invalid/ref)\n\n![tracking image](https://example.invalid/img.png)' } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/e2e/workspace.html')
  await expect(page.locator('.topbar')).toBeVisible()
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'research', constellationSwarm: 'research', selectedTicker: 'DEMO' })
  })
  await started
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ selectedTicker: 'TEST', decision: null, dataLoading: true, reports: { memo: false, thesis: false, dossier: false } })
  })
  const orb = page.getByRole('button', { name: 'Memo', exact: true })
  await orb.click()
  await expect(page.getByRole('status').filter({ hasText: 'Checking for a saved memo' })).toBeVisible()
  releaseTest()
  release()
  await expect(page.getByRole('link', { name: 'Read full memo · 2024-10-07' })).toHaveCount(0)
  const article = page.locator('#workspace-report .reader')
  await expect(article.getByText('Memo · 1 Apr 2025 · Private')).toBeVisible()
  await expect(article.getByText('A synthetic final paragraph.')).toBeVisible()
  await expect(article.getByRole('cell', { name: 'Base' })).toBeVisible()
  expect(reads).toBe(1)
  await expect(page).toHaveURL(/\/e2e\/workspace.html$/)
  await expect(page.getByText('Completed research · Private')).toHaveCount(0)
  await expect(article.locator('.md a,.md img')).toHaveCount(0)
  await expect(article.getByRole('button', { name: /download|ask|chat/i })).toHaveCount(0)
  expect(await page.evaluate(async () => (await import('/src/lib/store.ts')).useStore.getState().openOutput)).toEqual({
    title: 'Memo — TEST', privateMemo: { ticker: 'TEST', date: '2025-04-01' },
  })
  expect(externalRequests).toBe(0)
  expect(await page.evaluate(() => [...Object.values(localStorage), ...Object.values(sessionStorage)].join(' '))).not.toContain('synthetic final paragraph')
  await page.getByRole('navigation', { name: 'Workspace panels' }).getByRole('button', { name: 'Workspace', exact: true }).click()
  await expect(page.getByText('A synthetic final paragraph.')).toHaveCount(0)
  allowed = false
  await page.getByRole('navigation', { name: 'Workspace panels' }).getByRole('button', { name: 'Report', exact: true }).click()
  await expect(article.getByRole('alert')).toBeVisible()
  await expect(article.getByText('A synthetic final paragraph.')).toHaveCount(0)
  await expect(article.getByText('1 Apr 2025')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(article).toHaveCount(0)

})

test('mobile private reader handles an unavailable memo and a successful retry', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { __ENGINE_LIVE__: true }) })
  await page.setViewportSize({ width: 390, height: 844 })
  let allow = false
  await page.route('**/api/**', route => route.fulfill(allow
    ? { json: { markdown: 'Fixture recovered on the phone.' } } : { status: 403, json: {} }))
  await page.goto('/m/?privateMemo=TEST/2025-04-01')
  await expect(page.getByRole('alert')).toBeVisible()
  allow = true
  await page.getByRole('button', { name: 'try again' }).click()
  await expect(page.getByRole('article', { name: 'Full memo' })).toHaveText('Fixture recovered on the phone.')
})

test('a static bookmark never asks for a memo or a snapshot', async ({ page }) => {
  const reads: string[] = []
  await page.route(/\/(api|data)\//, route => { reads.push(new URL(route.request().url()).pathname); return route.abort() })
  await page.goto('/?privateMemo=TEST/2025-04-01')
  await expect(page.getByRole('status')).toContainText('live dashboard')
  expect(reads).toEqual([])
})

test('a restored Research tab hides old memo dates and checks the current owner again', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { __ENGINE_LIVE__: true }) })
  let allowed = true
  let deniedRead!: () => void
  const denied = new Promise<void>(r => { deniedRead = r })
  await page.route('**/api/**', route => {
    if (new URL(route.request().url()).pathname === '/api/private-memos/DEMO') {
      if (allowed) return route.fulfill({ json: { memos: [{ date: '2025-04-01' }] } })
      deniedRead()
      return route.fulfill({ status: 401, json: {} })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/e2e/workspace.html')
  await expect(page.locator('.topbar')).toBeVisible()
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'research', selectedTicker: 'DEMO' })
  })
  const orb = page.getByRole('button', { name: 'Memo', exact: true })
  await expect(orb).toHaveAttribute('title', 'Open the completed research memo')
  // Dispatch the browser lifecycle events directly; Playwright routing disables BFCache.
  allowed = false
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await expect(orb).not.toHaveAttribute('title', 'Open the completed research memo')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await denied
  await orb.click()
  await expect(page.getByRole('button', { name: /Investment Thesis/ })).toBeVisible()
  await expect(page.getByText('2025-04-01 · Private')).toHaveCount(0)
})

test('background memo waits until visible and rechecks revoked access when returning to the tab', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { __ENGINE_LIVE__: true })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
  })
  let reads = 0, allow = true
  await page.route('**/api/private-memos/TEST/2025-04-01', route => {
    reads++
    return route.fulfill(allow ? { json: { markdown: 'Owner-only fixture text' } } : { status: 403, json: {} })
  })
  const visibility = (value: 'hidden' | 'visible') => page.evaluate(value => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, value)
  await page.goto('/?privateMemo=TEST/2025-04-01')
  await expect(page.getByRole('main')).toContainText('Loading the full memo')
  expect(reads).toBe(0)
  await visibility('visible')
  await expect(page.getByRole('article')).toHaveText('Owner-only fixture text')
  expect(reads).toBe(1)
  await visibility('hidden')
  await expect(page.getByText('Owner-only fixture text')).toHaveCount(0)
  allow = false
  await visibility('visible')
  await visibility('visible') // repeated notifications must not duplicate the read
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  expect(reads).toBe(2)
})

test('historical run keeps its own native memo when other private dates exist', async ({ page }) => {
  await page.route('**/api/private-memos/DEMO', route => route.fulfill({ json: {
    memos: [{ date: '2026-09-24' }, { date: '2025-04-01' }],
  } }))
  await page.goto('/e2e/workspace.html')
  await expect(page.locator('.topbar')).toBeVisible()
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'research', constellationSwarm: 'research', requestedResearchRun: 'analyses/DEMO_2026-09-24' })
  })
  await page.getByRole('button', { name: 'Memo', exact: true }).click()
  await expect(page.getByRole('button', { name: /the ~10-page plain-English read/ })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Checking for a saved memo' })).toHaveCount(0)
  await expect(page.locator('.reportpop__item')).toHaveCount(3)
  await expect(page.locator('.reportpop')).not.toContainText('Private')
})

test('a private lookup outage leaves the regular completion plan accessible', async ({ page }) => {
  await page.route('**/api/private-memos/**', route => route.fulfill({ status: 503, json: {} }))
  await page.route('**/api/output/thesis?**', route => route.fulfill({ status: 404, json: {} }))
  await page.goto('/e2e/workspace.html')
  await expect(page.locator('.topbar')).toBeVisible()
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'research', constellationSwarm: 'research', dataLoading: false,
      reports: { memo: false, thesis: false, dossier: false }, runRoot: null, decision: null,
      openThesisPlan: async () => { document.documentElement.dataset.planRequested = 'true' } })
  })
  await page.getByRole('button', { name: 'Memo', exact: true }).click()
  await expect(page.getByRole('button', { name: /Couldn’t check for a private memo/ })).toBeVisible()
  await page.getByRole('button', { name: 'View the completion plan' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-plan-requested', 'true')
})
