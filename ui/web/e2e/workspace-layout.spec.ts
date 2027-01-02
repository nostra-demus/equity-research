import { expect, test, type Locator, type Page } from '@playwright/test'

async function openPanels(page: Page) {
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({
      openOutput: { title: 'Investment Thesis — Demonstration Company', nodeKey: 'master/synthesizer', verdict: 'Watchlist',
        body: '# Investment thesis\n\n' + Array.from({ length: 24 }, (_, i) => `## Evidence ${i + 1}\n\nA long report remains readable while discussing its assumptions.\n\n`).join('')
          + '| Scenario | Source | Comparable | Assumption | Outcome |\n|---|---|---|---|---|\n| Base | ' + 'long_source_reference_'.repeat(30) + ' | Prior period | Documented | Watch |\n\nEnd of report.' },
      chatOpen: true, chatTitle: 'Demonstration Company — Investment thesis', chatScope: 'run',
      chatMessages: [{ role: 'user', content: 'Why does this scenario show a negative return?' },
        { role: 'assistant', content: 'The assumptions imply a lower valuation. Review the base and bear scenarios alongside the report.' }],
      activityOpen: true,
    })
  })
}

async function within(page: Page, locator: Locator) {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1)
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1)
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => {
    const url = route.request().url()
    if (url.includes('/chat/models')) return route.fulfill({ json: { models: ['sonnet'] } })
    if (url.includes('/activity')) return route.fulfill({ json: { rows: [], users: [], tickers: [], total: 0, allTime: 0 } })
    return route.fulfill({ status: 503, json: { error: 'Fixture: service unavailable' } })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/e2e/workspace.html')
  await expect(page.locator('.topbar')).toBeVisible()
})

test('report and chat tile beneath navigation; toolbars, menus and scrolling stay inside their panes', async ({ page }, info) => {
  for (const width of [1440, 1920, 2560, 1040]) {
    await page.setViewportSize({ width, height: 900 })
    await openPanels(page)
    const reader = page.getByRole('region', { name: 'Report', exact: true })
    const chat = page.getByRole('complementary', { name: 'Chat with your data' })
    await expect(reader).toBeVisible()
    await expect(chat).toBeVisible()
    // Wait for the real entrance animation before measuring the settled pane boundaries.
    await reader.getByRole('button', { name: 'Close report', exact: true }).click({ trial: true })
    await chat.getByRole('button', { name: 'Close chat', exact: true }).click({ trial: true })
    await within(page, reader)
    await within(page, chat)
    const top = (await page.locator('.topbar').boundingBox())!
    const rb = (await reader.boundingBox())!
    const cb = (await chat.boundingBox())!
    expect(rb.y).toBeGreaterThanOrEqual(top.y + top.height)
    expect(rb.x + rb.width).toBeLessThanOrEqual(cb.x + 1)
    for (const button of await page.locator('.reader__head button, .chatpanel__head button').all()) await within(page, button)
    for (const label of ['Auto sources', 'Scope', 'Sonnet', 'Simple']) {
      await chat.getByRole('button', { name: new RegExp(label) }).click()
      await within(page, chat.locator('.dlmenu'))
      await page.keyboard.press('Escape')
      await expect(chat).toBeVisible()
      await expect(reader).toBeVisible()
    }
    await chat.locator('textarea').fill('Keep this draft while I read')
    await reader.locator('.reader__body').evaluate((el) => { el.scrollTop = el.scrollHeight })
    await expect(reader.getByText('End of report.')).toBeInViewport()
    expect(await reader.locator('.reader__body').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await within(page, chat.locator('.chatpanel__input'))
    await reader.locator('.reader__body').evaluate((el) => { el.scrollTop = 0 })
    await page.screenshot({ path: info.outputPath(`panels-${width}.png`) })
  }
})

test('compact panes preserve drafts and scroll, reopening Ask reveals chat, Escape closes only the visible pane', async ({ page }, info) => {
  await page.setViewportSize({ width: 820, height: 740 })
  await openPanels(page)
  const nav = page.getByRole('navigation', { name: 'Workspace panels' })
  const chat = page.getByRole('complementary', { name: 'Chat with your data' })
  const reader = page.getByRole('region', { name: 'Report', exact: true })
  await expect(chat).toBeVisible()
  await expect(nav.getByRole('button', { name: 'Chat', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(reader).toBeHidden()
  await chat.locator('textarea').fill('Saved draft')
  await nav.getByRole('button', { name: 'Report', exact: true }).click()
  await expect(chat).toBeHidden()
  await reader.locator('.reader__body').evaluate((el) => { el.scrollTop = 500 })
  await nav.getByRole('button', { name: 'Workspace', exact: true }).click()
  await expect(page.locator('#workspace-workspace')).toBeVisible()
  await nav.getByRole('button', { name: 'Activity', exact: true }).click()
  await within(page, page.locator('.adock'))
  await nav.getByRole('button', { name: 'Report', exact: true }).click()
  expect(await reader.locator('.reader__body').evaluate((el) => el.scrollTop)).toBe(500)
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); useStore.getState().openChat('run') })
  await expect(chat).toBeVisible()
  await expect(chat.locator('textarea')).toHaveValue('Saved draft')
  await expect(nav.getByRole('button', { name: 'Chat', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('compact-chat.png') })
  await page.keyboard.press('Escape')
  await expect(chat).toHaveCount(0)
  await expect(reader).toBeVisible()
  await expect(nav.getByRole('button', { name: 'Activity' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(reader).toHaveCount(0)
})

test('navigation can open another tool then bring its document forward without covering either header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openPanels(page)
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); useStore.getState().openDataLibrary() })
  await expect(page.locator('.datalib')).toBeVisible()
  const close = page.locator('.datalib').getByTitle('Close', { exact: true })
  await expect(close).toBeInViewport()
  await close.click({ trial: true })
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); useStore.getState().openInlineDoc('Document from a tool', 'The document opens in the shared reader.') })
  await expect(page.getByRole('region', { name: 'Report', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close report', exact: true }).click({ trial: true })
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); useStore.getState().openMemory() })
  const memory = (await page.locator('.pipeline.memory').boundingBox())!
  const top = (await page.locator('.topbar').boundingBox())!
  expect(memory.y).toBeGreaterThanOrEqual(top.y + top.height)
})

