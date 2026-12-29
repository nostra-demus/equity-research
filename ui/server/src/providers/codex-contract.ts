import type { ResolvedProviderProfile } from './types'

export const CODEX_PROJECT_DOC_MAX_BYTES = 131_072
export const CODEX_PROJECT_DOC_HEADROOM_BYTES = 32_768

export const CODEX_TOOL_MAP = {
  Read: 'Read files with the native filesystem/shell tools.',
  Write: 'Write exact requested artifacts with apply_patch or a safe filesystem write.',
  Glob: 'Discover files with rg --files or an equivalent filesystem search.',
  Grep: 'Search file contents with rg or an equivalent filesystem search.',
  Bash: 'Run shell commands in the workspace-write sandbox.',
  WebSearch: 'Use the native live web-search tool.',
  WebFetch: 'Open and read the requested web source with the native web tool.',
  Task: 'Spawn, repeatedly wait for, and join Codex subagents through the convention-selected canonical-agent loader.',
} as const

export type CanonicalClaudeTool = keyof typeof CODEX_TOOL_MAP

export interface CodexModelContract {
  model: string
  reasoningLevel: string
  /** The exact name people see, such as "GPT-6.2 Sol". */
  label: string
}

/** One choice in the run popup: the model that leads and checks, and the model that does the research. */
export interface CodexExecutionOption {
  key: string
  label: string
  description: string
  parent: CodexModelContract
  specialist: CodexModelContract
}

/** The fields of one `codex debug models` row that decide whether research can run on it. */
export interface CodexCatalogueModel {
  slug?: unknown
  visibility?: unknown
  supported_in_api?: unknown
  priority?: unknown
  upgrade?: unknown
  supported_reasoning_levels?: unknown
  multi_agent_version?: unknown
  supports_search_tool?: unknown
  supports_parallel_tool_calls?: unknown
}

export const CODEX_SPECIALIST_LOADER = 'claude-specialist-loader'
export const CODEX_ADJUDICATOR_LOADER = 'claude-adjudicator-loader'
/** Every project loader and the role that decides which model it is pinned to at launch. */
export const CODEX_LOADER_ROLES = {
  [CODEX_SPECIALIST_LOADER]: 'specialist',
  [CODEX_ADJUDICATOR_LOADER]: 'adjudicator',
  synthesizer: 'adjudicator',
} as const

const CODEX_MODEL_SLUG_RE = /^gpt-(\d+(?:\.\d+)*)-([a-z][a-z0-9]*)$/
const CODEX_REASONING_ORDER = ['low', 'medium', 'high', 'xhigh', 'max'] as const
/** Research is led by the Sol family and carried out by the Terra family. Which Sol and which Terra is never
 * written down: it is the newest one the signed-in account offers today (codexOptionsFromCatalogue). */
const LEAD_TIER = 'sol'
const RESEARCH_TIER = 'terra'
const LEAD_REASONING = 'max'
const RESEARCH_REASONING = 'xhigh'

function parseCodexModelSlug(slug: unknown): { version: number[]; tier: string } | null {
  const match = typeof slug === 'string' ? slug.match(CODEX_MODEL_SLUG_RE) : null
  return match ? { version: match[1].split('.').map(Number), tier: match[2] } : null
}

export function codexModelLabel(slug: string): string {
  const parsed = parseCodexModelSlug(slug)
  return parsed ? `GPT-${parsed.version.join('.')} ${parsed.tier[0].toUpperCase()}${parsed.tier.slice(1)}` : slug
}

function compareVersions(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0)
    if (difference) return difference
  }
  return 0
}

export function codexReasoningLevels(model: CodexCatalogueModel): string[] {
  if (!Array.isArray(model.supported_reasoning_levels)) return []
  return model.supported_reasoning_levels
    .map((level: any) => typeof level?.effort === 'string' ? level.effort : '')
    .filter(Boolean)
}

/** Why this model cannot run the research program, or null when it can. */
export function codexModelProblem(model: CodexCatalogueModel, reasoningLevel?: string): string | null {
  const name = codexModelLabel(String(model.slug ?? 'unknown'))
  if (model.visibility !== 'list' || model.supported_in_api !== true) {
    return `${name} is not offered to this ChatGPT account.`
  }
  if (reasoningLevel && !codexReasoningLevels(model).includes(reasoningLevel)) {
    return `${name} does not offer the '${reasoningLevel}' reasoning level.`
  }
  if (model.multi_agent_version !== 'v2') return `${name} cannot run several agents at once.`
  if (model.supports_search_tool !== true) return `${name} cannot search the web.`
  // Newer Codex releases stopped listing this field for every model, so only an explicit "no" counts.
  if (model.supports_parallel_tool_calls !== undefined && model.supports_parallel_tool_calls !== true) {
    return `${name} cannot use several tools at once.`
  }
  return null
}

