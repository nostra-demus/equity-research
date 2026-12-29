// Every theme on one hype cycle (ui/web/DESIGN.md "Themes desk"). A second angle on the same board: how
// far along the excitement around a theme is — not whether the theme is right.
//
// It is our own hype cycle, not Gartner's: each theme sits at a best guess the publish gate worked out from
// what several firms publish, plus our own reading (frameworks/screener/THEME_BOARD.md §7). This screen
// shows that result and never works it out again.
//
// What is drawn, and what each mark means (the drawing itself is HypePlot.tsx):
//   · numbered circle = a theme (the number is its place in the left bar). Its look says how sure the place
//     is: SOLID = the firms agree, RING = they differ, DASHED RING = one firm or none places it. The look
//     carries the difference, so it never rests on colour alone.
//   · thick stretch of the curve = from the earliest to the latest vote on the theme under the pointer or
//     the focus. The list under the curve shows the same range for every theme as a small strip, so nothing
//     is gated behind hover.
// A board from before our own hype cycle (every place `gartner` or `inference`) still reads the old way:
// filled = copied from Gartner's chart as reported, hollow = our reading, with Gartner's technologies in a
// row under the curve.

import { inPhaseOrder } from '../../lib/hypeCurve'
import {
  HYPE_AGREEMENT_SHORT, HYPE_REPORT_KIND_LABEL, firmReports, firmsOf, isCombinedBoard, joinReading, markerLook, themeReadings, type MarkerLook,
} from '../../lib/hypeReadings'
import {
  HYPE_PHASES, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate, type InvestorTheme, type ThemeBoard, type ThemeTally,
} from '../../../../shared/theme-board'
import { HypePlot } from './HypePlot'
import { HypeRangeStrip, HypeReadingsTable } from './HypeReadings'

/** The three looks a marker has on our own hype cycle, with what each says. */
const LOOKS: { look: MarkerLook; label: string; meaning: string }[] = [
  { look: 'agree', label: 'Firms agree', meaning: 'their votes are 3 places apart or fewer, out of 15' },
  { look: 'differ', label: 'Firms differ', meaning: 'their votes are 4 or more places apart' },
  { look: 'thin', label: 'Little to go on', meaning: 'one firm or none places it' },
]