test('a thesis opens on its decision, one part at a time, with the run notes at the end', async ({ page }) => {
  await page.route('**/api/**', (route) => {
    const url = decodeURIComponent(route.request().url())
    if (url.includes('/output/decision')) return route.fulfill({ json: { run_root: 'analyses/ACME_2026-07-25', decision: 'Avoid', confidence_score: 12 } }) // edited on disk, not published
    if (url.includes('/calls/decision')) return route.fulfill({ json: { run_root: url.includes('ACME') ? 'analyses/ACME_2026-07-25' : 'analyses/OTHER_2026-01-01', company_name: 'Acme Corporation',
      decision: 'Watchlist', suggested_action: 'Wait for a lower price.', confidence_score: 61, currency: 'USD', entry_price: 100,
      scenarios: [{ label: 'Bull', probability: 30, price_target: 130 }, { label: 'Base', probability: 40, price_target: 105 }, { label: 'Bear', probability: 30, price_target: 70 }] } })
    if (url.includes('final_thesis.md')) return route.fulfill({ json: { path: 'x', markdown: '# ACME — Investment Dossier (2026-07-25)\n\nAcme makes anvils.\n\nRun date: 2026-07-25 | Modules: earnings\n\n## Table of Contents\n\n- Part I\n\n'
      + '# PART I — INVESTMENT COMMITTEE DECISION\n\nThe first part. ' + 'More detail.\n\n'.repeat(80) + '# PART II — CROSS-CUTTING ANALYSIS\n\nThe second part. ' + 'More detail.\n\n'.repeat(80) + 'Its last line.' } })
    return route.fulfill({ status: 503, json: { error: 'Fixture: service unavailable' } })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  const open = (path: string, title: string) => page.evaluate(async ([p, t]) => { const { useStore } = await import('/src/lib/store.ts'); useStore.getState().openCallFile(p, t) }, [path, title])
  await open('analyses/ACME_2026-07-25/final_thesis.md', 'Investment Thesis — ACME')
  const reader = page.getByRole('region', { name: 'Report', exact: true })
  await expect(reader.locator('.reader__title')).toHaveText('Acme CorporationInvestment thesis · 25 Jul 2026')
  const card = reader.getByRole('region', { name: 'The call' })
  await expect(card.getByRole('heading', { name: 'Watchlist' }), 'the published call, like the published text under it').toBeVisible()
  await expect(card.getByRole('img')).toHaveAttribute('aria-label', /Price at the call: \$100/)
  await expect(reader.getByText('Acme makes anvils.')).toBeVisible()
  await expect(reader.getByText('Run date: 2026-07-25')).toBeHidden()
  await expect(reader.getByText('Table of Contents')).toHaveCount(0)
  await reader.locator('.reader__body').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await reader.getByRole('button', { name: 'Next: Whole picture' }).click()
  await expect(reader.getByText('Its last line.')).toBeAttached()
  const row = (await reader.locator('.reader__parts').boundingBox())!, first = (await reader.getByText('The second part.').boundingBox())!
  expect(first.y).toBeGreaterThanOrEqual(row.y + row.height - 1)
  expect(first.y, 'a part opens at its first line, under the row of parts').toBeLessThan(row.y + row.height + 40)
  await expect(reader.getByRole('button', { name: 'Whole picture', exact: true })).toHaveAttribute('aria-current', 'true')
  await reader.getByText('How this report was made').click()
  await expect(reader.getByText('Run date: 2026-07-25')).toBeVisible()

  // a record that belongs to another run is never drawn on this report
  await open('analyses/WIDGET_2026-07-25/final_thesis.md', 'Investment Thesis — WIDGET')
  await expect(reader.locator('.reader__title')).toHaveText('WIDGETInvestment thesis · 25 Jul 2026')
  await expect(reader.getByRole('region', { name: 'The call' })).toHaveCount(0)
})

test('shared shell uses the same bounded panels in light and derived swarm themes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const swarm of ['research', 'commodity', 'screener']) {
    await page.evaluate(async (activeSwarm) => {
      const { useStore } = await import('/src/lib/store.ts')
      useStore.setState({ activeSwarm, scInit: async () => {}, scEnsureNewsStream: async () => {} })
      document.documentElement.dataset.theme = 'light'
    }, swarm)
    await openPanels(page)
    await page.getByRole('button', { name: 'Close report', exact: true }).click({ trial: true })
    await page.getByRole('button', { name: 'Close chat', exact: true }).click({ trial: true })
    await within(page, page.locator('.reader'))
    await within(page, page.locator('.chatpanel'))
  }
})

