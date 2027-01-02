import type { RunKind } from './types'

// The provider is an execution adapter, never a product mode. Keep launch acknowledgement policy
// derived from the work being launched so Claude and Codex cannot acquire different cockpit flows.
export const PROVIDER_TRANSPARENT_UX_CONTRACT_VERSION = 'provider-transparent-ux/1'

export function requiresTypedSubjectConfirmation(kind: RunKind): boolean {
  return kind === 'full'
}

export function typedSubjectConfirmationMatches(typed: string, frozenSubject: string): boolean {
  return typed.trim().toUpperCase() === frozenSubject.trim().toUpperCase()
}

export function preflightConfirmationMatches(kind: 'full' | 'rerun', requiresTypedConfirm: boolean): boolean {
  return requiresTypedConfirm === requiresTypedSubjectConfirmation(kind)
}

/** Launch diagnostics can contain host paths or credentials. Translate known causes into fixed public
 * text; never turn an arbitrary process exception into toast copy. Shared by single runs and chains. */
export function launchFailureMessage(reason?: string, message?: string): string | undefined {
  if (reason !== 'launch_failed' && reason !== 'spawn_failed' && reason !== 'continuation_spawn_failed') return undefined
  if (/\bfrozen evidence generation is writable\b/i.test(message || '')) {
    return 'The saved evidence must be read-only before this run can start. Your completed work is saved.'
  }
  return 'The engine could not start this run. Your completed work is saved. Check Activity for recovery details.'
}

// Why a run failed, in the few words the Runs list has room for. The saved note begins with the engine's
// own reason code, and may go on with words from the computer that can hold paths or account names: only
// the code is read here, and it is turned into fixed text. A code that is not listed shows nothing beside
// the status; the whole note stays in the row's tooltip for whoever looks after the app.
const RUN_FAILURE_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^(launch_failed|spawn_failed|continuation_spawn_failed|readiness_check_threw)$/, 'Could not start'],
  [/^out_of_credits$/, 'Plan limit reached'],
  [/^api_error_40[13]$/, 'Sign-in rejected'],
  [/^api_error_429$/, 'Rate limited'],
  [/^api_error_/, 'Provider error'],
  [/^(error_max_turns|continuation_limit_reached)$/, 'Ran out of steps'],
  [/^(incomplete_deliverables|no_artifact_progress|codex_incomplete_orchestration)$/, 'Report not written'],
  [/^(publication_failed|publication_transport_changed|output_lineage_failed|terminal_proof_failed)$/, 'Results not saved'],
  [/^(supervisor_restart|supervisor_shutdown)$/, 'Stopped by an app update'],
  [/^(nonzero_exit|error_during_execution|provider_stream_error|provider_process_nonclean)$/, 'Stopped mid-run'],
]

export function runFailureWords(note?: string | null): string {
  const code = /^[a-z][a-z0-9_]*/.exec(note?.trim() ?? '')?.[0]
  return (code && RUN_FAILURE_WORDS.find(([pattern]) => pattern.test(code))?.[1]) || ''
}