function contractFor(model: CodexCatalogueModel, wanted: string): CodexModelContract | null {
  const offered = codexReasoningLevels(model)
  const ceiling = CODEX_REASONING_ORDER.indexOf(wanted as never)
  const reasoningLevel = [...CODEX_REASONING_ORDER].slice(0, ceiling + 1).reverse().find((level) => offered.includes(level))
  return reasoningLevel ? { model: String(model.slug), reasoningLevel, label: codexModelLabel(String(model.slug)) } : null
}

function executionKey(parent: CodexModelContract, specialist: CodexModelContract): string {
  return `codex|${parent.model}:${parent.reasoningLevel}|${specialist.model}:${specialist.reasoningLevel}`
}

function mixedOption(parent: CodexModelContract, specialist: CodexModelContract): CodexExecutionOption {
  return {
    key: executionKey(parent, specialist),
    label: `${parent.label} + ${specialist.label}`,
    description: `${parent.label} leads and checks the work. ${specialist.label} does the research.`,
    parent,
    specialist,
  }
}

function singleOption(model: CodexModelContract, lead: CodexModelContract): CodexExecutionOption {
  return {
    key: executionKey(model, model),
    label: `${model.label} only`,
    description: model === lead
      ? `${model.label} does everything. It is likely to use your plan faster.`
      : `${model.label} does everything. OpenAI ranks it above ${lead.label}, and it is likely to use your plan fastest.`,
    parent: model,
    specialist: model,
  }
}

/** Everything the cockpit needs to know about the models one ChatGPT account offers today. */
export interface CodexLineup {
  /** The choices in the run popup. The first one is the default. */
  options: readonly CodexExecutionOption[]
  /** The newest model of each family, such as { sol: 'gpt-6.2-sol' }. */
  newest: Readonly<Record<string, string>>
}

/**
 * Turn the account's own live model list into the choices the cockpit offers. Only the newest model of each
 * family is ever offered, so a new release is picked up on the next check with nobody editing this file, and
 * a retired one (OpenAI marks it with an `upgrade`) drops out. Returns null when nothing offered can run research.
 */
export function codexLineupFromCatalogue(models: readonly CodexCatalogueModel[]): CodexLineup | null {
  const newest = new Map<string, { row: CodexCatalogueModel; version: number[]; rank: number }>()
  for (const row of models) {
    const parsed = parseCodexModelSlug(row.slug)
    if (!parsed || row.upgrade || codexModelProblem(row)) continue
    const current = newest.get(parsed.tier)
    if (current && compareVersions(parsed.version, current.version) <= 0) continue
    newest.set(parsed.tier, {
      row, version: parsed.version, rank: typeof row.priority === 'number' ? row.priority : Number.MAX_SAFE_INTEGER,
    })
  }
  const ranked = [...newest.values()].sort((left, right) => left.rank - right.rank)
  // Should OpenAI drop the Sol name, its highest-ranked model leads. Without a Terra, the lead does everything:
  // a smaller model is never put in charge of research silently.
  const leadRow = newest.get(LEAD_TIER) ?? ranked[0]
  const lead = leadRow ? contractFor(leadRow.row, LEAD_REASONING) : null
  if (!leadRow || !lead) return null
  const researchRow = newest.get(RESEARCH_TIER)
  const research = researchRow && researchRow !== leadRow ? contractFor(researchRow.row, RESEARCH_REASONING) : null
  return {
    options: [
      ...(research ? [mixedOption(lead, research)] : []),
      singleOption(lead, lead),
      ...ranked
        .filter((entry) => entry.rank < leadRow.rank)
        .flatMap((entry) => contractFor(entry.row, LEAD_REASONING) ?? [])
        .map((contract) => singleOption(contract, lead)),
    ],
    newest: Object.fromEntries([...newest].map(([tier, entry]) => [tier, String(entry.row.slug)])),
  }
}

const namedContract = (model: string, reasoningLevel: string): CodexModelContract => (
  { model, reasoningLevel, label: codexModelLabel(model) }
)
const BUILT_IN_LEAD = namedContract('gpt-6.2-sol', LEAD_REASONING)