test('a reply completed in a hidden chat remains at the newest answer when returning', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 740 })
  await openPanels(page)
  const nav = page.getByRole('navigation', { name: 'Workspace panels' })
  await nav.getByRole('button', { name: 'Workspace', exact: true }).click()
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ chatMessages: [...useStore.getState().chatMessages,
      { role: 'assistant', content: 'A detailed explanation.\n\n'.repeat(80) + 'Newest answer ends here.' }] })
  })
  await nav.getByRole('button', { name: 'Chat', exact: true }).click()
  await expect(page.getByText('Newest answer ends here.', { exact: true })).toBeInViewport()
})

test('new admission attention reveals Activity once, while subsequent polling preserves the selected view', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 740 })
  await openPanels(page)
  await page.route('**/api/pending-admissions', (route) => route.fulfill({ json: { requests: [{
    requestId: 'layout-admission', user: 'fixture', userVia: 'local', ticker: 'DEMO', action: 'full',
    provider: 'claude', status: 'needs_attention', attention: 'Review the refreshed plan.',
    createdAt: '2026-09-24T10:00:00Z', updatedAt: '2026-09-24T10:00:00Z',
  }] } }))
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); await useStore.getState().refreshPendingAdmissions() })
  await expect(page.locator('.adock')).toBeVisible()
  await within(page, page.locator('.adock'))
  await page.getByRole('navigation', { name: 'Workspace panels' }).getByRole('button', { name: 'Report', exact: true }).click()
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); await useStore.getState().refreshPendingAdmissions() })
  await expect(page.getByRole('region', { name: 'Report', exact: true })).toBeVisible()
  await expect(page.locator('.adock')).toBeHidden()
})

