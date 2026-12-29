// The pieces of a finished call that more than one screen shows: the notices that qualify it, the buttons
// that open its reports, and the horizon cards of a commodity forecast. The answer page (AnswerStage) and
// the bar under the run view (DecisionBanner) both build from these, so a call never reads two ways.
import { useState, type ReactNode } from 'react'
import { firstSentence } from '../../lib/answer'
import { isLaunchHealthBlocked, useStore } from '../../lib/store'
import { decisionColor, money, resolveConfidence, shortDay } from '../../lib/format'
import type { CommodityDecisionProjection, CommodityHorizonCard } from '../../lib/commodityDecision'
import type { CallVsLive, WhatChangedRead } from '../../lib/types'

// the three shareable tiers of a finished run
const TIERS = [
  { key: 'memo' as const, label: 'Memo' },
  { key: 'thesis' as const, label: 'Thesis' },
  { key: 'dossier' as const, label: 'Full dossier' },
]

/** The chip copy. Verdict-first — never a bare change count, which answers a question nobody asked. */
function chipCopy(wc: WhatChangedRead): { text: string; tone: string; title: string } | null {
  if (wc.state !== 'compared') return null // a first version has nothing to compare, so nothing to press
  const since = shortDay(wc.prev.date)
  const { diff } = wc
  switch (diff.verdict) {
    case 'identical':
      return { text: `Unchanged since ${since}`, tone: 'flat', title: diff.headline }
    case 'call_held':
      // the count comes from the server's one tailSummary — never re-derived here, or the chip and the
      // panel can quote different numbers for the same run
      return {
        text: `Call held since ${since} · ${diff.evidenceCount + diff.wordingCount} changes`,
        tone: 'moved',
        title: `${diff.headline} ${diff.subline} ${diff.tailSummary}`.trim(),
      }
    case 'anchors_moved': {
      const m = diff.anchors.find((a) => a.moved)
      return {
        text: m ? `${m.label} ${m.prev} → ${m.cur} since ${since}` : `Changed since ${since}`,
        tone: m?.tone === 'better' ? 'better' : m?.tone === 'worse' ? 'worse' : 'moved',
        title: diff.headline,
      }
    }
    case 'call_changed': {
      const call = diff.anchors.find((a) => a.moved && (a.prev !== null || a.cur !== null))
      return { text: `Was ${call?.prev ?? '—'}`, tone: 'call', title: diff.headline }
    }
  }
}

/** One labelled metric cell: a small uppercase caption over a prominent value, with an optional faint
 *  unit (e.g. "/100"). Full words only — the bar is a read-out, not a place for cryptic abbreviations. */
function Metric({ label, value, unit, valueColor }: {
  label: string
  value: string | number
  unit?: string
  valueColor?: string
}) {
  return (
    <div className="decision__metric">
      <span className="decision__mlabel">{label}</span>
      <span className="decision__mval" style={valueColor ? { color: valueColor } : undefined}>
        {value}{unit && <span className="decision__munit">{unit}</span>}
      </span>
    </div>
  )
}

function Meter({ label, value, was, quiet, title }: { label: string; value: number; was?: number | null; quiet?: boolean; title: string }) {
  const moved = typeof was === 'number' && was !== value ? was : null
  return (
    <div className="ansmeter" title={title}>
      <span className="ansmeter__label">{label}</span>
      <span className="ansmeter__value"><b>{Math.round(value)}</b>{moved !== null && ` was ${Math.round(moved)}`}<span className="sr-only"> out of 100</span></span>
      <span className="ansmeter__track" aria-hidden>
        <i className={quiet ? 'is-quiet' : ''} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
        {moved !== null && <em style={{ left: `${moved}%` }} />}
      </span>
    </div>
  )
}

/** How sure the call is: conviction beside understanding where the record keeps both, else the one number,
 *  with what it was before the review that changed it. */
export function CallMeters({ decision, commodity, unproven }: { decision: any; commodity?: CommodityDecisionProjection | null; unproven?: boolean }) {
  const confidence = resolveConfidence(decision)
  const own = typeof decision.confidence_score === 'number' ? decision.confidence_score : decision.confidence
  const twoNumbers = typeof decision.conviction === 'number' && typeof decision.analysis_confidence === 'number'
  return (
    <div className="ans__meters">
      {unproven ? null : twoNumbers ? (
        <>
          <Meter label="Conviction" value={decision.conviction} title={`How much to bet on the call. It drives the size of a position.${decision.sizing_hint?.action ? ` Suggested: ${decision.sizing_hint.action}.` : ''}`} />
          <Meter label="Understanding" value={decision.analysis_confidence} quiet title="How well the company is understood: how complete the data is, how well the checks agree and how good the sources are. Not a reason to buy." />
        </>
      ) : confidence.value !== null && (
        <Meter label="Confidence" value={commodity?.confidence ?? confidence.value} was={confidence.isPostReview && typeof own === 'number' ? own : null} title="Confidence in the call: the evidence and the conviction together." />
      )}
    </div>
  )
}

