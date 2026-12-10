import { expect, test } from '@playwright/test'

test('private memo follows selected research company and opens only the full authorized body', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { __ENGINE_LIVE__: true }) })
  let release!: () => void, announce!: () => void
  const delayed = new Promise<void>(r => { release = r })
  const started = new Promise<void>(r => { announce = r })
  let reads = 0, externalRequests = 0
  await page.route('https://example.invalid/**', route => { externalRequests++; return route.abort() })
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/private-memos/DEMO') {
      announce(); await delayed
      return route.fulfill({ json: { memos: [{ date: '2024-10-07' }] } }).catch(() => {})
    }
    if (path === '/api/private-memos/TEST') return route.fulfill({ json: { memos: [{ date: '2025-04-01' }] } })
    if (path === '/api/private-memos/TEST/2025-04-01') {
      reads++
      return route.fulfill({ json: { markdown: '# Fixture research\n\nA synthetic final paragraph.\n\n[Reference](https://example.invalid/ref)\n\n![tracking image](https://example.invalid/img.png)' } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.goto('/e2e/workspace.html')
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'research', constellationSwarm: 'research', selectedTicker: 'DEMO' })
  })
  await started
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ selectedTicker: 'TEST', decision: null, dataLoading: true, reports: { memo: false, thesis: false, dossier: false } })
  })
  await expect(page.getByRole('link', { name: 'Read full memo · 2025-04-01' })).toBeVisible()
  release()
  await expect(page.getByRole('link', { name: 'Read full memo · 2024-10-07' })).toHaveCount(0)
  expect(reads).toBe(0)
  await page.getByRole('link', { name: 'Read full memo · 2025-04-01' }).click()
  await expect(page).toHaveURL(/privateMemo=TEST\/2025-04-01$/)
  const article = page.getByRole('article', { name: 'Full memo' })
  await expect(article.getByText('A synthetic final paragraph.')).toBeVisible()
  await expect(article.locator('a,img')).toHaveCount(0)
  expect(externalRequests).toBe(0)
  expect(await page.evaluate(() => [...Object.values(localStorage), ...Object.values(sessionStorage)].join(' '))).not.toContain('synthetic final paragraph')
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
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'research', selectedTicker: 'DEMO' })
  })
  const oldLink = page.getByRole('link', { name: 'Read full memo · 2025-04-01' })
  await expect(oldLink).toBeVisible()
  // Dispatch the browser lifecycle events directly; Playwright network routing itself disables BFCache.
  allowed = false
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await expect(oldLink).toHaveCount(0)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await denied
  await expect(page.getByRole('region', { name: 'Private research memos' })).toHaveCount(0)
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
