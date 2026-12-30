import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { api, isStatic } from '../lib/api'
import { horizonText } from '../lib/answer'
import { currentCalls, publishedCalls, publishedCallsScorecard, publishedCallUpdates, publishedNeedsAttention } from '../lib/callsView'
import { FLAT_PCT, callChart, overdueText, type CallRow } from '../lib/callsChart'
import { callReturnValue, callTrackingSnapshot, latestCompletedReview, signedPercent as ret } from '../lib/callsTracking'
import { decisionColor, shortDay } from '../lib/format'
import { PaperPortfolioPanel } from './PaperPortfolioPanel'
import type { CallSummary, CallsScorecard, CallTimelineEntry, CallsResult, CallUpdate, NeedsAttentionRow } from '../lib/types'
import './CallsTracker.css'

// Every call the engine has made and what happened since. It opens on one chart: a bar per company for how far
// the price moved, coloured only where the call took a side. Everything else is behind ⋯, one view at a time:
// each past call with its reviews, what changed, checks past their date, and the simulated paper account.

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))
function money(cur?: string | null, v?: number | null): string {
  if (v === null || v === undefined) return '—'
  return `${(cur || '').trim()} ${v}`.trim()
}

type TLNode = { kind: 'call' | CallTimelineEntry['status']; label: string; sub: string; subTone?: 'pos' | 'neg'; reached: boolean; title: string; onClick?: () => void }
type CallsView = 'chart' | 'history' | 'updates' | 'overdue' | 'paper'
const VIEWS: Record<CallsView, [title: string, sub: string]> = {
  chart: ['Calls', 'Price move since each call, as of its last review'],
  history: ['Every call', 'Newest first, with each review since'],
  updates: ['What changed', 'New calls and reviews, newest first'],
  overdue: ['Past their date', 'Forecasts and stop conditions nobody has answered yet'],
  paper: ['Paper portfolio', 'What the calls would have done with simulated money'],
}

