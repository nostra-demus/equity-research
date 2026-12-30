// The small parts of our own hype cycle (ui/web/DESIGN.md "Themes desk"): the curve in miniature for a
// theme's top card, a strip that shows how far apart the sources are, and the table of what each one said.
//
// All three show what the board carries. None works a place out: that sum belongs to the publish gate
// (frameworks/screener/THEME_BOARD.md §7).

import { HYPE_PHASES, HYPE_PHASE_LABEL, HYPE_POSITIONS, formatLooseDate, type HypeSlot, type ThemeHype } from '../../../../shared/theme-board'
import { HYPE_BASELINE_Y, HYPE_BOX, PHASE_SPAN, hypeCurvePath, hypeRangePath, hypeX, hypeY, slotIndex, slotT } from '../../lib/hypeCurve'
import { HYPE_MAPPING_LABEL, rangeWords, readFrom, slotWords, sourceCount, type FirmReading } from '../../lib/hypeReadings'

type Placed = Pick<ThemeHype, 'phase' | 'position' | 'range'>

/** A place and its range in words: what the two small pictures below say to a screen reader. */
const placeWords = (hype: Placed): string =>
  `Best guess: ${slotWords(hype)}.${hype.range && slotIndex(hype.range.high) > slotIndex(hype.range.low) ? ` The middle half of the votes: ${rangeWords(hype.range)}.` : ''}`

/** The mini curve's window onto the big drawing's own coordinates: the plot area and a little air around it. */
const MINI = { x: HYPE_BOX.left - 16, y: HYPE_BOX.top - 34, width: HYPE_BOX.width - HYPE_BOX.left - HYPE_BOX.right + 32, height: HYPE_BASELINE_Y - HYPE_BOX.top + 50 }
const MINI_CURVE = hypeCurvePath(120)

/** The hype cycle in miniature, for a theme's top card: the curve, a faint band over the theme's phase, the
 *  thick stretch where the middle half of the votes fall, and one dot at the best guess. It uses the big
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

/** The curve's 15 places as a strip, in five groups of three. The stretch where the middle half of
 *  the votes fall is tinted and the best guess is the one tall, solid cell, so the strip reads without colour.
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

/** What each source said, one row per reading: who, the subject they were talking about, their own words,
 *  where that lands on our curve and where we read it. Organisations first, then the named people, each group under
 *  its own count. `theme` is given in one theme's section: it adds our own reading as the last row and the
 *  small marks a row can wear there (argues against the theme, moved it at the last refresh). */
export function HypeReadingsTable({ readings, theme, caption }: { readings: readonly FirmReading[]; theme?: ThemeHype; caption: string }) {
  const own = theme?.own_reading
  const against = new Set(theme?.against ?? [])
  const movers = new Set(theme?.moved?.by.map((vote) => vote.voice) ?? [])
  const { organisations, people } = sourceCount(readings)
  const groups = [
    { id: 'organisations', label: 'Organisations', count: organisations, rows: readings.filter((r) => !r.person) },
    { id: 'people', label: 'People', count: people, rows: readings.filter((r) => r.person) },
  ].filter((g) => g.rows.length > 0)
  return (
    <div className="treader__tablewrap">
      <table className="treader__companies hype__table hype__readings">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr><th scope="col">Who</th><th scope="col">What it was describing</th><th scope="col">In its own words</th><th scope="col">On our curve</th><th scope="col">Read from</th></tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.id}>
            {people > 0 && <tr className="hype__group"><th scope="rowgroup" colSpan={5}>{group.label} <span>{group.count}</span></th></tr>}
            {group.rows.map(({ reading, report, firm, person }) => (
              <tr key={reading.reading_id ?? `${reading.technology_id}/${reading.report_id}`} data-reading={reading.reading_id}>
                <th scope="row">
                  <span className="treader__coname">{firm}</span>
                  {report?.role && <span className="hype__how">{report.role}</span>}
                  {reading.reading_id && against.has(reading.reading_id) && <span className="hype__mark">Disagrees</span>}
                  {movers.has(firm) && <span className="hype__mark hype__mark--moved">Moved it</span>}
                </th>
                <td>{reading.technology}</td>
                <td>
                  {reading.stage_in_source ?? 'Not recorded'}
                  {reading.quote && <blockquote>“{reading.quote}”</blockquote>}
                </td>
                <td>
                  {HYPE_PHASE_LABEL[reading.phase]}, {reading.position}
                  {reading.mapping === 'own_hype_cycle' && <span className="hype__how">{HYPE_MAPPING_LABEL[reading.mapping]}</span>}
                </td>
                <td>
                  <a href={reading.url} target="_blank" rel="noreferrer">{report?.title ?? reading.source_name} ↗</a>
                  <span className="hype__how">{formatLooseDate(reading.published)} · {readFrom(reading, { firm, person })}</span>
                </td>
              </tr>
            ))}
          </tbody>
        ))}
        {own && (
          <tbody>
            <tr className="hype__ownrow" data-reading="own">
              <th scope="row"><span className="treader__coname">Our own reading</span></th>
              <td>This theme</td>
              <td>From the sources under “Who says what”</td>
              <td>{HYPE_PHASE_LABEL[own.phase]}, {own.position}</td>
              <td />
            </tr>
          </tbody>
        )}
      </table>
    </div>
  )
}
