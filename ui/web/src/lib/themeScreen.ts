// The funnel behind the Screening panel (DESIGN.md §10b): the investor's own framework, one step per point, over
// every company of a theme. Pure: the panel draws what this returns, and the numbers come from the server
// (ui/shared/theme-screen.ts).
//
// Two rules decide every count:
//   - a company is dropped only by a number that fails a test. No number is "not known", and it stays in, unless
//     the reader asks for known numbers only;
//   - a step that is off tests nothing, but its number is still shown and still counts in "fits", at the level in its row.
// A step is named after the number it tests. The framework's own word for it ("Moat") stands beside that, never instead.

import { countryFromExchange } from '../../../shared/listing-market'
import { stampInstant } from './format'
import { LINK_KINDS, MORE_IDS, PRICE_SOURCES, SOURCED, newsSays, otherSource, readLink, type LinkKind, type MoreId, type ScreenCompany, type ScreenSource, type ScreenFiling, type ScreenGroup, type ScreenLink, type ScreenNews, type ScreenNewsRead, type SourceId, type Sourced, type ThemeScreenRead } from '../../../shared/theme-screen'

export type Verdict = 'pass' | 'fail' | 'unknown'
export type FrameworkId = 'moat' | 'monopoly' | 'valuation' | 'peers' | 'scale' | 'orders' | 'governance' | 'guidance' | 'discovered' | 'capacity'
export type StepId = 'market' | 'sector' | 'suppliers' | 'link' | FrameworkId | 'legal' | 'size' | 'gross' | 'growth5' | 'insiders' | 'buying' | 'funds' | MoreId

export type Sign = '≥' | '≤'
/** A step on a number: how its level reads, and the axis it is set on. The sign and `unit` stand around the number
 *  ("≥ 15%"), `words` says it in full, `min` is the lowest level that means anything. The axis runs from `from` to
 *  `to` in bars `bar` wide, and the slider moves by `by`. A company beyond an end has a bar of its own there. An axis
 *  with `stops` has a bar between every two of them instead, for a number that runs over several powers of ten. */
export interface Level {
  sign: Sign; unit: string; min?: number
  /** Stands in front of the number: "$", or "Top" where that is what the sign means. */
  lead?: string
  /** The reader can turn the sign round. */
  either?: true
  words: (level: number, sign: Sign) => string
  axis: { from: number; to: number; bar: number; by: number; marks: [number, string][]; stops?: number[] }
  /** The company's number on that axis. */
  at: (c: ScreenCompany) => number | null
  /** For a company without that number, the least and the most it can be, and where it then stands in the picture and the
   *  order. At a level that both lie on one side of, that is an answer. */
  within?: (c: ScreenCompany) => { from: number; to: number; at: number } | null
}
/** What the open step says about its number. `against` only where it is held against something else than the level. */
export interface Rule {
  measure: string; against?: string; source: string; gap: string
  /** What the number does and does not take in, where its name alone would mislead. */
  how?: string
  /** Who gives the number, and what is measured, for companies listed only in another market. Said once it is read. */
  home?: Record<string, string>; measuredAt?: Record<string, string>
}
/** The rule's words, and those for each other market whose companies are here. */
export const wordsFor = (text: string, by: Record<string, string> | undefined, home: string[]) => [text, ...home.flatMap((m) => (by?.[m] ? [`${m}: ${by[m]}`] : []))].join('. ')
export interface Step {
  id: StepId
  /** The number it tests, by its own name. */
  label: string
  /** The framework's word for it. None on a filter the reader added. */
  idea?: string
  /** The period and the comparison, in the few words that stand under the name. */
  basis: string | ((level: number) => string)
  rule: Rule
  /** The number is about a year of the company's accounts. */
  year?: true
  /** Without it the step has no number to set, and `kinds` names what a company can be there. */
  level?: Level
  /** The words for pass, fail and not known, on a step with no number, and `keeps` for its choice in the row. */
  kinds?: Record<Verdict, string> & { keeps: string }
  /** Where the filter stands in the list of filters to add. A step without it is one of the framework's. */
  group?: string
  /** The starting level. */
  usual: number
  on: boolean
  /** Only on a step with no number. */
  test?: (c: ScreenCompany) => Verdict
  /** A company that loses money fails it: that is an answer, not a missing number. */
  losses?: true
  /** The number this step tests, where two sources report it. When they disagree about the answer, there is none. */
  sourced?: { key: Sourced; field: 'return_pct' | 'sales_growth_pct' | 'price_change_1y_pct' | 'market_cap_musd' | 'gross_margin_pct' | 'institutions_own_pct' }
  /** Whose source stands behind it, where a company's number can come from more than one. */
  from?: Sourced
  /** The company's own number, short enough for a row. null = not known. */
  show: (c: ScreenCompany) => string | null
}

export const times = (v: number) => `${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10}×`
/** The price to earnings a company is judged on: next year's where there is a forecast, or the last year's. */
export const earnings = (c: ScreenCompany) => c.forward_pe ?? c.trailing_pe
export const growth = (f: ScreenFiling | null): number | null => (f ? Math.round((f.now / f.prior - 1) * 1000) / 10 : null)
export const signed = (v: number, unit = '%') => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 10) / 10}${unit}`
export const percent = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.round(Math.abs(v) * 10) / 10}%`
const SAYS = { positive: 'good', negative: 'bad', mixed: 'mixed' } as const

/** A company's bad reports of one kind. An empty list is an answer only where the archive holds some news on it. */
const badNews = (bad: ScreenNews[] | null, c: ScreenCompany): Verdict => (bad === null ? 'unknown' : bad.length ? 'fail' : c.in_news ? 'pass' : 'unknown')
const badCount = (bad: ScreenNews[] | null, c: ScreenCompany) => (bad?.length ? `${bad.length} bad` : bad && c.in_news ? 'None bad' : null)
const NEWS_KINDS = { keeps: 'None', pass: 'News, none bad', fail: 'Bad report', unknown: 'Not known' }

const mark = (unit: string, lead = '') => (v: number): [number, string] => [v, `${v < 0 ? '−' : ''}${lead}${Math.abs(v)}${unit}`]
/** An axis in one unit, with its marks. */
const axis = (unit: string, from: number, to: number, bar: number, marks: number[], by = 1): Level['axis'] => ({ from, to, bar, by, marks: marks.map(mark(unit)) })
const plain = (unit: string, lead = ''): Level['words'] => (n, sign) => `${mark(unit, lead)(n)[1]} or ${sign === '≥' ? 'more' : 'less'}`
const level = (sign: Sign, unit: string, at: Level['at'], on: Level['axis'], extra: Partial<Level> = {}): Level => ({ sign, unit, words: plain(unit, extra.lead), axis: on, at, ...extra })
/** A company's number as a row shows it. */
const shown = (at: Level['at'], say: (v: number) => string) => (c: ScreenCompany) => { const v = at(c); return v === null ? null : say(v) }
/** What is known of a company without the exact number: the places by sales it can have, and the most its return can be. */
const placeWithin: Level['within'] = ({ sales_place: p }) => (p ? { from: p[0], to: p[1], at: p[0] } : null)
const returnWithin: Level['within'] = ({ return_most: v }) => (v === undefined ? null : { from: -Infinity, to: v, at: v })
const BY_REPORT = { Europe: 'its yearly report', 'South Korea': 'its reports at the regulator there' }
const AT_HOME = { Taiwan: 'its exchange', ...BY_REPORT }
const FILED = 'The company’s SEC filing'
/** The SEC prints the closes of every US-listed share twice a month, two to six weeks late. They stand in where the others
 *  have no price. */
const PRICED = 'The company’s SEC filing, at the newest share price from CNBC or Yahoo. Where neither has one, at the SEC’s, which is two to six weeks old'
/** For a number that only Finviz had: its pages are closed to programs, and no free source we may read has it. */
export const NONE_NOW = 'None now. Finviz is closed to programs, and we found no other free source'
const APART = 'No number, or two sources that fall on different sides of the level'

/** The framework's points that test a number or the news, in the list's own order. Points 13 (sector) and 7 (suppliers)
 *  pick companies, so runFunnel does them itself, after the market. Point 2 (adoption) is one answer for the whole theme
 *  and drops nobody: the panel shows it apart from the filters. */
