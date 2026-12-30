// The trusted list beside what the board actually read: who was read and who could not be. The counts are
// the page's first line, because they say how complete the board is. Why a source is on the list is its
// name's tooltip, and how the board was built waits in a fold: neither is printed on the page (ui/web/DESIGN.md
// §12, "No paragraph explains the page"). A source behind a paywall is listed and marked, and never quoted.

import { SOURCE_STATUS_LABEL, type BoardCounts, type SourceGroup, type SourceRowStatus } from '../../lib/themeDesk'
import { CONSENSUS_COUNTING_NOTE, countsTowardLabel, formatLooseDate, type ThemeBoard } from '../../../../shared/theme-board'

const STATUS_GLYPH: Record<SourceRowStatus, string> = { read: '✓', paywalled: '⊘', unreachable: '!', no_recent_outlook: '–', not_on_board: '–' }

export function ThemeSourcesView({ board, groups, counts, refreshCommand }: {
  board: ThemeBoard
  groups: SourceGroup[]
  counts: BoardCounts
  refreshCommand: string | null
}) {
  const facts: [string, number][] = [
    ['On the trusted list', counts.listed],
    [`Read for ${formatLooseDate(board.as_of)}`, counts.read],
    ['No recent outlook found', counts.noRecentOutlook],
    ['Behind a paywall', counts.paywalled],
    ['Could not be reached', counts.unreachable],
    ['Not read yet', counts.notOnBoard],
  ]
  return (
    <section className="tsources" aria-labelledby="tsources-title">
      <header className="hype__head">
        <h2 id="tsources-title">Sources we read</h2>
      </header>
      <dl className="hype__facts">
        {facts.filter(([, n], at) => at < 2 || n > 0).map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
      </dl>
      <details className="hype__fold tsources__method">
        <summary>How this board was built</summary>
        <p className="hype__note">{board.method}</p>
        {refreshCommand && <p className="hype__note">To rebuild it from the sources: <code>{refreshCommand}</code></p>}
      </details>

      {groups.map((g) => (
        <section key={g.kind} className="tsources__group" aria-label={g.label}>
          <h3 title={countsTowardLabel(g.kind) ? undefined : CONSENSUS_COUNTING_NOTE[g.kind]}>{g.label} <span>{g.read} of {g.rows.length} read</span></h3>
          <ul className="tsources__rows">
            {g.rows.map((r) => (
              <li key={r.source_id} className="tsources__row">
                <div className="tsources__rowhead">
                  <span className="treader__sourcename" title={r.why_trusted || undefined}>{r.name}</span>
                  <span className={`tsources__status tsources__status--${r.status}`}><span aria-hidden>{STATUS_GLYPH[r.status]}</span> {SOURCE_STATUS_LABEL[r.status]}</span>
                  {r.themes > 0 && <span className="tsources__themes">in {r.themes} {r.themes === 1 ? 'theme' : 'themes'}</span>}
                </div>
                {r.status_note && <p className="tsources__why tsources__why--note">{r.status_note}</p>}
                {r.documents.length > 0 && (
                  <details className="tsources__docs">
                    <summary>{r.documents.length} {r.documents.length === 1 ? 'document' : 'documents'} read</summary>
                    <ul>
                      {r.documents.map((d) => (
                        <li key={d.doc_id}>
                          <a href={d.url} target="_blank" rel="noreferrer">{d.title} ↗</a>
                          <span> · {formatLooseDate(d.published)}{d.access === 'secondary' ? ` · as reported by ${d.via ?? 'a third party'}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
