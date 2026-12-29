// Where the sources put a price, beside the latest price (ui/web/DESIGN.md "Themes desk"). It is the second
// angle of a board that has no hype cycle: a metal or a grain does not go through hype, it goes through prices.
//
// Two drawings of the same numbers. Inside a theme, one row per forecaster: its name and period, a dot on a
// scale that starts from the latest price, and the number itself, so the picture is also the table. Across the
// board, one row per price: every forecaster is a dot on one shared scale of percent change, and the row opens
// its theme. A filled dot is the average over a period and a hollow one is a price at one point in time,
// because the two are not the same thing.

import { useMemo, useRef, useState } from 'react'
import { changeScale, changeWords, formatChange, formatPrice, onScale, priceCalls, priceGroups, type PriceCall, type PriceRow, type PriceScale } from '../../lib/priceOutlook'
import { sourceNames } from '../../lib/themeDesk'
import { formatLooseDate, type PriceOutlook, type ThemeBoard, type ThemeSource } from '../../../../shared/theme-board'

function Legend({ middle = false }: { middle?: boolean }) {
  return (
    <ul className="hype__legend" aria-label="How to read the dots">
      <li><span className="price__key" aria-hidden /> The average over a period</li>
      <li><span className="price__key price__key--point" aria-hidden /> The price at one point in time</li>
      <li><span className="price__key price__key--now" aria-hidden /> The latest price</li>
      {middle && <li><span className="price__key price__key--middle" aria-hidden /> The middle forecast</li>}
    </ul>
  )
}

/** The line at the latest price, and the round steps around it. */
function Grid({ scale }: { scale: PriceScale }) {
  return <>{scale.ticks.map((t) => <i key={t} aria-hidden className={`price__grid${Math.abs(t) < 1e-9 ? ' price__grid--now' : ''}`} style={{ left: `${onScale(scale, t)}%` }} />)}</>
}

/** The scale's own labels, in percent against the latest price. */
function Ticks({ scale }: { scale: PriceScale }) {
  return (
    <span className="price__ticks" aria-hidden>
      {scale.ticks.map((t) => <span key={t} style={{ left: `${onScale(scale, t)}%` }}>{Math.abs(t) < 1e-9 ? 'Latest' : formatChange(t)}</span>)}
    </span>
  )
}

