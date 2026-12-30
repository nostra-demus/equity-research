// The funnel behind the Screening panel (DESIGN.md §10b): the investor's own framework, one step per point, over
// every company of a theme. Pure: the panel draws what this returns, and the numbers come from the server
// (ui/shared/theme-screen.ts).
//
// Two rules decide every count:
//   - a company is dropped only by a number that fails a test. No number is "not known", and it stays in, unless
//     the reader asks for known numbers only;
//   - a step that is off tests nothing, but its number is still shown and still counts in "fits", at the level in its row.

import { countryFromExchange } from '../../../shared/listing-market'
import { SOURCED, otherSource, type ScreenCompany, type ScreenSource, type ScreenFiling, type ScreenGroup, type ScreenNews, type SourceId, type Sourced } from '../../../shared/theme-screen'

export type Verdict = 'pass' | 'fail' | 'unknown'
export type StepId = 'market' | 'sector' | 'suppliers' | 'moat' | 'monopoly' | 'valuation' | 'peers' | 'scale' | 'orders' | 'governance' | 'guidance' | 'discovered' | 'capacity'

/** A step on a number: how its level reads, and the axis it is set on. `sign` and `unit` stand around the number
 *  ("≥ 15%"), `words` says it in full, `min` is the lowest level that means anything. The axis runs from `from` to
 *  `to` in bars `bar` wide, and the slider moves by `by`. A company beyond an end has a bar of its own there. */
export interface Level {
  sign: string; unit: string; min?: number
  words: (level: number) => string
  axis: { from: number; to: number; bar: number; by: number; marks: [number, string][] }
  /** The company's number on that axis. */
  at: (c: ScreenCompany) => number | null
}
export interface Step {
  id: StepId
  /** The point's number on the investor's list. */
  point: number
  label: string
  /** What is measured, in a few words. */
  measure: string
  /** Without it the step has no number to set, and `kinds` names what a company can be there. */
  level?: Level
  /** The words for pass, fail and not known, on a step with no number. */
  kinds?: Record<Verdict, string>
  /** The starting level. */
  usual: number
  on: boolean
  test: (c: ScreenCompany, level: number) => Verdict
  /** The number this step tests, where two sources report it. When they disagree about the answer, there is none. */
  sourced?: { key: Sourced; field: 'return_pct' | 'sales_growth_pct' | 'price_change_1y_pct' }
  /** The company's own number, short enough for a row. null = not known. */
  show: (c: ScreenCompany) => string | null
}

const atLeast = (v: number | null, level: number): Verdict => (v === null ? 'unknown' : v >= level ? 'pass' : 'fail')
const atMost = (v: number | null, level: number): Verdict => (v === null ? 'unknown' : v <= level ? 'pass' : 'fail')
export const times = (v: number) => `${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10}×`
/** The price to earnings a company is judged on: next year's, or last year's where nobody forecasts the next. */
export const earnings = (c: ScreenCompany) => c.forward_pe ?? c.trailing_pe
export const growth = (f: ScreenFiling | null): number | null => (f ? Math.round((f.now / f.prior - 1) * 1000) / 10 : null)
export const signed = (v: number, unit = '%') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 10) / 10}${unit}`
export const percent = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 10) / 10}%`
const WEEK_MS = 7 * 86_400_000
/** What the latest round of news says: every report within a week of the newest one that took a side. Good beside bad
 *  is mixed, never the side of whichever came last. Reports that take no side are not an answer. */
export function newsSays(news: ScreenNews[] | null): 'positive' | 'negative' | 'mixed' | null {
  const sided = (news ?? []).flatMap((n) => (n.direction === 'positive' || n.direction === 'negative' || n.direction === 'mixed' ? [{ direction: n.direction, at: Date.parse(n.reported_at) }] : []))
  const newest = Math.max(...sided.map((n) => n.at))
  const round = new Set(sided.filter((n) => newest - n.at <= WEEK_MS).map((n) => n.direction))
  return round.size > 1 ? 'mixed' : [...round][0] ?? null
}
const SAYS = { positive: 'good', negative: 'bad', mixed: 'mixed' } as const

const mark = (unit: string) => (v: number): [number, string] => [v, `${v < 0 ? '−' : ''}${Math.abs(v)}${unit}`]
const least = (at: Level['at'], from: number, to: number, bar: number, marks: number[]): Level => ({ sign: '≥', unit: '%', words: (n) => `${n}%+`, axis: { from, to, bar, by: 1, marks: marks.map(mark('%')) }, at })

