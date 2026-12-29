// The largest listed companies behind the board's themes, all in one place (ui/web/DESIGN.md "Themes desk"):
// kind of goods, then industry, then company, each with the page that shows its size and every theme that helps
// or hurts it. Not a ranking and not a recommendation. A company nobody named carries our own reading of its
// side, and the theme it opens says so.

import { useMemo, useState } from 'react'
import { companyGroups, companyReach, type LeadingCompany } from '../../lib/leadingCompanies'
import { formatLooseDate, type ThemeBoard, type ThemeCategory } from '../../../../shared/theme-board'
import { COMPANY_SIDE_GLYPH, COMPANY_SIDE_LABEL } from './SectorMap'

export function LeadingCompanies({ board, onOpenTheme }: { board: ThemeBoard; onOpenTheme: (id: string) => void }) {
  const groups = useMemo(() => companyGroups(board), [board])
  const reach = useMemo(() => companyReach(board), [board])
  const [only, setOnly] = useState<ThemeCategory | null>(null)
  const shown = only ? groups.filter((g) => g.category === only) : groups

  return (
    <article className="treader" aria-labelledby="leaders-title">
      <header className="treader__head">
        <p className="treader__eyebrow">All themes</p>
        <h2 id="leaders-title">Leading companies worldwide</h2>
        <p className="treader__summary">{reach.companies} listed companies in {reach.countries} countries: the largest we could prove in each industry, and any a source names. The tags show which themes help or hurt each one. Select a tag to read why.</p>
        <div className="treader__filters" role="group" aria-label="Show companies by kind of goods">
          <button type="button" aria-pressed={only === null} onClick={() => setOnly(null)}>All <span>{reach.companies}</span></button>
          {groups.map((g) => (
            <button key={g.category} type="button" aria-pressed={only === g.category} onClick={() => setOnly(g.category)}>{g.label} <span>{g.companies}</span></button>
          ))}
        </div>
      </header>
      {shown.map((g) => (
        <section key={g.category} className="treader__section" aria-label={g.label}>
          <h3>{g.label}</h3>
          <div className="treader__tablewrap">
            <table className="treader__companies leaders__table">
              <thead><tr><th scope="col">Company</th><th scope="col">Country</th><th scope="col">How big</th><th scope="col">Themes</th></tr></thead>
              {g.industries.map((industry) => (
                <tbody key={industry.name}>
                  <tr><th scope="colgroup" colSpan={4} className="leaders__industry">{industry.name}</th></tr>
                  {industry.companies.map((c) => <Row key={c.name} company={c} onOpenTheme={onOpenTheme} />)}
                </tbody>
              ))}
            </table>
          </div>
        </section>
      ))}
    </article>
  )
}

function Row({ company: c, onOpenTheme }: { company: LeadingCompany; onOpenTheme: (id: string) => void }) {
  return (
    <tr>
      <th scope="row">
        <span className="treader__coname">{c.name}</span>
        {c.ticker && <span className="treader__ticker">{c.ticker}{c.exchange ? ` · ${c.exchange}` : ''}</span>}
      </th>
      <td>{c.country ?? <span className="treader__muted">Not stated</span>}</td>
      <td><SizeProof proof={c.proof} /></td>
      <td>
        <ul className="leaders__themes">
          {c.themes.map(({ theme, side }) => (
            <li key={theme.theme_id}>
              <button type="button" className="leaders__theme" onClick={() => onOpenTheme(theme.theme_id)} aria-label={`${COMPANY_SIDE_LABEL[side]}: ${theme.title}. Open the theme.`}>
                <span aria-hidden className={`smap__chipside smap__chipside--${side}`}>{COMPANY_SIDE_GLYPH[side]}</span>
                {theme.title}
              </button>
            </li>
          ))}
        </ul>
      </td>
    </tr>
  )
}

/** The size, and the page it was read on. A company here because a source named it may have neither. */
export function SizeProof({ proof }: { proof: LeadingCompany['proof'] | undefined }) {
  if (!proof) return <span className="treader__muted">Named by a source, size not checked</span>
  return (
    <>
      {proof.fact}{' '}
      <a className="leaders__proof" href={proof.url} target="_blank" rel="noreferrer">{proof.source_name}, {formatLooseDate(proof.published)} ↗</a>
    </>
  )
}