export function CallsTracker() {
  const close = useStore((s) => s.closeCalls)
  const updateCall = useStore((s) => s.updateCall)
  const fileDueReview = useStore((s) => s.fileDueReview)
  const refreshDashboard = useStore((s) => s.refreshDashboard)
  const openCallFile = useStore((s) => s.openCallFile)
  const setToast = useStore((s) => s.setToast)
  // copy the paste-ready Stage-One sheet note (from the latest review's §8 memo_delta block)
  const copyStageOne = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setToast({ msg: 'Stage-One comment copied to clipboard', tone: 'good' })
    } catch {
      setToast({ msg: 'Could not copy — open the delta memo and copy section 6', tone: 'info' })
    }
  }, [setToast])
  const anyRunForTicker = useStore((s) => s.anyRunForTicker)
  const launchPending = useStore((s) => s.launchPending)
  const [data, setData] = useState<CallsResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<CallsView>('chart')
  const [menu, setMenu] = useState(false)
  const [tick, setTick] = useState(0) // each press of Refresh, for the views that read their own data
  const staticMode = isStatic()

  const reqGen = useRef(0)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const load = useCallback(async (showLoading = false) => {
    const gen = ++reqGen.current
    if (mounted.current) {
      if (showLoading) setLoading(true)
      setError(null)
    }
    try {
      const res = await api.calls()
      if (mounted.current && gen === reqGen.current) {
        setData(res)
        setError(null)
      }
    } catch {
      if (mounted.current && gen === reqGen.current) {
        setError('Published Calls history is temporarily unavailable. Your saved research has not been changed.')
      }
    } finally {
      if (mounted.current && gen === reqGen.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    load()
    const id = setInterval(load, 15_000) // settle in newly-filed reviews / dashboards
    return () => clearInterval(id)
  }, [load])
  useEffect(() => {
    // Escape steps back one level: the menu, then the view behind it, then the panel.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (menu) setMenu(false)
      else if (view !== 'chart') setView('chart')
      else close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close, menu, view])

  // The published endpoint is versioned independently from the browser bundle. Fail closed if an old or
  // partial deploy sends a non-array field instead of letting one malformed payload take down the panel.
  const calls = useMemo(() => publishedCalls(data?.calls), [data?.calls])
  const current = useMemo(() => currentCalls(calls), [calls])
  const currentRoots = useMemo(() => new Set(current
    .map((call) => call?.run_root)
    .filter((root): root is string => typeof root === 'string' && root.length > 0)), [current])
  const updates = useMemo(() => publishedCallUpdates(data?.updates), [data?.updates])
  const overdue = useMemo(() => publishedNeedsAttention(data?.needs_attention), [data?.needs_attention])
  const scorecard = useMemo(() => publishedCallsScorecard(data?.scorecard), [data?.scorecard])
  const chart = useMemo(() => callChart(current), [current])
  const [title, sub] = VIEWS[view]
  const go = (next: CallsView) => { setView(next); setMenu(false) }
  const card = (c: CallSummary, historical = false) => (
    <CallCard
      key={c.run_root}
      c={c}
      historical={historical}
      busy={anyRunForTicker(c.ticker) || launchPending?.ticker === c.ticker} // pending covers the click→ack window; refreshActiveRuns covers the rest
      staticMode={staticMode}
      onUpdate={() => updateCall(c.ticker)}
      onFileDue={(w) => fileDueReview(c.ticker, w)}
      onOpen={openCallFile}
      onCopyNote={copyStageOne}
    />
  )

  return (
    <motion.div className="calls" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
      <div className="calls__head">
        {view !== 'chart' && <button className="btn btn--ghost btn--mini" onClick={() => setView('chart')}>← Calls</button>}
        <div className="calls__heading">
          <div className="calls__title">{title}</div>
          <div className="calls__sub">{sub}</div>
        </div>
        <div className="calls__tools">
          <button className="btn btn--ghost btn--mini" onClick={() => { load(true); setTick((n) => n + 1) }} disabled={loading} title="Read the latest calls">{loading ? 'Loading…' : 'Refresh ↻'}</button>
          <button className="btn btn--ghost btn--mini" aria-label="More about the calls" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>
          <button className="btn btn--ghost btn--mini" onClick={close} aria-label="Close">✕</button>
          {menu && (
            <>
              <div className="calls__scrim" onClick={() => setMenu(false)} />
              <div className="dlmenu calls__menu" role="menu" aria-label="More about the calls">
                <MenuItem name="Every call" sub={`${calls.length} so far, older ones included, and the score`} onClick={() => go('history')} />
                <MenuItem name="What changed" sub={`${updates.length} new calls and reviews`} onClick={() => go('updates')} />
                {overdue.length > 0 && <MenuItem name="Past their date" sub={`${overdue.length} checks nobody has answered yet`} onClick={() => go('overdue')} />}
                <MenuItem name="Paper portfolio" sub="simulated money, not a real account" onClick={() => go('paper')} />
                <MenuItem name="Open the written summary" sub="the latest one on file" onClick={() => { setMenu(false); if (data?.dashboard) openCallFile(data.dashboard, 'Calls dashboard'); else setToast({ msg: 'No summary yet. Rebuild it to make one.', tone: 'info' }) }} />
                {!staticMode && <MenuItem name="Rebuild the written summary" sub="starts a run" onClick={() => { setMenu(false); refreshDashboard() }} />}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="calls__body">
        {error && (
          <div className="calls__error" role="status">
            <span>{error}</span>
            <button className="btn btn--ghost btn--mini" onClick={() => load(true)}>Try again</button>
          </div>
        )}
        {view === 'paper' ? (
          <PaperPortfolioPanel staticMode={staticMode} tick={tick} />
        ) : calls.length === 0 ? (
          <div className="calls__empty">{loading ? 'Loading…' : 'No calls yet. Run the full research on a company and its call appears here.'}</div>
        ) : view === 'updates' ? (
          <CallsUpdates rows={updates} staticMode={staticMode} onOpen={openCallFile} />
        ) : view === 'overdue' ? (
          <OverdueChecks rows={overdue} onOpen={openCallFile} />
        ) : view === 'history' ? (
          <>
            {scorecard && <CallsScorecardPanel scorecard={scorecard} />}
            {calls.map((c) => card(c, !currentRoots.has(c.run_root)))}
          </>
        ) : (
          <>
            {chart.sided.length > 0 && (
              <ChartGroup
                title="Calls that took a side" scale={chart.scale} rows={chart.sided} card={card}
                note={([['ours', 'our way'], ['against', 'against us'], ['flat', 'about flat']] as const).filter(([k]) => chart.tally[k] > 0).map(([k, words]) => `${chart.tally[k]} ${words}`).join(' · ')}
              />
            )}
            {chart.watching.length > 0 && <ChartGroup title="Only watching, no position" note="Not scored" scale={chart.scale} rows={chart.watching} card={card} />}
            <div className="cchart__foot">
              <p title={PRICE_ONLY_NOTE}>Price only, not against the market</p>
              {current.some((c) => c.integrity_status !== 'verified') && <p>○ figures not verified yet</p>}
              {calls.length > current.length && <p>Latest call per company. <button type="button" className="cchart__link" onClick={() => setView('history')}>{calls.length - current.length} older</button></p>}
              {overdue.length > 0 && <p>{overdue.length} {overdue.length === 1 ? 'check is' : 'checks are'} past {overdue.length === 1 ? 'its' : 'their'} date. <button type="button" className="cchart__link" onClick={() => setView('overdue')}>See {overdue.length === 1 ? 'it' : 'them'}</button></p>}
            </div>
          </>
        )}
      </div>
    </motion.div>
  )
}

function MenuItem({ name, sub, onClick }: { name: string; sub: string; onClick: () => void }) {
  return <button className="dlmenu__item" role="menuitem" onClick={onClick}><b>{name}</b><span>{sub}</span></button>
}

const OUTCOME = { ours: 'Our way', against: 'Against us', flat: 'About flat' } as const
/** The chart's two caveats, kept as tooltips so the chart itself stays a chart (DESIGN.md §12, "No paragraph explains the page"). */
const PRICE_ONLY_NOTE = 'The move in the share price alone, so it does not prove a call was right or wrong.'
const FLAT_NOTE = `Within ${FLAT_PCT}% of the price at the call.`

/** Bars on one shared scale either side of the price at the call. A row opens the whole call under it. */
function ChartGroup({ title, note, rows, scale, card }: { title: string; note: string; rows: CallRow[]; scale: number; card: (c: CallSummary) => React.ReactNode }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <section className="cchart" aria-label={title}>
      <h3 className="cchart__head">{title}<span>{note}</span></h3>
      <ul>
        {rows.map((r) => {
          const id = r.call.run_root
          const width = r.move === null ? 0 : Math.max(0.6, (Math.abs(r.move) / scale) * 50)
          const read = r.move === null ? 'No review has recorded a price yet.'
            : `${r.asOf ? `Price at the review on ${shortDay(r.asOf)}` : 'Price at the last review'}${r.price === null ? '' : `: ${money(r.call.currency, r.price)}`}${r.call.entry_price === null ? '' : `, against ${money(r.call.currency, r.call.entry_price)} at the call`}.`
          return (
            <li key={id}>
              <button type="button" className={`cchart__row${open === id ? ' is-open' : ''}`} aria-expanded={open === id} title={read} onClick={() => setOpen(open === id ? null : id)}>
                <span className="cchart__who">
                  <b>{r.call.ticker}</b>
                  {r.call.decision !== 'Watchlist' && <span>{r.label}</span>}
                  <small>{shortDay(r.call.decision_date)}</small>
                  {r.unchecked && <i role="img" aria-label="some figures not verified yet">○</i>}
                </span>
                <span className="cchart__track">
                  {r.move === null ? <small>no price recorded yet</small>
                    : <span className={`cchart__bar cchart__bar--${r.outcome ?? 'none'}`} style={{ width: `${width}%`, [r.move < 0 ? 'right' : 'left']: '50%' }} />}
                </span>
                <span className="cchart__move">{r.move === null ? '' : ret(r.move)}</span>
                <span className="cchart__say">{r.outcome && <em className={`cchart__pill cchart__pill--${r.outcome}`} title={r.outcome === 'flat' ? FLAT_NOTE : undefined}>{OUTCOME[r.outcome]}</em>}</span>
              </button>
              {open === id && card(r.call)}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function CallsScorecardPanel({ scorecard }: { scorecard: CallsScorecard }) {
  return (
    <section className="callscore" aria-label="Overall Nostra call scorecard">
      <div className="callscore__head">
        <div><strong title="One latest outcome per call that is not provisional. Returns use Selected and Short calls only.">Nostra scorecard</strong></div>
        <span>{scorecard.assessed_calls} scored · {scorecard.mixed} mixed · {scorecard.unscored} unscored / not assessable{scorecard.excluded_provisional ? ` · ${scorecard.excluded_provisional} provisional excluded` : ''}</span>
      </div>
      <div className="callscore__metrics">
        <div><span>Calls worked</span><strong className="tone--good">{scorecard.worked}</strong></div>
        <div><span>Calls failed</span><strong className="tone--bad">{scorecard.failed}</strong></div>
        <div><span>Average position result</span><strong>{ret(scorecard.average_return_pct)}</strong></div>
        <div><span>Versus benchmark</span><strong>{ret(scorecard.average_vs_benchmark_pct)}</strong></div>
      </div>
      <div className="callscore__horizons">
        {scorecard.horizons.map((row) => (
          <div key={row.window}>
            <span>{row.window.toUpperCase()}</span>
            <strong>{ret(row.average_return_pct)}</strong>
            <small>{row.reviewed ? `${ret(row.average_vs_benchmark_pct)} vs benchmark · ${row.worked} worked · ${row.failed} failed · ${row.reviewed} reviewed` : 'No reviews yet'}</small>
          </div>
        ))}
      </div>
      <div className={`callscore__confidence callscore__confidence--${scorecard.confidence_check.status}`}>
        <strong>Confidence check</strong><span>{scorecard.confidence_check.detail}</span>
      </div>
    </section>
  )
}

function CallsUpdates({ rows, staticMode, onOpen }: { rows: CallUpdate[]; staticMode: boolean; onOpen: (path: string, title: string) => void }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <div className="calls__empty">
        {staticMode
          ? 'Updates are available in the live cockpit. This read-only showcase does not rebuild published history.'
          : 'No recorded changes yet. A new dated call or completed review will appear here in plain English.'}
      </div>
    )
  }
  return (
    <div className="callupdates" aria-label="Published call changes">
      {rows.map((row) => (
        <button
          className={`callupdate callupdate--${row.tone}`}
          key={row.id}
          disabled={!row.source_path}
          onClick={() => row.source_path && onOpen(row.source_path, `${row.kind === 'review' ? 'Review' : 'Investment thesis'} — ${row.ticker}`)}
          title={row.source_path ? 'Open the published source behind this update' : undefined}
        >
          <span className="callupdate__rail" />
          <span className="callupdate__body">
            <span className="callupdate__meta">
              <span>{row.kind === 'review' ? 'Review' : 'Call'}</span>
              <span>{row.at || 'date not recorded'}</span>
              {row.company && <span>{row.company}</span>}
            </span>
            <strong>{row.headline}</strong>
            {row.detail && <span className="callupdate__detail">{row.detail}</span>}
          </span>
          {row.source_path && <span className="callupdate__open" aria-hidden="true">›</span>}
        </button>
      ))}
    </div>
  )
}

const OVERDUE_KIND = { forecast: 'Forecast', kill_criteria: 'Stop condition', forecast_reversal: 'Two reviews disagree' } as const

/** Forecasts whose window closed with no answer, stop conditions whose event passed unchecked, and answers a
 *  later review flipped without saying so (scripts/eval.py AS, AW, BR; CLAUDE.md §8 and §19). */
function OverdueChecks({ rows, onOpen }: { rows: NeedsAttentionRow[]; onOpen: (path: string, title: string) => void }) {
  return (
    <ul className="overdue">
      {rows.map((r, i) => (
        <li key={`${r.run_root}-${r.type}-${i}`}>
          <button type="button" title={r.description} onClick={() => onOpen(r.final_thesis_path, `Investment Thesis — ${r.ticker}`)}>
            <b>{r.ticker}</b>
            <span>{overdueText(r.description)}</span>
            <small>{OVERDUE_KIND[r.type]} · {r.due_date ? shortDay(r.due_date) : 'no date'}</small>
          </button>
        </li>
      ))}
    </ul>
  )
}

function CallCard({ c, historical, busy, staticMode, onUpdate, onFileDue, onOpen, onCopyNote }: {
  c: CallSummary
  historical: boolean
  busy: boolean
  staticMode: boolean
  onUpdate: () => void
  onFileDue: (window: string) => void
  onOpen: (path: string, title: string) => void
  onCopyNote: (text: string) => void
}) {
  // nodes = the call itself, then each review checkpoint in time order
  const nodes: TLNode[] = [{
    kind: 'call', label: 'Call', sub: dash(c.decision_date), reached: true,
    title: `Call: ${dash(c.decision)} on ${dash(c.decision_date)} · entry ${money(c.currency, c.entry_price)}`,
  }]
  for (const t of c.timeline) {
    const reached = t.status === 'done' || t.status === 'due' || t.status === 'overdue'
    const callReturn = callReturnValue(c, t.absolute_return_pct)
    const sub = t.status === 'done' ? ret(callReturn) : dash(t.due_date)
    const detail = t.status === 'done'
      ? `Reviewed ${dash(t.review_date)} · price ${dash(t.review_price)} · ${ret(callReturn)} · thesis ${dash(t.thesis_status)} · forecasts ${dash(t.forecasts_confirmed)}✓/${dash(t.forecasts_falsified)}✗${t.memo_delta_file ? ' · click: memo delta' : t.review_file ? ' · click: review JSON' : ''}`
      : `${t.window} review ${t.status} — due ${dash(t.due_date)}`
    const subTone = t.status === 'done' && callReturn != null ? (callReturn >= 0 ? 'pos' : 'neg') : undefined
    // a done checkpoint opens its human-readable memo delta when the review filed one; else the raw review JSON
    const onClick = t.memo_delta_file
      ? () => onOpen(t.memo_delta_file!, `${c.ticker} ${t.window} memo delta`)
      : t.review_file
        ? () => onOpen(t.review_file!, `${c.ticker} ${t.window} review`)
        : undefined
    nodes.push({ kind: t.status, label: t.window, sub, subTone, reached, title: detail, onClick })
  }
  // Use the actual review date: a scheduled review can be filed after a newer-due ad-hoc checkpoint.
  const lastDelta = latestCompletedReview(c.timeline.filter((t) => t.memo_delta_file || t.stage_one_comment))
  // amber fill reaches the furthest checkpoint time has passed (done/due/overdue)
  let reachedIdx = 0
  nodes.forEach((n, i) => { if (n.reached) reachedIdx = i })
  const n = nodes.length
  const inset = 100 / (2 * n)
  const span = 100 - 2 * inset
  const fillW = n > 1 ? (reachedIdx / (n - 1)) * span : 0

  const nc = c.next_checkpoint
  const dueNow = nc && (nc.status === 'due' || nc.status === 'overdue')
  const forecastsTotal = c.forecasts.open + c.forecasts.confirmed + c.forecasts.falsified + c.forecasts.expired + c.forecasts.other
  const tracking = callTrackingSnapshot(c)

  return (
    <div className="callcard">
      <div className="callcard__top">
        <div className="callcard__id">
          <span className="verdict" style={{ color: decisionColor(c.decision || '') }}>{dash(c.decision)}</span>
          {c.integrity_status === 'provisional' && (
            <span
              className="flag flag--bad"
              title={`Truth-integrity: provisional${c.integrity_verdict ? ` (verify-evidence verdict: ${c.integrity_verdict})` : ''}${c.integrity_banner ? ' — the finish-gate stamped this run PROVISIONAL' : ''}. Resolve before trusting this call's numbers.`}
            >
              ⚠ UNVERIFIED
            </span>
          )}
          {c.decision_is_post_mortem_capped && (
            <span className="flag flag--warn" title="A terminal pre-mortem red-team verdict downgraded this call below its original rating — open the thesis for the pre-mortem's verdict and killer risk.">
              ⚠ CAPPED
            </span>
          )}
          {historical && <span className="flag flag--past" title="A newer dated call for this company is shown in Current">PAST CALL</span>}
          <span className="callcard__name" title={dash(c.company)}>{dash(c.company)}</span>
          <span className="callcard__tkr">{c.ticker}{c.exchange ? ` · ${c.exchange}` : ''}</span>
        </div>
        <div className="callcard__when" title={c.time_horizon ?? undefined}>{dash(c.decision_date)}{horizonText(c.time_horizon) && <><br />{horizonText(c.time_horizon)} horizon</>}</div>
      </div>

      <div className="calltrack">
        <p className="calltrack__original">{tracking.originalSentence}</p>
        <div className="calltrack__action">
          <span>Action now</span>
          <strong className={`tone--${tracking.actionNow.tone}`}>{tracking.actionNow.label}</strong>
          <small>{tracking.actionNow.detail}</small>
        </div>
        {tracking.result && (
          <div className="calltrack__result">
            <span>Price result versus thesis result</span>
            <strong className={`tone--${tracking.result.tone}`}>{tracking.result.headline}</strong>
            <small>{tracking.result.thesis}</small>
          </div>
        )}
        <div className="calltrack__grid">
          <div className="calltrack__cell">
            <span className="calltrack__label">{tracking.checkpoint?.label || 'Latest check'}</span>
            <strong>{tracking.checkpoint?.price || 'Not reviewed yet'}</strong>
            <span className={`calltrack__metric tone--${tracking.checkpoint?.returnTone || 'neutral'}`}>
              {tracking.checkpoint?.returnLabel || 'Return at check'}: {tracking.checkpoint?.returnFromCall || 'not available yet'}
            </span>
            {tracking.checkpoint?.benchmarkDelta && <small>{tracking.checkpoint.benchmarkDelta}</small>}
            {tracking.checkpoint?.sincePrevious && <small>{tracking.checkpoint.sincePrevious}</small>}
          </div>
          <div className="calltrack__cell">
            <span className="calltrack__label">Confidence change</span>
            <strong className={`tone--${tracking.confidence.tone}`}>{tracking.confidence.label}</strong>
            <small>{tracking.confidence.detail}</small>
          </div>
          <div className="calltrack__cell">
            <span className="calltrack__label">Next check</span>
            <strong className={`tone--${tracking.nextCheck?.tone || 'neutral'}`}>
              {tracking.nextCheck?.date || 'Not scheduled'}
            </strong>
            <small>{tracking.nextCheck?.detail || 'No future checkpoint recorded'}</small>
          </div>
        </div>
        {tracking.evidence && (
          <div className="calltrack__evidence" title={tracking.evidence}>
            <span>What is going right / wrong</span>
            <p>{tracking.evidence}</p>
          </div>
        )}
        {tracking.learning && (
          <div className="calltrack__learning" title={tracking.learning}>
            <span>Why we were right / wrong · lesson carried forward</span>
            <p>{tracking.learning}</p>
          </div>
        )}
      </div>

      <div className="calltl">
        <div className="calltl__base" style={{ left: `${inset}%`, width: `${span}%` }} />
        <div className="calltl__fill" style={{ left: `${inset}%`, width: `${fillW}%` }} />
        <div className="calltl__row">
          {nodes.map((node, i) => (
            <div
              key={i}
              className={`tlnode tlnode--${node.kind}${node.onClick ? ' clickable' : ''}`}
              title={node.title}
              onClick={node.onClick}
            >
              <div className="tlnode__dot" />
              <div className="tlnode__label">{node.label}</div>
              <div className={`tlnode__sub${node.subTone ? ' ' + node.subTone : ''}`}>{node.sub}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="callcard__foot">
        <button className="btn btn--mini" onClick={onUpdate} disabled={staticMode || busy} title="Fetch the latest price and re-check forecasts/risks now (files an ad-hoc review)">
          {busy ? 'Updating…' : 'Update now'}
        </button>
        {dueNow && <button className="btn btn--ghost btn--mini" onClick={() => onFileDue(nc!.window)} disabled={staticMode || busy} title={`File the scheduled ${nc!.window} review`}>File {nc!.window} review</button>}
        <button className="btn btn--ghost btn--mini" onClick={() => onOpen(c.final_thesis_path, `Investment Thesis — ${c.ticker}`)}>Thesis</button>
        {lastDelta?.memo_delta_file && (
          <button className="btn btn--ghost btn--mini" onClick={() => onOpen(lastDelta.memo_delta_file!, `${c.ticker} memo delta (${lastDelta.window})`)} title="What changed since the memo — the latest review's 2–3 page delta">
            Delta memo
          </button>
        )}
        {lastDelta?.stage_one_comment && (
          <button className="btn btn--ghost btn--mini" onClick={() => onCopyNote(lastDelta.stage_one_comment!)} title="Copy the latest Stage-One sheet comment">
            Copy note
          </button>
        )}
        <span className="callcard__hint">
          {forecastsTotal > 0 && <>{c.forecasts.confirmed}✓/{c.forecasts.falsified}✗ of {forecastsTotal} forecasts · </>}
          {nc ? <>next: {nc.window} {nc.status === 'overdue' ? 'overdue' : nc.status} {dash(nc.due_date)}</> : 'no checkpoints'}
        </span>
      </div>
    </div>
  )
}
