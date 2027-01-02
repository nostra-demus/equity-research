import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { REQUIRED_FILES } from './fixtures/fixture-contract.mjs'

type Provider = 'claude' | 'codex'

interface FixtureState {
  provider: Provider
  updating: boolean
  pending: unknown[]
  activity: { status: string }[]
  resumable: { runRoot: string }[]
  spawnCount: number
  launchPosts: number
  continuationPosts: number
  normalizedEventTypes: string[]
  sourceRunRoot: string
  targetRunRoot: string
  partialHashBefore: string | null
  partialHashAfter: string | null
  artifacts: Record<string, boolean>
  provenance: { provider?: string; profileKey?: string } | null
  phase: 'idle' | 'full_first_module_done' | 'full_interrupted' | 'resume_first_module_done' | 'finished' | 'empty_blocked' | 'legacy_nonempty_blocked'
  active: { runId: string; status: string }[]
  readinessDecisionPosts: number
}

async function reset(request: APIRequestContext, provider: Provider): Promise<void> {
  const response = await request.post('http://127.0.0.1:8899/api/e2e/reset', { data: { provider } })
  expect(response.ok()).toBeTruthy()
}

async function state(request: APIRequestContext): Promise<FixtureState> {
  return request.get('http://127.0.0.1:8899/api/e2e/state').then((response) => response.json())
}

async function waitForState(
  request: APIRequestContext,
  predicate: (value: FixtureState) => boolean,
): Promise<FixtureState> {
  let last = await state(request)
  await expect.poll(async () => {
    last = await state(request)
    return predicate(last)
  }).toBe(true)
  return last
}

async function reloadReady(page: Page): Promise<void> {
  await page.reload()
  await expect(page.getByTestId('lifecycle-harness')).toHaveAttribute('data-ready', 'yes')
}

test.describe.configure({ mode: 'serial' })

test('an Access login redirect is sign-in expiry, not an engine outage', async ({ page, request }) => {
  await reset(request, 'claude')
  await page.goto('/e2e/lifecycle.html?provider=claude')
  await expect(page.getByTestId('lifecycle-harness')).toHaveAttribute('data-ready', 'yes')
  let loginRequests = 0
  // A different origin with no CORS grant reproduces the browser's real Access redirect failure.
  await page.route('http://127.0.0.1:8899/access-login', async (route) => {
    loginRequests++
    await route.fulfill({ contentType: 'text/html', body: '<h1>Sign in</h1>' })
  })
  await page.route('**/api/health', (route) => route.fulfill({
    status: 302, headers: { location: 'http://127.0.0.1:8899/access-login' },
  }))
  const health = await page.evaluate(async () => {
    const { useStore } = await import('/src/lib/store.ts')
    await useStore.getState()._tickHealth()
    return useStore.getState().health
  })
  expect(health).toBe('session-expired')
  expect(loginRequests).toBe(0) // The health probe must not follow Access into a cross-origin CORS error.
  expect((await state(request)).spawnCount).toBe(0)
})

