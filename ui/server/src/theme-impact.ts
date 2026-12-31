import type { InvestorTheme, PriceOutlook, ThemeBoard } from '../../shared/theme-board'
import type { ScreenCompany } from '../../shared/theme-screen'
import { IMPACT_BASES, type CompanyImpact, type ImpactBasis, type ImpactCall, type ImpactDriver, type ImpactPage, type ImpactRange, type ScreenImpact } from '../../shared/theme-impact'

// If a theme plays out, what does it do to a company's numbers? A price behind the theme, times the rule the company
// publishes for that price (impact_map.json, checked by scripts/validate_impact_map.py). The forecasts are read from the
// themes board that holds them, each time, so a refresh of that board moves the answer. Nothing here asks a model or
// fetches anything, and nothing is filled in: no forecast, no rule or no like-for-like base means no number, with the
// reason. All else is held still, so a range is what the price alone would do, and not what the company will report.

/** A filing's year may end this many days from the four quarters the average price covers and still be the same year. */
const SAME_YEAR_DAYS = 45

interface MapDriver { id: string; commodity: string; unit: string; period: string; units?: Record<string, number>; past: { period: string; from: string; to: string; value: number; source: ImpactPage }[] }
interface MapRule { per?: number; unit?: string; per_pct?: number; effect_m: number; currency: string; moves: 'with' | 'against' }
interface MapCompany { tickers: string[]; name: string; driver: string; metric: string; basis: ImpactBasis; by: 'company' | 'our_sum'; year: string; rule: MapRule; outlook?: { value_m: number; period: string }; assumes?: string; says: string; gap: string; source: ImpactPage }
interface MapLooked { tickers: string[]; name: string; driver: string; why: string; source: ImpactPage }
export interface ImpactMap {
  outlook_board: string
  drivers: MapDriver[]
  themes: { theme_id: string; driver?: string; direction?: 'up' | 'down'; none?: string; source?: ImpactPage }[]
  companies: MapCompany[]
  looked: MapLooked[]
}

/** Runtime shape check. The publish gate is the full one; this only makes sure the sum cannot trip. */
export function parseImpactMap(value: unknown): ImpactMap | null {
  const v = value as any
  const words = (x: unknown) => typeof x === 'string' && !!x.trim()
  const size = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0
  const list = (x: unknown, each: (item: any) => boolean) => Array.isArray(x) && x.every((item) => !!item && typeof item === 'object' && each(item))
  const page = (s: any) => !!s && words(s.url) && /^https:\/\//.test(s.url) && words(s.publisher) && (s.published === null || words(s.published)) && words(s.opened)
  const names = (c: any) => Array.isArray(c.tickers) && c.tickers.length > 0 && c.tickers.every(words) && words(c.name) && words(c.driver) && page(c.source)
  const ok = !!v && v.schema_version === 'theme-impact/v1' && words(v.outlook_board)
    && list(v.drivers, (d) => words(d.id) && words(d.commodity) && words(d.unit) && words(d.period) && Object.values(d.units ?? {}).every(size) && d.past?.length > 0 && list(d.past, (p) => words(p.period) && !Number.isNaN(Date.parse(p.from)) && !Number.isNaN(Date.parse(p.to)) && size(p.value) && page(p.source)))
    && list(v.themes, (t) => words(t.theme_id) && (words(t.none) || words(t.driver) && ['up', 'down'].includes(t.direction)) && (t.source === undefined || page(t.source)))
    && list(v.companies, (c) => names(c) && words(c.metric) && IMPACT_BASES.includes(c.basis) && ['company', 'our_sum'].includes(c.by) && words(c.year) && words(c.says) && words(c.gap)
      && !!c.rule && size(c.rule.effect_m) && words(c.rule.currency) && ['with', 'against'].includes(c.rule.moves) && (size(c.rule.per_pct) || size(c.rule.per) && words(c.rule.unit)) && (c.outlook === undefined || size(c.outlook.value_m) && words(c.outlook.period)))
    && list(v.looked, (c) => names(c) && words(c.why))
  return ok ? (v as ImpactMap) : null
}

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
/** Each piece counts for the days it covers. */
const averageOf = (past: MapDriver['past']) => past.reduce((sum, p) => sum + p.value * days(p.from, p.to), 0) / past.reduce((sum, p) => sum + days(p.from, p.to), 0)
const tidy = (n: number, places: number) => { const f = 10 ** places; return Math.round(n * f) / f || 0 }

/** What a move of the price is worth in a year, in millions. null: the rule is in a unit the price does not know. */
function worth(rule: MapRule, driver: Pick<MapDriver, 'unit' | 'units'>, change: number, from: number): number | null {
  const sign = rule.moves === 'with' ? 1 : -1
  if (rule.per_pct !== undefined) return sign * (change / from * 100 / rule.per_pct) * rule.effect_m
  const unit = rule.unit === driver.unit ? 1 : driver.units?.[rule.unit!]
  return unit === undefined ? null : sign * (change / (rule.per! * unit)) * rule.effect_m
}
function rangeOf(rule: MapRule, driver: MapDriver, prices: readonly number[], from: number): ImpactRange | null {
  const ends = prices.map((price) => worth(rule, driver, price - from, from))
  return ends.some((e) => e === null) ? null : { low: tidy(Math.min(...(ends as number[])), 1), high: tidy(Math.max(...(ends as number[])), 1) }
}
const page = ({ url, publisher, published, opened, place }: ImpactPage): ImpactPage => ({ url, publisher, published, opened, ...(place ? { place } : {}) })
const MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayOf = (iso: string) => (Number.isNaN(Date.parse(iso)) ? iso : MONTH.format(new Date(iso)))