/** One theme's prices: a row for each forecaster. */
export function PriceOutlookSection({ prices, sources }: { prices: readonly PriceOutlook[]; sources: readonly ThemeSource[] }) {
  return (
    <div className="price__cards">
      <Legend />
      {prices.map((price) => {
        const calls = priceCalls(price)
        const scale = changeScale(calls.map((c) => c.change))
        return (
          <section key={price.commodity} className="price__card" aria-label={price.commodity}>
            <h4>
              {price.commodity}
              <span>
                Latest: {formatPrice(price.latest.value, price.unit)}, {formatLooseDate(price.latest.as_of)}.{' '}
                <a href={price.latest.url} target="_blank" rel="noreferrer">{price.latest.source_name} ↗</a>
              </span>
            </h4>
            <div className="price__rows">
              <span /><Ticks scale={scale} /><span />
              {calls.map((c) => <ForecastRow key={`${c.source_id}-${c.period}`} call={c} price={price} scale={scale} sources={sources} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function ForecastRow({ call, price, scale, sources }: { call: PriceCall; price: PriceOutlook; scale: PriceScale; sources: readonly ThemeSource[] }) {
  const doc = sources.find((s) => s.source_id === call.source_id)?.documents.find((d) => d.doc_id === call.doc_id)
  const name = sourceNames([call.source_id], sources)[0] ?? call.source_id
  const from = onScale(scale, 0)
  const to = onScale(scale, call.change)
  return (
    <>
      <span className="price__who">
        {doc ? <a href={doc.url} target="_blank" rel="noreferrer" title={`${doc.title}, ${formatLooseDate(doc.published)}`}>{name} ↗</a> : name}
        <small>{call.period}</small>
      </span>
      <span className="price__track" aria-hidden>
        <Grid scale={scale} />
        <i className="price__stem" style={{ left: `${Math.min(from, to)}%`, width: `${Math.abs(to - from)}%` }} />
        <i className={`price__dot${call.average ? '' : ' price__dot--point'}`} style={{ left: `${to}%` }} />
      </span>
      <span className="price__num"><b>{formatPrice(call.value, price.unit)}</b><small>{formatChange(call.change)}</small></span>
    </>
  )
}

interface Tip { title: string; line: string; x: number; y: number }

/** Every price on the board on one scale. */
export function PriceOverview({ board, onOpenTheme }: { board: ThemeBoard; onOpenTheme: (id: string) => void }) {
  const groups = useMemo(() => priceGroups(board), [board])
  const scale = useMemo(() => changeScale(groups.flatMap((g) => g.rows.flatMap((r) => r.calls.map((c) => c.change)))), [groups])
  const rootRef = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const showTip = (el: Element, row: PriceRow, call: PriceCall) => {
    const root = rootRef.current?.getBoundingClientRect()
    if (!root) return
    const r = el.getBoundingClientRect()
    const x = Math.min(Math.max(r.left + r.width / 2 - root.left, 130), Math.max(130, root.width - 130))
    setTip({
      title: sourceNames([call.source_id], board.sources)[0] ?? call.source_id,
      line: `${formatPrice(call.value, row.price.unit)}, ${call.period} (${formatChange(call.change)})`, x, y: r.top - root.top,
    })
  }
  const prices = groups.reduce((n, g) => n + g.rows.length, 0)
  const calls = groups.reduce((n, g) => n + g.rows.reduce((m, r) => m + r.calls.length, 0), 0)

  return (
    <article className="price treader" aria-labelledby="price-title">
      <header className="treader__head">
        <p className="treader__eyebrow">All themes</p>
        <h2 id="price-title">Where prices are heading</h2>
        <p className="treader__summary">{calls} forecasts for {prices} prices. Each dot is one forecaster’s number compared with the latest price. Dots to the right of the line expect a higher price, dots to the left a lower one.</p>
        <Legend middle />
      </header>
      <div className="price__board" ref={rootRef} onMouseLeave={() => setTip(null)}>
        <div className="price__row price__row--head" aria-hidden><span /><Ticks scale={scale} /><span>Middle forecast</span></div>
        {groups.map((g) => (
          <section key={g.category} aria-label={g.label}>
            <h3>{g.label}</h3>
            {g.rows.map((r) => (
              <button
                key={`${r.theme.theme_id}-${r.price.commodity}`} type="button" className="price__row" onClick={() => onOpenTheme(r.theme.theme_id)}
                aria-label={`${r.price.commodity}: ${r.calls.length} ${r.calls.length === 1 ? 'forecast' : 'forecasts'}. The middle one is ${changeWords(r.middle)} the latest price of ${formatPrice(r.price.latest.value, r.price.unit)}. Open the theme “${r.theme.title}”.`}
              >
                <span className="price__name">{r.price.commodity}<small>{formatPrice(r.price.latest.value, r.price.unit)}</small></span>
                <span className="price__track">
                  <Grid scale={scale} />
                  {r.calls.length > 1 && (
                    <>
                      <i className="price__span" style={{ left: `${onScale(scale, r.calls[r.calls.length - 1].change)}%`, right: `${100 - onScale(scale, r.calls[0].change)}%` }} />
                      <i className="price__middle" style={{ left: `${onScale(scale, r.middle)}%` }} />
                    </>
                  )}
                  {r.calls.map((c) => (
                    <i
                      key={`${c.source_id}-${c.period}`} className={`price__dot${c.average ? '' : ' price__dot--point'}`} style={{ left: `${onScale(scale, c.change)}%` }}
                      onMouseEnter={(e) => showTip(e.currentTarget, r, c)} onMouseLeave={() => setTip(null)}
                    />
                  ))}
                </span>
                <span className="price__num"><b>{formatChange(r.middle)}</b><small>{r.calls.length} {r.calls.length === 1 ? 'forecast' : 'forecasts'}</small></span>
              </button>
            ))}
          </section>
        ))}
        {tip && <div className="hype__tip" role="presentation" style={{ left: tip.x, top: tip.y }}><strong>{tip.title}</strong><span>{tip.line}</span></div>}
      </div>
      <p className="treader__muted price__foot">
        The middle forecast is the one with as many forecasts above it as below. It mixes yearly averages with prices for a single date, so read it as a direction, not a target. These are the forecasters’ numbers, not ours. Select a row to see who said what.
      </p>
    </article>
  )
}
