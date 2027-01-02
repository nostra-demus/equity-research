import type { FastifyInstance } from 'fastify'
import { countryFromExchange } from '../../shared/listing-market'
import { REPO_ROOT } from './config'
import { barsPrograms } from './news/sources/approved-domains'
import { baseTicker, coreCompanyName, directorySuffixes } from './news/symbology'
import { listSwarms, swarmById } from './swarms'
import { readRepoJson, readThemeBoard } from './theme-board'
import type { FilingFacts } from './filing-facts'
import type { Listed, SourceStatus } from './source-store'
import type { FinvizData } from '../../shared/finviz-data'
import type { ModelEvent, ModelRow, SignalId } from '../../shared/universe-model'
import type { WindowNews } from './universe-events'
import type { SourceStatusRow } from '../../shared/source-status'
import type { InvestorTheme } from '../../shared/theme-board'
import type { ScreenImpact } from '../../shared/theme-impact'
import { CLAIM_BY, LINK_KINDS, newsSays, officialFor, type MoreId, type ScreenCompany, type ScreenGroup, type ScreenLink, type ScreenMore, type ScreenNews, type ScreenNewsRead, type ScreenSide, type ScreenSource, type SharePriceNow, type SourceId, type Sourced, type ThemeScreenRead } from '../../shared/theme-screen'
import { PRICE_YEAR_MS, heldPart, marketSymbol, recentClose, splitIn, type MarketLine, type SecMarket } from './sec-market'
import { newestPrice, type PriceFeed, type SharePrices } from './share-prices'
import { insiderTrades, type InsiderTrades, type SecInsiders } from './sec-insiders'
import { COUNTRY } from './sec-companies'
import { parseImpactMap, themeImpact } from './theme-impact'

// The company screen of a theme. The board says which sectors gain and lose; the map (screen_map.json, checked
// by scripts/validate_screen_map.py) says which listed companies sit in each of those rows and who supplies
// them; the numbers are the ones the engine already collects for every US-listed company above $2bn, plus what
// companies, and the funds that hold them, file with the SEC. Nothing here asks a model, rates a company, or
// fetches anything for one reader: it joins what is already on disk.

const MAX_MAP_BYTES = 2 * 1024 * 1024
const MIN_PEERS = 5
const NEWS_PER_POINT = 3

export interface MapWhere { countries?: string[]; not_countries?: string[]; min_debt_to_equity?: number; max_net_margin?: number; min_price_to_sales?: number }
/** What a page somebody opened says about a company in a row (THEME_BOARD.md §11). */
export interface MapLink { verdict: 'shown' | 'partly'; says: string; gap: string; url: string; publisher: string; by: typeof CLAIM_BY[number]; published: string | null; opened: string }
export interface MapMembers { industries?: string[]
  /** 'all': being in the industry is the link itself. 'some', or nothing: only part of it fits, and nobody said which. */
  covers?: 'all' | 'some'
  /** Companies the industries would bring in that do not belong. */
  not?: { ticker: string; name: string; why: string; url?: string }[]
  companies?: { ticker: string; name: string; link?: MapLink }[]; where?: MapWhere; none_listed?: string }
export interface MapRow extends MapMembers { side: 'beneficiary' | 'harmed'; sub_sector: string; ai_undercuts?: true }
export interface MapSupplier extends MapMembers { label: string; feeds: string }
export interface ScreenMap { themes: { theme_id: string; rows: MapRow[]; suppliers: MapSupplier[] }[] }

