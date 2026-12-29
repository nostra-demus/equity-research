// One theme, read top to bottom: what it says, who gains and who loses, the companies the sources name,
// who says what (with their own words and links), and the board's second angle on it: its place on the hype
// cycle, or where forecasters put the price. Everything on this page is copied from the published board — the
// reader adds no claim of its own. A row the sources did not state is tagged "Our inference", exactly as the board marks it.
// The board also records what would change each theme (`what_would_change_it`). The page does not show it:
// the owner asked for that section to be taken off (2026-12-29). The data is still gathered and checked.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../lib/store'
import { HypePlot } from './HypePlot'
import { HypeRangeStrip, HypeReadingsTable } from './HypeReadings'
import { AgreementBar, AgreementCounts } from './AgreementBar'
import { SizeProof } from './LeadingCompanies'
import { PriceOutlookSection } from './PriceOutlook'
import { COMPANY_SIDE_GLYPH, COMPANY_SIDE_LABEL, SectorMap } from './SectorMap'
import { companyRowIndex, mapRowKey } from '../../lib/sectorMap'
import { changeWords, formatPrice, middleOf, priceCalls } from '../../lib/priceOutlook'
import { clickGlide, countingNotes, foldedCount, sourceMix, sourceNames, stanceLine, STANCE_LABEL, viewsBySourceKind, type SourceViews, type ViewGroup } from '../../lib/themeDesk'
import { HYPE_AGREEMENT_LABEL, HYPE_AGREEMENT_MEANING, isCombinedBoard, placeBasisWords, rangeWidth, rangeWords, readingsCountWords, themeReadings } from '../../lib/hypeReadings'
import {
  CATEGORY_LABEL, KEPT_APART_NOTE, CONSENSUS_LABEL, CONSENSUS_MEANING, HYPE_PHASE_LABEL, TIME_TO_PLATEAU_LABEL, formatLooseDate, withHypeCycle,
  type InvestorTheme, type ThemeBoard, type ThemeTally, type ViewStance,
} from '../../../../shared/theme-board'

/** How many sources a group shows before the reader asks for the rest. Dissent sorts first, so the fold
 *  only ever tucks away sources that agree with the ones already on screen. */
const GROUP_FOLD = 4

const SECTIONS = [
  { id: 'changing', label: 'What is changing' },
  { id: 'prices', label: 'Price forecasts' },
  { id: 'sectors', label: 'Who gains, who loses' },
  { id: 'companies', label: 'Companies named' },
  { id: 'views', label: 'Who says what' },
  { id: 'hype', label: 'Hype cycle' },
] as const

const STANCE_GLYPH: Record<ViewStance, string> = { supports: '✓', challenges: '✕', mixed: '≈' }