test('people see a message only when they can act on it; upkeep is written down inside the Status menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const set = (state: Record<string, unknown>) => page.evaluate(async (state) => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState(state)
  }, state)
  const waiting = (reason: string, minutes: number) => ({ health: 'online', marketFeed: null, deploymentLag: {
    targetSha: 'a'.repeat(40), deployedSha: 'b'.repeat(40), pendingSince: Date.now() - minutes * 60_000, checkedAt: Date.now(), reason } })
  // A scanner with work left over, a provider on hold, and the note its last look left behind.
  const newsStatus = { enabled: true, running: false, intervalMin: 5, model: 'm', rssEnabled: true, lastCycleAt: new Date().toISOString(), nextCycleAt: null,
    lastNote: 'cycle error: provider timed out', budget: { requests: 0, tokens: 0, reqCap: 0, tokenCap: 0 }, backlog: { count: 27 },
    today: { read: 40, kept: 9, dropped: 31, cycles: 5, durablyCommitted: true, totalsLowerBound: true, incompleteCycles: 1 },
    local: { model: 'm', tokens: 0, requests: 0, health: 'cooling', cooldownRemainingMs: 60_000 } }
  const bar = page.locator('.offlinebar')
  const trigger = page.locator('.barmenu__trigger', { hasText: 'Status' })
  const pill = page.locator('.estatus')
  const note = page.locator('.barmenu__note')
  await trigger.click()
  await set({ ...waiting('ci_not_green', 1), newsStatus })
  await expect(pill).toHaveText('Live')
  await expect(note).toHaveCount(0)
  const calm = await trigger.evaluate((el) => el.outerHTML)

  // None of our own upkeep changes the button or puts a bar on the page. The menu says what it is.
  for (const reason of ['ci_not_green', 'dirty_nondata', 'local_diverged', 'build_failed', 'audit_pending', 'observed']) {
    await set(waiting(reason, 95))
    await expect(pill).toHaveText(/^Live · update /)
    await expect(note).toContainText('The app works normally, but its newest version has waited 1h 35m.')
    await within(page, note)
    expect(await trigger.evaluate((el) => el.outerHTML), reason).toBe(calm)
    await expect(bar).toHaveCount(0)
  }
  for (const state of ['stale', 'missing'] as const) {
    await set({ health: 'online', deploymentLag: null, marketFeed: { state, detail: 'SP500 stops at 2026-09-09.' } })
    await expect(pill).toHaveText(/^Live · index prices /)
    await expect(note).toContainText('SP500 stops at 2026-09-09.')
    await within(page, note)
    expect(await trigger.evaluate((el) => el.outerHTML), state).toBe(calm)
    await expect(bar).toHaveCount(0)
  }
  // What the engine found when it checked by itself that a run can start: the real reason, in the menu only.
  const trouble = [
    [{ kind: 'rehearsal', reason: 'commodity full on claude: invalid provider spawn gate identity' }, 'Live · runs can’t start', 'invalid provider spawn gate identity.'],
    [{ kind: 'provider', provider: 'codex', reason: 'No model Codex offers can run here', since: '2027-01-02T09:00:00.000Z' }, 'Live · Codex can’t run', 'No model Codex offers can run here.'],
    [{ kind: 'start', provider: 'claude', what: 'commodity full COCOA', reason: 'Failed to spawn claude CLI', at: '2027-01-02T09:00:00.000Z' }, 'Live · a run could not start', '(commodity full COCOA). Failed to spawn claude CLI.'],
  ] as const
  for (const [startTrouble, label, words] of trouble) {
    await set({ ...waiting('build_failed', 95), startTrouble })
    await expect(pill).toHaveText(label)
    await expect(note).toContainText(words)
    await within(page, note)
    expect(await trigger.evaluate((el) => el.outerHTML), label).toBe(calm)
    await expect(bar).toHaveCount(0)
  }
  await set({ startTrouble: null })
  await set({ health: 'updating', marketFeed: null })
  await expect(pill).toHaveText('Updating…')
  expect(await trigger.evaluate((el) => el.outerHTML), 'updating').toBe(calm)

  // The events panel says how fresh the list is and what was read. How the scanner is coping stays out of it.
  await page.evaluate(async (newsStatus) => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ health: 'online', activeSwarm: 'screener', scInit: async () => {}, scEnsureNewsStream: async () => {}, refreshNewsStatus: async () => {}, newsStatus: newsStatus as never })
  }, newsStatus)
  const events = page.locator('.evrail__head')
  await expect(events).toContainText('Watching · last look 0m ago')
  await expect(events.locator('.evrail__status')).toHaveAttribute('title', 'Today: at least 40 checked · at least 9 kept · at least 31 ignored')
  await expect(events).not.toContainText(/timed out|provider|backlog|did not finish|⚠/i)

  // What the person can act on, or needs to know because nothing works: the dot turns red in every theme and
  // swarm (the healthy dot is the accent colour) and the bar says it. Polled, because even a clamped colour
  // transition reports the previous colour for one frame.
  const dotIsRed = () => trigger.locator('.barmenu__dot').evaluate((el) => {
    const probe = document.createElement('i')
    probe.style.cssText = 'transition: none; background: var(--bad)'
    el.parentElement!.append(probe)
    const red = getComputedStyle(probe).backgroundColor
    probe.remove()
    return getComputedStyle(el).backgroundColor === red
  })
  for (const theme of ['dark', 'light']) for (const swarm of ['research', 'commodity', 'screener']) {
    await page.evaluate((theme) => { document.documentElement.dataset.theme = theme }, theme)
    await set({ activeSwarm: swarm, health: 'online' })
    await expect.poll(dotIsRed, `${theme} ${swarm} healthy`).toBe(false)
    await set({ health: 'engine-offline' })
    await expect.poll(dotIsRed, `${theme} ${swarm} offline`).toBe(true)
    await expect(bar).toContainText('Engine offline')
  }
})

