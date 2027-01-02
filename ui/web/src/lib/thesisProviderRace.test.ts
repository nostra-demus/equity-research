import assert from 'node:assert/strict'

const previousWindow = (globalThis as any).window
const previousDocument = (globalThis as any).document
const previousStorage = (globalThis as any).localStorage

;(globalThis as any).window = { __ENGINE_LIVE__: true, WebGLRenderingContext: undefined, addEventListener: () => {}, matchMedia: () => ({ matches: true }) }
;(globalThis as any).document = { hidden: false, addEventListener: () => {}, createElement: () => ({ getContext: () => null }) }
;(globalThis as any).localStorage = { getItem: () => null, setItem: () => {} }

const { api } = await import('./api')
const { useStore } = await import('./store')
const originalThesisPlan = api.thesisPlan
const originalProviderCheck = api.providerCheck
const originalProviderUsage = api.providerUsage
api.providerUsage = async () => null
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
const profile = (provider: 'claude' | 'codex') => provider === 'claude'
  ? { key: 'claude:opus:default', parentModel: 'opus', parentReasoning: 'default' }
  : { key: 'codex|gpt-6.2-sol:max|gpt-6.1-terra:xhigh', parentModel: 'gpt-6.2-sol', parentReasoning: 'max', specialistModel: 'gpt-6.1-terra', specialistReasoning: 'xhigh' }
const option = (provider: 'claude' | 'codex') => {
  const executionProfile = profile(provider)
  return {
    key: executionProfile.key,
    label: provider === 'claude' ? 'Opus' : 'Sol + Terra',
    description: provider === 'claude' ? 'Highest quality' : 'Balanced',
    model: executionProfile.parentModel,
    reasoningLevel: executionProfile.parentReasoning,
    executionProfile,
  }
}

const deferred = <T>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}
const plan = (provider: 'claude' | 'codex') => {
  const executionProfile = profile(provider)
  const receipt = { provider, profileKey: executionProfile.key, model: executionProfile.parentModel, reasoningLevel: executionProfile.parentReasoning, executionProfile }
  return ({
  swarm: 'research', subject: 'AAA', targetRunRoot: 'analyses/AAA_2026-08-21', complete: false,
  finalReportPath: null, modules: [], reusable: [], mustReuse: [], reuse: [], run: [], carry: [],
  master: { state: 'ready', blockedBy: [] }, dataPool: { files: 1, newestDate: '2026-08-21' },
  preflight: receipt, fullPreflight: receipt, canCarry: true,
  }) as any
}

try {
  const claude = deferred<any>()
  const codex = deferred<any>()
  api.thesisPlan = async (_ticker, selection) => selection.provider === 'claude' ? claude.promise : codex.promise
  const ready = (provider: 'claude' | 'codex') => ({ provider, enabled: true, available: true, checked: true, status: 'available', profile: profile(provider), defaultProfileKey: profile(provider).key, profiles: [option(provider)] })
  const claudeOut = { ...ready('claude'), available: false, status: 'unavailable', reason: 'Not logged in' }
  useStore.setState({
    staticMode: false, health: 'online', selectedTicker: 'AAA', selectToken: 77,
    activeSwarm: 'research', constellationSwarm: 'research', runProvider: 'claude',
    runProfileKeys: { claude: profile('claude').key, codex: profile('codex').key },
    thesisPlanOpen: false, thesisPlan: null, intake: null, launchPending: null, launchConfirm: null, resumeConfirm: null,
    providers: { claude: ready('claude'), codex: ready('codex'), catalogState: 'valid' },
  })

  // Claude stops running while its plan is still being read. The app moves the plan to Codex by itself, and
  // the late Claude price cannot land on top of it.
  const first = useStore.getState().openThesisPlan()
  api.providerCheck = (async () => claudeOut) as typeof api.providerCheck
  await useStore.getState().refreshProviders('claude')
  assert.equal(useStore.getState().runProvider, 'codex', 'nobody is asked to choose')
  assert.equal(useStore.getState().thesisPlanExecution?.provider, 'codex', 'the plan on screen is read again for the provider that runs')
  codex.resolve(plan('codex'))
  await settle()
  assert.equal(useStore.getState().thesisPlan?.preflight.provider, 'codex')
  claude.resolve(plan('claude'))
  await first
  assert.equal(useStore.getState().thesisPlan?.preflight.provider, 'codex', 'a late price for the old provider cannot overwrite the plan for the provider that runs')

  // The first choice comes back while the Codex plan is being read: the plan on screen is left alone, and new
  // runs return to Claude when it is closed.
  const onScreen = useStore.getState().thesisPlan
  let planReads = 0
  api.thesisPlan = async (_ticker, selection) => { planReads++; return plan(selection.provider) }
  api.providerCheck = (async () => ready('claude')) as typeof api.providerCheck
  await useStore.getState().refreshProviders('claude')
  await settle()
  assert.equal(useStore.getState().runProvider, 'codex')
  assert.equal(useStore.getState().thesisPlan, onScreen, 'a plan that can still run is not re-read under the reader')
  assert.equal(planReads, 0)
  useStore.getState().closeThesisPlan()
  assert.equal(useStore.getState().runProvider, 'claude', 'closing it lets new runs go back to the first choice')

  // Starting the plan: if the run had to move to another provider on that very click, the new plan is shown
  // first and the click starts nothing.
  await useStore.getState().openThesisPlan()
  await settle()
  assert.equal(useStore.getState().thesisPlan?.preflight.provider, 'claude')
  useStore.setState({ providers: { ...useStore.getState().providers, claude: { ...ready('claude'), available: false, status: 'unknown' } }, toast: null })
  let launches = 0
  const originalRunThesisPlan = api.runThesisPlan
  api.runThesisPlan = (async () => { launches++; throw new Error('must not start') }) as typeof api.runThesisPlan
  api.providerCheck = (async () => claudeOut) as typeof api.providerCheck
  await useStore.getState().completeThesis()
  await settle()
  api.runThesisPlan = originalRunThesisPlan
  assert.equal(launches, 0, 'a plan priced for Claude is never started on Codex unseen')
  assert.equal(useStore.getState().runProvider, 'codex')
  assert.equal(useStore.getState().thesisPlan?.preflight.provider, 'codex', 'the plan on screen is now the Codex one')
  assert.equal(useStore.getState().toast?.msg, 'Claude can’t run right now, so this now uses Codex. Check it, then start it.')
  useStore.getState().closeThesisPlan()

  api.thesisPlan = async () => plan('claude')
  useStore.setState({ thesisPlan: null, thesisPlanError: null, runProvider: 'codex', providers: { claude: claudeOut, codex: ready('codex'), catalogState: 'valid' } })
  await useStore.getState().openThesisPlan()
  assert.equal(useStore.getState().thesisPlan, null, 'a mismatched estimate receipt is never rendered as the price of the provider that runs')
  assert.match(useStore.getState().thesisPlanError || '', /did not confirm/i)
  // Leave nothing for the background re-check to wait on.
  useStore.getState().closeThesisPlan()
  api.providerCheck = (async () => ready('claude')) as typeof api.providerCheck
  await useStore.getState().refreshProviders('claude')

  console.log('thesis plan: automatic provider move, steady plan on screen, and receipt guards passed')
} finally {
  api.thesisPlan = originalThesisPlan
  api.providerCheck = originalProviderCheck
  api.providerUsage = originalProviderUsage
  ;(globalThis as any).window = previousWindow
  ;(globalThis as any).document = previousDocument
  ;(globalThis as any).localStorage = previousStorage
}
