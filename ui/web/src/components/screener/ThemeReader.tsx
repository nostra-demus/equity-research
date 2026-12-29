// One theme, read top to bottom: what it says, who gains and who loses, the companies the sources name,
// who says what (with their own words and links), what would change it, and where it sits on the hype
// cycle. Everything on this page is copied from the published board — the reader adds no claim of its own.
// A row the sources did not state is tagged "Our inference", exactly as the board marks it.

import { useMemo, useState } from 'react'
import { useStore } from '../../lib/store'
import { HypePlot } from './HypePlot'
import { foldedCount, sectorsOnSide, sourceNames, stanceLine, STANCE_LABEL, viewsBySourceKind, type SectorGroup, type SourceViews, type ViewGroup } from '../../lib/themeDesk'
import {
  CATEGORY_LABEL, CONSENSUS_LABEL, CONSENSUS_MEANING, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate,
  type ClaimBasis, type CompanySide, type InvestorTheme, type ThemeBoard, type ThemeSource, type ThemeTally, type ViewStance,
} from '../../../../shared/theme-board'

/** How many sources a group shows before the reader asks for the rest. Dissent sorts first, so the fold
 *  only ever tucks away sources that agree with the ones already on screen. */
const GROUP_FOLD = 4

const SECTIONS = [
  { id: 'changing', label: 'What is changing' },
  { id: 'sectors', label: 'Who gains, who loses' },
  { id: 'companies', label: 'Companies named' },
  { id: 'views', label: 'Who says what' },
  { id: 'triggers', label: 'What would change it' },
  { id: 'hype', label: 'Hype cycle' },
] as const

const STANCE_GLYPH: Record<ViewStance, string> = { supports: '✓', challenges: '✕', mixed: '≈' }
const COMPANY_SIDE_LABEL: Record<CompanySide, string> = { beneficiary: 'Gains', harmed: 'Loses', mixed: 'Mixed' }
const COMPANY_SIDE_GLYPH: Record<CompanySide, string> = { beneficiary: '▲', harmed: '▼', mixed: '◆' }

function StanceTag({ stance }: { stance: ViewStance }) {
  return <span className={`treader__stance treader__stance--${stance}`}><span aria-hidden>{STANCE_GLYPH[stance]}</span> {STANCE_LABEL[stance]}</span>
}

/** Who a row rests on: the sources by name, or the engine's own reasoning — said plainly either way. */
function Basis({ basis, refs, sources }: { basis: ClaimBasis; refs: readonly string[]; sources: readonly ThemeSource[] }) {
  const names = sourceNames(refs, sources)
  if (basis === 'inference') {
    return (
      <p className="treader__basis">
        <span className="treader__inference">Our inference</span>
        {names.length > 0 && <> building on {names.join(', ')}</>}
      </p>
    )
  }
  return <p className="treader__basis">Said by {names.length ? names.join(', ') : 'the sources cited below'}</p>
}

