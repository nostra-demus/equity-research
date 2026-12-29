// Who gains and who loses from one theme, as a picture (ui/web/DESIGN.md "Themes desk").
//
// The form is a back-to-back bar chart, the standard one for two opposite sides of the same thing: a centre
// line, losers to its left, gainers to its right. Each sector the theme names is a band across both sides,
// so a sector that sits on both is seen at once. Each industry is one row; its bar is one block for each
// source that says it, and the count is printed beside it. Nothing here measures how large the effect is or
// when it arrives, because the sources do not say, so neither is drawn (lib/sectorMap.ts).
//
// What each mark means, and never colour alone:
//   · side of the centre line, and the ▲ / ▼ heading over it = gains or loses
//   · blocks and the number beside them = how many sources say it
//   · one hollow dashed block and the "Our inference" tag = no source says it; it is the engine's reasoning
//   · a small chip under a row = a company the sources name that the board files under that industry
// Nothing is gated behind hover. A row is a button that opens its reason and who said it; one control opens
// every reason at once.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { buildSectorMap, sectorMapSummary, weightLabel, type MapLane, type MapRow } from '../../lib/sectorMap'
import { clickGlide, sourceNames } from '../../lib/themeDesk'
import type { CompanySide, InvestorTheme, ThemeCompany, ThemeSource } from '../../../../shared/theme-board'

export const COMPANY_SIDE_LABEL: Record<CompanySide, string> = { beneficiary: 'Gains', harmed: 'Loses', mixed: 'Mixed' }
export const COMPANY_SIDE_GLYPH: Record<CompanySide, string> = { beneficiary: '▲', harmed: '▼', mixed: '◆' }
const STANDING_WORDS: Record<MapLane['standing'], string> = { gains: 'likely to gain', loses: 'likely to lose', split: 'on both sides' }

/** The short name a chip shows: the ticker when the company has one, otherwise its name. */
export const companyChipLabel = (c: Pick<ThemeCompany, 'name' | 'ticker'>): string => c.ticker ?? c.name.replace(/\s*\(private\)\s*$/i, '')

function Blocks({ row, gains }: { row: MapRow; gains: boolean }) {
  if (row.weight === 0) return <span className="smap__blocks smap__blocks--none" aria-hidden><i /></span>
  return (
    <span className={`smap__blocks smap__blocks--${gains ? 'gain' : 'lose'}`} aria-hidden>
      {Array.from({ length: row.blocks }, (_, i) => <i key={i} />)}
    </span>
  )
}

