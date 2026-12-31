// The words and the one sum behind "If it plays out" on the Screening panel (components/screener/ThemeImpact.tsx,
// ui/web/DESIGN.md §10b). The ranges are the server's (ui/server/src/theme-impact.ts). The sum here is the reader's own
// what-if on a company's sales, from the margins it filed. No React, no store.

import type { CompanyImpact, ImpactBasis, ImpactDriver, ImpactPage, ImpactRange, ScreenImpact } from '../../../shared/theme-impact'
import type { ScreenCompany, SourceId } from '../../../shared/theme-screen'

/** A real minus sign, so it lines up with the plus. Zero has none. */
const signed = (n: number, text: string) => (n > 0 ? `+${text}` : n < 0 ? `−${text}` : text)
const SIGN: Record<string, string> = { USD: '$', CAD: 'C$', EUR: '€', GBP: '£' }

/** "+$1.2bn", "−$155m", "−C$23m", "+TWD 40m". Three figures at most: the rules behind them carry no more. */
export function change(millions: number, currency = 'USD'): string {
  const n = Math.abs(millions)
  const whole = n < 10 ? Math.round(n * 10) / 10 : Math.round(n)
  const text = whole < 1000 ? `${whole}m` : n >= 99_950 ? `${Math.round(n / 1000)}bn` : `${(n / 1000).toFixed(1)}bn`
  return signed(whole && millions, `${SIGN[currency] ?? `${currency} `}${text}`)
}
const span = (low: string, high: string) => (low === high ? low : `${low} to ${high}`)
export const changeSpan = ({ low, high }: ImpactRange, currency = 'USD') => span(change(low, currency), change(high, currency))
const part = (n: number) => { const whole = Math.round(n); return signed(whole, `${Math.abs(whole)}%`) }
export const partSpan = (low: number, high: number) => span(part(low), part(high))

/** "$3,875", "$84.3": a price with its unit's own sign, and what it is counted in after it. */
const priced = (value: number, unit: string) => {
  const n = value.toLocaleString('en-US', { minimumFractionDigits: value < 1 ? 2 : 0, maximumFractionDigits: value < 10 ? 2 : value < 1000 ? 1 : 0 })
  const m = /^([$€£¥])\s*(.*)$/.exec(unit)
  return m ? { price: `${m[1]}${n}`, per: m[2] } : { price: n, per: unit }
}
export const price = (value: number, unit: string) => { const { price: p, per } = priced(value, unit); return `${p} ${per}` }
/** "$77 to $85 a barrel". */
export const priceSpan = ({ low, high, unit }: Pick<ImpactDriver, 'low' | 'high' | 'unit'>) => `${span(priced(low, unit).price, priced(high, unit).price)} ${priced(low, unit).per}`

const day = (iso: string, year = false) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' })
const month = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })

export interface ImpactLine { from: string; change: string; at: string; part?: string }
/** What each change is measured from. The two can have opposite signs, so neither ever stands without its name and its price. */
export function impactLines(c: CompanyImpact, driver: ImpactDriver): ImpactLine[] {
  return [
    ...(c.past ? [{ from: 'Against the past year', change: changeSpan(c.past, c.currency), at: `${price(driver.past.value, driver.unit)} on average, ${month(driver.past.from)} to ${month(driver.past.to)}`, ...(c.past_of ? { part: `${partSpan(c.past_of.low_pct, c.past_of.high_pct)} of net income, year to ${day(c.past_of.end, true)}` } : {}) }] : []),
    ...(c.now ? [{ from: 'Against the latest price', change: changeSpan(c.now, c.currency), at: `${price(driver.now.value, driver.unit)} on ${day(driver.now.at)}, held for a year` }] : []),
    ...(c.outlook ? [{ from: `Against its ${c.outlook.period} outlook`, change: changeSpan(c.outlook, c.currency), at: `${change(c.outlook.value_m, c.currency).slice(1)}, counted from ${price(driver.now.value, driver.unit)} on ${day(driver.now.at)}`, part: partSpan(c.outlook.low_pct, c.outlook.high_pct) }] : []),
  ]
}
const TAX: Record<ImpactBasis, string> = { after_tax: 'after tax', before_tax: 'before tax', ebitda: 'before tax', revenue: 'before tax', cost: 'before tax', not_stated: 'before or after tax not stated' }
export const metricOf = (c: CompanyImpact) => `${c.metric}, ${TAX[c.basis]}`