/** Runtime shape check. The publish gate is the full one; this only makes sure the join cannot trip. */
export function parseScreenMap(value: unknown): { ok: true; map: ScreenMap } | { ok: false; errors: string[] } {
  const v = value as any
  if (!v || v.schema_version !== 'theme-screen-map/v1' || !Array.isArray(v.themes)) return { ok: false, errors: ['The company map has an unexpected form.'] }
  const words = (x: unknown) => typeof x === 'string' && !!x.trim()
  const list = (x: unknown) => x === undefined || Array.isArray(x) && x.every(words)
  const level = (x: unknown) => x === undefined || typeof x === 'number' && Number.isFinite(x)
  const page = (l: any) => l === undefined || l && ['shown', 'partly'].includes(l.verdict) && words(l.says) && words(l.gap) && words(l.url) && /^https:\/\//.test(l.url) && words(l.publisher) && CLAIM_BY.includes(l.by) && (l.published === null || words(l.published)) && words(l.opened)
  const companies = (x: unknown) => x === undefined || Array.isArray(x) && x.every((c: any) => c && words(c.ticker) && words(c.name) && page(c.link))
  const members = (m: any) => m && list(m.industries) && companies(m.companies) && companies(m.not) && (m.covers === undefined || m.covers === 'all' || m.covers === 'some')
    && (m.none_listed === undefined || words(m.none_listed))
    && (m.where === undefined || m.where && list(m.where.countries) && list(m.where.not_countries) && level(m.where.min_debt_to_equity) && level(m.where.max_net_margin) && level(m.where.min_price_to_sales))
  const errors: string[] = []
  for (const t of v.themes) {
    if (!t || !words(t.theme_id) || !Array.isArray(t.rows) || !Array.isArray(t.suppliers)) { errors.push('A theme in the company map has an unexpected form.'); continue }
    if (!t.rows.every((r: any) => members(r) && ['beneficiary', 'harmed'].includes(r.side) && words(r.sub_sector))) errors.push(`${t.theme_id}: a row has an unexpected form.`)
    if (!t.suppliers.every((s: any) => members(s) && words(s.label) && words(s.feeds))) errors.push(`${t.theme_id}: a supplier group has an unexpected form.`)
  }
  return errors.length ? { ok: false, errors } : { ok: true, map: v as ScreenMap }
}

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
const LEGAL_WORDS = new Set(['the', 'inc', 'incorporated', 'corp', 'corporation', 'co', 'company', 'ltd', 'limited', 'plc', 'llc', 'lp', 'sa', 'se', 'nv', 'ag', 'adr', 'ads', 'group', 'holding', 'holdings'])
const nameWords = (name: string) => name.toLowerCase().replace(/[.'’]/g, '').split(/[^a-z0-9]+/).filter((w) => w && !LEGAL_WORDS.has(w))
/** A ticker can be reused by another company, so a listed name is taken only when it fits the provider's name too:
 *  the same beginning, or every word of the one in the other, whatever the order. The provider files Eli Lilly as
 *  "Lilly(Eli) & Co" and Disney as "Walt Disney Co". Only for names that already share a ticker. */
export function sameCompany(listed: string, provider: string): boolean {
  if (plain(listed) && plain(provider).startsWith(plain(listed))) return true
  const a = nameWords(listed.replace(/\([^)]*\)/g, ' ')); const b = nameWords(provider)
  const within = (x: string[], y: string[]) => x.length > 0 && x.every((w) => y.includes(w))
  return within(a, b) || within(b, a)
}

/** A covered company as the engine holds it. `window`: what the whole news window holds behind the newest reports. */
export type ScreenRow = ModelRow & { window: WindowNews | null }
/** `failed` is set only when there is no list at all. */
export interface ScreenUniverse { rows: ScreenRow[]; news: ScreenNewsRead; failed: { retry_at: string | null } | null; closed?: true
  /** The rows come from the SEC's files, read at `at`. */
  listed?: { at: string; no_industry: number; carried: number } }

/** A company listed only outside the US, in the numbers that are free there: its home exchange's (taiwan-facts.ts), or its
 *  own yearly report's (europe-facts.ts). The rest of what the screen measures is shown as not known. */
export type HomeCompany = Pick<ScreenCompany, 'ticker' | 'name' | 'industry' | 'country' | 'exchange' | 'sources' | 'sales_musd' | 'sales_growth_pct' | 'return_pct' | 'return_basis' | 'gross_margin_pct' | 'trailing_pe' | 'loss_making'>
  & { market_cap_musd: number; net_margin_pct: number | null; price_to_sales: number | null; filing?: ScreenCompany['filing']
    /** Its ticker in the US, where it trades there too. That line is the company then, with more numbers behind it. */
    us_ticker?: string
    /** What it has for the filters a reader can add. */
    more?: ScreenMore }

/** `long_debt_only`: the debt is the long-term part alone, so the whole can be more, never less. `home`: it has numbers from its
 *  home market, so it says nothing about what is known of the companies that trade in the US alone. */
type Facts = Omit<ScreenCompany, 'groups' | 'named' | 'ai_undercut'> & { debt_to_equity: number | null; long_debt_only?: true; home?: true; net_margin_pct: number | null; price_to_sales: number | null }

/** One field of a company, from the newest table that carries it. */
function field(finviz: FinvizData | undefined, kind: 'numbers' | 'text', key: string): number | string | null { return found(finviz, kind, key)?.value ?? null }
function found(finviz: FinvizData | undefined, kind: 'numbers' | 'text', key: string): { at: string; value: number | string | null } | null {
  let best: { at: string; value: number | string | null } | null = null
  for (const view of Object.values(finviz ?? {})) {
    if (!view || !Object.hasOwn(view[kind], key)) continue
    if (!best || view.retrieved_at > best.at) best = { at: view.retrieved_at, value: view[kind][key] }
  }
  return best
}

/** The days after the end of a filing's quarter in which a reading of Finviz is about that same quarter. Results are out
 *  about forty days after a quarter ends: read before that, Finviz still has the quarter before it, and from 115 days on it
 *  can have the next one. The two then say different things without either being wrong. The day it was read counts, not
 *  today: its numbers are no longer updated. */
type Span = { from: number; until: number }
const RESULTS: Span = { from: 40, until: 115 }
/** The fund reports of a quarter are out 45 days after it, and stand until the next ones are. */
const FUNDS: Span = { from: 45, until: 170 }
const ANY_DAY: Span = { from: -Infinity, until: Infinity }
/** A company that files every quarter has a newer report within 200 days of a quarter's end, and one that files once a year
 *  within 490 days of the year's. Accounts older than that say nothing about now: the next ones are missing. */
const OLD_ACCOUNTS = { quarterly: 200 * 86_400_000, yearly: 490 * 86_400_000 }
/** How far a share stands below its high changes with every price. */
const FRESH_PRICE_MS = 48 * 60 * 60_000
/** How far two sources may be apart and still say the same: points for a percentage, a share of it for an amount. A price
 *  change is held against the price it leads to, because +200% and +210% are nearly the same price. */
const APART = { size: 0.15, sales: 0.15, price: 0.1, return: 5, margin: 5, growth: 3, owners: 10 } as const
const apart = (key: keyof typeof APART, a: number, b: number) => Math.abs(a - b) / (key === 'size' || key === 'sales' ? Math.abs(a) : key === 'price' ? 100 + a : 1)
type Read = { value: number; at: string
  /** Who gives it, where that is not the official source for its kind, and what a second one of the same rank says. */
  from?: SourceId; second?: { value: number; at: string; from: SourceId } }
/** One number from two sources. The official one goes first; `lead` names the other one where every company of a list must
 *  be measured the same way. The other fills in when the first has nothing. Two readings of different quarters are never
 *  held against each other: the newer one stands alone. Only an amount stays with its lead, because a rank needs one measure. */
function settle(key: Sourced & keyof typeof APART, official: Read | null, finviz: Read | null, span: Span, lead: 'official' | 'finviz' = 'official'): { value: number | null; source?: ScreenSource } {
  const days = official && finviz ? (Date.parse(finviz.at) - Date.parse(official.at)) / 86_400_000 : 0
  const [older, newer] = [days < span.from, days >= span.until]
  const leads = lead === 'finviz' && (!older || key === 'size' || key === 'sales')
  const first = finviz && (!official || newer || leads) ? 'finviz' : officialFor(key)
  const [used, other] = first === 'finviz' ? [finviz, official] : [official, finviz]
  if (!used) return { value: null }
  const source: ScreenSource = { from: used.from ?? first, at: used.at.slice(0, 10) }
  if (other && !older && !newer) Object.assign(source, { agrees: apart(key, used.value, other.value) <= APART[key], other: round(other.value), other_at: other.at.slice(0, 10) })
  else if (used.second) Object.assign(source, { agrees: true, other: round(used.second.value), other_at: used.second.at.slice(0, 10), other_from: used.second.from })
  return { value: used.value, source }
}
/** The change over a year from the SEC's close of a year ago to a price of today. A split in between shows as a jump, and
 *  so does a crash. After a jump there is a number only where one of the two readings is the one Finviz has. */
function yearChange(line: MarketLine | undefined, price: Read | null, finviz: Read | null): Read | null {
  if (!line || !price || price.value <= 0) return null
  const day = Date.parse(price.at) - PRICE_YEAR_MS
  const [near] = line.year_ago.map(([d, p]) => ({ p, off: Math.abs(Date.parse(d) - day) })).sort((a, b) => a.off - b.off)
  if (!near || near.off > 6 * 86_400_000) return null
  const change = (split: number) => (price.value * split / near.p - 1) * 100
  const split = line.split * splitIn(line.last[1], price.value)
  const value = split === 1 ? change(1) : [change(split), change(1)].find((v) => finviz && apart('price', finviz.value, v) <= APART.price)
  return value === undefined ? null : { value, at: price.at }
}
const round = (v: number, places = 1) => { const f = 10 ** places; return Math.round(v * f) / f }
function middle(values: number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b); const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** The measured facts for every covered company. Industry rank and the peers' middle P/E need the whole list,
 *  so they are worked out here once and not per theme. */
export function companyFacts(rows: ScreenRow[], filings: FilingFacts | null, now = Date.now(), market: SecMarket | null = null, home: HomeCompany[] = [], insiders: Map<string, InsiderTrades> | null = null, feeds: Partial<Record<PriceFeed, SharePrices | null>> = {}): Map<string, Facts> {
  // Two share classes of one company (GOOG and GOOGL) are one company. The more traded line stands for both, or the one
  // the funds hold more of where no trading is known, and either ticker finds it.
  const issuers = new Map<string, ScreenRow[]>()
  for (const row of rows) {
    const issuer = plain(row.company) || row.ticker
    const lines = issuers.get(issuer)
    if (lines) lines.push(row); else issuers.set(issuer, [row])
  }
  const traded = (row: ModelRow) => (field(row.finviz, 'numbers', 'averageVolume') as number | null) ?? market?.lines[marketSymbol(row.ticker)]?.funds ?? 0
  const lines = [...issuers.values()].map((group) => ({ row: [...group].sort((a, b) => traded(b) - traded(a) || a.ticker.localeCompare(b.ticker))[0], group }))
  const listed = lines.map(({ row, group }) => {
    const n = (key: string) => field(row.finviz, 'numbers', key) as number | null
    const t = (key: string) => { const v = field(row.finviz, 'text', key); return typeof v === 'string' && v.trim() ? v.trim() : null }
    // Who the company is: by the SEC's files, or by the last list read at Finviz until those are there.
    const who = row.listing ?? { industry: t('industry'), country: t('country'), exchange: t('exchange'), american: /S&(amp;)?P\s*500/i.test(t('index') ?? ''), files_10k: t('country') === 'USA' || /S&(amp;)?P\s*500/i.test(t('index') ?? '') }
    const { industry } = who
    const financial = row.listing ? row.listing.financial : t('sector') === 'Financial'
    const r = (key: string): Read | null => { const v = found(row.finviz, 'numbers', key); return typeof v?.value === 'number' ? { value: v.value, at: v.at } : null }
    const cap = n('marketCap'); const ps = n('PS')
    // The company's own accounts, filed under whichever of its tickers the SEC lists.
    const filed = [row, ...group].map((x) => filings?.companies[x.ticker]).find((x) => x?.accounts || x?.order_book || x?.plant)
    const reported = filed?.accounts
    // A foreign company need not give quarters. Where its newest figures are a quarter's, it does, and its twelve months are no full year.
    const yearly = !who.files_10k && !reported?.quarterly
    const aged = reported && now - Date.parse(reported.end) > OLD_ACCOUNTS[yearly ? 'yearly' : 'quarterly'] ? { end: reported.end, url: reported.url } : undefined
    // What a bank earns under contracts is its fees, without the interest, and a landlord's is without the rent. Neither is its
    // sales. A property trust whose contracts are all of it (hotels, data centres) makes less than it sells.
    const partly = !!reported?.contracts_only && (/^Banks/.test(industry ?? '') || /^REIT/.test(industry ?? '') && (reported.net_income ?? 0) > (reported.sales ?? 0))
    const book = aged ? undefined : partly ? { ...reported!, sales: undefined, quarter_sales: undefined, year: reported!.year && { ...reported!.year, sales: undefined } } : reported
    const own = (value: number | null | undefined): Read | null => (book && value !== null && value !== undefined && Number.isFinite(value) ? { value, at: book.end } : null)
    const of = (part: number | undefined, whole: number | undefined) => (part !== undefined && whole !== undefined && whole > 0 ? part / whole * 100 : null)
    // A year's income on equity, or on equity and long-term debt together, both on the year's last day. Income and equity are
    // the shareholders' own: neither has the part of a subsidiary that belongs to others. Finviz makes the same two sums.
    const invested = financial ? book?.equity : book?.equity !== undefined && book.long_term_debt !== undefined ? book.equity + book.long_term_debt : undefined
    const sources: Facts['sources'] = {}
    const take = (key: Sourced & keyof typeof APART, official: Read | null, finviz: Read | null, lead?: 'finviz', span = RESULTS) => {
      const { value, source } = settle(key, official, finviz, span, lead)
      if (source) sources[key] = source
      return value === null ? null : key === 'size' || key === 'sales' ? value : round(value)
    }
    const price = n('price')
    const line = market?.lines[marketSymbol(row.ticker)]
    const reports = market?.funds
    // The newest price: of the last session, or the SEC's newest close where neither CNBC nor Yahoo has one. The shares of the
    // filing and the closes of a year ago belong to the share as the SEC last saw it. After a jump since then that can be a
    // split, nobody can say from here what they are worth, and where the two sources are far apart neither is proven: the
    // price is shown, and nothing is worked out from it.
    const seen = line && recentClose(line, now) ? line : undefined
    const live = newestPrice(row.ticker, feeds, now)
    const unsure = !!live && (live.other?.agrees === false || !!seen && splitIn(seen.last[1], live.price) !== 1)
    const today = !seen || unsure ? null : live ? { value: live.price, at: live.at, from: live.from as SourceId, other: live.other } : { value: seen.last[1], at: seen.last[0], from: 'closes' as const, other: undefined }
    /** A number that turns on the price, and the same one at the other source's price. */
    const priced = (make: (price: number) => number): Read | null => today && { value: make(today.value), at: today.at, from: today.from, ...(today.other ? { second: { value: make(today.other.price), at: today.other.at, from: today.other.from } } : {}) }
    const share_price: SharePriceNow | null = live ? { value: round(live.price, 2), at: live.at, from: live.from, ...(live.close ? { close: true as const } : {}), ...(live.other && !live.other.agrees ? { other: { value: round(live.other.price, 2), from: live.other.from } } : {}) }
      : seen ? { value: seen.last[1], at: seen.last[0], from: 'closes', close: true } : null
    // That price on all shares of the company. Only for one that files like an American company:
    // the US share of the others can stand for several of their own.
    const part = who.files_10k ? heldPart(book, group.map((g) => market?.lines[marketSymbol(g.ticker)]), line, now) : null
    const whole = part !== null
    const size = take('size', whole ? priced((price) => price * book!.shares! / 1e6) : null, r('marketCap'), 'finviz', ANY_DAY)
    // Finviz leads on both: it has every company, measured the same way, and corrects a price for splits.
    const back = take('return', own(of(book?.net_income, invested)), r(financial ? 'roe' : 'roi'))
    // Without its long-term debt the return is not known, but debt can only make it smaller: it is at most the income on equity
    // alone, and never above zero after a loss.
    const most = back === null && !financial && book?.net_income !== undefined && book.equity !== undefined && book.equity > 0 && book.long_term_debt === undefined ? round(Math.max(0, book.net_income / book.equity * 100)) : undefined
    // A year before today's price, or else before the SEC's newest close.
    const since = today && live ? yearChange(line, today, null) : null
    const from = since && today!.value / (1 + since.value / 100)
    const year = from ? priced((price) => (price / from - 1) * 100) : seen?.before && !unsure ? { value: (seen.last[1] / seen.before[1] - 1) * 100, at: seen.last[0] } : null
    const change = take('price', yearChange(line, r('price'), r('perf52w')) ?? year, r('perf52w'), 'finviz', ANY_DAY)
    // The funds' shares at today's price, against the whole company's. That also holds where one US share stands for
    // several of the company's own. Two listed classes are two lines for the funds and one company here, so not then.
    const held = reports && line?.funds && group.length === 1 && price !== null && cap !== null && cap > 0 && splitIn(line.last[1], price) === 1 ? line.funds * price / (cap * 1e6) * 100 : null
    // What they held on the quarter's last day, against the average of the filing's quarter, not of a later count.
    const own_part = reports && whole && book!.average && Math.abs(Date.parse(book!.end) - Date.parse(reports.end)) <= 100 * 86_400_000 ? part! * book!.shares! / book!.average : null
    // Lent-out shares are reported twice, so a little over 100 is real. Far over it, the two do not belong together.
    const funds = take('owners', reports && held && held <= 130 ? { value: held, at: reports.end } : own_part !== null && own_part <= 130 ? { value: own_part, at: reports!.end } : null, r('instOwn'), 'finviz', FUNDS)
    // A rank needs one measure for the whole industry. Banks file their sales after interest, Finviz counts it all.
    const sales = take('sales', own(book?.sales && book.sales / 1e6), cap !== null && ps !== null && ps > 0 ? { value: cap / ps, at: r('PS')!.at } : null, 'finviz')
    // A property trust writes down buildings that keep their value, so its P/E says little. No P/E is shown.
    const forward = industry?.startsWith('REIT') ? null : n('forwardPE')
    // News is filed under one ticker, so a report about the company can sit under any of its share classes. With
    // nothing found, the answer is "none" only when every class could be looked up.
    const newest = (events: ModelEvent[]): ScreenNews[] => [...new Map(events.map((e) => [e.url, e])).values()].sort((a, b) => b.reported_at.localeCompare(a.reported_at)).slice(0, NEWS_PER_POINT)
      .map((e) => ({ headline: e.headline, url: e.url, source: e.source, reported_at: e.reported_at, direction: e.direction }))
    const news = (...ids: SignalId[]): ScreenNews[] | null => {
      const found = newest(group.flatMap((r) => ids.flatMap((id) => r.signals?.[id] ?? [])))
      return found.length || group.every((r) => r.signals !== null) ? found : null
    }
    // A report whose direction is not known or is mixed is not a clean record: with no red flag beside it, the
    // answer is "not known", never "no red flag".
    const adverse = (kind: 'governance' | 'legal') => {
      const bad = newest(group.flatMap((r) => r.window?.[kind].bad ?? []))
      return bad.length || group.every((r) => r.window !== null && !r.window[kind].unclear) ? bad : null
    }
    // One results day brings good and bad reports. The newest three can all be one side of it, so the newest report of
    // every other side is put in with them, and the page can tell a mixed answer from a clean one.
    const outlook = (): ScreenNews[] | null => {
      const shown = news('guidance', 'results')
      if (!shown) return null
      const sides = newest(group.flatMap((r) => r.window?.outlook ?? [])).filter((n) => !shown.some((s) => s.direction === n.direction))
      return [...shown, ...sides].sort((a, b) => b.reported_at.localeCompare(a.reported_at))
    }
    const forecast = forward !== null && forward > 0 ? r('forwardPE') : null
    // Nobody forecasts it: the year it has reported stands in, and says so.
    const trailing = forward || industry?.startsWith('REIT') ? null
      : (n('PE') ?? 0) > 0 ? { ...r('PE')!, from: 'finviz' as const } : book?.net_income && book.net_income > 0 && size !== null ? { value: round(size * 1e6 / book.net_income, 2), at: book.end, from: 'filing' as const } : null
    const long = r('sales5Years'); const span = book?.year
    const five = long ? { ...long, from: 'finviz' as const } : span?.sales && span.sales_before ? { value: ((span.sales / span.sales_before) ** (1 / 5) - 1) * 100, at: span.end, from: 'filing' as const } : null
    if (five) sources.growth5 = { from: five.from, at: five.at.slice(0, 10) }
    if (forecast ?? trailing) sources.earnings = { from: trailing?.from ?? 'finviz', at: (forecast ?? trailing)!.at.slice(0, 10) }
    /** The same from its own filing. A year's cash and dividends stand against the size of today. More
     *  cash out than in is a number too, below zero. */
    const filedMore = (): ScreenMore | null => {
      const values: ScreenMore['values'] = {}; const read: ScreenMore['read'] = {}
      const put = (id: MoreId, v: number | null | undefined, at: string, places = 1) => { if (v !== null && v !== undefined && Number.isFinite(v)) { values[id] = round(v, places); read[id] = at } }
      const full = book?.year; const yielded = (cash: number | undefined) => (cash !== undefined && size ? cash / (size * 1e6) * 100 : null)
      // Declared on one share, it stands against the price of one, unless a split came in between.
      const one = full?.per_share !== undefined && whole && today && !(line!.jump && line!.jump > full.end) ? full.per_share / today.value * 100 : null
      if (full) put('dividend', yielded(full.dividends) ?? one, full.end)
      if (book && !financial) {
        put('operating_margin', of(book.operating_income, book.sales), book.end)
        if (book.debt !== undefined && book.equity && book.equity > 0) put('debt', book.debt / book.equity, book.end, 2)
        if (full) put('cash_yield', yielded(full.free_cash), full.end)
      }
      // The feed's own high of the year, where it holds the one the SEC's closes show. Without it, both numbers are the SEC's.
      const high = seen?.high && !unsure ? [live, live?.other].find((p) => p?.high && p.high >= seen.high![1] * 0.98) ?? 'closes' : null
      if (high === 'closes') put('below_high', (1 - seen!.last[1] / seen!.high![1]) * 100, seen!.last[0])
      else if (high) put('below_high', (1 - high.price / high.high!) * 100, high.at.slice(0, 10))
      const days = Object.values(read).sort()
      return days.length ? { from: 'filing', at: days[0], values, ...(days[0] === days[days.length - 1] ? {} : { read }), ...(high ? { by: { below_high: high === 'closes' ? 'closes' : high.from } } : {}) } : null
    }
    // For the filters a reader can add. A bank's debt is its stock in trade and its cash flow is its customers' money,
    // so neither says anything there. Finviz leaves a price to cash flow empty where the company spends more than it earns.
    const more = (): ScreenMore | null => {
      const values: ScreenMore['values'] = {}; const read: ScreenMore['read'] = {}; const old: ScreenMore['old'] = {}
      const put = (id: MoreId, key: string, make: (v: number) => number | null = (v) => v, places = 1) => { const v = r(key); const made = v && make(v.value); if (v && made !== null && Number.isFinite(made)) { values[id] = round(made, places); read[id] = v.at.slice(0, 10) } }
      put('operating_margin', 'operMargin'); put('profit_forecast', 'epsYoY1'); put('dividend', 'dividendYield'); put('short', 'shortInterestShare')
      if (!financial) { put('debt', 'debtEq', (v) => (v >= 0 ? v : null), 2); put('cash_yield', 'PFCF', (v) => (v > 0 ? 100 / v : null)) }
      put('target', 'targetPrice', (v) => (price !== null && price > 0 && v > 0 ? (v / price - 1) * 100 : null))
      // This one moves with the price every day, so an old reading is no reading.
      const high = r('high52w')
      if (high && now - Date.parse(high.at) >= FRESH_PRICE_MS) old.below_high = high.at.slice(0, 10)
      else put('below_high', 'high52w', (v) => Math.max(0, -v))
      const days = Object.values(read).sort()
      if (!days.length && !old.below_high) return filedMore()
      return days.length || old.below_high ? { from: 'finviz', at: days[0] ?? old.below_high!, values, ...(days[0] === days[days.length - 1] ? {} : { read }), ...(old.below_high ? { old } : {}) } : null
    }
    // The insiders of a foreign company can report at home instead, so nobody can say from the SEC's files that none bought.
    const trades = who.files_10k ? group.map((g) => insiders?.get(g.ticker)).find(Boolean) : undefined
    if (trades) sources.trades = { from: 'insiders', at: trades.end }
    const facts: Facts = {
      ticker: row.ticker, name: row.company, industry, country: who.country, ...(who.american ? { american: true as const } : {}),
      // The SEC writes plain "NYSE" for its smaller sister markets too, so it only stands in.
      exchange: who.exchange ?? filed?.exchange ?? null, covered: true, sources,
      ...(aged ? { old_filing: aged } : {}), ...(most === undefined ? {} : { return_most: most }),
      filing: book ? { end: book.end, url: book.url, ...(yearly ? { yearly: true as const } : {}), ...(sources.return?.from === 'filing' ? { return_of: { income: book.net_income!, equity: book.equity!, ...(financial ? {} : { debt: book.long_term_debt! }), ...(book.income_year ? { year: book.income_year } : {}) } } : {}) } : null, share_price, market_cap_musd: size === null ? null : round(size, 1), sales_musd: sales === null ? null : round(sales, 0),
      return_pct: back, return_basis: financial ? 'equity' as const : 'capital' as const, gross_margin_pct: take('margin', own(of(book?.gross_profit, book?.sales)), r('grossMargin')),
      sales_rank: null, sales_share_pct: null, industry_size: null,
      forward_pe: forecast?.value ?? null, trailing_pe: trailing?.value ?? null,
      // A negative forward P/E is a forecast loss, whatever last year earned. Without one, last year's loss decides. Where
      // the market value is not known either, nobody has a P/E, and a loss alone takes no company out.
      loss_making: !industry?.startsWith('REIT') && (forward ? forward < 0 : (n('eps') ?? (size === null ? null : book?.net_income) ?? 0) < 0),
      pe_vs_peers_pct: null, peer_pe: null,
      sales_growth_pct: take('growth', own(book?.quarter_sales && (book.quarter_sales.now / book.quarter_sales.prior - 1) * 100), r('salesQoQ')), sales_growth_5y_pct: five === null ? null : round(five.value),
      order_book: filed?.order_book ?? null, plant: filed?.plant ?? null,
      insider_own_pct: n('insiderOwn'), insider_trades: trades ? { bought: trades.bought, sold: trades.sold } : null, institutions_own_pct: funds, price_change_1y_pct: change, more: more(),
      in_news: group.some((r) => Object.values(r.signals ?? {}).some((reports) => reports?.length)),
      contracts: news('contracts'), guidance: outlook(),
      red_flags: adverse('governance'), legal: adverse('legal'), capacity: news('capacity'),
      debt_to_equity: n('debtEq') ?? (book?.equity && book.equity > 0 && (book.debt ?? book.long_term_debt) !== undefined ? round((book.debt ?? book.long_term_debt)! / book.equity, 2) : null), ...(n('debtEq') === null && book?.debt === undefined ? { long_debt_only: true as const } : {}), net_margin_pct: n('netMargin') ?? of(book?.net_income, book?.sales), price_to_sales: ps ?? (size !== null && book?.sales ? round(size * 1e6 / book.sales, 2) : null),
    }
    // Two banks can file two different lines as their sales, so their own filings give no place in the industry.
    const unranked = financial && sources.sales?.from !== 'finviz'
    return { tickers: group.map((r) => r.ticker), industry, sales: unranked ? null : sales, unranked, facts }
  })
  // A company in both lists is there once, as its US line, and its home ticker finds that one. Many of them file no accounts
  // the SEC counts together. Theirs then come from home, with their source. What turns on a share price does not: the share
  // at home is another instrument, with a price of its own. The whole company's size is the same either way.
  const inUs = new Map(listed.flatMap((b) => b.tickers.map((ticker) => [ticker, b] as const)))
  for (const c of home) {
    const b = c.us_ticker ? inUs.get(c.us_ticker) : undefined
    if (!b) continue
    b.tickers.push(c.ticker)
    const f = b.facts; f.home = true
    if (f.filing) continue // its own accounts at the SEC stand alone: one company, one report behind its numbers
    if (f.return_pct === null) f.return_basis = c.return_basis
    if (f.debt_to_equity === null && c.more?.values.debt !== undefined) { f.debt_to_equity = c.more.values.debt; delete f.long_debt_only }
    for (const [key, source] of HOME_FILLS) if (f[key] === null && c[key] !== null) { f[key] = c[key]; if (source && c.sources[source]) f.sources[source] = c.sources[source] }
    b.sales ??= f.sales_musd
    f.net_margin_pct ??= c.net_margin_pct; f.filing = c.filing ?? null
    if (f.filing) delete f.old_filing
    if (f.return_pct !== null) delete f.return_most
  }
  const base = [...listed, ...home.filter((c) => !c.us_ticker || !inUs.has(c.us_ticker)).map(({ us_ticker: _us, ...c }) =>
    ({ tickers: [c.ticker], industry: c.industry, sales: c.sales_musd, facts: { ...NOTHING, ...c, covered: true, home: true as const, debt_to_equity: c.more?.values.debt ?? null } satisfies Facts as Facts }))]
  const industries = new Map<string, typeof base>()
  for (const b of base) if (b.industry) industries.set(b.industry, [...(industries.get(b.industry) ?? []), b])
  const usLines = new Map<unknown, typeof listed[number]>(listed.map((b) => [b, b]))
  for (const members of industries.values()) {
    // Every company of the US list without a sales figure can stand in front of everybody who has one. So a place is then a
    // first and a last one. Where the line filed as sales is not the same for all of them (banks), there is no place at all.
    const open = members.filter((m) => m.sales === null && usLines.has(m))
    const sold = open.some((m) => usLines.get(m)!.unranked) ? [] : members.filter((m) => m.sales !== null).sort((a, b) => b.sales! - a.sales!)
    const total = sold.reduce((sum, m) => sum + m.sales!, 0)
    sold.forEach((m, i) => {
      m.facts.industry_size = sold.length + open.length
      if (open.length) { m.facts.sales_place = [i + 1, i + 1 + open.length]; return }
      m.facts.sales_rank = i + 1; m.facts.sales_share_pct = total > 0 ? round(m.sales! / total * 100) : null
    })
    // One measure for all of them: next year's earnings where anyone has a forecast, or else the last year's.
    const basis = members.some((x) => x.facts.forward_pe !== null) ? 'forward_pe' as const : 'trailing_pe' as const
    const known = members.flatMap((m) => { const pe = m.facts[basis]; return pe === null ? [] : [{ m, pe }] })
    for (const m of members) {
      const peers = known.filter((p) => p.m !== m).map((p) => p.pe)
      const peer = peers.length >= MIN_PEERS ? middle(peers) : null
      if (peer === null) continue
      m.facts.peer_pe = round(peer)
      const mine = m.facts[basis]; if (mine !== null) m.facts.pe_vs_peers_pct = round((mine / peer - 1) * 100)
    }
  }
  return new Map(base.flatMap((b) => b.tickers.map((ticker) => [ticker, b.facts] as const)))
}

const HOME_FILLS = [['market_cap_musd', 'size'], ['sales_musd', 'sales'], ['return_pct', 'return'], ['gross_margin_pct', 'margin'], ['sales_growth_pct', 'growth']] as const
const NEEDS = [['min_debt_to_equity', 'debt_to_equity', 'debt figure'], ['max_net_margin', 'net_margin_pct', 'profit margin'], ['min_price_to_sales', 'price_to_sales', 'price to sales']] as const
function fits(f: Facts, where: MapWhere | undefined): boolean {
  if (!where) return true
  // A row that is about, say, indebted companies takes only those known to be indebted: an unknown is not a match.
  if (where.countries && !(f.country && where.countries.includes(f.country))) return false
  if (where.not_countries && !(f.country && !where.not_countries.includes(f.country))) return false
  // The long-term part alone reaches the level or leaves the question open, and an open one is no match either.
  if (where.min_debt_to_equity !== undefined && !(f.debt_to_equity !== null && f.debt_to_equity >= where.min_debt_to_equity)) return false
  if (where.max_net_margin !== undefined && !(f.net_margin_pct !== null && f.net_margin_pct <= where.max_net_margin)) return false
  if (where.min_price_to_sales !== undefined && !(f.price_to_sales !== null && f.price_to_sales >= where.min_price_to_sales)) return false
  return true
}

/** What a row asks of its industries, in words that follow "companies with" on the page. */
function conditionOf(where: MapWhere | undefined, f: Facts): string | null {
  if (!where) return null
  const { min_debt_to_equity: debt, max_net_margin: margin, min_price_to_sales: price } = where
  const words = [...(debt === undefined ? [] : [`debt to equity of ${debt} or more`]), ...(margin === undefined ? [] : [margin === 0 ? 'no profit' : `a net margin of ${margin}% or less`]), ...(price === undefined ? [] : [`a price to sales of ${price} or more`]),
    ...((where.countries || where.not_countries) && f.country ? [`a home in ${f.country === 'USA' ? 'the US' : f.country}`] : [])]
  return words.join(' and ') || null
}
const pageLink = ({ verdict, says, gap, url, publisher, by, published, opened }: MapLink): ScreenLink => ({ kind: verdict === 'shown' ? 'page' : 'part', says, gap, url, publisher, by, published, opened })

/** Which companies are in a theme, in which of its rows, and what ties each one to that row. */
export function buildThemeScreen(theme: InvestorTheme, map: ScreenMap, facts: Map<string, Facts>): { groups: ScreenGroup[]; companies: ScreenCompany[] } | null {
  const mapped = map.themes.find((t) => t.theme_id === theme.theme_id)
  if (!mapped) return null
  const groups: (ScreenGroup & { members?: MapMembers; ai?: boolean })[] = theme.sectors.map((row) => {
    const m = mapped.rows.find((r) => r.side === row.side && r.sub_sector === row.sub_sector)
    return { side: row.side as ScreenSide, sector: row.sector, label: row.sub_sector, industries: m?.industries ?? [], ...(!m ? { none_listed: 'Companies not mapped yet' } : m.none_listed ? { none_listed: m.none_listed } : {}), members: m, ai: m?.ai_undercuts === true }
  })
  for (const s of mapped.suppliers) groups.push({ side: 'supplier', sector: null, label: s.label, feeds: s.feeds, industries: s.industries ?? [], members: s })

  const found = new Map<string, Map<number, ScreenLink>>()
  /** Of two reasons to be in a row the stronger one stands. A page that was opened stays under the source that names it. */
  const add = (ticker: string, group: number, link: ScreenLink) => {
    const places = found.get(ticker) ?? new Map<number, ScreenLink>(); const old = places.get(group)
    const strength = (l: ScreenLink) => LINK_KINDS.indexOf(l.kind)
    if (!old || strength(link) < strength(old)) places.set(group, link.kind === 'named' && old?.url ? { ...link, also: old } : link)
    found.set(ticker, places)
  }
  /** The listed company behind a line of the map, where the ticker still belongs to it. */
  const listed = ({ ticker, name }: { ticker: string; name: string }) => { const f = facts.get(ticker); return f && sameCompany(name, f.name) ? f : null }
  // A company picked by hand as harmed must not come back as a winner through its industry, nor the other way round.
  const picked = (side: ScreenSide) => new Set(groups.flatMap((g) => (g.side === side ? (g.members?.companies ?? []).flatMap((c) => listed(c) ?? []) : [])))
  const opposite = { beneficiary: picked('harmed'), harmed: picked('beneficiary'), supplier: new Set<Facts>() }
  groups.forEach((g, i) => {
    if (!g.members) return
    const industries = new Set(g.members.industries ?? [])
    const out = new Set((g.members.not ?? []).flatMap((c) => listed(c) ?? []))
    const inside = [...new Set(facts.values())].filter((f) => f.industry && industries.has(f.industry) && !out.has(f) && !opposite[g.side].has(f))
    for (const f of inside) if (fits(f, g.members.where)) {
      const condition = conditionOf(g.members.where, f)
      add(f.ticker, i, { kind: g.members.covers === 'all' ? 'industry' : 'unchecked', industry: f.industry!, ...(condition ? { condition } : {}) })
    }
    // A row about a number that no US-listed company has at the moment is not a row without companies.
    const us = inside.filter((f) => !f.home); const level = g.members.where?.min_debt_to_equity
    for (const [key, of, word] of NEEDS) if (us.length && g.members.where?.[key] !== undefined) {
      if (us.every((f) => f[of] === null)) g.not_known = `US-listed companies not known: no ${word}`
      else if (of === 'debt_to_equity' && us.some((f) => f.long_debt_only && f.debt_to_equity !== null && level !== undefined && f.debt_to_equity < level)) g.not_known = 'US-listed companies by long-term debt alone, so some can be missing'
    }
    for (const c of g.members.companies ?? []) { const f = listed(c); if (f) add(f.ticker, i, c.link ? pageLink(c.link) : { kind: 'unchecked' }) }
  })

  // Every listed company a source names is in the list, also when our numbers do not cover it (an Indian
  // listing, a company under $2bn). Leaving it out would hide the very names the sources gave.
  const uncovered: ScreenCompany[] = []
  const named = new Set<string>()
  /** The company with the numbers behind a listing that a source names, so that it is not there a second time without them. */
  const behind = (c: InvestorTheme['companies'][number]): Facts | null => {
    const market = countryFromExchange(c.exchange)
    if (!c.ticker || !market) return null
    // Ours carry the market in the ticker: "BA" or "BA." in London is BA.L here, "VOLV B" in Stockholm is VOLV-B.ST.
    const base = baseTicker(c.ticker.trim().replace(/\.$/, '').replace(/[\s/]+/g, '.')).replace(/\./g, '-')
    const known = market === 'US' ? facts.get(c.ticker) : directorySuffixes(market).map((suffix) => facts.get(`${base}.${suffix}`)).find(Boolean)
    // A code of digits, as in Taiwan and South Korea, is one company's for good. A ticker of letters is one company at a time.
    // Where even the names do not meet (a company that was renamed), its place in this same theme settles it.
    if (known && (/^\d{4}/.test(base) || sameCompany(c.name, known.name) || firstWord(c.name) === firstWord(known.name) || found.has(known.ticker))) return known
    // Nobody reads India's exchanges, but HDFC Bank's US line is in the list: the same name and country, and only one of them.
    const home = market === 'US' ? undefined : COUNTRY[market]; const words = wholeName(c.name)
    const same = home && words ? [...new Set(facts.values())].filter((f) => f.country === home && wholeName(f.name) === words) : []
    return same.length === 1 ? same[0] : null
  }
  for (const c of theme.companies) {
    if (!c.ticker) continue
    const at = groups.findIndex((g) => g.side !== 'supplier' && c.sub_sector && g.sector === c.sector && g.label === c.sub_sector && (c.side === 'mixed' || g.side === c.side))
    const side = c.side === 'harmed' ? 'harmed' : 'beneficiary'
    const sector = c.sector ?? null
    let place = at >= 0 ? at : groups.findIndex((g) => g.sector === sector && g.side === side)
    const f = behind(c)
    if (f) named.add(f.ticker)
    // A board may list a company nobody named, as one of its industry's largest. That is our own reasoning, not a source.
    const link: ScreenLink = c.source_refs.length ? { kind: 'named', says: c.note, source_refs: c.source_refs } : { kind: 'unchecked' }
    if (place < 0) {
      // The sources name a company in a sector the board has no row for. It keeps the place another row gave it;
      // with none, it gets a row that says where it came from.
      const has = f ? [...found.get(f.ticker)?.keys() ?? []].filter((i) => groups[i].side === side) : []
      if (f && has.length) { for (const i of has) add(f.ticker, i, link); continue }
      place = groups.push({ side, sector, label: sector ? `${sector}, named by the sources` : 'Named by the sources', industries: [] }) - 1
    }
    if (f) { add(f.ticker, place, link); continue }
    const before = uncovered.find((u) => u.ticker === c.ticker && u.name === c.name)
    if (before) { if (!before.groups.includes(place)) { before.groups.push(place); before.links![place] = link } continue }
    uncovered.push({ ticker: c.ticker, name: c.name, industry: null, country: null, exchange: c.exchange, groups: [place], links: { [place]: link }, named: true, covered: false, ...NOTHING })
  }

  const companies: ScreenCompany[] = [...found].map(([ticker, places]) => {
    const { debt_to_equity: _d, long_debt_only: _l, home: _h, net_margin_pct: _n, price_to_sales: _p, ...f } = facts.get(ticker)!
    const list = [...places.keys()].sort((a, b) => a - b)
    // The same sources that say AI undercuts a kind of business also say which companies in it are safe.
    const ai = list.some((i) => groups[i].ai) && !list.some((i) => groups[i].side === 'beneficiary')
    return { ...f, groups: list, links: Object.fromEntries(places), named: named.has(ticker), ai_undercut: ai }
  })
  companies.push(...uncovered)
  companies.sort((a, b) => (b.market_cap_musd ?? -1) - (a.market_cap_musd ?? -1) || a.name.localeCompare(b.name))
  return { groups: groups.map(({ members: _m, ai: _a, ...g }) => g), companies }
}
const firstWord = (name: string) => plain(name.split(/[\s(]/)[0])
const wholeName = (name: string) => nameWords(coreCompanyName(name)).join(' ')
const NOTHING = { sources: {}, filing: null, share_price: null, market_cap_musd: null, sales_musd: null, return_pct: null, return_basis: 'capital' as const, gross_margin_pct: null, sales_rank: null, sales_share_pct: null, industry_size: null, forward_pe: null, trailing_pe: null,
  loss_making: false, pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: null, sales_growth_5y_pct: null, order_book: null, plant: null, insider_own_pct: null, insider_trades: null,
  institutions_own_pct: null, price_change_1y_pct: null, more: null, in_news: false, ai_undercut: false, contracts: null, guidance: null, red_flags: null, legal: null, capacity: null }

/** The rows that say AI undercuts a kind of business, by the theme they stand in. */
export function undercutBy(board: { themes: InvestorTheme[] }, map: ScreenMap): { theme: string; rows: string[] }[] {
  return board.themes.flatMap((theme) => {
    const marked = map.themes.find((t) => t.theme_id === theme.theme_id)?.rows.filter((r) => r.ai_undercuts) ?? []
    const rows = theme.sectors.filter((row) => marked.some((r) => r.side === row.side && r.sub_sector === row.sub_sector)).map((row) => row.sub_sector)
    return rows.length ? [{ theme: theme.title, rows }] : []
  })
}
/** The themes whose map says AI undercuts a kind of business speak for every theme: the same company carries
 *  the same mark wherever it is listed. */
export function undercutTickers(board: { themes: InvestorTheme[] }, map: ScreenMap, facts: Map<string, Facts>): Set<string> {
  const out = new Set<string>()
  for (const theme of board.themes) {
    if (!map.themes.some((t) => t.theme_id === theme.theme_id && t.rows.some((r) => r.ai_undercuts))) continue
    for (const c of buildThemeScreen(theme, map, facts)?.companies ?? []) if (c.ai_undercut) out.add(c.ticker)
  }
  return out
}

/** A reader waits this long for a new list of companies while there is an older one: longer than the list itself waits for
 *  the news. Taking longer than `SLOW_MS` is a fault, and is written to the log. */
const PATIENCE_MS = 8_000
const SLOW_MS = 10_000
/** Older than this, a list cannot say that nothing bad was reported. Its numbers carry their own dates and stand. */
const NEWS_GOOD_MS = 5 * 60_000

/** The companies that trade in the US, each counted once under all its tickers. One listed only at home has its market in
 *  its ticker ("2330.TW"). */
function usList(facts: Map<string, Facts>): Listed {
  const by = new Map([...facts].flatMap(([ticker, f]) => (f.ticker.includes('.') ? [] : [[marketSymbol(ticker), f] as const])))
  return { of: new Set(by.values()).size, company: (ticker) => by.get(marketSymbol(ticker)) }
}
const NEWS_ROW: Record<ScreenNewsRead['state'], Pick<SourceStatusRow, 'state' | 'reason'>> = {
  read: { state: 'current' }, reading: { state: 'running' }, failed: { state: 'failed' }, old: { state: 'stale', reason: 'No new report for two days.' },
}
const newsRow = (news: ScreenNewsRead): SourceStatusRow => ({ id: 'news', name: 'Company news (our own news archive)', ...NEWS_ROW[news.state], ...(news.newest ? { data_as_of: news.newest } : {}) })
/** What it alone had. Said in the list, so that nobody takes a filter without numbers for one that found nothing. */
const FINVIZ_ROW: SourceStatusRow = { id: 'finviz', name: 'Finviz', url: barsPrograms('finviz.com')!, state: 'not_used',
  reason: 'Its rules bar programs, so nothing is asked there. Forecasts for next year, price targets, short interest and insider holdings have no other source here yet.' }

/** What the theme would do to the companies' own numbers (theme-impact.ts). A swarm that declares no such map sends none.
 *  The forecasts are on the themes board of whichever swarm publishes the file the map names. */
function impactFor(rel: string | undefined, repoRoot: string, theme: InvestorTheme, companies: ScreenCompany[]): ScreenImpact | undefined {
  if (!rel) return undefined
  const file = readRepoJson(repoRoot, rel, MAX_MAP_BYTES)
  const map = file.kind === 'ok' ? parseImpactMap(file.value) : null
  if (!map) return { state: 'none', why: file.kind === 'missing' ? 'No company rules are published yet' : 'The company rules could not be read' }
  const publisher = listSwarms().find((s) => s.themeBoard?.path === map.outlook_board)
  const outlook = publisher ? readThemeBoard(publisher, repoRoot) : null
  return themeImpact(map, outlook?.state === 'ok' ? outlook.board : null, theme, companies, sameCompany)
}

export function registerThemeScreen(app: FastifyInstance, deps: {
  universe: () => Promise<ScreenUniverse>
  filings: () => Promise<FilingFacts | null>
  market?: () => Promise<SecMarket | null>
  insiders?: () => Promise<SecInsiders | null>
  /** The newest price of each US-listed company, from each source that has them. */
  prices?: () => Promise<Partial<Record<PriceFeed, SharePrices | null>>>
  /** The markets read at home, by name: the companies of each (none: not read yet) and how its reading goes. */
  home?: Record<string, { read: () => Promise<{ companies: HomeCompany[] } | null>; status?: () => SourceStatus }>
  /** One row for every source behind the numbers, as the readers tell it. `listed`: the US list, once there is one. */
  sources?: (listed?: Listed) => SourceStatusRow[]
  repoRoot?: string
  /** How long a reader waits for a new list while there is an older one, in milliseconds. */
  patience?: number
}) {
  const repoRoot = deps.repoRoot ?? REPO_ROOT
  // The join is the same for every reader, and the numbers move once an hour: keep it for a minute. One without the news
  // is kept only for a moment, so the next reader gets the news as soon as it is there.
  let kept: { at: number; facts: Map<string, Facts>; scope: Extract<ThemeScreenRead, { state: 'ok' }>['scope']; filings_end: string | null; news: ScreenNewsRead; failed: ScreenUniverse['failed'] } | null = null
  let pending: Promise<void> | null = null
  let broken = false
  const refresh = async () => {
    const began = Date.now()
    const [universe, filings, market, insiders, prices, home] = await Promise.all([deps.universe(), deps.filings(), deps.market?.() ?? null, deps.insiders?.() ?? null, deps.prices?.() ?? {},
      Promise.all(Object.entries(deps.home ?? {}).map(async ([name, source]) => { const companies = (await source.read())?.companies; return { name, companies: companies?.length ? companies : null, status: source.status?.() } }))])
    const times = universe.rows.flatMap((r) => Object.values(r.finviz ?? {}).flatMap((v) => (v ? [v.retrieved_at] : []))).sort()
    const facts = companyFacts(universe.rows, filings, Date.now(), market, home.flatMap((m) => m.companies ?? []), insiders && insiderTrades(insiders, Date.now()), prices)
    kept = { at: Date.now(), facts,
      scope: { total: usList(facts).of, home: home.map((m) => ({ market: m.name, companies: m.companies?.length ?? null, ...(m.status && m.status.state !== 'read' && !(m.status.state === 'reading' && m.status.whole) ? { reading: { step: m.status.step, failed: !!m.status.error && m.status.state !== 'reading', retry_at: m.status.retry_at } } : {}) })), oldest: times[0] ?? null, newest: times[times.length - 1] ?? null, ...(universe.closed ? { stopped: true as const } : {}), ...(universe.listed ? { listed: universe.listed } : {}) },
      filings_end: filings?.newest_end ?? null, news: universe.news, failed: universe.failed }
    broken = false
    if (kept.at - began > SLOW_MS) console.warn(`[theme-screen] the companies took ${Math.round((kept.at - began) / 100) / 10} seconds to put together`)
  }
  /** The last list carries its own dates, so a new one that is slow or fails never takes the screen away. */
  const renew = async () => {
    pending ??= refresh().catch((error) => { broken = true; console.warn(`[theme-screen] the companies could not be put together: ${error instanceof Error ? error.message : String(error)}`) })
      .finally(() => { pending = null })
    if (!kept?.scope.total) return pending
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([pending, new Promise<void>((resolve) => { timer = setTimeout(resolve, deps.patience ?? PATIENCE_MS) })])
    clearTimeout(timer)
  }
  const due = () => !kept?.scope.total || Date.now() - kept.at > (kept.news.state === 'reading' ? 5_000 : 60_000)
  /** The news of the list in use, which says no more than it can once the list is old. */
  const newsNow = ({ news, at }: { news: ScreenNewsRead; at: number }): ScreenNewsRead => (news.state === 'read' && Date.now() - at > NEWS_GOOD_MS ? { ...news, state: broken ? 'failed' : 'reading' } : news)
  // Where the numbers come from and how each source does, also while there is no list of companies yet.
  app.get<{ Querystring: { swarm?: string } }>('/api/swarm/theme-screen/sources', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!(req.query.swarm ? swarmById(req.query.swarm) : undefined)?.themeBoard?.screen) return reply.code(404).send({ error: 'no company screen declared for this swarm' })
    // Nobody waits here for a new list: it is made for the next reader. Until then the news says how old it is.
    if (due()) void renew()
    return { rows: [...deps.sources?.(kept?.scope.total ? usList(kept.facts) : undefined) ?? [], ...(kept ? [newsRow(newsNow(kept))] : []), ...(kept?.scope.stopped ? [FINVIZ_ROW] : [])] }
  })
  app.get<{ Querystring: { swarm?: string; theme?: string } }>('/api/swarm/theme-screen', { config: { rateLimit: { max: 240, timeWindow: '1 minute' } } }, async (req, reply) => {
    const swarm = req.query.swarm ? swarmById(req.query.swarm) : undefined
    if (!swarm?.themeBoard?.screen) return reply.code(404).send({ error: 'no company screen declared for this swarm' })
    const board = readThemeBoard(swarm, repoRoot)
    const theme = board?.state === 'ok' ? board.board.themes.find((t) => t.theme_id === req.query.theme) : undefined
    if (!theme || board?.state !== 'ok') return reply.code(404).send({ error: 'unknown theme' })
    const file = readRepoJson(repoRoot, swarm.themeBoard.screen, MAX_MAP_BYTES)
    if (file.kind === 'missing') return { state: 'unmapped' } satisfies ThemeScreenRead
    if (file.kind === 'error') return { state: 'invalid', errors: [file.message] } satisfies ThemeScreenRead
    const parsed = parseScreenMap(file.value)
    if (!parsed.ok) return { state: 'invalid', errors: parsed.errors } satisfies ThemeScreenRead
    // Without the US list there is no screen: a home market alone would look like all there is.
    if (due()) await renew()
    if (!kept?.scope.total) return (kept?.failed || broken ? { state: 'unavailable', retry_at: kept?.failed?.retry_at ?? null } : { state: 'loading' }) satisfies ThemeScreenRead
    const built = buildThemeScreen(theme, parsed.map, kept.facts)
    if (!built) return { state: 'unmapped' } satisfies ThemeScreenRead
    const impact = impactFor(swarm.themeBoard.impact, repoRoot, theme, built.companies)
    const undercut = undercutTickers(board.board, parsed.map, kept.facts)
    for (const c of built.companies) c.ai_undercut ||= undercut.has(c.ticker)
    const news = newsNow(kept); const aged = news.state !== kept.news.state
    // The bad reports it holds stay true. "None" does not, and neither does a good outlook, which a newer report can undo.
    if (aged) for (const c of built.companies) {
      for (const kind of ['contracts', 'red_flags', 'legal', 'capacity'] as const) if (!c[kind]?.length) c[kind] = null
      if (['positive', null].includes(newsSays(c.guidance))) c.guidance = null
    }
    return { state: 'ok', theme_id: theme.theme_id, ...built, scope: kept.scope, filings_end: kept.filings_end, news, undercut_by: undercutBy(board.board, parsed.map), ...(impact ? { impact } : {}) } satisfies ThemeScreenRead
  })
}