test('a tab on an old version moves to the new one when nobody would notice, and comes back to the same place', async ({ page }) => {
  // The page is "old" until it has reloaded once for the served version, like a real release.
  await page.addInitScript(() => {
    Object.assign(window, { __ENGINE_LIVE__: true, __WEB_BUILD__: sessionStorage.getItem('nsw.reload.for') ?? 'old' })
  })
  let pending = false
  await page.route('**/api/health', (route) => route.fulfill({ json: { ok: true, webBuild: 'new', deploymentPending: pending } }))
  await page.route('**/api/swarms', (route) => route.fulfill({ json: [
    { id: 'research', label: 'Research', unit: 'ticker', order: 1, layout: 'constellation' },
    { id: 'commodity', label: 'Commodity', unit: 'commodity', order: 2, layout: 'constellation' } ] }))
  // The research pool and its plain graph answer last, as they do on a busy engine. Neither is about GOLD.
  const graph = (name: string) => ({ modules: [], masterSynthesizer: { name, description: '' }, totals: { modules: 0, agents: 0, specialists: 0 } })
  let asked = 0, answered = 0
  const settled = () => asked > 0 && asked === answered
  await page.route('**/api/swarm?swarm=commodity*', (route) => route.fulfill({ json: graph('commodity') }))
  await page.route(/\/api\/(swarm|tickers)$/, async (route) => {
    asked++
    await new Promise((done) => setTimeout(done, 700))
    await route.fulfill({ json: route.request().url().endsWith('tickers') ? { tickers: [{ ticker: 'AMZN' }], emptyState: false } : graph('research') })
    answered++
  })
  await page.goto('/')
  const version = () => page.evaluate(() => (window as Window & { __WEB_BUILD__?: string }).__WEB_BUILD__).catch(() => 'reloading')
  const check = () => page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); await useStore.getState()._tickHealth() }).catch(() => {})
  const hide = (hidden: boolean) => page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await expect.poll(() => page.evaluate(async () => (await import('/src/lib/store.ts')).useStore.getState().swarms.length)).toBe(2)
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'commodity', constellationSwarm: 'commodity', selectedTicker: 'GOLD', openOutput: { title: 'Gold thesis', body: '# Gold' } })
  })

  // In use: the tab stays as it is, and the menu offers the reload.
  await check()
  await page.locator('.barmenu__trigger', { hasText: 'Status' }).click()
  const offer = page.getByRole('button', { name: /Load the newest version/ })
  await expect(offer).toBeVisible()
  expect(await offer.evaluate((el) => el.scrollWidth <= el.clientWidth), 'the row fits its menu').toBe(true)
  // A report left open holds it off even when the tab is hidden, and so does an update still being installed.
  await hide(true); await check()
  expect(await version()).toBe('old')
  await page.evaluate(async () => { const { useStore } = await import('/src/lib/store.ts'); useStore.setState({ openOutput: null }) })
  pending = true; await check()
  expect(await version()).toBe('old')
  pending = false
  // So does a statement still on its way up, which shows its progress and is therefore not a fetch.
  let uploaded = () => {}
  const arrived = new Promise<void>((done) => { uploaded = done })
  await page.route('**/api/portfolio/statements', async (route) => { await arrived; await route.fulfill({ json: {} }) })
  const upload = page.evaluate(async () => { await (await import('/src/lib/api.ts')).api.uploadStatements([new File(['x'], 'june.csv')]) })
  await expect.poll(() => page.evaluate(async () => (await import('/src/lib/performance.ts')).writesInFlight())).toBe(1)
  await check()
  expect(await version()).toBe('old')
  uploaded(); await upload

  await expect.poll(settled).toBe(true)
  asked = answered = 0
  await check()
  await expect.poll(version).toBe('new')
  await expect.poll(settled, 'the slow research answers arrive after the place is restored').toBe(true)
  await expect.poll(() => page.evaluate(async () => {
    const s = (await import('/src/lib/store.ts')).useStore.getState()
    return `${s.activeSwarm} ${s.selectedTicker} ${s.graph?.masterSynthesizer.name} ${s.tickers.length} ${s.newVersionReady}`
  })).toBe('commodity GOLD commodity 1 false')
})