export interface ImpactFlag { tag: string; why: string }
/** What keeps the number from being the company's own rule used as it was written. Each has its reason. */
export function impactFlags(c: CompanyImpact, driver: ImpactDriver): ImpactFlag[] {
  const { rule } = c; const year = driver.period.slice(0, 4)
  const [from, to = from] = c.year.split(' to ')
  return [
    ...(c.assumes ? [{ tag: 'Stand-in', why: `The rule is for ${rule.price}. Assumed: ${c.assumes}` }] : []),
    ...(rule.stretched ? [{ tag: 'Stretched', why: `Written for ${priceSpan({ ...rule.written!, unit: rule.unit })}, used at ${priceSpan({ ...rule.at!, unit: rule.unit })}` }] : []),
    ...(c.old ? [{ tag: 'Old rule', why: c.old }] : year < from || year > to ? [{ tag: `${c.year} rule`, why: `Written for ${c.year}, used for ${year}` }] : []),
  ]
}
const amount = (n: number, unit: string) => (unit === '%' ? `${Math.round(n)}%` : priced(n, unit).price)
/** How far the rule was carried: "for $1 a barrel, used for up to $13.8". */
export function ruleUse({ rule, year }: CompanyImpact): string {
  const level = rule.written && rule.written.low === rule.written.high ? `, written at ${price(rule.written.low, rule.unit)}` : ''
  return `${year} rule for ${rule.unit === '%' ? amount(rule.per, '%') : price(rule.per, rule.unit)}, used for up to ${amount(rule.used, rule.unit)}${level}`
}
/** "30 Jan 2026", "Nov 2026", or that the page has none. */
export const pageDay = ({ published }: { published?: string | null }) => (!published ? 'no date' : published.length > 7 ? day(published, true) : published.length > 4 ? month(`${published}-01`) : published)
export const pageTitle = (p: ImpactPage) => `${p.publisher}${p.place ? `, ${p.place}` : ''}, ${pageDay(p)}`

/** The row above the funnel: the condition and how many companies have a number. */
export function impactHead(impact: ScreenImpact): { title: string; count: string | null } {
  if (impact.state === 'none') return { title: 'Not estimated', count: null }
  const n = Object.keys(impact.companies).length
  return { title: `${impact.driver.name} at ${priceSpan(impact.driver)}`, count: `${n} ${n === 1 ? 'company' : 'companies'}` }
}

/** Why a company has no number. Looked at and nothing usable is not the same as nobody having looked. */
export function whyNone(impact: ScreenImpact, ticker: string): { text: string; url?: string } {
  if (impact.state === 'none') return { text: impact.why, ...(impact.page ? { url: impact.page.url } : {}) }
  const looked = impact.looked[ticker]
  return looked ? { text: looked.why, url: looked.page.url } : { text: `Nobody has looked yet for its rule on ${impact.driver.name}` }
}

export interface SalesCase { low: number; high: number; low_pct: number; high_pct: number; from: SourceId; end: string }
/** What a change in sales is worth in a year's operating profit. At one end every cost moves with sales, so the operating
 *  margin holds. At the other only the cost of sales does, so the whole gross margin is kept or lost. Only where sales and
 *  both margins come from one report for one period. null: they do not, or it makes no operating profit to compare with. */
export function salesCase(c: Pick<ScreenCompany, 'sales_musd' | 'gross_margin_pct' | 'more' | 'sources'>, percent: number): SalesCase | null {
  const { sales_musd: sales, gross_margin_pct: gross, more, sources } = c
  const operating = more?.values.operating_margin
  if (sales === null || gross === null || !more || operating === undefined || operating <= 0 || gross < operating || !sources.sales || !sources.margin) return null
  const from = more.by?.operating_margin ?? more.from; const end = more.read?.operating_margin ?? more.at
  if (from === 'finviz' || [sources.sales, sources.margin].some((s) => s!.from !== from || s!.at.slice(0, 10) !== end.slice(0, 10))) return null
  const ends = [operating, gross].map((margin) => sales * percent / 100 * margin / 100)
  const base = sales * operating / 100
  const low = Math.min(...ends); const high = Math.max(...ends)
  return { low, high, low_pct: low / base * 100, high_pct: high / base * 100, from, end }
}
/** What was typed, as a percentage from −100 to 300. null: not one, so the last one stands. */
export function readPercent(typed: string): number | null {
  const n = Number(typed.trim().replace(/[−–]/g, '-').replace(/[%+\s]/g, '').replace(',', '.'))
  return typed.trim() && Number.isFinite(n) && n >= -100 && n <= 300 ? n : null
}
export const reportDay = (c: SalesCase) => `year to ${day(c.end, true)}`
/** "24 Dec". */
export const priceDay = (driver: ImpactDriver) => day(driver.now.at)
/** `note`: the day of the page, and who retells the forecast ("11 Dec 2026, via Bloomberg Línea"). */
export const callsOf = (calls: ImpactDriver['agree'], unit: string) => calls.map((c) => ({ ...c, price: priced(c.value, unit).price, note: `${pageDay(c)}${c.via ? `, via ${c.via.split(',')[0]}` : ''}` }))
/** The pages behind the past year, each once with the periods it gives. */
export const pastPages = ({ past }: ImpactDriver) => [...new Set(past.pages.map((p) => p.page.url))].map((url) => {
  const mine = past.pages.filter((p) => p.page.url === url)
  return { url, label: mine.map((p) => p.period).join(', '), note: pageTitle(mine[0].page) }
})