// The phone starts the same paid run as the desktop, so it asks the same way first: Run opens the sheet with what
// will run and its price, a provider whose last answer was a failure is checked again by itself, and only the
// second tap spends.
const confirmPhoneRun = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Run Supply Demand' })
async function openPhoneRun(page: Page, lastCheck: 'available' | 'unavailable', check: Promise<void> = Promise.resolve()): Promise<string[]> {
  const profiles = {
    claude: { key: 'claude:opus:default', parentModel: 'opus', parentReasoning: 'default' },
    codex: { key: 'codex|gpt-6.2-sol:max|gpt-6.1-terra:xhigh', parentModel: 'gpt-6.2-sol', parentReasoning: 'max', specialistModel: 'gpt-6.1-terra', specialistReasoning: 'xhigh' },
  }
  const status = (provider: Provider, availability: string) => {
    const profile = profiles[provider]
    return {
      provider, label: provider, enabled: true, available: availability === 'available', availability, checked: true,
      reason: availability === 'available' ? null : 'Not signed in.', usage: null, profile, defaultProfileKey: profile.key,
      profiles: [{ key: profile.key, label: provider, description: provider, model: profile.parentModel, reasoningLevel: profile.parentReasoning, executionProfile: profile }],
    }
  }
  const chat = (id: string, subject: string) => ({ id, user: 'local', userVia: 'local', swarm: 'commodity', subject, scope: 'module', module: 'supply-demand', title: `${subject} supply`, preview: '', lastPreview: '', createdAt: 1, updatedAt: 1, messageCount: 0, costUsd: 0, messages: [] })
  const chats = [chat('c1', 'GOLD'), chat('c2', 'SUGAR')]
  const answers: Record<string, unknown> = {
    '/api/providers': { providers: [status('claude', lastCheck), status('codex', 'unavailable')] },
    '/api/providers/claude/check': status('claude', 'available'),
    '/api/swarms': [], '/api/tickers': { tickers: [] }, '/api/whoami': { user: 'local' },
    '/api/chats': { conversations: chats, total: 2, allTime: 2, users: ['local'], subjects: ['GOLD', 'SUGAR'], earliest: 1 },
    '/api/chats/c1': chats[0], '/api/chats/c2': chats[1],
    '/api/chat/scopes': { ticker: 'GOLD', runRoot: null, run: { present: false }, modules: [], orbs: [] },
  }
  const launches: string[] = []
  await page.addInitScript(() => { Object.assign(window, { __ENGINE_LIVE__: true }) })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/api/launch') {
      const { provider, ticker } = route.request().postDataJSON()
      launches.push(`${provider} ${ticker}`)
      return route.fulfill({ status: 409, json: { error: 'fixture engine received the run' } })
    }
    if (pathname === '/api/providers/claude/check') await check
    return route.fulfill(pathname in answers ? { json: answers[pathname] } : { status: 404, json: {} })
  })
  await page.goto('/m/')
  await openPhoneChat(page, 'GOLD')
  await page.getByRole('button', { name: /^Run Supply Demand/ }).click()
  return launches
}

async function openPhoneChat(page: Page, subject: string): Promise<void> {
  await page.getByRole('button', { name: 'Saved chats' }).click()
  await page.getByText(`${subject} supply`).click()
  await expect(page.getByRole('button', { name: 'Choose what to ask about' })).toContainText(subject)
}

for (const lastCheck of ['available', 'unavailable'] as const) {
  test(`phone Run reaches the engine when the last provider check said ${lastCheck}`, async ({ page }) => {
    const launches = await openPhoneRun(page, lastCheck)
    // The sheet names what will run. There is nothing to choose: no provider switch and no model list.
    await expect(page.getByRole('dialog').locator('.runwith__line')).toContainText('Claude')
    await expect(page.getByRole('dialog').getByRole('radio')).toHaveCount(0)
    expect(launches).toEqual([])
    await confirmPhoneRun(page).click()
    await expect(page.getByText('fixture engine received the run')).toBeVisible()
    expect(launches).toEqual(['claude GOLD'])
  })
}

