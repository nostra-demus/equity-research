// The Data view of the Screening panel (ui/web/DESIGN.md §10b): how good the numbers behind the funnel are. One row
// per number, one bar over all companies of the theme. A click on a row lists the companies behind each part of it.

import { useMemo, useState } from 'react'
import { DATA_STATES, countData, worst, type Check, type DataState } from '../../lib/screenData'
import { SOURCE_NAME, reportLink } from '../../lib/themeScreen'
import { otherSource, type ScreenCompany, type SourceId, type Sourced } from '../../../../shared/theme-screen'

const PAGE = 60
const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Never opened on an empty list: the panel says that nobody is there. */
export function ScreenData({ companies }: { companies: ScreenCompany[] }) {
  const counted = useMemo(() => countData(companies), [companies])
  const [picked, pick] = useState<{ key: Sourced; state: DataState } | null>(null)
  const [shown, setShown] = useState(PAGE)
  const { key, state } = picked ?? worst(counted)
  const row = counted.find((r) => r.check.key === key)!
  const list = row.of[state]
  const choose = (k: Sourced, s: DataState) => { pick({ key: k, state: s }); setShown(PAGE) }
  const long = DATA_STATES.find((s) => s.id === state)!.long
  const tabs = DATA_STATES.filter((s) => row.of[s.id].length)
  return (
    <div className="screen__body">
      <div className="screen__left">
        <ul className="screen__legend">{DATA_STATES.map((s) => <li key={s.id}><i className={`screen__part screen__part--${s.id}`} aria-hidden />{s.label}</li>)}</ul>
        <ul className="screen__checks" aria-label="Where each number comes from">
          {counted.map(({ check, of }) => {
            const parts = DATA_STATES.filter((s) => of[s.id].length)
            return (
              <li key={check.key}>
                <button type="button" className="screen__check" aria-pressed={check.key === key} aria-label={`${check.label}: ${parts.map((s) => `${s.label} ${of[s.id].length}`).join(', ')}`}
                  onClick={() => choose(check.key, (['differ', 'missing', 'old', 'one', 'agree'] as const).find((s) => of[s].length) ?? 'missing')}>
                  <span>{check.label}</span>
                  <span className="screen__parts">{parts.map((s) => <i key={s.id} className={`screen__part screen__part--${s.id}`} style={{ flexGrow: of[s.id].length }} title={`${s.label}: ${of[s.id].length}`} />)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="screen__right">
        <div className="screen__listhead screen__listhead--data">
          <h3 aria-live="polite">{row.check.label} <span>{long}, {list.length.toLocaleString('en-US')} {list.length === 1 ? 'company' : 'companies'}</span></h3>
          {tabs.length > 1 && <span className="screen__seg">{tabs.map((s) => <button key={s.id} type="button" aria-pressed={s.id === state} aria-label={`${s.label} ${row.of[s.id].length}`} title={s.label} onClick={() => choose(key, s.id)}><i className={`screen__part screen__part--${s.id}`} aria-hidden />{row.of[s.id].length.toLocaleString('en-US')}</button>)}</span>}
        </div>
        <ul className="screen__list screen__sources">
          {list.slice(0, shown).map((c) => (
            <li key={`${c.ticker} ${c.name}`}>
              <span className="screen__coname">{c.name} <small>{c.ticker}</small></span>
              <Says c={c} check={row.check} />
            </li>
          ))}
        </ul>
        {list.length > shown && <button type="button" className="treader__more screen__more" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, list.length - shown)} more of {list.length.toLocaleString('en-US')}</button>}
      </div>
    </div>
  )
}

/** What each source says about one company, the one in use first, also where they agree. */
function Says({ c, check }: { c: ScreenCompany; check: Check }) {
  const source = c.sources[check.key]
  const value = check.value(c)
  if (check.key === 'earnings' && c.loss_making) return <span>Loses money</span>
  if (!source || value === null) return <span>{c.covered ? 'No number' : 'Outside our numbers'}</span>
  const name = (from: SourceId) => ((from === 'filing' || from === 'annual') && c.filing ? <a href={reportLink(c.filing.url)} target="_blank" rel="noreferrer">{SOURCE_NAME[from]} ↗</a> : SOURCE_NAME[from])
  return <span><b>{check.say(value)}</b> {name(source.from)}, {day(source.at)}{source.other !== undefined && source.other_at !== undefined && <> <span aria-hidden>·</span> <b>{check.say(source.other)}</b> {name(otherSource(check.key, source.from))}, {day(source.other_at)}</>}</span>
}