/** Used only until this computer has read the account's own list once. Never a limit on what can run. */
export const CODEX_BUILT_IN_LINEUP: CodexLineup = {
  options: [
    mixedOption(BUILT_IN_LEAD, namedContract('gpt-6.1-terra', RESEARCH_REASONING)),
    singleOption(BUILT_IN_LEAD, BUILT_IN_LEAD),
    singleOption(namedContract('gpt-6.3-astra', LEAD_REASONING), BUILT_IN_LEAD),
  ],
  newest: { sol: 'gpt-6.2-sol', terra: 'gpt-6.1-terra', luna: 'gpt-6-luna', astra: 'gpt-6.3-astra' },
}

let currentLineup: CodexLineup = CODEX_BUILT_IN_LINEUP

export function codexLineup(): CodexLineup {
  return currentLineup
}

export function setCodexLineup(lineup: CodexLineup): void {
  currentLineup = lineup
}

const CANONICAL_AGENT_NAME_RE = /^[a-z0-9][a-z0-9-]*$/
const CODEX_NATIVE_TASK_PREFIX = 'nostra_'

/**
 * Codex's public JSONL stream can expose a native child only as a SubAgentActivity row. Bind that
 * otherwise prompt-free row to the canonical orb through a reversible task name, never a fuzzy suffix.
 * Canonical names already exclude underscores, so hyphen -> underscore is one-to-one and zero-touch.
 */
export function codexNativeTaskName(canonicalName: string): string {
  if (!CANONICAL_AGENT_NAME_RE.test(canonicalName)) {
    throw new Error(`Unsafe canonical Codex subagent name '${canonicalName}'.`)
  }
  return `${CODEX_NATIVE_TASK_PREFIX}${canonicalName.replaceAll('-', '_')}`
}

export function canonicalAgentNameFromCodexNativePath(agentPath: unknown): string | null {
  if (typeof agentPath !== 'string' || !agentPath.trim()) return null
  const basename = agentPath.replaceAll('\\', '/').split('/').filter(Boolean).at(-1) || ''
  if (!basename.startsWith(CODEX_NATIVE_TASK_PREFIX)) return null
  const encoded = basename.slice(CODEX_NATIVE_TASK_PREFIX.length)
  if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(encoded)) return null
  const canonicalName = encoded.replaceAll('_', '-')
  return CANONICAL_AGENT_NAME_RE.test(canonicalName) ? canonicalName : null
}

/** Model names the canonical Claude prompt-program may declare. Each one means "the lead model of this run". */
const CANONICAL_LEAD_MODELS: readonly string[] = ['opus']

function badProfile(message: string): never {
  const error: any = new Error(message)
  error.statusCode = 400
  error.code = 'CODEX_PROFILE_INVALID'
  throw error
}

const CODEX_EXECUTION_KEY_RE = new RegExp(
  `^codex\\|(gpt-[a-z0-9.-]+):(${CODEX_REASONING_ORDER.join('|')})\\|(gpt-[a-z0-9.-]+):(${CODEX_REASONING_ORDER.join('|')})$`,
)

/**
 * A complete key names its own models, so it stays valid after OpenAI releases newer ones: a run that began on
 * GPT-6.2 finishes on GPT-6.2. Whether the account still offers those models is proved at launch, never here.
 */
function parseExecutionKey(key: string): Pick<CodexExecutionOption, 'key' | 'parent' | 'specialist'> | null {
  const match = key.match(CODEX_EXECUTION_KEY_RE)
  return match ? {
    key,
    parent: namedContract(match[1], match[2]),
    specialist: namedContract(match[3], match[4]),
  } : null
}

