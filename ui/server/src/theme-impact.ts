import type { InvestorTheme, PriceOutlook, ThemeBoard } from '../../shared/theme-board'
import type { ScreenCompany } from '../../shared/theme-screen'
import { IMPACT_BASES, type CompanyImpact, type ImpactBasis, type ImpactCall, type ImpactDriver, type ImpactPage, type ImpactRange, type ImpactRule, type ScreenImpact } from '../../shared/theme-impact'

// If a theme plays out, what does it do to a company's numbers? A price behind the theme, times the rule the company
// publishes for that price (impact_map.json, checked by scripts/validate_impact_map.py). The forecasts are read from the
// themes board that holds them, each time, so a refresh of that board moves the answer. Nothing here asks a model or
// fetches anything, and nothing is filled in: no forecast, no rule or no like-for-like base means no number, with the
// reason. All else is held still, so a range is what the price alone would do, and not what the company will report. A rule
// used for another price, at prices its page did not write it for, or after its year, says so with the number.

/** A filing's year may end this many days from the four quarters the average price covers and still be the same year. */
const SAME_YEAR_DAYS = 45

interface MapDriver { id: string; commodity: string; unit: string; period: string; units?: Record<string, number>; past: { period: string; from: string; to: string; value: number; source: ImpactPage }[] }
interface MapRule { price: string; per?: number; unit?: string; per_pct?: number; effect_m: number; currency: string; moves: 'with' | 'against'; written?: ImpactRange }
interface MapCompany { tickers: string[]; name: string; driver: string; metric: string; basis: ImpactBasis; of_net_income?: true; year: string; rule: MapRule; outlook?: { value_m: number; period: string }; assumes?: string; stale?: string; says: string; gap: string; source: ImpactPage }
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
    && list(v.companies, (c) => names(c) && words(c.metric) && IMPACT_BASES.includes(c.basis) && /^\d{4}/.test(c.year) && (c.assumes === undefined || words(c.assumes)) && (c.stale === undefined || words(c.stale)) && words(c.says) && words(c.gap)
      && !!c.rule && words(c.rule.price) && size(c.rule.effect_m) && words(c.rule.currency) && (c.rule.written === undefined || size(c.rule.written.low) && size(c.rule.written.high)) && ['with', 'against'].includes(c.rule.moves) && (size(c.rule.per_pct) || size(c.rule.per) && words(c.rule.unit)) && (c.outlook === undefined || size(c.outlook.value_m) && words(c.outlook.period)))
    && list(v.looked, (c) => names(c) && words(c.why))
  return ok ? (v as ImpactMap) : null
}

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
/** Each piece counts for the days it covers. */
const averageOf = (past: MapDriver['past']) => past.reduce((sum, p) => sum + p.value * days(p.from, p.to), 0) / past.reduce((sum, p) => sum + days(p.from, p.to), 0)
const tidy = (n: number, places: number) => { const f = 10 ** places; return Math.round(n * f) / f || 0 }