/** The first sentence, cut at three lines, and the whole of it behind a press. A record can run to a page. */
export function Said({ text }: { text: string }) {
  const [all, setAll] = useState(false)
  const lead = firstSentence(text)
  const long = lead.length > 210
  const more = (long || lead !== text) && (
    <button type="button" className="ans__more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Less' : 'More'}</button>
  )
  return (
    <div className="ans__said">
      <p data-cut={(long && !all) || undefined}>{all ? text : lead}{!long && <> {more}</>}</p>
      {long && more}
    </div>
  )
}

export function CommodityHorizon({ card }: { card: CommodityHorizonCard }) {
  const percent = (value: number | null, signedValue = false) => value == null ? '—' : `${signedValue && value > 0 ? '+' : ''}${value}%`
  const hasEvidence = card.evidenceLinks.some((link) => link.sourceVintageIds.length > 0)
  return (
    <section className="decision__horizon" data-classification={card.classification}>
      <div className="decision__horizon-head">
        <div>
          <span className="decision__eyebrow">{card.name} · {card.horizonDays ?? '—'} days</span>
          <strong className="decision__horizon-class">{card.classification.replace('_', ' ')}</strong>
        </div>
        <span className="decision__horizon-date">to {shortDay(card.targetDate)}</span>
      </div>
      {card.status === 'assessable' ? (
        <div className="decision__horizon-metrics">
          <Metric label="Implementable return" value={percent(card.implementableReturnPct, true)} valueColor={(card.implementableReturnPct ?? 0) >= 0 ? 'var(--accent-bright)' : 'var(--bad)'} />
          <Metric label="Loss probability" value={percent(card.lossProbabilityPct)} />
          <Metric label="Downside" value={percent(card.downsidePct, true)} valueColor="var(--bad)" />
          <Metric label="Risk / reward" value={card.riskReward == null ? '—' : card.riskReward === 'unbounded' ? 'unbounded' : card.riskReward.toFixed(2)} />
          <Metric label="Cash hurdle" value={percent(card.cashHurdlePct)} />
          <Metric label="Confidence" value={card.confidence} unit="/100" />
        </div>
      ) : (
        <Said text={card.notAssessableReason || 'The evidence cannot support a forecast for this horizon.'} />
      )}
      {hasEvidence && (
        <details className="decision__evidence" onClick={(event) => event.stopPropagation()}>
          <summary>{card.evidenceLinks.length} evidence link{card.evidenceLinks.length === 1 ? '' : 's'}</summary>
          {card.evidenceLinks.map((link, index) => (
            <div className="decision__evidence-row" key={`${card.name}-${index}`}>
              <span>{link.conclusion}</span>
              <code title={link.clusterIds.join(', ')}>{link.clusterIds.join(' · ')}</code>
              {link.sourceVintageIds.map((vintage) => <code key={vintage} title={vintage}>{vintage.slice(0, 19)}…</code>)}
            </div>
          ))}
        </details>
      )}
    </section>
  )
}

/** The glance layer: the whole answer in one line, or nothing. Opens the detail panel. */
export function WhatChangedChip() {
  const wc = useStore((s) => s.whatChanged)
  const open = useStore((s) => s.openWhatChanged)
  // Deploy skew: the new bundle can be served by an engine 15-30s older, which 404s this route -> the
  // field is absent -> the chip stays hidden. Positive match only, never default-to-permissive.
  if (!wc) return null
  const copy = chipCopy(wc)
  if (!copy) return null
  return (
    <button
      type="button"
      className="wc__chip"
      data-tone={copy.tone}
      title={`${copy.title} — click for the full comparison`}
      onClick={(e) => { e.stopPropagation(); open() }}
    >
      {copy.text}<span aria-hidden>▸</span>
    </button>
  )
}

// The "a newer re-run exists" clarity strip. Plain English, one job: make it impossible to mistake the
// standing decision for one that already folded in the newer re-run's data. The engine deliberately keeps
// showing the last COMPLETE run so a half-finished re-run can't shadow the dossier (server: resolveRunRoot
// preferComplete) — a good safety, but silent, so the user can't tell whether the call on screen is current.
// This says it out loud, right on the decision, with one honest way forward. Sits as a full-width row inside
// the decision card (flex-basis:100% + order:-1), so it reads as a header above the call it qualifies.
interface StripAction { label: string; title: string; disabled?: boolean; onClick: () => void }

