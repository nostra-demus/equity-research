// Every theme on one hype cycle (ui/web/DESIGN.md "Themes desk"). A second angle on the same board: how
// far along the excitement around a theme is — not whether the theme is right.
//
// What is drawn, and what each mark means:
//   · numbered circle = a theme (the number is its place in the left bar). FILLED = the placement is copied
//     from Gartner's own chart, as a dated third party reports it. HOLLOW = our own reading of the investor
//     sources. Fill carries the difference, so it never rests on colour alone.
//   · the row under the curve names the technologies on Gartner's own latest charts, phase by phase.
// The curve is our own drawing of the familiar shape and carries no data; only the horizontal slot does
// (lib/hypeCurve.ts). Markers are HTML over an SVG so their size, focus ring and text stay fixed while the
// drawing scales. Nothing is gated behind hover: the tables below repeat every mark in words.

import { useMemo, useRef, useState } from 'react'
import { HYPE_BASELINE_Y, HYPE_BOX, PHASE_SPAN, hypeCurvePath, hypeX, inPhaseOrder, phaseColumnWidths, placeOnCurve } from '../../lib/hypeCurve'
import {
  CONSENSUS_LABEL, HYPE_PHASES, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate,
  type HypePlacement, type InvestorTheme, type ThemeBoard, type ThemeTally,
} from '../../../../shared/theme-board'

const STACK_GAP = 32 // SVG units between stacked theme markers (the plot never renders narrower than 900px)

interface Tip { title: string; lines: string[]; x: number; y: number }

