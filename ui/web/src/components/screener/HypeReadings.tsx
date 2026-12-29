// The parts of our own hype cycle that are not the curve (ui/web/DESIGN.md "Themes desk"): a small strip
// that shows how far apart the firms are, and the table of what each firm said.
//
// Both show what the board carries. Neither works a place out: that sum belongs to the publish gate
// (frameworks/screener/THEME_BOARD.md §7).

import { HYPE_PHASES, HYPE_PHASE_LABEL, HYPE_POSITIONS, formatLooseDate, type HypeSlot, type ThemeHype } from '../../../../shared/theme-board'
import { slotIndex } from '../../lib/hypeCurve'
import { HYPE_MAPPING_LABEL, rangeWords, readFrom, slotWords, type FirmReading } from '../../lib/hypeReadings'

/** The curve's 15 places as a strip, in five groups of three. The stretch from the earliest to the latest
 *  reading is tinted and the best guess is the one tall, solid cell, so the strip reads without colour.
 *  A place with no range (one reading only, or a board from before our own hype cycle) is the tall cell alone. */
export function HypeRangeStrip({ hype }: { hype: Pick<ThemeHype, 'phase' | 'position' | 'range'> }) {
  const best = slotIndex(hype)
  const low = hype.range ? slotIndex(hype.range.low) : best
  const high = hype.range ? slotIndex(hype.range.high) : best
  const words = `Best guess: ${slotWords(hype)}.${hype.range && high > low ? ` Readings run from ${rangeWords(hype.range)}.` : ''}`
  return (
    <span className="hrange" role="img" aria-label={words}>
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
