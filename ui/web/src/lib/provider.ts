export type RunProvider = 'claude' | 'codex'

export function isRunProvider(value: unknown): value is RunProvider {
  return value === 'claude' || value === 'codex'
}

// Nobody picks the provider or the model of a run. The app tries providers in this order and takes the first
// that can run; each provider's model is the newest one the server offers (its default profile). Claude is
// first because every research prompt was written and measured on it; Codex is the way on when Claude cannot
// run or its plan is used up.
export const RUN_PROVIDER_ORDER: readonly RunProvider[] = ['claude', 'codex']

// Empty means "the server's own default". Codex keys carry a version, so naming one here would go stale the
// day a new model comes out.
export const DEFAULT_RUN_PROFILE_KEYS: Record<RunProvider, string> = {
  claude: 'claude:opus:default',
  codex: '',
}

export interface ProviderExecutionProfile {
  key: string
  parentModel?: string
  parentReasoning?: string
  specialistModel?: string
  specialistReasoning?: string
}

export interface ProviderProfileOption {
  key: string
  label: string
  description: string
  model: string
  reasoningLevel?: string
  executionProfile: ProviderExecutionProfile
}

/** Immutable provider/profile selection captured at the user launch boundary. The legacy flag is only
 * minted after the provider catalogue endpoint has positively failed closed to Claude-only. */
export interface FrozenProviderLaunch {
  provider: RunProvider
  expectedProfileKey?: string
  model?: string
  reasoningLevel?: string
  executionProfile?: ProviderExecutionProfile
  legacyClaudeFallback?: true
}

export interface ProviderStatus {
  provider: RunProvider
  enabled: boolean
  available: boolean
  checked: boolean
  checking?: boolean
  reason?: string
  status?: string
  profile?: ProviderExecutionProfile
  defaultProfileKey?: string
  profiles?: ProviderProfileOption[]
  usage?: import('./types').Usage
}

export type ProvidersRead = Record<RunProvider, ProviderStatus> & {
  /** `fallback` means the provider endpoint predates the current contract. It may describe the legacy
   * Claude path for status, but a current client cannot launch until model choice is verifiable. */
  catalogState?: 'unknown' | 'valid' | 'fallback'
}

export const emptyProviders = (): ProvidersRead => ({
  claude: { provider: 'claude', enabled: true, available: false, checked: false },
  codex: { provider: 'codex', enabled: false, available: false, checked: false },
  catalogState: 'unknown',
})

/** A current provider endpoint that could not be proved is not an old Claude-only server. Keep both
 * choices retryable, but block both launch paths until a fresh, strict catalogue succeeds. */
export function providerCatalogUnknown(reason = 'Provider selection could not be verified. Check again.'): ProvidersRead {
  return {
    claude: { provider: 'claude', enabled: true, available: false, checked: true, status: 'unknown', reason },
    codex: { provider: 'codex', enabled: true, available: false, checked: true, status: 'unknown', reason },
    catalogState: 'unknown',
  }
}

export function providerCatalogFallback(reason = 'This server cannot verify provider/model selection. Engine update required.'): ProvidersRead {
  return {
    // Preserve honest legacy status for display. providerLaunchBlockedReason still blocks current clients:
    // an old server cannot prove Opus vs Sonnet and therefore cannot receive a model-selected launch.
    claude: { provider: 'claude', enabled: true, available: true, checked: true },
    codex: { provider: 'codex', enabled: false, available: false, checked: true, reason },
    catalogState: 'fallback',
  }
}

/** Normalize one server status without inventing availability. A rate-limited provider may still be
 * `available: true`; quota state belongs to usage and does not disable the provider choice. */
