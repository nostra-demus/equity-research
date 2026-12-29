import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../../lib/store'
import {
  biggestRisk, callAge, callLine, checkRows, forceRows, horizonText, isShortCall, percentText,
  pricePicture, priceText, watchPoints, weightedTarget, type CheckRow, type ForceRow,
} from '../../lib/answer'
import { ABSENT_PRICE_COPY, decisionColor, livePriceLabel, livePriceTitle, resolveConfidence, resolveVerdict, resolveVerdictOriginal, shortDay, stampDayUTC, verdictIsCapped } from '../../lib/format'
import { commodityDecisionProjection } from '../../lib/commodityDecision'
import { intakeResting } from '../../lib/intake'
import type { QuoteAbsentReason } from '../../lib/types'
import { DataFilesPanel } from '../DataFilesPanel'
import { DataNeedsDock } from '../dataneeds/DataNeedsDock'
import { IntakeDock } from '../intake/IntakeDock'
import { CallTools, CommodityHorizon, NewerDataNotice, PriceBandNotice, ReportButtons, Said, WhatChangedChip } from './DecisionParts'
import { PriceTrack } from './PriceTrack'
import './answer.css'

/** Keep the price honest without a timer: ask again when the reader comes back to look. The store holds a
 *  price for a minute, so this costs nothing inside it. */
function useFreshQuote() {
  const refresh = useStore((s) => s.refreshLiveQuote)
  useEffect(() => {
    void refresh()
    const onReturn = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
    return () => {
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onReturn)
    }
  }, [refresh])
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

const STANCES = [['against', 'Against'], ['mixed', 'Mixed'], ['for', 'For']] as const

function CheckLine({ row }: { row: CheckRow }) {
  const canOpen = useStore((s) => !!s.moduleReports[row.key]?.synthesis)
  const open = useStore((s) => s.openModuleReport)
  const side = STANCES.find(([key]) => key === row.stance)?.[1]
  const cells = (
    <>
      <span className="anscheck__name">{row.name}</span>
      {row.stance === 'unchecked'
        ? <span className="anscheck__none">not checked</span>
        : (
          <span className="anscheck__track">
            {STANCES.map(([key]) => <i key={key} data-on={key === row.stance || undefined} data-side={key} />)}
            <span className="sr-only">{side ?? 'No side given'}. </span>
          </span>
        )}
      <span className="anscheck__words">{row.stance === 'unchecked' && /^not (?:assessable|checked)$/i.test(row.words) ? '' : row.words}</span>
    </>
  )
  return (
    <li>
      {canOpen
        ? <button type="button" className="anscheck" title={`${row.full}\n\nOpen the full check`} onClick={() => open(row.key, 'synthesis')}>{cells}<span className="anscheck__go" aria-hidden>▸</span></button>
        : <div className="anscheck" title={row.full || undefined}>{cells}<span /></div>}
    </li>
  )
}

function Checks({ rows }: { rows: CheckRow[] }) {
  return (
    <section className="anscard">
      <div className="anscheck anscheck--head">
        <h2>What the checks found</h2>
        <span className="anscheck__track" aria-hidden>{STANCES.map(([key, label]) => <span key={key}>{label}</span>)}</span>
      </div>
      <ul className="anslist">{rows.map((row) => <CheckLine key={row.key} row={row} />)}</ul>
    </section>
  )
}

