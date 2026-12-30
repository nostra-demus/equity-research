// The hype cycle drawing itself: the curve, the five phase names, one numbered marker per theme and, when
// asked, a row under the curve (ui/web/DESIGN.md "Themes desk").
//
// Two callers. The all-themes view draws every theme the same way; the marker's look says how sure the
// place is. One theme's own section passes `currentId`: that theme is then the one filled, larger marker
// with a "This theme" label above it, and every other theme is a plain hollow marker that opens it.
//
// A place the board worked out from several sources (`combined`) also has a range: where the middle half of
// the votes fall. It is drawn as a thick stretch of the curve itself: always for the pointed-out theme, and
// for the theme under the pointer or the keyboard focus in the all-themes view (all of them at once would
// lie on top of each other on one curve). Under the curve, one theme's section names who puts the theme
// where, phase by phase; the all-themes view draws every firm reading as a dot under the place it lands on
// and lights the readings of the theme being pointed at.
//
// The curve is our own drawing of the familiar shape and carries no data; only the horizontal slot does
// (lib/hypeCurve.ts). Markers are HTML over an SVG so their size, focus ring and text stay fixed while the
// drawing scales. Nothing is gated behind hover: both callers repeat every mark, and every range, in words.

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  HYPE_BASELINE_Y, HYPE_BOX, PHASE_SPAN, hypeCurvePath, hypeLift, hypeRangePath, hypeX, inPhaseOrder, phaseColumnWidths, placeOnCurve, pointedOutLast, slotT,
} from '../../lib/hypeCurve'
import {
  HYPE_MAPPING_LABEL, isCombinedBoard, markerLook, placeBasisWords, rangeWords, readFrom, readingsBySlot, slotWords, themeReadings, themesByReading, type FirmReading,
} from '../../lib/hypeReadings'
import { voteWords } from '../../lib/themeDesk'
import {
  CONSENSUS_LABEL, HYPE_PHASES, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate,
  type HypeBoard, type HypePhase, type HypePlacement, type HypePosition, type HypeTheme, type ThemeTally,
} from '../../../../shared/theme-board'

const STACK_GAP = 32 // SVG units between stacked theme markers (the plot never renders narrower than 900px)
const MARKER_CLEAR = 22 // SVG units kept clear above the highest marker
const PIN_CLEAR = 74 // SVG units kept clear above the pointed-out marker, for its label
const CURRENT_STEP = 10 // extra SVG units between the pointed-out marker and the stack under it
const RUG_PER_ROW = 5 // dots side by side under one place; the peak's three places are too close for more
const RUG_STEP = 7 // px from one row of dots to the next

interface Tip { title: string; lines: string[]; x: number; y: number }
/** One entry of the row under the curve in one theme's section: a firm, or us, at the place it reads. */
interface Voice { key: string; phase: HypePhase; position: HypePosition; name: string; own: boolean; words: string[] }

