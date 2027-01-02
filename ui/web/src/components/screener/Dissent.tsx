// Who sees a theme differently, and the risks its sources name (ui/web/DESIGN.md §10): near the top of an open theme, and
// for the whole board under "Minority views and risks". A dissent is never dressed up as more than it is: beside it stand its share
// of the votes and the words "Minority view", or, where it is not one, how it stands to those who agree. A risk is tagged
// as no forecast. Nothing is shown where no source disagrees and none names a risk.

import { LABEL_KIND, dissentWeight, viewTags, type Dissent, type SourceViews, type minorityViews } from '../../lib/themeDesk'
import { formatLooseDate, type InvestorTheme, type ThemeBoard, type ThemeTally } from '../../../../shared/theme-board'

/** How many who disagree an open theme shows. The rest are one click away, under "Who says what". */
const SHOWN = 3

function Said({ entry, board, themeId, tag }: { entry: SourceViews; board: ThemeBoard; themeId: string; tag?: string }) {
  return (
    <li>
      <b>{entry.source.name}</b>{tag && <span className="treader__tag">{tag}</span>}
      {entry.views.map(({ view, doc }, i) => (
        <p key={i}>
          {view.claim}
          {viewTags(view, doc, board, themeId).map((t) => <span key={t.text} className="treader__tag" title={t.title}>{t.text}</span>)}
          {doc && <> <a href={doc.url} target="_blank" rel="noreferrer" title={doc.title}>{formatLooseDate(doc.published)} ↗</a></>}
        </p>
      ))}
    </li>
  )
}
const NOT_COUNTED = 'Not counted'
export const MINORITY_TITLE = 'Minority views and risks'

/** The section of an open theme. `onAll` opens everybody who disagrees under "Who says what". */
export function DissentSection({ dissent: { disagree, notCounted, risks }, theme, board, tally, onAll }: { dissent: Dissent; theme: InvestorTheme; board: ThemeBoard; tally: ThemeTally; onAll: (click: { detail: number }) => void }) {
  return (
    <section id="treader-against" className={`treader__section treader__against${risks.length && (disagree.length || notCounted.length) ? ' treader__two' : ''}`}>
      {(disagree.length > 0 || notCounted.length > 0) && (
        <div>
          <h3>Who disagrees{disagree.length > 0 && <><span className="treader__tag">{tally.challenges} of {tally.votes} {tally.votes === 1 ? 'vote' : 'votes'}</span><span className="treader__tag" title={LABEL_KIND.note}>{dissentWeight(tally)}</span></>}</h3>
          <ul>
            {disagree.slice(0, SHOWN).map((e) => <Said key={e.source.source_id} entry={e} board={board} themeId={theme.theme_id} />)}
            {notCounted.map((e) => <Said key={e.source.source_id} entry={e} board={board} themeId={theme.theme_id} tag={NOT_COUNTED} />)}
          </ul>
          {disagree.length > SHOWN && <button type="button" className="treader__more" onClick={onAll}>Show all {disagree.length}</button>}
        </div>
      )}
      {risks.length > 0 && (
        <div>
          <h3>Risks they name</h3>
          <ul>{risks.map((e) => <Said key={e.source.source_id} entry={e} board={board} themeId={theme.theme_id} />)}</ul>
        </div>
      )}
    </section>
  )
}

/** Over the whole board: what only a few say, theme by theme, then what is no theme at all. */
export function MinorityView({ board, tallies, minority: { themes, claims }, onOpenTheme }: {
  board: ThemeBoard; tallies: Map<string, ThemeTally>; minority: NonNullable<ReturnType<typeof minorityViews>>; onOpenTheme: (id: string) => void
}) {
  const rows = (theme: InvestorTheme, { disagree, notCounted, risks }: Dissent) => {
    const tally = tallies.get(theme.theme_id)!
    return [
      ...disagree.map((e) => <Said key={e.source.source_id} entry={e} board={board} themeId={theme.theme_id} tag={`Disagrees, ${tally.challenges} of ${tally.votes} votes`} />),
      ...notCounted.map((e) => <Said key={e.source.source_id} entry={e} board={board} themeId={theme.theme_id} tag={`Disagrees, ${NOT_COUNTED.toLowerCase()}`} />),
      ...risks.map((e) => <Said key={`${e.source.source_id} risk`} entry={e} board={board} themeId={theme.theme_id} />),
    ]
  }
  return (
    <section className="tsources" aria-labelledby="minority-title">
      <header className="hype__head"><h2 id="minority-title">{MINORITY_TITLE}</h2></header>
      {claims.length > 0 && (
        <section className="treader__section treader__against" aria-label="Not a theme">
          <h3>Said by one or two, not a theme</h3>
          <ul>{claims.map((c) => <li key={c.claim}><b>{c.sources.join(', ')}</b><p title={c.missing}>{c.claim}</p></li>)}</ul>
        </section>
      )}
      {themes.map(({ theme, dissent }) => (
        <section key={theme.theme_id} className="treader__section treader__against" aria-label={theme.title}>
          <h3><button type="button" onClick={() => onOpenTheme(theme.theme_id)}>{theme.title} ▸</button></h3>
          <ul>{rows(theme, dissent)}</ul>
        </section>
      ))}
    </section>
  )
}