function SectorColumn({ side, groups, sources }: { side: 'beneficiary' | 'harmed'; groups: SectorGroup[]; sources: readonly ThemeSource[] }) {
  const gains = side === 'beneficiary'
  return (
    <div className={`treader__side treader__side--${side}`}>
      <h4><span aria-hidden>{gains ? '▲' : '▼'}</span> {gains ? 'Likely to gain' : 'Likely to lose'}</h4>
      {groups.length === 0 && <p className="treader__muted">The board names no sub-sector on this side.</p>}
      {groups.map((g) => (
        <div key={g.sector} className="treader__sector">
          <h5>{g.sector}</h5>
          <ul>
            {g.rows.map((row, i) => (
              <li key={i}>
                <div className="treader__sub">{row.sub_sector}</div>
                <p>{row.mechanism}</p>
                <Basis basis={row.basis} refs={row.source_refs} sources={sources} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function SourceCard({ entry }: { entry: SourceViews }) {
  return (
    <li className="treader__source">
      <div className="treader__sourcehead">
        <span className="treader__sourcename">{entry.source.name}</span>
        <StanceTag stance={entry.stance} />
      </div>
      {entry.views.map(({ view, doc }, i) => (
        <div key={i} className="treader__view">
          <p className="treader__claim">
            {view.stance !== entry.stance && <><StanceTag stance={view.stance} />{' '}</>}
            {view.claim}
          </p>
          {view.quote && (
            <blockquote>
              “{view.quote}”
              {view.speaker && <>{' '}<cite>{view.speaker}</cite></>}
            </blockquote>
          )}
          {doc && (
            <p className="treader__doc">
              <a href={doc.url} target="_blank" rel="noreferrer">{doc.title} ↗</a>
              <span> · {formatLooseDate(doc.published)}</span>
              {doc.access === 'secondary' && <span> · as reported by {doc.via ?? 'a third party'}</span>}
              {view.locator && <span> · {view.locator}</span>}
            </p>
          )}
        </div>
      ))}
    </li>
  )
}

function ViewGroupBlock({ group, filter }: { group: ViewGroup; filter: 'all' | ViewStance }) {
  const [open, setOpen] = useState(false)
  const members = filter === 'all' ? group.sources : group.sources.filter((s) => s.stance === filter)
  if (!members.length) return null
  // A stance filter is the reader asking for a specific set — never fold it. Unfiltered, the fold keeps
  // every source that disagrees or is in two minds (they are listed first) and tucks away only agreement.
  const keep = foldedCount(members, GROUP_FOLD)
  const foldable = filter === 'all' && members.length > keep
  const shown = foldable && !open ? members.slice(0, keep) : members
  return (
    <div className="treader__group">
      <h4>
        {group.label}
        <span className="treader__groupmeta">{group.sources.length} {group.sources.length === 1 ? 'source' : 'sources'} · {stanceLine(group)}</span>
      </h4>
      {!group.countsTowardLabel && (
        <p className="treader__note">Venture capital firms invest in private companies, not listed markets. Their views are shown here apart from the others and do not count toward this theme's label.</p>
      )}
      <ul className="treader__sources">{shown.map((entry) => <SourceCard key={entry.source.source_id} entry={entry} />)}</ul>
      {foldable && (
        <button type="button" className="treader__more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Show fewer' : `Show all ${members.length} sources`}
        </button>
      )}
    </div>
  )
}

export function ThemeReader({ board, theme, number, tally, numbers, tallies, previous, next, onOpenTheme, onOpenHype, onOpenSources }: {
  board: ThemeBoard
  theme: InvestorTheme
  number: number
  tally: ThemeTally
  /** Every theme's number and source tally, for the hype cycle drawing, which shows all of them. */
  numbers: Map<string, number>
  tallies: Map<string, ThemeTally>
  previous: InvestorTheme | null
  next: InvestorTheme | null
  onOpenTheme: (id: string) => void
  onOpenHype: () => void
  onOpenSources: () => void
}) {
  const groups = useMemo(() => viewsBySourceKind(theme, board.sources), [theme, board.sources])
  const gains = useMemo(() => sectorsOnSide(theme, 'beneficiary'), [theme])
  const loses = useMemo(() => sectorsOnSide(theme, 'harmed'), [theme])
  const [filter, setFilter] = useState<'all' | ViewStance>('all')

  // "Open research" appears only for a company whose ticker is already in the research pool. The research
  // swarm is found by its declared unit (a ticker), never by name.
  const pool = useStore((s) => s.tickers)
  const researchSwarm = useStore((s) => s.swarms.filter((x) => x.unit === 'ticker').sort((a, b) => a.order - b.order)[0]?.id ?? null)
  const activeSwarm = useStore((s) => s.activeSwarm)
  const switchSwarm = useStore((s) => s.switchSwarm)
  const inPool = useMemo(() => new Set(pool.filter((t) => t.valid && (t.hasAnyData || t.latestRun)).map((t) => t.ticker.toUpperCase())), [pool])
  const canOpenResearch = researchSwarm !== null && researchSwarm !== activeSwarm

  const hype = theme.hype_cycle
  const others = board.themes.length - 1 // the themes drawn beside this one on the hype cycle
  const placement = hype.gartner_ref ? board.hype_cycle_reference.placements.find((p) => p.technology_id === hype.gartner_ref) ?? null : null
  const jump = (id: string) => document.getElementById(`treader-${id}`)?.scrollIntoView({ block: 'start' })

  const filters: { id: 'all' | ViewStance; label: string; n: number }[] = [
    { id: 'all', label: 'Everyone', n: tally.sources },
    { id: 'supports', label: 'Agree', n: tally.supports },
    { id: 'challenges', label: 'Disagree', n: tally.challenges },
    { id: 'mixed', label: 'In two minds', n: tally.mixed },
  ]

  return (
    <article className="treader" aria-labelledby="treader-title">
      <header className="treader__head">
        <p className="treader__eyebrow">Theme {number} of {board.themes.length} · {CATEGORY_LABEL[theme.category]}</p>
        <h2 id="treader-title">{theme.title}</h2>
        <p className="treader__summary">{theme.summary}</p>
        <dl className="treader__facts">
          <div>
            <dt>How widely held</dt>
            <dd><span className={`tdesk__label tdesk__label--${theme.consensus}`}>{CONSENSUS_LABEL[theme.consensus]}</span> {CONSENSUS_MEANING[theme.consensus]}</dd>
          </div>
          <div>
            <dt>Who we read on it</dt>
            <dd>
              {tally.sources} {tally.sources === 1 ? 'source' : 'sources'}: {tally.publicMarket} public-market{tally.venture ? `, ${tally.venture} venture capital` : ''}.
              {' '}{stanceLine(tally)}.
            </dd>
          </div>
          <div>
            <dt>On the hype cycle</dt>
            <dd>{HYPE_PHASE_LABEL[hype.phase]}, {hype.position} in the phase ({hype.basis === 'gartner' ? 'copied from Gartner’s chart, as reported' : 'our own reading'}).</dd>
          </div>
        </dl>
      </header>

      <nav className="treader__jump" aria-label="Sections of this theme">
        {SECTIONS.map((s) => <button key={s.id} type="button" onClick={() => jump(s.id)}>{s.label}</button>)}
      </nav>

      <section id="treader-changing" className="treader__section treader__two">
        <div>
          <h3>What is changing</h3>
          <p>{theme.what_is_changing}</p>
        </div>
        <div>
          <h3>Why now</h3>
          <p>{theme.why_now}</p>
        </div>
      </section>

      <section id="treader-sectors" className="treader__section">
        <h3>Who gains and who loses</h3>
        <p className="treader__lede">Sectors and sub-sectors, if the theme plays out the way these sources describe. The same industry can sit on both sides when the sources disagree about it.</p>
        <div className="treader__sides">
          <SectorColumn side="beneficiary" groups={gains} sources={board.sources} />
          <SectorColumn side="harmed" groups={loses} sources={board.sources} />
        </div>
      </section>

      <section id="treader-companies" className="treader__section">
        <h3>Companies the sources name</h3>
        {theme.companies.length === 0 ? (
          <p className="treader__muted">None of the sources read names a company for this theme. The board lists a company only when a source names it.</p>
        ) : (
          <>
            <p className="treader__lede">Only companies a source named, with that source’s reason. This is not a screen and not a recommendation.</p>
            <div className="treader__tablewrap">
              <table className="treader__companies">
                <thead>
                  <tr><th scope="col">Company</th><th scope="col">Side</th><th scope="col">Why the source names it</th><th scope="col">Named by</th></tr>
                </thead>
                <tbody>
                  {theme.companies.map((c, i) => {
                    const ticker = c.ticker?.toUpperCase() ?? null
                    return (
                      <tr key={`${c.name}-${i}`}>
                        <th scope="row">
                          <span className="treader__coname">{c.name}</span>
                          {c.ticker && <span className="treader__ticker">{c.ticker}{c.exchange ? ` · ${c.exchange}` : ''}</span>}
                          {canOpenResearch && ticker && inPool.has(ticker) && (
                            <button type="button" className="treader__research" title={`Open the research workspace for the ticker ${ticker}`}
                              onClick={() => switchSwarm(researchSwarm!, { payloadTicker: ticker, landTicker: ticker })}>
                              Open research on {ticker} ▸
                            </button>
                          )}
                        </th>
                        <td><span className={`treader__coside treader__coside--${c.side}`}><span aria-hidden>{COMPANY_SIDE_GLYPH[c.side]}</span> {COMPANY_SIDE_LABEL[c.side]}</span></td>
                        <td>{c.note}</td>
                        <td>{sourceNames(c.source_refs, board.sources).join(', ')}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section id="treader-views" className="treader__section">
        <h3>Who says what</h3>
        <p className="treader__lede">Each source’s own claim, with a short word-for-word quote where one was taken, the document and its date. Sources that disagree are listed first in each group.</p>
        <div className="treader__filters" role="group" aria-label="Show sources by stance">
          {filters.filter((f) => f.id === 'all' || f.n > 0).map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label} <span>{f.n}</span></button>
          ))}
        </div>
        {groups.map((g) => <ViewGroupBlock key={g.kind} group={g} filter={filter} />)}
      </section>

      <section id="treader-triggers" className="treader__section">
        <h3>What would change it</h3>
        <ul className="treader__triggers">
          {theme.what_would_change_it.map((t, i) => (
            <li key={i}>
              <p>{t.trigger}</p>
              <Basis basis={t.basis} refs={t.source_refs} sources={board.sources} />
            </li>
          ))}
        </ul>
      </section>

      <section id="treader-hype" className="treader__section">
        <h3>Where it sits on the hype cycle</h3>
        <p><strong>{HYPE_PHASE_LABEL[hype.phase]}</strong>, {hype.position} in the phase.</p>
        <div className="treader__hypeplot">
          <ul className="hype__legend" aria-label="How to read the markers">
            <li><span className="hype__key hype__key--current" aria-hidden>{number}</span> This theme</li>
            {others > 0 && (
              <li><span className="hype__key hype__key--other" aria-hidden>n</span> {others === 1 ? 'The other theme. Select it to open it.' : `The other ${others} themes. Select one to open it.`}</li>
            )}
          </ul>
          <HypePlot board={board} numbers={numbers} tallies={tallies} onOpenTheme={onOpenTheme} currentId={theme.theme_id} />
        </div>
        {hype.basis === 'gartner' && placement ? (
          <p className="treader__basis">
            Copied from where Gartner’s chart puts “{placement.technology}” (time to plateau: {TIME_TO_PLATEAU_LABEL[placement.time_to_plateau]}), as reported by{' '}
            <a href={placement.url} target="_blank" rel="noreferrer">{placement.source_name} ↗</a> on {formatLooseDate(placement.published)}. Gartner’s charts are for subscribers, so this was not read from Gartner directly and is unverified.
          </p>
        ) : (
          <p className="treader__basis">
            <span className="treader__inference">Our inference</span> from the investor sources. Gartner does not chart this theme itself.
            {placement && <> The nearest technology on Gartner’s charts is “{placement.technology}” ({HYPE_PHASE_LABEL[placement.phase].toLowerCase()}, as reported by {placement.source_name}).</>}
          </p>
        )}
        <p>{hype.rationale}</p>
        <button type="button" className="treader__more" onClick={onOpenHype}>See all themes on the hype cycle ▸</button>
      </section>

      <footer className="treader__foot">
        <div className="treader__pager">
          {previous ? <button type="button" onClick={() => onOpenTheme(previous.theme_id)}><span aria-hidden>←</span> {previous.title}</button> : <span />}
          {next ? <button type="button" onClick={() => onOpenTheme(next.theme_id)}>{next.title} <span aria-hidden>→</span></button> : <span />}
        </div>
        <p className="treader__muted">
          First seen {formatLooseDate(theme.first_seen)} · updated {formatLooseDate(theme.updated)}. This page repeats what the named sources published. It is not the engine’s forecast and not a recommendation.{' '}
          <button type="button" className="tdesk__inline" onClick={onOpenSources}>See every source we read</button>
        </p>
      </footer>
    </article>
  )
}
