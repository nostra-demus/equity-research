// The trusted list beside what the board actually read: who was read and who could not be. The counts are
// the page's first line, because they say how complete the board is. Why a source is on the list is its
// name's tooltip, and how the board was built waits in a fold: neither is printed on the page (ui/web/DESIGN.md
// §12, "No paragraph explains the page"). A source behind a paywall or a gate is listed and marked, and never
// quoted; one read in part, or only through somebody else's report, never wears the plain "Read".

import { factIsDue, lookedAtRows, READING_LABEL, SOURCE_STATUS_LABEL, type BoardCounts, type SourceGroup, type SourceRow, type SourceRowStatus } from '../../lib/themeDesk'
import { CompanySources } from './CompanySources'
import { SourceStatusTable } from './SourceStatusTable'
import { CONSENSUS_COUNTING_NOTE, countsTowardLabel, formatLooseDate, type ThemeBoard } from '../../../../shared/theme-board'

const STATUS_GLYPH: Record<SourceRowStatus, string> = { read: '✓', paywalled: '⊘', unreachable: '!', gated: '⊘', no_recent_outlook: '–', not_on_board: '–' }

function StatusPill({ row }: { row: SourceRow }) {
  const partly = row.reading === 'part' || row.reading === 'press'
  return (
    <span className={`tsources__status tsources__status--${partly ? 'part' : row.status}`}>
      <span aria-hidden>{partly ? '◐' : STATUS_GLYPH[row.status]}</span> {row.reading ? READING_LABEL[row.reading] : SOURCE_STATUS_LABEL[row.status]}
    </span>
  )
}

/** The newest document's date and the day somebody last looked, as far as the board records them. */
function datesOf(row: SourceRow): string[] {
  return [
    ...(row.newest ? [`newest ${formatLooseDate(row.newest)}`] : []),
    ...(row.checked ? [`checked ${formatLooseDate(row.checked)}`] : []),
    ...(row.last_read && row.last_read !== row.checked ? [`last read ${formatLooseDate(row.last_read)}`] : []),
  ]
}

export function ThemeSourcesView({ swarmId, board, groups, counts, refreshCommand }: {
  swarmId: string
  board: ThemeBoard
  groups: SourceGroup[]
  counts: BoardCounts
  refreshCommand: string | null
}) {
  const { refresh, watch } = board
  const facts: [string, number][] = [
    ['On the trusted list', counts.listed],
    ['Read in full', counts.read - counts.readInPart - counts.pressOnly],
    ['Read in part', counts.readInPart],
    ['From a press report', counts.pressOnly],
    ['Asks for terms or who you are', counts.gated],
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
        {refresh && <div><dt>Next refresh</dt><dd>{formatLooseDate(refresh.next_run)}</dd></div>}
        {refresh && <div><dt>Last search for new sources</dt><dd>{formatLooseDate(refresh.last_search)}</dd></div>}
      </dl>
      <details className="hype__fold tsources__method">
        <summary>How this board was built</summary>
        <p className="hype__note">{board.method}</p>
        {refreshCommand && <p className="hype__note">To rebuild it from the sources: <code>{refreshCommand}</code></p>}
      </details>

      <CompanySources swarmId={swarmId} title="Company data" />
      {watch && watch.sources.length > 0 && (
        <details className="hype__fold">
          <summary>Looked at, not added ({watch.sources.length})</summary>
          <SourceStatusTable rows={lookedAtRows(watch)} caption="Sources looked at and not added" />
        </details>
      )}
      {watch && watch.claims.length > 0 && (
        <details className="hype__fold">
          <summary>Possible new themes ({watch.claims.length})</summary>
          <div className="treader__tablewrap">
            <table className="treader__companies">
              <caption className="sr-only">Claims that are not yet a theme</caption>
              <thead><tr><th scope="col">Claim</th><th scope="col">Who says it</th><th scope="col">Still missing</th><th scope="col">Checked</th></tr></thead>
              <tbody>
                {watch.claims.map((c) => <tr key={c.claim}><th scope="row">{c.claim}</th><td>{c.sources.join(', ')}</td><td>{c.missing}</td><td>{formatLooseDate(c.checked)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {watch && watch.retired.length > 0 && (
        <details className="hype__fold">
          <summary>Themes taken off ({watch.retired.length})</summary>
          <ul className="hype__reports tsources__retired">{watch.retired.map((t) => <li key={t.theme_id}>{t.title} · {formatLooseDate(t.on)} · {t.reason}</li>)}</ul>
        </details>
      )}
      {board.facts && board.facts.length > 0 && (
        <details className="hype__fold">
          <summary>Facts the themes rest on ({board.facts.length})</summary>
          <div className="treader__tablewrap">
            <table className="treader__companies">
              <caption className="sr-only">Facts an event can change</caption>
              <thead><tr><th scope="col">Fact</th><th scope="col">Value</th><th scope="col">As of</th><th scope="col">Next event</th><th scope="col">Source</th></tr></thead>
              <tbody>
                {board.facts.map((f) => (
                  <tr key={f.fact_id}>
                    <th scope="row">{f.label}</th><td>{f.value}</td><td>{formatLooseDate(f.as_of)}</td>
                    <td>{formatLooseDate(f.next_event)}{factIsDue(f) && <span className="treader__tag treader__tag--due">Due a check</span>}</td>
                    <td><a href={f.url} target="_blank" rel="noreferrer">{f.source_name} ↗</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {groups.map((g) => (
        <section key={g.kind} className="tsources__group" aria-label={g.label}>
          <h3 title={countsTowardLabel(g.kind) ? undefined : CONSENSUS_COUNTING_NOTE[g.kind]}>{g.label} <span>{g.read} of {g.rows.length} read{g.notInFull > 0 && `, ${g.notInFull} not in full`}</span></h3>
          <ul className="tsources__rows">
            {g.rows.map((r) => (
              <li key={r.source_id} className="tsources__row">
                <div className="tsources__rowhead">
                  <span className="treader__sourcename" title={r.why_trusted || undefined}>{r.name}</span>
                  <StatusPill row={r} />
                  {r.themes > 0 && <span className="tsources__themes">in {r.themes} {r.themes === 1 ? 'theme' : 'themes'}</span>}
                  {datesOf(r).length > 0 && <span className="tsources__themes">{datesOf(r).join(' · ')}</span>}
                </div>
                {r.status_note && <p className="tsources__why tsources__why--note">{r.status_note}</p>}
                {r.documents.length > 0 && (
                  <details className="tsources__docs">
                    <summary>{r.documents.length} {r.documents.length === 1 ? 'document' : 'documents'}{r.status === 'read' && r.documents.every((d) => !d.gate) ? ' read' : ''}</summary>
                    <ul>
                      {r.documents.map((d) => (
                        <li key={d.doc_id}>
                          <a href={d.url} target="_blank" rel="noreferrer">{d.title} ↗</a>
                          <span> · {formatLooseDate(d.published)}{d.access === 'secondary' ? ` · as reported by ${d.via ?? 'a third party'}` : ''}{d.gate ? ' · not read, it asks first' : ''}{d.coverage === 'part' ? ` · read in part: ${d.coverage_note}` : ''}</span>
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
