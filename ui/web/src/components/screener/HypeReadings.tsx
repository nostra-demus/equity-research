// The small parts of our own hype cycle (ui/web/DESIGN.md "Themes desk"): the curve in miniature for a
// theme's top card, a strip that shows how far apart the firms are, and the table of what each firm said.
//
// All three show what the board carries. None works a place out: that sum belongs to the publish gate
// (frameworks/screener/THEME_BOARD.md §7).

import { HYPE_PHASES, HYPE_PHASE_LABEL, HYPE_POSITIONS, formatLooseDate, type HypeSlot, type ThemeHype } from '../../../../shared/theme-board'
import { HYPE_BASELINE_Y, HYPE_BOX, PHASE_SPAN, hypeCurvePath, hypeRangePath, hypeX, hypeY, slotIndex, slotT } from '../../lib/hypeCurve'
import { HYPE_MAPPING_LABEL, rangeWords, readFrom, slotWords, type FirmReading } from '../../lib/hypeReadings'

type Placed = Pick<ThemeHype, 'phase' | 'position' | 'range'>

/** A place and its range in words: what the two small pictures below say to a screen reader. */
const placeWords = (hype: Placed): string =>
  `Best guess: ${slotWords(hype)}.${hype.range && slotIndex(hype.range.high) > slotIndex(hype.range.low) ? ` Votes run from ${rangeWords(hype.range)}.` : ''}`

/** The mini curve's window onto the big drawing's own coordinates: the plot area and a little air around it. */
const MINI = { x: HYPE_BOX.left - 16, y: HYPE_BOX.top - 34, width: HYPE_BOX.width - HYPE_BOX.left - HYPE_BOX.right + 32, height: HYPE_BASELINE_Y - HYPE_BOX.top + 50 }
const MINI_CURVE = hypeCurvePath(120)

/** The hype cycle in miniature, for a theme's top card: the curve, a faint band over the theme's phase, the
 *  thick stretch from the earliest to the latest vote, and one dot at the best guess. It uses the big
 *  drawing's geometry (lib/hypeCurve.ts), so the dot sits exactly where the theme's marker sits below. The
 *  place is also said in words beside it, so nothing rests on the picture alone. */
export function HypeMiniCurve({ hype }: { hype: Placed }) {
  const at = slotT(hype.phase, hype.position)
  const [from, to] = PHASE_SPAN[hype.phase]
  const range = hype.range ? hypeRangePath(hype.range.low, hype.range.high) : null
  return (
    <svg className="hmini" role="img" aria-label={placeWords(hype)} viewBox={`${MINI.x} ${MINI.y} ${MINI.width} ${MINI.height}`}>
      <rect className="hmini__band" x={hypeX(from)} width={hypeX(to) - hypeX(from)} y={MINI.y} height={HYPE_BASELINE_Y - MINI.y} />
      <line className="hmini__base" x1={hypeX(0)} x2={hypeX(1)} y1={HYPE_BASELINE_Y} y2={HYPE_BASELINE_Y} />
      {range && <path className="hmini__range" d={range} />}
      <path className="hmini__curve" d={MINI_CURVE} />
      <circle className="hmini__dot" cx={hypeX(at)} cy={hypeY(at)} r={22} />
    </svg>
  )
}

/** The curve's 15 places as a strip, in five groups of three. The stretch from the earliest to the latest
 *  vote is tinted and the best guess is the one tall, solid cell, so the strip reads without colour.
 *  A place with no range (one reading only, or a board from before our own hype cycle) is the tall cell alone. */
export function HypeRangeStrip({ hype }: { hype: Placed }) {
  const best = slotIndex(hype)
  const low = hype.range ? slotIndex(hype.range.low) : best
  const high = hype.range ? slotIndex(hype.range.high) : best
  return (
    <span className="hrange" role="img" aria-label={placeWords(hype)}>
      {HYPE_PHASES.map((phase, p) => (
        <span key={phase} className="hrange__phase">
          {HYPE_POSITIONS.map((position, q) => {
            const at = p * HYPE_POSITIONS.length + q
            return <i key={position} className={`hrange__cell${at >= low && at <= high ? ' hrange__cell--in' : ''}${at === best ? ' hrange__cell--best' : ''}`} />
          })}
        </span>
      ))}
    </span>
  )
}

/** What each firm said, one row per reading: the firm, the subject it was talking about, its own words,
 *  where that lands on our curve and where we read it. `own` adds our own reading as the last row. */
export function HypeReadingsTable({ readings, own, caption }: { readings: readonly FirmReading[]; own?: HypeSlot; caption: string }) {
  return (
    <div className="treader__tablewrap">
      <table className="treader__companies hype__table hype__readings">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr><th scope="col">Firm</th><th scope="col">What it was describing</th><th scope="col">In its own words</th><th scope="col">On our curve</th><th scope="col">Read from</th></tr>
        </thead>
        <tbody>
          {readings.map(({ reading, report, firm }) => (
            <tr key={reading.reading_id ?? `${reading.technology_id}/${reading.report_id}`} data-reading={reading.reading_id}>
              <th scope="row"><span className="treader__coname">{firm}</span></th>
              <td>{reading.technology}</td>
              <td>
                {reading.stage_in_source ?? 'Not recorded'}
                {reading.quote && <blockquote>“{reading.quote}”</blockquote>}
              </td>
              <td>
                {HYPE_PHASE_LABEL[reading.phase]}, {reading.position}
                {reading.mapping && <span className="hype__how">{HYPE_MAPPING_LABEL[reading.mapping]}</span>}
              </td>
              <td>
                <a href={reading.url} target="_blank" rel="noreferrer">{report?.title ?? reading.source_name} ↗</a>
                <span className="hype__how">{formatLooseDate(reading.published)} · {readFrom(reading, firm)}</span>
              </td>
            </tr>
          ))}
          {own && (
            <tr className="hype__ownrow" data-reading="own">
              <th scope="row"><span className="treader__coname">Our own reading</span></th>
              <td>This theme, as the investor sources describe it</td>
              <td>Not a firm’s view. Our reading of how widely the story is told and owned.</td>
              <td>{HYPE_PHASE_LABEL[own.phase]}, {own.position}<span className="hype__how">Counts once</span></td>
              <td><span className="hype__how">The sources under “Who says what”</span></td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