export function normalizeProviderStatus(raw: unknown, expected?: RunProvider): ProviderStatus | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  if (!isRunProvider(entry.provider) || (expected && entry.provider !== expected)) return null
  const availability = entry.availability
  if (availability !== 'available' && availability !== 'unavailable' && availability !== 'unknown') return null
  if (typeof entry.enabled !== 'boolean' || typeof entry.available !== 'boolean' || entry.checked !== true) return null
  if (entry.available !== (entry.enabled && availability === 'available')) return null
  const profile = normalizeProviderExecutionProfile(entry.provider, entry.profile)
  if (!profile) return null
  const advertisedProfiles = entry.profiles
  const defaultProfileKey = cleanString(entry.defaultProfileKey)
  if (!defaultProfileKey) return null
  // The model picker must be server-authored. During a rolling deploy, an older provider endpoint may
  // still expose only its current profile; treating that as a selectable catalogue would overwrite the
  // user's saved model (notably Opus → old Sonnet). Block until the matching server is live instead.
  const profiles = Array.isArray(advertisedProfiles)
    ? advertisedProfiles.map((candidate) => normalizeProviderProfileOption(entry.provider as RunProvider, candidate))
    : []
  if (!profiles.length || profiles.some((candidate) => candidate === null)) return null
  const exactProfiles = profiles as ProviderProfileOption[]
  if (new Set(exactProfiles.map((candidate) => candidate.key)).size !== exactProfiles.length) return null
  const defaultOption = exactProfiles.find((candidate) => candidate.key === defaultProfileKey)
  if (!defaultOption || JSON.stringify(defaultOption.executionProfile) !== JSON.stringify(profile)) return null
  return {
    provider: entry.provider,
    enabled: entry.enabled,
    available: entry.available,
    checked: true,
    checking: entry.checking === true,
    reason: typeof entry.reason === 'string' && entry.reason.trim() ? entry.reason.trim() : undefined,
    status: availability,
    profile,
    defaultProfileKey,
    profiles: exactProfiles,
    usage: entry.usage && typeof entry.usage === 'object' ? entry.usage as import('./types').Usage : undefined,
  }
}

export function normalizeProviderProfileOption(provider: RunProvider, raw: unknown): ProviderProfileOption | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const row = raw as Record<string, unknown>
  const key = cleanString(row.key)
  const label = cleanString(row.label)
  const description = cleanString(row.description)
  const model = cleanString(row.model)
  const reasoningLevel = cleanString(row.reasoningLevel)
  const executionProfile = normalizeProviderExecutionProfile(provider, row.executionProfile)
  if (!key || !label || !description || !model || !executionProfile
      || key !== executionProfile.key || model !== executionProfile.parentModel
      || reasoningLevel !== executionProfile.parentReasoning) return null
  return { key, label, description, model, reasoningLevel, executionProfile }
}

function cleanString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function normalizeExecutionProfile(raw: unknown): ProviderExecutionProfile | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const row = raw as Record<string, unknown>
  const key = cleanString(row.key)
  if (!key) return null
  return {
    key,
    ...(cleanString(row.parentModel) ? { parentModel: cleanString(row.parentModel) } : {}),
    ...(cleanString(row.parentReasoning) ? { parentReasoning: cleanString(row.parentReasoning) } : {}),
    ...(cleanString(row.specialistModel) ? { specialistModel: cleanString(row.specialistModel) } : {}),
    ...(cleanString(row.specialistReasoning) ? { specialistReasoning: cleanString(row.specialistReasoning) } : {}),
  }
}

/** Validate a complete provider-owned execution profile. The key must name exactly the models beside it. Which
 * models exist is the server's answer alone: a list here would refuse every model that comes out later. */
export function normalizeProviderExecutionProfile(provider: RunProvider, raw: unknown): ProviderExecutionProfile | null {
  const profile = normalizeExecutionProfile(raw)
  if (!profile?.parentModel || !profile.parentReasoning) return null
  if (provider === 'codex') {
    const { parentModel, parentReasoning, specialistModel, specialistReasoning } = profile
    return specialistModel && specialistReasoning
      && [parentModel, specialistModel].every((model) => /^gpt-[a-z0-9.-]{1,40}$/.test(model))
      && [parentReasoning, specialistReasoning].every((level) => /^[a-z]{1,12}$/.test(level))
      && profile.key === `codex|${parentModel}:${parentReasoning}|${specialistModel}:${specialistReasoning}` ? profile : null
  }
  if (profile.parentReasoning !== 'default'
      || profile.key !== `claude:${profile.parentModel}:default`
      || !['opus', 'sonnet'].includes(profile.parentModel)
      || profile.specialistModel !== undefined || profile.specialistReasoning !== undefined) return null
  return profile
}