const FRAMEWORK: Step[] = [
  { id: 'moat', idea: 'Moat', label: 'Return on capital', basis: 'past 12 months', year: true, usual: 15, on: true, sourced: { key: 'return', field: 'return_pct' },
    rule: { measure: 'Net income ÷ (equity + long-term debt). Banks and insurers: net income ÷ equity', how: 'From SEC filings: income of 12 months, balances on the last day, not averaged. Other owners’ share of subsidiaries is in neither income nor equity. The debt is the whole group’s, without what falls due within a year where the filing shows that apart. Others measure return on capital in other ways, often before interest', source: FILED, home: AT_HOME, gap: `${APART}. Where only the long-term debt is missing, net income ÷ equity is the most it can be, and below the level that is an answer` },
    level: level('≥', '%', (c) => c.return_pct, axis('%', 0, 50, 2.5, [0, 10, 20, 30, 40, 50]), { within: returnWithin }),
    show: (c) => (c.return_pct !== null ? percent(c.return_pct) : c.return_most === undefined ? null : c.return_most > 0 ? `≤ ${percent(c.return_most)}` : '< 0%') },
  { id: 'monopoly', idea: 'Monopoly', label: 'Sales rank in industry', basis: 'past 12 months', year: true, from: 'sales', usual: 5, on: false,
    rule: { measure: 'Place by yearly sales. A rank, not a share of the market', against: 'Companies over $2bn in the same industry, in every market we read', how: 'Where other US-listed companies of its industry have no sales figure, it can stand anywhere between two places, and the level counts only if both are on one side of it', source: FILED, home: AT_HOME, gap: 'No full year of sales for it, or too many others of its industry without one. Banks and insurers have no place: they do not file one kind of sales' },
    level: { sign: '≤', lead: 'Top', unit: '', min: 1, words: (n) => `Top ${n}`, axis: { from: 0, to: 20, bar: 1, by: 1, marks: [[0.5, '#1'], [4.5, '#5'], [9.5, '#10'], [14.5, '#15'], [19.5, '#20']] }, at: (c) => c.sales_rank, within: placeWithin },
    show: (c) => (c.sales_rank !== null ? `#${c.sales_rank}` : c.sales_place ? `#${c.sales_place.join('–')}` : null) },
  { id: 'valuation', idea: 'Valuation', label: 'Price to earnings', basis: 'past 12 months', year: true, from: 'earnings', usual: 30, on: true, losses: true,
    rule: { measure: 'Market value ÷ net income. Not next year’s forecast, which no free source gives. A company that loses money is removed', source: PRICED, home: AT_HOME, gap: 'No earnings figure, or no market value we can be sure of. Property trusts are never given one' },
    level: level('≤', '×', (c) => earnings(c), axis('×', 0, 60, 3, [0, 15, 30, 45, 60]), { min: 1 }), show: (c) => { const pe = earnings(c); return c.loss_making ? 'Loss' : pe === null ? null : times(pe) } },
  { id: 'peers', idea: 'Peers', label: 'P/E against industry', basis: (n) => (n < 0 ? `at least ${-n}% cheaper` : n ? `up to ${n}% dearer` : 'same or cheaper'), from: 'earnings', usual: 0, on: false, losses: true,
    rule: { measure: 'Price to earnings of the past 12 months. A company that loses money is removed', against: 'The middle company of its industry', source: PRICED, home: AT_HOME, gap: 'No price to earnings, or fewer than five others to compare with' },
    level: { sign: '≤', unit: '%', words: (n) => (n < 0 ? `At least ${-n}% cheaper` : n ? `Up to ${n}% dearer` : 'Same or cheaper'), axis: { from: -60, to: 100, bar: 10, by: 5, marks: [[-50, 'Half'], [0, 'Its industry'], [50, '+50%'], [100, 'Double']] }, at: (c) => c.pe_vs_peers_pct }, show: shown((c) => c.pe_vs_peers_pct, (v) => signed(v)) },
  { id: 'scale', idea: 'Scale', label: 'Sales growth', basis: 'latest quarter on a year ago', usual: 10, on: true, sourced: { key: 'growth', field: 'sales_growth_pct' },
    rule: { measure: 'Sales of the latest reported quarter', measuredAt: { Taiwan: 'the months of this year so far', Europe: 'the last full year' }, against: 'The same months a year before', source: FILED, home: AT_HOME, gap: APART },
    level: level('≥', '%', (c) => c.sales_growth_pct, axis('%', -20, 60, 5, [-20, 0, 20, 40, 60])), show: shown((c) => c.sales_growth_pct, (v) => signed(v)) },
  { id: 'orders', idea: 'Order book', label: 'Order book growth', basis: 'on a year ago', usual: 10, on: false,
    rule: { measure: 'Remaining performance obligations: sales under contract still to come, over all the years ahead, with money already received for them. The filing itself says how much falls in the next 12 months', against: 'The same line a year before', source: 'The company’s SEC filing only', gap: 'Its filings give no such figure' },
    level: level('≥', '%', (c) => growth(c.order_book), axis('%', -20, 60, 5, [-20, 0, 20, 40, 60])), show: shown((c) => growth(c.order_book), (v) => signed(v)) },
  { id: 'governance', idea: 'Governance', label: 'Bad governance news', basis: 'past 90 days', usual: 0, on: true, kinds: NEWS_KINDS,
    rule: { measure: 'Important reports on its management and accounts. Lawsuits and regulators are a filter of their own. The board, pay and accounts themselves are not checked', source: 'Our news archive', gap: 'No important news on the company, or a report that does not say if it is good or bad for it' },
    test: (c) => badNews(c.red_flags, c), show: (c) => badCount(c.red_flags, c) },
  { id: 'guidance', idea: 'Guidance', label: 'Results and outlook news', basis: 'past 90 days', usual: 0, on: false, kinds: { keeps: 'Good', pass: 'Good', fail: 'Bad', unknown: 'Not known' },
    rule: { measure: 'What the newest reports on results and outlook say. Results are not held against what management promised', source: 'Our news archive', gap: 'No such news, or good and bad within a week' },
    test: (c) => { const n = newsSays(c.guidance); return n === 'positive' ? 'pass' : n === 'negative' ? 'fail' : 'unknown' }, show: (c) => { const n = newsSays(c.guidance); return n && { positive: 'Good', negative: 'Bad', mixed: 'Mixed' }[n] } },
  { id: 'discovered', idea: 'Discovered', label: 'Share price change', basis: 'past 12 months', usual: 50, on: false, sourced: { key: 'price', field: 'price_change_1y_pct' },
    rule: { measure: 'The newest share price', against: 'The close a year before that', source: 'The newest from CNBC or Yahoo. Where neither has one, the SEC’s, which is two to six weeks old. The close of a year ago is the SEC’s', gap: 'No price a year apart, a jump that can be a split, or CNBC and Yahoo do not agree on the price' },
    level: level('≤', '%', (c) => c.price_change_1y_pct, axis('%', -50, 150, 10, [-50, 0, 50, 100, 150], 5), { either: true }), show: shown((c) => c.price_change_1y_pct, (v) => signed(v)) },
  { id: 'capacity', idea: 'Capacity', label: 'Plant and equipment', basis: 'book value, on a year ago', usual: 10, on: false,
    rule: { measure: 'Net book value: what was paid, less wear. Not a measure of capacity. Buying another company or higher prices raise it too', against: 'The same line a year before', source: 'The company’s SEC filing only', gap: 'Its filings give no such figure' },
    level: level('≥', '%', (c) => growth(c.plant), axis('%', -20, 60, 5, [-20, 0, 20, 40, 60])), show: shown((c) => growth(c.plant), (v) => signed(v)) },
]

