// The funnel behind the Screening panel (DESIGN.md §10b): the investor's own framework, one step per point, over
// every company of a theme. Pure: the panel draws what this returns, and the numbers come from the server
// (ui/shared/theme-screen.ts).
//
// Two rules decide every count:
//   - a company is dropped only by a number that fails a test. No number is "not known", and it stays in, unless
//     the reader asks for known numbers only;
//   - a step that is off tests nothing, but its number is still shown and still counts in "fits", at its usual level.

import type { ScreenCompany, ScreenFiling, ScreenGroup, ScreenNews } from '../../../shared/theme-screen'

export type Verdict = 'pass' | 'fail' | 'unknown'
export type StepId = 'sector' | 'suppliers' | 'moat' | 'monopoly' | 'valuation' | 'peers' | 'scale' | 'orders' | 'governance' | 'guidance' | 'discovered' | 'capacity'

export interface Choice { value: number; label: string }
export interface Step {
  id: StepId
  /** The point's number on the investor's list. */
  point: number
  label: string
  /** What is measured, in a few words. */
  measure: string
  choices: Choice[]
  /** The setting in a word or two, where the choice's own words are too long for a row. */
  short?: string
  /** The level the step is judged at while it is off, and the one it takes when it is switched on. */
  usual: number
  on: boolean
  test: (c: ScreenCompany, level: number) => Verdict
  /** The company's own number, short enough for a row. null = not known. */
  show: (c: ScreenCompany) => string | null
}

const atLeast = (v: number | null, level: number): Verdict => (v === null ? 'unknown' : v >= level ? 'pass' : 'fail')
const atMost = (v: number | null, level: number): Verdict => (v === null ? 'unknown' : v <= level ? 'pass' : 'fail')
export const growth = (f: ScreenFiling | null): number | null => (f ? Math.round((f.now / f.prior - 1) * 1000) / 10 : null)
export const signed = (v: number, unit = '%') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 10) / 10}${unit}`
const percent = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 10) / 10}%`
/** The newest report that took a side. Reports that say neither are not an answer. */
export const newestSided = (news: ScreenNews[] | null) => news?.find((n) => n.direction === 'positive' || n.direction === 'negative') ?? null

const rises = (levels: number[], usual: string): Choice[] => levels.map((v) => ({ value: v, label: v === 0 ? usual : `${v}%+` }))

/** The steps that test a number, in the list's own order. Point 13 (sector, then names) comes first and point 7
 *  (suppliers) sits between 6 and 8; both pick groups of companies, so runFunnel does them itself. Point 2
 *  (adoption) is one answer for the whole theme and drops nobody: the panel shows it as a line of its own. */
