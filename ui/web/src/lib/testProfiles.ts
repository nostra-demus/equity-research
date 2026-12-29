import type { ProviderExecutionProfile } from './provider'

// Codex choices for tests only. The app itself never names a version: the server sends today's list.
export const CODEX_EXECUTION_PROFILE: Required<ProviderExecutionProfile> = {
  key: 'codex|gpt-6.2-sol:max|gpt-6.1-terra:xhigh',
  parentModel: 'gpt-6.2-sol',
  parentReasoning: 'max',
  specialistModel: 'gpt-6.1-terra',
  specialistReasoning: 'xhigh',
}

export const CODEX_SOL_ONLY_EXECUTION_PROFILE: Required<ProviderExecutionProfile> = {
  key: 'codex|gpt-6.2-sol:max|gpt-6.2-sol:max',
  parentModel: 'gpt-6.2-sol',
  parentReasoning: 'max',
  specialistModel: 'gpt-6.2-sol',
  specialistReasoning: 'max',
}