const NO_NUMBER = 'No number for it'
/** One more filter on a number, off until the reader adds it. */
function added(group: string, id: StepId, label: string, basis: string, usual: number, on: Level, say: (v: number) => string, rule: Partial<Rule> & { measure: string }, extra: Partial<Step> = {}): Step {
  return { id, group, label, basis, usual, on: false, rule: { source: NONE_NOW, gap: NO_NUMBER, ...rule }, level: { either: true, ...on }, show: shown(on.at, say), ...extra }
}
const more = (id: MoreId) => (c: ScreenCompany) => c.more?.values[id] ?? null
const MORE = new Set<string>(MORE_IDS)
const billions = (c: ScreenCompany) => (c.market_cap_musd === null ? null : c.market_cap_musd / 1000)
const SIZES = [2, 5, 10, 20, 50, 100, 200, 500, 1000]
/** The filters a reader can add, by what they are about. */
const ADDED: Step[] = [
  added('Size', 'size', 'Market value', 'at the newest price', 10, level('≥', 'bn', billions, { from: 2, to: 1000, bar: 1, by: 1, stops: SIZES, marks: [2, 10, 50, 200].map(mark('bn', '$')).concat([[1000, '$1tn']]) }, { lead: '$' }), (v) => money(v * 1000),
    { measure: 'All shares at the newest price', source: PRICED, home: { Taiwan: 'its exchange', Europe: 'the same, else fund reports and SEC prices', 'South Korea': 'the same, else fund reports' }, gap: 'The shares in its filing and those the funds report do not fit together, or it is a foreign company whose US share can stand for several of its own. Or its price has jumped in the last weeks, which can be a split, or CNBC and Yahoo do not agree on it' }, { sourced: { key: 'size', field: 'market_cap_musd' } }),
  added('Profit', 'gross', 'Gross margin', 'past 12 months', 40, level('≥', '%', (c) => c.gross_margin_pct, axis('%', 0, 100, 5, [0, 25, 50, 75, 100])), percent,
    { measure: 'What is left of sales after the cost of what was sold', source: FILED, home: AT_HOME, gap: APART }, { year: true, sourced: { key: 'margin', field: 'gross_margin_pct' } }),
  added('Profit', 'operating_margin', 'Operating margin', 'past 12 months', 15, level('≥', '%', more('operating_margin'), axis('%', -10, 50, 3, [-10, 5, 20, 35, 50])), percent, { measure: 'Operating profit ÷ sales', source: FILED, home: BY_REPORT, gap: 'Its filing gives no operating profit. Not used for banks and insurers' }, { year: true }),
  added('Profit', 'cash_yield', 'Free cash flow yield', 'last full year', 4, level('≥', '%', more('cash_yield'), axis('%', 0, 15, 1, [0, 5, 10, 15], 0.5)), percent,
    { measure: 'Cash from operations less what was paid for plant, equipment and software ÷ market value', source: PRICED, home: BY_REPORT, how: 'Below zero where more cash goes out than comes in', gap: 'Its filing does not show both, or no market value. Not worked out for banks and insurers' }, { year: true }),
  added('Growth', 'growth5', 'Sales growth, 5 years', 'average a year', 10, level('≥', '%', (c) => c.sales_growth_5y_pct, axis('%', -10, 40, 2.5, [-10, 0, 10, 20, 30, 40])), (v) => signed(v), { measure: 'Sales of the last full year against those of five years before, as an average a year', source: FILED, gap: 'Its filings do not give both years under one name' }, { from: 'growth5' }),
  added('Growth', 'profit_forecast', 'EPS growth forecast', 'earnings per share, next year', 15, level('≥', '%', more('profit_forecast'), axis('%', -20, 80, 5, [-20, 0, 20, 40, 60, 80])), (v) => signed(v), { measure: 'Forecast growth of earnings per share (EPS) in the next fiscal year', how: 'Not total profit, which grows at another pace when the number of shares changes' }),
  added('Debt, payouts', 'debt', 'Debt to equity', 'newest balance sheet', 1, level('≤', '×', more('debt'), axis('×', 0, 4, 0.2, [0, 1, 2, 3, 4], 0.1), { min: 0 }), (v) => `${Math.round(v * 100) / 100}×`, { measure: 'All debt ÷ equity, without leases', source: FILED, home: BY_REPORT, gap: 'Its filing does not show all the debt due within a year, or equity is below zero. Not used for banks and insurers' }),
  added('Debt, payouts', 'dividend', 'Dividend yield', 'last full year, at the newest price', 2, level('≥', '%', more('dividend'), axis('%', 0, 10, 0.5, [0, 2, 4, 6, 8, 10], 0.5), { min: 0 }), percent, { measure: 'Dividends on common shares in the last full year ÷ market value', source: PRICED, home: BY_REPORT, gap: 'Its filing shows none, or no market value. Most of these pay none' }, { year: true }),
  added('Owners', 'insiders', 'Insiders own', 'of the company', 5, level('≥', '%', (c) => c.insider_own_pct, axis('%', 0, 50, 2.5, [0, 10, 20, 30, 40, 50]), { min: 0 }), percent, { measure: 'The part of its shares that its own management holds' }),
  added('Owners', 'buying', 'Insiders who bought', 'in a year', 1, level('≥', '', (c) => c.insider_trades?.bought ?? null, axis('', 0, 10, 1, [0, 2, 4, 6, 8, 10]), { min: 0, either: undefined }), String,
    { measure: 'Officers and directors who bought its shares for $10,000 or more', source: 'Their own reports to the SEC, which puts them out once a quarter', how: 'Shares they were granted or got for an option do not count. Who sold is shown beside it, and tells less: many sales are planned long before',
      gap: 'No report by an insider, a purchase without a price or taken back later, or a foreign company, whose insiders can report at home instead' },
    { from: 'trades', show: (c) => (c.insider_trades ? `${c.insider_trades.bought || 'None'} bought${c.insider_trades.sold ? `, ${c.insider_trades.sold} sold` : ''}` : null) }),
  added('Owners', 'funds', 'Funds own', 'of the company', 80, level('≤', '%', (c) => c.institutions_own_pct, axis('%', 0, 100, 5, [0, 25, 50, 75, 100]), { min: 0 }), percent,
    { measure: 'What the funds that report to the SEC hold, those with $100m or more', source: 'The funds’ quarterly reports to the SEC, on the shares in the company’s filing', gap: 'The two counts of its shares do not fit together' }, { sourced: { key: 'owners', field: 'institutions_own_pct' } }),
  added('Market view', 'short', 'Short interest', 'of the free float', 5, level('≤', '%', more('short'), axis('%', 0, 30, 1.5, [0, 10, 20, 30]), { min: 0 }), percent, { measure: 'Shares sold short ÷ shares that trade freely' }),
  added('Market view', 'target', 'Analysts’ price target', 'against the price last read', 15, level('≥', '%', more('target'), axis('%', -20, 80, 5, [-20, 0, 20, 40, 60, 80])), (v) => signed(v), { measure: 'The average target of the analysts who follow it', against: 'The share price on the day it was read' }),
  added('Market view', 'below_high', 'Below its high', 'past 52 weeks', 20, level('≥', '%', more('below_high'), axis('%', 0, 80, 4, [0, 20, 40, 60, 80]), { min: 0 }), percent, { measure: 'How far the newest price is under the highest of the past 52 weeks', source: 'CNBC or Yahoo, for both prices. Where neither has them, the closes in the SEC’s files, the newest two to six weeks old', gap: 'Its price moved by a fifth or more at once, which can be a split, CNBC and Yahoo do not agree on it, or the SEC’s files miss two weeks of closes' }),
  { id: 'legal', group: 'News', label: 'Lawsuits and regulators', basis: 'past 90 days', usual: 0, on: false, kinds: NEWS_KINDS,
    rule: { measure: 'Important bad reports on lawsuits, investigations and regulators. A new rule for its industry counts too, so a report here is a risk, not proof of wrongdoing', source: 'Our news archive', gap: 'No important news on the company, or a report that does not say if it is good or bad for it' },
    test: (c) => badNews(c.legal, c), show: (c) => badCount(c.legal, c) },
]
export const STEPS: Step[] = [...FRAMEWORK, ...ADDED]
/** The steps of the reader's own funnel: the framework's, on or off, and the filters that were added. */
export const stepsOf = (settings: Settings): Step[] => STEPS.filter((s) => !s.group || !settings.off.includes(s.id))
/** The filters that can still be added, by group. */
export function toAdd(settings: Settings): { group: string; steps: Step[] }[] {
  const left = ADDED.filter((s) => settings.off.includes(s.id))
  return [...new Set(left.map((s) => s.group!))].map((group) => ({ group, steps: left.filter((s) => s.group === group) }))
}

/** The markets a reader can pick one of, with the countries in each: the provider's name for a country, and the code
 *  an exchange gives. A company from anywhere else is in "Other", so every company is in exactly one. */
