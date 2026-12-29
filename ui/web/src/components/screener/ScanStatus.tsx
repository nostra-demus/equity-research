// What the news scanner is doing, for someone who opened "Watch live": is it looking right now, what did the
// last look read / keep / drop, where did it come from, and when is the next one. How the scanner itself is
// holding up (providers, retries, the note a troubled look leaves) is upkeep and lives in the News scanner
// panel (PipelineDiagnostics), so nobody reading the wire is handed a warning they cannot act on.

import { useEffect, useState } from 'react'
import { useStore } from '../../lib/store'

const agoMin = (iso?: string | null) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000)) : null)
const inMin = (iso?: string | null) => (iso ? Math.round((new Date(iso).getTime() - Date.now()) / 60_000) : null)
const hhmm = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '')
// compact token count for the per-look log (12345 → "12k", 800 → "800")
const ktok = (n?: number) => (n && n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : n ? String(n) : '')

// friendly names for the fetch layers (keyed on each item's `via` provenance)
const SOURCE_LABEL: Record<string, string> = {
  gdelt: 'Global press',
  rss: 'RSS feeds',
  nse: 'India · NSE',
  hkex: 'Hong Kong · HKEX',
  asx: 'Australia · ASX',
  gov: 'Government data',
  reddit: 'Reddit',
  other: 'Other',
}

export function ScanStatus() {
  const status = useStore((s) => s.newsStatus)
  const scanningSince = useStore((s) => s.scanningSince)
  const lastCycle = useStore((s) => s.lastCycle)
  const cycleLog = useStore((s) => s.cycleLog)

  // a slow self-owned clock keeps the relative times ("next look in 3m", "2m ago") honest without leaning
  // on the parent — one 30s interval, cleared on unmount. "Looking now" itself flips via SSE, not this.
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  if (!status) return <div className="scanstat"><span className="scanstat__live">checking the scanner…</span></div>
  if (!status.enabled) {
    return (
      <div className="scanstat">
        <span className="scanstat__live scanstat__live--off">News scanning is off, so this list is not updating</span>
      </div>
    )
  }

  // "Looking now" comes from the news-cycle-start SSE (with its phase). A cycle-start with no matching end
  // within the guard window is stale (a cycle that threw) — don't latch it forever; the server's cycle
  // timeout is a few minutes, so 4 min is a safe ceiling. We ALSO fall back to status.running so a page
  // loaded MID-cycle (the start event already fired) still reads live until the next status refresh.
  const fresh = scanningSince && Date.now() - scanningSince.since < 4 * 60_000
  const looking = fresh || status.running
  const drain = fresh && scanningSince!.phase === 'drain'
  const ago = agoMin(status.lastCycleAt)
  const next = inMin(status.nextCycleAt) // stale (past) values are ignored below

  const liveLine = looking
    ? drain
      ? 'Catching up on the backlog…'
      : 'Looking now — reading the sources…'
    : next != null && next >= 0
      ? `Next look in ~${next === 0 ? '<1' : next}m`
      : ago != null
        ? `Last look ${ago === 0 ? 'just now' : `${ago}m ago`} · looks every ${status.intervalMin}m`
        : 'First look coming up…'

  const lc = lastCycle
  const sourceRows = lc?.sources
    ? Object.entries(lc.sources).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
    : []

  return (
    <div className="scanstat">
      <div className="scanstat__row">
        <span className={`scanstat__pulse${looking ? ' scanstat__pulse--on' : ''}`} aria-hidden />
        <span className="scanstat__live" aria-live="polite">{liveLine}</span>
      </div>

      {lc && (lc.fetched > 0 || lc.picked + lc.watched + lc.dropped > 0 ? (
        <div className="scanstat__last" title={lc.feed_commit_version === 1
          ? 'The most recent look: raw items fetched, then how many outcomes crossed the durable feed boundary'
          : 'Legacy look: pick/watch/drop counts predate durable feed-boundary proof'}>
          {/* a drain cycle fetches nothing (it works the backlog), so "read" is only meaningful for a fetch */}
          {lc.phase === 'drain' ? 'Last look sorted the backlog' : <>Last look read <b>{lc.fetched.toLocaleString()}</b></>}
          {lc.feed_commit_version === 1 ? <>
            {' · '}inbox-eligible <b className="scanstat__kept">{lc.picked + lc.watched}</b>
            {' · '}dropped <b>{lc.dropped.toLocaleString()}</b>
          </> : <>
            {' · '}legacy report: inbox-eligible <b className="scanstat__kept">{lc.picked + lc.watched}</b>
            {' · '}dropped <b>{lc.dropped.toLocaleString()}</b> · feed durability unverified
          </>}
        </div>
      ) : (
        <div className="scanstat__last">{lc.feed_commit_version === 1 ? 'Last look: nothing new' : 'Last look: legacy report · outcome durability unverified'}</div>
      ))}

      {sourceRows.length > 0 && (
        <div className="scanstat__sources" aria-label="Where the last look's items came from">
          {sourceRows.map(([via, n]) => (
            <span key={via} className="scanstat__src">
              {SOURCE_LABEL[via] || via}<span className="scanstat__srcn">{n}</span>
            </span>
          ))}
        </div>
      )}

      {cycleLog.length > 1 && (
        <details className="scanstat__log">
          <summary>Recent looks ({cycleLog.length})</summary>
          <div className="scanstat__logrows">
            {cycleLog.slice(0, 12).map((c, i) => (
              <div key={`${c.ts}-${i}`} className="scanstat__logrow">
                <span className="scanstat__logtime">{hhmm(c.ts)}</span>
                <span className="scanstat__logbody">
                  read {c.fetched.toLocaleString()} · {c.feed_commit_version === 1
                    ? <>inbox-eligible {c.picked + c.watched} · dropped {c.dropped.toLocaleString()}</>
                    : <>legacy outcomes {c.picked + c.watched}/{c.dropped.toLocaleString()} · feed durability unverified</>}
                  {c.phase === 'drain' ? ' · backlog' : ''}
                  {c.local_tokens ? <span className="scanstat__loglocal"> · local {ktok(c.local_tokens)} tok</span> : c.local_down ? <span className="scanstat__loglocal scanstat__loglocal--down"> · local call failed</span> : ''}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