/** The catalogue is valid only when the current endpoint proves both supported providers. Partial arrays,
 * old record-shaped responses, HTML fallbacks, and malformed rows return null so the caller blocks both. */
export function normalizeProvidersRead(raw: unknown): ProvidersRead | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as any).providers)) return null
  const rows = (raw as any).providers as unknown[]
  const normalized = rows.map((row) => normalizeProviderStatus(row))
  if (normalized.some((row) => row === null)) return null
  const claude = normalized.filter((row) => row?.provider === 'claude')
  const codex = normalized.filter((row) => row?.provider === 'codex')
  if (claude.length !== 1 || codex.length !== 1) return null
  return { claude: claude[0]!, codex: codex[0]!, catalogState: 'valid' }
}

/** Only a real HTTP 404 proves the provider endpoint predates this contract. A timeout, 5xx, auth error,
 * malformed body, or any other failure is current-but-unverified and must block both providers. */
export function providerCatalogForError(error: unknown): ProvidersRead {
  return (error as { status?: unknown } | null)?.status === 404
    ? providerCatalogFallback('Provider/model selection is unavailable on this older server. Engine update required.')
    : providerCatalogUnknown('Provider selection could not be verified. Check again.')
}

/** Unknown status is retryable, not a permanently disabled choice. It still cannot launch until a fresh
 * check returns `available`; providerLaunchBlockedReason owns that stricter launch gate. */
export function providerIsBlocked(status: ProviderStatus | undefined): boolean {
  return !!status?.checked && (!status.enabled || (status.status !== 'unknown' && !status.available))
}


export function providerNeedsCheck(status: ProviderStatus | undefined): boolean {
  return !status?.checked || status.checking === true || status.status === 'unknown'
}

export function providerBlockedReason(status: ProviderStatus | undefined): string | null {
  if (!providerIsBlocked(status)) return null
  return status?.reason || (!status?.enabled ? 'Provider disabled on this server' : 'Provider unavailable')
}

/** Codex is a new wire contract, so unlike legacy Claude it may not launch until GET /api/providers has
 * proved the complete current catalogue. This closes the startup race for Codex: an old server cannot
 * receive that launch before its missing endpoint sets the choice to Claude. */
export function providerLaunchBlockedReason(status: ProviderStatus | undefined, catalogState?: ProvidersRead['catalogState']): string | null {
  if (catalogState === 'fallback') {
    return 'This server cannot verify model selection yet — wait for the engine update to finish'
  }
  if (status?.provider === 'codex' && (catalogState !== 'valid' || !status.checked)) {
    return 'Codex availability has not been verified by this server'
  }
  if (!status?.checked || status.checking || status.status === 'unknown') {
    return `${providerLabel(status?.provider || 'claude')} availability is unknown — check again`
  }
  if (catalogState === 'valid' && (!status || !normalizeProviderExecutionProfile(status.provider, status.profile))) {
    return `${providerLabel(status?.provider || 'claude')} execution profile has not been verified`
  }
  return providerBlockedReason(status)
}

/** Switched off, or a finished check that did not say yes (cannot run, or could not be checked). */
export function providerSaidNo(status: ProviderStatus | undefined): boolean {
  if (!status || !status.enabled) return true
  return status.checked && !status.checking && (!status.available || status.status === 'unknown')
}

/** Last known to run. It may be being checked again right now; that is not a reason to leave it. */
export function providerRuns(status: ProviderStatus | undefined): boolean {
  return !!status && status.enabled && status.checked && status.available && status.status !== 'unknown'
}

