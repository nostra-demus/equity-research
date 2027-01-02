import assert from 'node:assert/strict'

const values = new Map<string, string>()
const previousWindow = (globalThis as any).window
const previousDocument = (globalThis as any).document
const previousStorage = (globalThis as any).localStorage

;(globalThis as any).window = {
  __ENGINE_LIVE__: true,
  WebGLRenderingContext: undefined,
  addEventListener: () => {},
  matchMedia: () => ({ matches: true }),
}
;(globalThis as any).document = {
  hidden: false,
  addEventListener: () => {},
  createElement: () => ({ getContext: () => null }),
}
;(globalThis as any).localStorage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => { values.set(key, value) },
}

const { api } = await import('./api')
const { emptyProviders, providerCatalogFallback } = await import('./provider')
const { CODEX_EXECUTION_PROFILE, CODEX_SOL_ONLY_EXECUTION_PROFILE } = await import('./testProfiles')
const { providerCatalogNeedsRediscovery, useStore } = await import('./store')

const originalProviders = api.providers
const originalProviderCheck = api.providerCheck
const originalEstimate = api.estimate
const originalLaunch = api.launch
const originalUsage = api.providerUsage
const originalCancelSubject = api.cancelSubject
const originalPromoteIdea = api.promoteIdea
const originalRefreshActiveRuns = useStore.getState().refreshActiveRuns
const originalScRefreshBoard = useStore.getState().scRefreshBoard

