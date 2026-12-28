// The trusted list beside what the board actually read: who was read, who could not be, and why each is
// on the list. A source behind a paywall is listed and marked — it is never quoted (free material only).

import { SOURCE_STATUS_LABEL, type BoardCounts, type SourceGroup, type SourceRowStatus } from '../../lib/themeDesk'
import { formatLooseDate, isPublicMarketKind, type ThemeBoard } from '../../../../shared/theme-board'

const STATUS_GLYPH: Record<SourceRowStatus, string> = { read: '✓', paywalled: '⊘', unreachable: '!', no_recent_outlook: '–', not_on_board: '–' }

export function ThemeSourcesView({ board, groups, counts, refreshCommand }: {
  board: ThemeBoard
  groups: SourceGroup[]
  counts: BoardCounts
  refreshCommand: string | null
}) {
  const unread: string[] = []
  if (counts.noRecentOutlook) unread.push(`${counts.noRecentOutlook} had no recent outlook we could find`)
  if (counts.paywalled) unread.push(`${counts.paywalled} ${counts.paywalled === 1 ? 'sits' : 'sit'} behind a paywall`)
  if (counts.unreachable) unread.push(`${counts.unreachable} could not be reached`)
  if (counts.notOnBoard) unread.push(`${counts.notOnBoard} ${counts.notOnBoard === 1 ? 'has' : 'have'} not been read yet`)
  return (
    <section className="tsources" aria-labelledby="tsources-title">
      <header className="hype__head">
        <h2 id="tsources-title">Sources we read</h2>
        <p>
          {counts.listed} investors, banks and venture firms are on the trusted list. For the board dated {formatLooseDate(board.as_of)}, {counts.read} were read
          ({counts.publicMarketRead} public-market, {counts.ventureRead} venture capital){unread.length ? `; ${unread.join(', ')}` : ''}.
          Only free material is read. A source behind a paywall is listed and marked, never quoted.
        </p>
        <p className="treader__muted">{board.method}</p>
        {refreshCommand && <p className="treader__muted">To rebuild the board from the sources: <code>{refreshCommand}</code></p>}
      </header>

      {groups.map((g) => (
        <section key={g.kind} className="tsources__group" aria-label={g.label}>
          <h3>{g.label} <span>{g.read} of {g.rows.length} read</span></h3>
          {!isPublicMarketKind(g.kind) && (
            <p className="treader__note">Venture capital firms invest in private companies, not listed markets. Their views appear in each theme apart from the others and do not count toward a theme’s label.</p>
          )}
          <ul className="tsources__rows">
            {g.rows.map((r) => (
              <li key={r.source_id} className="tsources__row">
                <div className="tsources__rowhead">
                  <span className="treader__sourcename">{r.name}</span>
                  <span className={`tsources__status tsources__status--${r.status}`}><span aria-hidden>{STATUS_GLYPH[r.status]}</span> {SOURCE_STATUS_LABEL[r.status]}</span>
                  {r.themes > 0 && <span className="tsources__themes">in {r.themes} {r.themes === 1 ? 'theme' : 'themes'}</span>}
                </div>
                {r.why_trusted && <p className="tsources__why">{r.why_trusted}</p>}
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