/** Asked, not answered yet, and never refused: the app just opened or the engine just restarted. */
function providerPending(status: ProviderStatus | undefined): boolean {
  return !!status && status.enabled && !status.available
    && (!status.checked || (status.checking === true && status.status !== 'unavailable'))
}

/** The plan has said outright that its limit is reached. An unread plan is not a used-up plan. */
export function planUsedUp(usage: import('./types').Usage | null | undefined): boolean {
  return !!usage?.checked && usage.ok === false
}

/**
 * The provider a run uses, chosen by the app; nobody picks it.
 *
 *   1. The first provider, in order, that runs and whose plan has room.
 *   2. Else the first that runs (a full plan still runs: the run waits for the limit to open).
 *   3. Else one that has not answered yet, else the first that is switched on, so its reason can be shown.
 *
 * Two things keep the choice from jumping about. A `current` provider that has not answered its first check
 * is waited for, so a page opened right after a restart does not start on the second choice and move back.
 * And a provider that said no is only returned to once it is known to run again, so the choice does not
 * flip each time it is asked again. `prefer` puts the provider that started a saved run ahead of the usual
 * order, so a run is finished by what began it whenever that is possible.
 */
export function pickRunProvider(
  providers: ProvidersRead,
  options: {
    current?: RunProvider
    prefer?: readonly RunProvider[]
    usage?: (provider: RunProvider) => import('./types').Usage | null | undefined
  } = {},
): RunProvider {
  const order = [...new Set([...(options.prefer ?? []), ...RUN_PROVIDER_ORDER])]
  const usage = options.usage ?? ((provider: RunProvider) => providers[provider].usage)
  const roomy = (provider: RunProvider) => !planUsedUp(usage(provider))
  const current = options.current ?? order[0]
  const best = order.find((provider) => providerRuns(providers[provider]) && roomy(provider))
  if (providerPending(providers[current]) && roomy(current)
      && (!best || order.indexOf(current) < order.indexOf(best))) return current
  return best
    ?? order.find((provider) => providerRuns(providers[provider]))
    ?? order.find((provider) => providerPending(providers[provider]))
    ?? order.find((provider) => providers[provider].enabled)
    ?? order[0]
}

export function selectedProviderProfile(
  status: ProviderStatus | undefined,
  selectedProfileKey?: string,
): ProviderProfileOption | null {
  if (!status?.profiles?.length) return null
  // A named profile is a compare-and-swap input, not a hint. Falling back to the default here would
  // silently run a different model when the key is old or a rolling deploy removes a profile.
  // Callers that want "the same kind, today" use currentProviderProfile; freezing never substitutes.
  if (selectedProfileKey) {
    return status.profiles.find((profile) => profile.key === selectedProfileKey) || null
  }
  return status.profiles.find((profile) => profile.key === status.defaultProfileKey) || null
}

/** A saved choice after its model moved on: "5.6 Sol only" becomes "6.2 Sol only", never another kind of
 * choice. Used to repair a preference and to follow the list, never to change a launch already frozen. */
export function currentProviderProfile(status: ProviderStatus | undefined, savedKey?: string): ProviderProfileOption | null {
  const family = (key: string) => key.replace(/gpt-[\d.]+-/g, '')
  return selectedProviderProfile(status, savedKey)
    || (savedKey && status?.profiles?.find((profile) => family(profile.key) === family(savedKey)))
    || selectedProviderProfile(status)
}

/** What a run popup shows and prices. It needs the server's model list, not a finished safety check: the
 * launch button has its own gate, and the server proves the provider again before anything is paid. */
export function previewProviderLaunch(
  status: ProviderStatus | undefined,
  catalogState?: ProvidersRead['catalogState'],
  selectedProfileKey?: string,
): FrozenProviderLaunch | null {
  if (catalogState !== 'valid' || !status) return null
  const option = selectedProviderProfile(status, selectedProfileKey)
  const profile = normalizeProviderExecutionProfile(status.provider, option?.executionProfile)
  if (!option || !profile) return null
  return {
    provider: status.provider,
    expectedProfileKey: profile.key,
    model: option.model,
    ...(option.reasoningLevel ? { reasoningLevel: option.reasoningLevel } : {}),
    executionProfile: profile,
  }
}

