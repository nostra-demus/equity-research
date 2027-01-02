import { fmtDuration } from '../lib/format'
import { startTroubleNote } from '../lib/startTrouble'
import { useStore } from '../lib/store'
import type { DeploymentLag, HealthState, MarketFeedStatus, StartTrouble } from '../lib/types'

// Two presentational pieces, both reading the heartbeat `health` from the store (logic lives there):
//  - EngineStatusPill: the detailed indicator inside the top-bar status menu, and the only place our own
//                      upkeep (a stuck update, a price feed that stopped) gets explained. Nothing outside the
//                      menu points at it: the person using the cockpit cannot act on it
//  - OfflineBanner:    the full-width strip for when this person cannot use the cockpit (mounted in App):
//                      engine offline, no connection, sign-in expired. Nothing else (DESIGN.md §4)

type PillMeta = { label: string; color: string; pulse?: boolean }
const PILL: Record<HealthState, PillMeta> = {
  connecting: { label: 'Connecting…', color: 'var(--text-faint)' },
  online: { label: 'Live', color: 'var(--live)' },
  updating: { label: 'Updating…', color: 'var(--accent)', pulse: true },
  reconnecting: { label: 'Reconnecting…', color: 'var(--accent)', pulse: true },
  'engine-offline': { label: 'Engine offline', color: 'var(--bad)' },
  'your-network': { label: "You're offline", color: 'var(--bad)' },
  'session-expired': { label: 'Sign-in expired', color: 'var(--accent)' },
}

export function EngineStatusPill() {
  const health = useStore((s) => s.health)
  const deploymentLag = useStore((s) => s.deploymentLag)
  const marketFeed = useStore((s) => s.marketFeed)
  const startTrouble = useStore((s) => s.startTrouble)
  const staticMode = useStore((s) => s.staticMode)
  const checkNow = useStore((s) => s.checkHealthNow)
  if (staticMode) return null // read-only showcase has no live engine to be offline
  const note = upkeepNote({ health, deploymentLag, marketFeed, startTrouble })
  const m: PillMeta = note ? { label: note.pill, color: 'var(--accent)' } : PILL[health]
  const pill = (
    <button className="estatus" onClick={() => checkNow()} title={health === 'updating'
      ? 'Update pending. Existing runs continue. Full runs and saved Continue requests can queue.'
      : 'Engine connection — click to re-check'}>
      <span className={`estatus__dot${m.pulse ? ' estatus__dot--pulse' : ''}`} style={{ background: m.color }} />
      <span className="estatus__label">{m.label}</span>
    </button>
  )
  return note ? <div>{pill}<p className="barmenu__note">{note.body}</p></div> : pill
}

/** This tab runs an older copy of the app and has not found an unnoticed moment to reload (lib/freshVersion.ts). */
export function NewVersionRow() {
  const ready = useStore((s) => s.newVersionReady)
  const reload = useStore((s) => s.reloadToNewVersion)
  if (!ready) return null
  return (
    <button className="barmenu__item" onClick={reload}>
      <b>Load the newest version</b>
      <span>This tab is a version behind</span>
    </button>
  )
}

type BannerMeta = { title: string; body: string; cta: 'retry' | 'reload' }
const BANNER: Partial<Record<HealthState, BannerMeta>> = {
  'engine-offline': {
    title: 'Engine offline',
    body: "The research engine's machine is asleep or offline. You're seeing the last loaded state; live actions are paused.",
    cta: 'retry',
  },
  'your-network': {
    title: "You're offline",
    body: 'Your device lost its internet connection. This page reconnects automatically when you’re back online.',
    cta: 'retry',
  },
  'session-expired': {
    title: 'Sign-in expired',
    body: 'Your secure session timed out. Reload to sign in again.',
    cta: 'reload',
  },
}

type Note = { pill: string; body: string }

// Every merge to main waits for main's checks, the watcher's next tick, and a build before it is live. That
// is the release working, and nobody using the cockpit can act on it, so an update says nothing at all until
// it has waited far longer than a healthy one ever takes. Only then does the status menu name what is stuck.
export const UPDATE_STUCK_MS = 30 * 60_000

export function stuckUpdateNote(lag: DeploymentLag | null, now = Date.now()): Note | null {
  const waited = lag ? now - lag.pendingSince : 0
  if (!lag || waited < UPDATE_STUCK_MS) return null
  const wait = `The app works normally, but its newest version has waited ${fmtDuration(waited)}.`
  switch (lag.reason) {
    case 'dirty_nondata':
      return { pill: 'Live · update blocked', body: `${wait} The production folder has unexpected local files; move them out of it.` }
    case 'local_diverged':
      return { pill: 'Live · update blocked', body: `${wait} The production folder has local commits that have not reached main.` }
    case 'build_failed':
      return { pill: 'Live · update failed', body: `${wait} Its build failed and needs a code fix.` }
    case 'audit_pending':
      // The release itself installed; what is stuck is its audit record. Say so plainly — a person has to
      // repair it, and nothing will install after it until they do.
      return { pill: 'Live · update needs a repair', body: `${wait} The last update installed, but its audit record could not be written. Nothing more installs until that is repaired.` }
    case 'ci_not_green':
      return { pill: 'Live · update waiting', body: `${wait} The checks on main are not confirmed as passed.` }
    default:
      return { pill: 'Live · update delayed', body: wait }
  }
}

// The benchmark feed's own health — ui/server/src/market-feed-health.ts judges it from the files the
// engine can actually read, not from whether the doer machine's refresh timer merely says it ran. It is a
// data-quality note about ONE series, so it lives in the menu too; the portfolio's own comparison says
// which close it was measured to.
export function marketFeedNote(feed: MarketFeedStatus | null): Note | null {
  if (!feed || feed.state === 'healthy') return null
  return {
    pill: feed.state === 'missing' ? 'Live · index prices missing' : 'Live · index prices old',
    body: `The app works normally, but the index prices your portfolio is compared with are ${feed.state === 'missing' ? 'missing' : 'out of date'}. ${feed.detail}`,
  }
}

/** The one thing worth a quiet word while the engine is up, or null. An outage or an update being installed
 *  speaks for itself. A run that cannot start outranks a stuck update, which outranks one old series. */
export function upkeepNote(s: { health: HealthState; deploymentLag: DeploymentLag | null; marketFeed: MarketFeedStatus | null; startTrouble?: StartTrouble | null }): Note | null {
  return s.health === 'online' ? startTroubleNote(s.startTrouble ?? null) ?? stuckUpdateNote(s.deploymentLag) ?? marketFeedNote(s.marketFeed) : null
}

export function OfflineBanner() {
  const health = useStore((s) => s.health)
  const staticMode = useStore((s) => s.staticMode)
  const checkNow = useStore((s) => s.checkHealthNow)
  const info = staticMode ? null : BANNER[health]
  if (!info) return null // online/connecting/reconnecting -> no banner (React unmounts it instantly)
  return (
    <div className="offlinebar" role="alert" aria-live="polite">
      <span className="offlinebar__dot" />
      <span className="offlinebar__title">{info.title}</span>
      <span className="offlinebar__body">{info.body}</span>
      <span className="offlinebar__spacer" />
      {info.cta === 'reload' ? (
        <button className="btn btn--ghost offlinebar__btn" onClick={() => location.reload()}>Reload</button>
      ) : (
        <>
          <span className="offlinebar__retry"><span className="pulsedot" />retrying…</span>
          <button className="btn btn--ghost offlinebar__btn" onClick={() => checkNow()}>Retry now</button>
        </>
      )}
    </div>
  )
}