/** The price of the theme: what its sources expect, the latest one and the past four quarters. Words: why there is none. */
function driverOf(driver: MapDriver, direction: 'up' | 'down', board: ThemeBoard | null): ImpactDriver | string {
  if (!board) return `The price forecasts for ${driver.commodity} could not be read`
  const row: PriceOutlook | undefined = board.themes.flatMap((t) => t.price_outlook ?? []).find((p) => p.commodity === driver.commodity)
  if (!row || row.unit !== driver.unit) return `No price forecasts for ${driver.commodity} on the board`
  // "2027 average, airline budget" is one too, and says after the comma what kind.
  const calls = row.forecasts.filter((f) => f.period === driver.period || f.period.startsWith(`${driver.period},`)).map((f) => {
    const source = board.sources.find((s) => s.source_id === f.source_id)
    const url = source?.documents.find((d) => d.doc_id === f.doc_id)?.url
    const kind = f.period.slice(driver.period.length + 1).trim()
    return { name: `${source?.name ?? f.source_id}${kind ? ` (${kind})` : ''}`, value: f.value, ...(url && /^https:\/\//.test(url) ? { url } : {}) } satisfies ImpactCall
  }).sort((a, b) => a.value - b.value)
  if (!calls.length) return `No source gives a ${driver.period} for ${driver.commodity}`
  const now = row.latest.value
  const agrees = (c: ImpactCall) => (direction === 'up' ? c.value > now : c.value < now)
  const agree = calls.filter(agrees)
  if (!agree.length) return `No source expects a ${driver.period} ${direction === 'up' ? 'above' : 'below'} the ${driver.commodity} price of ${dayOf(row.latest.as_of)}`
  return {
    name: driver.commodity, unit: driver.unit, period: driver.period, direction, low: agree[0].value, high: agree[agree.length - 1].value, agree, against: calls.filter((c) => !agrees(c)),
    now: { value: now, at: row.latest.as_of, name: row.latest.source_name, url: row.latest.url },
    past: { value: tidy(averageOf(driver.past), 2), from: driver.past[0].from, to: driver.past[driver.past.length - 1].to, pages: driver.past.map((p) => ({ period: p.period, value: p.value, page: page(p.source) })) },
  }
}

/** The change as a part of the net income of the same four quarters: only a rule after tax, in the filing's own dollars. */
function partOf(range: ImpactRange, company: MapCompany, filing: ScreenCompany['filing'], to: string): CompanyImpact['past_of'] {
  const income = filing?.return_of?.income
  if (!filing || company.basis !== 'after_tax' || company.rule.currency !== 'USD' || !income || income <= 0 || Math.abs(days(filing.end, to) - 1) > SAME_YEAR_DAYS) return undefined
  return { low_pct: tidy(range.low * 1e8 / income, 1), high_pct: tidy(range.high * 1e8 / income, 1), income_m: tidy(income / 1e6, 0), end: filing.end, url: filing.url }
}

function impactOf(company: MapCompany, driver: MapDriver, price: ImpactDriver, filing: ScreenCompany['filing']): CompanyImpact | null {
  const { rule } = company; const ends = [price.low, price.high]
  const now = rangeOf(rule, driver, ends, price.now.value)
  if (!now) return null
  const past = rule.per_pct === undefined ? rangeOf(rule, driver, ends, price.past.value) : null
  const past_of = past ? partOf(past, company, filing, price.past.to) : undefined
  const { outlook } = company
  const part = (n: number) => tidy(n * 100 / outlook!.value_m, 1)
  return {
    metric: company.metric, basis: company.basis, currency: rule.currency, by: company.by, year: company.year, says: company.says, gap: company.gap, page: page(company.source),
    ...(company.assumes ? { assumes: company.assumes } : {}), ...(past ? { past } : {}), ...(past_of ? { past_of } : {}),
    // An outlook was made at about the latest price, so the change from that price is the change from the outlook.
    ...(outlook ? { outlook: { ...now, low_pct: part(now.low), high_pct: part(now.high), ...outlook } } : { now }),
  }
}

const NOT_DONE = 'No price or rate behind this theme has been worked out'

/** The answer for one theme and the companies in it. `board`: the one the map takes its forecasts from. `same`: whether
 *  two names that share a ticker are one company, as the company map decides it: a ticker can be reused. */
export function themeImpact(map: ImpactMap, board: ThemeBoard | null, theme: Pick<InvestorTheme, 'theme_id'>, companies: readonly Pick<ScreenCompany, 'ticker' | 'name' | 'filing'>[], same: (listed: string, provider: string) => boolean): ScreenImpact {
  const entry = map.themes.find((t) => t.theme_id === theme.theme_id)
  if (!entry) return { state: 'none', why: NOT_DONE }
  if (entry.none) return { state: 'none', why: entry.none, ...(entry.source ? { page: page(entry.source) } : {}) }
  const driver = map.drivers.find((d) => d.id === entry.driver)
  if (!driver) return { state: 'none', why: NOT_DONE }
  const price = driverOf(driver, entry.direction!, board)
  if (typeof price === 'string') return { state: 'none', why: price }
  const out: Extract<ScreenImpact, { state: 'ok' }> = { state: 'ok', driver: price, companies: {}, looked: {} }
  for (const c of companies) {
    const mine = <T extends MapLooked | MapCompany>(rows: T[]) => rows.find((r) => r.driver === driver.id && r.tickers.includes(c.ticker) && same(r.name, c.name))
    const rule = mine(map.companies); const impact = rule && impactOf(rule, driver, price, c.filing)
    if (impact) { out.companies[c.ticker] = impact; continue }
    const looked = mine(map.looked)
    if (looked) out.looked[c.ticker] = { why: looked.why, page: page(looked.source) }
  }
  return out
}
