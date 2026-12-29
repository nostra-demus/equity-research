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
const { emptyProviders, providerCatalogFallback, RUN_PROVIDER_STORAGE_KEY } = await import('./provider')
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
  values.set(RUN_PROVIDER_STORAGE_KEY, 'codex')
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
  assert.equal(estimateCalls, 0, 'persisted Codex cannot race a launch ahead of provider discovery')

  api.providers = async () => providerCatalogFallback('old server')
  await useStore.getState().refreshProviders()
  assert.equal(useStore.getState().runProvider, 'claude', 'old-server fallback resets the live choice')
  assert.equal(values.get(RUN_PROVIDER_STORAGE_KEY), 'claude', 'old-server fallback resets persisted Codex')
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

  values.set(RUN_PROVIDER_STORAGE_KEY, 'codex')
  useStore.setState({ runProvider: 'codex', providers: bothAvailable })
  api.providers = async () => { throw Object.assign(new Error('gateway'), { status: 503 }) }
  await useStore.getState().refreshProviders()
  assert.equal(useStore.getState().providers.catalogState, 'unknown', 'a transient catalogue failure is not legacy fallback')
  assert.equal(useStore.getState().providers.claude.available, false, 'transient catalogue failure blocks Claude too')
  assert.equal(useStore.getState().providers.codex.available, false)
  assert.equal(useStore.getState().runProvider, 'codex', 'uncertain current server does not silently relabel the choice')
  assert.equal(values.get(RUN_PROVIDER_STORAGE_KEY), 'codex')

  useStore.setState({ runProvider: 'codex', providers: bothAvailable })
  api.providerCheck = async () => { throw new Error('transient') }
  await useStore.getState().refreshProviders('codex')
  const afterTargetedFailure = useStore.getState()
  assert.equal(afterTargetedFailure.providers.codex.available, false)
  assert.equal(afterTargetedFailure.providers.codex.reason, 'Availability check failed')
  assert.equal(afterTargetedFailure.providers.codex.status, 'unknown', 'a check that got no answer is not a verdict')
  assert.equal(providerCatalogNeedsRediscovery(afterTargetedFailure.providers), true, 'so the cockpit keeps asking')
  assert.equal(afterTargetedFailure.providers.claude.available, true, 'targeted failure leaves Claude untouched')
  assert.equal(afterTargetedFailure.runProvider, 'codex', 'targeted failure blocks rather than silently switching provider')

  const codexRefused = {
    ...bothAvailable,
    codex: { ...bothAvailable.codex, available: false, status: 'unavailable', reason: 'ChatGPT login required.' },
  }
  assert.equal(providerCatalogNeedsRediscovery(codexRefused), true,
    'a refused provider is asked about again, so Run buttons do not stay grey until a reload')
  assert.equal(providerCatalogNeedsRediscovery({ ...codexRefused, codex: { ...codexRefused.codex, enabled: false } }), false,
    'a provider that is switched off on this server is not polled')
  useStore.setState({ providers: codexRefused })
  useStore.getState().setRunProvider('claude')
  assert.equal(useStore.getState().runProvider, 'claude')
  useStore.setState({ providers: { ...codexRefused, codex: { ...codexRefused.codex, enabled: false } } })
  useStore.getState().setRunProvider('codex')
  assert.equal(useStore.getState().runProvider, 'claude', 'a provider that is switched off cannot be selected')
  useStore.setState({ providers: codexRefused })
  useStore.getState().setRunProvider('codex')
  assert.equal(useStore.getState().runProvider, 'codex', 'one that cannot run right now can, so its reason can be read and checked again')

  // --- a Run click opens the popup at once; the provider is checked behind it ---
  const option = (executionProfile: any) => ({
    key: executionProfile.key, label: executionProfile.parentModel, description: 'For the test',
    model: executionProfile.parentModel, reasoningLevel: executionProfile.parentReasoning, executionProfile,
  })
  const codexReady = {
    ...bothAvailable.codex,
    defaultProfileKey: CODEX_EXECUTION_PROFILE.key,
    profiles: [CODEX_EXECUTION_PROFILE, CODEX_SOL_ONLY_EXECUTION_PROFILE].map(option),
  }
  codexRefused.claude = { ...codexRefused.claude, defaultProfileKey: 'claude:opus:default', profiles: [option(bothAvailable.claude.profile)] } as any
  codexRefused.codex = { ...codexReady, available: false, status: 'unavailable', reason: 'ChatGPT login required.' } as any
  const bothReady = { ...codexRefused, codex: codexReady }
  const codexUnchecked = { ...codexRefused, codex: { ...codexReady, available: false, status: 'unknown' } }
  const clickRun = (state: Record<string, unknown> = {}) => useStore.setState({
    staticMode: false, health: 'online', runProvider: 'codex',
    runProfileKeys: { claude: 'claude:opus:default', codex: CODEX_EXECUTION_PROFILE.key },
    selectedTicker: 'SUGAR', activeSwarm: 'commodity', selectToken: 7, activeRuns: {},
    providers: codexRefused, launchPending: null, launchConfirm: null, toast: null, ...state,
  })
  let checks = 0
  let launches = 0
  const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
  api.providerUsage = async () => null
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

  // A provider that says no still opens, so the reason can be read next to the way out.
  checks = 0
  launches = 0
  api.providerCheck = async () => { checks++; return codexRefused.codex }
  clickRun()
  await useStore.getState().requestFull()
  await settle()
  assert.equal(checks, 1, 'a provider that still refuses is asked once, not in a loop')
  assert.equal(useStore.getState().providers.codex.reason, 'ChatGPT login required.')
  await useStore.getState().confirmFull()
  assert.equal(launches, 0)
  await useStore.getState().changeLaunchProvider('claude')
  assert.equal(popup().selection.model, 'opus', 'switching provider keeps the popup open')
  assert.equal(popup().preflight.provider, 'claude', 'with its own plan')
  await useStore.getState().confirmFull()
  assert.equal(launches, 1)

  // While a new choice is being priced, the old plan cannot be launched under it.
  launches = 0
  api.providerCheck = async () => codexReady
  clickRun({ providers: bothReady })
  await useStore.getState().requestFull()
  const priced = api.estimate
  let answerPrice!: () => void
  api.estimate = (...args) => new Promise((resolve) => { answerPrice = () => resolve(priced(...args)) })
  const switching = useStore.getState().changeLaunchProfile(CODEX_SOL_ONLY_EXECUTION_PROFILE.key)
  assert.equal(popup().pricing, true)
  assert.equal(popup().selection.executionProfile?.specialistModel, 'gpt-6.2-sol', 'the choice moves at once')
  await useStore.getState().confirmFull()
  assert.equal(launches, 0, 'Launch waits for the new plan')
  answerPrice()
  await switching
  assert.equal(!popup().pricing && popup().preflight.profileKey, CODEX_SOL_ONLY_EXECUTION_PROFILE.key)
  api.estimate = async () => { throw new Error('offline') }
  await useStore.getState().changeLaunchProvider('claude')
  assert.equal(popup().selection.expectedProfileKey, CODEX_SOL_ONLY_EXECUTION_PROFILE.key, 'a switch that fails goes back to the choice that has a plan')
  assert.match(useStore.getState().toast?.msg || '', /Couldn't switch/)
  api.estimate = priced

  // A choice saved on an older model follows it to the new one, and so does an open popup when the list changes.
  quoted.length = 0
  const older = (key: string) => key.replace(/6\.\d/g, '5.6')
  clickRun({ providers: emptyProviders(), runProfileKeys: { claude: 'claude:opus:default', codex: older(CODEX_SOL_ONLY_EXECUTION_PROFILE.key) } })
  api.providers = async () => (bothReady)
  await useStore.getState().requestFull()
  assert.deepEqual(quoted, [CODEX_SOL_ONLY_EXECUTION_PROFILE.key], '"5.6 Sol only" becomes "6.2 Sol only", not another kind of choice')
  const newer = JSON.parse(JSON.stringify(codexReady).replaceAll('gpt-6.2-sol', 'gpt-7-sol'))
  api.providerCheck = async () => newer
  await useStore.getState().refreshProviders('codex')
  await settle()
  assert.equal(popup().selection.model, 'gpt-7-sol', 'an open popup follows the newest list')
  assert.equal(popup().preflight.profileKey, 'codex|gpt-7-sol:max|gpt-7-sol:max', 'and is priced again for it')
  api.providerCheck = async () => codexReady

  // The scoped re-run (Research) used to do nothing at all, silently, while its provider was not ready.
  for (const click of [useStore.getState().runScopedRerun, useStore.getState().prepareScopedRerun]) {
    checks = 0
    api.providerCheck = async () => { checks++; return codexRefused.codex }
    clickRun({ selectedTicker: 'AAA', activeSwarm: 'research', dataNeeds: null })
    await click()
    assert.equal(checks, 1, 'a scoped re-run click checks the provider again')
    assert.equal(useStore.getState().toast?.msg, 'ChatGPT login required. Choose another run provider.')
    api.providerCheck = async () => { checks++; return codexReady }
    clickRun({ selectedTicker: 'AAA', activeSwarm: 'research', dataNeeds: null })
    await click()
    assert.match(useStore.getState().toast?.msg || '', /exact call record is missing/, 'and moves on to its own checks')
  }

  let answer!: (value: any) => void
  const slowCheck = () => new Promise<any>((resolve) => { answer = resolve })
  const scoped = { selectedTicker: 'AAA', activeSwarm: 'research', dataNeeds: null }
  api.providerCheck = slowCheck
  clickRun(scoped)
  const firstClick = useStore.getState().runScopedRerun()
  assert.equal(useStore.getState().toast?.msg, 'Checking Codex…')
  await useStore.getState().runScopedRerun()
  assert.match(useStore.getState().toast?.msg || '', /Still checking Codex/)
  useStore.setState({ runProvider: 'claude', providers: { ...codexRefused, claude: { ...bothAvailable.claude, available: false, status: 'unavailable' } } })
  await useStore.getState().runScopedRerun()
  assert.match(useStore.getState().toast?.msg || '', /Still checking Codex/, 'the message names the provider being checked, not the one clicked')
  useStore.setState({ runProvider: 'codex', providers: { ...codexRefused, codex: { ...codexRefused.codex, checking: true } } })
  answer(codexReady)
  await firstClick
  assert.match(useStore.getState().toast?.msg || '', /exact call record is missing/, 'the first click carries on by itself')

  clickRun(scoped)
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

  console.log('provider store: fallback reset, targeted isolation, launch block, and status generations passed')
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