export const STEPS: Step[] = [
  { id: 'moat', point: 1, label: 'Moat', measure: 'Return on capital', choices: rises([10, 15, 20, 30], ''), usual: 15, on: true,
    test: (c, level) => atLeast(c.return_pct, level), show: (c) => (c.return_pct === null ? null : percent(c.return_pct)) },
  { id: 'monopoly', point: 3, label: 'Monopoly', measure: 'Rank by sales in its industry', choices: [3, 5, 10].map((v) => ({ value: v, label: `Top ${v}` })), usual: 5, on: false,
    test: (c, level) => atMost(c.sales_rank, level), show: (c) => (c.sales_rank === null ? null : `#${c.sales_rank}`) },
  { id: 'valuation', point: 4, label: 'Valuation', measure: 'Price to next year’s earnings', choices: [15, 20, 30, 40].map((v) => ({ value: v, label: `Under ${v}×` })), usual: 30, on: true,
    test: (c, level) => (c.loss_making ? 'fail' : atMost(c.forward_pe, level)), show: (c) => (c.loss_making ? 'Loss' : c.forward_pe === null ? null : `${c.forward_pe >= 100 ? Math.round(c.forward_pe) : Math.round(c.forward_pe * 10) / 10}×`) },
  { id: 'peers', point: 5, label: 'Peers', measure: 'Price against its industry', choices: [{ value: -20, label: '20% cheaper' }, { value: 0, label: 'Cheaper' }, { value: 25, label: 'Up to 25% dearer' }], usual: 0, on: false,
    test: (c, level) => (c.loss_making ? 'fail' : atMost(c.pe_vs_peers_pct, level)), show: (c) => (c.pe_vs_peers_pct === null ? null : signed(c.pe_vs_peers_pct)) },
  { id: 'scale', point: 6, label: 'Scale', measure: 'Sales, latest quarter on a year ago', choices: rises([5, 10, 20, 30], ''), usual: 10, on: true,
    test: (c, level) => atLeast(c.sales_growth_pct, level), show: (c) => (c.sales_growth_pct === null ? null : signed(c.sales_growth_pct)) },
  { id: 'orders', point: 8, label: 'Order book', measure: 'Signed orders, past year', choices: rises([0, 10, 25], 'Growing'), usual: 10, on: false,
    test: (c, level) => (level === 0 && growth(c.order_book) === 0 ? 'fail' : atLeast(growth(c.order_book), level)), show: (c) => { const g = growth(c.order_book); return g === null ? null : signed(g) } },
  { id: 'governance', point: 9, label: 'Governance', measure: 'Red flags in recent news', choices: [{ value: 0, label: 'No red flags' }], short: 'No flags', usual: 0, on: true,
    test: (c) => (c.red_flags === null ? 'unknown' : c.red_flags.length ? 'fail' : 'pass'), show: (c) => (c.red_flags === null ? null : c.red_flags.length ? `${c.red_flags.length} flag${c.red_flags.length === 1 ? '' : 's'}` : 'None') },
  { id: 'guidance', point: 10, label: 'Guidance', measure: 'Latest results or outlook news', choices: [{ value: 0, label: 'Good news' }], usual: 0, on: false,
    test: (c) => { const n = newestSided(c.guidance); return n === null ? 'unknown' : n.direction === 'positive' ? 'pass' : 'fail' }, show: (c) => { const n = newestSided(c.guidance); return n === null ? null : n.direction === 'positive' ? 'Good' : 'Bad' } },
  { id: 'discovered', point: 11, label: 'Discovered', measure: 'Share price, past year', choices: [25, 50, 100].map((v) => ({ value: v, label: `Up under ${v}%` })), usual: 50, on: false,
    test: (c, level) => atMost(c.price_change_1y_pct, level), show: (c) => (c.price_change_1y_pct === null ? null : signed(c.price_change_1y_pct)) },
  { id: 'capacity', point: 12, label: 'Capacity', measure: 'Plant and equipment, past year', choices: rises([5, 10, 25], ''), usual: 10, on: false,
    test: (c, level) => atLeast(growth(c.plant), level), show: (c) => { const g = growth(c.plant); return g === null ? null : signed(g) } },
]

/** What the reader chose. `levels` holds a number for a step that is on and null for one that is off. */
export interface Settings {
  levels: Record<string, number | null>
  /** Steps that keep only companies with a known number. */
  knownOnly: string[]
  /** Point 1, second half: leave out companies the sources say AI undercuts. */
  aiProof: boolean
}
export interface Picks {
  /** Places in `groups` that are switched on. */
  groups: number[]
  chain: 'all' | 'direct' | 'suppliers'
}

/** One verdict for a company at a step, for the funnel, the marks, the card and the file alike. The second half of
 *  point 1 belongs to it: when the reader leaves out what AI undercuts, that company fails Moat whatever it earns. */
export const verdictOf = (step: Step, c: ScreenCompany, settings: Settings): Verdict =>
  (step.id === 'moat' && settings.aiProof && c.ai_undercut ? 'fail' : step.test(c, settings.levels[step.id] ?? step.usual))

export const freshSettings = (): Settings => ({ levels: Object.fromEntries(STEPS.map((s) => [s.id, s.on ? s.usual : null])), knownOnly: [], aiProof: false })
export const freshPicks = (groups: ScreenGroup[]): Picks => ({ groups: groups.flatMap((g, i) => (g.side === 'harmed' ? [] : [i])), chain: 'all' })

/** Settings kept in the browser may come from an older version of the page: only what still means something is used. */
export function readSettings(value: unknown): Settings {
  const v = value as Partial<Settings> | null
  const fresh = freshSettings()
  if (!v || typeof v !== 'object' || !v.levels || typeof v.levels !== 'object') return fresh
  const levels = { ...fresh.levels }
  for (const s of STEPS) {
    const level = v.levels[s.id]
    if (level === null || typeof level === 'number' && Number.isFinite(level)) levels[s.id] = level
  }
  const known = Array.isArray(v.knownOnly) ? v.knownOnly.filter((id) => STEPS.some((s) => s.id === id)) : []
  return { levels, knownOnly: known, aiProof: v.aiProof === true }
}

