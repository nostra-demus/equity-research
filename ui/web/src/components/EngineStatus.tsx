import { fmtDuration } from '../lib/format'
import { useStore } from '../lib/store'
import type { DeploymentLag, HealthState, MarketFeedStatus } from '../lib/types'

// Two presentational pieces, both reading the heartbeat `health` from the store (logic lives there):
//  - EngineStatusPill: the detailed indicator inside the top-bar status menu, and the only place a
//                      production update that is stuck gets explained
//  - OfflineBanner:    the full-width strip for a problem with what this person sees (mounted in App).
//                      Our own release steps are never one (DESIGN.md §4)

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
  const staticMode = useStore((s) => s.staticMode)
  const checkNow = useStore((s) => s.checkHealthNow)
  if (staticMode) return null // read-only showcase has no live engine to be offline
  const stuck = health === 'online' ? stuckUpdateNote(deploymentLag) : null
  const feed = health === 'online' ? marketFeedBanner(marketFeed) : null
  // A real outage/update always outranks a stale benchmark feed — the feed is a data-quality note about
  // one series, not a reason to stop showing the engine as live.
  const quiet = stuck ?? feed
  const m: PillMeta = quiet ? { label: quiet.pill, color: 'var(--accent)' } : PILL[health]
  const pill = (
    <button className="estatus" onClick={() => checkNow()} title={health === 'updating'
      ? 'Update pending. Existing runs continue. Full runs and saved Continue requests can queue.'
      : 'Engine connection — click to re-check'}>
      <span className={`estatus__dot${m.pulse ? ' estatus__dot--pulse' : ''}`} style={{ background: m.color }} />
      <span className="estatus__label">{m.label}</span>
    </button>
  )
  return stuck ? <div>{pill}<p className="barmenu__note">{stuck.body}</p></div> : pill
}

type BannerMeta = { title: string; body: string; cta: 'retry' | 'reload' | 'refresh' }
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

// Every merge to main waits for main's checks, the watcher's next tick, and a build before it is live. That
// is the release working, and nobody using the cockpit can act on it, so an update says nothing at all until
// it has waited far longer than a healthy one ever takes. Only then does the status menu name what is stuck.
export const UPDATE_STUCK_MS = 30 * 60_000

export function stuckUpdateNote(lag: DeploymentLag | null, now = Date.now()): { pill: string; body: string } | null {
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
// engine can actually read, not from whether the doer machine's refresh timer merely says it ran. Every
// way that timer can fail was quiet before this: an empty benchmark line in one chart was the only
// symptom, and nobody watches a chart caption. This is a data-quality note about ONE series, so it is
// always the lowest-priority banner — a real outage says so first.
type FeedBanner = BannerMeta & { pill: string }
export function marketFeedBanner(feed: MarketFeedStatus | null): FeedBanner | null {
  if (!feed || feed.state === 'healthy') return null
  return {
    title: feed.state === 'missing' ? 'Benchmark feed missing' : 'Benchmark feed stale',
    body: feed.detail,
    cta: 'refresh',
    pill: feed.state === 'missing' ? 'Live · feed missing' : 'Live · feed stale',
  }
}

export function OfflineBanner() {
  const health = useStore((s) => s.health)
  const marketFeed = useStore((s) => s.marketFeed)
  const staticMode = useStore((s) => s.staticMode)
  const checkNow = useStore((s) => s.checkHealthNow)
  const feedInfo = health === 'online' ? marketFeedBanner(marketFeed) : null
  const info = staticMode ? null : BANNER[health] ?? feedInfo
  if (!info) return null // online/connecting/reconnecting -> no banner (React unmounts it instantly)
  return (
    <div className="offlinebar" role="alert" aria-live="polite">
      <span className="offlinebar__dot" />
      <span className="offlinebar__title">{info.title}</span>
      <span className="offlinebar__body">{info.body}</span>
      <span className="offlinebar__spacer" />
      {info.cta === 'reload' ? (
        <button className="btn btn--ghost offlinebar__btn" onClick={() => location.reload()}>Reload</button>
      ) : info.cta === 'refresh' ? (
        <>
          <span className="offlinebar__retry">checking…</span>
          <button className="btn btn--ghost offlinebar__btn" onClick={() => checkNow()}>Refresh status</button>
        </>
      ) : (
        <>
          <span className="offlinebar__retry"><span className="pulsedot" />retrying…</span>
          <button className="btn btn--ghost offlinebar__btn" onClick={() => checkNow()}>Retry now</button>
        </>
      )}
    </div>
  )
}
