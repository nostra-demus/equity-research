import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { bookRows, bookSummary, dueLabel, dueRead, dueWords, groupByDue, lateFraction, manualCheck, staleSpan } from '../../lib/bookDue'
import { displayHeadline, originalHeadline, plainRoute } from '../../lib/plain'
import { isLaunchHealthBlocked, useStore } from '../../lib/store'
import type { BoardThesis } from '../../lib/types'
import { BookHealth, CheckpointTimeline, ConvictionStrip, convDir } from './ConvictionCard'
import { ProviderMiniSelector } from '../ProviderMiniSelector'
import { BookFilters, type BookRow, bookComparator, bookFiltersActive, emptyBookFilters, matchesBookFilters, rowHeadline } from './BookFilters'
import './booklist.css'

// The ideas we are tracking (the Activity drawer of the screener). Every event put through the checks is
// one compact row, grouped by where it stands against its next check: late (missed in the last 30 days,
// the only red on the page), on time, and gone stale (missed longer ago, cleared in one click). Events
// that did not become a tracked idea sit folded under the list. A row opens the idea, "Check now" starts
// its due check by hand where the engine offers it, and "See the check" opens an untracked event's check
// on the board (a tracked idea's is one step inside the opened idea). Reads ONLY the canonical board index
// (DESIGN.md §10, "The tracked ideas list").

// where the human can put an idea by hand (plus "engine" = follow the checks again)
const MOVE_LANES: { to: 'watchlist' | 'provisional' | 'full_machine'; label: string }[] = [
  { to: 'watchlist', label: 'Watching' },
  { to: 'provisional', label: 'Early ideas' },
  { to: 'full_machine', label: 'Strong ideas' },
]
const effStatus = (t: BoardThesis) => t.effective_status || t.status

