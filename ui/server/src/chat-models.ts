import { codexLineup, codexModelLabel } from './providers/codex-contract'

export type ChatModelProvider = 'claude' | 'codex'
export type CodexReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export interface ChatModelSpec {
  id: string
  provider: ChatModelProvider
  model: string
  reasoningLevel?: CodexReasoningEffort
  parserReasoningLevel?: CodexReasoningEffort
}

// Chat ids are provider-qualified only where the underlying model name could otherwise be confused with
// a Claude alias. An id is only a name for the choice, kept so saved conversations remain resumable: the
// version in the Codex ids is where each choice started, not what answers. The Claude names mean the newest
// model of that family to the installed CLI, and `family` does the same for Codex (resolveChatModel).
export const CHAT_MODEL_SPECS: readonly (Omit<ChatModelSpec, 'model'> & { model?: string; family?: string })[] = [
  { id: 'sonnet', provider: 'claude', model: 'sonnet' },
  { id: 'opus', provider: 'claude', model: 'opus' },
  { id: 'haiku', provider: 'claude', model: 'haiku' },
  { id: 'codex:gpt-5.6-sol', provider: 'codex', family: 'sol', reasoningLevel: 'max', parserReasoningLevel: 'low' },
  { id: 'codex:gpt-5.6-terra', provider: 'codex', family: 'terra', reasoningLevel: 'medium', parserReasoningLevel: 'medium' },
  { id: 'codex:gpt-5.6-luna', provider: 'codex', family: 'luna', reasoningLevel: 'low', parserReasoningLevel: 'low' },
] as const

export const DEFAULT_CHAT_MODEL_ID = 'sonnet'
export const DEFAULT_CHAT_MODEL_IDS = CHAT_MODEL_SPECS.map((choice) => choice.id).join(',')

export function resolveChatModel(value: unknown): ChatModelSpec | null {
  const id = typeof value === 'string' ? value.trim().toLowerCase() : ''
  const found = CHAT_MODEL_SPECS.find((choice) => choice.id === id)
  if (!found) return null
  const { family, ...choice } = found
  const model = family ? codexLineup().newest[family] : choice.model
  return model ? { ...choice, model } : null // null: the account no longer offers this family at all
}

// Reviewed catalogue ids get their explicit provider route. A host may also pin a concrete Claude model
// id through ENGINE_CHAT_MODELS_ALLOWED; preserve that pre-existing escape hatch without letting an unknown
// provider-qualified Codex id bypass the reviewed GPT catalogue.
export function resolveAllowedChatModel(value: unknown, allowedModels: readonly string[]): ChatModelSpec | null {
  const id = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!id) return null
  const allowed = new Set(allowedModels.map((model) => model.trim().toLowerCase()).filter(Boolean))
  const reviewed = resolveChatModel(id)
  if (reviewed) return allowed.has(reviewed.id) ? reviewed : null
  if (id.startsWith('codex:') || !allowed.has(id)) return null
  return { id, provider: 'claude', model: id }
}

/** Resolve an HTTP request without ever substituting a different explicitly requested model. */
export function resolveChatRequestModel(
  value: unknown,
  allowedModels: readonly string[],
  defaultModel: string,
): ChatModelSpec | null {
  const requested = typeof value === 'string' ? value.trim() : ''
  if (requested) return resolveAllowedChatModel(requested, allowedModels)
  const effectiveDefault = publicChatModelCatalogue(allowedModels, defaultModel).defaultModel
  return effectiveDefault ? resolveAllowedChatModel(effectiveDefault, allowedModels) : null
}

/** The reviewed catalogue the browser may truthfully offer for this host configuration, with the exact name
 * of the model each choice means today where it is known. */
export function publicChatModelCatalogue(
  allowedModels: readonly string[],
  defaultModel: string,
  claudeName: (family: string) => string | undefined = () => undefined,
): {
  models: string[]
  defaultModel: string | null
  labels: Record<string, string>
} {
  const models = [...new Set(allowedModels.flatMap((id) => {
    const choice = resolveAllowedChatModel(id, allowedModels)
    if (!choice) return []
    return resolveChatModel(choice.id) || (/^claude-[A-Za-z0-9._-]{1,53}$/.test(choice.id) && choice.id.length <= 60)
      ? [choice.id]
      : []
  }))]
  const normalizedDefault = defaultModel.trim().toLowerCase()
  const labels = models.flatMap((id) => {
    const choice = resolveChatModel(id)
    const label = choice && (choice.provider === 'codex' ? codexModelLabel(choice.model) : claudeName(choice.model))
    return label ? [[id, label]] : []
  })
  return {
    models,
    labels: Object.fromEntries(labels),
    defaultModel: models.includes(normalizedDefault) ? normalizedDefault : models[0] ?? null,
  }
}
