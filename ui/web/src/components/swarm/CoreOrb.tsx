import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../../lib/store'
import { resolveVerdict } from '../../lib/format'
import { privateMemoDates, privateMemoLive } from '../../lib/privateMemos'
import { whilePrivateMemoVisible } from '../../lib/privateMemoVisibility'
import './CoreOrb.css'

interface Props {
  x: number
  y: number
  r: number
  decision: any | null
  bloom: boolean
  armed: boolean
  onClick: () => void
  onHover?: (hovering: boolean) => void
}

type Tier = { tier: 'thesis' | 'memo' | 'dossier'; label: string; sub: string }

export function CoreOrb(props: Props) {
  const ticker = useStore(s => s.activeSwarm === 'research' && s.constellationSwarm === 'research' ? s.selectedTicker : null)
  const selection = useStore(s => s.selectToken)
  return <RunCore key={JSON.stringify([ticker, selection])} {...props} ticker={ticker} />
}

function RunCore({ x, y, r, decision, bloom, armed, onClick, onHover, ticker }: Props & { ticker: string | null }) {
  const reports = useStore((s) => s.reports)
  const openReport = useStore((s) => s.openReport)
  // research's core is the Memo (master synthesizer); a constellation swarm's core is its terminal
  // module's Dossier — verdict read via the swarm's self-declared field (e.g. commodity `action`)
  const isResearch = useStore((s) => s.constellationSwarm === 'research')
  const verdictField = useStore((s) => s.swarms.find((w) => w.id === s.constellationSwarm)?.verdictField)
  const ref = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState<{ cx: number; top: number } | null>(null)
  const size = r * 2
  const label = isResearch ? 'Memo' : 'Dossier'
  const hasMemo = !!resolveVerdict(decision, verdictField)

  // a completed run writes up to three documents — show every one that exists, each opening in the
  // reader (which has read + Download for PDF/Word/HTML/Markdown). Order = most-distilled first.
  const tiers: Tier[] = [
    reports.thesis && { tier: 'thesis', label: 'Investment Thesis', sub: 'the full thesis & committee decision' },
    reports.memo && { tier: 'memo', label: 'Memo', sub: 'the ~10-page plain-English read' },
    reports.dossier && { tier: 'dossier', label: 'Full Dossier', sub: 'every artifact, lossless' },
  ].filter(Boolean) as Tier[]
  const hasReports = tiers.length > 0
  const cls = `core${bloom ? ' core--bloom' : armed ? ' core--armed' : ''}`

  const exactRun = useStore(s => s.requestedResearchRun)
  const runRoot = useStore(s => s.runRoot)
  const lookup = !!ticker && privateMemoLive()
  const [dates, setDates] = useState<string[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!lookup || !ticker) return
    return whilePrivateMemoVisible(signal => {
      privateMemoDates(ticker, signal).then(rows => {
        if (!signal.aborted) setDates(rows)
      }).catch(() => { if (!signal.aborted) setFailed(true) })
    }, () => { setAnchor(null); setDates(null); setFailed(false) })
  }, [lookup, ticker, attempt])

  // A historical selection belongs to exactly one run. The regular memo wins for an identical
  // run, while a different dated private memo remains available on the default company view.
  const eligible = useMemo(() => (dates ?? []).filter(date => {
    const root = `analyses/${ticker}_${date}`
    return (!exactRun || root === exactRun) && !(reports.memo && root === runRoot)
  }), [dates, ticker, exactRun, reports.memo, runRoot])
  const openPrivate = useCallback((date: string) => {
    if (!ticker) return
    setAnchor(null)
    useStore.setState({ openOutput: { title: `Memo — ${ticker}`, privateMemo: { ticker, date } }, workspaceView: 'report' })
  }, [ticker])

  // A click during discovery waits for the owner-scoped answer before opening a completion plan.
  // Keeping that intent in the keyed orb also discards it when the operator changes companies.
  useEffect(() => {
    if (!anchor || hasReports || failed || (lookup && dates === null)) return
    if (eligible.length === 1) openPrivate(eligible[0])
    else if (!eligible.length) { setAnchor(null); onClick() }
  }, [anchor, hasReports, lookup, dates, failed, eligible, openPrivate, onClick])
  const onCoreClick = () => {
    if (!hasReports && !lookup) return onClick()
    if (anchor) return setAnchor(null)
    if (!hasReports && eligible.length === 1) return openPrivate(eligible[0])
    if (!hasReports && dates !== null && !eligible.length && !failed) return onClick()
    const rc = ref.current?.getBoundingClientRect()
    if (rc) setAnchor({ cx: rc.left + rc.width / 2, top: rc.top - 12 })
  }
  return (
    <div
      ref={ref}
      className={cls}
      style={{ left: x, top: y, width: size, height: size }}
      role="button" tabIndex={0} aria-label={label}
      onClick={e => { e.stopPropagation(); onCoreClick() }}
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onCoreClick() } }}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      title={eligible.length ? 'Open the completed research memo' : hasReports ? 'Open this run’s documents — Memo, Thesis, Full Dossier' : hasMemo ? `Open the ${label}` : `The ${label} — see what’s still missing, and finish it without redoing work`}
    >
      <div className="core__ring" />
      <div className="core__decision" style={{ color: 'var(--text)' }}>{label}</div>

      {anchor && createPortal(
        <>
          <div className="reportpop__scrim" onClick={() => setAnchor(null)} />
          <div className="reportpop" style={{ left: anchor.cx, top: anchor.top }} onClick={(e) => e.stopPropagation()}>
            <div className="reportpop__label">{hasReports && !eligible.length ? `This run produced ${tiers.length} document${tiers.length === 1 ? '' : 's'} — read or download each` : 'Research documents'}</div>
            {tiers.map((t) => (
              <button key={t.tier} className="reportpop__item" onClick={() => { openReport(t.tier); setAnchor(null) }}>
                <b>{t.label}</b>
                <span>{t.sub}</span>
              </button>
            ))}
            {hasReports && !eligible.length && <div className="reportpop__hint">each opens with read + Download (PDF · Word · HTML · Markdown)</div>}
            {eligible.map(date => <button className="reportpop__item" key={date} onClick={() => openPrivate(date)}>
              <b>Memo</b><span>{date} · Private</span>
            </button>)}
            {lookup && dates === null && !failed && <div className="reportpop__hint" role="status">Checking for a saved memo…</div>}
            {failed && !hasReports && <button className="reportpop__item" onClick={() => { setAnchor(null); onClick() }}>View the completion plan</button>}
            {failed && <button className="reportpop__item" onClick={() => { setFailed(false); setAttempt(n => n + 1) }}>Couldn’t check for a private memo. Retry</button>}
          </div>
        </>,
        document.body,
      )}
    </div>
  )
}