/** How many of the rule's unit are in one of the driver's. undefined: nobody can convert it. */
const unitOf = (rule: MapRule, driver: Pick<MapDriver, 'unit' | 'units'>) => (rule.unit === driver.unit ? 1 : driver.units?.[rule.unit!])
/** A move of the price as the rule counts it: in its own unit, or in percent. */
const moved = (rule: MapRule, unit: number, price: number, from: number) => (rule.per_pct !== undefined ? (price - from) / from * 100 : (price - from) / unit)
/** What the two ends of the price range are worth in a year, in millions. */
function rangeOf(rule: MapRule, unit: number, prices: readonly number[], from: number): ImpactRange {
  const ends = prices.map((price) => (rule.moves === 'with' ? 1 : -1) * moved(rule, unit, price, from) / (rule.per_pct ?? rule.per!) * rule.effect_m)
  return { low: tidy(Math.min(...ends), 1), high: tidy(Math.max(...ends), 1) }
}
/** The rule beside the moves and the prices it was used for. `from`: every price a change was measured from. */
function useOf(rule: MapRule, unit: number, prices: readonly number[], from: readonly number[]): ImpactRule {
  const used = tidy(Math.max(...from.flatMap((f) => prices.map((price) => Math.abs(moved(rule, unit, price, f))))), 3)
  const base = { price: rule.price, unit: rule.unit ?? '%', per: rule.per_pct ?? rule.per!, used }
  if (!rule.written) return base
  const all = [...prices, ...from].map((price) => price / unit)
  const at = { low: tidy(Math.min(...all), 2), high: tidy(Math.max(...all), 2) }
  const { low, high } = rule.written
  // One price is where the page wrote it down, not the end of where it holds: the reader sees it and judges.
  return { ...base, written: { low, high }, at, ...(low < high && (at.low < low || at.high > high) ? { stretched: true as const } : {}) }
}
/** A rule is old when a newer one is known of, or when the year it was written for has ended. */
const oldOf = (company: MapCompany, today: string) => company.stale ?? (company.year.slice(-4) < today.slice(0, 4) ? `${company.year} has ended. Its new rule is not in yet` : undefined)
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
    const doc = source?.documents.find((d) => d.doc_id === f.doc_id)
    const kind = f.period.slice(driver.period.length + 1).trim()
    return { name: `${source?.name ?? f.source_id}${kind ? ` (${kind})` : ''}`, value: f.value, ...(doc && /^https:\/\//.test(doc.url) ? { url: doc.url } : {}), ...(doc ? { published: doc.published } : {}), ...(doc?.via ? { via: doc.via } : {}) } satisfies ImpactCall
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

/** The change as a part of the net income of the same four quarters: only for a rule on net income, in the filing's own dollars. */
function partOf(range: ImpactRange, company: MapCompany, filing: ScreenCompany['filing'], to: string): CompanyImpact['past_of'] {
  const income = filing?.return_of?.income
  if (!filing || !company.of_net_income || company.basis !== 'after_tax' || company.rule.currency !== 'USD' || !income || income <= 0 || Math.abs(days(filing.end, to) - 1) > SAME_YEAR_DAYS) return undefined
  return { low_pct: tidy(range.low * 1e8 / income, 1), high_pct: tidy(range.high * 1e8 / income, 1), income_m: tidy(income / 1e6, 0), end: filing.end, url: filing.url }
}

function impactOf(company: MapCompany, driver: MapDriver, price: ImpactDriver, filing: ScreenCompany['filing'], today: string): CompanyImpact | null {
  const { rule } = company; const ends = [price.low, price.high]
  const unit = rule.per_pct !== undefined ? 1 : unitOf(rule, driver)
  if (unit === undefined) return null
  const now = rangeOf(rule, unit, ends, price.now.value)
  const past = rule.per_pct === undefined ? rangeOf(rule, unit, ends, price.past.value) : null
  const old = oldOf(company, today)
  const past_of = past ? partOf(past, company, filing, price.past.to) : undefined
  const { outlook } = company
  const part = (n: number) => tidy(n * 100 / outlook!.value_m, 1)
  return {
    metric: company.metric, basis: company.basis, currency: rule.currency, rule: useOf(rule, unit, ends, [price.now.value, ...(past ? [price.past.value] : [])]), year: company.year, ...(old ? { old } : {}), says: company.says, gap: company.gap, page: page(company.source),
    ...(company.assumes ? { assumes: company.assumes } : {}), ...(past ? { past } : {}), ...(past_of ? { past_of } : {}), now,
    // Only how large the change is beside the outlook. The outlook was made at a price the company does not give for the driver.
    ...(outlook ? { now_of: { low_pct: part(now.low), high_pct: part(now.high), ...outlook } } : {}),
  }
}

const NOT_DONE = 'No price or rate behind this theme has been worked out'

/** The answer for one theme and the companies in it. `board`: the one the map takes its forecasts from. `same`: whether
 *  two names that share a ticker are one company, as the company map decides it: a ticker can be reused. `today`: the day a
 *  rule is judged old on. */
export function themeImpact(map: ImpactMap, board: ThemeBoard | null, theme: Pick<InvestorTheme, 'theme_id'>, companies: readonly Pick<ScreenCompany, 'ticker' | 'name' | 'filing'>[], same: (listed: string, provider: string) => boolean, today = new Date().toISOString()): ScreenImpact {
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
    const rule = mine(map.companies); const impact = rule && impactOf(rule, driver, price, c.filing, today)
    if (impact) { out.companies[c.ticker] = impact; continue }
    const looked = mine(map.looked)
    if (looked) out.looked[c.ticker] = { why: looked.why, page: page(looked.source) }
  }
  return out
}