/** The steps that test a number, in the list's own order. The market comes first of all, then point 13 (sector, then names), and point 7
 *  (suppliers) sits between 6 and 8; these pick groups of companies, so runFunnel does them itself. Point 2
 *  (adoption) is one answer for the whole theme and drops nobody: the panel shows it as a line of its own. */
export const STEPS: Step[] = [
  { id: 'moat', point: 1, label: 'Moat', measure: 'Return on capital', level: least((c) => c.return_pct, 0, 50, 2.5, [0, 10, 20, 30, 40, 50]), usual: 15, on: true, sourced: { key: 'return', field: 'return_pct' },
    test: (c, level) => atLeast(c.return_pct, level), show: (c) => (c.return_pct === null ? null : percent(c.return_pct)) },
  { id: 'monopoly', point: 3, label: 'Monopoly', measure: 'Rank by sales in its industry', usual: 5,
    level: { sign: 'Top', unit: '', min: 1, words: (n) => `Top ${n}`, axis: { from: 0, to: 20, bar: 1, by: 1, marks: [[0.5, '#1'], [4.5, '#5'], [9.5, '#10'], [14.5, '#15'], [19.5, '#20']] }, at: (c) => c.sales_rank },
    on: false,
    test: (c, level) => atMost(c.sales_rank, level), show: (c) => (c.sales_rank === null ? null : `#${c.sales_rank}`) },
  { id: 'valuation', point: 4, label: 'Valuation', measure: 'Price to next year’s earnings', usual: 30,
    level: { sign: '≤', unit: '×', min: 1, words: (n) => `Under ${n}×`, axis: { from: 0, to: 60, bar: 3, by: 1, marks: [0, 15, 30, 45, 60].map(mark('×')) }, at: (c) => earnings(c) },
    on: true,
    test: (c, level) => (c.loss_making ? 'fail' : atMost(earnings(c), level)), show: (c) => { const pe = earnings(c); return c.loss_making ? 'Loss' : pe === null ? null : times(pe) } },
  { id: 'peers', point: 5, label: 'Peers', measure: 'Price against its industry', usual: 0,
    level: { sign: '≤', unit: '%', words: (n) => (n < 0 ? `${-n}% cheaper` : n ? `Up to ${n}% dearer` : 'Cheaper'), axis: { from: -60, to: 100, bar: 10, by: 5, marks: [[-50, 'Half'], [0, 'Its industry'], [50, '+50%'], [100, 'Double']] }, at: (c) => c.pe_vs_peers_pct },
    on: false,
    test: (c, level) => (c.loss_making ? 'fail' : atMost(c.pe_vs_peers_pct, level)), show: (c) => (c.pe_vs_peers_pct === null ? null : signed(c.pe_vs_peers_pct)) },
  { id: 'scale', point: 6, label: 'Scale', measure: 'Sales on a year ago', level: least((c) => c.sales_growth_pct, -20, 60, 5, [-20, 0, 20, 40, 60]), usual: 10, on: true, sourced: { key: 'growth', field: 'sales_growth_pct' },
    test: (c, level) => atLeast(c.sales_growth_pct, level), show: (c) => (c.sales_growth_pct === null ? null : signed(c.sales_growth_pct)) },
  { id: 'orders', point: 8, label: 'Order book', measure: 'Signed orders, past year', level: least((c) => growth(c.order_book), -20, 60, 5, [-20, 0, 20, 40, 60]), usual: 10, on: false,
    test: (c, level) => atLeast(growth(c.order_book), level), show: (c) => { const g = growth(c.order_book); return g === null ? null : signed(g) } },
  { id: 'governance', point: 9, label: 'Governance', measure: 'Red flags in recent news', kinds: { pass: 'No flags', fail: 'Red flag', unknown: 'Not known' }, usual: 0, on: true,
    test: (c) => (c.red_flags === null ? 'unknown' : c.red_flags.length ? 'fail' : 'pass'), show: (c) => (c.red_flags === null ? null : c.red_flags.length ? `${c.red_flags.length} flag${c.red_flags.length === 1 ? '' : 's'}` : 'None') },
  { id: 'guidance', point: 10, label: 'Guidance', measure: 'Latest results or outlook news', kinds: { pass: 'Good news', fail: 'Bad news', unknown: 'Mixed or none' }, usual: 0, on: false,
    test: (c) => { const n = newsSays(c.guidance); return n === 'positive' ? 'pass' : n === 'negative' ? 'fail' : 'unknown' }, show: (c) => { const n = newsSays(c.guidance); return n && { positive: 'Good', negative: 'Bad', mixed: 'Mixed' }[n] } },
  { id: 'discovered', point: 11, label: 'Discovered', measure: 'Share price, past year', usual: 50,
    level: { sign: '≤', unit: '%', words: (n) => (n < 0 ? `Down ${-n}% or more` : `Up under ${n}%`), axis: { from: -50, to: 150, bar: 10, by: 5, marks: [-50, 0, 50, 100, 150].map(mark('%')) }, at: (c) => c.price_change_1y_pct },
    on: false, sourced: { key: 'price', field: 'price_change_1y_pct' },
    test: (c, level) => atMost(c.price_change_1y_pct, level), show: (c) => (c.price_change_1y_pct === null ? null : signed(c.price_change_1y_pct)) },
  { id: 'capacity', point: 12, label: 'Capacity', measure: 'Plant and equipment, past year', level: least((c) => growth(c.plant), -20, 60, 5, [-20, 0, 20, 40, 60]), usual: 10, on: false,
    test: (c, level) => atLeast(growth(c.plant), level), show: (c) => { const g = growth(c.plant); return g === null ? null : signed(g) } },
]