export interface Stage {
  id: 'all' | StepId
  point: number | null
  label: string
  /** The choice in force, in words. null while the step is off. */
  setting: string | null
  left: ScreenCompany[]
  dropped: number
  /** Of the companies left, how many are here only because there is no number for them. */
  unknown: number
}

export const levelWords = (step: Step, level: number) => step.choices.find((c) => c.value === level)?.label ?? (step.id === 'valuation' ? `Under ${level}×` : step.id === 'monopoly' ? `Top ${level}` : step.id === 'discovered' ? `Up under ${level}%` : step.id === 'peers' ? (level < 0 ? `${-level}% cheaper` : `Up to ${level}% dearer`) : `${level}%+`)

export function runFunnel(companies: ScreenCompany[], groups: ScreenGroup[], picks: Picks, settings: Settings): Stage[] {
  const stages: Stage[] = [{ id: 'all', point: null, label: 'All companies', setting: null, left: companies, dropped: 0, unknown: 0 }]
  let left = companies
  const push = (id: StepId, point: number, label: string, setting: string | null, keep: ScreenCompany[], unknown = 0) => {
    stages.push({ id, point, label, setting, left: keep, dropped: left.length - keep.length, unknown })
    left = keep
  }
  const chosen = new Set(picks.groups)
  // A row with no listed company is nothing to switch, so it is not counted either.
  const filled = new Set(companies.flatMap((c) => c.groups))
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
    const level = settings.levels[step.id]
    const aiToo = step.id === 'moat' && settings.aiProof
    if (level === null || level === undefined) { push(step.id, step.point, step.label, aiToo ? 'AI-proof' : null, aiToo ? left.filter((c) => !c.ai_undercut) : left); continue }
    const only = settings.knownOnly.includes(step.id)
    const verdicts = left.map((c) => ({ c, v: verdictOf(step, c, settings) })).filter(({ v }) => v === 'pass' || v === 'unknown' && !only)
    push(step.id, step.point, step.label, (step.short ?? levelWords(step, level)) + (aiToo ? ' · AI-proof' : ''), verdicts.map(({ c }) => c), verdicts.filter(({ v }) => v === 'unknown').length)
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
    moat: (c) => c.return_pct, monopoly: (c) => c.sales_rank, valuation: (c) => (c.loss_making ? Infinity : c.forward_pe), peers: (c) => c.pe_vs_peers_pct, scale: (c) => c.sales_growth_pct,
    orders: (c) => growth(c.order_book), governance: (c) => c.red_flags?.length ?? null, guidance: (c) => { const n = newestSided(c.guidance); return n ? (n.direction === 'positive' ? 1 : 0) : null },
    discovered: (c) => c.price_change_1y_pct, capacity: (c) => growth(c.plant),
  }
  const read = value[key] ?? value.fits
  return list.map((c) => ({ c, v: read(c) })).sort((a, b) => {
    if (a.v === null || b.v === null) return a.v === b.v ? size(b.c) - size(a.c) : a.v === null ? 1 : -1
    return (a.v === b.v ? 0 : a.v < b.v === down ? 1 : -1) || size(b.c) - size(a.c)
  }).map(({ c }) => c)
}

export const money = (musd: number) => (musd >= 1_000_000 ? `$${(musd / 1_000_000).toFixed(1)}tn` : musd >= 10_000 ? `$${Math.round(musd / 1000)}bn` : `$${(musd / 1000).toFixed(1)}bn`)
const dollars = (v: number) => (v < 1_000_000_000 ? `$${Math.round(v / 1_000_000)}m` : money(v / 1_000_000))