/** Freeze the exact execution profile selected by the user. Every paid request is derived from this one
 * value, so an await, catalogue refresh, or toggle cannot silently change model/reasoning mid-launch. */
export function freezeProviderLaunch(
  status: ProviderStatus | undefined,
  catalogState?: ProvidersRead['catalogState'],
  selectedProfileKey?: string,
): FrozenProviderLaunch | null {
  return providerLaunchBlockedReason(status, catalogState) ? null : previewProviderLaunch(status, catalogState, selectedProfileKey)
}

/** The exact CAS fields understood by every tracked launch/estimate route. Full executionProfile remains
 * client-side receipt truth; expectedProfileKey binds the server's complete versioned profile. */
export function providerLaunchFields(selection: FrozenProviderLaunch): {
  provider: RunProvider
  expectedProfileKey?: string
  model?: string
  reasoningLevel?: string
} {
  return {
    provider: selection.provider,
    ...(selection.expectedProfileKey ? { expectedProfileKey: selection.expectedProfileKey } : {}),
    ...(selection.model ? { model: selection.model } : {}),
    ...(selection.reasoningLevel ? { reasoningLevel: selection.reasoningLevel } : {}),
  }
}

/** A launch receipt is the server's acknowledgement of the provider it actually admitted.  New/current
 * contracts must echo it exactly.  The only missing-echo compatibility case is the positively identified
 * legacy catalogue fallback, whose sole enabled provider is Claude. */
export function launchProviderReceiptMatches(
  value: unknown,
  expected: FrozenProviderLaunch,
  catalogState?: ProvidersRead['catalogState'],
  launched = true,
): boolean {
  if (!launched) return true
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Record<string, any>
  const receipts = [row, row.preflight, row.launch, row.launch?.preflight]
    .filter((candidate): candidate is Record<string, any> => !!candidate && typeof candidate === 'object' && !Array.isArray(candidate))
  const providerEchoes = receipts.map((candidate) => candidate.provider).filter((candidate) => candidate != null)
  if (providerEchoes.some((candidate) => !isRunProvider(candidate) || candidate !== expected.provider)) return false
  if (expected.legacyClaudeFallback && expected.provider === 'claude' && catalogState === 'fallback') return true
  if (!expected.expectedProfileKey || !expected.model || !expected.executionProfile) return false
  const expectedProfile = normalizeExecutionProfile(expected.executionProfile)
  if (!expectedProfile || !normalizeProviderExecutionProfile(expected.provider, expectedProfile)) return false

  // One exact preflight must not launder a contradictory echo elsewhere in the response. Every nested
  // field the server chose to emit is an assertion and therefore has to agree with the frozen selection.
  const contradictory = receipts.some((receipt) => {
    if (receipt.provider !== undefined && receipt.provider !== expected.provider) return true
    if (receipt.profileKey !== undefined && receipt.profileKey !== expected.expectedProfileKey) return true
    if (receipt.model !== undefined && receipt.model !== expected.model) return true
    if (receipt.reasoningLevel !== undefined && receipt.reasoningLevel !== expected.reasoningLevel) return true
    if (receipt.executionProfile !== undefined) {
      const profile = normalizeProviderExecutionProfile(expected.provider, receipt.executionProfile)
      if (!profile || JSON.stringify(profile) !== JSON.stringify(expectedProfile)) return true
    }
    return false
  })
  if (contradictory) return false

  return receipts.some((receipt) => {
    const profile = normalizeProviderExecutionProfile(expected.provider, receipt.executionProfile)
    return receipt.provider === expected.provider
      && receipt.profileKey === expected.expectedProfileKey
      && receipt.model === expected.model
      && (receipt.reasoningLevel ?? undefined) === (expected.reasoningLevel ?? undefined)
      && !!profile
      && JSON.stringify(profile) === JSON.stringify(expectedProfile)
  })
}