test('phone Run cannot start before the check answers, and starts nothing when it is closed', async ({ page }) => {
  let finishCheck = () => {}
  const launches = await openPhoneRun(page, 'unavailable', new Promise<void>((resolve) => { finishCheck = resolve }))
  await expect(page.getByRole('button', { name: 'Checking…' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await openPhoneChat(page, 'SUGAR')
  await page.getByRole('button', { name: /^Run Supply Demand/ }).click()
  finishCheck()
  await confirmPhoneRun(page).click()
  await expect(page.getByText('fixture engine received the run')).toBeVisible()
  expect(launches).toEqual(['claude SUGAR'])
})

for (const provider of ['claude', 'codex'] as const) {
  test(`${provider} has the same exact-root queued interruption and continuation lifecycle`, async ({ page, request }) => {
    await reset(request, provider)
    await page.goto(`/e2e/lifecycle.html?provider=${provider}`)
    await expect(page.getByTestId('lifecycle-harness')).toHaveAttribute('data-ready', 'yes')

    await page.getByTestId('run-full').click()
    const launchDialog = page.locator('.modal').filter({ hasText: 'Run full research on KAR' })
    await expect(launchDialog).toBeVisible()
    await expect(launchDialog.locator('.runwith__line')).toContainText(provider === 'claude' ? 'Claude' : 'Codex')
    await expect(launchDialog.getByRole('radio')).toHaveCount(0) // nobody chooses the provider or the model
    if (provider === 'codex') {
      await expect(launchDialog).toContainText('In your plan')
      await expect(launchDialog).not.toContainText('$')
    }
    const start = page.getByRole('button', { name: 'Start after the update' })
    await expect(start).toBeDisabled() // A full run always needs the subject typed first, for either provider.
    await page.getByLabel('Type KAR to confirm').fill('KAR')
    await start.click()

    await expect(page.getByText('Waiting for update').first()).toBeVisible()
    let fixture = await waitForState(request, (value) => value.pending.length === 1)
    expect(fixture.spawnCount).toBe(0)
    expect(fixture.launchPosts).toBe(1)
    expect(fixture.continuationPosts).toBe(0)

    // The durable request is server truth: a browser refresh cannot lose it or invent an active run.
    await reloadReady(page)
    await expect(page.getByText('Waiting for update').first()).toBeVisible()
    fixture = await state(request)
    expect(fixture.spawnCount).toBe(0)
    expect(fixture.pending).toHaveLength(1)

    const deployed = await request.post('http://127.0.0.1:8899/api/e2e/deploy')
    expect(deployed.ok()).toBeTruthy()
    fixture = await waitForState(request, (value) => value.phase === 'full_first_module_done' && value.active.length === 1)
    expect(fixture.readinessDecisionPosts).toBe(0)

    // One module has landed. A non-empty shared report cannot interrupt the remaining Full chain, and a
    // refresh must reconnect to the same live attempt without inventing a data-decision modal.
    await reloadReady(page)
    await expect(page.getByText('Business identity').first()).toBeVisible()
    await expect(page.locator('.rdg')).toHaveCount(0)
    fixture = await state(request)
    expect(fixture.readinessDecisionPosts).toBe(0)

    const interrupted = await request.post('http://127.0.0.1:8899/api/e2e/interrupt-full')
    expect(interrupted.ok()).toBeTruthy()
    fixture = await waitForState(request, (value) => value.spawnCount === 1 && value.resumable.length === 1)
    expect(fixture.sourceRunRoot).toBe('analyses/KAR_2026-08-28')
    expect(fixture.targetRunRoot).toBe(fixture.sourceRunRoot)
    expect(fixture.partialHashBefore).toMatch(/^sha256:[a-f0-9]{64}$/)
    expect(fixture.normalizedEventTypes).toEqual(expect.arrayContaining(['session', 'tool-use', 'result']))

    // Activity and Continue survive reconnect and target yesterday's exact saved root.
    await reloadReady(page)
    const completeRun = page.getByRole('button').filter({ hasText: 'Complete run' })
    await expect(completeRun).toBeVisible()
    await completeRun.click()
    await expect(page.getByRole('dialog')).toContainText('are done and kept')
    await expect(page.getByRole('dialog')).toContainText(provider === 'claude' ? 'Opus' : 'Sol + Terra')
    await page.getByRole('button', { name: 'Complete remaining work' }).click()

    fixture = await waitForState(request, (value) => value.phase === 'resume_first_module_done' && value.active.length === 1)
    expect(fixture.readinessDecisionPosts).toBe(0)
    await reloadReady(page)
    await expect(page.getByText('Business identity').first()).toBeVisible()
    await expect(page.locator('.rdg')).toHaveCount(0)
    fixture = await state(request)
    expect(fixture.continuationPosts).toBe(1)
    expect(fixture.readinessDecisionPosts).toBe(0)

    const finished = await request.post('http://127.0.0.1:8899/api/e2e/finish-resume')
    expect(finished.ok()).toBeTruthy()

    // Wait on the handler's LAST mutation, not on counters it bumps on the way in. `continuationPosts`
    // is incremented before the receipt is even validated and `spawnCount` before the fake CLI is awaited,
    // so polling those two can observe a half-applied continuation — receipt accepted and provider spawned,
    // but `resumable`, `partialHashAfter` and `activity` not yet written. The settled marker is the 'done'
    // activity row, which the route assigns after every other field.
    fixture = await waitForState(request, (value) => value.spawnCount === 2 && value.continuationPosts === 1
      && value.activity[0]?.status === 'done')
    expect(fixture.launchPosts).toBe(1) // Continue never fell back to generic /api/launch.
    expect(fixture.pending).toHaveLength(0)
    expect(fixture.resumable).toHaveLength(0)
    expect(fixture.partialHashAfter).toBe(fixture.partialHashBefore)
    for (const required of REQUIRED_FILES) expect(fixture.artifacts[required], required).toBe(true)
    expect(fixture.provenance).toMatchObject({ provider })
    expect(fixture.provenance?.profileKey).toContain(provider === 'claude' ? 'claude:opus' : 'codex|gpt-6.2-sol')
    expect(fixture.normalizedEventTypes.filter((type) => type === 'session')).toHaveLength(2)
    expect(fixture.normalizedEventTypes.filter((type) => type === 'result')).toHaveLength(2)

    await reloadReady(page)
    await expect(page.locator('.apill').filter({ hasText: 'done' }).first()).toBeVisible()

    // Empty data is the only normal user decision. The elected owner survives refresh as one concise
    // modal; a zero-data run cannot bypass the gate with "Run anyway".
    const empty = await request.post('http://127.0.0.1:8899/api/e2e/block-empty')
    expect(empty.ok()).toBeTruthy()
    await reloadReady(page)
    await expect(page.locator('.rdg')).toContainText('No usable data found')
    await expect(page.locator('.rdg')).toContainText('add company files')
    await expect(page.locator('.rdg')).not.toContainText('Run anyway')
    fixture = await state(request)
    expect(fixture.phase).toBe('empty_blocked')
    expect(fixture.readinessDecisionPosts).toBe(0)

    // If the resolved frame is lost, polling must reconcile the exact snapshot. A confirmed 404 closes the
    // stale empty prompt; one transient empty active list alone is never treated as proof.
    const dropped = await request.post('http://127.0.0.1:8899/api/e2e/drop-active')
    expect(dropped.ok()).toBeTruthy()
    await expect(page.locator('.rdg')).toHaveCount(0, { timeout: 8_000 })

    // Deploy skew: an older server can park a chained run on a non-empty parser warning. The browser never
    // asks the user to override it; it makes one safe pre-spend recheck attempt, then stays visibly in
    // compatibility recovery while exact status polling continues. The attempt is one per page, so the open
    // page is left first: on a slow machine it would spend its own attempt before the reload, and be counted.
    const lifecycleUrl = page.url()
    await page.goto('about:blank')
    const legacy = await request.post('http://127.0.0.1:8899/api/e2e/block-legacy-nonempty')
    expect(legacy.ok()).toBeTruthy()
    await page.goto(lifecycleUrl)
    await expect(page.getByTestId('lifecycle-harness')).toHaveAttribute('data-ready', 'yes')
    await expect(page.locator('.rdg')).toHaveCount(0)
    await expect(page.getByText(/waiting for the engine to finish updating/i).first()).toBeVisible()
    fixture = await waitForState(request, (value) => value.readinessDecisionPosts === 1)
    expect(fixture.phase).toBe('legacy_nonempty_blocked')
  })
}