export function resolveCodexProfile(request: { model?: string; reasoningLevel?: string; profileKey?: string }): ResolvedProviderProfile {
  const requestedModel = String(request.model || '').trim().toLowerCase()
  const requestedKey = String(request.profileKey || '').trim().toLowerCase()
  const { options } = codexLineup()
  const selectedByKey = requestedKey
    ? options.find((option) => option.key === requestedKey) ?? parseExecutionKey(requestedKey)
    : undefined
  if (requestedKey && !selectedByKey) {
    badProfile(`Unsupported Codex execution profile '${request.profileKey}'.`)
  }
  const selectedByModel = !selectedByKey && requestedModel
    ? options.find((option) => option.parent.model === requestedModel)
    : undefined
  const selected = selectedByKey || selectedByModel || options[0]
  if (selectedByKey && requestedModel && requestedModel !== selected.parent.model) {
    badProfile('Codex model and execution-profile key disagree.')
  }
  if (!selectedByKey && requestedModel && !selectedByModel) {
    badProfile(`Unsupported Codex model '${request.model}'. Offered now: ${options.map((option) => option.label).join('; ')}.`)
  }
  if (request.reasoningLevel && request.reasoningLevel !== selected.parent.reasoningLevel) {
    badProfile(
      `${selected.parent.label} runs at '${selected.parent.reasoningLevel}' reasoning for cockpit research; `
      + `received '${request.reasoningLevel}'.`,
    )
  }
  return {
    provider: 'codex',
    profileKey: selected.key,
    model: selected.parent.model,
    reasoningLevel: selected.parent.reasoningLevel,
    executionProfile: {
      key: selected.key,
      parentModel: selected.parent.model,
      parentReasoning: selected.parent.reasoningLevel,
      specialistModel: selected.specialist.model,
      specialistReasoning: selected.specialist.reasoningLevel,
    },
  }
}

export function codexAgentExecutionProfile(
  agent: { name: string; sourcePath: string; model?: string },
  executionProfile: ResolvedProviderProfile = resolveCodexProfile({}),
): {
  model: string
  reasoningLevel: string
  role: 'specialist' | 'adjudicator'
} {
  const basename = agent.sourcePath.replaceAll('\\', '/').split('/').at(-1) || ''
  const declaresLead = Boolean(agent.model) && CANONICAL_LEAD_MODELS.includes(String(agent.model).trim().toLowerCase())
  if (agent.model && !declaresLead) {
    const error: any = new Error(
      `${agent.sourcePath}: canonical model alias '${agent.model}' has no Codex compatibility mapping.`,
    )
    error.code = 'CODEX_AGENT_MODEL_UNMAPPED'
    throw error
  }
  // Canonical model declarations are authoritative. In particular, an opus memo stays on the lead model; the
  // memo-only specialist convention applies only when the canonical agent does not explicitly choose a tier.
  const memoOnly = agent.name === 'memo-writer'
    || agent.name === 'module-memo-writer'
    || /(?:^|[-_])memo-writer(?:\.md)?$/i.test(basename)
  const adjudicator = declaresLead || (!memoOnly && (agent.name === 'synthesizer' || /^99_/.test(basename)))
  const models = executionProfile.executionProfile
  return adjudicator
    ? { model: models.parentModel!, reasoningLevel: models.parentReasoning!, role: 'adjudicator' }
    : { model: models.specialistModel!, reasoningLevel: models.specialistReasoning!, role: 'specialist' }
}

export function codexAgentLoaderName(
  agent: { name: string; sourcePath: string; model?: string },
  executionProfile: ResolvedProviderProfile = resolveCodexProfile({}),
): string {
  return codexAgentExecutionProfile(agent, executionProfile).role === 'adjudicator'
    ? CODEX_ADJUDICATOR_LOADER
    : CODEX_SPECIALIST_LOADER
}

/** Pin one project loader to this run's exact model. The loader files themselves name no model. */
export function pinCodexLoader(source: string, loader: string, executionProfile: ResolvedProviderProfile): string {
  const role = CODEX_LOADER_ROLES[loader as keyof typeof CODEX_LOADER_ROLES]
  if (!role) throw new Error(`Unknown Codex loader '${loader}'.`)
  const models = executionProfile.executionProfile
  const model = role === 'adjudicator' ? models.parentModel! : models.specialistModel!
  const reasoning = role === 'adjudicator' ? models.parentReasoning! : models.specialistReasoning!
  if (/^\s*model(?:_reasoning_effort)?\s*=/m.test(source)) {
    throw new Error(`Codex loader '${loader}' must not name a model; the launch pins the newest one.`)
  }
  return `model = ${JSON.stringify(model)}\nmodel_reasoning_effort = ${JSON.stringify(reasoning)}\n${source}`
}