export function HypePlot({ board, numbers, tallies, onOpenTheme, currentId, lane = false }: {
  board: HypeBoard
  numbers: Map<string, number>
  tallies: Map<string, ThemeTally>
  onOpenTheme: (id: string) => void
  /** The theme to point out. Without it every theme is drawn alike and its look says how sure its place is
   *  (on a board from before our own hype cycle: where its placement comes from). */
  currentId?: string
  /** Show the row under the curve: the firms behind the pointed-out theme's place, every firm reading as a
   *  dot (all-themes view) or, on a board from before our own hype cycle, the technologies on Gartner's charts. */
  lane?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const currentRef = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const [pointedAt, setPointedAt] = useState<string | null>(null) // all-themes view: the theme whose range shows
  const reference = board.hype_cycle_reference
  const combined = isCombinedBoard(board)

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

  // The range that is showing: the pointed-out theme's, or the one under the pointer or the focus.
  const ranged = (current?.item.theme ?? board.themes.find((t) => t.theme_id === pointedAt)) || null
  const range = ranged?.hype_cycle.range ?? null
  const rangePath = useMemo(() => (range ? hypeRangePath(range.low, range.high) : null), [range])

  // One theme's section, on our own hype cycle: who puts the theme where. A firm with several readings in
  // one place is one entry there, so the row counts firms the way the vote does.
  const voices = useMemo<Voice[]>(() => {
    const theme = current?.item.theme
    if (!theme || theme.hype_cycle.basis !== 'combined') return []
    const byPlace = new Map<string, Voice>()
    for (const { reading, firm } of themeReadings(theme, reference)) {
      const key = `${firm}/${reading.phase}/${reading.position}`
      const said = `${reading.technology}: ${reading.stage_in_source ?? slotWords(reading)}`
      const voice = byPlace.get(key)
      if (voice) voice.words.push(said)
      else byPlace.set(key, { key, phase: reading.phase, position: reading.position, name: firm, own: false, words: [said] })
    }
    const own = theme.hype_cycle.own_reading
    return [...byPlace.values(), ...(own ? [{ key: 'own', phase: own.phase, position: own.position, name: 'Our own reading', own: true, words: ['One vote, read from the investor sources'] }] : [])]
  }, [current, reference])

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
  const themeTip = (el: Element, t: HypeTheme) => {
    setPointedAt(t.theme_id)
    showTip(el, `${numbers.get(t.theme_id)}. ${t.title}`, [
      `${HYPE_PHASE_LABEL[t.hype_cycle.phase]}, ${t.hype_cycle.position} in the phase`,
      placeBasisWords(t, board),
      ...(t.hype_cycle.range ? [`The middle half of the votes: ${rangeWords(t.hype_cycle.range)}`] : []),
      `Views: ${CONSENSUS_LABEL[t.consensus].toLowerCase()} · ${voteWords(tallies.get(t.theme_id) ?? { votes: 0, sources: 0 })}`,
    ])
  }
  const techTip = (el: Element, p: HypePlacement) => showTip(el, p.technology, [
    `${HYPE_PHASE_LABEL[p.phase]}, ${p.position} in the phase`,
    `Time to plateau: ${TIME_TO_PLATEAU_LABEL[p.time_to_plateau]}`,
    `Reported by ${p.source_name}, ${formatLooseDate(p.published)} (unverified)`,
  ])
  // The all-themes view, on our own hype cycle: every firm reading as a dot under the place it lands on.
  const rug = useMemo(() => (combined && !currentId ? readingsBySlot(reference) : []), [combined, currentId, reference])
  const usedBy = useMemo(() => themesByReading(board.themes), [board.themes])
  const rugRows = Math.max(0, ...rug.map((column) => Math.ceil(column.readings.length / RUG_PER_ROW)))
  const lit = useMemo(() => new Set(board.themes.find((t) => t.theme_id === pointedAt)?.hype_cycle.reading_refs ?? []), [board.themes, pointedAt])
  const readingTip = (el: Element, { reading, firm, person }: FirmReading) => {
    const feeds = (usedBy.get(reading.reading_id ?? '') ?? []).map((id) => numbers.get(id)).filter((n) => n !== undefined)
    showTip(el, `${firm}: ${reading.technology}`, [
      reading.stage_in_source ?? slotWords(reading),
      `${HYPE_PHASE_LABEL[reading.phase]}, ${reading.position} in the phase`,
      `${reading.mapping ? `${HYPE_MAPPING_LABEL[reading.mapping]} · ` : ''}${readFrom(reading, { firm, person })}`,
      feeds.length > 0 ? `Counts toward theme ${feeds.join(', ')}` : 'No theme uses this reading',
    ])
  }
  const voiceTip = (el: Element, v: Voice) => showTip(el, v.name, [`${HYPE_PHASE_LABEL[v.phase]}, ${v.position} in the phase`, ...v.words])
  const hideTip = () => { setTip(null); setPointedAt(null) }
  const placedIn = (t: HypeTheme) => `${HYPE_PHASE_LABEL[t.hype_cycle.phase]}, ${t.hype_cycle.position} in the phase`

  return (
    <div className="hype__plotroot" ref={rootRef}>
      <div className="hype__scroll" ref={scrollRef} onScroll={hideTip}>
        <div className="hype__canvas">
          <div className="hype__plot" style={{ aspectRatio: `${HYPE_BOX.width} / ${height}` }}>
            <svg
              viewBox={`0 ${-lift} ${HYPE_BOX.width} ${height}`} role="img"
              aria-label={`The hype cycle curve: expectations rise to a peak, fall into a trough, then climb slowly to a plateau.${current ? ` This theme sits in the ${placedIn(current.item.theme)}.` : ''}${current && range ? ` The middle half of the votes: ${rangeWords(range)}.` : ''}`}
            >
              {band && <rect className="hype__band" x={hypeX(band[0])} width={hypeX(band[1]) - hypeX(band[0])} y={-lift + 8} height={HYPE_BASELINE_Y + lift - 8} />}
              {HYPE_PHASES.slice(1).map((phase) => (
                <line key={phase} className="hype__divider" x1={hypeX(PHASE_SPAN[phase][0])} x2={hypeX(PHASE_SPAN[phase][0])} y1={-lift + 8} y2={HYPE_BASELINE_Y} />
              ))}
              <line className="hype__axis" x1={HYPE_BOX.left} x2={HYPE_BOX.width - HYPE_BOX.right} y1={HYPE_BASELINE_Y} y2={HYPE_BASELINE_Y} />
              <line className="hype__axis" x1={HYPE_BOX.left} x2={HYPE_BOX.left} y1={-lift + 8} y2={HYPE_BASELINE_Y} />
              {rangePath && <path className="hype__range" d={rangePath} />}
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
              return (
                <button
                  key={t.theme_id} type="button"
                  className={`hype__marker hype__marker--${currentId ? 'other' : markerLook(t, combined)}`} style={style}
                  aria-label={`Theme ${n}: ${t.title}. ${placedIn(t)}. ${placeBasisWords(t, board)}.${t.hype_cycle.range ? ` The middle half of the votes: ${rangeWords(t.hype_cycle.range)}.` : ''}`}
                  onMouseEnter={(e) => themeTip(e.currentTarget, t)} onMouseLeave={hideTip}
                  onFocus={(e) => themeTip(e.currentTarget, t)} onBlur={hideTip}
                  onClick={() => onOpenTheme(t.theme_id)}
                >
                  {n}
                </button>
              )
            })}
          </div>

          {lane && voices.length > 0 && (
            <div className="hype__lane hype__lane--firms">
              <p className="hype__lanelabel">Who puts this theme where</p>
              <div className="hype__lanegrid" style={{ gridTemplateColumns: laneColumns }}>
                <span aria-hidden />
                {HYPE_PHASES.map((phase) => (
                  <ul key={phase} aria-label={`${HYPE_PHASE_LABEL[phase]}: who puts this theme here`}>
                    {inPhaseOrder(voices, phase).map((v) => (
                      <li
                        key={v.key} tabIndex={0} className={v.own ? 'hype__voice hype__voice--own' : 'hype__voice'}
                        aria-label={`${v.name}: ${v.position} in the phase. ${v.words.join('. ')}.`}
                        onMouseEnter={(e) => voiceTip(e.currentTarget, v)} onMouseLeave={hideTip}
                        onFocus={(e) => voiceTip(e.currentTarget, v)} onBlur={hideTip}
                      >
                        <span className="hype__voicemark" aria-hidden />
                        <span>{v.name} <span className="hype__voicepos">{v.position}{v.words.length > 1 ? ` · ${v.words.length} readings` : ''}</span></span>
                      </li>
                    ))}
                  </ul>
                ))}
                <span aria-hidden />
              </div>
            </div>
          )}

          {lane && rug.length > 0 && (
            <div className="hype__lane hype__lane--rug">
              <p className="hype__lanelabel">
                Every reading, under the place it lands on
                <span className="hype__rugkey"><i className="hype__rugdot hype__rugdot--chart" aria-hidden /> on its own hype-cycle chart</span>
                <span className="hype__rugkey"><i className="hype__rugdot" aria-hidden /> translated from its own scale</span>
              </p>
              <div
                className={lit.size > 0 ? 'hype__rug hype__rug--pointed' : 'hype__rug'} style={{ height: `${rugRows * RUG_STEP}px` }} role="img"
                aria-label={`${reference.placements.length} readings by where they land. ${HYPE_PHASES.map((phase) => `${HYPE_PHASE_LABEL[phase]}: ${reference.placements.filter((p) => p.phase === phase).length}`).join('. ')}. The table of all readings below names each one.`}
              >
                {rug.map(({ slot, readings }) => (
                  <span key={`${slot.phase}/${slot.position}`} className="hype__rugcol" style={{ left: `${pctX(hypeX(slotT(slot.phase, slot.position)))}%` }}>
                    {readings.map((entry) => (
                      <i
                        key={entry.reading.reading_id ?? `${entry.reading.technology_id}/${entry.reading.report_id}`}
                        className={`hype__rugdot${entry.reading.mapping === 'own_hype_cycle' ? ' hype__rugdot--chart' : ''}${lit.has(entry.reading.reading_id ?? '') ? ' hype__rugdot--lit' : ''}`}
                        onMouseEnter={(e) => readingTip(e.currentTarget, entry)} onMouseLeave={hideTip}
                      />
                    ))}
                  </span>
                ))}
              </div>
            </div>
          )}

          {lane && !combined && reference.placements.length > 0 && (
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