// the day an event was checked, "12 Jun"
const fmtDay = (s?: string | null) => {
  if (!s) return ''
  const d = new Date(s)
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
const capFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// The score ring — conviction 0–100 as a conic dial, the ring colour encoding which way the idea is
// moving (teal up, red down, quiet grey while it's still awaiting its first check).
function EdgeDial({ score, dir = 'flat', size = 38 }: { score: number | null | undefined; dir?: 'up' | 'down' | 'await' | 'flat'; size?: number }) {
  if (score == null) return null
  const angle = Math.round((score / 100) * 360)
  return (
    <div
      className={`edgedial edgedial--${dir}`}
      title={`Idea strength ${score}/100 — how confident the checks are that the market is missing this`}
      style={{ ['--deg' as any]: `${angle}deg`, ['--dial-size' as any]: `${size}px` }}
    >
      <span className="edgedial__num">{score}</span>
    </div>
  )
}

function ThesisDetail() {
  const detail = useStore((s) => s.scThesisDetail)
  const close = useStore((s) => s.closeThesisDetail)
  const sendToResearch = useStore((s) => s.sendToResearch)
  const launchPending = useStore((s) => s.launchPending)
  const openCallFile = useStore((s) => s.openCallFile)
  const board = useStore((s) => s.scBoard)
  const moveThesis = useStore((s) => s.moveThesis)
  const restoreConviction = useStore((s) => s.restoreConviction)
  const scSelectSignal = useStore((s) => s.scSelectSignal)
  const closePipeline = useStore((s) => s.closePipeline)
  const [confirmFor, setConfirmFor] = useState<string | null>(null)
  if (!detail?.thesis) return null
  const t = detail.thesis
  const meta = t.meta || {}
  // the board carries the human-move state (effective status + override marker) for this thesis
  const bt = board?.theses.find((x) => x.thesis_id === meta.thesis_id)
  const m05 = t.M0_5 || {}
  const m065 = t.M0_6_5 || {}
  const m066 = t.M0_6_6 || {}
  const cands = detail.candidates?.candidates || []
  const handedOff = new Set((detail.handoffs || []).map((h: any) => h.ticker))
  return (
    <div className="tdetail" onClick={() => setConfirmFor(null)}>
      <div className="tdetail__top">
        <button className="btn btn--ghost tdetail__back" onClick={close}>← back</button>
        <span className={`chip tdetail__status tdetail__status--${bt ? effStatus(bt) : meta.status}`}>{plainRoute(bt ? effStatus(bt) : meta.status)}</span>
        {bt?.override && (
          <span className="pcard__chip pcard__chip--moved" title={`Your move${bt.override.reason ? ` — "${bt.override.reason}"` : ''}`}>
            moved by you · the checks said: {plainRoute(bt.status)}
          </span>
        )}
        {typeof m066.final_score === 'number' && <EdgeDial score={m066.final_score} dir={convDir(bt?.conviction)} size={34} />}
        <span className="tdetail__id">{meta.thesis_id}</span>
      </div>
      <div className="tdetail__headline" title={originalHeadline(t) || undefined}>{displayHeadline(t)}</div>
      {bt?.conviction && <ConvictionStrip conv={bt.conviction} />}
      {detail.conviction?.checkpoints?.length ? (
        <section className="tdetail__cptl">
          <h4>{bt?.conviction?.archived ? 'The proof points — how this idea closed' : 'The proof points — what we are waiting on'}</h4>
          <CheckpointTimeline detail={detail.conviction} />
          {bt?.conviction?.archived && (
            <button className="btn btn--ghost tdetail__restore" onClick={() => void restoreConviction(meta.thesis_id)} title="Re-open this idea onto the live book and keep monitoring it">
              ↩ restore to the live book
            </button>
          )}
        </section>
      ) : null}

      <div className="tdetail__move" onClick={(e) => e.stopPropagation()}>
        <span className="tdetail__move-label" title="Put this idea where YOU think it belongs. Your move is marked on the card; the checks' own verdict stays visible, and nothing the engine wrote is changed.">
          move this idea:
        </span>
        <div className="seg tdetail__lanes" role="group" aria-label="Move this idea">
          {MOVE_LANES.map((l) => {
            const here = bt ? effStatus(bt) === (l.to === 'watchlist' ? 'watchlist_manual' : l.to) || (l.to === 'watchlist' && effStatus(bt).startsWith('watchlist')) : false
            return (
              // no board entry (bt missing) → moves are disabled rather than blind: a move needs the
              // board's effective status to mean anything
              <button key={l.to} className={`seg__btn${here ? ' seg__btn--on' : ''}`} disabled={here || !bt} onClick={() => void moveThesis(meta.thesis_id, l.to)}>
                {l.label}
              </button>
            )
          })}
        </div>
        {bt?.override && (
          <button className="btn btn--ghost tdetail__follow" onClick={() => void moveThesis(meta.thesis_id, 'engine')} title="Clear your move and show this idea where the checks put it">
            follow the checks again
          </button>
        )}
      </div>

      <div className="tdetail__grid">
        <section>
          <h4>What happened — just the fact</h4>
          <p>{t.M0_1?.event_statement}</p>
        </section>
        <section>
          <h4>What has actually changed</h4>
          <ul>
            {(t.M0_2?.world_changes || []).map((w: any) => (
              <li key={w.id}><b>{w.id}</b> {w.change_description}: {w.quantitative_magnitude} <span className="tdetail__dim">vs {w.baseline_reference}</span></li>
            ))}
          </ul>
        </section>
        <section>
          <h4>When we would drop this idea</h4>
          <p>{m05.falsification_sentence}</p>
        </section>
        <section>
          <h4>Why the market may be missing this</h4>
          <p>{t.M0_6_3?.variant_paragraph}</p>
          {m066.blended_calculation && <p className="tdetail__dim mono">{m066.blended_calculation}</p>}
          {m065.trigger_name && <p>⚡ {m065.trigger_name} <span className="tdetail__dim">{m065.trigger_date_range}</span></p>}
        </section>
      </div>

      <h4 className="tdetail__cands-title">Companies this idea points to</h4>
      <table className="atable tdetail__cands">
        <thead>
          <tr><th>#</th><th>Ticker</th><th>Company</th><th>Buy or short?</th><th className="atable__num" title="How directly this company feels the event, 0–100">Exposure</th><th title="The market's reaction vs what the event justifies on fundamentals — under-reacted flags a possible mispricing">Gap to price</th><th title="Are its filings already in the data folder?">Filings</th><th></th></tr>
        </thead>
        <tbody>
          {cands.map((c: any, i: number) => {
            const pool = !!c.prior_coverage?.data_pool_present
            const done = handedOff.has(c.ticker)
            return (
              <tr key={c.candidate_id || c.ticker}>
                <td>{i + 1}</td>
                <td className="mono">{c.ticker}</td>
                <td>{c.company_name}<div className="tdetail__dim">{c.exposure_rationale}</div></td>
                <td>{String(c.side || '').replace(/_/g, ' ')}</td>
                <td className="atable__num">{c.exposure_score}/100</td>
                <td>
                  {(() => {
                    const ni = c.news_impact
                    if (!ni || !ni.gap_read || ni.gap_read === 'not_applicable') return <span className="tdetail__dim">—</span>
                    const label = ni.gap_read === 'underpriced_candidate' ? 'under-reacted' : ni.gap_read === 're_rate_to_judge' ? 'over-reacted' : 'priced'
                    const color = ni.gap_read === 'underpriced_candidate' ? 'var(--live)' : ni.gap_read === 're_rate_to_judge' ? 'var(--accent-bright)' : 'var(--text-faint)'
                    const pct = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}%`
                    const moves = typeof ni.observed_move_pct === 'number' && typeof ni.implied_move_pct === 'number' ? ` · moved ${pct(ni.observed_move_pct)}, fair ${pct(ni.implied_move_pct)}` : ''
                    return <span style={{ color }} title={`News-impact sizing: ${label}${moves}`}>{label}</span>
                  })()}
                </td>
                <td><span className="pooldot" style={{ background: pool ? 'var(--live)' : 'var(--text-faint)' }} title={pool ? 'filings are in — deep research can start' : 'no filings yet — add them before research'} /></td>
                <td>
                  {done ? (
                    <span className="tdetail__dim">sent ✓</span>
                  ) : confirmFor === c.ticker ? (
                    <button className="btn btn--amber" disabled={launchPending?.key === `handoff:${meta.thesis_id}:${c.ticker}`} onClick={(e) => { e.stopPropagation(); void sendToResearch(meta.thesis_id, c.ticker, pool) }}>
                      {launchPending?.key === `handoff:${meta.thesis_id}:${c.ticker}` ? 'sending…' : 'yes — send it ▸'}
                    </button>
                  ) : (
                    <button className="btn btn--ghost" onClick={(e) => { e.stopPropagation(); setConfirmFor(c.ticker) }} title={`Copies this idea's memo into data/${c.ticker}/ for the research team. Starting the deep research run stays a separate click.`}>
                      send to research
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
          {!cands.length && (
            <tr><td colSpan={8} className="tdetail__dim" style={{ padding: '10px 6px' }}>No companies listed — this idea stopped before the company-picking step.</td></tr>
          )}
        </tbody>
      </table>
      {(t.run_root || bt?.signal_id) && (
        <div className="tdetail__foot">
          {bt?.signal_id && (
            <button className="btn btn--ghost" onClick={() => { void scSelectSignal(bt.signal_id, undefined, true); closePipeline() }} title="Open this event's check on the board: every step and how it ended">see: the event’s check, step by step</button>
          )}
          {t.run_root && (
            <>
              <button className="btn btn--ghost" onClick={() => openCallFile(`${t.run_root}/edge-definition/99_edge-definition-synthesis.md`, 'Why this might be mispriced')}>read: why this might be mispriced</button>
              <button className="btn btn--ghost" onClick={() => openCallFile(`${t.run_root}/candidate-surfacing/99_candidate-surfacing-synthesis.md`, 'Company shortlist')}>read: the company shortlist</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function SkeletonRows() {
  return (
    <div className="recent recent--skel" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="bookrow bookrow--skeleton">
          <span className="skel skel--dial" />
          <div className="bookrow__main">
            <span className="skel skel--line skel--w70" />
            <span className="skel skel--line skel--w45" />
          </div>
        </div>
      ))}
    </div>
  )
}

// One group of the list: its name, one pill that counts it in words, and at most one action for the group.
function BookGroup({ title, pill, tone, action, children }: { title: string; pill: string; tone: 'late' | 'quiet'; action?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section className="bookgroup" aria-labelledby={id}>
      <div className="bookgroup__head">
        <h3 className="bookgroup__title" id={id}>{title}</h3>
        <span className={`bookgroup__pill bookgroup__pill--${tone}`}>{pill}</span>
        {action}
      </div>
      <ul className="bookgroup__rows">{children}</ul>
    </section>
  )
}

// A folded part of the drawer: rows that are on record but not on the list.
function BookTray({ label, open, onToggle, children }: { label: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="archived">
      <button type="button" className="archived__head" onClick={onToggle} aria-expanded={open}>
        <span className="archived__chev" data-open={open} aria-hidden="true">›</span>
        {label}
      </button>
      {open && <ul className="bookgroup__rows">{children}</ul>}
    </div>
  )
}

// Every event you've put through the checks. Tracked ideas are grouped by where they stand against their
// next check; ideas the engine closed and ideas you hid wait in their trays. Search, order and the Filter
// panel narrow every group.
// The second step of "Check now", opened under its row: who runs the check (changeable here, like every
// place a button starts a run without a popup), then Start or Cancel. Focus lands on the strip, not on
// Start, so a doubled Enter can never start a run. Escape closes the strip and only the strip.
function CheckConfirm({ id, headline, starting, onStart, onCancel }: { id: string; headline: string; starting: boolean; onStart: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const blocked = useStore((s) => isLaunchHealthBlocked(s.health))
  const cancel = useRef(onCancel)
  cancel.current = onCancel
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      cancel.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  return (
    <div className="bookrow__confirm" id={id} ref={ref} tabIndex={-1} role="group" aria-label={`Check now: ${headline}`}>
      <span className="bookrow__ask">Run this idea’s next check now? It is one run on your plan. The idea updates here when it ends.</span>
      <ProviderMiniSelector />
      <span className="bookrow__confirmacts">
        <button type="button" className="btn btn--amber bookrow__start" disabled={starting || blocked} title={blocked ? 'The engine is updating or offline. New runs start again when it is back.' : undefined} onClick={onStart}>
          {starting ? 'Starting…' : 'Start the check'}
        </button>
        <button type="button" className="btn btn--ghost bookrow__act" onClick={onCancel}>Cancel</button>
      </span>
    </div>
  )
}

function RecentChecks({ onOpen, onReplay }: { onOpen: (thesisId: string) => void; onReplay: (sigId: string) => void }) {
  const board = useStore((s) => s.scBoard)
  const restoreConviction = useStore((s) => s.restoreConviction)
  const hideIdea = useStore((s) => s.hideIdea)
  const hideIdeas = useStore((s) => s.hideIdeas)
  const restoreIdea = useStore((s) => s.restoreIdea)
  const filters = useStore((s) => s.scBookFilters)
  const sort = useStore((s) => s.scBookSort)
  const setFilters = useStore((s) => s.setBookFilters)
  const setSort = useStore((s) => s.setBookSort)
  const archivedOpen = useStore((s) => s.scBookArchivedOpen)
  const setArchivedOpen = useStore((s) => s.setBookArchivedOpen)
  const checkIdeaNow = useStore((s) => s.checkIdeaNow)
  const launchPending = useStore((s) => s.launchPending)
  const [hiddenOpen, setHiddenOpen] = useState(false)
  // null = not chosen yet: the other events are folded while there are tracked ideas to read first
  const [otherOpen, setOtherOpen] = useState<boolean | null>(null)
  // the idea whose "Check now" is waiting for its second step (one at a time)
  const [checkFor, setCheckFor] = useState<string | null>(null)
  const listId = useId()
  // An open question whose offer the engine has withdrawn is closed for good: it must not open again by
  // itself when that idea's next check comes due.
  useEffect(() => {
    if (checkFor && manualCheck(board, checkFor).state !== 'offered') setCheckFor(null)
  }, [board, checkFor])

  // hidden ideas (soft-deleted by the human) live in their own tray, out of the list AND the counts,
  // but restorable any time — so a hide is a reversible curation, never a data loss.
  const { liveAll, archAll, hiddenRows, groups, archived, sources, themesAvailable } = useMemo(() => {
    const { live: liveAll, archived: archAll, hidden } = bookRows(board)
    const newestFirst = (a: BookRow, b: BookRow) => ((a.s.processed_at || '') < (b.s.processed_at || '') ? 1 : -1)
    const shown = [...liveAll, ...archAll]
    return {
      liveAll, archAll,
      hiddenRows: [...hidden].sort(newestFirst),
      groups: groupByDue(liveAll.filter((r) => matchesBookFilters(r, filters)).sort(bookComparator(sort))),
      archived: archAll.filter((r) => matchesBookFilters(r, filters)).sort(newestFirst),
      sources: [...new Set(shown.map((r) => r.s.source_name).filter(Boolean))].sort() as string[],
      themesAvailable: shown.some((r) => (r.s.event_types?.length ?? 0) > 0),
    }
  }, [board, filters, sort])

  // loading — the board has never resolved yet (first open). A manual refresh keeps the prior board,
  // so this skeleton only ever shows on first load, never as a flash on refresh.
  if (!board) return <SkeletonRows />

  // truly empty (no checks at all) — gated on UNFILTERED totals so a filter can't trigger it. Hidden
  // ideas still count as "checks you ran", so a book that's been fully hidden shows its tray, not this.
  if (!liveAll.length && !archAll.length && !hiddenRows.length) {
    return (
      <div className="recent recent--center">
        <div className="bookempty">
          <div className="bookempty__icon" aria-hidden="true">◷</div>
          <div className="bookempty__title">No checks yet</div>
          <div className="bookempty__body">
            Open a news event on the left of the Screener and press “Run the checks”. Every event you run shows up here, grouped by how its next check stands, to reopen any time.
          </div>
        </div>
      </div>
    )
  }

  const active = bookFiltersActive(filters)
  const tracked = groups.late.length + groups.onTime.length + groups.stale.length
  const archShown = archived.length > 0 && (archivedOpen || active)
  const otherShown = groups.other.length > 0 && (otherOpen ?? (active || tracked === 0))
  const nothingMatches = tracked + groups.other.length + archived.length === 0

  const row = (r: BookRow, kind: 'live' | 'archived' | 'hidden' = 'live') => {
    const { s, t } = r
    const c = t?.conviction
    const due = dueRead(r)
    const headline = rowHeadline(r)
    const checked = fmtDay(s.processed_at)
    // one short line under the headline: what is to be checked, or how the event ended
    const sub = kind === 'archived'
      ? c?.plain_note || (c?.state === 'expired_unproven' ? 'The window closed without proof.' : 'Killed by its own rule.')
      : kind === 'hidden'
        ? [s.source_name, checked && `checked ${checked}`].filter(Boolean).join(' · ')
        : due.state === 'untracked'
          ? [capFirst(plainRoute(t?.effective_status || t?.status || s.status).replace(/^watching — /, '')), checked && `checked ${checked}`].filter(Boolean).join(' · ')
          : due.metric || 'No check is scheduled'
    // everything else a card used to print lives in the tooltip (DESIGN.md §12, "One row, one line of facts")
    const facts = [
      s.source_name, checked && `checked ${checked}`,
      t?.candidate_count ? count(t.candidate_count, 'company', 'companies') : '',
      typeof s.materiality_score === 'number' ? `materiality ${s.materiality_score} of 100` : '',
    ].filter(Boolean).join(' · ')
    const tip = [originalHeadline(s) || headline, sub, facts].filter(Boolean).join('\n')
    const text = (
      <>
        <span className="bookrow__headline">{headline}</span>
        <span className="bookrow__sub">{sub}</span>
      </>
    )
    const late = kind === 'live' && (due.state === 'late' || due.state === 'stale')
    const score = c?.edge_score_live ?? t?.edge_score
    // "Check now" shows only where the engine says a press would be accepted (DESIGN.md §5, §10)
    const check = kind === 'live' ? manualCheck(board, t?.thesis_id) : { state: 'none' as const }
    const armed = check.state === 'offered' && checkFor === t?.thesis_id
    const checkBtnId = `${listId}check-${s.signal_id}`
    return (
      <li key={s.signal_id} className={`bookrow bookrow--${kind === 'live' ? due.state : kind}`}>
        {score == null ? <span className="bookrow__nodial" aria-hidden="true" /> : <EdgeDial score={score} dir={kind === 'live' ? convDir(c) : 'flat'} size={34} />}
        {t && kind !== 'hidden' ? (
          <button type="button" className="bookrow__main" onClick={() => onOpen(t.thesis_id)} title={tip}>{text}</button>
        ) : (
          <div className="bookrow__main" title={tip}>{text}</div>
        )}
        {kind === 'live' && (due.state === 'late' || due.state === 'stale' || due.state === 'ahead') && (
          <div className="bookrow__due">
            <span className="bookrow__date">{dueLabel(due.dueAt)}</span>
            <span className="bookrow__late">{dueWords(due)}</span>
            {late && (
              <span className="bookrow__bar" aria-hidden="true">
                <span className="bookrow__barfill" style={{ ['--late' as any]: lateFraction(due.daysLate, groups.maxDaysLate) }} />
              </span>
            )}
          </div>
        )}
        <div className="bookrow__acts">
          {check.state === 'running' && <span className="bookrow__checking">Checking now</span>}
          {check.state === 'offered' && t && (
            <button
              type="button" id={checkBtnId}
              className={`btn ${due.state === 'late' ? 'btn--amber bookrow__checknow' : 'btn--ghost bookrow__act'}`}
              aria-expanded={armed} aria-controls={armed ? `${checkBtnId}-confirm` : undefined} aria-label={`Check now: ${headline}`}
              title="Run this idea’s next check now, without waiting for the automatic one"
              onClick={() => setCheckFor(armed ? null : t.thesis_id)}
            >Check now</button>
          )}
          {/* a tracked idea opens from its headline, and its event's check is one step inside it. An event that
              is not a tracked idea has only its check to show, so that is its button. */}
          {kind === 'live' && due.state === 'untracked' && (
            <button type="button" className="btn btn--ghost bookrow__act" onClick={() => onReplay(s.signal_id)} title="Open this event's check on the board: every step and how it ended">See the check</button>
          )}
          {kind === 'live' && (
            <button type="button" className="btn btn--ghost bookrow__act" onClick={() => void hideIdea(s.signal_id)} aria-label={`Hide: ${headline}`} title="Take this off the list. Nothing is deleted: it waits under Hidden and you can bring it back.">Hide</button>
          )}
          {kind === 'archived' && t && (
            <button type="button" className="btn btn--ghost bookrow__act" onClick={() => void restoreConviction(t.thesis_id)} aria-label={`Restore: ${headline}`} title="Re-open this idea onto the list and keep tracking it">Restore</button>
          )}
          {kind === 'hidden' && (
            <button type="button" className="btn btn--ghost bookrow__act" onClick={() => void restoreIdea(s.signal_id)} aria-label={`Restore: ${headline}`} title="Bring this back onto the list">Restore</button>
          )}
        </div>
        {armed && t && check.state === 'offered' && (
          <CheckConfirm
            id={`${checkBtnId}-confirm`} headline={headline}
            starting={launchPending?.key === `check:${t.thesis_id}`}
            onStart={() => void checkIdeaNow(t.thesis_id, check.checkpointId).then(() => setCheckFor(null))}
            onCancel={() => { setCheckFor(null); document.getElementById(checkBtnId)?.focus() }}
          />
        )}
      </li>
    )
  }

  const ahead = groups.onTime.filter((r) => dueRead(r).state === 'ahead').length
  const undated = groups.onTime.length - ahead
  return (
    <>
      <div className="bookctl">
        <BookFilters value={filters} onChange={setFilters} sort={sort} onSortChange={setSort} sources={sources} themesAvailable={themesAvailable} counts={board.counts || {}} />
      </div>
      <div className="recent booklist">
        <BookHealth m={board.book_momentum} />

        {nothingMatches && active && (
          <div className="bookempty bookempty--filtered">
            <div className="bookempty__title">Nothing matches</div>
            <div className="bookempty__body">The search or the filters leave no idea to show.</div>
            <button type="button" className="btn btn--ghost" onClick={() => setFilters(emptyBookFilters())}>Clear search and filters</button>
          </div>
        )}

        {groups.late.length > 0 && (
          <BookGroup title="Late" tone="late" pill={`${groups.late.length} missed in the last 30 days`}>
            {groups.late.map((r) => row(r))}
          </BookGroup>
        )}
        {groups.onTime.length > 0 && (
          <BookGroup title="On time" tone="quiet" pill={[ahead ? `${ahead} not yet due` : '', undated ? `${undated} with no check date` : ''].filter(Boolean).join(', ')}>
            {groups.onTime.map((r) => row(r))}
          </BookGroup>
        )}
        {groups.stale.length > 0 && (
          <BookGroup
            title="Gone stale"
            tone="quiet"
            pill={`${groups.stale.length} missed by ${staleSpan(groups.staleRange!)}`}
            action={
              <button
                type="button"
                className="btn btn--ghost bookgroup__act"
                onClick={() => void hideIdeas(groups.stale.map((r) => r.s.signal_id))}
                title="Take these off the list in one go. Nothing is deleted: they wait under Hidden and you can bring any of them back."
              >
                {groups.stale.length === 1 ? 'Hide it' : `Hide all ${groups.stale.length}`}
              </button>
            }
          >
            {groups.stale.map((r) => row(r))}
          </BookGroup>
        )}

        {groups.other.length > 0 && (
          <BookTray open={otherShown} onToggle={() => setOtherOpen(!otherShown)} label={`Other checked events: ${groups.other.length} that ${groups.other.length === 1 ? 'is' : 'are'} not tracked as an idea`}>
            {groups.other.map((r) => row(r))}
          </BookTray>
        )}

        {archAll.length > 0 && (
          <BookTray
            open={archShown}
            onToggle={() => setArchivedOpen(!archivedOpen)}
            label={active
              ? `Archived: ${archived.length} of ${archAll.length} match (kept on record)`
              : `Archived: ${count(archAll.length, 'idea', 'ideas')} closed by their own rules (kept on record)`}
          >
            {archived.map((r) => row(r, 'archived'))}
          </BookTray>
        )}

        {/* Hidden tray — ideas the human took off the list. Kept on record and one-click restorable. */}
        {hiddenRows.length > 0 && (
          <BookTray open={hiddenOpen} onToggle={() => setHiddenOpen(!hiddenOpen)} label={`Hidden: ${count(hiddenRows.length, 'idea', 'ideas')} you took off the list (restore any time)`}>
            {hiddenRows.map((r) => row(r, 'hidden'))}
          </BookTray>
        )}
      </div>
    </>
  )
}

// The Activity drawer: the analysis deep-dive when an idea is open, else the tracked-ideas list. Slides in
// from the right; opened from the top bar, closed with ✕.
export function PipelineBoard() {
  const board = useStore((s) => s.scBoard)
  const refresh = useStore((s) => s.scRefreshBoard)
  const rebuild = useStore((s) => s.scRebuildBoard)
  const close = useStore((s) => s.closePipeline)
  const detail = useStore((s) => s.scThesisDetail)
  const openThesisDetail = useStore((s) => s.openThesisDetail)
  const scSelectSignal = useStore((s) => s.scSelectSignal)
  const [spin, setSpin] = useState(false)
  // how the whole book stands, in one line under the title: counted before any search or filter
  const summary = useMemo(() => (board ? bookSummary(groupByDue(bookRows(board).live)) : ''), [board])

  useEffect(() => {
    void refresh()
    // keep the live book current while it's open: re-pull the board (and the open idea's detail, so
    // its checkpoint timeline updates) every 30s — a check that resolves shows up on its own.
    const id = setInterval(() => {
      void refresh()
      const tid = useStore.getState().scThesisDetail?.thesis?.meta?.thesis_id
      if (tid) void useStore.getState().openThesisDetail(tid)
    }, 30_000)
    return () => clearInterval(id)
  }, [refresh])

  // the manual ↻ REBUILDS the board from the live ledger (so runs that finished since the last snapshot,
  // or a stale committed index, show up) — heavier than the 30s auto-poll above, which just re-reads.
  const doRefresh = () => { setSpin(true); void rebuild().finally(() => setTimeout(() => setSpin(false), 600)) }

  return (
    <motion.div className="pipeline" initial={{ opacity: 0, x: '100%' }} animate={{ opacity: 1, x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
      <div className="pipeline__head">
        <div className="pipeline__titlewrap">
          <div className="pipeline__title">{detail?.thesis ? 'Analysis' : 'Ideas we are tracking'}</div>
          <div className="pipeline__sub">{detail?.thesis ? 'one idea, opened up' : summary}</div>
        </div>
        <div className="pipeline__tools">
          <button className={`btn btn--ghost pipeline__refresh${spin ? ' is-spinning' : ''}`} onClick={doRefresh} title="Rebuild from the ledger — pulls in runs that finished since, so nothing you ran is missing">↻</button>
          <button className="btn btn--ghost" onClick={close} title="Close">✕</button>
        </div>
      </div>

      {detail?.thesis ? (
        <ThesisDetail />
      ) : (
        <RecentChecks onOpen={openThesisDetail} onReplay={(id) => { void scSelectSignal(id, undefined, true); close() }} />
      )}
    </motion.div>
  )
}
