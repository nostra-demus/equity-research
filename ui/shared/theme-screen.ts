/* The company screen of an investor theme: every listed company in the theme's sectors, and one measured
 * fact for each point of the investor's framework that a fact exists for.
 *
 * The server joins (ui/server/src/theme-screen.ts); the browser filters (ui/web/src/lib/themeScreen.ts). This
 * file is only the shape between them. Two rules hold on both sides:
 *   - a missing number is `null`, never a zero and never a guess, and the reader is told how many are missing;
 *   - membership comes from a reviewed map (screen_map.json), not from the sources. The sources name sectors;
 *     which listed companies sit in a sector is our reading, and a company a source does name is marked.
 */

import type { ScreenImpact } from './theme-impact'

export type ScreenSide = 'beneficiary' | 'harmed' | 'supplier'

export interface ScreenGroup {
  side: ScreenSide
  /** GICS sector of the board's row; null for a supplier group, which the board does not carry. */
  sector: string | null
  /** The board's own words for the row, or the name of a supplier group. */
  label: string
  /** What a supplier group sells to, in plain words. */
  feeds?: string
  /** The industries the members were taken from, as the data provider names them. */
  industries: string[]
  /** Why a row has no listed company, when that is known. */
  none_listed?: string
  /** What the row turns on is not known for the US-listed companies, or only in part. */
  not_known?: string
}

/** One dated headline the news archive filed under a company. */
export interface ScreenNews { headline: string; url: string; source: string; reported_at: string; direction: 'positive' | 'negative' | 'mixed' | 'neutral' | 'unknown' }

const WEEK_MS = 7 * 86_400_000
/** What the latest round of news says: every report within a week of the newest one that took a side. Good beside bad
 *  is mixed, never the side of whichever came last. Reports that take no side are not an answer. */
export function newsSays(news: ScreenNews[] | null): 'positive' | 'negative' | 'mixed' | null {
  const sided = (news ?? []).flatMap((n) => (n.direction === 'positive' || n.direction === 'negative' || n.direction === 'mixed' ? [{ direction: n.direction, at: Date.parse(n.reported_at) }] : []))
  const newest = Math.max(...sided.map((n) => n.at))
  const round = new Set(sided.filter((n) => newest - n.at <= WEEK_MS).map((n) => n.direction))
  return round.size > 1 ? 'mixed' : [...round][0] ?? null
}

/** What the news archive held when the screen was put together. Only `read` can say that a company has no news: `reading`
 *  is not there yet, `old` had no new report for two days, `failed` could not be read. */
export interface ScreenNewsRead { state: 'read' | 'reading' | 'old' | 'failed'; days: number; reports: number; newest: string | null }

/** The same line of the balance sheet or notes in two filings, a year apart. In dollars where no currency is named. */
export interface ScreenFiling { now: number; prior: number; end: string; url: string; currency?: string }

/** Who gives a number: the company's own filing, the reports of the funds that hold it, the SEC's list of closes,
 *  the reports of its own insiders, Finviz, the Taiwan Stock Exchange for a company listed only there, a European company's yearly report, or
 *  CNBC and Yahoo for the newest share price. A US number has at most two: Finviz, and the official one for its kind
 *  (`officialFor`), or CNBC and Yahoo for what turns on the price. One from another market has one. */
export const SOURCE_IDS = ['filing', 'funds', 'closes', 'insiders', 'finviz', 'twse', 'annual', 'cnbc', 'yahoo'] as const
/** Those that give a share price of a US-listed company. */
export const PRICE_SOURCES: readonly SourceId[] = ['cnbc', 'yahoo', 'closes']
export type SourceId = typeof SOURCE_IDS[number]
/** Where one number comes from. `at`: the end of the period it covers, or the day it was read at Finviz. `other` is what
 *  the second source says, where there is one, for `other_at`, and `agrees` whether that is close enough to be the same.
 *  `other_from`: who says it, where it is not the one `otherSource` names. */