test('the open tab and a commodity selected behind the screener survive the move to a new version', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { __ENGINE_LIVE__: true, __WEB_BUILD__: sessionStorage.getItem('nsw.reload.for') ?? 'old' })
  })
  await page.route('**/api/health', (route) => route.fulfill({ json: { ok: true, webBuild: 'new' } }))
  await page.route('**/api/swarms', (route) => route.fulfill({ json: [
    { id: 'screener', label: 'Screener', unit: 'signal', order: 0, layout: 'flow' },
    { id: 'research', label: 'Research', unit: 'ticker', order: 1, layout: 'constellation' },
    { id: 'commodity', label: 'Commodity', unit: 'commodity', order: 2, layout: 'constellation' } ] }))
  await page.route('**/api/swarm?swarm=commodity*', (route) => route.fulfill({ json: {
    modules: [], masterSynthesizer: { name: 'commodity', description: '' }, totals: { modules: 0, agents: 0, specialists: 0 } } }))
  await page.goto('/')
  const read = () => page.evaluate(async () => {
    const s = (await import('/src/lib/store.ts')).useStore.getState()
    const { __WEB_BUILD__: version } = window as Window & { __WEB_BUILD__?: string }
    return [version, s.activeSwarm, s.scSelectedSignal, s.themesView, s.calendarOpen, s.ideasOpen, s.universeView, s.selectedTicker].join(' ')
  }).catch(() => 'reloading')
  await expect.poll(() => page.evaluate(async () => (await import('/src/lib/store.ts')).useStore.getState().swarms.length)).toBe(3)

  // GOLD was picked before going to the screener, and a check was opened there. Each stop is a tab one can be on.
  await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    useStore.setState({ activeSwarm: 'screener', scSelectedSignal: 'SIG-1', constellationSwarm: 'commodity', selectedTicker: 'GOLD' })
  })
  // A list the person narrowed or switched holds the move off: that choice lives only on this page.
  const rail = page.locator('.evrail')
  await rail.getByRole('radio', { name: 'All', exact: true }).click()
  await expect(rail).toHaveAttribute('data-holds-reload', 'true')
  await page.evaluate(async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
    await (await import('/src/lib/store.ts')).useStore.getState()._tickHealth()
  })
  expect(await read()).toMatch(/^old /)
  await rail.getByRole('radio', { name: 'News', exact: true }).click()
  await expect(rail).not.toHaveAttribute('data-holds-reload', 'true')
  for (const [tab, back] of [
    [{ themesView: 'board', calendarOpen: false, ideasOpen: false, universeView: 'events' }, 'SIG-1 board false false events'],
    [{ themesView: null, calendarOpen: true, ideasOpen: false, universeView: 'events' }, 'SIG-1  true false events'],
    [{ themesView: null, calendarOpen: false, ideasOpen: false, universeView: 'model' }, 'SIG-1  false false model'],
  ] as const) {
    await page.evaluate(async (tab) => {
      const { useStore } = await import('/src/lib/store.ts')
      sessionStorage.removeItem('nsw.reload.for')
      Object.assign(window, { __WEB_BUILD__: 'old' })
      useStore.setState(tab)
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      void useStore.getState()._tickHealth()
    }, tab)
    await expect.poll(read).toBe(`new screener ${back} `)
  }

  await page.evaluate(async () => { (await import('/src/lib/store.ts')).useStore.getState().switchSwarm('commodity') })
  await expect.poll(() => page.evaluate(async () => {
    const s = (await import('/src/lib/store.ts')).useStore.getState()
    return `${s.activeSwarm} ${s.constellationSwarm} ${s.selectedTicker} ${s.graph?.masterSynthesizer.name}`
  })).toBe('commodity commodity GOLD commodity')
})