/** The markets a reader can pick one of, with the countries in each: the provider's name for a country, and the code
 *  an exchange gives. A company from anywhere else is in "Other", so every company is in exactly one. */
const MARKETS: [string, string[]][] = [
  ['US', ['USA', 'US']], ['Canada', ['Canada', 'CA']], ['Brazil', ['Brazil', 'BR']], ['Japan', ['Japan', 'JP']], ['Taiwan', ['Taiwan', 'TW']], ['South Korea', ['South Korea', 'KR']], ['India', ['India', 'IN']],
  ['China', ['China', 'Hong Kong', 'Macau', 'CN', 'HK']], ['Australia', ['Australia', 'AU']], ['Israel', ['Israel', 'IL']],
  ['Europe', ['Austria', 'Belgium', 'Cyprus', 'Czech Republic', 'Denmark', 'Finland', 'France', 'Germany', 'Greece', 'Guernsey', 'Hungary', 'Iceland', 'Ireland', 'Italy', 'Jersey', 'Luxembourg', 'Malta', 'Monaco', 'Netherlands', 'Norway',
    'Poland', 'Portugal', 'Spain', 'Sweden', 'Switzerland', 'United Kingdom', 'AT', 'BE', 'CZ', 'DK', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IT', 'NL', 'NO', 'PL', 'PT', 'ES', 'SE', 'CH', 'GB']],
]
const MARKET_OF = new Map(MARKETS.flatMap(([market, countries]) => countries.map((c) => [c, market] as const)))
/** A company's home market, wherever its shares trade: TSMC is Taiwan with a New York listing. The provider's country
 *  is the legal seat, which for Eaton or Accenture is Ireland, so the S&P 500 comes first: it takes only companies run
 *  from the US. The Russell 2000 does not settle it, because it also holds shippers and insurers run from Monaco or
 *  Bermuda. With no country, the exchange it is listed on decides. */
export function marketOf(c: Pick<ScreenCompany, 'ticker' | 'country' | 'exchange' | 'index'>): string {
  if (/S&(amp;)?P\s*500/i.test(c.index ?? '')) return 'US'
  const on = (c.exchange ?? '').trim()
  const seat = c.country ?? (isTokyo(c) ? 'JP' : /^(US|NASD)$/i.test(on) ? 'US' : countryFromExchange(on))
  return MARKET_OF.get(seat ?? '') ?? 'Other'
}
/** The markets of a theme's companies with how many are in each: the US first, then by size, "Other" last. */
export function marketsIn(companies: ScreenCompany[]): { market: string; n: number }[] {
  const n = new Map<string, number>()
  for (const c of companies) { const m = marketOf(c); n.set(m, (n.get(m) ?? 0) + 1) }
  const place = (m: string) => (m === 'US' ? 0 : m === 'Other' ? 2 : 1)
  return [...n].map(([market, n]) => ({ market, n })).sort((a, b) => place(a.market) - place(b.market) || b.n - a.n || a.market.localeCompare(b.market))
}
export const inMarket = (market: string) => `in ${market === 'US' ? 'the US' : market === 'Other' ? 'other markets' : market}`

/** What the reader chose. A step that is switched off keeps its level, and takes it up again when it comes back. */
export interface Settings {
  levels: Record<string, number>
  off: string[]
  /** Steps that keep only companies with a known number. */
  knownOnly: string[]
  /** Point 1, second half: leave out companies the sources say AI undercuts. */
  aiProof: boolean
  /** The one market the reader looks at, in every theme. null = all of them. */
  market: string | null
}
export interface Picks {
  /** Places in `groups` that are switched on. */
  groups: number[]
  chain: 'all' | 'direct' | 'suppliers'
}

/** One verdict for a company at a step, for the funnel, the marks, the card and the file alike. The second half of
 *  point 1 belongs to it: when the reader leaves out what AI undercuts, that company fails Moat whatever it earns. */
export const verdictOf = (step: Step, c: ScreenCompany, settings: Settings): Verdict =>
  (step.id === 'moat' && settings.aiProof && c.ai_undercut ? 'fail' : disputed(step, c, settings) ? 'unknown' : step.test(c, settings.levels[step.id]))
/** Two sources give this company a different answer at the reader's level: one passes it and the other does not. */
export function disputed(step: Step, c: ScreenCompany, settings: Settings): boolean {
  const other = step.sourced && c.sources[step.sourced.key]?.other
  if (other === undefined) return false
  const level = settings.levels[step.id]
  const second = { ...c, [step.sourced!.field]: other }
  // Two numbers that read the same on the page are the same: 15.0% and 14.9% are no quarrel at 15%.
  return step.show(c) !== step.show(second) && step.test(c, level) !== step.test(second, level)
}

export const freshSettings = (): Settings => ({ levels: Object.fromEntries(STEPS.map((s) => [s.id, s.usual])), off: STEPS.filter((s) => !s.on).map((s) => s.id), knownOnly: [], aiProof: false, market: null })
/** One step switched on or off, and its level with it where one is given. */
export const setStep = (settings: Settings, id: StepId, on: boolean, level = settings.levels[id]): Settings =>
  ({ ...settings, levels: { ...settings.levels, [id]: level }, off: STEPS.map((s) => s.id).filter((x) => (x === id ? !on : settings.off.includes(x))) })

/** The number in what the reader typed, or null while there is none yet ("", "−"). */
export function readLevel(step: Step, text: string): number | null {
  const typed = text.replace(/[−–]/g, '-').replace(/[^\d.-]/g, '')
  const n = Number(typed)
  return typed === '' || !Number.isFinite(n) ? null : allowed(step, n)
}
const allowed = (step: Step, n: number) => Math.max(step.level?.min ?? -Infinity, step.level?.unit ? n : Math.round(n)) + 0
export const freshPicks = (groups: ScreenGroup[]): Picks => ({ groups: groups.flatMap((g, i) => (g.side === 'harmed' ? [] : [i])), chain: 'all' })

/** Settings kept in the browser may come from an older version of the page: only what still means something is used. */
export function readSettings(value: unknown): Settings {
  const v = value as Partial<Settings> | null
  const fresh = freshSettings()
  if (!v || typeof v !== 'object' || !v.levels || typeof v.levels !== 'object') return fresh
  const levels = { ...fresh.levels }
  // The first version of the page kept null for a step that was off. A step the browser has never seen starts fresh.
  const kept = v.levels as Record<string, unknown>
  for (const s of STEPS) { const level = kept[s.id]; if (typeof level === 'number' && Number.isFinite(level)) levels[s.id] = level }
  const off = STEPS.map((s) => s.id).filter((id) => (id in kept ? kept[id] === null || Array.isArray(v.off) && v.off.includes(id) : fresh.off.includes(id)))
  const known = Array.isArray(v.knownOnly) ? v.knownOnly.filter((id) => STEPS.some((s) => s.id === id)) : []
  return { levels, off, knownOnly: known, aiProof: v.aiProof === true, market: typeof v.market === 'string' && (v.market === 'Other' || MARKETS.some(([m]) => m === v.market)) ? v.market : null }
}

export interface Stage {
  id: StepId
  point: number | null
  label: string
  /** The choice in force, in words. null while the step is off. */
  setting: string | null
  left: ScreenCompany[]
  dropped: number
  /** Of the companies left, how many are here only because there is no number for them. */
  unknown: number
}

export const levelWords = (step: Step, level: number) => step.level?.words(level) ?? step.kinds!.pass

/** One bar of a step's picture: the companies whose number lies there, split by whether they stay. */
export interface Bar { from: number | null; to: number | null; stay: number; go: number }
export interface Spread { bars: Bar[]; /** Lose money, so they have no price to earnings. */ losses: number; unknown: number }
/** A bar's place in words, for the line that names the bar under the pointer. */
export function barWords(step: Step, { from, to }: Bar): string {
  const { unit } = step.level!
  const say = (n: number) => (unit ? mark(unit)(n)[1] : `#${n}`)
  return from === null ? `Under ${say(to!)}` : to === null ? `Over ${say(from)}` : unit ? `${say(from)} to ${say(to)}` : say(to)
}
/** Where the companies that reach a step lie on its axis. Who stays is the step's own verdict, never the bar's place,
 *  so the picture and the funnel cannot disagree. The first and last bar hold what is beyond the axis. */
export function spread(step: Step, reached: ScreenCompany[], settings: Settings): Spread {
  const { axis: { from, to, bar }, at, sign } = step.level!
  const n = Math.round((to - from) / bar)
  const bars: Bar[] = Array.from({ length: n + 2 }, (_, i) => ({ from: i ? from + (i - 1) * bar : null, to: i <= n ? from + i * bar : null, stay: 0, go: 0 }))
  const out: Spread = { bars, losses: 0, unknown: 0 }
  const priced = step.id === 'valuation' || step.id === 'peers'
  for (const c of reached) {
    const v = at(c)
    if (priced && c.loss_making) { out.losses++; continue }
    const verdict = verdictOf(step, c, settings)
    // Two sources that give two answers leave the company without one, so it stands with the ones that have no number.
    if (v === null || verdict === 'unknown') { if (verdict === 'unknown') out.unknown++; continue }
    // A level keeps its own edge: "at least 15" starts a bar at 15, "at most 30" ends one there.
    const place = (v - from) / bar
    const i = Math.min(n + 1, Math.max(0, sign === '≥' ? Math.floor(place) + 1 : Math.ceil(place)))
    bars[i][verdict === 'fail' ? 'go' : 'stay']++
  }
  return out
}

export function runFunnel(companies: ScreenCompany[], groups: ScreenGroup[], picks: Picks, settings: Settings): Stage[] {
  const stages: Stage[] = []
  let left = companies
  const push = (id: StepId, point: number | null, label: string, setting: string | null, keep: ScreenCompany[], unknown = 0) => {
    stages.push({ id, point, label, setting, left: keep, dropped: left.length - keep.length, unknown })
    left = keep
  }
  const { market } = settings
  push('market', null, 'Market', market ?? 'All', market === null ? left : left.filter((c) => marketOf(c) === market))
  const chosen = new Set(picks.groups)
  // A row with no listed company is nothing to switch, so it is not counted either.
  const filled = new Set(left.flatMap((c) => c.groups))
  const rows = groups.flatMap((g, i) => (g.side === 'supplier' || !filled.has(i) ? [] : [i]))
  const on = rows.filter((i) => chosen.has(i)).length
  const supplier = (c: ScreenCompany) => c.groups.some((i) => groups[i].side === 'supplier' && chosen.has(i))
  const direct = (c: ScreenCompany) => c.groups.some((i) => groups[i].side !== 'supplier' && chosen.has(i))
  // A company that only supplies the theme is point 7's to keep or drop, not the sector step's.
  push('sector', 13, 'Sector', `${on} of ${rows.length}`, left.filter((c) => direct(c) || c.groups.some((i) => groups[i].side === 'supplier')))
  // A choice kept from before a refresh means nothing once the theme has no supplier group: the step is then off.
  const chain = groups.some((g) => g.side === 'supplier') ? picks.chain : null
  const suppliers = () => push('suppliers', 7, 'Suppliers', chain && { all: 'Included', direct: 'Left out', suppliers: 'Only these' }[chain],
    left.filter((c) => (chain === 'suppliers' ? supplier(c) : chain === 'direct' ? direct(c) : direct(c) || supplier(c))))
  for (const step of STEPS) {
    if (step.point === 8) suppliers()
    if (settings.off.includes(step.id)) { push(step.id, step.point, step.label, null, left); continue }
    const only = settings.knownOnly.includes(step.id)
    const verdicts = left.map((c) => ({ c, v: verdictOf(step, c, settings) })).filter(({ v }) => v === 'pass' || v === 'unknown' && !only)
    push(step.id, step.point, step.label, levelWords(step, settings.levels[step.id]) + (step.id === 'moat' && settings.aiProof ? ', after AI' : ''), verdicts.map(({ c }) => c), verdicts.filter(({ v }) => v === 'unknown').length)
  }
  return stages
}

/** One mark per point, in the list's own order, and how many of the known ones pass. */
export function scorecard(c: ScreenCompany, settings: Settings): { marks: { step: Step; verdict: Verdict }[]; passed: number; known: number } {
  const marks = STEPS.map((step) => ({ step, verdict: verdictOf(step, c, settings) }))
  return { marks, passed: marks.filter((m) => m.verdict === 'pass').length, known: marks.filter((m) => m.verdict !== 'unknown').length }
}

export type SortKey = 'fits' | 'size' | StepId
/** Best fit first. A company with few known numbers must not lead only because nothing is known against it. */
export function sortCompanies(list: ScreenCompany[], settings: Settings, key: SortKey, down: boolean): ScreenCompany[] {
  const size = (c: ScreenCompany) => c.market_cap_musd ?? -1
  const value: Record<string, (c: ScreenCompany) => number | null> = {
    fits: (c) => scorecard(c, settings).passed, size: (c) => c.market_cap_musd,
    moat: (c) => c.return_pct, monopoly: (c) => c.sales_rank, valuation: (c) => (c.loss_making ? Infinity : earnings(c)), peers: (c) => c.pe_vs_peers_pct, scale: (c) => c.sales_growth_pct,
    orders: (c) => growth(c.order_book), governance: (c) => c.red_flags?.length ?? null, guidance: (c) => { const n = newsSays(c.guidance); return n && { positive: 2, mixed: 1, negative: 0 }[n] },
    discovered: (c) => c.price_change_1y_pct, capacity: (c) => growth(c.plant),
  }
  const read = value[key] ?? value.fits
  return list.map((c) => ({ c, v: read(c) })).sort((a, b) => {
    if (a.v === null || b.v === null) return a.v === b.v ? size(b.c) - size(a.c) : a.v === null ? 1 : -1
    return (a.v === b.v ? 0 : a.v < b.v === down ? 1 : -1) || size(b.c) - size(a.c)
  }).map(({ c }) => c)
}

export const money = (musd: number) => (musd >= 1_000_000 ? `$${(musd / 1_000_000).toFixed(1)}tn` : musd >= 10_000 ? `$${Math.round(musd / 1000)}bn` : `$${(musd / 1000).toFixed(1)}bn`)
/** An amount from a filing, in the currency it was filed in. */
const amount = (v: number, currency?: string) => { const text = v < 1_000_000_000 ? `$${Math.round(v / 1_000_000)}m` : money(v / 1_000_000); return currency ? `${currency} ${text.slice(1)}` : text }

/** What each source is called: as the name under a number, and in front of a second one. */
export const SOURCE_NAME: Record<SourceId, string> = { filing: 'Filing', funds: 'Fund reports', closes: 'SEC prices', finviz: 'Finviz', twse: 'Taiwan Stock Exchange', annual: 'Yearly report' }
const SOURCE_SAYS: Record<SourceId, string> = { filing: 'its filing says', funds: 'the funds’ own reports say', closes: 'the SEC’s prices say', finviz: 'Finviz says', twse: 'its exchange says', annual: 'its yearly report says' }
/** These say what they say to the end of a period, the others on a day. */
const reported = (from: SourceId) => from === 'filing' || from === 'funds' || from === 'annual'

/** "TSE" is Tokyo only with a Tokyo number: Toronto writes it too. */
const isTokyo = ({ ticker, exchange }: Pick<ScreenCompany, 'ticker' | 'exchange'>) => (exchange ?? '').trim().toUpperCase() === 'TSE' && /^\d{4}$/.test(ticker)
/** Google's code for an exchange outside the US whose tickers carry their market ("SU.PA"). It lists none for Oslo, Dublin
 *  and Athens. */
const HOME_CODE: Record<string, string> = { TWSE: 'TPE', LSE: 'LON', 'EURONEXT PARIS': 'EPA', 'BORSA ITALIANA': 'BIT', BME: 'BME', 'EURONEXT AMSTERDAM': 'AMS', 'EURONEXT BRUSSELS': 'EBR', 'EURONEXT LISBON': 'ELI', 'NASDAQ STOCKHOLM': 'STO', 'NASDAQ COPENHAGEN': 'CPH', 'NASDAQ HELSINKI': 'HEL', VIENNA: 'VIE' }
/** The company's page on Google Finance, under the exchange codes Google lists. No link where the exchange is not
 *  known for certain. */
export function googleFinance({ ticker, exchange }: Pick<ScreenCompany, 'ticker' | 'exchange'>): string | null {
  const on = (exchange ?? '').trim().toUpperCase()
  const home = HOME_CODE[on]
  if (home) return `https://www.google.com/finance/quote/${encodeURIComponent(ticker.replace(/\.[A-Z]+$/, '').replace('-', home === 'LON' ? '.' : '-'))}:${home}`
  const code = /^NAS/.test(on) ? 'NASDAQ' : /AMEX|AMERICAN/.test(on) ? 'NYSEAMERICAN' : on === 'NYSE' || on === 'NSE' ? on : isTokyo({ ticker, exchange }) ? 'TYO' : null
  return code && `https://www.google.com/finance/quote/${encodeURIComponent(ticker.replace('-', code === 'NSE' ? '-' : '.'))}:${code}`
}

/** What stretch of time the sales growth is about. The Taiwan exchange counts sales from January on. */
const salesOf = (s?: ScreenSource) => (s?.from === 'twse' ? `Sales January to ${new Date(`${s.at}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}` : s?.from === 'annual' ? 'Yearly sales' : 'Latest quarter’s sales')

/** One company in full: every point, what was measured, and where the number came from. `mixed`: what stands behind it
 *  disagrees (news with news, news with a filing, one source with another), so it is not shown as a clean pass. */
export interface Answer { point: number; label: string; verdict: Verdict; text: string; mixed?: boolean; news?: ScreenNews[]; link?: { url: string; label: string }; source?: string }
export function answersFor(c: ScreenCompany, settings: Settings, newsDays: number | null = null): Answer[] {
  const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  // A filing is as old as its date. News since then that is not good says so beside it.
  const filing = (what: string, f: ScreenFiling, news: ScreenNews[] | null) => {
    const since = newsSays((news ?? []).filter((n) => n.reported_at.slice(0, 10) > f.end))
    const doubt = since === 'negative' || since === 'mixed'
    return { text: `${what} ${amount(f.now, f.currency)}, ${signed(growth(f)!)} in a year (${day(f.end)})${doubt ? `. News since then is ${SAYS[since]}` : ''}`, mixed: doubt, link: { url: f.url, label: 'Filing' } }
  }
  /** A source with its day: the end of a quarter in full, the day of a read without the year. */
  const named = ({ from, at }: Pick<ScreenSource, 'from' | 'at'>) => (reported(from) ? `${SOURCE_NAME[from].toLowerCase()} to ${day(at)}` : `${SOURCE_NAME[from]}, ${day(at).slice(0, -5)}`)
  /** The other source's number, where the two are apart. `told` asks for it anyway. */
  const versus = (key: Sourced, s: ScreenSource, say: (v: number) => string, told = false) => (s.other !== undefined && (told || s.agrees === false) ? [`${SOURCE_SAYS[otherSource(key, s.from)]} ${say(s.other)}`] : [])
  const noted = (text: string, notes: string[]) => (notes.length ? `${text} (${notes.join(', ')})` : text)
  /** A second number in the same answer. It names its own source where that is not the first one's. */
  const also = (text: string, key: Sourced, first: Sourced, say: (v: number) => string) => {
    const s = c.sources[key]
    return s ? noted(text, [...(s.from === c.sources[first]?.from ? [] : [named(s)]), ...versus(key, s, say)]) : text
  }
  return STEPS.map((step): Answer => {
    const doubt = disputed(step, c, settings)
    const base = { point: step.point, label: step.label, verdict: verdictOf(step, c, settings), ...(doubt ? { mixed: true } : {}) }
    /** What stands under a number: a filing to open, or its source and the day it was read. `rest` follows the number and
     *  its note, and is not that source's own number. */
    const from = (text: string, key: Sourced, rest = '', say: (v: number) => string = String) => {
      const s = c.sources[key]
      if (!s) return { text: text + rest }
      const own = s.from === 'filing' || s.from === 'annual'
      return { text: noted(text, [...(own ? [`to ${day(s.at)}`] : []), ...versus(key, s, say, doubt)]) + rest, ...(own && c.filing ? { link: { url: c.filing.url, label: SOURCE_NAME[s.from] } } : { source: named(s) }) }
    }
    const none = { ...base, text: 'No number yet' }
    switch (step.id) {
      case 'moat': return c.return_pct === null ? none : { ...base, ...from(`${percent(c.return_pct)} return on ${c.return_basis}`, 'return', `${c.gross_margin_pct === null ? '' : `, ${also(`${percent(c.gross_margin_pct)} gross margin`, 'margin', 'return', percent)}`}${c.ai_undercut ? '. Sources say AI undercuts this kind of business' : ''}`, percent) }
      case 'monopoly': return c.sales_rank === null ? none : { ...base, ...from(`#${c.sales_rank} of ${c.industry_size} by sales`, 'sales', `, ${percent(c.sales_share_pct ?? 0)} of the group`, (v) => `${money(v)} a year, not ${money(c.sales_musd ?? 0)}`) }
      case 'valuation': return c.loss_making ? { ...base, text: 'Loses money' } : earnings(c) === null ? none : { ...base, ...from(`${step.show(c)} ${c.forward_pe === null ? 'last' : 'next'} year’s earnings`, 'earnings') }
      case 'peers': return c.pe_vs_peers_pct === null || c.peer_pe === null ? none : { ...base, ...from(`${c.pe_vs_peers_pct === 0 ? 'In line with' : `${percent(Math.abs(c.pe_vs_peers_pct))} ${c.pe_vs_peers_pct < 0 ? 'cheaper' : 'dearer'} than`} its industry’s ${c.peer_pe}×`, 'earnings') }
      case 'scale': return c.sales_growth_pct === null ? none : { ...base, ...from(`${salesOf(c.sources.growth)} ${signed(c.sales_growth_pct)} on a year ago`, 'growth', c.sales_growth_5y_pct === null ? '' : `, ${signed(c.sales_growth_5y_pct)} a year over five${c.sources.growth?.from === 'filing' ? ' (Finviz)' : ''}`, signed) }
      case 'orders': return !c.order_book && !c.contracts?.length ? none : { ...base, news: c.contracts ?? [], ...(c.order_book ? filing('Signed orders', c.order_book, c.contracts) : { text: 'Contract news only' }) }
      case 'governance': { const own = c.insider_own_pct === null ? '' : `Insiders own ${percent(c.insider_own_pct)}`
        const read = own && c.sources.owners?.from === 'finviz' ? { source: named(c.sources.owners) } : {}
        return c.red_flags === null ? { ...none, ...read, text: own || none.text } : { ...base, ...read, text: `${c.red_flags.length ? 'Red flag in the news' : `No red flag in ${newsDays ? `${newsDays} days of news` : 'the news'}`}${own ? `. ${own}` : ''}`, news: c.red_flags } }
      case 'guidance': { const says = newsSays(c.guidance)
        return !c.guidance?.length ? none : { ...base, text: says ? `Latest news is ${SAYS[says]}` : 'News takes no side', news: c.guidance, mixed: says === 'mixed' } }
      case 'discovered': return c.price_change_1y_pct === null ? none : { ...base, ...from(`Shares ${signed(c.price_change_1y_pct)} in a year`, 'price', `${c.institutions_own_pct === null ? '' : `, ${also(`institutions own ${percent(c.institutions_own_pct)}`, 'owners', 'price', percent)}`}${c.named ? '. Named by the sources' : ''}`, signed) }
      case 'capacity': return !c.plant && !c.capacity?.length ? none : { ...base, news: c.capacity ?? [], ...(c.plant ? filing('Plant and equipment', c.plant, c.capacity) : { text: 'Expansion news only' }) }
      default: return none
    }
  })
}

