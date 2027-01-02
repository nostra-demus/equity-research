/* What a theme would do to a company's own numbers, if it plays out.
 *
 * Two inputs and one multiplication. The first is a price behind the theme: what the sources on a themes board expect
 * it to average in a year, only those that agree with the theme. The second is the rule a company publishes for a
 * change in that price. The server multiplies (ui/server/src/theme-impact.ts); this file is the shape between the two.
 *
 * It is a sum on stated assumptions and not a forecast: everything else is held still, and a company without a rule on
 * a page somebody opened gets no number, only the reason (frameworks/screener/THEME_BOARD.md §12). */

/** What the figure is. EBITDA, revenue and a cost are before tax by what they are. */
export const IMPACT_BASES = ['after_tax', 'before_tax', 'ebitda', 'revenue', 'cost', 'not_stated'] as const
export type ImpactBasis = typeof IMPACT_BASES[number]

export interface ImpactPage { url: string; publisher: string; published: string | null; opened: string; place?: string }
/** The change in the figure over a year, in millions of the rule's currency, at the two ends of the price range. */
export interface ImpactRange { low: number; high: number }
/** The company's own rule next to what it was used for. A rule for one dollar says little about twenty. */
export interface ImpactRule {
  /** The price the page writes it for: "Brent", "jet fuel". Another one than the theme's has `assumes`. */
  price: string
  /** "$ a barrel", or "%". The amounts below are in it. */
  unit: string
  /** The change it is written for, and the largest it was used for here. */
  per: number
  used: number
  /** The price the page writes it at, and the prices it was used at. Two equal ends are one price. */
  written?: ImpactRange
  at?: ImpactRange
  /** Used at a price outside the range the page writes it for. */
  stretched?: true
}
export interface CompanyImpact {
  metric: string
  basis: ImpactBasis
  currency: string
  rule: ImpactRule
  /** The year the rule is written for. */
  year: string
  /** Why the rule is not current any more. Absent: nothing known against it today. */
  old?: string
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
  /** `now` beside the figure the company itself expects, for its size only. It is no change from that outlook: the price the
   *  outlook was made at is not known. */
  now_of?: { low_pct: number; high_pct: number; value_m: number; period: string }
}

/** `via`: who retells the forecast, where the page is not the forecaster's own. */
export interface ImpactCall { name: string; value: number; url?: string; published?: string; via?: string }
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
const isCall = (v: unknown) => obj(v) && text(v.name) && num(v.value) && (v.url === undefined || web(v.url)) && [v.published, v.via].every((x) => x === undefined || text(x))
const isRule = (v: unknown): v is ImpactRule => obj(v) && text(v.price) && text(v.unit) && num(v.per) && num(v.used) && (v.written === undefined || isRange(v.written) && isRange(v.at)) && (v.stretched === undefined || v.stretched === true)
const isCompany = (v: unknown): v is CompanyImpact => obj(v) && text(v.metric) && IMPACT_BASES.includes(v.basis) && text(v.currency) && isRule(v.rule) && text(v.year) && (v.old === undefined || text(v.old)) && text(v.says) && text(v.gap) && isPage(v.page)
  && (v.assumes === undefined || text(v.assumes)) && (v.past === undefined || isRange(v.past)) && (v.now === undefined || isRange(v.now))
  && (v.past_of === undefined || obj(v.past_of) && num(v.past_of.low_pct) && num(v.past_of.high_pct) && num(v.past_of.income_m) && text(v.past_of.end) && web(v.past_of.url))
  && (v.now_of === undefined || obj(v.now_of) && num(v.now_of.low_pct) && num(v.now_of.high_pct) && num(v.now_of.value_m) && text(v.now_of.period))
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