/** A tracked mutation may omit a receipt only when the server explicitly says it was already done. */
export function trackedLaunchResponseMatches(
  value: unknown,
  expected: FrozenProviderLaunch,
  catalogState: ProvidersRead['catalogState'],
  explicitlyAlready: boolean,
): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  if (explicitlyAlready) {
    const row = value as Record<string, any>
    const receipts = [row, row.preflight, row.launch, row.launch?.preflight]
      .filter((candidate): candidate is Record<string, any> => !!candidate && typeof candidate === 'object' && !Array.isArray(candidate))
    const asserted = receipts.some((receipt) => ['provider', 'executionProfile', 'profileKey', 'model', 'reasoningLevel']
      .some((field) => receipt[field] !== undefined))
    return !asserted || launchProviderReceiptMatches(value, expected, catalogState)
  }
  const runId = (value as Record<string, unknown>).runId
  return typeof runId === 'string' && runId.trim().length > 0
    && launchProviderReceiptMatches(value, expected, catalogState)
}

/** Event-to-research can be a synchronous note-only write or can start advisory analysis. If a launch is
 * present anywhere in the response it is no longer note-only and must carry a real id plus one exact,
 * contradiction-free receipt for the whole response. */
export function optionalNestedLaunchResponseMatches(
  value: unknown,
  expected: FrozenProviderLaunch,
  catalogState: ProvidersRead['catalogState'],
  requiresLaunch: boolean,
): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const launch = (value as Record<string, unknown>).launch
  const hasLaunch = !!launch && typeof launch === 'object' && !Array.isArray(launch)
  if (!hasLaunch) return !requiresLaunch
  const runId = (launch as Record<string, unknown>).runId
  return typeof runId === 'string' && !!runId.trim()
    && launchProviderReceiptMatches(value, expected, catalogState)
}

export function providerLabel(provider: RunProvider): string {
  return provider === 'codex' ? 'Codex' : 'Claude'
}

/** "claude-opus-5-6" is "Opus 5.6", "gpt-6.2-sol" is "GPT-6.2 Sol". Any other name is shown as it came. */
function modelName(id: string): string {
  const cased = (word: string) => word[0].toUpperCase() + word.slice(1)
  const claude = id.match(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/)
  const gpt = id.match(/^gpt-([\d.]+)-([a-z]+)$/)
  if (claude) return `${cased(claude[1])} ${claude[2]}${claude[3] ? `.${claude[3]}` : ''}`
  return gpt ? `GPT-${gpt[1]} ${cased(gpt[2])}` : cased(id)
}

/** Which models a run used, by the names people know, for every list and panel that shows a run. */
export function runModelText(run: { provider?: RunProvider; profileKey?: string; executionProfile?: { key: string }; modelId?: string; model?: string }): string {
  if (!run.provider) return 'Model not recorded'
  const key = run.profileKey || run.executionProfile?.key || ''
  // A Codex key names every model of the run. A Claude key names only the family, so its own answer comes first.
  const ids = key.startsWith('codex|') ? key.split('|').slice(1).map((part) => part.split(':')[0])
    : [run.modelId || run.model || key.split(':')[1]]
  const names = [...new Set(ids.filter((id): id is string => !!id).map(modelName))]
  return [providerLabel(run.provider), names.join(' + ')].filter(Boolean).join(' · ')
}

/** Manual resume is the one intentional mixed-provider boundary. Return copy only when the user must
 * explicitly acknowledge a provider change or an unattributed original attempt. */
export interface RecordedRunExecution {
  provider?: RunProvider
  executionProfile?: ProviderExecutionProfile
  source?: string
}

export type ResumeExecutionDisposition = 'exact' | 'unknown' | 'conflict' | 'provider-change' | 'profile-drift'

