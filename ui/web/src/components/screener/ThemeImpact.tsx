// "If it plays out" on the Screening panel (ui/web/DESIGN.md §10b): what the price behind a theme would do to a company's
// own numbers. `ImpactHead` is one row above the funnel, for the whole theme. `ImpactCard` is on an opened company.
//
// Every range stands with what it is measured from, the company's rule and its date, and what is held still. A rule for
// another price, used outside the prices it was written for, or old, is tagged and says why. A company without a rule
// says "Not estimated" and why. The what-if on sales is the reader's number and is marked as that.

import { useState } from 'react'
import { callsOf, changeSpan, impactFlags, impactHead, impactLines, metricOf, pageDay, pageTitle, partSpan, pastPages, price, priceDay, priceSpan, readPercent, reportDay, ruleUse, salesCase, whyNone } from '../../lib/themeImpact'
import { SOURCE_NAME } from '../../lib/themeScreen'
import type { ScreenImpact } from '../../../../shared/theme-impact'
import type { ScreenCompany } from '../../../../shared/theme-screen'
import './themeimpact.css'

const Page = ({ url, label }: { url: string; label: string }) => <a className="screen__source" href={url} target="_blank" rel="noreferrer">{label} ↗</a>

export function ImpactHead({ impact, companies }: { impact: ScreenImpact; companies: readonly ScreenCompany[] }) {
  const [open, setOpen] = useState(false)
  const head = impactHead(impact)
  return (
    <div className={`screen__about${open ? ' screen__about--open' : ''}`}>
      <button type="button" aria-expanded={open} title="It removes no company" onClick={() => setOpen(!open)}><span>If it plays out</span><b>{head.title}</b><small>{head.count ?? 'not a filter'}</small></button>
      {open && (impact.state === 'none'
        ? <p className="timpact__none">{impact.why}. {impact.page && <Page url={impact.page.url} label={pageTitle(impact.page)} />}</p>
        : <Worked impact={impact} companies={companies} />)}
    </div>
  )
}

function Worked({ impact: { driver, companies: found }, companies }: { impact: Extract<ScreenImpact, { state: 'ok' }>; companies: readonly ScreenCompany[] }) {
  const counted = companies.filter((c) => found[c.ticker])
  const list = (calls: typeof driver.agree) => callsOf(calls, driver.unit).map((c) => <div key={c.name}>{c.price} {c.url ? <Page url={c.url} label={c.name} /> : c.name} <span title={c.via && `Read at ${c.via}`}>{c.note}</span></div>)
  return (
    <div className="timpact__worked">
      <dl className="screen__facts">
        <div><dt>{driver.period}</dt><dd>{list(driver.agree)}</dd></div>
        {driver.against.length > 0 && <div><dt>Disagrees</dt><dd>{list(driver.against)}</dd></div>}
        <div><dt>Latest price</dt><dd>{price(driver.now.value, driver.unit)}, {priceDay(driver)} <Page url={driver.now.url} label={driver.now.name} /></dd></div>
        <div><dt>Past year</dt><dd>{price(driver.past.value, driver.unit)} on average {pastPages(driver).map((p) => <div key={p.url}><Page url={p.url} label={p.label} /> <span>{p.note}</span></div>)}</dd></div>
      </dl>
      {counted.length > 0 && <h4>Companies with a number <span>a sum, not a forecast</span></h4>}
      <ul className="timpact__list" aria-label="Companies with a number">
        {counted.map((c) => {
          const mine = found[c.ticker]
          return (
            <li key={c.ticker}>
              <span><b>{c.name}</b> <span>{metricOf(mine)}, a year, all else held still</span> <Page url={mine.page.url} label={`Rule, ${pageDay(mine.page)}`} /></span>
              {impactLines(mine, driver).map((l) => <span key={l.from}><b>{l.change}</b> <span>{l.from.toLowerCase()}</span></span>)}
              <span className="timpact__tags">{impactFlags(mine, driver).map((f) => <span key={f.tag} title={f.why}>{f.tag}</span>)}</span>
            </li>)
        })}
      </ul>
    </div>
  )
}

export function ImpactCard({ impact, c }: { impact: ScreenImpact; c: ScreenCompany }) {
  const mine = impact.state === 'ok' ? impact.companies[c.ticker] : undefined
  const none = mine ? null : whyNone(impact, c.ticker)
  return (
    <section className="timpact" aria-label="If the theme plays out">
      <h4>If the theme plays out{mine && <span>a sum, not a forecast</span>}</h4>
      <dl className="screen__answers">
        {none && <div><dt>Its numbers</dt><dd>Not estimated <span className="screen__from">{none.text}</span>{none.url && <> <Page url={none.url} label="Page" /></>}</dd></div>}
        {mine && impact.state === 'ok' && <>
          <div><dt>Price</dt><dd>{impact.driver.name} at {priceSpan(impact.driver)} <span className="screen__from">{impact.driver.period}, {impact.driver.agree.length} of {impact.driver.agree.length + impact.driver.against.length} forecasts</span></dd></div>
          <div><dt>{metricOf(mine)}</dt><dd>{impactLines(mine, impact.driver).map((l) => <div key={l.from}>{l.from} <b>{l.change}</b> <span className="screen__from">{l.at}{l.part && ` · ${l.part}`}</span></div>)}</dd></div>
          {impactFlags(mine, impact.driver).map((f) => <div key={f.tag} className="timpact__flag"><dt>{f.tag}</dt><dd>{f.why}</dd></div>)}
          <div><dt>Rule</dt><dd>{mine.says} <Page url={mine.page.url} label={pageTitle(mine.page)} /> <span className="screen__from">{ruleUse(mine)}</span></dd></div>
          <div><dt>Held still</dt><dd>Volumes, other prices and costs, and what the company does about it</dd></div>
          <div><dt>Not in it</dt><dd>{mine.gap}</dd></div>
        </>}
        <SalesRow c={c} />
      </dl>
    </section>
  )
}

/** The reader's own what-if, for the many companies no rule exists for. */
function SalesRow({ c }: { c: ScreenCompany }) {
  const [typed, setTyped] = useState('10')
  const [percent, setPercent] = useState(10)
  const now = salesCase(c, percent)
  if (!now) return null
  return (
    <div>
      <dt><label className="timpact__if">Sales <input type="text" inputMode="text" autoComplete="off" aria-label="Your change in sales, in percent" value={typed}
        onFocus={(e) => e.currentTarget.select()} onChange={(e) => { setTyped(e.target.value); const next = readPercent(e.target.value); if (next !== null) setPercent(next) }} onBlur={() => setTyped(String(percent))} />%</label></dt>
      <dd>
        Operating profit <b>{changeSpan(now)}</b> <span className="screen__from">{partSpan(now.low_pct, now.high_pct)} · your number, not the theme’s</span>
        <div className="screen__from">From all costs moving with sales to only the cost of sales · {SOURCE_NAME[now.from]}, {reportDay(now)}</div>
      </dd>
    </div>
  )
}
