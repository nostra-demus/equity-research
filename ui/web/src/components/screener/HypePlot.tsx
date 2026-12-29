// The hype cycle drawing itself: the curve, the five phase names, one numbered marker per theme and,
// when asked, the row of technologies on Gartner's own charts (ui/web/DESIGN.md "Themes desk").
//
// Two callers. The all-themes view draws every theme the same way, with fill saying where a placement
// comes from. One theme's own section passes `currentId`: that theme is then the one filled, larger marker
// with a "This theme" label above it, and every other theme is a plain hollow marker that opens it.
//
// The curve is our own drawing of the familiar shape and carries no data; only the horizontal slot does
// (lib/hypeCurve.ts). Markers are HTML over an SVG so their size, focus ring and text stay fixed while the
// drawing scales. Nothing is gated behind hover: both callers repeat every mark in words.

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  HYPE_BASELINE_Y, HYPE_BOX, PHASE_SPAN, hypeCurvePath, hypeLift, hypeX, inPhaseOrder, phaseColumnWidths, placeOnCurve, pointedOutLast,
} from '../../lib/hypeCurve'
import {
  CONSENSUS_LABEL, HYPE_PHASES, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate,
  type HypePlacement, type InvestorTheme, type ThemeBoard, type ThemeTally,
} from '../../../../shared/theme-board'

const STACK_GAP = 32 // SVG units between stacked theme markers (the plot never renders narrower than 900px)
const MARKER_CLEAR = 22 // SVG units kept clear above the highest marker
const PIN_CLEAR = 74 // SVG units kept clear above the pointed-out marker, for its label
const CURRENT_STEP = 10 // extra SVG units between the pointed-out marker and the stack under it

interface Tip { title: string; lines: string[]; x: number; y: number }

export function HypePlot({ board, numbers, tallies, onOpenTheme, currentId, lane = false }: {
  board: ThemeBoard
  numbers: Map<string, number>
  tallies: Map<string, ThemeTally>
  onOpenTheme: (id: string) => void
  /** The theme to point out. Without it every theme is drawn alike and fill says where its placement comes from. */
  currentId?: string
  /** Show the technologies on Gartner's own charts in a row under the curve. */
  lane?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const currentRef = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const reference = board.hype_cycle_reference

  const themes = useMemo(() => {
    const items = board.themes.map((t) => ({ theme: t, phase: t.hype_cycle.phase, position: t.hype_cycle.position }))
    const placed = placeOnCurve(currentId ? pointedOutLast(items, (i) => i.theme.theme_id === currentId) : items, STACK_GAP)
    // The pointed-out marker is larger than the rest; on top of a stack it steps up a little further so
    // its ring does not sit on the marker beneath it.
    return placed.map((m) => (m.item.theme.theme_id === currentId && m.stack > 0 ? { ...m, y: m.y - CURRENT_STEP } : m))
  }, [board.themes, currentId])
  const current = currentId ? themes.find((m) => m.item.theme.theme_id === currentId) ?? null : null
  // A tall stack, or the label over the pointed-out marker, may climb past the top of the box; grow the
  // drawing upward by exactly that much.
  const lift = hypeLift(themes, MARKER_CLEAR, current, PIN_CLEAR)
  const band = current ? PHASE_SPAN[current.item.phase] : null // the pointed-out theme's phase, lit behind the curve
  const height = HYPE_BOX.height + lift
  const pctX = (x: number) => (x / HYPE_BOX.width) * 100
  const pctY = (y: number) => ((y + lift) / height) * 100
  const curve = useMemo(() => hypeCurvePath(), [])
  const laneColumns = useMemo(() => phaseColumnWidths().map((w) => `${w}fr`).join(' '), [])

  // On a pane narrower than the plot the drawing scrolls sideways. Bring the pointed-out marker to the
  // middle of what is showing — by moving the sideways scroll only, never the page.
  useEffect(() => {
    const scroller = scrollRef.current
    const mark = currentRef.current
    if (!scroller || !mark || scroller.scrollWidth <= scroller.clientWidth) return
    const s = scroller.getBoundingClientRect()
    const m = mark.getBoundingClientRect()
    scroller.scrollLeft += m.left + m.width / 2 - (s.left + s.width / 2)
  }, [currentId])

  // The tooltip is positioned against the wrapper, outside the sideways-scrolling plot, so it is never
  // clipped; it sits above its mark and is kept inside the wrapper's width.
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
  const placedIn = (t: InvestorTheme) => `${HYPE_PHASE_LABEL[t.hype_cycle.phase]}, ${t.hype_cycle.position} in the phase`

  return (
    <div className="hype__plotroot" ref={rootRef}>
      <div className="hype__scroll" ref={scrollRef} onScroll={hideTip}>
        <div className="hype__canvas">
          <div className="hype__plot" style={{ aspectRatio: `${HYPE_BOX.width} / ${height}` }}>
            <svg
              viewBox={`0 ${-lift} ${HYPE_BOX.width} ${height}`} role="img"
              aria-label={`The hype cycle curve: expectations rise to a peak, fall into a trough, then climb slowly to a plateau.${current ? ` This theme sits in the ${placedIn(current.item.theme)}.` : ''}`}
            >
              {band && <rect className="hype__band" x={hypeX(band[0])} width={hypeX(band[1]) - hypeX(band[0])} y={-lift + 8} height={HYPE_BASELINE_Y + lift - 8} />}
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
                <span
                  key={phase} aria-hidden className={`hype__phase${current?.item.phase === phase ? ' hype__phase--current' : ''}`}
                  style={{ left: `${pctX(hypeX(from))}%`, width: `${pctX(hypeX(to)) - pctX(hypeX(from))}%`, top: `${pctY(HYPE_BASELINE_Y)}%` }}
                >
                  {HYPE_PHASE_LABEL[phase]}
                </span>
              )
            })}
            {themes.map((m) => {
              const t = m.item.theme
              const n = numbers.get(t.theme_id) ?? 0
              const style = { left: `${pctX(m.x)}%`, top: `${pctY(m.y)}%` }
              if (t.theme_id === currentId) {
                return (
                  <span key={t.theme_id} ref={currentRef} className="hype__marker hype__marker--current" style={style} role="img" aria-label={`This theme, number ${n}: ${t.title}. ${placedIn(t)}.`}>
                    {n}
                    <span className="hype__pin" aria-hidden>This theme</span>
                  </span>
                )
              }
              const basis = t.hype_cycle.basis === 'gartner' ? 'Placement copied from Gartner’s chart, as reported.' : 'Placed by our own reading.'
              return (
                <button
                  key={t.theme_id} type="button"
                  className={`hype__marker hype__marker--${currentId ? 'other' : t.hype_cycle.basis}`} style={style}
                  aria-label={`Theme ${n}: ${t.title}. ${placedIn(t)}. ${basis}`}
                  onMouseEnter={(e) => themeTip(e.currentTarget, t)} onMouseLeave={hideTip}
                  onFocus={(e) => themeTip(e.currentTarget, t)} onBlur={hideTip}
                  onClick={() => onOpenTheme(t.theme_id)}
                >
                  {n}
                </button>
              )
            })}
          </div>

          {lane && reference.placements.length > 0 && (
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
    </div>
  )
}
