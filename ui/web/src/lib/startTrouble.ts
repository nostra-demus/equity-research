import { fmtStampLocal } from './format'
import { isRunProvider, providerLabel } from './provider'
import type { StartTrouble } from './types'

/** Read the `startCheck` block of `/api/health`. Anything it does not recognise is "nothing to say". */
export function readStartTrouble(block: any): StartTrouble | null {
  if (!block || typeof block !== 'object') return null
  const text = (value: unknown): string => typeof value === 'string' ? value.trim().replace(/\.+$/, '') : ''
  if (block.state === 'failed') return { kind: 'rehearsal', reason: text(block.reason) }
  for (const [provider, check] of Object.entries<any>(block.providers && typeof block.providers === 'object' ? block.providers : {})) {
    if (check?.closed === true) return { kind: 'provider', provider, reason: text(check.signInReason) || 'Its sign-in refused a test message', since: text(check.signInAt) }
    if (check?.ready === 'no') return { kind: 'provider', provider, reason: text(check.readyReason), since: text(check.readySince) }
  }
  const failed = block.failedStart
  if (failed && typeof failed === 'object' && text(failed.reason)) {
    return { kind: 'start', provider: text(failed.provider), what: text(failed.what), reason: text(failed.reason), at: text(failed.at) }
  }
  return null
}

// The engine checks by itself that a run can start: it rehearses a start in every tab after each restart,
// proves each provider every hour, and remembers a run that never reached its provider
// (ui/server/src/start-check.ts). When one of those fails, this is where the real reason is read, before
// anyone finds out by clicking Run. The run buttons themselves already use the provider that can run.
export function startTroubleNote(trouble: StartTrouble | null): { pill: string; body: string } | null {
  if (!trouble) return null
  const name = (provider: string) => isRunProvider(provider) ? providerLabel(provider) : provider
  const reason = trouble.reason ? ` ${trouble.reason}.` : ''
  switch (trouble.kind) {
    case 'rehearsal':
      return { pill: 'Live · runs can’t start', body: `A run could not start when the app tested itself after its last restart.${reason}` }
    case 'provider':
      return { pill: `Live · ${name(trouble.provider)} can’t run`, body: `${name(trouble.provider)} has not been able to run${trouble.since ? ` since ${fmtStampLocal(trouble.since)}` : ''}.${reason}` }
    case 'start':
      return { pill: 'Live · a run could not start', body: `A run on ${name(trouble.provider)} could not start${trouble.at ? ` at ${fmtStampLocal(trouble.at)}` : ''}${trouble.what ? ` (${trouble.what})` : ''}.${reason}` }
  }
}