export function HypeCycleView({ board, numbers, tallies, onOpenTheme }: {
  board: ThemeBoard
  numbers: Map<string, number>
  tallies: Map<string, ThemeTally>
  onOpenTheme: (id: string) => void
}) {
  const rootRef = useRef<HTMLElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const reference = board.hype_cycle_reference

  const themes = useMemo(() => placeOnCurve(board.themes.map((t) => ({ theme: t, phase: t.hype_cycle.phase, position: t.hype_cycle.position })), STACK_GAP), [board.themes])
  // A tall stack may climb past the top of the box; grow the drawing upward by exactly that much.
  const lift = Math.max(0, 22 - Math.min(HYPE_BOX.top, ...themes.map((m) => m.y)))
  const height = HYPE_BOX.height + lift
  const pctX = (x: number) => (x / HYPE_BOX.width) * 100
  const pctY = (y: number) => ((y + lift) / height) * 100
  const curve = useMemo(() => hypeCurvePath(), [])
  const laneColumns = useMemo(() => phaseColumnWidths().map((w) => `${w}fr`).join(' '), [])
  const reportTitle = (id: string) => reference.reports.find((r) => r.report_id === id)?.title ?? id

  // The tooltip is positioned against the section, outside the sideways-scrolling plot, so it is never
  // clipped; it sits above its mark and is kept inside the section's width.
  const showTip = (el: Element, title: string, lines: string[]) => {
    const root = rootRef.current?.getBoundingClientRect()
    if (!root) return
    const r = el.getBoundingClientRect()
    const x = Math.min(Math.max(r.left + r.width / 2 - root.left, 160), Math.max(160, root.width - 160))
    setTip({ title, lines, x, y: r.top - root.top })
  }
  const themeTip = (el: Element, t: InvestorTheme) => showTip(el, `${numbers.get(t.theme_id)}. ${t.title}`, [
    `${HYPE_PHASE_LABEL[t.hype_cycle.phase]}, ${t.hype_cycle.position} in the phase`,
    `${CONSENSUS_LABEL[t.consensus]} · ${tallies.get(t.theme_id)?.sources ?? 0} sources`,
    t.hype_cycle.basis === 'gartner' ? 'Placement copied from Gartner’s chart, as reported' : 'Placed by our own reading of the sources',
  ])
  const techTip = (el: Element, p: HypePlacement) => showTip(el, p.technology, [
    `${HYPE_PHASE_LABEL[p.phase]}, ${p.position} in the phase`,
    `Time to plateau: ${TIME_TO_PLATEAU_LABEL[p.time_to_plateau]}`,
    `Reported by ${p.source_name}, ${formatLooseDate(p.published)} (unverified)`,
  ])
  const hideTip = () => setTip(null)

  return (
    <section className="hype" aria-labelledby="hype-title" ref={rootRef}>
      <header className="hype__head">
        <h2 id="hype-title">All themes on the hype cycle</h2>
        <p>
          Each numbered marker is a theme from the left bar, placed on the five phases of the Gartner hype cycle. It is a second way to look at the same themes:
          how far along the excitement is, not whether the theme is right. Select a marker to read the theme.
        </p>
      </header>

      <ul className="hype__legend" aria-label="What the marks mean">
        <li><span className="hype__key hype__key--gartner" aria-hidden>1</span> Theme placed where Gartner’s chart puts that technology, as reported</li>
        <li><span className="hype__key hype__key--inference" aria-hidden>2</span> Theme placed by our own reading of the investor sources</li>
      </ul>

      <div className="hype__scroll" onScroll={hideTip}>
        <div className="hype__canvas">
          <div className="hype__plot" style={{ aspectRatio: `${HYPE_BOX.width} / ${height}` }}>
            <svg viewBox={`0 ${-lift} ${HYPE_BOX.width} ${height}`} role="img" aria-label="The hype cycle curve: expectations rise to a peak, fall into a trough, then climb slowly to a plateau">
              {HYPE_PHASES.slice(1).map((phase) => (
                <line key={phase} className="hype__divider" x1={hypeX(PHASE_SPAN[phase][0])} x2={hypeX(PHASE_SPAN[phase][0])} y1={-lift + 8} y2={HYPE_BASELINE_Y} />
              ))}
              <line className="hype__axis" x1={HYPE_BOX.left} x2={HYPE_BOX.width - HYPE_BOX.right} y1={HYPE_BASELINE_Y} y2={HYPE_BASELINE_Y} />
              <line className="hype__axis" x1={HYPE_BOX.left} x2={HYPE_BOX.left} y1={-lift + 8} y2={HYPE_BASELINE_Y} />
              <path className="hype__curve" d={curve} />
              {themes.filter((m) => m.stack > 0).map((m) => (
                <line key={m.item.theme.theme_id} className="hype__stem" x1={m.x} x2={m.x} y1={m.y} y2={m.anchorY} />
              ))}
            </svg>
            <span className="hype__ylabel" aria-hidden style={{ left: `${pctX(HYPE_BOX.left)}%` }}>Expectations ↑</span>
            <span className="hype__xlabel" aria-hidden style={{ top: `${pctY(HYPE_BASELINE_Y)}%` }}>Time →</span>
            {HYPE_PHASES.map((phase) => {
              const [from, to] = PHASE_SPAN[phase]
              return (
                <span key={phase} className="hype__phase" aria-hidden style={{ left: `${pctX(hypeX(from))}%`, width: `${pctX(hypeX(to)) - pctX(hypeX(from))}%`, top: `${pctY(HYPE_BASELINE_Y)}%` }}>
                  {HYPE_PHASE_LABEL[phase]}
                </span>
              )
            })}
            {themes.map((m) => {
              const t = m.item.theme
              const n = numbers.get(t.theme_id) ?? 0
              return (
                <button
                  key={t.theme_id} type="button"
                  className={`hype__marker hype__marker--${t.hype_cycle.basis}`}
                  style={{ left: `${pctX(m.x)}%`, top: `${pctY(m.y)}%` }}
                  aria-label={`Theme ${n}: ${t.title}. ${HYPE_PHASE_LABEL[t.hype_cycle.phase]}, ${t.hype_cycle.position}. ${t.hype_cycle.basis === 'gartner' ? 'Placement copied from Gartner’s chart, as reported.' : 'Placed by our own reading.'}`}
                  onMouseEnter={(e) => themeTip(e.currentTarget, t)} onMouseLeave={hideTip}
                  onFocus={(e) => themeTip(e.currentTarget, t)} onBlur={hideTip}
                  onClick={() => onOpenTheme(t.theme_id)}
                >
                  {n}
                </button>
              )
            })}
          </div>

          {reference.placements.length > 0 && (
            <div className="hype__lane">
              <p className="hype__lanelabel">Technologies on Gartner’s own latest charts, as third parties report them (unverified)</p>
              <div className="hype__lanegrid" style={{ gridTemplateColumns: laneColumns }}>
                <span aria-hidden />
                {HYPE_PHASES.map((phase) => (
                  <ul key={phase} aria-label={`${HYPE_PHASE_LABEL[phase]}: technologies on Gartner’s charts`}>
                    {inPhaseOrder(reference.placements, phase).map((p) => (
                      <li
                        key={p.technology_id} tabIndex={0}
                        aria-label={`${p.technology}: ${p.position} in the phase. Time to plateau ${TIME_TO_PLATEAU_LABEL[p.time_to_plateau]}. Reported by ${p.source_name}, unverified.`}
                        onMouseEnter={(e) => techTip(e.currentTarget, p)} onMouseLeave={hideTip}
                        onFocus={(e) => techTip(e.currentTarget, p)} onBlur={hideTip}
                      >
                        <span className="hype__techmark" aria-hidden />{p.technology}
                      </li>
                    ))}
                  </ul>
                ))}
                <span aria-hidden />
              </div>
            </div>
          )}
        </div>
      </div>

      {tip && (
        <div className="hype__tip" style={{ left: `${tip.x}px`, top: `${tip.y}px` }} role="status">
          <strong>{tip.title}</strong>
          {tip.lines.map((line, i) => <span key={i}>{line}</span>)}
        </div>
      )}

      <h3 className="hype__sub">Themes by phase</h3>
      <div className="hype__phases">
        {HYPE_PHASES.map((phase) => {
          const inPhase = inPhaseOrder(board.themes.map((t) => ({ theme: t, phase: t.hype_cycle.phase, position: t.hype_cycle.position })), phase)
          return (
            <div key={phase} className="hype__phasecol">
              <h4>{HYPE_PHASE_LABEL[phase]} <span>{inPhase.length}</span></h4>
              {inPhase.length === 0 ? <p className="treader__muted">No theme here.</p> : (
                <ul>
                  {inPhase.map(({ theme: t }) => (
                    <li key={t.theme_id}>
                      <button type="button" onClick={() => onOpenTheme(t.theme_id)}>
                        <span className={`hype__key hype__key--${t.hype_cycle.basis}`} aria-hidden>{numbers.get(t.theme_id)}</span>
                        <span>
                          <span className="hype__phasetitle">{t.title}</span>
                          <span className="hype__phasemeta">{t.hype_cycle.position} · {t.hype_cycle.basis === 'gartner' ? 'Gartner, as reported' : 'our reading'}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>

      <h3 className="hype__sub">Where the Gartner placements come from</h3>
      <p className="hype__note">{reference.note}</p>
      <ul className="hype__reports">
        {reference.reports.map((r) => (
          <li key={r.report_id}>
            {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a> : <span>{r.title}</span>}
            <span> · {r.publisher}, {formatLooseDate(r.published)} · {r.access === 'paywalled' ? 'for subscribers' : 'public'}</span>
          </li>
        ))}
      </ul>
      {reference.placements.length > 0 && (
        <div className="treader__tablewrap">
          <table className="treader__companies hype__table">
            <thead>
              <tr><th scope="col">Technology</th><th scope="col">Phase</th><th scope="col">Time to plateau</th><th scope="col">Gartner report</th><th scope="col">Reported by</th></tr>
            </thead>
            <tbody>
              {reference.placements.map((p) => (
                <tr key={p.technology_id}>
                  <th scope="row"><span className="treader__coname">{p.technology}</span></th>
                  <td>{HYPE_PHASE_LABEL[p.phase]}, {p.position}</td>
                  <td>{TIME_TO_PLATEAU_LABEL[p.time_to_plateau]}</td>
                  <td>{reportTitle(p.report_id)}</td>
                  <td>
                    <a href={p.url} target="_blank" rel="noreferrer">{p.source_name} ↗</a>
                    <span> · {formatLooseDate(p.published)}{p.evidence === 'gartner_page' ? ' · Gartner’s own page' : ' · third-party description, unverified'}</span>
                    {p.quote && <blockquote>“{p.quote}”</blockquote>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