function Forces({ rows, name }: { rows: ForceRow[]; name: string }) {
  return (
    <section className="anscard">
      <div className="ansforce ansforce--head">
        <h2>What is pushing {name}</h2>
        <span className="ansforce__scale" aria-hidden><span>◂ Pushing down</span><span>Neutral</span><span>Pushing up ▸</span></span>
      </div>
      <ul className="anslist">
        {rows.map((row) => (
          <li key={row.key} className="ansforce">
            <span className="anscheck__name">{row.name}</span>
            <span className="ansforce__track" data-push={row.push}>
              <span className="ansforce__bar">
                <span className="sr-only">{row.push === 'none' ? 'Neither way: ' : `Pushing ${row.push}: `}</span>{row.words}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const SHOWN = 3
function CheckNext({ points }: { points: ReturnType<typeof watchPoints> }) {
  const [all, setAll] = useState(false)
  return (
    <section className="anscard">
      <h2>What to check next</h2>
      <ul className="ansnext">
        {(all ? points : points.slice(0, SHOWN)).map((point) => (
          <li key={point.what}>{point.what}{point.note && <span>{point.note}</span>}</li>
        ))}
      </ul>
      {points.length > SHOWN && (
        <button type="button" className="ans__more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${points.length}`}</button>
      )}
    </section>
  )
}

function Waiting() {
  return (
    <div className="ans" aria-busy="true">
      <p className="ans__who"><span className="sr-only">Opening the call</span></p>
      <div className="ans__page">
        <div className="anscard ans__blank" />
        <div className="ans__cols"><div className="anscard ans__blank" /><div className="anscard ans__blank" /></div>
      </div>
    </div>
  )
}

/** What a finished call says, on one screen. How it was reached is a tab away ("How it ran"). */
export function AnswerStage() {
  const decision = useStore((s) => s.decision)
  const subject = useStore((s) => s.selectedTicker)
  const isResearch = useStore((s) => s.constellationSwarm === 'research')
  const verdictField = useStore((s) => s.swarms.find((w) => w.id === s.constellationSwarm)?.verdictField)
  const liveQuote = useStore((s) => s.liveQuote)
  const openThesis = useStore((s) => s.openThesis)
  const intake = useStore((s) => s.intake)
  useFreshQuote()
  const verdict = resolveVerdict(decision, verdictField)
  if (!verdict) return <Waiting />

  const name: string | undefined = decision.company_name || undefined
  const currency = decision.currency ?? decision.current_price?.currency
  const madeOn: string | undefined = decision.decision_date
  const age = callAge(madeOn, Date.now())
  const confidence = resolveConfidence(decision)
  const own = typeof decision.confidence_score === 'number' ? decision.confidence_score : decision.confidence
  const twoNumbers = typeof decision.conviction === 'number' && typeof decision.analysis_confidence === 'number'

  // A quote is only ever shown against the company it was fetched for: a slow answer landing after a
  // switch must not paint one company's price onto another's call.
  const read = liveQuote && liveQuote.ticker === subject ? liveQuote : null
  const quote = read?.quote ?? null
  const call = quote ? read?.call ?? null : null
  const priceNote = quote ? (quote.stale ? 'Last price that came through' : livePriceLabel(quote)) : null
  const picture = pricePicture(decision, verdict, quote && priceNote ? { price: quote.price, name: priceNote } : null)

  const commodity = !isResearch ? commodityDecisionProjection(decision) : null
  // A record that should carry the two-horizon forecast and does not hold a valid one shows no direction.
  const unproven = !isResearch && !commodity && typeof madeOn === 'string' && madeOn >= '2026-08-10'

  const expected = isResearch && typeof decision.expected_return_pct === 'number' ? decision.expected_return_pct as number : null
  const entry = typeof decision.entry_price === 'number' ? decision.entry_price as number : null
  const target = weightedTarget(decision, call?.implied_target)
  const horizon = horizonText(decision.time_horizon)
  const onShort = isShortCall(verdict) ? ' on the short' : ''

  const checks = checkRows(decision)
  const forces = isResearch ? [] : forceRows(decision)
  const risk = biggestRisk(decision)
  const next = watchPoints(decision)
  const word = unproven ? 'Research More' : commodity?.action ?? verdict
  // The new-data dock says two different things: "there is something to do", which leads, and "nothing
  // new", which is only the answer to having asked and stays with the files.
  const nothingNew = intakeResting(intake) === 'up-to-date' && !intake?.new_docs?.length

  return (
    <div className="ans">
      <p className="ans__who">
        <span>{subject}</span>{name && <span>{name}</span>}{madeOn && <span>Call made {stampDayUTC(madeOn)}</span>}
        {age && <span className="ans__age">{age}</span>}
      </p>

      <div className="ans__page">
        <section className="anscard ans__call" aria-label="The call">
          <NewerDataNotice verdict={verdict} decisionDate={madeOn} />
          <PriceBandNotice call={call} />
          <div className="ans__top">
            <div className="ans__verdict">
              <h1 style={{ color: decisionColor(word) }}>{word}</h1>
              <Said text={unproven ? 'The forecast behind this call did not pass its checks, so no direction is shown.' : callLine(decision, verdictField)} />
            </div>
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
            <div className="ans__acts">
              {isResearch ? <ReportButtons /> : <button type="button" className="tierbtn" onClick={openThesis}>Dossier</button>}
              {isResearch && <div className="ans__tools"><CallTools decision={decision} /><WhatChangedChip /></div>}
            </div>
          </div>

          {commodity && (
            <>
              <p className="ans__facts">
                <span>Target exposure: <b>{commodity.targetExposureRiskUnits == null ? 'awaiting evidence' : `${commodity.targetExposureRiskUnits} risk unit${commodity.targetExposureRiskUnits === 1 ? '' : 's'}`}</b></span>
                <span>{commodity.priceFreshness ? `Price of ${shortDay(commodity.priceFreshness)}` : 'No current price'}</span>
                {commodity.evidenceFreshness && <span>Evidence of {shortDay(commodity.evidenceFreshness.slice(0, 10))}</span>}
                {commodity.coverageComplete === false && <span>Some required series are missing</span>}
                {commodity.conflict && <span>The two horizons disagree</span>}
              </p>
              <div className="decision__horizons">{commodity.horizons.map((card) => <CommodityHorizon key={card.name} card={card} />)}</div>
            </>
          )}

          {!commodity && !unproven && (expected !== null || (entry !== null && picture)) && (
            <p className="ans__facts">
              {expected !== null && (
                <span title={target !== null ? `The cases weighted by their chances come to ${priceText(currency, target, true)}.` : undefined}>
                  <b data-tone={expected < 0 ? 'bad' : 'good'}>{percentText(expected)}</b> expected{onShort}{horizon && ` over ${horizon}`}
                  {entry !== null && ` from ${priceText(currency, entry)}`}{target !== null && ` to ${priceText(currency, target)}`}
                </span>
              )}
              {call && quote && (
                <span title={livePriceTitle(quote, call)}>
                  <b data-tone={call.live_expected_return_pct < 0 ? 'bad' : 'good'}>{percentText(call.live_expected_return_pct)}</b>
                  {quote.stale ? ' from the last price that came through' : quote.as_of_is_close ? ' from the last close' : ' from today’s price'}, same target
                </span>
              )}
              {!quote && read?.reason && entry !== null && <span className="ans__faint" title={ABSENT_PRICE_COPY[read.reason as QuoteAbsentReason]}>No current price</span>}
            </p>
          )}
          {picture && !commodity && !unproven && <PriceTrack picture={picture} currency={currency} />}
        </section>

        <div className="ans__cols">
          <div className="ans__main">
            {forces.length > 0 && <Forces rows={forces} name={name ?? (subject ?? '').replace(/_/g, ' ').toLowerCase()} />}
            {checks.length > 0 && <Checks rows={checks} />}
          </div>
          <div className="ans__side">
            {!nothingNew && <IntakeDock />}
            {risk && <Section title="The biggest risk"><Said text={risk} /></Section>}
            {next.length > 0 && <CheckNext points={next} />}
            <DataNeedsDock />
            {nothingNew && <IntakeDock />}
            <DataFilesPanel />
          </div>
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="anscard"><h2>{title}</h2>{children}</section>
}
