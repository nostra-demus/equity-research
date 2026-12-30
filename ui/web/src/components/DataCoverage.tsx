import type { CoverageGroup, ListedPrice } from '../lib/types'
import { documentAge, documentBands, documentBar, gapCounts, gapLine, livePriceRow } from '../lib/documents'

function Gap({ g }: { g: CoverageGroup }) {
  return (
    <li className="cov__gap" data-old={g.present ? 'true' : undefined}>
      <span className="cov__label">{g.label}</span>
      <span className="cov__why">{gapLine(g)}</span>
    </li>
  )
}

// The one thing on the list that needs no document: the price is fetched, so the number itself is shown.
function LivePrice({ label, price }: { label: string; price: ListedPrice }) {
  const row = livePriceRow(price)
  return (
    <div className="cov__price" title={row.source}>
      <span className="cov__label">{label}</span>
      <b>{row.price}</b>
      <span className="cov__why">{row.when}</span>
      {row.doubt && <span className="cov__why" data-doubt>{row.doubt}</span>}
    </div>
  )
}

// The documents list, organised around the SOURCE DOCUMENTS a person uploads. It answers one question:
// what should I add next? So it opens with what is missing or old, in order of how much it matters, and
// folds away what is already in place. Presence is computed server-side (dataStatus.coverage).
//  • 'panel' — a company that has documents.
//  • 'guide' — a new company with none: the same list as an "upload these first" guide.
// Never a gate (CLAUDE.md §11 — a thin pool caps conviction, it does not block a run).
export function DataCoverage({ coverage, mode }: { coverage: CoverageGroup[]; mode: 'panel' | 'guide' }) {
  if (!coverage?.length) return null
  const inPlace = coverage.filter((g) => g.present)
  const bands = documentBands(coverage)
  const live = coverage.find((g) => g.price)

  return (
    <div className="cov" data-mode={mode}>
      <div className="cov__head">
        <span className="cov__title">{mode === 'guide' ? 'What to add' : 'Documents'}</span>
        {mode === 'panel' && <span className="cov__count"><b>{inPlace.length}</b> of {coverage.length}</span>}
      </div>
      {mode === 'panel' && (
        <div className="cov__bar" aria-hidden>
          {documentBar(coverage).map((part, i) => <i key={i} data-part={part} />)}
        </div>
      )}

      {live?.price && <LivePrice label={live.label} price={live.price} />}

      <div className="cov__scroll">
        {bands.map((band) => band.need === 'nice' ? (
          <details className="cov__fold" key={band.need}>
            <summary><span>{band.label}</span><span className="cov__n">{gapCounts(band.gaps)}</span></summary>
            <ul className="cov__gaps" data-need={band.need}>{band.gaps.map((g) => <Gap key={g.key} g={g} />)}</ul>
          </details>
        ) : (
          <section className="cov__band" key={band.need}>
            <h4 data-need={band.need}><span>{band.label}</span><span className="cov__n">{gapCounts(band.gaps)}</span></h4>
            <ul className="cov__gaps" data-need={band.need}>{band.gaps.map((g) => <Gap key={g.key} g={g} />)}</ul>
          </section>
        ))}
        {inPlace.length > 0 && (
          <details className="cov__fold">
            <summary><span>✓ In place</span><span className="cov__n">{inPlace.length} of {coverage.length}</span></summary>
            <ul className="cov__have">
              {inPlace.map((g) => {
                const inside = g.covers?.filter((c) => c.present).map((c) => c.label) ?? []
                const file = g.price ? `Live from ${g.price.source}` : `${g.filename ?? ''}${g.sheet ? `, ${g.sheet} tab` : ''}`
                return (
                  <li key={g.key}>
                    <span className="cov__label">{g.label}</span>
                    {documentAge(g.ageMonths) && <span className="cov__age" data-stale={g.stale ? 'true' : undefined}>{documentAge(g.ageMonths)}</span>}
                    <span className="cov__why">{file}{inside.length ? ` (${inside.join(', ')})` : ''}</span>
                  </li>
                )
              })}
            </ul>
          </details>
        )}
      </div>

      {mode === 'guide' && <div className="cov__foot">Put these in the company’s Google Drive folder.</div>}
    </div>
  )
}
