// Every theme on one hype cycle (ui/web/DESIGN.md "Themes desk"). A second angle on the same board: how
// far along the excitement around a theme is — not whether the theme is right.
//
// What is drawn, and what each mark means (the drawing itself is HypePlot.tsx):
//   · numbered circle = a theme (the number is its place in the left bar). FILLED = the placement is copied
//     from Gartner's own chart, as a dated third party reports it. HOLLOW = our own reading of the investor
//     sources. Fill carries the difference, so it never rests on colour alone.
//   · the row under the curve names the technologies on Gartner's own latest charts, phase by phase.
// Nothing is gated behind hover: the tables below repeat every mark in words.

import { inPhaseOrder } from '../../lib/hypeCurve'
import {
  HYPE_PHASES, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate, type ThemeBoard, type ThemeTally,
} from '../../../../shared/theme-board'
import { HypePlot } from './HypePlot'

export function HypeCycleView({ board, numbers, tallies, onOpenTheme }: {
  board: ThemeBoard
  numbers: Map<string, number>
  tallies: Map<string, ThemeTally>
  onOpenTheme: (id: string) => void
}) {
  const reference = board.hype_cycle_reference
  const reportTitle = (id: string) => reference.reports.find((r) => r.report_id === id)?.title ?? id

  return (
    <section className="hype" aria-labelledby="hype-title">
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