export interface ScreenSource { from: SourceId; at: string; agrees?: boolean; other?: number; other_at?: string; other_from?: SourceId }
export const SOURCED = ['size', 'sales', 'growth', 'growth5', 'return', 'margin', 'earnings', 'owners', 'price', 'trades'] as const
export type Sourced = typeof SOURCED[number]
export const officialFor = (key: Sourced): SourceId => (key === 'owners' ? 'funds' : key === 'trades' ? 'insiders' : key === 'price' || key === 'size' ? 'closes' : 'filing')
/** Numbers for the filters a reader can add to the framework's own. */
export const MORE_IDS = ['operating_margin', 'profit_forecast', 'debt', 'cash_yield', 'dividend', 'short', 'target', 'below_high'] as const
export type MoreId = typeof MORE_IDS[number]
/** They have one source: Finviz, a filing, the exchange of a home market, or a yearly report. `by`: another one for a number that has
 *  its own. `at`: the oldest read. `read`: the day of each number,
 *  where they were not all read together. `old`: the day of a number that was read too long ago to be used, and is left out. */
export interface ScreenMore { from: SourceId; by?: Partial<Record<MoreId, SourceId>>; at: string; values: Partial<Record<MoreId, number>>; read?: Partial<Record<MoreId, string>>; old?: Partial<Record<MoreId, string>> }
/** The source behind `other`. */
export const otherSource = (key: Sourced, s: Pick<ScreenSource, 'from' | 'other_from'>): SourceId => s.other_from ?? (s.from === 'finviz' ? officialFor(key) : 'finviz')
/** The newest price of one share, in dollars. `at`: the source's own time. `close`: a finished session's close. `other`: what a
 *  second source says about the same moment, where the two are more than 5% apart. */
export interface SharePriceNow { value: number; at: string; from: SourceId; close?: true; other?: { value: number; from: SourceId } }

/** What ties a company to a row of the theme, the strongest first. `named`: a source of the theme names it. `page`: a page
 *  somebody opened shows it. `part`: it shows some of it. `industry`: the row means the whole industry, so nobody looked at
 *  this company alone. `unchecked`: nobody has looked. A gap, never a finding against the company. */
export const LINK_KINDS = ['named', 'page', 'part', 'industry', 'unchecked'] as const
export type LinkKind = typeof LINK_KINDS[number]
/** Whose claim the page is. */
export const CLAIM_BY = ['company', 'filing', 'official', 'press'] as const
export interface ScreenLink {
  kind: LinkKind
  /** `named`: the board's note on the company. `page` and `part`: what the page says. */
  says?: string
  /** What the page does not show. */
  gap?: string
  url?: string
  publisher?: string
  by?: typeof CLAIM_BY[number]
  /** null: the page gives no date. */
  published?: string | null
  opened?: string
  /** `named`: the sources on the board, by their id. */
  source_refs?: string[]
  /** The industry that brought it in. Not on a company somebody picked by hand. */
  industry?: string
  /** What the row asks of that industry, in words: "debt to equity of 2 or more". */
  condition?: string
  /** `named`: the page that was also opened for it. */
  also?: ScreenLink
}