/** The list on screen as a spreadsheet file. A name is text whatever it starts with, so a cell is never a formula. */
export function toCsv(list: ScreenCompany[], groups: ScreenGroup[], settings: Settings): string {
  const cell = (v: string | number | null) => { const s = v === null ? '' : String(v); const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe }
  const head = ['Company', 'Ticker', 'Industry', 'Country', 'Where in the theme', 'Points passed', 'Points known', 'Market cap (USD m)', 'Return %', 'Return on', 'Sales rank in industry', 'Forward P/E', 'P/E on last year', 'P/E vs industry %',
    'Sales growth % on a year ago', 'Signed orders growth %', 'Red flags in recent news', 'Latest results or outlook news', 'Share price 1y %', 'Institutions own %', 'Plant and equipment growth %', ...SOURCED.map((key) => `Source: ${key}`)]
  const source = (s?: ScreenSource) => s ? `${SOURCE_NAME[s.from]} ${reported(s.from) ? 'to' : 'on'} ${s.at}${s.other === undefined ? '' : `, second source ${s.agrees ? 'agrees' : 'differs'}: ${s.other}`}` : null
  const rows = list.map((c) => { const s = scorecard(c, settings); const n = newsSays(c.guidance)
    return [c.name, c.ticker, c.industry, c.country, c.groups.map((i) => groups[i].label).join('; '), s.passed, s.known, c.market_cap_musd, c.return_pct, c.return_pct === null ? null : c.return_basis, c.sales_rank,
      c.loss_making ? 'Loss' : c.forward_pe, c.trailing_pe, c.pe_vs_peers_pct, c.sales_growth_pct, growth(c.order_book), c.red_flags?.length ?? null, n, c.price_change_1y_pct, c.institutions_own_pct, growth(c.plant), ...SOURCED.map((key) => source(c.sources[key]))] })
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}