try {
  // A choice left in the browser by an older version of the app is never read.
  values.set('nsw.runProvider', 'codex')
  values.set('nsw.runProfile.claude', 'claude:sonnet:default')
  assert.equal(useStore.getState().runProvider, 'claude')
  assert.equal(useStore.getState().runProfileKeys.claude, 'claude:opus:default')
  let estimateCalls = 0
  api.estimate = async () => { estimateCalls++; throw new Error('must not estimate') }
  useStore.setState({
    staticMode: false,
    health: 'online',
    runProvider: 'codex',
    providers: emptyProviders(),
    selectedTicker: 'AAA',
    activeSwarm: 'research',
    selectToken: 1,
    activeRuns: {},
    launchPending: null,
  })
  await useStore.getState().requestFull()
  assert.equal(estimateCalls, 0, 'Codex cannot race a launch ahead of provider discovery')

  api.providers = async () => providerCatalogFallback('old server')
  await useStore.getState().refreshProviders()
  assert.equal(useStore.getState().runProvider, 'claude', 'an old server runs Claude only')
  assert.equal(useStore.getState().providers.codex.available, false)

  const bothAvailable = {
    claude: { provider: 'claude' as const, enabled: true, available: true, checked: true, status: 'available', profile: { key: 'claude:opus:default', parentModel: 'opus', parentReasoning: 'default' } },
    codex: { provider: 'codex' as const, enabled: true, available: true, checked: true, status: 'available', profile: CODEX_EXECUTION_PROFILE },
    catalogState: 'valid' as const,
  }
  assert.equal(providerCatalogNeedsRediscovery(emptyProviders()), true)
  assert.equal(providerCatalogNeedsRediscovery(providerCatalogFallback('old server')), false)
  assert.equal(providerCatalogNeedsRediscovery(bothAvailable), false)
  assert.equal(providerCatalogNeedsRediscovery({
    ...bothAvailable,
    codex: { ...bothAvailable.codex, available: false, status: 'unknown' },
  }), true, 'a passive background probe is rediscovered until it reaches a definitive provider state')
  estimateCalls = 0
  useStore.setState({
    staticMode: false,
    health: 'updating',
    runProvider: 'claude',
    providers: bothAvailable,
    selectedTicker: 'AAA',
    activeSwarm: 'research',
    selectToken: 1,
    activeRuns: {},
    launchPending: null,
  })
  await useStore.getState().requestFull()
  assert.equal(estimateCalls, 0, 'a reviewed deployment blocks launch planning before any spend boundary')
  let promoteCalls = 0
  api.promoteIdea = async () => { promoteCalls++; throw new Error('must not promote') }
  await assert.rejects(
    () => useStore.getState().scPromoteIdea({ idea_id: 'IDEA-1' } as any),
    /update in progress/i,
  )
  assert.equal(promoteCalls, 0, 'a reviewed deployment blocks direct signal promotion before the paid boundary')
  let cancelCalls = 0
  api.cancelSubject = async () => { cancelCalls++; return { ok: true, cancelled: ['run-1'] } }
  useStore.setState({ refreshActiveRuns: async () => {}, scRefreshBoard: async () => {} })
  await useStore.getState().cancelSignalRun('SIG-1')
  assert.equal(cancelCalls, 1, 'a reviewed deployment keeps cancellation available while new admission is closed')

  useStore.setState({ runProvider: 'codex', providers: bothAvailable })
  api.providers = async () => { throw Object.assign(new Error('gateway'), { status: 503 }) }
  await useStore.getState().refreshProviders()
  assert.equal(useStore.getState().providers.catalogState, 'unknown', 'a transient catalogue failure is not legacy fallback')
  assert.equal(useStore.getState().providers.claude.available, false, 'transient catalogue failure blocks Claude too')
  assert.equal(useStore.getState().providers.codex.available, false)
  assert.equal(useStore.getState().runProvider, 'codex', 'a list that could not be read says nothing about who can run')

  useStore.setState({ runProvider: 'codex', providers: bothAvailable })
  api.providerCheck = async () => { throw new Error('transient') }
  await useStore.getState().refreshProviders('codex')
  const afterTargetedFailure = useStore.getState()
  assert.equal(afterTargetedFailure.providers.codex.available, false)
  assert.equal(afterTargetedFailure.providers.codex.reason, 'Availability check failed')
  assert.equal(afterTargetedFailure.providers.codex.status, 'unknown', 'a check that got no answer is not a verdict')
  assert.equal(providerCatalogNeedsRediscovery(afterTargetedFailure.providers), true, 'so the cockpit keeps asking')
  assert.equal(afterTargetedFailure.providers.claude.available, true, 'targeted failure leaves Claude untouched')
  assert.equal(afterTargetedFailure.runProvider, 'claude', 'new runs go to the provider that can run, by themselves')

  const codexRefused = {
    ...bothAvailable,
    codex: { ...bothAvailable.codex, available: false, status: 'unavailable', reason: 'ChatGPT login required.' },
  }
  assert.equal(providerCatalogNeedsRediscovery(codexRefused), true,
    'a refused provider is asked about again, so Run buttons do not stay grey until a reload')
  assert.equal(providerCatalogNeedsRediscovery({ ...codexRefused, codex: { ...codexRefused.codex, enabled: false } }), false,
    'a provider that is switched off on this server is not polled')
  // --- the app picks the provider; nobody does ---
  const option = (executionProfile: any) => ({
    key: executionProfile.key, label: executionProfile.parentModel, description: 'For the test',
    model: executionProfile.parentModel, reasoningLevel: executionProfile.parentReasoning, executionProfile,
  })
  const claudeReady = { ...bothAvailable.claude, defaultProfileKey: 'claude:opus:default', profiles: [option(bothAvailable.claude.profile)] }
  const codexReady = {
    ...bothAvailable.codex,
    defaultProfileKey: CODEX_EXECUTION_PROFILE.key,
    profiles: [CODEX_EXECUTION_PROFILE, CODEX_SOL_ONLY_EXECUTION_PROFILE].map(option),
  }
  const claudeOut = { ...claudeReady, available: false, status: 'unavailable', reason: 'Not logged in' }
  const codexOut = { ...codexReady, available: false, status: 'unavailable', reason: 'ChatGPT login required.' }
  const bothReady = { claude: claudeReady, codex: codexReady, catalogState: 'valid' as const }
  // Codex is the app's choice here because Claude is switched off on this server.
  const onlyCodex = { ...bothReady, claude: { ...claudeOut, enabled: false, reason: undefined } }
  const quiet = { launchConfirm: null, resumeConfirm: null, thesisPlanOpen: false, launchPending: null, toast: null }
  const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
  api.providerUsage = async () => null
  const follow = async (catalog: any, from: 'claude' | 'codex') => {
    useStore.setState({ ...quiet, runProvider: from, providers: emptyProviders() })
    api.providers = async () => catalog
    await useStore.getState().refreshProviders()
    return useStore.getState().runProvider
  }
  assert.equal(await follow(bothReady, 'codex'), 'claude', 'both can run: Claude')
  assert.equal(await follow({ ...bothReady, claude: claudeOut }, 'claude'), 'codex', 'Claude cannot run: new runs move to Codex')
  assert.equal(await follow({ ...bothReady, codex: codexOut }, 'codex'), 'claude')
  assert.equal(await follow({ ...bothReady, claude: claudeOut, codex: codexOut }, 'codex'), 'claude', 'neither can: Claude, whose reason is shown')
  assert.equal(await follow({ ...onlyCodex, codex: codexOut }, 'claude'), 'codex', 'a provider that is switched off is never the one shown')
  assert.equal(useStore.getState().runProfileKeys.codex, CODEX_EXECUTION_PROFILE.key, 'each provider runs the server default, its newest model')

  // A plan that is used up hands new runs over, and takes them back when it opens again.
  useStore.setState({ ...quiet, runProvider: 'claude', providers: bothReady, credit: null })
  api.providerUsage = async () => ({ ok: false, checked: true })
  await useStore.getState().readPlanUsage('claude')
  assert.equal(useStore.getState().runProvider, 'codex', 'Claude plan used up: Codex')
  api.providerUsage = async () => ({ ok: true, checked: true, utilization: 0.1 })
  await useStore.getState().readPlanUsage('claude')
  assert.equal(useStore.getState().runProvider, 'claude', 'limit open again: back to Claude')
  api.providerUsage = async () => null

  // --- a Run click opens the popup at once; the provider is checked behind it ---
  const codexUnchecked = { ...onlyCodex, codex: { ...codexReady, available: false, status: 'unknown' } }
  const clickRun = (state: Record<string, unknown> = {}) => useStore.setState({
    ...quiet, staticMode: false, health: 'online', runProvider: 'codex',
    runProfileKeys: { claude: 'claude:opus:default', codex: CODEX_EXECUTION_PROFILE.key },
    selectedTicker: 'SUGAR', activeSwarm: 'commodity', selectToken: 7, activeRuns: {},
    providers: onlyCodex, ...state,
  })
  let checks = 0
  let launches = 0
  api.launch = async () => { launches++; throw new Error('test stops here') }
  const quoted: string[] = []
  api.estimate = async (kind, ticker, selection) => {
    estimateCalls++
    quoted.push(selection.expectedProfileKey!)
    return {
      kind, ticker, swarm: 'commodity', provider: selection.provider, profileKey: selection.expectedProfileKey,
      model: selection.model, reasoningLevel: selection.reasoningLevel, executionProfile: selection.executionProfile,
      agentCount: 21, estCostUsdRange: [0, 0], estMinutesRange: [0, 0], willCommitToMain: true, estCommits: 1,
      requiresTypedConfirm: true, creditPreflight: { ok: true, checked: true },
    } as any
  }
  const priced = api.estimate
  const popup = () => {
    const open = useStore.getState().launchConfirm
    assert.ok(open?.kind === 'full', 'the popup is open')
    return open
  }
  // The popup opens with Codex's models straight away. Its check runs behind it, and Launch waits for it.
  let answerCheck!: (value: any) => void
  estimateCalls = 0
  api.providerCheck = () => { checks++; return new Promise<any>((resolve) => { answerCheck = resolve }) }
  clickRun({ providers: codexUnchecked })
  await useStore.getState().requestFull()
  assert.equal(estimateCalls, 1)
  assert.equal(popup().selection.model, 'gpt-6.2-sol', 'the models show before the check has finished')
  assert.equal(checks, 1, 'opening the popup starts the check')
  await useStore.getState().confirmFull()
  assert.equal(launches, 0, 'nothing can start while the check is still running')
  answerCheck(codexReady)
  await settle()
  assert.equal(popup().selection.provider, 'codex')
  await useStore.getState().confirmFull()
  assert.equal(launches, 1, 'and it can start as soon as the check passes, without reopening the popup')

  // The popup's provider turns out not to run and the other one does: the popup moves by itself, with its
  // own plan, and nobody is asked to choose.
  checks = 0
  launches = 0
  api.providerCheck = async (provider) => { checks++; return (provider === 'claude' ? claudeOut : codexReady) as any }
  clickRun({ runProvider: 'claude', providers: { ...bothReady, claude: { ...claudeReady, available: false, status: 'unknown' } } })
  await useStore.getState().requestFull()
  await settle()
  assert.equal(checks, 1, 'only the provider in doubt is asked')
  assert.equal(useStore.getState().runProvider, 'codex')
  assert.equal(popup().selection.provider, 'codex', 'the open popup moves to the provider that can run')
  assert.equal(popup().preflight.provider, 'codex', 'with its own plan')
  assert.equal(useStore.getState().toast, null, 'and says nothing about it: the popup shows what runs')
  await useStore.getState().confirmFull()
  assert.equal(launches, 1)

  // Neither can run: the popup stays, closed, with the first provider's reason. It is asked once, not in a loop.
  checks = 0
  launches = 0
  api.providerCheck = async (provider) => { checks++; return (provider === 'claude' ? claudeOut : codexOut) as any }
  clickRun({ runProvider: 'claude', providers: { ...bothReady, claude: { ...claudeReady, available: false, status: 'unknown' }, codex: codexOut } })
  await useStore.getState().requestFull()
  await settle()
  assert.equal(checks, 1)
  assert.equal(popup().selection.provider, 'claude')
  assert.equal(useStore.getState().providers.claude.reason, 'Not logged in')
  await useStore.getState().confirmFull()
  assert.equal(launches, 0)

  // The popup is on the second provider because the first said no. When the second stops running too, the
  // popup is not moved back to a provider that cannot run either: it stays, closed, and is not priced again.
  launches = 0
  api.providerCheck = async (provider) => (provider === 'claude' ? claudeOut : codexOut) as any
  clickRun({ runProvider: 'codex', providers: { ...bothReady, claude: claudeOut } })
  await useStore.getState().requestFull()
  await settle()
  assert.equal(popup().selection.provider, 'codex')
  const readBefore = popup().preflight
  await useStore.getState().refreshProviders('codex')
  await settle()
  assert.equal(popup().selection.provider, 'codex', 'nothing better to move to')
  assert.equal(popup().preflight, readBefore, 'and no new plan was read for a provider that cannot run')
  await useStore.getState().confirmFull()
  assert.equal(launches, 0)

  // While the move is being priced, the old plan cannot be launched under the new provider.
  launches = 0
  api.providerCheck = async (provider) => (provider === 'claude' ? claudeOut : codexReady) as any
  clickRun({ runProvider: 'claude', providers: bothReady })
  await useStore.getState().requestFull()
  assert.equal(popup().selection.provider, 'claude')
  let answerPrice!: () => void
  api.estimate = (...args) => new Promise((resolve) => { answerPrice = () => resolve(priced(...args)) })
  await useStore.getState().refreshProviders('claude') // Claude stops running while the popup is open
  assert.equal(popup().pricing, true)
  assert.equal(popup().selection.provider, 'codex', 'the popup moves at once')
  await useStore.getState().confirmFull()
  assert.equal(launches, 0, 'Launch waits for the new plan')
  answerPrice()
  await settle()
  assert.equal(!popup().pricing && popup().preflight.provider, 'codex')
  await useStore.getState().confirmFull()
  assert.equal(launches, 1)

  // A move that cannot be priced leaves the popup as it was, closed, and is not tried again on every check.
  launches = 0
  api.estimate = priced
  clickRun({ runProvider: 'claude', providers: bothReady })
  await useStore.getState().requestFull()
  api.estimate = async () => { estimateCalls++; throw new Error('offline') }
  await useStore.getState().refreshProviders('claude')
  await settle()
  assert.equal(popup().selection.provider, 'claude', 'the popup keeps the plan it has')
  assert.match(useStore.getState().toast?.msg || '', /Couldn't move this run to Codex/)
  await useStore.getState().confirmFull()
  assert.equal(launches, 0, 'and cannot start on a provider that does not run')
  const tried = estimateCalls
  await useStore.getState().refreshProviders('claude')
  await settle()
  assert.equal(estimateCalls, tried, 'one try, not one each time the providers are asked')
  api.estimate = priced

  // A popup whose provider runs is left alone when the first choice comes back.
  api.providerCheck = async (provider) => (provider === 'claude' ? claudeReady : codexReady) as any
  clickRun({ runProvider: 'codex', providers: { ...bothReady, claude: claudeOut } })
  await useStore.getState().requestFull()
  await useStore.getState().refreshProviders('claude')
  await settle()
  assert.equal(useStore.getState().runProvider, 'claude', 'new runs go back to Claude')
  assert.equal(popup().selection.provider, 'codex', 'the popup being read keeps its provider and its price')

  // Whatever an earlier visit left behind, a run uses the newest default; an open popup follows a newer list.
  quoted.length = 0
  const older = (key: string) => key.replace(/6\.\d/g, '5.6')
  clickRun({ providers: emptyProviders(), runProfileKeys: { claude: 'claude:opus:default', codex: older(CODEX_SOL_ONLY_EXECUTION_PROFILE.key) } })
  api.providers = async () => (onlyCodex)
  await useStore.getState().requestFull()
  assert.deepEqual(quoted, [CODEX_EXECUTION_PROFILE.key], 'an old saved model is not used')
  const newer = JSON.parse(JSON.stringify(codexReady).replaceAll('gpt-6.2-sol', 'gpt-7-sol'))
  api.providerCheck = async () => newer
  await useStore.getState().refreshProviders('codex')
  await settle()
  assert.equal(popup().selection.model, 'gpt-7-sol', 'an open popup follows the newest list')
  assert.equal(popup().preflight.profileKey, 'codex|gpt-7-sol:max|gpt-6.1-terra:xhigh', 'and is priced again for it')

  // A click that starts a run without a popup: the app asks again and goes ahead on whichever can run.
  const scoped = { selectedTicker: 'AAA', activeSwarm: 'research', dataNeeds: null }
  for (const click of [useStore.getState().runScopedRerun, useStore.getState().prepareScopedRerun]) {
    checks = 0
    api.providerCheck = async (provider) => { checks++; return (provider === 'claude' ? claudeOut : codexOut) as any }
    clickRun({ ...scoped, runProvider: 'claude', providers: { ...bothReady, claude: claudeOut, codex: codexOut } })
    await click()
    assert.equal(checks, 2, 'a click asks each provider again, once')
    assert.equal(useStore.getState().toast?.msg, 'Neither Claude nor Codex can run right now, so nothing was started. Claude: Not logged in.')

    checks = 0
    api.providerCheck = async () => { checks++; return codexOut as any }
    clickRun({ ...scoped, providers: { ...onlyCodex, codex: codexOut } })
    await click()
    assert.equal(checks, 1, 'a provider that is switched off is not asked')
    assert.equal(useStore.getState().toast?.msg, 'ChatGPT login required. Nothing was started.')

    checks = 0
    api.providerCheck = async (provider) => { checks++; return (provider === 'claude' ? claudeOut : codexReady) as any }
    clickRun({ ...scoped, runProvider: 'claude', providers: { ...bothReady, claude: claudeOut } })
    await click()
    assert.equal(checks, 1)
    assert.equal(useStore.getState().runProvider, 'codex', 'Claude cannot run, Codex can: the app moves by itself')
    // Owner decision, 2027-01-02: the same click goes ahead on the provider that can run. No second click,
    // and never silently: what happens next is said together with which provider it happened on.
    assert.match(useStore.getState().toast?.msg || '', /^Claude can’t run right now, so this run uses Codex\. .*exact call record is missing/,
      'the same click moves on to its own checks, and says which provider it used')
    await click()
    assert.equal(checks, 1, 'the next click needs no further check')
    assert.doesNotMatch(useStore.getState().toast?.msg || '', /can’t run right now/, 'and has no move to announce')

    api.providerCheck = async () => { checks++; return codexReady as any }
    clickRun({ ...scoped, providers: { ...onlyCodex, codex: codexOut } })
    await click()
    assert.match(useStore.getState().toast?.msg || '', /exact call record is missing/, 'an old refusal does not hold a click back once the provider runs')
  }

  // The same for a button that starts a run at once (a news scan): one click, on the provider that can run,
  // with the move named in front of whatever the engine answers. The request itself carries Codex.
  {
    const sent: string[] = []
    const originalSweep = api.launchSweep
    api.launchSweep = (async (selection: any) => {
      sent.push(selection.provider)
      throw Object.assign(new Error('A news scan is already running.'), { body: { code: 'sweep_running' } })
    }) as typeof api.launchSweep
    api.providerCheck = async (provider) => (provider === 'claude' ? claudeOut : codexReady) as any
    clickRun({ activeSwarm: 'screener', runProvider: 'claude', providers: { ...bothReady, claude: claudeOut } })
    await useStore.getState().runSweep()
    assert.deepEqual(sent, ['codex'], 'one click, one request, on the provider that can run')
    assert.equal(useStore.getState().toast?.msg, 'Claude can’t run right now, so this run uses Codex. A news scan is already running.')
    // A click that needed no move says nothing about providers.
    await useStore.getState().runSweep()
    assert.deepEqual(sent, ['codex', 'codex'])
    assert.equal(useStore.getState().toast?.msg, 'A news scan is already running.')
    api.launchSweep = originalSweep
  }

  let answer!: (value: any) => void
  const slowCheck = () => new Promise<any>((resolve) => { answer = resolve })
  const codexOnlyOut = { ...onlyCodex, codex: codexOut }
  api.providerCheck = slowCheck
  clickRun({ ...scoped, providers: codexOnlyOut })
  const firstClick = useStore.getState().runScopedRerun()
  assert.equal(useStore.getState().toast?.msg, 'Checking Codex…')
  await useStore.getState().runScopedRerun()
  assert.match(useStore.getState().toast?.msg || '', /Still checking that a run can start/, 'two clicks never become two runs')
  answer(codexReady)
  await firstClick
  assert.match(useStore.getState().toast?.msg || '', /exact call record is missing/, 'the first click carries on by itself')

  clickRun({ ...scoped, providers: codexOnlyOut })
  const movedOn = useStore.getState().runScopedRerun()
  useStore.setState({ selectedTicker: 'BBB', selectToken: 8 })
  answer(codexReady)
  await movedOn
  assert.match(useStore.getState().toast?.msg || '', /selection changed/)

  // The same for a popup that is still waiting for its model list.
  estimateCalls = 0
  let answerList!: (value: any) => void
  api.providers = () => new Promise<any>((resolve) => { answerList = resolve })
  clickRun({ providers: emptyProviders() })
  const opening = useStore.getState().requestFull()
  useStore.setState({ selectedTicker: 'GOLD', selectToken: 8 })
  answerList(bothReady)
  await opening
  assert.equal(estimateCalls, 0, 'a click on SUGAR never becomes a run on GOLD')
  assert.match(useStore.getState().toast?.msg || '', /selection changed/)
  api.providers = async () => { throw new Error('offline') }
  clickRun({ providers: emptyProviders() })
  await useStore.getState().requestFull()
  assert.match(useStore.getState().toast?.msg || '', /models could not be read just now, so nothing was started/)

  let resolveOld!: (value: any) => void
  let resolveNew!: (value: any) => void
  const oldCheck = new Promise<any>((resolve) => { resolveOld = resolve })
  const newCheck = new Promise<any>((resolve) => { resolveNew = resolve })
  let checkNo = 0
  api.providerCheck = async () => (++checkNo === 1 ? oldCheck : newCheck)
  useStore.setState({ providers: bothAvailable, providersChecking: false })
  const first = useStore.getState().refreshProviders('codex')
  const second = useStore.getState().refreshProviders('codex')
  assert.equal(useStore.getState().providersChecking, true)
  resolveNew({ provider: 'codex', enabled: true, available: false, checked: true, reason: 'ChatGPT login required' })
  await second
  assert.equal(useStore.getState().providersChecking, true, 'an older check still in flight keeps the shared spinner honest')
  resolveOld({ provider: 'codex', enabled: true, available: true, checked: true })
  await first
  assert.equal(useStore.getState().providers.codex.available, false, 'a late old response cannot overwrite the newest provider check')
  assert.equal(useStore.getState().providers.codex.reason, 'ChatGPT login required')
  assert.equal(useStore.getState().providersChecking, false)

  api.providers = async () => bothAvailable
  await useStore.getState().refreshProviders()
  assert.equal(providerCatalogNeedsRediscovery(useStore.getState().providers), false, 'the background re-check stops once both answer')

  console.log('provider store: automatic choice, popup moves, launch block, and status generations passed')
} finally {
  api.providers = originalProviders
  api.providerCheck = originalProviderCheck
  api.estimate = originalEstimate
  api.launch = originalLaunch
  api.providerUsage = originalUsage
  api.cancelSubject = originalCancelSubject
  api.promoteIdea = originalPromoteIdea
  useStore.setState({ refreshActiveRuns: originalRefreshActiveRuns, scRefreshBoard: originalScRefreshBoard })
  ;(globalThis as any).window = previousWindow
  ;(globalThis as any).document = previousDocument
  ;(globalThis as any).localStorage = previousStorage
}