const CODEX_COMPATIBILITY_PREAMBLE_TEMPLATE = `
CODEX / CLAUDE PROMPT-PROGRAM COMPATIBILITY CONTRACT

The canonical research program is the expanded .claude command body below. Follow it in full. Do not
look for or invoke a Codex slash command with the same name: Claude project slash commands are not Codex
commands. The server has already expanded every $ARGUMENTS and \${ARGUMENTS} placeholder exactly once.

Translate the canonical tool vocabulary without changing behavior:
${Object.entries(CODEX_TOOL_MAP).map(([tool, rule]) => `- ${tool}: ${rule}`).join('\n')}

Task compatibility is dynamic and path-based. When the program requests Task(subagent_type = NAME):
1. Find exactly one markdown file under .claude/agents/** whose YAML frontmatter name equals NAME.
2. Fail closed on zero matches or duplicate matches. Never substitute a similarly named agent.
3. Resolve the execution tier by convention, never by module name. Canonical model declarations take
   precedence: model: opus always uses __PARENT_MODEL__ at __PARENT_REASONING__, including memo roles. When no model is declared,
   memo-only roles (memo-writer and module-memo-writer), specialists, and triage use __SPECIALIST_MODEL__ at __SPECIALIST_REASONING__.
   Every 99_*.md synthesis and the root synthesizer/terminal adjudicator use __PARENT_MODEL__ at __PARENT_REASONING__.
4. Choose the project-scoped generic loader by the same convention: use claude-specialist-loader for
   every specialist, triage, or memo-only role; use claude-adjudicator-loader for every 99_*.md synthesis,
   the root synthesizer, and terminal adjudication. Spawn that loader with the exact model and reasoning
   tier above. In its message, provide the resolved
   canonical markdown path plus the Task message verbatim. Start that loader message with the exact line
   NOSTRA_SUBAGENT_TYPE: NAME so the cockpit can attribute the native subagent event to its canonical orb.
   Set the native spawn's task_name to exactly nostra_NAME with every hyphen in NAME replaced by one
   underscore (example: data-triage -> nostra_data_triage). Do not add a module, layer, ordinal, or any
   other prefix/suffix. This reversible name is required because some Codex JSONL versions expose only
   SubAgentActivity.agent_path, not the spawn prompt, while the child is live.
   The loader must read the WHOLE canonical file
   before acting. If that custom loader is unavailable, spawn the built-in default agent with the same
   path-and-message instruction AND explicitly set the same model and reasoning tier. Never copy the
   canonical agent body into the spawn message.
5. Preserve the command's requested parallelism, wait/join behavior, output path, verification, fail-fast,
   and no-git/commit contract exactly. A Task result is not complete until its required artifact is on disk.

SUBAGENT COMPLETION BARRIER — MANDATORY:
- Keep an explicit ledger of every native subagent you spawn in the current layer. A successful spawn call
  means only that the child was admitted; it does not mean the Task finished.
- Join every ledger entry to a terminal state. The native agent wait operation can return after only one
  child finishes or after a timeout, so call the collaboration wait/list operation again until every spawned
  child is terminal. Never use the unrelated exec-cell wait tool, a shell placeholder, or an assistant message
  as a substitute for the native collaboration wait operation.
- After each child reports completion, verify its exact required artifact exists, is non-placeholder, and passes
  the canonical post-write validation. A completed child with a missing or invalid artifact is a failed Task.
- Do not start a dependent layer or synthesis until the current layer has zero live/unresolved children and all
  required artifacts for that layer have passed validation. Preserve fail_fast exactly when a child fails.
- Before requesting publication or emitting any final assistant response, perform the barrier once more across
  the whole command: zero live/unresolved children, every required artifact present and valid, and every required
  synthesis/terminal record present. If a wait times out, wait again. If collaboration status is unavailable,
  fail explicitly and leave the run resumable; never say that work is "still in flight" and then end the turn.

Canonical agent frontmatter model alias opus means __PARENT_MODEL__ at __PARENT_REASONING__ reasoning without a role exception.
An absent model follows the path-based role policy above.
No other Claude model alias may be guessed.

The source hierarchy, caps, schemas, file paths, commits, and research output contracts are provider-neutral.
Do not simplify, summarize, shorten, or reinterpret the canonical prompt-program for Codex.
`.trim()

export function codexCompatibilityPreamble(
  executionProfile: ResolvedProviderProfile = resolveCodexProfile({}),
): string {
  const models = executionProfile.executionProfile
  return CODEX_COMPATIBILITY_PREAMBLE_TEMPLATE
    .replaceAll('__PARENT_MODEL__', models.parentModel!)
    .replaceAll('__PARENT_REASONING__', models.parentReasoning!)
    .replaceAll('__SPECIALIST_MODEL__', models.specialistModel!)
    .replaceAll('__SPECIALIST_REASONING__', models.specialistReasoning!)
}
