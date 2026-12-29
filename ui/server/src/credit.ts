import type { RunProvider } from './providers/types'
import type { CreditPreflight } from './types'

type PlanWindow = NonNullable<CreditPreflight['windows']>[string]

// Last-known plan-usage / rate-limit status, learned passively from any run's rate_limit_event
// (free — no extra spend) and refreshed actively by /api/credit-check. The CLI reports the currently
// BINDING window per call, so we also accumulate each window we've seen into `windows`.
const statuses = new Map<RunProvider, CreditPreflight>()
const windows = new Map<RunProvider, Record<string, PlanWindow>>()

const isOver = (window: { resetsAt?: number }, now: number) =>
  window.resetsAt !== undefined && window.resetsAt * 1000 <= now

export function getCreditStatus(provider: RunProvider = 'claude', now = Date.now()): CreditPreflight {
  const status = statuses.get(provider)
  // Once a window has started again its old number says nothing, so it is dropped, not shown as today's.
  const live = Object.fromEntries(Object.entries(windows.get(provider) ?? {}).filter(([, window]) => !isOver(window, now)))
  if (!status || (isOver(status, now) && !Object.keys(live).length)) return { ok: true, checked: false, windows: {} }
  if (isOver(status, now)) return { ok: true, checked: true, status: 'allowed', checkedAt: status.checkedAt, windows: live }
  return { ...status, windows: live }
}

/** Two reset times within a few minutes are the same window: the CLIs round them differently. */
function sameWindow(known: PlanWindow | undefined, next: PlanWindow): boolean {
  return !!known && (known.resetsAt === undefined || next.resetsAt === undefined || Math.abs(known.resetsAt - next.resetsAt) < 300)
}

export function setCreditStatus(s: CreditPreflight, provider: RunProvider = 'claude') {
  const known = { ...windows.get(provider) }
  const learn = (name: string, next: PlanWindow) => {
    // A run often names its window without a percentage. That must not wipe a percentage already read.
    const utilization = next.utilization ?? (sameWindow(known[name], next) ? known[name].utilization : undefined)
    known[name] = { ...next, ...(utilization !== undefined ? { utilization } : {}) }
  }
  for (const [name, window] of Object.entries(s.windows ?? {})) learn(name, window)
  if (s.rateLimitType) {
    learn(s.rateLimitType, {
      ...s.windows?.[s.rateLimitType],
      utilization: s.utilization, resetsAt: s.resetsAt, status: s.status, isUsingOverage: s.isUsingOverage,
    })
  }
  statuses.set(provider, { ...s, checkedAt: Date.now() })
  windows.set(provider, known)
}