export function HypeCycleView({ board, numbers, tallies, onOpenTheme }: {
  board: ThemeBoard
  numbers: Map<string, number>
  tallies: Map<string, ThemeTally>
  onOpenTheme: (id: string) => void
}) {
  const reference = board.hype_cycle_reference
  const reportTitle = (id: string) => reference.reports.find((r) => r.report_id === id)?.title ?? id
  const combined = isCombinedBoard(board)
  const firms = firmReports(reference)
  const readingsOf = new Map(firms.map(({ firm }) => [firm, reference.placements.filter((p) => joinReading(p, reference).firm === firm).length]))
  const looks = new Map<MarkerLook, number>()
  for (const t of board.themes) looks.set(markerLook(t, combined), (looks.get(markerLook(t, combined)) ?? 0) + 1)
  /** Under a theme's title in the list: its place in the phase and, on our own hype cycle, who is behind it. */
  const behind = (t: InvestorTheme): string => {
    const hype = t.hype_cycle
    if (hype.basis === 'gartner') return 'Gartner, as reported'
    if (hype.basis === 'inference') return combined ? 'our reading alone' : 'our reading'
    const n = firmsOf(themeReadings(t, reference)).length
    return `${n} ${n === 1 ? 'firm' : 'firms'} ${hype.agreement ? HYPE_AGREEMENT_SHORT[hype.agreement] : ''}`.trim()
  }

  return (
    <section className="hype" aria-labelledby="hype-title">
      <header className="hype__head">
        <h2 id="hype-title">All themes on the hype cycle</h2>
        {combined ? (
          <p>
            This is our own hype cycle, not Gartner’s. Each numbered marker is a theme from the left bar, placed at our best guess from what{' '}
            {firms.length} firms publish about how far a story has run, plus our own reading. It is a second way to look at the same themes: how far along
            the excitement is, not whether the theme is right. Select a marker to read the theme.
          </p>
        ) : (
          <p>
            Each numbered marker is a theme from the left bar, placed on the five phases of the Gartner hype cycle. It is a second way to look at the same themes:
            how far along the excitement is, not whether the theme is right. Select a marker to read the theme.
          </p>
        )}
      </header>

      {combined ? (
        <>
          <dl className="hype__facts">
            <div><dt>Firms read</dt><dd>{firms.length}</dd></div>
            <div><dt>Readings</dt><dd>{reference.placements.length}</dd></div>
            <div><dt>Themes placed</dt><dd>{board.themes.length}</dd></div>
          </dl>
          <ul className="hype__legend" aria-label="What the marks mean">
            {LOOKS.filter(({ look }) => looks.has(look)).map(({ look, label, meaning }) => (
              <li key={look}><span className={`hype__key hype__key--${look}`} aria-hidden /> <span><strong>{label}</strong>: {meaning} ({looks.get(look)} {looks.get(look) === 1 ? 'theme' : 'themes'})</span></li>
            ))}
            <li><span className="hype__rangekey" aria-hidden /> From the earliest to the latest vote on one theme: one vote per firm, plus ours. Point at a marker to see it on the curve; the list below shows it for every theme.</li>
          </ul>
        </>
      ) : (
        <ul className="hype__legend" aria-label="What the marks mean">
          <li><span className="hype__key hype__key--gartner" aria-hidden>1</span> Theme placed where Gartner’s chart puts that technology, as reported</li>
          <li><span className="hype__key hype__key--inference" aria-hidden>2</span> Theme placed by our own reading of the investor sources</li>
        </ul>
      )}

      <HypePlot board={board} numbers={numbers} tallies={tallies} onOpenTheme={onOpenTheme} lane />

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
                        <span className={`hype__key hype__key--${markerLook(t, combined)}`} aria-hidden>{numbers.get(t.theme_id)}</span>
                        <span>
                          <span className="hype__phasetitle">{t.title}</span>
                          {combined && <HypeRangeStrip hype={t.hype_cycle} />}
                          <span className="hype__phasemeta">{t.hype_cycle.position} · {behind(t)}</span>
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

      {combined ? (
        <>
          <h3 className="hype__sub">Where the readings come from</h3>
          <p className="hype__note">{reference.note}</p>
          <ul className="hype__firms" aria-label="The firms read, with how many readings each gave">
            {firms.map(({ firm }) => <li key={firm}>{firm} <span>{readingsOf.get(firm) ?? 0}</span></li>)}
          </ul>
          <details className="hype__fold">
            <summary>The {reference.reports.length} publications, and how each firm’s own scale is read</summary>
            <div className="treader__tablewrap">
              <table className="treader__companies hype__table">
                <thead>
                  <tr><th scope="col">Firm</th><th scope="col">Publication</th><th scope="col">What it is</th><th scope="col">How its scale lands on our curve</th></tr>
                </thead>
                <tbody>
                  {reference.reports.map((r) => (
                    <tr key={r.report_id}>
                      <th scope="row"><span className="treader__coname">{r.publisher}</span></th>
                      <td>
                        {r.url ? <a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a> : r.title}
                        <span className="hype__how">{formatLooseDate(r.published)} · {r.access === 'paywalled' ? 'for subscribers' : 'public'}</span>
                      </td>
                      <td>{r.kind ? HYPE_REPORT_KIND_LABEL[r.kind] : 'Not recorded'}</td>
                      <td>{r.scale_note ?? (r.kind === 'hype_cycle' ? 'Its own hype cycle: read where the firm drew it.' : 'Not recorded')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <details className="hype__fold">
            <summary>All {reference.placements.length} readings, in each firm’s own words</summary>
            <HypeReadingsTable readings={reference.placements.map((p) => joinReading(p, reference))} caption="Every firm reading on the board" />
          </details>
        </>
      ) : (
        <>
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
        </>
      )}
    </section>
  )
}