const MARKETS: [string, string[]][] = [
  ['US', ['USA', 'US']], ['Canada', ['Canada', 'CA']], ['Brazil', ['Brazil', 'BR']], ['Japan', ['Japan', 'JP']], ['Taiwan', ['Taiwan', 'TW']], ['South Korea', ['South Korea', 'KR']], ['India', ['India', 'IN']],
  ['China', ['China', 'Hong Kong', 'Macau', 'CN', 'HK']], ['Australia', ['Australia', 'AU']], ['Israel', ['Israel', 'IL']],
  ['Europe', ['Austria', 'Belgium', 'Cyprus', 'Czech Republic', 'Denmark', 'Finland', 'France', 'Germany', 'Greece', 'Guernsey', 'Hungary', 'Iceland', 'Ireland', 'Italy', 'Jersey', 'Luxembourg', 'Malta', 'Monaco', 'Netherlands', 'Norway',
    'Poland', 'Portugal', 'Spain', 'Sweden', 'Switzerland', 'United Kingdom', 'AT', 'BE', 'CZ', 'DK', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IT', 'NL', 'NO', 'PL', 'PT', 'ES', 'SE', 'CH', 'GB']],
]
const MARKET_OF = new Map(MARKETS.flatMap(([market, countries]) => countries.map((c) => [c, market] as const)))
/** A company's home market, wherever its shares trade: TSMC is Taiwan with a New York listing. Eaton or Accenture have
 *  their seat in Ireland and are run from the US, which the server knows. With no country, the exchange it is listed on
 *  decides. */
export function marketOf(c: Pick<ScreenCompany, 'ticker' | 'country' | 'exchange' | 'american'>): string {
  if (c.american) return 'US'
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
/** Where the companies' shares trade: in the US, or only at home, by home market. A company with no numbers is not told. */
export function tradesIn(companies: ScreenCompany[]): { home: string | null; n: number }[] {
  const n = new Map<string | null, number>()
  for (const c of companies.filter((x) => x.covered)) {
    // A company listed only at home carries its market in the ticker ("2330.TW"). A US line has none, wherever its numbers are from.
    const at = c.ticker.includes('.') ? marketOf(c) : null
    n.set(at, (n.get(at) ?? 0) + 1)
  }
  return [...n].map(([home, n]) => ({ home, n })).sort((a, b) => Number(!!a.home) - Number(!!b.home) || b.n - a.n)
}
export const clock = (at: string) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
/** What is not there of a market, and why: it is being read, it could not be, or it was never tried. null: it was read in full. */
export function missingMarket({ market, companies, reading }: Extract<ThemeScreenRead, { state: 'ok' }>['scope']['home'][number]): string | null {
  if (companies !== null && !reading?.step && !reading?.failed) return null
  const why = reading?.step ? `${market} is being read now: ${reading.step}`
    : reading?.failed ? `${market} could not be read${companies === null ? '' : ' in full'}${reading.retry_at ? `, next try at ${clock(reading.retry_at)}` : ''}` : `${market}, not read yet`
  return companies === null ? `${why}. Nobody listed only there is in the funnel` : why
}
export const inMarket = (market: string) => `in ${market === 'US' ? 'the US' : market === 'Other' ? 'other markets' : market}`

/** What the reader chose. A step that is switched off keeps its level, and takes it up again when it comes back. */
export interface Settings {
  levels: Record<string, number>
  off: string[]
  /** Steps that keep only companies with a known number. */
  knownOnly: string[]
  /** Steps whose sign the reader turned round. */
  flipped: string[]
  /** Point 1, second half: leave out companies the sources say AI undercuts. */
  aiProof: boolean
  /** The one market the reader looks at, in every theme. null = all of them. */
  market: string | null
  /** The kinds of link to the theme that the reader leaves out, in every theme. */
  linksOut: LinkKind[]
}
export interface Picks {
  /** Places in `groups` that are switched on. */
  groups: number[]
  /** Subsectors left out of a group that is on, by the group's place. */
  out: Record<number, string[]>
  chain: 'all' | 'direct' | 'suppliers'
}
/** A company's subsector: the industry its source files it under. */
export const subsectorOf = (c: ScreenCompany) => c.industry ?? ''
export const subsectorName = (industry: string) => industry || 'Industry not known'
/** The subsectors of a group with how many companies each has, the largest first. */
export function subsectorsIn(companies: ScreenCompany[], group: number): { industry: string; n: number }[] {
  const n = new Map<string, number>()
  for (const c of companies) if (c.groups.includes(group)) n.set(subsectorOf(c), (n.get(subsectorOf(c)) ?? 0) + 1)
  return [...n].map(([industry, n]) => ({ industry, n })).sort((a, b) => Number(!a.industry) - Number(!b.industry) || b.n - a.n || a.industry.localeCompare(b.industry))
}
const chosenIn = (c: ScreenCompany, i: number, picks: Picks) => picks.groups.includes(i) && c.groups.includes(i) && !picks.out[i]?.includes(subsectorOf(c))
const without = (out: Picks['out'], ids: number[]): Picks['out'] => Object.fromEntries(Object.entries(out).filter(([i]) => !ids.includes(Number(i))))
/** Whole groups in or out. */
export const pickGroups = (picks: Picks, ids: number[], on: boolean): Picks =>
  ({ ...picks, out: without(picks.out, ids), groups: on ? [...new Set([...picks.groups, ...ids])].sort((a, b) => a - b) : picks.groups.filter((x) => !ids.includes(x)) })
/** One subsector of a group in or out. `all`: every subsector the group has, in every market. A group with nothing left
 *  is off, and the first subsector ticked in a group that is off is the only one in it. */
export function pickSubsector(picks: Picks, group: number, industry: string, all: string[]): Picks {
  const was = picks.groups.includes(group) ? picks.out[group] ?? [] : all
  const now = was.includes(industry) ? was.filter((x) => x !== industry) : [...was, industry]
  const next = pickGroups(picks, [group], all.some((x) => !now.includes(x)))
  return now.length && next.groups.includes(group) ? { ...next, out: { ...next.out, [group]: all.filter((x) => now.includes(x)) } } : next
}
/** This group alone, or one subsector of it alone. In a sector it takes the suppliers out too: "only biotech" is not
 *  biotech and the makers of its machines. */
export function pickOnly(groups: ScreenGroup[], group: number, industry: string | null, all: string[]): Picks {
  const supplier = groups[group].side === 'supplier'
  const picks: Picks = { groups: supplier ? [...freshPicks(groups).groups.filter((i) => groups[i].side !== 'supplier'), group].sort((a, b) => a - b) : [group], out: {}, chain: supplier ? 'suppliers' : 'direct' }
  const rest = industry === null ? [] : all.filter((x) => x !== industry)
  return rest.length ? { ...picks, out: { [group]: rest } } : picks
}

/** The kinds of link, named for what stands behind them and never for how good the company is. */
export const LINK_LABEL: Record<LinkKind, string> = { named: 'Named by a source', page: 'Shown on a page', part: 'Partly shown', industry: 'Whole industry', unchecked: 'Not checked' }
const CLAIM_LABEL: Record<NonNullable<ScreenLink['by']>, string> = { company: 'Company’s own claim', filing: 'Company filing', official: 'Official', press: 'Press' }
/** False for the companies of an older engine, which says nothing about links. */
export const hasLinks = (companies: ScreenCompany[]) => companies.some((c) => Object.values(c.links ?? {}).some(readLink))
/** What ties a company to one group. Where the engine gives none that this page knows, nobody has checked it. */
export const linkIn = (c: ScreenCompany, group: number): ScreenLink => readLink(c.links?.[group]) ?? { kind: 'unchecked' }
/** The groups that are ticked now and have the company in them. */
function tickedFor(c: ScreenCompany, groups: ScreenGroup[], picks: Picks): number[] {
  const chain = groups.some((g) => g.side === 'supplier') ? picks.chain : 'all'
  return c.groups.filter((i) => chosenIn(c, i, picks) && chain !== (groups[i].side === 'supplier' ? 'direct' : 'suppliers'))
}
/** Of the companies of a group, or of one subsector of it, that is not ticked: how many another group keeps in. */
export const keptElsewhere = (companies: ScreenCompany[], groups: ScreenGroup[], picks: Picks, group: number, industry: string | null = null): number =>
  companies.filter((c) => c.groups.includes(group) && (industry === null || subsectorOf(c) === industry) && !chosenIn(c, group, picks) && tickedFor(c, groups, picks).length > 0).length
/** Its strongest link in the groups that are ticked now, or in all of its groups where none of them is. */
export function linkNow(c: ScreenCompany, groups: ScreenGroup[], picks: Picks): ScreenLink {
  const on = tickedFor(c, groups, picks)
  return (on.length ? on : c.groups).map((i) => linkIn(c, i)).reduce((a, b) => (LINK_KINDS.indexOf(b.kind) < LINK_KINDS.indexOf(a.kind) ? b : a))
}
/** Why a company is in a group, in the words of its card. `sources`: the names of the sources behind `named`. */
export interface Reason { text: string; claim?: string; url?: string; gap?: string; also?: Reason }
export function reasonFor(link: ScreenLink, sources: string[] = []): Reason {
  const members = `${link.industry}${link.condition ? `, for companies with ${link.condition}` : ''}`
  switch (link.kind) {
    case 'named': return { text: `Named by ${sources.join(', ') || 'a source of this theme'}${link.says ? `: ${link.says}` : '.'}`, ...(link.also ? { also: reasonFor(link.also) } : {}) }
    case 'page': case 'part': return { text: link.says ?? '', ...(link.url ? { url: link.url } : {}), ...(link.gap ? { gap: link.gap } : {}),
      claim: [link.by && CLAIM_LABEL[link.by], link.publisher, /^\d{4}-\d{2}-\d{2}/.test(link.published ?? '') ? fullDay(link.published!) : `no date on the page${/^\d{4}-\d{2}-\d{2}/.test(link.opened ?? '') ? `, opened ${fullDay(link.opened!)}` : ''}`].filter(Boolean).join(', ') }
    case 'industry': return { text: `In this theme because its whole industry is: ${link.industry ? members : 'not named'}. Not checked one by one.` }
    case 'unchecked': return { text: `Nobody has checked this one yet.${link.industry ? ` It is here through its industry: ${members}.` : ''}` }
  }
}

export const signOf = (step: Step, settings: Settings): Sign => { const { sign } = step.level!; return settings.flipped.includes(step.id) ? (sign === '≥' ? '≤' : '≥') : sign }
/** What a company's own number says at the reader's level. */
function judge(step: Step, c: ScreenCompany, settings: Settings): Verdict {
  if (!step.level) return step.test!(c)
  if (step.losses && c.loss_making) return 'fail'
  const v = step.level.at(c); const level = settings.levels[step.id]
  const passes = (n: number) => (signOf(step, settings) === '≥' ? n >= level : n <= level)
  const ends = v === null ? step.level.within?.(c) : { from: v, to: v }
  return !ends || passes(ends.from) !== passes(ends.to) ? 'unknown' : passes(ends.from) ? 'pass' : 'fail'
}
/** One verdict for a company at a step, for the funnel, the marks, the card and the file alike. The second half of
 *  point 1 belongs to it: when the reader leaves out what AI undercuts, that company fails there whatever it earns. */
export const verdictOf = (step: Step, c: ScreenCompany, settings: Settings): Verdict =>
  (step.id === 'moat' && settings.aiProof && c.ai_undercut ? 'fail' : disputed(step, c, settings) ? 'unknown' : judge(step, c, settings))
/** Two sources give this company a different answer at the reader's level: one passes it and the other does not. */
export function disputed(step: Step, c: ScreenCompany, settings: Settings): boolean {
  const other = step.sourced && c.sources[step.sourced.key]?.other
  if (other === undefined) return false
  const second = { ...c, [step.sourced!.field]: other }
  // Two numbers that read the same on the page are the same: 15.0% and 14.9% are no quarrel at 15%.
  return step.show(c) !== step.show(second) && judge(step, c, settings) !== judge(step, second, settings)
}

export const freshSettings = (): Settings => ({ levels: Object.fromEntries(STEPS.map((s) => [s.id, s.usual])), off: STEPS.filter((s) => !s.on).map((s) => s.id), knownOnly: [], flipped: [], aiProof: false, market: null, linksOut: [] })
/** One step switched on or off, and its level with it where one is given. */
export const setStep = (settings: Settings, id: StepId, on: boolean, level = settings.levels[id]): Settings =>
  ({ ...settings, levels: { ...settings.levels, [id]: level }, off: STEPS.map((s) => s.id).filter((x) => (x === id ? !on : settings.off.includes(x))) })
/** A filter put into the funnel. */
export const addStep = (settings: Settings, step: Step): Settings => setStep(settings, step.id, true)
/** Settings kept from before 30 December 2026: these two then left out everyone without a number, unasked. */
export const keepUnknown = (settings: Settings): Settings => ({ ...settings, knownOnly: settings.knownOnly.filter((id) => id !== 'cash_yield' && id !== 'dividend') })
/** A filter taken out again: it leaves nothing behind. */
export function removeStep(settings: Settings, step: Step): Settings {
  const rest = (list: string[]) => list.filter((x) => x !== step.id)
  return { ...setStep(settings, step.id, false, step.usual), knownOnly: rest(settings.knownOnly), flipped: rest(settings.flipped) }
}
export const flipStep = (settings: Settings, step: Step): Settings =>
  ({ ...setStep(settings, step.id, true), flipped: settings.flipped.includes(step.id) ? settings.flipped.filter((x) => x !== step.id) : [...settings.flipped, step.id] })

/** The number in what the reader typed, or null while there is none yet ("", "−"). */
export function readLevel(step: Step, text: string): number | null {
  const typed = text.replace(/[−–]/g, '-').replace(/[^\d.-]/g, '')
  const n = Number(typed)
  return typed === '' || !Number.isFinite(n) ? null : allowed(step, n)
}
const allowed = (step: Step, n: number) => Math.max(step.level?.min ?? -Infinity, step.level?.unit ? n : Math.round(n)) + 0
export const freshPicks = (groups: ScreenGroup[]): Picks => ({ groups: groups.flatMap((g, i) => (g.side === 'harmed' ? [] : [i])), out: {}, chain: 'all' })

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
  const steps = (list: unknown, may: (s: Step) => boolean) => (Array.isArray(list) ? list.filter((id) => STEPS.some((s) => s.id === id && may(s))) : [])
  return { levels, off, knownOnly: steps(v.knownOnly, () => true), flipped: steps(v.flipped, (s) => !!s.level?.either), aiProof: v.aiProof === true, market: typeof v.market === 'string' && (v.market === 'Other' || MARKETS.some(([m]) => m === v.market)) ? v.market : null,
    linksOut: LINK_KINDS.filter((kind) => Array.isArray(v.linksOut) && v.linksOut.includes(kind)) }
}

export interface Stage {
  id: StepId
  label: string
  /** What stands under the name: the period and the comparison, or what the choice is made from. */
  note: string
  /** The choice in force, in words. null while the step is off. */
  setting: string | null
  left: ScreenCompany[]
  dropped: number
  /** Of the companies left, how many are here only because there is no clear number for them. At the sector: because
   *  they supply the theme, which the next step decides. At the link: because nobody has checked them. */
  unknown: number
  /** Of the companies dropped, how many went because the reader asks for known numbers only. */
  unknownOut: number
}

export const levelWords = (step: Step, level: number, sign: Sign = step.level?.sign ?? '≥') => step.level?.words(level, sign) ?? step.kinds!.keeps
export const noteOf = (step: Step, settings: Settings) => [...(step.idea ? [step.idea] : []), typeof step.basis === 'string' ? step.basis : step.basis(settings.levels[step.id])].join(' · ')

/** The company's number, or where it stands when only its bounds are known. */
const numberOf = (step: Step, c: ScreenCompany) => step.level!.at(c) ?? step.level!.within?.(c)?.at ?? null

/** One bar of a step's picture: the companies whose number lies there, split by whether they stay. */
export interface Bar { from: number | null; to: number | null; stay: number; go: number }
export interface Spread { bars: Bar[]; /** Lose money, so they have no price to earnings. */ losses: number; unknown: number }
/** Where a number stands on its axis, counted in bars from the start, and the number at such a place. */
export function placeOn({ from, bar, stops }: Level['axis'], v: number): number {
  if (!stops) return Math.round((v - from) / bar * 1e6) / 1e6
  const i = Math.min(stops.length - 2, Math.max(0, stops.findIndex((s) => v < s) < 0 ? stops.length - 2 : stops.findIndex((s) => v < s) - 1))
  return i + (v - stops[i]) / (stops[i + 1] - stops[i])
}
export const barsOf = ({ from, to, bar, stops }: Level['axis']) => (stops ? stops.length - 1 : Math.round((to - from) / bar))
const edge = ({ from, bar, stops }: Level['axis'], i: number) => (stops ? stops[i] : Math.round((from + i * bar) * 1e6) / 1e6)
/** A bar's place in words, for the line that names the bar under the pointer. */
export function barWords(step: Step, { from, to }: Bar): string {
  const { unit, lead, sign } = step.level!
  // People are counted whole, so each number of them has a bar of its own, like a rank.
  if (!unit && sign === '≥') return from === null ? `Under ${to}` : to === null ? `${from} or more` : String(from)
  const say = (n: number) => (unit ? mark(unit, lead)(n)[1] : `#${n}`)
  return from === null ? `Under ${say(to!)}` : to === null ? `Over ${say(from)}` : unit ? `${say(from)} to ${say(to)}` : say(to)
}
/** Where the companies that reach a step lie on its axis. Who stays is the step's own verdict, never the bar's place,
 *  so the picture and the funnel cannot disagree. The first and last bar hold what is beyond the axis. */
export function spread(step: Step, reached: ScreenCompany[], settings: Settings): Spread {
  const { axis, min } = step.level!
  const sign = signOf(step, settings)
  const n = barsOf(axis)
  const bars: Bar[] = Array.from({ length: n + 2 }, (_, i) => ({ from: i ? edge(axis, i - 1) : null, to: i <= n ? edge(axis, i) : null, stay: 0, go: 0 }))
  const out: Spread = { bars, losses: 0, unknown: 0 }
  for (const c of reached) {
    const v = numberOf(step, c)
    if (step.losses && c.loss_making) { out.losses++; continue }
    const verdict = verdictOf(step, c, settings)
    // Two sources that give two answers leave the company without one, so it stands with the ones that have no number.
    if (v === null || verdict === 'unknown') { if (verdict === 'unknown') out.unknown++; continue }
    // A level keeps its own edge: "at least 15" starts a bar at 15, "at most 30" ends one there.
    const place = placeOn(axis, v)
    const i = Math.min(n + 1, Math.max(min === undefined ? 0 : 1, sign === '≥' ? Math.floor(place) + 1 : Math.ceil(place)))
    bars[i][verdict === 'fail' ? 'go' : 'stay']++
  }
  return out
}

/** The market, the sectors, the suppliers and the link to the theme say which companies are looked at. Every step after them tests one number.
 *  `scope` says whom the numbers cover. */
export function runFunnel(companies: ScreenCompany[], groups: ScreenGroup[], picks: Picks, settings: Settings, scope = ''): Stage[] {
  const stages: Stage[] = []
  let left = companies
  const push = (id: StepId, label: string, note: string, setting: string | null, keep: ScreenCompany[], unknown = 0, unknownOut = 0) => {
    stages.push({ id, label, note, setting, left: keep, dropped: left.length - keep.length, unknown, unknownOut })
    left = keep
  }
  const { market } = settings
  push('market', 'Market', scope, market ?? 'All', market === null ? left : left.filter((c) => marketOf(c) === market))
  // A row with no listed company is nothing to switch, so it is not counted either.
  const held = groups.map((_, i) => subsectorsIn(left, i).map((s) => s.industry))
  const inIt = (i: number) => (picks.groups.includes(i) ? held[i].filter((x) => !picks.out[i]?.includes(x)) : [])
  // A subsector can be in several rows. It is one subsector, and in where any of them has it.
  const sectors = groups.flatMap((g, i) => (g.side !== 'supplier' && held[i].length ? [i] : []))
  const subsectors = (of: (i: number) => string[]) => new Set(sectors.flatMap(of)).size
  const supplies = groups.flatMap((g, i) => (g.side === 'supplier' ? [i] : []))
  const supplier = (c: ScreenCompany) => supplies.some((i) => chosenIn(c, i, picks))
  const direct = (c: ScreenCompany) => c.groups.some((i) => groups[i].side !== 'supplier' && chosenIn(c, i, picks))
  // A company that only supplies the theme is the next step's to keep or drop, not this one's, unless no supplier is wanted at all.
  const some = picks.chain !== 'direct' && supplies.some((i) => picks.groups.includes(i))
  const inSector = left.filter((c) => direct(c) || some && c.groups.some((i) => supplies.includes(i)))
  push('sector', 'Sector', `${subsectors(inIt)} of ${subsectors((i) => held[i])} subsectors`, `${sectors.filter((i) => inIt(i).length).length} of ${sectors.length}`, inSector, inSector.filter((c) => !direct(c)).length)
  // A choice kept from before a refresh means nothing once the theme has no supplier group: the step is then off.
  const chain = supplies.length ? picks.chain : null
  push('suppliers', 'Suppliers', chain ? 'sell to the likely winners' : 'none for this theme', chain && { all: some ? 'Included' : 'Left out', direct: 'Left out', suppliers: 'Only these' }[chain],
    left.filter((c) => (chain === 'suppliers' ? supplier(c) : chain === 'direct' ? direct(c) : direct(c) || supplier(c))))
  // An older engine says nothing about links, and then there is no such step.
  if (hasLinks(companies)) {
    const out = settings.linksOut
    const kinds = left.map((c) => ({ c, kind: linkNow(c, groups, picks).kind }))
    const kept = kinds.filter(({ kind }) => !out.includes(kind))
    const open = kinds.filter(({ kind }) => kind === 'unchecked').length; const gone = out.includes('unchecked') ? open : 0
    push('link', 'Link to the theme', 'why each company is here', out.length ? `${LINK_KINDS.length - out.length} of ${LINK_KINDS.length}` : 'All', kept.map(({ c }) => c), open - gone, gone)
  }
  for (const step of stepsOf(settings)) {
    const old = tooOld(step, left)
    const basis = noteOf(step, settings)
    const note = spansOf(step, basis, left) + (old && !old.accounts ? ` · ${old.n === left.length ? 'all' : old.n} too old to use` : '')
    if (settings.off.includes(step.id)) { push(step.id, step.label, note, null, left); continue }
    const only = settings.knownOnly.includes(step.id)
    const verdicts = left.map((c) => ({ c, v: verdictOf(step, c, settings) }))
    const kept = verdicts.filter(({ v }) => v === 'pass' || v === 'unknown' && !only)
    const unknown = verdicts.filter(({ v }) => v === 'unknown').length; const gone = only ? unknown : 0
    push(step.id, step.label, note, levelWords(step, settings.levels[step.id], step.level && signOf(step, settings)) + (step.id === 'moat' && settings.aiProof ? ', after AI' : ''), kept.map(({ c }) => c), unknown - gone, gone)
  }
  return stages
}
/** The steps whose number is worked out from a company's accounts. */
const ACCOUNTS = new Set<StepId>(['moat', 'monopoly', 'valuation', 'peers', 'scale', 'gross', 'operating_margin', 'cash_yield', 'growth5', 'debt', 'dividend'])
/** The day of the number that is too old to be used, where the step has no other: of the read, or the end of the accounts. */
const agedOf = (step: Step, c: ScreenCompany): string | undefined =>
  c.more?.old?.[step.id as MoreId] ?? (ACCOUNTS.has(step.id) && numberOf(step, c) === null && !c.loss_making ? c.old_filing?.end : undefined)
/** The companies whose number for this step is too old to be used, and the oldest day one of them stands for. They count
 *  as not known. */
export function tooOld(step: Step, companies: ScreenCompany[]): { n: number; day: string; accounts?: true } | null {
  const days = companies.flatMap((c) => agedOf(step, c) ?? []).sort()
  return days.length ? { n: days.length, day: days[0], ...(companies.some((c) => c.more?.old?.[step.id as MoreId]) ? {} : { accounts: true as const }) } : null
}
/** The step that took a company out. null: it is among those left at the end. */
export const removedBy = (stages: Stage[], c: ScreenCompany): Stage | null => stages.find((s) => !s.left.includes(c)) ?? null
/** What the tick on what AI undercuts decides: how many of the companies here the mark is on, and how many of those get
 *  past the level, so that unticking removes them. */
export function undercutHere(step: Step, reached: ScreenCompany[], settings: Settings): { n: number; removes: number } {
  const marked = reached.filter((c) => c.ai_undercut)
  const loose = { ...settings, aiProof: false }
  const only = settings.knownOnly.includes(step.id)
  return { n: marked.length, removes: marked.filter((c) => { const v = verdictOf(step, c, loose); return v === 'pass' || v === 'unknown' && !only }).length }
}

/** Why the news gives no answer on a company, in the words its card uses. null: it does give one. */
export function newsGap(bad: ScreenNews[] | null, c: ScreenCompany, news: ScreenNewsRead | null): string | null {
  if (bad?.length || bad && c.in_news) return null
  if (news && news.state !== 'read') return NEWS_STATE[news.state]
  return bad ? `No important news in ${news ? `${news.days} days` : 'the news'}` : c.in_news ? 'A report does not say if it is good or bad for it' : 'No news could be matched to it'
}
export const NEWS_STATE = { reading: 'News not read yet', old: 'No new report for two days, so the news says nothing', failed: 'The news could not be read' } as const

/** The filters that are on, up to the open one, that gave no answer for a company. It stays in the list there, but it has
 *  not passed. `apart`: it has two numbers, one on each side of the level. */
export function notKnown(c: ScreenCompany, settings: Settings, upTo: StepId | null = null): { step: Step; apart: boolean }[] {
  const reached = upTo === null ? STEPS : STEPS.slice(0, STEPS.findIndex((s) => s.id === upTo) + 1)
  return reached.filter((s) => !settings.off.includes(s.id) && verdictOf(s, c, settings) === 'unknown').map((step) => ({ step, apart: disputed(step, c, settings) }))
}
/** The companies left after a step, or at the end: those that passed every filter so far, and those kept with something not known. */
export function splitKnown(left: ScreenCompany[], settings: Settings, upTo: StepId | null = null): { passed: ScreenCompany[]; gaps: ScreenCompany[] } {
  const gaps = new Set(left.filter((c) => notKnown(c, settings, upTo).length))
  return { passed: left.filter((c) => !gaps.has(c)), gaps: [...gaps] }
}
/** What the filters that are on say of one company, in one line of words. */
function resultWords(c: ScreenCompany, settings: Settings): string {
  const names = (steps: Step[]) => steps.map((s) => s.label).join('; ')
  const fails = STEPS.filter((s) => !settings.off.includes(s.id) && verdictOf(s, c, settings) === 'fail')
  const gaps = notKnown(c, settings).map(({ step }) => step)
  return [fails.length && `Fails: ${names(fails)}`, gaps.length && `Not known: ${names(gaps)}`].filter(Boolean).join('. ') || 'Passes all'
}

/** Who gives this company's number for a step, and the day it stands for. */
function sourceOf(step: Step, c: ScreenCompany): Pick<ScreenSource, 'from' | 'at'> | null {
  if (!step.level || numberOf(step, c) === null) return null
  if (step.id === 'moat' && c.return_pct === null) return c.filing && { from: 'filing', at: c.filing.end }
  const filed = step.id === 'orders' ? c.order_book : step.id === 'capacity' ? c.plant : null
  if (filed) return { from: 'filing', at: filed.end }
  if (MORE.has(step.id)) return c.more && { from: c.more.by?.[step.id as MoreId] ?? c.more.from, at: c.more.read?.[step.id as MoreId] ?? c.more.at }
  const key = step.sourced?.key ?? step.from
  return key ? c.sources[key] ?? null : null
}
/** Its number is about one full year of accounts, not about the last twelve months: it is from a yearly report, or from a
 *  company that files once a year. */
const wholeYear = (step: Step, c: ScreenCompany) => { const from = sourceOf(step, c)?.from; return from === 'annual' || from === 'filing' && !!step.year && !!c.filing?.yearly }
/** The stretch of time a step's numbers are about, where some companies here have another one than its name says. Sales
 *  growth can be about a full year (Europe) or the year so far (Taiwan); which of them, the open step says. */
function spansOf(step: Step, basis: string, companies: ScreenCompany[]): string {
  if (step.id === 'scale') return companies.some((c) => wholeYear(step, c) || sourceOf(step, c)?.from === 'twse') ? basis.replace('quarter', 'quarter or year') : basis
  return step.year && !basis.includes('last full year') && companies.some((c) => wholeYear(step, c)) ? `${basis} or last full year` : basis
}
/** Which sources the numbers of a step come from, the most used first, with the first and the last day they stand for: the
 *  end of the period in a report, the day of the read at Finviz. Empty where the rule names its only one. */
export function sourcesOf(step: Step, companies: ScreenCompany[]): { from: SourceId; n: number; first: string; last: string }[] {
  const days = new Map<SourceId, string[]>()
  for (const c of companies) { const s = sourceOf(step, c); if (s) days.set(s.from, [...days.get(s.from) ?? [], s.at.slice(0, 10)]) }
  return [...days].map(([from, at]) => { at.sort(); return { from, n: at.length, first: at[0], last: at[at.length - 1] } }).sort((a, b) => b.n - a.n)
}
/** What the days of a source are. Finviz shows a number of the accounts without the period it is about. */
export function spanWords({ from, first, last }: { from: SourceId; first: string; last: string }, step: Step): string {
  const what: Record<SourceId, string> = { filing: 'periods ending', annual: 'years ending', funds: 'quarters ending', twse: 'to', closes: 'prices of', cnbc: 'prices of', yahoo: 'prices of', finviz: 'read', insiders: 'the year to' }
  return `${what[from]} ${first === last ? fullDay(first) : `${fullDay(first)} to ${fullDay(last)}`}${from === 'finviz' && step.year ? ', period not given' : ''}`
}
export const fullDay = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** One mark per step of the reader's funnel, in its order, also for those that are off. `of` is all of them, so a filter
 *  without an answer is never hidden in the score. */
export function scorecard(c: ScreenCompany, settings: Settings): { marks: { step: Step; verdict: Verdict }[]; passed: number; unknown: number; of: number } {
  const marks = stepsOf(settings).map((step) => ({ step, verdict: verdictOf(step, c, settings) }))
  return { marks, passed: marks.filter((m) => m.verdict === 'pass').length, unknown: marks.filter((m) => m.verdict === 'unknown').length, of: marks.length }
}

export type SortKey = 'fits' | StepId
/** Best fit first. A company with few known numbers must not lead only because nothing is known against it. `tie` gives its
 *  link to the theme: of two that fit as well, the one with more behind it comes first. */
export function sortCompanies(list: ScreenCompany[], settings: Settings, key: SortKey, down: boolean, tie?: (c: ScreenCompany) => LinkKind): ScreenCompany[] {
  const size = (c: ScreenCompany) => c.market_cap_musd ?? -1
  const weaker = (c: ScreenCompany) => (tie ? LINK_KINDS.indexOf(tie(c)) : 0)
  const step = STEPS.find((s) => s.id === key)
  const read = (c: ScreenCompany): number | null => {
    if (key === 'size') return c.market_cap_musd
    if (key === 'link') return -weaker(c)
    if (!step) return scorecard(c, settings).passed
    if (step.level) return step.losses && c.loss_making ? Infinity : numberOf(step, c)
    if (step.id === 'governance' || step.id === 'legal') { const bad = step.id === 'legal' ? c.legal : c.red_flags; return bad?.length || (c.in_news ? bad && 0 : null) }
    const n = newsSays(c.guidance); return n && { positive: 2, mixed: 1, negative: 0 }[n]
  }
  return list.map((c) => ({ c, v: read(c), link: weaker(c) })).sort((a, b) => {
    if (a.v === null || b.v === null) return a.v === b.v ? size(b.c) - size(a.c) : a.v === null ? 1 : -1
    return (a.v === b.v ? 0 : a.v < b.v === down ? 1 : -1) || (key === 'fits' ? a.link - b.link : 0) || size(b.c) - size(a.c)
  }).map(({ c }) => c)
}

export const money = (musd: number) => (musd >= 1_000_000 ? `$${(musd / 1_000_000).toFixed(1)}tn` : musd >= 10_000 ? `$${Math.round(musd / 1000)}bn` : `$${(musd / 1000).toFixed(1)}bn`)
/** An amount from a filing, in the currency it was filed in. */
const amount = (v: number, currency?: string) => { const text = v < 1_000_000_000 ? `$${Math.round(v / 1_000_000)}m` : money(v / 1_000_000); return currency ? `${currency} ${text.slice(1)}` : text }

/** What each source is called: as the name under a number, and in front of a second one. */
export const SOURCE_NAME: Record<SourceId, string> = { filing: 'Filing', funds: 'Fund reports', closes: 'SEC prices', insiders: 'Insider reports', finviz: 'Finviz', twse: 'Taiwan Stock Exchange', annual: 'Yearly report', cnbc: 'CNBC', yahoo: 'Yahoo' }
const SOURCE_SAYS: Record<SourceId, string> = { filing: 'its filing says', funds: 'the funds’ own reports say', closes: 'the SEC’s prices say', insiders: 'its insiders’ own reports say', finviz: 'Finviz says', twse: 'its exchange says', annual: 'its yearly report says', cnbc: 'CNBC says', yahoo: 'Yahoo says' }
/** These say what they say to the end of a period, the others on a day. */
const reported = (from: SourceId) => from === 'filing' || from === 'funds' || from === 'insiders' || from === 'annual'

/** "TSE" is Tokyo only with a Tokyo number: Toronto writes it too. */
const isTokyo = ({ ticker, exchange }: Pick<ScreenCompany, 'ticker' | 'exchange'>) => (exchange ?? '').trim().toUpperCase() === 'TSE' && /^\d{4}$/.test(ticker)
/** Google's code for an exchange outside the US whose tickers carry their market ("SU.PA"). It lists none for Oslo, Dublin
 *  and Athens. */
const HOME_CODE: Record<string, string> = { TWSE: 'TPE', LSE: 'LON', 'EURONEXT PARIS': 'EPA', 'BORSA ITALIANA': 'BIT', BME: 'BME', 'EURONEXT AMSTERDAM': 'AMS', 'EURONEXT BRUSSELS': 'EBR', 'EURONEXT LISBON': 'ELI', 'NASDAQ STOCKHOLM': 'STO', 'NASDAQ COPENHAGEN': 'CPH', 'NASDAQ HELSINKI': 'HEL', VIENNA: 'VIE', KRX: 'KRX', KOSDAQ: 'KOSDAQ' }
/** The company's page on Google Finance, under the exchange codes Google lists. No link where the exchange is not
 *  known for certain. */
export function googleFinance({ ticker, exchange }: Pick<ScreenCompany, 'ticker' | 'exchange'>): string | null {
  const on = (exchange ?? '').trim().toUpperCase()
  const home = HOME_CODE[on]
  if (home) return `https://www.google.com/finance/quote/${encodeURIComponent(ticker.replace(/\.[A-Z]+$/, '').replace('-', home === 'LON' ? '.' : '-'))}:${home}`
  const code = /^NAS/.test(on) ? 'NASDAQ' : /AMEX|AMERICAN/.test(on) ? 'NYSEAMERICAN' : on === 'NYSE' || on === 'NSE' ? on : isTokyo({ ticker, exchange }) ? 'TYO' : null
  return code && `https://www.google.com/finance/quote/${encodeURIComponent(ticker.replace('-', code === 'NSE' ? '-' : '.'))}:${code}`
}

/** What an added step's number is about, for its source. A yearly report is never the past twelve months, what the Taiwan
 *  exchange prints of a margin is the newest report, not a year, and Finviz does not say which months it means. */
function basisOf(step: Step, s: Pick<ScreenSource, 'from' | 'at'> | null, whole: boolean): string {
  const year = s && `year to ${fullDay(s.at)}`
  const itsOwn = step.id === 'debt' || step.id === 'dividend' || step.id === 'cash_yield'
  if (s && (whole || s.from === 'annual' || s.from === 'filing' && itsOwn)) return step.id === 'gross' ? '' : ` · ${step.id === 'debt' ? `balance sheet of ${fullDay(s.at)}` : step.id === 'dividend' ? `for the ${year}, at the newest price` : step.id === 'cash_yield' ? `${year}, at the newest price` : year}`
  if (step.id === 'growth5' && s?.from === 'filing') return ` · five years to ${fullDay(s.at)}, average a year`
  if (s?.from === 'finviz' && step.year) return ''
  return ` · ${s?.from === 'twse' && step.id === 'gross' ? 'newest report' : step.id === 'size' && s && s.from !== 'finviz' && s.from !== 'filing' ? 'at the newest price' : step.basis}`
}
/** What stretch of time the sales growth is about. The Taiwan exchange counts sales from January on. */
const salesOf = (s?: ScreenSource) => (s?.from === 'twse' ? `Sales January to ${new Date(`${s.at}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}` : s?.from === 'annual' ? 'Yearly sales' : 'Latest quarter’s sales')

/** The share price on a card: the price, who gives it and of when, and a second source that says something else. A close
 *  belongs to its own day, a price from the open market is told in the reader's time. */
export function sharePrice(c: ScreenCompany): { price: string; source: string; other: string | null } | null {
  const p = c.share_price
  if (!p) return null
  const dollars = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const when = p.close ? `close of ${fullDay(p.at)}` : stampInstant(p.at)
  return { price: dollars(p.value), source: `${SOURCE_NAME[p.from]}, ${when}${p.from === 'closes' ? '. No newer price' : ''}`, other: p.other ? `${SOURCE_NAME[p.other.from]} shows ${dollars(p.other.value)}` : null }
}

/** How many share prices of a list are old ones, because the sources of the newest price had none. '': none of them. */
export function oldPrices(companies: ScreenCompany[]): string {
  const priced = companies.filter((c) => c.share_price); const old = priced.filter((c) => c.share_price!.from === 'closes').length
  if (!old) return ''
  const all = old === priced.length
  return `${all ? 'US share prices are' : `${old} of ${priced.length} US share prices ${old === 1 ? 'is' : 'are'}`} two to six weeks old, from the SEC’s files: CNBC and Yahoo gave none${all ? '' : old === 1 ? ' for it' : ' for them'}.`
}

/** Opens the report itself. The SEC's number files name only the filing, so our server looks up the report in it. */
export function reportLink(url: string): string {
  const at = /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/(\d+)\/(\d{10})(\d{2})(\d{6})\//.exec(url)
  return at ? `/api/screener/filing/${at[1]}/${at[2]}-${at[3]}-${at[4]}` : url
}

/** One company in full: every point, what was measured, and where the number came from. `mixed`: what stands behind it
 *  disagrees (news with news, one source with another), so it is not shown as a clean pass. `news` is what the answer
 *  rests on. `aside` is news on the same subject that the answer does not rest on, and its label says so. `second` is another
 *  number from another source: it stands on a line of its own, so that no source is read as covering both. */
export interface Answer { id: StepId; label: string; verdict: Verdict; text: string; mixed?: boolean; news?: ScreenNews[]; aside?: { label: string; news: ScreenNews[] }; links?: { url: string; label: string }[]; source?: string; second?: { text: string; source: string } }
export function answersFor(c: ScreenCompany, settings: Settings, read: ScreenNewsRead | null = null): Answer[] {
  const day = fullDay
  const filing = (what: string, f: ScreenFiling) => ({ text: `${what} ${amount(f.now, f.currency)}, ${signed(growth(f)!)} in a year (${day(f.end)})`, links: [{ url: reportLink(f.url), label: 'Filing' }] })
  /** The headline on a contract or a new plant says nothing about the line in the accounts, so it never counts for it. */
  const apart = (label: string, news: ScreenNews[] | null) => (news?.length ? { aside: { label, news } } : {})
  const badReports = (bad: ScreenNews[] | null, about: string) => ({ text: bad?.length ? `Bad report on ${about}` : newsGap(bad, c, read) ?? `No bad report on ${about} in ${read ? `${read.days} days of news` : 'the news'}`, ...(bad?.length ? { news: bad } : {}) })
  /** A source with its day: the end of a quarter in full, the day of a read without the year. */
  const named = ({ from, at }: Pick<ScreenSource, 'from' | 'at'>) => (reported(from) ? `${SOURCE_NAME[from].toLowerCase()} to ${day(at)}` : `${SOURCE_NAME[from]}, ${from === 'finviz' ? 'read ' : ''}${day(at).slice(0, -5)}`)
  /** The other source's number, where the two are apart. `told` asks for it anyway. */
  const versus = (key: Sourced, s: ScreenSource, say: (v: number) => string, told = false) => (s.other !== undefined && (told || s.agrees === false) ? [`${SOURCE_SAYS[otherSource(key, s)]} ${say(s.other)}`] : [])
  const noted = (text: string, notes: string[]) => (notes.length ? `${text} (${notes.join(', ')})` : text)
  /** A second number in the same answer: behind the first one where one source gives both, else on its own line. */
  const also = (text: string | false, key: Sourced, first: Sourced, say: (v: number) => string): { rest: string; second?: Answer['second'] } => {
    const s = c.sources[key]
    if (!text) return { rest: '' }
    const upper = (t: string) => t[0].toUpperCase() + t.slice(1)
    if (!s || s.from === c.sources[first]?.from) return { rest: `, ${s ? noted(text, versus(key, s, say)) : text}` }
    return { rest: '', second: { text: noted(upper(text), versus(key, s, say)), source: upper(named(s)) } }
  }
  return stepsOf(settings).map((step): Answer => {
    const doubt = disputed(step, c, settings)
    const base = { id: step.id, label: step.label, verdict: verdictOf(step, c, settings), ...(doubt ? { mixed: true } : {}) }
    const dated = (s: Pick<ScreenSource, 'from' | 'at'>) => named(s) + (s.from === 'finviz' && step.year ? ', period not given' : '')
    /** What stands under a number: a filing to open, or its source and the day it was read. `rest` follows the number and
     *  its note, and is not that source's own number. */
    const from = (text: string, key: Sourced, rest = '', say: (v: number) => string = String): Pick<Answer, 'text' | 'links' | 'source'> => {
      const s = c.sources[key]
      if (!s) return { text: text + rest }
      const own = s.from === 'filing' || s.from === 'annual'
      return { text: noted(text, [...(own ? [`${s.from === 'annual' || key !== 'growth' && c.filing?.yearly ? 'year ' : ''}to ${day(s.at)}`] : []), ...versus(key, s, say, doubt)]) + rest, ...(own && c.filing ? { links: [{ url: reportLink(c.filing.url), label: SOURCE_NAME[s.from] }] } : { source: dated(s) }) }
    }
    const aged = ACCOUNTS.has(step.id) ? c.old_filing : undefined
    const none = { ...base, ...(aged ? { text: `Too old to use: accounts to ${day(aged.end)}`, links: [{ url: reportLink(aged.url), label: 'Filing' }] } : { text: 'No number yet' }) }
    /** The filing's own sum, so that a reader can check it. */
    const sum = c.filing?.return_of
    const dollars = (v: number) => `${v < 0 ? '−' : ''}$${Math.abs(v) < 1e9 ? `${Math.round(Math.abs(v) / 1e6)}m` : `${(Math.abs(v) / 1e9).toFixed(1)}bn`}`
    const summed = sum ? `: net income ${dollars(sum.income)} ÷ ${sum.debt === undefined ? `equity ${dollars(sum.equity)}` : `(equity ${dollars(sum.equity)} + long-term debt ${dollars(sum.debt)})`}` : ''
    switch (step.id) {
      case 'moat': { if (c.return_pct === null) return c.return_most === undefined || !c.filing ? none : { ...base, text: `${c.return_most > 0 ? `At most ${percent(c.return_most)}` : 'Below 0%, after a loss'} (to ${day(c.filing.end)}): its filing does not show its long-term debt, which can only lower the return`, links: [{ url: reportLink(c.filing.url), label: 'Filing' }] }
        const margin = also(c.gross_margin_pct !== null && `${percent(c.gross_margin_pct)} gross margin`, 'margin', 'return', percent)
        const own = from(`${percent(c.return_pct)} return on ${c.return_basis}`, 'return', `${summed}${margin.rest}${c.ai_undercut ? '. Sources say AI undercuts this kind of business' : ''}`, percent)
        return { ...base, ...own, ...(sum?.year && own.links ? { links: [...own.links, { url: reportLink(sum.year.url), label: `Year to ${day(sum.year.end)}` }] } : {}), ...(margin.second ? { second: margin.second } : {}) } }
      case 'monopoly': return c.sales_place ? { ...base, ...from(`Between #${c.sales_place[0]} and #${c.sales_place[1]} of ${c.industry_size} by sales`, 'sales', `: ${c.sales_place[1] - c.sales_place[0]} of the others ${c.sales_place[1] - c.sales_place[0] === 1 ? 'has' : 'have'} no sales figure`) } : c.sales_rank === null ? none : { ...base, ...from(`#${c.sales_rank} of ${c.industry_size} by sales`, 'sales', `, ${percent(c.sales_share_pct ?? 0)} of the group`, (v) => `${money(v)} a year, not ${money(c.sales_musd ?? 0)}`) }
      case 'valuation': return c.loss_making ? { ...base, text: 'Loses money' } : earnings(c) === null ? none : { ...base, ...from(`${step.show(c)} ${c.forward_pe === null ? 'last' : 'next'} year’s earnings`, 'earnings', c.sources.earnings?.from === 'filing' && c.sources.size && PRICE_SOURCES.includes(c.sources.size.from) ? `, at the price of ${day(c.sources.size.at)}` : '') }
      case 'peers': return c.pe_vs_peers_pct === null || c.peer_pe === null ? none : { ...base, ...from(`${c.pe_vs_peers_pct === 0 ? 'In line with' : `${percent(Math.abs(c.pe_vs_peers_pct))} ${c.pe_vs_peers_pct < 0 ? 'cheaper' : 'dearer'} than`} its industry’s ${c.peer_pe}×`, 'earnings') }
      case 'scale': { if (c.sales_growth_pct === null) return none
        const five = also(c.sales_growth_5y_pct !== null && `${signed(c.sales_growth_5y_pct)} a year over five${c.sources.growth5?.from === 'filing' ? ` to ${day(c.sources.growth5.at)}` : ''}`, 'growth5', 'growth', signed)
        return { ...base, ...from(`${salesOf(c.sources.growth)} ${signed(c.sales_growth_pct)} on a year ago`, 'growth', five.rest, signed), ...(five.second ? { second: five.second } : {}) } }
      case 'orders': return !c.order_book && !c.contracts?.length ? none : { ...base, ...(c.order_book ? filing('Contracted sales still to come, all years ahead:', c.order_book) : { text: 'No number yet' }), ...apart('Contract news, not part of the number', c.contracts) }
      case 'governance': { const own = c.insider_own_pct === null ? '' : `Insiders own ${percent(c.insider_own_pct)}`
        const says = badReports(c.red_flags, 'management or accounts')
        return { ...base, ...says, ...(own && c.sources.owners?.from === 'finviz' ? { source: named(c.sources.owners) } : {}), text: `${says.text}${own && `. ${own}`}`, ...(settings.off.includes('legal') ? apart('Lawsuits and regulators, not counted here', c.legal) : {}) } }
      case 'legal': return { ...base, ...badReports(c.legal, 'lawsuits or regulators') }
      case 'guidance': { const says = newsSays(c.guidance)
        return !c.guidance?.length ? none : { ...base, text: says ? `Latest news is ${SAYS[says]}` : 'News takes no side', news: c.guidance, mixed: says === 'mixed' } }
      case 'discovered': { if (c.price_change_1y_pct === null) return none
        const owners = also(c.institutions_own_pct !== null && `institutions own ${percent(c.institutions_own_pct)}`, 'owners', 'price', percent)
        return { ...base, ...from(`Shares ${signed(c.price_change_1y_pct)} in a year`, 'price', `${owners.rest}${c.named ? '. Named by the sources' : ''}`, signed), ...(owners.second ? { second: owners.second } : {}) } }
      case 'capacity': return !c.plant && !c.capacity?.length ? none : { ...base, ...(c.plant ? filing('Plant and equipment, net book value', c.plant) : { text: 'No number yet' }), ...apart('Expansion news, not part of the number', c.capacity) }
      default: { const value = step.show(c); const key = step.sourced?.key
        if (value === null) { const old = c.more?.old?.[step.id as MoreId]; return old ? { ...none, text: 'Too old to use', source: named({ from: c.more!.from, at: old }) } : none }
        const s = sourceOf(step, c)
        const text = `${value}${basisOf(step, s, wholeYear(step, c))}`
        return { ...base, ...(key ? from(text, key, '', key === 'size' ? money : percent) : (s?.from === 'annual' || s?.from === 'filing') && c.filing?.end === s.at ? { text, links: [{ url: reportLink(c.filing.url), label: SOURCE_NAME[s.from] }] } : { text, source: s ? dated(s) : SOURCE_NAME[step.rule.source === FILED ? 'filing' : 'finviz'] }) } }
    }
  })
}