export function NewerRunStrip({ children, action, primaryAction }: {
  children: ReactNode
  action: StripAction
  // The RECOMMENDED way forward, when the new-data read found one. Rendered last (rightmost, where the
  // eye lands at the end of the row) and filled, so the cheap targeted path — not the blunt full re-run —
  // is the obvious click. Omitted when there is no scoped plan, leaving the row exactly as it was.
  primaryAction?: StripAction
}) {
  return (
    // stop the click bubbling to the card's openThesis — the strip is its own affordance, not the thesis
    <div className="decision__notice" onClick={(e) => e.stopPropagation()}>
      <span className="decision__notice-glyph" aria-hidden>⟳</span>
      <p className="decision__notice-text">{children}</p>
      <button
        type="button"
        className="decision__notice-act"
        disabled={action.disabled}
        title={action.title}
        onClick={(e) => { e.stopPropagation(); action.onClick() }}
      >
        {action.label}<span aria-hidden> →</span>
      </button>
      {primaryAction && (
        <button
          type="button"
          className="decision__notice-act decision__notice-act--primary"
          disabled={primaryAction.disabled}
          title={primaryAction.title}
          onClick={(e) => { e.stopPropagation(); primaryAction.onClick() }}
        >
          {primaryAction.label}<span aria-hidden> →</span>
        </button>
      )}
    </div>
  )
}


/** A re-run that landed after this call, and has not changed it. The call is real; it just has not read
 *  the newer documents. Says so where the call is, with the cheaper way forward first. */
export function NewerDataNotice({ verdict, decisionDate }: { verdict: string; decisionDate?: string }) {
  const intake = useStore((s) => s.intake)
  const health = useStore((s) => s.health)
  const staticMode = useStore((s) => s.staticMode)
  const requestFull = useStore((s) => s.requestFull)
  const fullPending = useStore((s) => s.launchPending?.key === 'full:request')
  const runScoped = useStore((s) => s.runScopedRerun)
  const scopedPending = useStore((s) => s.scopedRerunPending)
  const shows = useStore((s) => {
    const summary = s.constellationSwarm === 'research' ? s.tickers.find((t) => t.ticker === s.selectedTicker) : undefined
    return !!summary?.hasNewerPartial && (!s.runRoot || s.runRoot === (summary.latestRun?.runRoot ?? null))
  })
  if (!shows) return null
  const runFullDisabled = isLaunchHealthBlocked(health) || staticMode || fullPending
  // disabled by a full run just asked for, too, so a second launch cannot be stacked on the first
  const scopedRerunDisabled = runFullDisabled || scopedPending
  const intakeVerdict = intake?.verdict
  const intakeCmds = intakeVerdict === 'scoped_rerun' ? intake?.rerun_plan?.commands?.length ?? 0 : 0
  return (
    <NewerRunStrip
      action={{ label: 'Run a full analysis', title: 'Produce a fresh decision that folds in the newer data — every module, every orb', disabled: runFullDisabled, onClick: requestFull }}
      primaryAction={intakeCmds > 0 ? {
        label: scopedPending ? 'Starting…' : `Re-run the ${intakeCmds} affected check${intakeCmds === 1 ? '' : 's'}`,
        title: 'Run only the orbs the new data actually invalidates, then the syntheses and the master — one pass, one final thesis',
        disabled: scopedRerunDisabled,
        onClick: () => { void runScoped() },
      } : undefined}
    >
      <b>Newer data isn’t in this call yet.</b> The <b style={{ color: decisionColor(verdict) }}>{verdict}</b> below is from your last complete analysis{decisionDate ? ` (${shortDay(decisionDate)})` : ''}. A re-run has looked at newer data since, but hasn’t produced an updated call.
      {/* Close the loop with the new-data read (the scoped plan): say what it concluded, then hand
          over the cheaper path as a BUTTON right here — the reader is at the decision, which is
          exactly where the choice gets made. (It also stays in the left "New data" dock, with the
          per-orb detail; this is the same one-pass run, one click closer.) */}
      {intakeCmds > 0 && (
        <> The new-data read scoped it: <b>{intakeCmds} check{intakeCmds === 1 ? '' : 's'} affected</b> — re-run just those instead.</>
      )}
      {intakeVerdict === 'note_only' && (
        <> The new-data read filed the newer evidence as note-only — below the materiality/tier bar to scope a re-run, not proof the inputs are unchanged — so a full run is optional but may still be worth it.</>
      )}
    </NewerRunStrip>
  )
}

/** The price has left every case the call modelled. A prompt and not a verdict: it says the cases are out
 *  of date, not that the thesis is wrong (§7, §19). An engine that sends no `band` reads as "no band". */