export interface ScreenCompany {
  ticker: string
  name: string
  industry: string | null
  country: string | null
  /** As its source names it ("NYSE", "NASD"). null = the source gives none. */
  exchange: string | null
  /** Run from the US, wherever its seat is (Eaton has its in Ireland). */
  american?: true
  /** Places in `groups` this company belongs to. Never empty. */
  groups: number[]
  /** What ties it to each of those places. Absent from an older engine, and read with `readLink` only. */
  links?: Partial<Record<number, ScreenLink>>
  /** A source on the board names this company. */
  named: boolean
  /** False: a source names it, but it is outside the list our numbers cover. Every number is then null. */
  covered: boolean
  /** The source behind each number that has one. A number that is null has none. */
  sources: Partial<Record<Sourced, ScreenSource>>
  /** The company's newest accounts at the SEC, or its yearly report where Europe asks for one. */
  filing: { end: string; url: string
    /** A foreign company whose newest figures are a full year's, so its twelve months are its last full year. */
    yearly?: true
    /** The dollars behind `return_pct`, where the filing gives it. No `debt` for banks and insurers. `year`: the yearly
     *  report that the twelve months of income start from, where the newest filing does not state them itself. */
    return_of?: { income: number; equity: number; debt?: number; year?: { end: string; url: string } } } | null
  /** The newest accounts there are, where they are too old to say anything about now. Nothing is worked out from them. */
  old_filing?: { end: string; url: string }
  /** Absent from an older engine. null: no source has one. */
  share_price?: SharePriceNow | null
  market_cap_musd: number | null
  /** A year's sales, the measure the industry is ranked on. */
  sales_musd: number | null
  /** Return on invested capital, or on equity for banks and insurers, where invested capital means little. */
  return_pct: number | null
  return_basis: 'capital' | 'equity'
  /** The most `return_pct` can be, where the filing does not show the long-term debt. 0: it lost money, so it is below zero. */
  return_most?: number
  gross_margin_pct: number | null
  /** Sales rank and share among the covered companies of the same industry. */
  sales_rank: number | null
  /** The first and the last place it can have, where others of its industry have no sales figure. `sales_rank` is then null. */
  sales_place?: [first: number, last: number]
  sales_share_pct: number | null
  industry_size: number | null
  forward_pe: number | null
  /** On last year's earnings, and only where nobody forecasts the next. Never compared with a forward one. */
  trailing_pe: number | null
  /** No forward P/E because the company loses money. That is an answer, not a missing number. */
  loss_making: boolean
  /** Forward P/E against the middle one of its industry, in percent. */
  pe_vs_peers_pct: number | null
  peer_pe: number | null
  /** The latest quarter against the same quarter a year before; from the Taiwan exchange, the months of the year so far
   *  against the same months; from a yearly report, the year against the one before. The page says which. */
  sales_growth_pct: number | null
  sales_growth_5y_pct: number | null
  /** Contracted sales not yet delivered (remaining performance obligation), over all the years ahead. */
  order_book: ScreenFiling | null
  /** Property, plant and equipment, net: a book value, not a measure of capacity. */
  plant: ScreenFiling | null
  insider_own_pct: number | null
  /** Officers and directors who bought its shares, and who sold, over the year to `sources.trades`. */
  insider_trades: { bought: number; sold: number } | null
  institutions_own_pct: number | null
  price_change_1y_pct: number | null
  /** null: no source gives any of them. */
  more: ScreenMore | null
  /** The news archive holds an important report about it, of any kind. Without one, no red flag only means no news. */
  in_news: boolean
  /** The sources say AI undercuts this company's kind of business. */
  ai_undercut: boolean
  /** null: the news archive cannot say. []: it was read and holds nothing. */
  contracts: ScreenNews[] | null
  guidance: ScreenNews[] | null
  /** Bad reports on its own management and accounts. */
  red_flags: ScreenNews[] | null
  /** Bad reports on lawsuits, enforcement and regulators. A new rule for its industry is one too, so none of these is a
   *  governance failure by itself. */
  legal: ScreenNews[] | null
  capacity: ScreenNews[] | null
}

export type ThemeScreenRead =
  | { state: 'ok'; theme_id: string; groups: ScreenGroup[]; companies: ScreenCompany[]
      /** What the numbers cover, and how old they are. `total`: the US-listed companies. `home`: the other markets that are
       *  read, with how many companies each gave. null: not read yet, so nobody from there is here. `reading`: only while
       *  a market was never read in full or its last read fell short, with what is being read now or when the next try is. */
      /** `stopped`: Finviz bars programs, so nothing new comes from there. `listed`: the US companies come from the SEC's files,
       *  read on that day. `no_industry` of them have a code there that can mean several industries, and `carried` are here, or
       *  in their industry, only by the last list read at Finviz. */
      scope: { total: number; home: { market: string; companies: number | null; reading?: { step: string | null; failed: boolean; retry_at: string | null } }[]; oldest: string | null; newest: string | null; stopped?: true; listed?: { at: string; no_industry: number; carried: number } }
      filings_end: string | null
      news: ScreenNewsRead
      /** The themes that say AI undercuts a kind of business, with the rows that say it. Behind every `ai_undercut`. */
      undercut_by: { theme: string; rows: string[] }[]
      /** What the theme would do to the companies' own numbers. Absent from an older engine, and read with `readImpact` only. */
      impact?: ScreenImpact }
  | { state: 'loading' }
  /** The first collection of the company numbers failed. The engine tries again by itself at `retry_at`. */
  | { state: 'unavailable'; retry_at: string | null }
  | { state: 'unmapped' }
  | { state: 'invalid'; errors: string[] }