function StanceTag({ stance }: { stance: ViewStance }) {
  return <span className={`treader__stance treader__stance--${stance}`}><span aria-hidden>{STANCE_GLYPH[stance]}</span> {STANCE_LABEL[stance]}</span>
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
        <p className="treader__note">{KEPT_APART_NOTE[group.kind]} Their views are shown here apart from the others. They cannot lift this theme’s label, but one that disagrees or is in two minds counts against it.</p>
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

export function ThemeReader({ board, theme, number, tally, numbers, tallies, previous, next, onOpenTheme, onOpenHype, onOpenPrices, onOpenSources }: {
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
  onOpenPrices: () => void
  onOpenSources: () => void
}) {
  const groups = useMemo(() => viewsBySourceKind(theme, board.sources), [theme, board.sources])
  // The map and the companies table point at each other: a company's chip on the map shows its row in the
  // table, and a company's sector in the table shows its row on the map. `at` makes a repeat click count.
  const [mapTarget, setMapTarget] = useState<{ key: string; at: number; behavior: ScrollBehavior } | null>(null)
  const [companyTarget, setCompanyTarget] = useState<{ index: number; at: number; behavior: ScrollBehavior } | null>(null)
  const companiesRef = useRef<HTMLTableSectionElement>(null)
  useEffect(() => {
    if (!companyTarget) return
    companiesRef.current?.querySelector(`[data-company="${companyTarget.index}"]`)?.scrollIntoView({ block: 'center', behavior: companyTarget.behavior })
  }, [companyTarget])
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
  const hypeBoard = useMemo(() => withHypeCycle(board), [board])
  const placement = hypeBoard && hype?.gartner_ref ? hypeBoard.hype_cycle_reference.placements.find((p) => p.technology_id === hype.gartner_ref) ?? null : null
  // The second angle and the kind of company list follow the board: what it does not carry is not shown.
  const prices = theme.price_outlook ?? []
  const leading = theme.companies.some((c) => c.proof_of_scale)
  const sections = SECTIONS.filter((s) => (s.id === 'hype' ? hype : s.id === 'prices' ? prices.length > 0 : true))
  // Our own hype cycle: the firms' readings behind this theme's place. Empty for any other kind of place.
  const combinedBoard = !!hypeBoard && isCombinedBoard(hypeBoard)
  const readings = hypeBoard && hype?.basis === 'combined' ? themeReadings({ hype_cycle: hype }, hypeBoard.hype_cycle_reference) : []
  const jump = (id: string, behavior: ScrollBehavior) => document.getElementById(`treader-${id}`)?.scrollIntoView({ block: 'start', behavior })

  const filters: { id: 'all' | ViewStance; label: string; n: number }[] = [
    { id: 'all', label: 'Everyone', n: tally.sources },
    { id: 'supports', label: 'Agree', n: tally.supports },
    { id: 'mixed', label: 'In two minds', n: tally.mixed },
    { id: 'challenges', label: 'Disagree', n: tally.challenges },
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
            <dd className="treader__held">
              <span className="treader__heldtop">
                <span className={`tdesk__label tdesk__label--${theme.consensus}`}>{CONSENSUS_LABEL[theme.consensus]}</span>
                <AgreementBar tally={tally} size="full" />
              </span>
              <AgreementCounts tally={tally} />
              <span className="treader__heldwhy">{CONSENSUS_MEANING[theme.consensus]} {countingNotes(tally.apart)}</span>
            </dd>
          </div>
          <div>
            <dt>Who we read on it</dt>
            <dd>
              {tally.sources} {tally.sources === 1 ? 'source' : 'sources'}: {sourceMix(tally.counted, tally.apart, board.sources)}.
            </dd>
          </div>
          {hype && hypeBoard && (
            <div>
              <dt>On the hype cycle</dt>
              {hype.basis === 'combined' ? (
                <dd className="treader__hypecard">
                  <span>{HYPE_PHASE_LABEL[hype.phase]}, {hype.position} in the phase.</span>
                  <HypeRangeStrip hype={hype} />
                  <span className="treader__heldwhy">{placeBasisWords({ hype_cycle: hype }, hypeBoard)}.</span>
                </dd>
              ) : (
                <dd>{HYPE_PHASE_LABEL[hype.phase]}, {hype.position} in the phase ({hype.basis === 'gartner' ? 'copied from Gartner’s chart, as reported' : combinedBoard ? 'our own reading alone: no firm places it' : 'our own reading'}).</dd>
              )}
            </div>
          )}
          {prices.length > 0 && (
            <div>
              <dt>Middle price forecast</dt>
              {prices.map((p) => {
                const middle = middleOf(priceCalls(p).map((c) => c.value))
                return <dd key={p.commodity}>{p.commodity}: <b>{formatPrice(middle, p.unit)}</b>, {changeWords(middle / p.latest.value - 1)} the latest price</dd>
              })}
            </div>
          )}
        </dl>
      </header>

      <nav className="treader__jump" aria-label="Sections of this theme">
        {sections.map((s) => <button key={s.id} type="button" onClick={(e) => jump(s.id, clickGlide(e))}>{s.id === 'companies' && leading ? 'Leading companies' : s.label}</button>)}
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

      {prices.length > 0 && (
        <section id="treader-prices" className="treader__section">
          <h3>Where forecasters put the price</h3>
          <p className="treader__lede">Each forecaster’s own number beside the latest price. The names link to the document each number comes from.</p>
          <PriceOutlookSection prices={prices} sources={board.sources} />
          <button type="button" className="treader__more" onClick={onOpenPrices}>See every price on one chart ▸</button>
        </section>
      )}

      <section id="treader-sectors" className="treader__section">
        <h3>Who gains and who loses</h3>
        <p className="treader__lede">Sectors and their industries, if the theme plays out the way these sources describe. Losers are left of the centre line and gainers right of it. A longer bar means more sources say it; it does not mean a larger effect. Select a row to read why.</p>
        <SectorMap
          theme={theme} sources={board.sources} target={mapTarget} companyKey={leading ? 'One of the largest companies, or one a source names' : undefined}
          onOpenCompany={(index, behavior) => { setMapTarget(null); setCompanyTarget({ index, at: Date.now(), behavior }) }}
        />
      </section>

      <section id="treader-companies" className="treader__section">
        <h3>{leading ? 'Leading companies' : 'Companies the sources name'}</h3>
        {theme.companies.length === 0 ? (
          <p className="treader__muted">None of the sources read names a company for this theme. The board lists a company only when a source names it.</p>
        ) : (
          <>
            <p className="treader__lede">{leading
              ? 'The largest listed companies in these industries, each with a page that shows its size, and any company a source names. Not a ranking and not a recommendation.'
              : 'Only companies a source named, with that source’s reason. This is not a screen and not a recommendation. The sector is our own filing under the standard industry groups (GICS), not the source’s words. Where the map above has the company’s industry, the link under the sector goes to that row.'}</p>
            <div className="treader__tablewrap">
              <table className="treader__companies">
                <thead>
                  <tr>{(leading ? ['Company', 'Side', 'Why', 'How big'] : ['Company', 'Sector', 'Side', 'Why the source names it', 'Named by']).map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                </thead>
                <tbody ref={companiesRef}>
                  {theme.companies.map((c, i) => {
                    const ticker = c.ticker?.toUpperCase() ?? null
                    const rowIndex = companyRowIndex(theme, c)
                    const industry = rowIndex >= 0 && (
                      <button
                        type="button" className="treader__cosub" title="Show this industry on the map above"
                        onClick={(e) => { setCompanyTarget(null); setMapTarget({ key: mapRowKey(rowIndex), at: Date.now(), behavior: clickGlide(e) }) }}
                      >
                        <span aria-hidden>↑</span> {c.sub_sector}
                      </button>
                    )
                    const side = <span className={`treader__coside treader__coside--${c.side}`}><span aria-hidden>{COMPANY_SIDE_GLYPH[c.side]}</span> {COMPANY_SIDE_LABEL[c.side]}</span>
                    const namedBy = sourceNames(c.source_refs, board.sources).join(', ')
                    return (
                      <tr key={`${c.name}-${i}`} data-company={i} className={companyTarget?.index === i ? 'treader__corow--target' : undefined}>
                        <th scope="row">
                          <span className="treader__coname">{c.name}</span>
                          {c.ticker && <span className="treader__ticker">{c.ticker}{c.exchange ? ` · ${c.exchange}` : ''}</span>}
                          {c.country && <span className="treader__ticker">{c.country}</span>}
                          {canOpenResearch && ticker && inPool.has(ticker) && (
                            <button type="button" className="treader__research" title={`Open the research workspace for the ticker ${ticker}`}
                              onClick={() => switchSwarm(researchSwarm!, { payloadTicker: ticker, landTicker: ticker })}>
                              Open research on {ticker} ▸
                            </button>
                          )}
                        </th>
                        {leading ? (
                          <>
                            <td>{side}{industry}</td>
                            <td>{c.note} {namedBy ? <span className="treader__muted">Named by {namedBy}.</span> : <span className="treader__inference">Our inference</span>}</td>
                            <td><SizeProof proof={c.proof_of_scale} /></td>
                          </>
                        ) : (
                          <>
                            <td className="treader__cosector">
                              {c.sector ? <span className="treader__cosectorname">{c.sector}</span> : <span className="treader__muted">Not filed</span>}
                              {industry}
                            </td>
                            <td>{side}</td>
                            <td>{c.note}</td>
                            <td>{namedBy}</td>
                          </>
                        )}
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

      {hype && hypeBoard && <section id="treader-hype" className="treader__section">
        <h3>Where it sits on the hype cycle</h3>
        <p>
          <strong>{HYPE_PHASE_LABEL[hype.phase]}</strong>, {hype.position} in the phase.
          {hype.basis === 'combined' && hype.agreement && <> <span className={`hype__agree hype__agree--${hype.agreement}`}>{HYPE_AGREEMENT_LABEL[hype.agreement]}</span></>}
        </p>
        <div className="treader__hypeplot">
          <ul className="hype__legend" aria-label="How to read the markers">
            <li><span className="hype__key hype__key--current" aria-hidden>{number}</span> This theme{hype.basis === 'combined' ? ', at our best guess' : ''}</li>
            {hype.range && rangeWidth(hype.range) > 0 && <li><span className="hype__rangekey" aria-hidden /> From the earliest to the latest vote</li>}
            {others > 0 && (
              <li><span className="hype__key hype__key--other" aria-hidden>n</span> {others === 1 ? 'The other theme. Select it to open it.' : `The other ${others} themes. Select one to open it.`}</li>
            )}
          </ul>
          <HypePlot board={hypeBoard} numbers={numbers} tallies={tallies} onOpenTheme={onOpenTheme} currentId={theme.theme_id} lane={hype.basis === 'combined'} />
        </div>
        {hype.basis === 'combined' ? (
          <>
            <p className="treader__basis">
              Our own best guess, not Gartner’s chart: worked out from {readingsCountWords(readings)} and our own reading.
              {hype.range && <> {rangeWidth(hype.range) === 0 ? `Every vote lands on the same place: ${rangeWords(hype.range)}.` : `The votes run from ${rangeWords(hype.range)}.`}</>}
              {hype.agreement && <> {HYPE_AGREEMENT_MEANING[hype.agreement]}</>}
            </p>
            <HypeReadingsTable readings={readings} own={hype.own_reading} caption={`What each firm said about theme ${number}`} />
            <p className="hype__rule">
              One vote per firm. A firm with several readings votes with its middle one, so a reading can sit outside the range. A firm that drew the theme on
              its own hype-cycle chart counts twice. The place is where half the votes are reached, never an average.
            </p>
          </>
        ) : hype.basis === 'gartner' && placement ? (
          <p className="treader__basis">
            Copied from where Gartner’s chart puts “{placement.technology}” (time to plateau: {TIME_TO_PLATEAU_LABEL[placement.time_to_plateau]}), as reported by{' '}
            <a href={placement.url} target="_blank" rel="noreferrer">{placement.source_name} ↗</a> on {formatLooseDate(placement.published)}. Gartner’s charts are for subscribers, so this was not read from Gartner directly and is unverified.
          </p>
        ) : (
          <p className="treader__basis">
            <span className="treader__inference">Our inference</span> from the investor sources. {combinedBoard ? 'None of the firms we read places this theme.' : 'Gartner does not chart this theme itself.'}
            {placement && <> The nearest technology on Gartner’s charts is “{placement.technology}” ({HYPE_PHASE_LABEL[placement.phase].toLowerCase()}, as reported by {placement.source_name}).</>}
          </p>
        )}
        <p>{hype.rationale}</p>
        <button type="button" className="treader__more" onClick={onOpenHype}>See all themes on the hype cycle ▸</button>
      </section>}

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
