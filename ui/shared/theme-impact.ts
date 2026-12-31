/* What a theme would do to a company's own numbers, if it plays out.
 *
 * Two inputs and one multiplication. The first is a price behind the theme: what the sources on a themes board expect
 * it to average in a year, only those that agree with the theme. The second is the rule a company publishes for a
 * change in that price. The server multiplies (ui/server/src/theme-impact.ts); this file is the shape between the two.
 *
 * It is a sum on stated assumptions and not a forecast: everything else is held still, and a company without a rule on
 * a page somebody opened gets no number, only the reason (frameworks/screener/THEME_BOARD.md §12). */

/** What the figure is. A move is set against net income only where both are after tax. */
export const IMPACT_BASES = ['after_tax', 'ebitda', 'revenue', 'cost', 'not_stated'] as const
export type ImpactBasis = typeof IMPACT_BASES[number]

export interface ImpactPage { url: string; publisher: string; published: string | null; opened: string; place?: string }
/** The change in the figure over a year, in millions of the rule's currency, at the two ends of the price range. */
export interface ImpactRange { low: number; high: number }
export interface CompanyImpact {
  metric: string
  basis: ImpactBasis
  currency: string
  /** `our_sum`: an amount from the page times the price change, and not the company's own rule. */
  by: 'company' | 'our_sum'
  /** The year whose volumes the rule is written for. */
  year: string
  says: string
  gap: string
  page: ImpactPage
  /** What ties the price of the theme to the one the rule is written for, where they are not the same. */
  assumes?: string
  /** Against the average price of the past four quarters: how a year at the theme's price differs from the last one. */
  past?: ImpactRange
  /** `past` as a part of the net income the company filed for those quarters. Only like against like. */
  past_of?: { low_pct: number; high_pct: number; income_m: number; end: string; url: string }
  /** Against the latest price, held for a year. */
  now?: ImpactRange
  /** Against the company's own outlook, for a rule that belongs to one. */
  outlook?: ImpactRange & { low_pct: number; high_pct: number; value_m: number; period: string }
}

export interface ImpactCall { name: string; value: number; url?: string }
export interface ImpactDriver {
  name: string
  unit: string
  /** "2027 average". */
  period: string
  direction: 'up' | 'down'
  /** The lowest and the highest of `agree`. */
  low: number
  high: number
  /** Forecasts for that period on the theme's side of the latest price, and the ones that are not. */
  agree: ImpactCall[]
  against: ImpactCall[]
  now: { value: number; at: string; name: string; url: string }
  past: { value: number; from: string; to: string; pages: { period: string; value: number; page: ImpactPage }[] }
}

export type ScreenImpact =
  | { state: 'ok'; driver: ImpactDriver; companies: Record<string, CompanyImpact>
      /** Companies of the theme whose pages were opened and hold no rule that can be used. */
      looked: Record<string, { why: string; page: ImpactPage }> }
  /** No number for anybody in this theme, and why. */
  | { state: 'none'; why: string; page?: ImpactPage }

const obj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown): v is string => typeof v === 'string' && v !== ''
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const web = (v: unknown) => typeof v === 'string' && /^https:\/\//.test(v)
const isPage = (v: unknown): v is ImpactPage => obj(v) && web(v.url) && text(v.publisher) && (v.published === null || text(v.published)) && text(v.opened) && (v.place === undefined || text(v.place))
const isRange = (v: unknown) => obj(v) && num(v.low) && num(v.high) && v.low <= v.high
const isCall = (v: unknown) => obj(v) && text(v.name) && num(v.value) && (v.url === undefined || web(v.url))
const isCompany = (v: unknown): v is CompanyImpact => obj(v) && text(v.metric) && IMPACT_BASES.includes(v.basis) && text(v.currency) && ['company', 'our_sum'].includes(v.by) && text(v.year) && text(v.says) && text(v.gap) && isPage(v.page)
  && (v.assumes === undefined || text(v.assumes)) && (v.past === undefined || isRange(v.past)) && (v.now === undefined || isRange(v.now))
  && (v.past_of === undefined || obj(v.past_of) && num(v.past_of.low_pct) && num(v.past_of.high_pct) && num(v.past_of.income_m) && text(v.past_of.end) && web(v.past_of.url))
  && (v.outlook === undefined || isRange(v.outlook) && num(v.outlook.low_pct) && num(v.outlook.high_pct) && num(v.outlook.value_m) && text(v.outlook.period))
const isDriver = (v: unknown): v is ImpactDriver => obj(v) && text(v.name) && text(v.unit) && text(v.period) && ['up', 'down'].includes(v.direction) && num(v.low) && num(v.high)
  && Array.isArray(v.agree) && v.agree.length > 0 && v.agree.every(isCall) && Array.isArray(v.against) && v.against.every(isCall)
  && obj(v.now) && num(v.now.value) && text(v.now.at) && text(v.now.name) && web(v.now.url)
  && obj(v.past) && num(v.past.value) && text(v.past.from) && text(v.past.to) && Array.isArray(v.past.pages) && v.past.pages.every((p: any) => obj(p) && text(p.period) && num(p.value) && isPage(p.page))

/** What the server sent, or null. An older engine sends nothing, and a shape this page does not know is no number:
 *  neither takes the rest of the screen away. */
export function readImpact(v: unknown): ScreenImpact | null {
  if (!obj(v)) return null
  if (v.state === 'none') return text(v.why) && (v.page === undefined || isPage(v.page)) ? (v as ScreenImpact) : null
  return v.state === 'ok' && isDriver(v.driver) && obj(v.companies) && Object.values(v.companies).every(isCompany)
    && obj(v.looked) && Object.values(v.looked).every((l) => obj(l) && text(l.why) && isPage(l.page)) ? (v as ScreenImpact) : null
}