/** A link as this page knows it, or null. What a newer engine calls by another name is left out here instead of taking the
 *  whole screen away, and an address that is not a web page never becomes a link. */
export function readLink(value: unknown): ScreenLink | null {
  const v = value as Record<string, unknown> | null | undefined
  if (!v || typeof v !== 'object' || !(LINK_KINDS as readonly unknown[]).includes(v.kind)) return null
  const words = (key: string) => (typeof v[key] === 'string' && v[key] ? { [key]: v[key] } : {})
  const also = readLink(v.also)
  return {
    kind: v.kind as LinkKind, ...words('says'), ...words('gap'), ...words('publisher'), ...words('opened'), ...words('industry'), ...words('condition'),
    ...(link(v.url) ? { url: v.url as string } : {}), ...((CLAIM_BY as readonly unknown[]).includes(v.by) ? { by: v.by as ScreenLink['by'] } : {}),
    ...(textOrNull(v.published) ? { published: v.published as string | null } : {}), ...(Array.isArray(v.source_refs) ? { source_refs: v.source_refs.filter(text) as string[] } : {}), ...(also ? { also } : {}),
  }
}

const num = (v: unknown) => v === null || typeof v === 'number' && Number.isFinite(v)
const text = (v: unknown) => typeof v === 'string'
const textOrNull = (v: unknown) => v === null || typeof v === 'string'
const link = (v: unknown) => typeof v === 'string' && /^https?:\/\//i.test(v)
const NUMBERS = ['market_cap_musd', 'sales_musd', 'return_pct', 'gross_margin_pct', 'sales_rank', 'sales_share_pct', 'industry_size', 'forward_pe', 'trailing_pe', 'pe_vs_peers_pct', 'peer_pe',
  'sales_growth_pct', 'sales_growth_5y_pct', 'insider_own_pct', 'institutions_own_pct', 'price_change_1y_pct'] as const
const NEWS = ['contracts', 'guidance', 'red_flags', 'legal', 'capacity'] as const
const FLAGS = ['named', 'covered', 'loss_making', 'ai_undercut', 'in_news'] as const

const isNews = (v: unknown): v is ScreenNews => {
  const n = v as ScreenNews | null
  return !!n && text(n.headline) && link(n.url) && text(n.source) && text(n.reported_at) && ['positive', 'negative', 'mixed', 'neutral', 'unknown'].includes(n.direction)
}
const isFiling = (v: unknown): v is ScreenFiling => {
  const f = v as ScreenFiling | null
  return !!f && typeof f.now === 'number' && Number.isFinite(f.now) && typeof f.prior === 'number' && f.prior > 0 && text(f.end) && link(f.url) && (f.currency === undefined || text(f.currency))
}

const isReport = (v: any) => !!v && text(v.end) && link(v.url)
const isSource = (v: unknown): v is ScreenSource => {
  const s = v as ScreenSource | null
  return !!s && SOURCE_IDS.includes(s.from) && text(s.at) && (s.agrees === undefined || typeof s.agrees === 'boolean') && (s.other === undefined || typeof s.other === 'number' && Number.isFinite(s.other) && text(s.other_at)) && (s.other_from === undefined || SOURCE_IDS.includes(s.other_from))
}
const isPriceNow = (v: unknown): v is SharePriceNow => {
  const p = v as SharePriceNow | null
  return !!p && typeof p.value === 'number' && p.value > 0 && text(p.at) && SOURCE_IDS.includes(p.from) && (p.other === undefined || !!p.other && typeof p.other.value === 'number' && SOURCE_IDS.includes(p.other.from))
}

const isMore = (v: unknown): v is ScreenMore => {
  const m = v as ScreenMore | null
  return !!m && SOURCE_IDS.includes(m.from) && Object.values(m.by ?? {}).every((from) => SOURCE_IDS.includes(from)) && text(m.at) && !!m.values && typeof m.values === 'object' && Object.entries(m.values).every(([k, n]) => (MORE_IDS as readonly string[]).includes(k) && typeof n === 'number' && Number.isFinite(n))
    && [m.read, m.old].every((days) => days === undefined || !!days && typeof days === 'object' && Object.values(days).every(text))
}
const isNewsRead = (v: unknown): v is ScreenNewsRead => {
  const n = v as ScreenNewsRead | null
  return !!n && ['read', 'reading', 'old', 'failed'].includes(n.state) && Number.isInteger(n.days) && Number.isInteger(n.reports) && textOrNull(n.newest)
}