function Row({ entry, gains, open, target, sources, onToggle, onOpenCompany, companyIndex }: {
  entry: MapRow
  gains: boolean
  open: boolean
  target: boolean
  sources: readonly ThemeSource[]
  onToggle: () => void
  onOpenCompany: (index: number, behavior: ScrollBehavior) => void
  companyIndex: (c: ThemeCompany) => number
}) {
  const { row } = entry
  const names = sourceNames(row.source_refs, sources)
  const inferred = row.basis === 'inference'
  return (
    <li className={`smap__item${target ? ' smap__item--target' : ''}`} data-row={entry.key}>
      <button type="button" className="smap__row" aria-expanded={open} onClick={onToggle}>
        <Blocks row={entry} gains={gains} />
        <span className="smap__count" aria-hidden>{entry.weight || ''}</span>
        <span className="smap__name">
          {row.sub_sector}
          {inferred && <>{' '}<span className="treader__inference">Our inference</span></>}
          <span className="smap__sr">. {gains ? 'Likely to gain' : 'Likely to lose'}. {inferred ? 'Not stated by a source' : `Said by ${weightLabel(entry)}`}.</span>
        </span>
      </button>
      {entry.companies.length > 0 && (
        <ul className="smap__chips" aria-label={`Companies in ${row.sub_sector}`}>
          {entry.companies.map((c) => (
            <li key={`${c.name}-${companyIndex(c)}`}>
              <button
                type="button" className="smap__chip" onClick={(e) => onOpenCompany(companyIndex(c), clickGlide(e))}
                aria-label={`${c.name}: ${COMPANY_SIDE_LABEL[c.side].toLowerCase()}. Show it in the companies table.`}
              >
                <span aria-hidden className={`smap__chipside smap__chipside--${c.side}`}>{COMPANY_SIDE_GLYPH[c.side]}</span>{companyChipLabel(c)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <div className="smap__why">
          <p>{row.mechanism}</p>
          <p className="treader__basis">
            {inferred
              ? <>Not stated by a source: this is the engine’s own reasoning{names.length > 0 && <>, building on {names.join(', ')}</>}.</>
              : <>Said by {names.length ? names.join(', ') : 'the sources cited below'}</>}
          </p>
        </div>
      )}
    </li>
  )
}

export function SectorMap({ theme, sources, target, onOpenCompany, companyKey = 'A company the sources name' }: {
  theme: InvestorTheme
  sources: readonly ThemeSource[]
  /** A row to bring into view and open: set when the reader follows a company's sector up from the table. */
  target: { key: string; at: number; behavior: ScrollBehavior } | null
  /** Show a company in the table below (its index in `theme.companies`), travelling there as `behavior` says. */
  onOpenCompany: (index: number, behavior: ScrollBehavior) => void
  /** What a company chip stands for on this board, for the legend. */
  companyKey?: string
}) {
  const model = useMemo(() => buildSectorMap(theme), [theme])
  const keys = useMemo(() => model.lanes.flatMap((lane) => [...lane.loses, ...lane.gains].map((r) => r.key)), [model])
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const rootRef = useRef<HTMLDivElement>(null)
  const allOpen = keys.length > 0 && keys.every((k) => open.has(k))
  const toggle = (key: string) => setOpen((prev) => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  const companyIndex = (c: ThemeCompany) => theme.companies.indexOf(c)

  // Following a company's sector up from the table opens that row's reason and brings it into view.
  useEffect(() => {
    if (!target) return
    setOpen((prev) => (prev.has(target.key) ? prev : new Set(prev).add(target.key)))
    rootRef.current?.querySelector(`[data-row="${target.key}"]`)?.scrollIntoView({ block: 'center', behavior: target.behavior })
  }, [target])

  const side = (lane: MapLane, gains: boolean) => {
    const rows = gains ? lane.gains : lane.loses
    return (
      <ul className={`smap__side smap__side--${gains ? 'gain' : 'lose'}`} aria-label={`${lane.sector}, likely to ${gains ? 'gain' : 'lose'}`}>
        {rows.map((entry) => (
          <Row
            key={entry.key} entry={entry} gains={gains} open={open.has(entry.key)} target={target?.key === entry.key}
            sources={sources} onToggle={() => toggle(entry.key)} onOpenCompany={onOpenCompany} companyIndex={companyIndex}
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="smap" ref={rootRef}>
      <p className="smap__sum">{sectorMapSummary(model)}</p>
      <div className="smap__bar">
        <ul className="smap__legend" aria-label="How to read the map">
          <li><span className="smap__blocks smap__blocks--gain" aria-hidden><i /><i /><i /></span> One block for each source that says it</li>
          <li><span className="smap__blocks smap__blocks--none" aria-hidden><i /></span> Our inference, no source</li>
          <li><span className="smap__chip smap__chip--key" aria-hidden>ABC</span> {companyKey}</li>
        </ul>
        <button type="button" className="treader__more smap__all" aria-pressed={allOpen} onClick={() => setOpen(allOpen ? new Set() : new Set(keys))}>
          {allOpen ? 'Hide the reasons' : 'Show every reason'}
        </button>
      </div>

      <div className="smap__chart" style={{ '--smap-scale': model.scale } as CSSProperties}>
        <div className="smap__heads">
          <h4 className="smap__head smap__head--lose"><span aria-hidden>▼</span> Likely to lose</h4>
          <h4 className="smap__head smap__head--gain"><span aria-hidden>▲</span> Likely to gain</h4>
        </div>
        {model.lanes.map((lane) => (
          <section key={lane.sector} className={`smap__lane smap__lane--${lane.standing}`} aria-label={`${lane.sector}: ${STANDING_WORDS[lane.standing]}`}>
            <h5 className="smap__sector">
              {lane.sector}
              {lane.standing === 'split' && <span className="smap__both">on both sides</span>}
            </h5>
            <div className="smap__sides">
              {side(lane, false)}
              {side(lane, true)}
            </div>
          </section>
        ))}
      </div>

      {model.untouched.length > 0 && (
        <p className="smap__untouched">No source names these sectors for this theme: {model.untouched.join(', ')}.</p>
      )}
    </div>
  )
}