/** Every number of the filters a reader can add. The file holds them all, whichever are in the funnel. */
const EXTRA = ADDED.filter((s) => s.id !== 'size' && s.level)
/** The list on screen as a spreadsheet file. A name is text whatever it starts with, so a cell is never a formula. */
export function toCsv(list: ScreenCompany[], groups: ScreenGroup[], settings: Settings, picks: Picks = { groups: groups.map((_, i) => i), out: {}, chain: 'all' }): string {
  const cell = (v: string | number | null) => { const s = v === null ? '' : String(v); const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe }
  const linked = hasLinks(list)
  const ties = (c: ScreenCompany) => { const link = linkNow(c, groups, picks); return [LINK_LABEL[link.kind], link.url ?? link.also?.url ?? null] }
  const head = ['Company', 'Ticker', 'Subsector', 'Country', 'Where in the theme', ...(linked ? ['Link to the theme', 'Evidence link'] : []), 'Filters that are on', 'Filters passed', 'Filters not known', 'Filters in the list', 'Share price (USD)', 'Share price of', 'Share price source', 'Market value (USD m)', 'Return on capital %', 'Return on', 'Sales rank in industry', 'P/E on next year', 'P/E on last year', 'P/E against industry %',
    'Sales growth % on a year ago', 'Order book growth %', 'Bad governance reports, 90 days', 'Bad reports on lawsuits and regulators, 90 days', 'Latest results or outlook news', 'Share price change 1 year %', 'Plant and equipment growth %', ...EXTRA.map((s) => `${s.label}${s.level!.unit === '%' ? ' %' : ''}`), ...SOURCED.map((key) => `Source: ${key}`)]
  const source = (s?: ScreenSource) => s ? `${SOURCE_NAME[s.from]} ${reported(s.from) ? 'to' : 'on'} ${s.at}${s.other === undefined ? '' : `, second source ${s.agrees ? 'agrees' : 'differs'}: ${s.other}`}` : null
  const reports = (bad: ScreenNews[] | null, c: ScreenCompany) => (c.in_news || bad?.length ? bad?.length ?? null : null)
  const rows = list.map((c) => { const s = scorecard(c, settings); const n = newsSays(c.guidance)
    return [c.name, c.ticker, c.industry, c.country, c.groups.map((i) => groups[i].label).join('; '), ...(linked ? ties(c) : []), resultWords(c, settings), s.passed, s.unknown, s.of, c.share_price?.value ?? null, c.share_price ? (c.share_price.close ? c.share_price.at.slice(0, 10) : c.share_price.at) : null, c.share_price ? SOURCE_NAME[c.share_price.from] : null, c.market_cap_musd, c.return_pct, c.return_pct === null ? null : c.return_basis, c.sales_rank,
      c.loss_making ? 'Loss' : c.forward_pe, c.trailing_pe, c.pe_vs_peers_pct, c.sales_growth_pct, growth(c.order_book), reports(c.red_flags, c), reports(c.legal, c), n, c.price_change_1y_pct, growth(c.plant), ...EXTRA.map((s) => s.level!.at(c)), ...SOURCED.map((key) => source(c.sources[key]))] })
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}