/** The browser checks what the server sent before it draws anything (DESIGN.md §5): a newer or older engine
 *  whose shape differs reads as "not available", never as a table of blanks. */
export function isThemeScreenRead(value: unknown): value is ThemeScreenRead {
  const r = value as any
  if (!r || typeof r !== 'object') return false
  if (r.state === 'loading' || r.state === 'unmapped') return true
  if (r.state === 'unavailable') return textOrNull(r.retry_at)
  if (r.state === 'invalid') return Array.isArray(r.errors) && r.errors.every(text)
  if (r.state !== 'ok' || !text(r.theme_id) || !Array.isArray(r.groups) || !Array.isArray(r.companies)) return false
  if (!r.scope || !Number.isInteger(r.scope.total) || !Array.isArray(r.scope.home) || !r.scope.home.every((h: any) => h && text(h.market) && (h.companies === null || Number.isInteger(h.companies)) && (h.reading === undefined || h.reading && textOrNull(h.reading.step) && typeof h.reading.failed === 'boolean' && textOrNull(h.reading.retry_at))) || r.scope.stopped !== undefined && r.scope.stopped !== true || r.scope.listed !== undefined && !(r.scope.listed && text(r.scope.listed.at) && Number.isInteger(r.scope.listed.no_industry) && Number.isInteger(r.scope.listed.carried)) || !textOrNull(r.scope.oldest) || !textOrNull(r.scope.newest) || !textOrNull(r.filings_end) || !isNewsRead(r.news)
    || !Array.isArray(r.undercut_by) || !r.undercut_by.every((u: any) => u && text(u.theme) && Array.isArray(u.rows) && u.rows.every(text))) return false
  const groups = r.groups.every((g: any) => g && ['beneficiary', 'harmed', 'supplier'].includes(g.side) && textOrNull(g.sector) && text(g.label)
    && (g.feeds === undefined || text(g.feeds)) && (g.none_listed === undefined || text(g.none_listed)) && (g.not_known === undefined || text(g.not_known)) && Array.isArray(g.industries) && g.industries.every(text))
  return groups && r.companies.every((c: any) => c && text(c.ticker) && text(c.name) && textOrNull(c.industry) && textOrNull(c.country) && textOrNull(c.exchange) && (c.american === undefined || c.american === true)
    && Array.isArray(c.groups) && c.groups.length > 0 && c.groups.every((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < r.groups.length)
    && FLAGS.every((k) => typeof c[k] === 'boolean') && NUMBERS.every((k) => num(c[k])) && ['capital', 'equity'].includes(c.return_basis)
    && !!c.sources && SOURCED.every((k) => c.sources[k] === undefined || isSource(c.sources[k])) && (c.filing === null || isReport(c.filing) && (c.filing.yearly === undefined || c.filing.yearly === true) && (c.filing.return_of === undefined || !!c.filing.return_of && [c.filing.return_of.income, c.filing.return_of.equity, c.filing.return_of.debt ?? 0].every(Number.isFinite) && (c.filing.return_of.year === undefined || text(c.filing.return_of.year?.end) && link(c.filing.return_of.year.url))))
    && (c.old_filing === undefined || isReport(c.old_filing)) && (c.return_most === undefined || Number.isFinite(c.return_most)) && (c.sales_place === undefined || Array.isArray(c.sales_place) && c.sales_place.length === 2 && c.sales_place.every(Number.isInteger))
    && (c.share_price === undefined || c.share_price === null || isPriceNow(c.share_price)) && (c.more === null || isMore(c.more)) && (c.order_book === null || isFiling(c.order_book)) && (c.plant === null || isFiling(c.plant))
    && (c.insider_trades === null || Number.isInteger(c.insider_trades?.bought) && Number.isInteger(c.insider_trades?.sold))
    && NEWS.every((k) => c[k] === null || Array.isArray(c[k]) && c[k].every(isNews)))
}