export function resumeExecutionDisposition(
  records: readonly RecordedRunExecution[],
  selected: FrozenProviderLaunch,
): { disposition: ResumeExecutionDisposition; recordedProvider?: RunProvider; recordedProfile?: ProviderExecutionProfile } {
  if (!records.length) return { disposition: 'unknown' }
  const declaredProviders = new Set(records.map((record) => record.provider).filter(isRunProvider))
  if (declaredProviders.size > 1) return { disposition: 'conflict' }

  const normalized = records.map((record) => {
    if (!record.provider) return null
    const profile = normalizeProviderExecutionProfile(record.provider, record.executionProfile)
    return profile ? { provider: record.provider, profile } : null
  })
  // Every authority supplied for this resume must carry an exact profile. This makes a rolling-deploy
  // omission explicit to a person and prevents automatic continuation from guessing.
  if (normalized.some((record) => record === null)) return { disposition: 'unknown', recordedProvider: declaredProviders.values().next().value }
  const exact = normalized as { provider: RunProvider; profile: ProviderExecutionProfile }[]
  const profileKeys = new Set(exact.map((record) => JSON.stringify(record.profile)))
  if (profileKeys.size > 1) return { disposition: 'conflict', recordedProvider: exact[0]?.provider }
  const recorded = exact[0]
  if (!recorded) return { disposition: 'unknown' }
  if (recorded.provider !== selected.provider) {
    return { disposition: 'provider-change', recordedProvider: recorded.provider, recordedProfile: recorded.profile }
  }
  const selectedProfile = normalizeProviderExecutionProfile(selected.provider, selected.executionProfile)
  if (!selectedProfile) return { disposition: 'unknown', recordedProvider: recorded.provider, recordedProfile: recorded.profile }
  if (JSON.stringify(recorded.profile) !== JSON.stringify(selectedProfile)) {
    return { disposition: 'profile-drift', recordedProvider: recorded.provider, recordedProfile: recorded.profile }
  }
  return { disposition: 'exact', recordedProvider: recorded.provider, recordedProfile: recorded.profile }
}

export function automaticResumeMatches(records: readonly RecordedRunExecution[], selected: FrozenProviderLaunch): boolean {
  return resumeExecutionDisposition(records, selected).disposition === 'exact'
}

/** The models of one saved profile, as people know them. */
function modelNames(profile: ProviderExecutionProfile | undefined): string {
  const ids = [profile?.parentModel, profile?.specialistModel].filter((id): id is string => !!id)
  return [...new Set(ids)].map(modelName).join(' + ')
}

/** What a person must know before a saved run is finished by something other than what started it. */
export function manualResumeConfirmation(records: readonly RecordedRunExecution[], selected: FrozenProviderLaunch): string | null {
  const result = resumeExecutionDisposition(records, selected)
  if (result.disposition === 'exact') return null
  const to = providerLabel(selected.provider)
  if (result.disposition === 'conflict') {
    return `The saved records disagree on which model started this run. If you finish it with ${to}, the report is marked as made by more than one model.`
  }
  if (result.disposition === 'unknown') {
    return `It is not recorded which model started this run. If you finish it with ${to}, the report is marked as possibly made by more than one model.`
  }
  if (result.disposition === 'profile-drift') {
    return `This run started on ${modelNames(result.recordedProfile)} and would finish on ${modelNames(selected.executionProfile)}. The report is marked as made by more than one model.`
  }
  const from = providerLabel(result.recordedProvider!)
  return `This run started with ${from} and would finish with ${to}. The report is marked as Mixed (${from} → ${to}).`
}

/** A missing subscription utilization is an absence, never zero usage. Kept pure so every meter can
 * share the same fail-honest rule without needing to render a component in tests. */
export function providerUsagePercentText(utilization: number | undefined): string | null {
  if (utilization == null || !Number.isFinite(utilization)) return null
  return `${Math.round(Math.max(0, Math.min(1, utilization)) * 100)}%`
}