/** One company in full: every point, what was measured, and where the number came from. */
export interface Answer { point: number; label: string; verdict: Verdict; text: string; news?: ScreenNews[]; link?: { url: string; label: string } }
export function answersFor(c: ScreenCompany, settings: Settings, newsDays: number | null = null): Answer[] {
  const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  const filing = (f: ScreenFiling) => `${dollars(f.now)}, ${signed(growth(f)!)} in a year (${day(f.end)})`
  return STEPS.map((step): Answer => {
    const base = { point: step.point, label: step.label, verdict: verdictOf(step, c, settings) }
    const none = { ...base, text: 'No number yet' }
    switch (step.id) {
      case 'moat': return c.return_pct === null ? none : { ...base, text: `${percent(c.return_pct)} return on ${c.return_basis}${c.gross_margin_pct === null ? '' : `, ${percent(c.gross_margin_pct)} gross margin`}${c.ai_undercut ? '. Sources say AI undercuts this kind of business' : ''}` }
      case 'monopoly': return c.sales_rank === null ? none : { ...base, text: `#${c.sales_rank} of ${c.industry_size} by sales, ${percent(c.sales_share_pct ?? 0)} of the group` }
      case 'valuation': return c.loss_making ? { ...base, text: 'Loses money' } : c.forward_pe === null ? none : { ...base, text: `${step.show(c)} next year’s earnings` }
      case 'peers': return c.pe_vs_peers_pct === null || c.peer_pe === null ? none : { ...base, text: `${c.pe_vs_peers_pct === 0 ? 'In line with' : `${percent(Math.abs(c.pe_vs_peers_pct))} ${c.pe_vs_peers_pct < 0 ? 'cheaper' : 'dearer'} than`} its industry’s ${c.peer_pe}×` }
      case 'scale': return c.sales_growth_pct === null ? none : { ...base, text: `Latest quarter’s sales ${signed(c.sales_growth_pct)} on a year ago${c.sales_growth_5y_pct === null ? '' : `, ${signed(c.sales_growth_5y_pct)} a year over five`}` }
      case 'orders': return !c.order_book && !c.contracts?.length ? none : { ...base, text: c.order_book ? `Signed orders ${filing(c.order_book)}` : 'Contract news only', news: c.contracts ?? [], ...(c.order_book ? { link: { url: c.order_book.url, label: 'Filing' } } : {}) }
      case 'governance': { const own = c.insider_own_pct === null ? '' : `Insiders own ${percent(c.insider_own_pct)}`
        return c.red_flags === null ? { ...none, text: own || none.text } : { ...base, text: `${c.red_flags.length ? 'Red flag in the news' : `No red flag in ${newsDays ? `${newsDays} days of news` : 'the news'}`}${own ? `. ${own}` : ''}`, news: c.red_flags } }
      case 'guidance': return !c.guidance?.length ? none : { ...base, text: newestSided(c.guidance) ? (base.verdict === 'pass' ? 'Latest news is good' : 'Latest news is bad') : 'News takes no side', news: c.guidance }
      case 'discovered': return c.price_change_1y_pct === null ? none : { ...base, text: `Shares ${signed(c.price_change_1y_pct)} in a year${c.institutions_own_pct === null ? '' : `, institutions own ${percent(c.institutions_own_pct)}`}${c.named ? '. Named by the sources' : ''}` }
      case 'capacity': return !c.plant && !c.capacity?.length ? none : { ...base, text: c.plant ? `Plant and equipment ${filing(c.plant)}` : 'Expansion news only', news: c.capacity ?? [], ...(c.plant ? { link: { url: c.plant.url, label: 'Filing' } } : {}) }
      default: return none
    }
  })
}

/** The list on screen as a spreadsheet file. A name is text whatever it starts with, so a cell is never a formula. */
export function toCsv(list: ScreenCompany[], groups: ScreenGroup[], settings: Settings): string {
  const cell = (v: string | number | null) => { const s = v === null ? '' : String(v); const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe }
  const head = ['Company', 'Ticker', 'Industry', 'Country', 'Where in the theme', 'Points passed', 'Points known', 'Market cap (USD m)', 'Return %', 'Return on', 'Sales rank in industry', 'Forward P/E', 'P/E vs industry %',
    'Sales growth %, latest quarter on a year ago', 'Signed orders growth %', 'Red flags in recent news', 'Latest results or outlook news', 'Share price 1y %', 'Plant and equipment growth %']
  const rows = list.map((c) => { const s = scorecard(c, settings); const n = newestSided(c.guidance)
    return [c.name, c.ticker, c.industry, c.country, c.groups.map((i) => groups[i].label).join('; '), s.passed, s.known, c.market_cap_musd, c.return_pct, c.return_pct === null ? null : c.return_basis, c.sales_rank,
      c.loss_making ? 'Loss' : c.forward_pe, c.pe_vs_peers_pct, c.sales_growth_pct, growth(c.order_book), c.red_flags?.length ?? null, n?.direction ?? null, c.price_change_1y_pct, growth(c.plant)] })
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}