export function PriceBandNotice({ call }: { call: CallVsLive | null }) {
  const band = call?.band && call.band.state !== 'inside' ? call.band : null
  if (!call || !band) return null
  return (
    <div className="decision__band" role="status" onClick={(e) => e.stopPropagation()}>
      <span className="decision__band-glyph" aria-hidden>▲</span>
      <span>
        <b>The price has left this call's range.</b>{' '}
        {money(call.currency, call.live_price)} is {band.outside_by_pct}%{' '}
        {band.state === 'above' ? 'above' : 'below'} the {band.state === 'above' ? 'highest' : 'lowest'} case
        it modelled ({money(call.currency, band.low)} – {money(call.currency, band.high)}). {band.note}{' '}
        <span className="decision__band-soft">That dates the call — it is not proof the thesis is wrong.</span>
      </span>
    </div>
  )
}

/** Follow this company, or put your own numbers through its valuation. */
export function CallTools({ decision }: { decision: any }) {
  const openValuationPlayground = useStore((s) => s.openValuationPlayground)
  const openWatchComposer = useStore((s) => s.openWatchComposer)
  const watchlist = useStore((s) => s.watchlist)
  // Matched on ticker AND currency — the same identity listing_key uses. Ticker alone can pick a
  // DIFFERENT tradable line of the same company (two currencies of one ticker are two rows, §16): the
  // banner would then say the line on screen is already watched and open the OTHER line's row to edit,
  // while silently blocking the intended listing from ever being added through this button.
  const onWatchlist = watchlist?.rows.find((r) =>
    r.ticker === (decision?.ticker ?? '') && (r.currency ?? '').toUpperCase() === (decision?.currency ?? '').toUpperCase(),
  ) ?? null
  return (
    <>
      <button
        type="button"
        className="tierbtn"
        title={onWatchlist
          ? 'Already on the Watchlist — open it to change the reason, the triggers or the review date'
          : 'Add this company to the Watchlist — a reason, a buy trigger and a review date, checked against the live price. Everything the run already knows is filled in.'}
        onClick={(e) => {
          // stopPropagation is REQUIRED: the whole banner is a click target that opens the thesis.
          e.stopPropagation()
          // A name already on the list opens for EDITING. Sending it through the create path again
          // would 409 and toast "already on the watchlist", which is a dead end dressed as an error.
          if (onWatchlist) {
            openWatchComposer({
              ticker: onWatchlist.ticker,
              company_name: onWatchlist.company_name,
              currency: onWatchlist.currency,
              exchange: onWatchlist.exchange,
              why: onWatchlist.why,
              conviction: onWatchlist.conviction,
              review_date: onWatchlist.review_date,
              tags: onWatchlist.tags,
              triggers: onWatchlist.triggers,
            }, onWatchlist.entry_id)
            return
          }
          // The research's own action sentence becomes the reason, quoted and dated, so the panel opens
          // with what the research said to wait for instead of an empty box. (A Watchlist call needs none
          // of this: it is on the list on its own, with its prices read from the report.)
          const action = typeof decision.suggested_action === 'string' ? decision.suggested_action.trim() : ''
          const said = [decision.decision, decision.decision_date].filter(Boolean).join(', ')
          openWatchComposer({
            ticker: decision.ticker ?? '',
            company_name: decision.company_name ?? null,
            currency: decision.currency ?? null,
            exchange: decision.exchange ?? null,
            why: action ? `Research${said ? ` (${said})` : ''}: “${action}”`.slice(0, 4000) : '',
            review_date: decision.next_checkpoint?.due_date ?? null,
          })
        }}
      >
        {onWatchlist ? '★ Watching' : '☆ Watch'}
      </button>
      <button
        type="button"
        className="tierbtn"
        title="Open the Valuation Playground — move the levers (WACC, multiples, forward EPS, current price) and watch bull/base/bear and the return recompute live, without re-running the swarm"
        onClick={(e) => { e.stopPropagation(); openValuationPlayground() }}
      >
        ⚖ Playground
      </button>
    </>
  )
}

/** The reports of this run. A swarm run has one report, which its title opens, so it gets no row. */
export function ReportButtons() {
  const reports = useStore((s) => s.reports)
  const openReport = useStore((s) => s.openReport)
  if (!TIERS.some(({ key }) => reports[key])) return null
  return (
    <div className="decision__tiers">
      {TIERS.filter(({ key }) => reports[key]).map(({ key, label }) => (
        <button key={key} type="button" className="tierbtn" title={`Open the ${label}`} onClick={(event) => { event.stopPropagation(); openReport(key) }}>
          {label}
        </button>
      ))}
    </div>
  )
}
