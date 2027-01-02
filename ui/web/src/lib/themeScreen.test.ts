// The funnel behind the Screening panel. What it holds, and why each part can fail:
//   - a company is dropped only by a number that fails; no number keeps it, unless the reader asks otherwise;
//   - each step counts from the one before it, and the counts add up;
//   - the sector and supplier steps pick groups, and a supplier is never lost at the sector step;
//   - the score never flatters: unknown points are not passes, and are not counted as answers;
//   - the picture of a step holds everyone who reaches it once, and colours them by the step's own verdict;
//   - two sources that give two answers give none, and the Data view counts every company once per number;
//   - a step that is off drops nobody and keeps its level; a typed level is read as it is written;
//   - the market is picked before everything else, and every company is in exactly one;
//   - settings from an older page keep only what still means something;
//   - a subsector is chosen inside its own sector row, in every market, and a row is never half on by accident;
//   - no news at all is not a clean record, a regulator's news is not a governance failure, and a headline never
//     changes what a filing's number says;
//   - a number read too long ago is not used and says so, and every added number has its own day;
//   - an added filter is in the funnel until it is removed, and leaves nothing behind;
//   - every company says what ties it to the rows that are ticked, nobody unchecked reads as checked or as at fault, and an
//     engine that sends no links, or one this page does not know, takes nothing away;
//   - the spreadsheet cannot carry a formula.
import assert from 'node:assert/strict'
import { isThemeScreenRead, readLink, type ScreenCompany, type ScreenGroup, type ScreenLink, type ScreenNewsRead, ScreenSource } from '../../../shared/theme-screen'
import { LINK_LABEL, STEPS, addStep, answersFor, barWords, flipStep, keepUnknown, notKnown, noteOf, oldPrices, pickGroups, pickOnly, pickSubsector, removeStep, sourcesOf, spanWords, splitKnown, stepsOf, tradesIn, wordsFor, subsectorsIn, toAdd, googleFinance, freshPicks, freshSettings, growth, hasLinks, inMarket, levelWords, linkIn, linkNow, marketOf, marketsIn, missingMarket, money, readLevel, readSettings, reasonFor, reportLink, runFunnel, scorecard, setStep, sharePrice, signed, sortCompanies, spread, toCsv, tooOld, undercutHere, verdictOf, type Settings, type StepId } from './themeScreen'
import { CHECKS, countData, dataState, worst } from './screenData'
import { keptElsewhere, removedBy } from './themeScreen'
import type { LinkKind } from '../../../shared/theme-screen'

const co = (ticker: string, extra: Partial<ScreenCompany> = {}): ScreenCompany => ({
  ticker, name: `${ticker} Inc`, industry: 'Copper', country: 'USA', exchange: 'NYSE', groups: [0], named: false, covered: true, sources: {}, filing: null, market_cap_musd: 5000, sales_musd: null, return_pct: null, return_basis: 'capital', gross_margin_pct: null,
  sales_rank: null, sales_share_pct: null, industry_size: null, forward_pe: null, trailing_pe: null, loss_making: false, pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: null, sales_growth_5y_pct: null, order_book: null, plant: null,
  insider_own_pct: null, insider_trades: null, institutions_own_pct: null, price_change_1y_pct: null, more: null, in_news: false, ai_undercut: false, contracts: null, guidance: null, red_flags: null, legal: null, capacity: null, ...extra })
const groups: ScreenGroup[] = [
  { side: 'beneficiary', sector: 'Industrials', label: 'Grid makers', industries: ['A'] }, { side: 'harmed', sector: 'Materials', label: 'Power users', industries: ['B'] },
  { side: 'supplier', sector: null, label: 'Copper', feeds: 'grid makers', industries: ['C'] }, { side: 'beneficiary', sector: 'Industrials', label: 'Start-ups', industries: [], none_listed: 'Private' }]
const off = (): Settings => ({ ...freshSettings(), off: STEPS.map((s) => s.id) })
const stepOf = (id: StepId) => STEPS.find((s) => s.id === id)!
const names = (list: ScreenCompany[]) => list.map((c) => c.ticker).join(' ')
const stage = (stages: ReturnType<typeof runFunnel>, id: string) => stages.find((s) => s.id === id)!
const news = (direction: 'positive' | 'negative' | 'mixed', headline = 'x') => ({ headline, url: 'https://example.com/a', source: 'Reuters', reported_at: '2026-12-01T00:00:00Z', direction })
const archive = { state: 'read' as const, days: 90, reports: 50_000, newest: '2026-12-30T16:00:00Z' }

// Who is looked at comes first: market, sector, suppliers. Then his points in his order, each named after its number,
// with his word, the period and the comparison under it. Adoption is the panel's: it filters nothing.
const all = runFunnel([co('A')], groups, freshPicks(groups), freshSettings())
assert.deepEqual(all.map((s) => s.id), ['market', 'sector', 'suppliers', 'moat', 'monopoly', 'valuation', 'peers', 'scale', 'orders', 'governance', 'guidance', 'discovered', 'capacity'])
assert.deepEqual(all.slice(3).map((s) => `${s.label} | ${s.note}`), ['Return on capital | Moat · past 12 months', 'Sales rank in industry | Monopoly · past 12 months', 'Price to earnings | Valuation · past 12 months', 'P/E against industry | Peers · same or cheaper', 'Sales growth | Scale · latest quarter on a year ago',
  'Order book growth | Order book · on a year ago', 'Bad governance news | Governance · past 90 days', 'Results and outlook news | Guidance · past 90 days', 'Share price change | Discovered · past 12 months', 'Plant and equipment | Capacity · book value, on a year ago'])
assert.equal(noteOf(stepOf('peers'), setStep(off(), 'peers', true, -20)), 'Peers · at least 20% cheaper'); assert.equal(noteOf(stepOf('peers'), setStep(off(), 'peers', true, 20)), 'Peers · up to 20% dearer')
assert.ok(STEPS.every((s) => s.rule.measure && s.rule.source && s.rule.gap && (s.level ? !s.kinds : s.kinds && s.test)), 'every step says what it measures, from where, and what not known means')

// Dropped by a number, never by a gap.
{
  const list = [co('HI', { return_pct: 30 }), co('LO', { return_pct: 5 }), co('GAP')]
  const s = setStep(off(), 'moat', true, 15)
  const moat = stage(runFunnel(list, groups, freshPicks(groups), s), 'moat')
  assert.equal(names(moat.left), 'HI GAP'); assert.equal(moat.dropped, 1); assert.equal(moat.unknown, 1); assert.equal(moat.setting, '15% or more')
  const known = stage(runFunnel(list, groups, freshPicks(groups), { ...s, knownOnly: ['moat'] }), 'moat')
  assert.equal(names(known.left), 'HI'); assert.equal(known.unknown, 0)
  const every = runFunnel(list, groups, freshPicks(groups), freshSettings())
  every.slice(1).forEach((x, i) => assert.equal(every[i].left.length - x.dropped, x.left.length, `${x.id} counts from the step before it`))
  assert.equal(stage(runFunnel(list, groups, freshPicks(groups), off()), 'moat').setting, null, 'a step that is off drops nobody and says it is off')
}

// Sectors and suppliers.
{
  const list = [co('MAKER'), co('USER', { groups: [1] }), co('WIRE', { groups: [2] }), co('BOTH', { groups: [1, 2] })]
  const picks = freshPicks(groups)
  assert.deepEqual(picks.groups, [0, 2, 3], 'the losing side starts switched off')
  const run = (p: typeof picks) => runFunnel(list, groups, p, off())
  assert.equal(names(stage(run(picks), 'sector').left), 'MAKER WIRE BOTH', 'a supplier is not lost at the sector step')
  assert.equal(stage(run(picks), 'sector').setting, '1 of 2', 'a row with no listed company is not a choice')
  assert.equal(names(stage(run(picks), 'suppliers').left), 'MAKER WIRE BOTH')
  assert.equal(stage(run(picks), 'sector').unknown, 2, 'and the row says how many of its companies only supply')
  assert.equal(names(stage(run({ ...picks, chain: 'direct' }), 'suppliers').left), 'MAKER'); assert.equal(names(stage(run({ ...picks, chain: 'direct' }), 'sector').left), 'MAKER', 'with suppliers left out nobody waits for the next step')
  assert.equal(names(stage(run({ ...picks, chain: 'suppliers' }), 'suppliers').left), 'WIRE BOTH')
  assert.equal(names(stage(run({ groups: [0, 1], out: {}, chain: 'all' }), 'suppliers').left), 'MAKER USER BOTH', 'a supplier group switched off')
  assert.equal(stage(runFunnel(list.slice(0, 2), groups.slice(0, 2), { groups: [0], out: {}, chain: 'all' }, off()), 'suppliers').setting, null, 'a theme with no supplier group has nothing to choose')
  assert.equal(names(stage(runFunnel(list.slice(0, 2), groups.slice(0, 2), { groups: [0], out: {}, chain: 'suppliers' }, off()), 'suppliers').left), 'MAKER', 'a kept "only suppliers" drops nobody once the supplier groups are gone')
}

// Subsectors: the industries inside a sector row.
{
  const list = [co('A1', { industry: 'Steel' }), co('A2', { industry: 'Steel' }), co('A3', { industry: 'Cement', country: 'Taiwan' }), co('A4', { industry: null }), co('B1', { industry: 'Steel', groups: [1] }), co('S1', { industry: 'Copper', groups: [2] })]
  const fresh = freshPicks(groups); const all = ['Steel', 'Cement', '']
  assert.deepEqual(subsectorsIn(list, 0), [{ industry: 'Steel', n: 2 }, { industry: 'Cement', n: 1 }, { industry: '', n: 1 }], 'the largest first, a company with no industry last')
  const left = (p: typeof fresh, s: Settings = off()) => { const stages = runFunnel(list, groups, p, s); return `${names(stage(stages, 'suppliers').left)} | ${stage(stages, 'sector').setting} | ${stage(stages, 'sector').note}` }
  assert.equal(left(fresh), 'A1 A2 A3 A4 S1 | 1 of 2 | 3 of 3 subsectors')
  const noSteel = pickSubsector(fresh, 0, 'Steel', all)
  assert.equal(left(noSteel), 'A3 A4 S1 | 1 of 2 | 2 of 3 subsectors'); assert.deepEqual(pickSubsector(noSteel, 0, 'Steel', all), fresh, 'ticked again it is as before')
  // The same industry in another row is another choice.
  assert.equal(left(pickGroups(noSteel, [1], true)), 'A3 A4 B1 S1 | 2 of 2 | 3 of 3 subsectors')
  // The last one out switches the row off, and the first one in an off row is the only one in it.
  const none = all.reduce((p, x) => pickSubsector(p, 0, x, all), fresh)
  assert.deepEqual([none.groups, none.out], [[2, 3], {}]); const cement = pickSubsector(none, 0, 'Cement', all)
  assert.equal(left(cement), 'A3 S1 | 1 of 2 | 1 of 3 subsectors'); assert.deepEqual(pickGroups(cement, [0], true).out, {}, 'the whole row in brings them all back')
  // "Only" is that row or subsector alone, without the suppliers; only a supplier group is suppliers alone.
  assert.equal(left(pickOnly(groups, 0, null, all)), 'A1 A2 A3 A4 | 1 of 2 | 3 of 3 subsectors'); assert.equal(left(pickOnly(groups, 0, 'Steel', all)), 'A1 A2 | 1 of 2 | 1 of 3 subsectors')
  assert.equal(left(pickOnly(groups, 1, 'Steel', ['Steel'])), 'B1 | 1 of 2 | 1 of 3 subsectors'); assert.equal(left(pickOnly(groups, 2, null, ['Copper'])), 'S1 | 1 of 2 | 3 of 3 subsectors')
  // In one market only its subsectors are counted, also for a company that trades nowhere else.
  assert.equal(left(fresh, { ...off(), market: 'Taiwan' }), 'A3 | 1 of 1 | 1 of 1 subsectors'); assert.equal(left(noSteel, { ...off(), market: 'Taiwan' }), 'A3 | 1 of 1 | 1 of 1 subsectors')
}

// The market: where a company is run from, not where it trades.
{
  const at = (country: string | null, extra: Partial<ScreenCompany> = {}) => marketOf(co('A', { country, ...extra }))
  assert.equal(at('Taiwan'), 'Taiwan', 'TSMC trades in New York'); assert.equal(at('Netherlands'), 'Europe'); assert.equal(at('Hong Kong'), 'China'); assert.equal(at('Bermuda'), 'Other')
  assert.equal(at('Ireland', { american: true }), 'US', 'Eaton: a legal seat in Ireland, run from Ohio'); assert.equal(at('Ireland'), 'Europe')
  assert.equal(at(null, { exchange: 'NSE' }), 'India'); assert.equal(at(null, { exchange: 'NASD' }), 'US'); assert.equal(at(null, { exchange: 'US' }), 'US'); assert.equal(at(null, { exchange: null }), 'Other')
  assert.equal(marketOf(co('6501', { country: null, exchange: 'TSE' })), 'Japan'); assert.equal(marketOf(co('SHOP', { country: null, exchange: 'TSE' })), 'Other', 'Toronto writes TSE too')

  const list = [co('TSM', { country: 'Taiwan', groups: [1] }), co('ETN', { country: 'Ireland', american: true }), co('SAP', { country: 'Germany' }), co('ASML', { country: 'Netherlands' }), co('BM', { country: 'Bermuda' })]
  assert.deepEqual(marketsIn(list).map((m) => `${m.market} ${m.n}`), ['US 1', 'Europe 2', 'Taiwan 1', 'Other 1'], 'the US first, then by size, the rest last')
  const run = (market: string | null) => runFunnel(list, groups, { groups: [0, 1], out: {}, chain: 'all' }, { ...off(), market })
  assert.equal(names(run(null)[0].left), 'TSM ETN SAP ASML BM'); assert.equal(run(null)[0].setting, 'All')
  const europe = run('Europe')
  assert.equal(names(europe[0].left), 'SAP ASML'); assert.equal(europe[0].dropped, 3); assert.equal(names(europe[europe.length - 1].left), 'SAP ASML')
  assert.equal(stage(europe, 'sector').setting, '1 of 1', 'sectors are counted in the chosen market'); assert.equal(stage(run(null), 'sector').setting, '2 of 2')
  const japan = run('Japan')
  assert.equal(japan[0].left.length, 0, 'a theme with nobody there says so, and does not quietly show other markets'); assert.equal(japan[0].setting, 'Japan'); assert.equal(japan[0].dropped, 5)
  assert.equal(inMarket('US'), 'in the US'); assert.equal(inMarket('Other'), 'in other markets')
  assert.equal(readSettings({ ...freshSettings(), market: 'Japan' }).market, 'Japan'); assert.equal(readSettings({ ...freshSettings(), market: 'Atlantis' }).market, null)
}

// Every test at its edge, in the direction it reads.
{
  const verdict = (id: StepId, c: ScreenCompany, level: number) => verdictOf(stepOf(id), c, setStep(off(), id, true, level))
  const filing = (now: number, prior: number) => ({ now, prior, end: '2026-09-30', url: 'https://www.sec.gov/' })
  assert.equal(verdict('moat', co('A', { return_pct: 15 }), 15), 'pass')
  assert.equal(verdict('monopoly', co('A', { sales_rank: 5 }), 5), 'pass'); assert.equal(verdict('monopoly', co('A', { sales_rank: 6 }), 5), 'fail')
  assert.equal(verdict('valuation', co('A', { forward_pe: 31 }), 30), 'fail'); assert.equal(verdict('valuation', co('A', { loss_making: true }), 30), 'fail', 'a loss is not a missing number'); assert.equal(verdict('valuation', co('A'), 30), 'unknown')
  assert.equal(verdict('peers', co('A', { pe_vs_peers_pct: -21 }), -20), 'pass'); assert.equal(verdict('peers', co('A', { pe_vs_peers_pct: 3 }), 0), 'fail')
  assert.equal(growth(filing(150, 100)), 50); assert.equal(verdict('orders', co('A', { order_book: filing(100, 100) }), 0), 'pass', 'at least 0% means what it says'); assert.equal(verdict('orders', co('A', { order_book: filing(99, 100) }), 0), 'fail')
  assert.equal(verdict('governance', co('A', { red_flags: [], in_news: true }), 0), 'pass'); assert.equal(verdict('governance', co('A', { red_flags: [] }), 0), 'unknown', 'no important news at all is no clean record'); assert.equal(verdict('governance', co('A', { red_flags: null, in_news: true }), 0), 'unknown')
  assert.equal(verdict('governance', co('A', { red_flags: [news('negative')] }), 0), 'fail'); assert.equal(verdict('governance', co('A'), 0), 'unknown')
  const on = (direction: 'positive' | 'negative' | 'mixed', day: string) => ({ ...news(direction), reported_at: `2026-${day}T09:00:00Z` })
  assert.equal(verdict('guidance', co('A', { guidance: [on('negative', '12-01'), on('positive', '10-29')] }), 0), 'fail', 'the latest round decides'); assert.equal(verdict('guidance', co('A', { guidance: [on('positive', '10-30'), on('positive', '10-29')] }), 0), 'pass')
  assert.equal(verdict('guidance', co('A', { guidance: [on('positive', '10-30'), on('negative', '10-29')] }), 0), 'unknown', 'good beside bad in one round is no clean answer'); assert.equal(stepOf('guidance').show(co('A', { guidance: [on('positive', '10-30'), on('mixed', '10-29')] })), 'Mixed')
  assert.equal(verdict('guidance', co('A', { guidance: [] }), 0), 'unknown')
  assert.equal(verdict('discovered', co('A', { price_change_1y_pct: 80 }), 50), 'fail'); assert.equal(verdict('capacity', co('A', { plant: filing(110, 100) }), 10), 'pass')
}

// The AI half of point 1 belongs to its switch: a step that is off drops nobody.
{
  const list = [co('SAFE', { return_pct: 20 }), co('COPY', { return_pct: 40, ai_undercut: true })]
  // Whoever that choice drops fails Moat on the card and in the marks too, and passes there again without it.
  const strict: Settings = { ...setStep(off(), 'moat', true, 15), aiProof: true }
  assert.equal(scorecard(list[1], strict).marks[0].verdict, 'fail'); assert.equal(answersFor(list[1], strict)[0].verdict, 'fail'); assert.equal(scorecard(list[0], strict).marks[0].verdict, 'pass')
  assert.equal(scorecard(list[1], { ...strict, aiProof: false }).marks[0].verdict, 'pass')
  const moat = (settings: Settings) => stage(runFunnel(list, groups, freshPicks(groups), settings), 'moat')
  assert.equal(names(moat(strict).left), 'SAFE'); assert.equal(moat(strict).setting, '15% or more, after AI')
  assert.equal(names(moat(setStep(strict, 'moat', false)).left), 'SAFE COPY'); assert.equal(moat(setStep(strict, 'moat', false)).setting, null)
}

// Two sources. Where they give the reader two answers there is none; where both pass, or both fail, there is one.
{
  const two = (value: number, other: number, extra: Partial<ScreenCompany> = {}) => co('T', { return_pct: value, sources: { return: { from: 'filing', at: '2026-09-30', agrees: false, other } }, filing: { end: '2026-09-30', url: 'https://www.sec.gov/a' }, ...extra })
  const at = (c: ScreenCompany, level = 15) => verdictOf(stepOf('moat'), c, setStep(off(), 'moat', true, level))
  assert.deepEqual([at(two(20, 9)), at(two(9, 20)), at(two(30, 20)), at(two(9, 2)), at(two(20, 9), 5)], ['unknown', 'unknown', 'pass', 'fail', 'pass'])
  assert.equal(verdictOf(stepOf('moat'), two(20, 9, { ai_undercut: true }), { ...setStep(off(), 'moat', true, 15), aiProof: true }), 'fail', 'what AI undercuts fails whichever number is right')
  assert.equal(verdictOf(stepOf('scale'), co('G', { sales_growth_pct: 14, sources: { growth: { from: 'filing', at: '2026-09-30', agrees: false, other: 3 } } }), setStep(off(), 'scale', true, 10)), 'unknown')
  // Close enough to agree, and still two answers at this level. Two that read the same on the page are one.
  const close = (value: number, other: number, level = 15) => { const c = two(value, other); c.sources.return!.agrees = true; return { v: at(c, level), a: answersFor(c, setStep(off(), 'moat', true, level))[0] } }
  assert.deepEqual([close(16, 14).v, close(14, 16).v, close(15.2, 14.7).v, close(16, 14, 10).v], ['unknown', 'unknown', 'pass', 'pass'])
  // The filing's own sum stands behind its return: Newmont, year to 30 Sep 2026, as it reported.
  const newmont = two(22.7, 21); newmont.sources.return!.agrees = true; newmont.filing = { ...newmont.filing!, return_of: { income: 9240e6, equity: 35675e6, debt: 5087e6 } }
  const sum = () => answersFor(newmont, setStep(off(), 'moat', true, 15))[0].text
  assert.equal(sum(), '23% return on capital (to 30 Sept 2026): net income $9.2bn ÷ (equity $35.7bn + long-term debt $5.1bn)')
  // The filing gives nine months, so the year it starts from has a link too: the last quarter of 2025 is in no filing.
  newmont.filing.return_of!.year = { end: '2025-12-31', url: 'https://www.sec.gov/Archives/edgar/data/1164727/000116472726000012/0001164727-26-000012-index.htm' }
  assert.deepEqual(answersFor(newmont, off())[0].links!.map((l) => [l.label, l.url]).slice(1), [['Year to 31 Dec 2025', '/api/screener/filing/1164727/0001164727-26-000012']])
  newmont.return_basis = 'equity'; newmont.filing.return_of = { income: -400e6, equity: 35675e6 }; assert.match(sum(), /: net income −\$400m ÷ equity \$35\.7bn$/)
  for (const [id, label, not] of [['profit_forecast', 'EPS growth forecast', /Not total profit/]] as const) { assert.equal(stepOf(id).label, label); assert.match(stepOf(id).rule.how!, not); assert.doesNotMatch(noteOf(stepOf(id), freshSettings()), /months|this year/) }
  { // Insiders who bought: people, over the year the reports end with. Nobody is an answer, no report is not.
    const at = (insider_trades: ScreenCompany['insider_trades']) => co('A', { insider_trades, ...(insider_trades ? { sources: { trades: { from: 'insiders', at: '2026-09-30' } } } : {}) })
    const told = (c: ScreenCompany) => { const a = answersFor(c, setStep(off(), 'buying', true)).find((x) => x.id === 'buying')!; return [a.verdict, a.text, a.source] }
    assert.deepEqual([at({ bought: 3, sold: 5 }), at({ bought: 1, sold: 0 }), at({ bought: 0, sold: 2 }), at(null)].map(told), [['pass', '3 bought, 5 sold · in a year', 'insider reports to 30 Sept 2026'], ['pass', '1 bought · in a year', 'insider reports to 30 Sept 2026'],
      ['fail', 'None bought, 2 sold · in a year', 'insider reports to 30 Sept 2026'], ['unknown', 'No number yet', undefined]])
    const [source] = sourcesOf(stepOf('buying'), [at({ bought: 3, sold: 5 }), at(null)]); assert.deepEqual([source.n, spanWords(source, stepOf('buying'))], [1, 'the year to 30 Sept 2026']); assert.match(stepOf('buying').rule.how!, /granted/)
  }
  assert.deepEqual([close(16, 14).a.text, close(16, 14, 10).a.text], ['16% return on capital (to 30 Sept 2026, Finviz says 14%)', '16% return on capital (to 30 Sept 2026)'])
  const settings = setStep(off(), 'moat', true, 15)
  const moat = stage(runFunnel([two(20, 9), two(30, 20), two(9, 2)], groups, freshPicks(groups), settings), 'moat')
  assert.deepEqual([moat.left.length, moat.dropped, moat.unknown], [2, 1, 1], 'kept, and counted as not known')
  assert.equal(spread(stepOf('moat'), [two(20, 9)], settings).unknown, 1); assert.deepEqual([scorecard(two(20, 9), settings).passed, scorecard(two(20, 9), settings).unknown], [0, 10])
  const answer = answersFor(two(20, 9), settings)[0]
  assert.deepEqual([answer.text, answer.mixed, answer.links?.[0].url], ['20% return on capital (to 30 Sept 2026, Finviz says 9%)', true, 'https://www.sec.gov/a'])
  assert.equal(answersFor(two(30, 20), settings)[0].mixed, undefined, 'apart, but the answer is the same')
  // Each number in one answer keeps its own source.
  const margin = (from: 'filing' | 'finviz', more = {}) => answersFor(two(30, 28, { gross_margin_pct: 40, sources: { return: { from: 'filing', at: '2026-09-30' }, margin: { from, at: from === 'filing' ? '2026-09-30' : '2026-12-30', ...more } } }), settings)[0]
  assert.equal(margin('filing').text, '30% return on capital (to 30 Sept 2026), 40% gross margin'); assert.equal(margin('filing').second, undefined)
  assert.deepEqual([margin('finviz').text, margin('finviz').second], ['30% return on capital (to 30 Sept 2026)', { text: '40% gross margin', source: 'Finviz, read 30 Dec' }], 'another source, another line')
  assert.equal(margin('filing', { agrees: false, other: 52 }).text, '30% return on capital (to 30 Sept 2026), 40% gross margin (Finviz says 52%)')
  assert.equal(answersFor(two(30, 28, { gross_margin_pct: 40, filing: null, sources: { return: { from: 'finviz', at: '2026-12-30' }, margin: { from: 'filing', at: '2026-09-30' } } }), settings)[0].second?.source, 'Filing to 30 Sept 2026')
  const grown = (five: ScreenSource) => answersFor(co('G', { sales_growth_pct: 14, sales_growth_5y_pct: 6, sources: { growth: { from: 'filing', at: '2026-09-30' }, growth5: five } }), settings)[4]
  assert.deepEqual([grown({ from: 'filing', at: '2025-12-31' }).text, grown({ from: 'filing', at: '2025-12-31' }).second], ['Latest quarter’s sales +14% on a year ago (to 30 Sept 2026), +6% a year over five to 31 Dec 2025', undefined])
  assert.deepEqual(grown({ from: 'finviz', at: '2026-12-30' }).second, { text: '+6% a year over five', source: 'Finviz, read 30 Dec' })
  // Finviz in front: its day under the number, and what the filing says beside it.
  const sales = co('S', { sales_rank: 3, industry_size: 9, sales_share_pct: 12, sales_musd: 4000, sources: { sales: { from: 'finviz', at: '2026-12-30', agrees: false, other: 5200 } } })
  assert.deepEqual(answersFor(sales, off())[1], { id: 'monopoly', label: 'Sales rank in industry', verdict: 'pass', text: '#3 of 9 by sales (its filing says $5.2bn a year, not $4.0bn), 12% of the group', source: 'Finviz, read 30 Dec, period not given' })
  // The price of a year ago and what the funds hold have an official second source too, each under its own name.
  const read = { from: 'finviz' as const, at: '2026-12-30' }
  const year = (price: object = {}, owners: object = {}, more: Partial<ScreenCompany> = {}) => co('Y', { price_change_1y_pct: 60, institutions_own_pct: 70, sources: { price: { ...read, ...price }, owners: { ...read, ...owners } }, ...more })
  const found = (c: ScreenCompany, level = 50) => answersFor(c, setStep(off(), 'discovered', true, level)).find((a) => a.id === 'discovered')!
  assert.deepEqual([found(year()).text, found(year()).source], ['Shares +60% in a year, institutions own 70%', 'Finviz, read 30 Dec'])
  assert.equal(found(year({ agrees: true, other: 57, other_at: '2026-12-30' }, { agrees: false, other: 41, other_at: '2026-09-30' })).text, 'Shares +60% in a year, institutions own 70% (the funds’ own reports say 41%)')
  const split = year({ agrees: false, other: -20, other_at: '2026-12-30' })
  assert.deepEqual([found(split).text, found(split).mixed, found(split).verdict, found(split, 100).verdict], ['Shares +60% in a year (the SEC’s prices say −20%), institutions own 70%', true, 'unknown', 'pass'])
  const official = year({ from: 'closes' }, { from: 'funds', at: '2026-09-30' }, { insider_own_pct: 3, red_flags: [] })
  assert.deepEqual([found(official).text, found(official).source, found(official).second], ['Shares +60% in a year', 'SEC prices, 30 Dec', { text: 'Institutions own 70%', source: 'Fund reports to 30 Sept 2026' }]); assert.equal(answersFor(official, off()).find((a) => a.id === 'governance')!.source, undefined, 'the funds say nothing about insiders')
  // A foreign company's filing keeps its currency.
  const taiwan = co('TSM', { plant: { now: 3_600e9, prior: 3_000e9, end: '2025-12-31', url: 'https://www.sec.gov/t', currency: 'TWD' }, order_book: { now: 30e6, prior: 20e6, end: '2026-09-30', url: 'https://www.sec.gov/o' } })
  assert.deepEqual(answersFor(taiwan, off()).filter((a) => a.links).map((a) => a.text), ['Contracted sales still to come, all years ahead: $30m, +50% in a year (30 Sept 2026)', 'Plant and equipment, net book value TWD 3.6tn, +20% in a year (31 Dec 2025)'])
  // Last year's earnings stand in for a forecast nobody made, and are called that.
  const twse = (at: string) => ({ from: 'twse' as const, at })
  const hon = co('2317.TW', { exchange: 'TWSE', country: 'Taiwan', return_pct: 9.3, trailing_pe: 13.49, sales_growth_pct: 41.4, sources: { return: twse('2026-09-30'), earnings: twse('2026-12-28'), growth: twse('2026-11-30') } })
  const said = answersFor(hon, settings)
  assert.deepEqual([said[2].text, said[2].source], ['13.5× last year’s earnings', 'Taiwan Stock Exchange, 28 Dec'])
  assert.deepEqual([said[4].text, said[4].source], ['Sales January to November 2026 +41% on a year ago', 'Taiwan Stock Exchange, 30 Nov'])
  assert.equal(marketOf(hon), 'Taiwan'); assert.equal(marketOf({ ...hon, country: null }), 'Taiwan', 'the exchange says it where no country does')
  // A European company's yearly report is named, opened from the number, and called a year.
  const annual = { from: 'annual' as const, at: '2025-12-31' }
  const su = co('SU.PA', { exchange: 'Euronext Paris', country: 'France', return_pct: 10, trailing_pe: 28.65, sales_growth_pct: 5.3, filing: { end: '2025-12-31', url: 'https://filings.xbrl.org/su' }, sources: { return: annual, earnings: annual, growth: annual } })
  const told = answersFor(su, off())
  assert.deepEqual([told[4].text, told[4].links], ['Yearly sales +5.3% on a year ago (year to 31 Dec 2025)', [{ url: 'https://filings.xbrl.org/su', label: 'Yearly report' }]]); assert.equal(told[2].text, '28.7× last year’s earnings (year to 31 Dec 2025)'); assert.equal(marketOf(su), 'Europe')
  const measured = { ...su, more: { from: 'annual' as const, at: '2025-12-31', values: { operating_margin: 16.3, debt: 0.4, dividend: 2, cash_yield: 3 } }, gross_margin_pct: 42, sources: { ...su.sources, margin: annual } }
  const added = answersFor(measured, setStep(off(), 'operating_margin', true, 10)).find((a) => a.id === 'operating_margin')!
  assert.deepEqual([added.verdict, added.text, added.links?.[0].url, added.source], ['pass', '16% · year to 31 Dec 2025', 'https://filings.xbrl.org/su', undefined]); assert.deepEqual(sourcesOf(stepOf('operating_margin'), [measured, su]), [{ from: 'annual', n: 1, first: '2025-12-31', last: '2025-12-31' }])
  // No yearly figure is ever called the past twelve months, whichever filter shows it.
  const extra = (c: ScreenCompany, ...ids: StepId[]) => answersFor(c, ids.reduce((s, id) => addStep(s, stepOf(id)), off())).filter((a) => ids.includes(a.id)).map((a) => [a.text, a.source ?? a.links?.[0].label])
  assert.deepEqual(extra(measured, 'gross', 'cash_yield', 'debt', 'dividend').map(([text]) => text), ['42% (year to 31 Dec 2025)', '3% · year to 31 Dec 2025, at the newest price', '0.4× · balance sheet of 31 Dec 2025', '2% · for the year to 31 Dec 2025, at the newest price'])
  assert.deepEqual(extra({ ...hon, gross_margin_pct: 6, sources: { ...hon.sources, margin: { from: 'twse', at: '2026-09-30' } } }, 'gross'), [['6% · newest report', 'Taiwan Stock Exchange, 30 Sept']])
  assert.deepEqual(extra(co('M', { gross_margin_pct: 69, sources: { margin: { from: 'filing', at: '2026-10-31', other: 64, other_at: '2026-12-11', agrees: false } }, filing: { end: '2026-10-31', url: 'https://www.sec.gov/x' } }), 'gross'), [['69% · past 12 months (to 31 Oct 2026, Finviz says 64%)', 'Filing']])
  // The closed row says so once such a company is there, and only then.
  const note = (list: ScreenCompany[]) => stage(runFunnel(list, groups, freshPicks(groups), addStep(off(), stepOf('gross'))), 'gross').note
  assert.deepEqual([note([co('M', { gross_margin_pct: 69 })]), note([co('M', { gross_margin_pct: 69 }), measured])], ['past 12 months', 'past 12 months or last full year'])
  // What the days of a source are, and that Finviz does not say which months it means.
  assert.deepEqual([spanWords({ from: 'annual', first: '2025-06-30', last: '2025-12-31' }, stepOf('gross')), spanWords({ from: 'finviz', first: '2026-12-11', last: '2026-12-11' }, stepOf('gross')), spanWords({ from: 'finviz', first: '2026-12-11', last: '2026-12-11' }, stepOf('short'))],
    ['years ending 30 Jun 2025 to 31 Dec 2025', 'read 11 Dec 2026, period not given', 'read 11 Dec 2026'])
  // A rule names another market once it has been read, and where the shares trade is told apart from the home country.
  assert.deepEqual([wordsFor(stepOf('gross').rule.source, stepOf('gross').rule.home, ['Taiwan']), wordsFor(stepOf('gross').rule.source, stepOf('gross').rule.home, ['Taiwan', 'Europe']), wordsFor('Finviz only', undefined, ['Europe'])],
    ['The company’s SEC filing. Taiwan: its exchange', 'The company’s SEC filing. Taiwan: its exchange. Europe: its yearly report', 'Finviz only'])
  const listed = (ticker: string, from: 'finviz' | 'closes' | 'twse', country: string) => co(ticker, { country, market_cap_musd: 9000, sources: { size: { from, at: '2026-11-30' } } })
  assert.deepEqual(tradesIn([listed('ASML', 'finviz', 'Netherlands'), listed('SU.PA', 'closes', 'France'), listed('2317.TW', 'twse', 'Taiwan'), listed('CAT', 'finviz', 'USA'), listed('TSM', 'twse', 'Taiwan')]), [{ home: null, n: 3 }, { home: 'Europe', n: 1 }, { home: 'Taiwan', n: 1 }])
  const europe = (companies: number | null, reading?: { step: string | null; failed: boolean; retry_at: string | null }) => missingMarket({ market: 'Europe', companies, reading })
  const none = '. Nobody listed only there is in the funnel'
  const reading = { step: 'yearly reports, 12 of 300', failed: false, retry_at: null }; const failed = { step: null, failed: true, retry_at: null }
  assert.deepEqual([europe(null), europe(null, { ...reading, step: null }), europe(null, reading), europe(null, failed)], [`Europe, not read yet${none}`, `Europe, not read yet${none}`, `Europe is being read now: yearly reports, 12 of 300${none}`, `Europe could not be read${none}`])
  assert.deepEqual([europe(301), europe(25, reading), europe(25, failed)], [null, 'Europe is being read now: yearly reports, 12 of 300', 'Europe could not be read in full'], 'some companies are not the whole market')
  assert.match(europe(25, { ...failed, retry_at: '2026-12-30T18:40:00Z' })!, /^Europe could not be read in full, next try at \d/)
  const past = co('P', { trailing_pe: 14, sources: { earnings: { from: 'finviz', at: '2026-12-30' } } })
  assert.equal(verdictOf(stepOf('valuation'), past, setStep(off(), 'valuation', true, 30)), 'pass'); assert.equal(answersFor(past, off())[2].text, '14× last year’s earnings'); assert.equal(answersFor({ ...past, forward_pe: 12 }, off())[2].text, '12× next year’s earnings')
}

// The Data view: every company stands in one part of every bar.
{
  const now = Date.parse('2026-12-30T12:00:00Z'); const filing = { end: '2026-09-30', url: 'https://www.sec.gov/a' }
  const list = [
    co('BOTH', { return_pct: 20, filing, sources: { return: { from: 'filing', at: '2026-09-30', agrees: true } } }), co('ONE', { return_pct: 20, sources: { return: { from: 'finviz', at: '2026-12-29' } } }),
    co('APART', { return_pct: 20, filing, sources: { return: { from: 'filing', at: '2026-09-30', agrees: false, other: 4 } } }), co('LATE', { return_pct: 20, filing, sources: { return: { from: 'filing', at: '2026-03-31' } } }),
    co('STALE', { return_pct: 20, sources: { return: { from: 'finviz', at: '2026-12-10' } } }), co('GAP'), co('LOSS', { loss_making: true }),
    co('HELD', { institutions_own_pct: 60, sources: { owners: { from: 'funds', at: '2026-09-30' } } }), co('SOLD', { institutions_own_pct: 60, sources: { owners: { from: 'funds', at: '2026-03-31' } } })]
  const counted = countData(list, now)
  const of = (key: string) => Object.fromEntries(Object.entries(counted.find((r) => r.check.key === key)!.of).map(([state, l]) => [state, names(l)]))
  assert.deepEqual(of('return'), { agree: 'BOTH', one: 'ONE', differ: 'APART', old: 'LATE STALE', missing: 'GAP LOSS HELD SOLD' })
  assert.deepEqual([of('owners').one, of('owners').old], ['HELD', 'SOLD'], 'funds report every quarter')
  assert.equal(of('earnings').one, 'LOSS', 'a loss is an answer, not a gap')
  assert.ok(counted.every((r) => Object.values(r.of).flat().length === list.length))
  // The Taiwan exchange gives a day's price and a quarter's accounts, and each is old after its own time.
  const home = (at: string) => dataState(co('2317.TW', { market_cap_musd: 97_000, sources: { size: { from: 'twse', at } } }), CHECKS[0], now)
  assert.deepEqual([home('2026-12-20'), home('2026-12-10')], ['one', 'old'])
  assert.equal(dataState(co('2317.TW', { return_pct: 9, sources: { return: { from: 'twse', at: '2026-09-30' } } }), CHECKS.find((c) => c.key === 'return')!, now), 'one')
  // A yearly report stands until the next one is due, and its company's size goes by a close printed weeks later.
  const yearly = (at: string) => dataState(co('SU.PA', { return_pct: 9, sources: { return: { from: 'annual', at } } }), CHECKS.find((c) => c.key === 'return')!, now); const closed = (at: string) => dataState(co('SU.PA', { market_cap_musd: 9_000, sources: { size: { from: 'closes', at } } }), CHECKS[0], now)
  assert.deepEqual([yearly('2025-12-31'), yearly('2025-06-30'), closed('2026-11-30'), closed('2026-10-30')], ['one', 'old', 'one', 'old'])
  assert.deepEqual(worst(counted), { key: 'return', state: 'differ' }); assert.equal(worst(countData([list[1]], now)).state, 'missing')
}

// Score and order.
{
  const strong = co('S', { return_pct: 30, forward_pe: 12, sales_growth_pct: 20, market_cap_musd: 1 }); const thin = co('T', { return_pct: 30, market_cap_musd: 900_000 })
  const score = (c: ScreenCompany, s = off()) => { const { passed, unknown, of } = scorecard(c, s); return [passed, unknown, of] }
  assert.deepEqual(score(strong), [3, 7, 10], 'a step that is off is still judged, at the level in its row, and what is not known is counted, never left out')
  assert.deepEqual(score(thin), [1, 9, 10]); assert.deepEqual(score(strong, addStep(off(), stepOf('debt'))), [3, 8, 11], 'an added filter is one more to answer')
  assert.equal(scorecard(strong, setStep(off(), 'moat', false, 40)).passed, 2)
  assert.equal(names(sortCompanies([thin, strong], off(), 'fits', true)), 'S T', 'one known point must not outrank three')
  assert.equal(names(sortCompanies([co('N'), co('B', { forward_pe: 9 }), co('L', { loss_making: true }), co('A', { forward_pe: 4 })], off(), 'valuation', false)), 'A B L N', 'cheapest first, then losses, then no number')
  assert.equal(names(sortCompanies([co('N'), co('B', { forward_pe: 9 }), co('A', { forward_pe: 4 })], off(), 'valuation', true)), 'B A N', 'no number is last in either direction')
}

// A step switched off and on again comes back at the reader's own level.
{
  const mine = setStep(freshSettings(), 'moat', true, 22)
  assert.deepEqual(setStep(setStep(mine, 'moat', false), 'moat', true), mine); assert.ok(setStep(mine, 'moat', false).off.includes('moat'))
  assert.deepEqual(setStep(setStep(freshSettings(), 'peers', true), 'peers', false), freshSettings(), 'back at the start is the start, so Reset goes away')
}

// A filter the reader adds: in the funnel, the marks and the card until it is removed, and then as if it never was.
{
  const start = freshSettings(); const size = stepOf('size')
  assert.equal(stepsOf(start).length, 10); assert.deepEqual(toAdd(start).map((g) => `${g.group} ${g.steps.length}`), ['Size 1', 'Profit 3', 'Growth 2', 'Debt, payouts 2', 'Owners 3', 'Market view 3', 'News 1'])
  const with_ = addStep(start, size)
  assert.equal(stepsOf(with_).length, 11); assert.ok(!toAdd(with_).some((g) => g.group === 'Size')); assert.deepEqual(removeStep(flipStep(setStep(with_, 'size', true, 50), size), size), start)
  const big = co('BIG', { market_cap_musd: 60_000 }); const small = co('SMALL', { market_cap_musd: 3_000 })
  const at = (s: Settings) => { const x = stage(runFunnel([big, small, co('GAP', { market_cap_musd: null })], groups, freshPicks(groups), s), 'size'); return `${names(x.left)} | ${x.setting} | ${x.unknown}` }
  const only = addStep(off(), size)
  assert.equal(at(only), 'BIG GAP | $10bn or more | 1'); assert.equal(at(flipStep(only, size)), 'SMALL GAP | $10bn or less | 1')
  assert.equal(scorecard(small, only).marks.length, 11); assert.equal(scorecard(small, off()).marks.length, 10)
  // An empty dividend can mean that none is paid, or that the filing uses another name for it, so it drops nobody by itself.
  const more = (values: NonNullable<ScreenCompany['more']>['values']) => ({ more: { from: 'finviz' as const, at: '2026-12-30', values } })
  const paid = addStep(off(), stepOf('dividend')); assert.deepEqual(keepUnknown({ ...paid, knownOnly: ['moat', 'dividend'] }).knownOnly, ['moat'])
  const list = [co('PAYS', more({ dividend: 3.1 })), co('LESS', more({ dividend: 1 })), co('NONE', more({ debt: 1 })), co('SHUT'), co('ELSE', { more: { from: 'twse', at: '2026-12-30', values: { debt: 1 } } })]
  const pay = stage(runFunnel(list, groups, freshPicks(groups), paid), 'dividend')
  assert.deepEqual([names(pay.left), pay.dropped, pay.unknown, pay.unknownOut], ['PAYS NONE SHUT ELSE', 1, 3, 0])
  const strict = stage(runFunnel(list, groups, freshPicks(groups), { ...paid, knownOnly: ['dividend'] }), 'dividend')
  assert.deepEqual([names(strict.left), strict.unknown, strict.unknownOut], ['PAYS', 0, 3])
  assert.deepEqual(answersFor(co('PAYS', more({ dividend: 3.1 })), paid).filter((a) => a.id === 'dividend').map((a) => [a.text, a.source]), [['3.1%', 'Finviz, read 30 Dec, period not given']])
  // From the SEC: each number with its own period and the day of the price. Only what the newest filing holds opens it.
  const filed = co('CAT', { trailing_pe: 31.4, market_cap_musd: 268_000, sales_growth_5y_pct: 10.1, filing: { end: '2026-09-30', url: 'https://www.sec.gov/Archives/edgar/data/18230/000001823026000057/' },
    sources: { size: { from: 'closes', at: '2026-12-10' }, earnings: { from: 'filing', at: '2026-09-30' }, growth5: { from: 'filing', at: '2025-12-31' } }, more: { from: 'filing', at: '2025-12-31', values: { operating_margin: 18, dividend: 1.03 }, read: { operating_margin: '2026-09-30', dividend: '2025-12-31' } } })
  const reads = (['size', 'operating_margin', 'dividend', 'growth5'] as const).reduce((s, id) => addStep(s, stepOf(id)), off())
  const told = answersFor(filed, reads)
  assert.equal(told.find((a) => a.id === 'valuation')!.text, '31.4× last year’s earnings (to 30 Sept 2026), at the price of 10 Dec 2026')
  assert.deepEqual((['size', 'operating_margin', 'dividend', 'growth5'] as const).map((id) => { const a = told.find((x) => x.id === id)!; return [a.text, a.source ?? a.links![0].label] }),
    [['$268bn · at the newest price', 'SEC prices, 10 Dec'], ['18% · past 12 months', 'Filing'], ['1% · for the year to 31 Dec 2025, at the newest price', 'filing to 31 Dec 2025'], ['+10% · five years to 31 Dec 2025, average a year', 'filing to 31 Dec 2025']])
  // At the price of the last session, from CNBC, with Yahoo's beside it.
  const now = (more: Partial<ScreenSource> = {}, share: object = {}) => co('CAT', { ...filed, sources: { ...filed.sources, size: { from: 'cnbc', at: '2026-12-29', ...more } }, share_price: { value: 571.2, at: '2026-12-29T21:00:00.000Z', from: 'cnbc', close: true, ...share } })
  const [pe, worth] = ['valuation', 'size'].map((id) => answersFor(now({ agrees: true, other: 270_000, other_at: '2026-12-29', other_from: 'yahoo' }), reads).find((a) => a.id === id)!)
  assert.equal(pe.text, '31.4× last year’s earnings (to 30 Sept 2026), at the price of 29 Dec 2026')
  assert.deepEqual([worth.text, worth.source], ['$268bn · at the newest price', 'CNBC, 29 Dec'])
  assert.deepEqual(sharePrice(now()), { price: '$571.20', source: 'CNBC, close of 29 Dec 2026', other: null })
  assert.equal(sharePrice(now({}, { other: { value: 611, from: 'yahoo' } }))!.other, 'Yahoo shows $611.00')
  assert.match(sharePrice(now({}, { close: undefined, from: 'yahoo' }))!.source, /^Yahoo, (29|30) Dec 2026, \d\d:\d\d$/, 'a price from the open market has its time')
  const sec = now({}, { from: 'closes', at: '2026-12-10' }); assert.equal(sharePrice(sec)!.source, 'SEC prices, close of 10 Dec 2026. No newer price')
  assert.equal(sharePrice(co('GAP')), null)
  assert.deepEqual([oldPrices([now(), co('GAP')]), oldPrices([sec]), oldPrices([sec, now(), now()])], ['', 'US share prices are two to six weeks old, from the SEC’s files: CNBC and Yahoo gave none.', '1 of 3 US share prices is two to six weeks old, from the SEC’s files: CNBC and Yahoo gave none for it.'])
  const dated = (at: string) => dataState(now({ at }), CHECKS[0], Date.parse('2026-12-30T12:00:00Z')); assert.deepEqual([dated('2026-12-29'), dated('2026-12-20')], ['one', 'old'])
  // Settings of a page from before these filters: they are simply not there yet.
  const old = JSON.parse(JSON.stringify(start)); delete old.flipped; old.off = old.off.filter((id: string) => !STEPS.find((s) => s.id === id)?.group)
  for (const s of STEPS.filter((x) => x.group)) delete old.levels[s.id]
  assert.deepEqual(readSettings(old), start)
}

// At the end: who passes everything, and who is only there because something is not known.
{
  const on = setStep(setStep(off(), 'moat', true, 15), 'scale', true, 10)
  const both = co('BOTH', { return_pct: 30, sales_growth_pct: 12 }); const late = co('LATE', { return_pct: 30 }); const gap = co('GAP', { sales_growth_pct: 12 })
  const names = (list: ScreenCompany[]) => list.map((c) => c.ticker); const labels = (c: ScreenCompany, upTo?: StepId) => notKnown(c, on, upTo).map(({ step }) => step.id)
  const end = splitKnown([gap, both, late], on)
  assert.deepEqual([names(end.passed), names(end.gaps)], [['BOTH'], ['GAP', 'LATE']]) // each part keeps the order of the list
  assert.deepEqual([labels(both), labels(late), labels(gap)], [[], ['scale'], ['moat']])
  // At an open step only the filters up to it have been asked. Who is looked at (the market) asks for no number.
  assert.deepEqual([labels(late, 'moat'), labels(gap, 'moat'), labels(gap, 'market')], [[], ['moat'], []])
  assert.deepEqual(names(splitKnown([gap, both, late], on, 'moat').gaps), ['GAP'])
  // Two sources on different sides of the level are no pass either, and that is said apart from a number that is missing.
  const torn = co('TORN', { return_pct: 20, sales_growth_pct: 12, sources: { return: { from: 'filing', at: '2026-09-30', agrees: false, other: 9 } } })
  assert.deepEqual(notKnown(torn, on).map(({ step, apart }) => [step.id, apart]), [['moat', true]]); assert.equal(notKnown(gap, on)[0].apart, false)
  // The saved file says it too, so the list cannot lose it on the way out.
  const column = (list: ScreenCompany[]) => { const [head, ...rows] = toCsv(list, groups, on).split('\r\n').map((l) => l.split(',')); return rows.map((r) => r[head.indexOf('Filters that are on')]) }
  assert.deepEqual(column([both, late, gap, co('LOW', { return_pct: 2 })]), ['Passes all', 'Not known: Sales growth', 'Not known: Return on capital', 'Fails: Return on capital. Not known: Sales growth'])
}
assert.deepEqual(sourcesOf(stepOf('moat'), [co('A', { return_pct: 1, sources: { return: { from: 'finviz', at: '2026-12-30' } } }), ...['B', 'C'].map((t) => co(t, { return_pct: 1, sources: { return: { from: 'filing', at: '2026-09-30' } } }))]), [{ from: 'filing', n: 2, first: '2026-09-30', last: '2026-09-30' }, { from: 'finviz', n: 1, first: '2026-12-30', last: '2026-12-30' }])

// A typed level.
{
  const typed = (id: StepId, text: string) => readLevel(stepOf(id), text)
  assert.deepEqual(['20', ' 12.5 %', '−20', '-20', '1,000', '', '-', '1.2.3', 'x'].map((t) => typed('peers', t)), [20, 12.5, -20, -20, 1000, null, null, null, null])
  assert.equal(typed('monopoly', '3.6'), 4); assert.equal(typed('monopoly', '0'), 1); assert.equal(typed('valuation', '-5'), 1)
}

// The picture of a step.
{
  const list = [co('NEG', { return_pct: -8 }), co('LOW', { return_pct: 14.9 }), co('EDGE', { return_pct: 15 }), co('COPY', { return_pct: 16, ai_undercut: true }), co('TOP', { return_pct: 50 }), co('GAP')]
  const at = (settings: Settings) => spread(stepOf('moat'), list, settings)
  const some = (p: ReturnType<typeof at>) => p.bars.filter((b) => b.stay + b.go).map((b) => [barWords(stepOf('moat'), b), b.stay, b.go])
  const s = setStep(off(), 'moat', true, 15)
  assert.deepEqual(some(at(s)), [['Under 0%', 0, 1], ['12.5% to 15%', 0, 1], ['15% to 17.5%', 2, 0], ['Over 50%', 1, 0]]); assert.equal(at(s).unknown, 1)
  assert.deepEqual(some(at({ ...s, aiProof: true }))[2], ['15% to 17.5%', 1, 1], 'whoever AI undercuts goes, wherever the handle is')
  assert.equal(spread(stepOf('moat'), [co('A', { ai_undercut: true })], { ...s, aiProof: true }).unknown, 0, 'and is not among those kept for want of a number')
  // "At most" ends a bar on its level, and a loss is neither a number nor a gap.
  const priced = spread(stepOf('valuation'), [co('A', { forward_pe: 30 }), co('B', { forward_pe: 30.1 }), co('C', { forward_pe: 90 }), co('L', { loss_making: true }), co('N')], setStep(off(), 'valuation', true, 30))
  assert.deepEqual(priced.bars.filter((b) => b.stay + b.go).map((b) => [barWords(stepOf('valuation'), b), b.stay, b.go]), [['27× to 30×', 1, 0], ['30× to 33×', 0, 1], ['Over 60×', 0, 1]]); assert.deepEqual([priced.losses, priced.unknown], [1, 1])
  const burns = spread(stepOf('cash_yield'), [co('A', { more: { from: 'filing', at: '2025-12-31', values: { cash_yield: -8 } } }), co('B', { more: { from: 'filing', at: '2025-12-31', values: { cash_yield: 0.5 } } })], addStep(off(), stepOf('cash_yield')))
  assert.deepEqual(burns.bars.slice(0, 2).map((b) => [b.to, b.go]), [[0, 1], [1, 1]], 'more cash out than in stands under zero, not at it')
  const ranks = spread(stepOf('monopoly'), [co('A', { sales_rank: 1 }), co('B', { sales_rank: 5 }), co('C', { sales_rank: 21 })], setStep(off(), 'monopoly', true, 5))
  assert.deepEqual(ranks.bars.filter((b) => b.stay + b.go).map((b) => [barWords(stepOf('monopoly'), b), b.stay, b.go]), [['#1', 1, 0], ['#5', 1, 0], ['Over #20', 0, 1]])
  // Every step's picture holds everyone who reaches it, and agrees with the funnel on who goes, at any level.
  const mixed = Array.from({ length: 60 }, (_, i) => co(`M${i}`, { return_pct: i % 7 ? i * 1.3 - 10 : null, sales_rank: i % 5 ? i : null, forward_pe: i % 9 ? i * 1.7 + 1 : null, loss_making: i % 9 === 0 && i % 2 === 0, pe_vs_peers_pct: i % 9 ? i * 4 - 90 : null, sales_growth_pct: i * 2.1 - 40, price_change_1y_pct: i * 5 - 90,
    market_cap_musd: i % 11 ? 1500 + i * i * 400 : null, gross_margin_pct: i * 2 - 8, institutions_own_pct: i * 1.9, insider_own_pct: i % 4 ? i : 0, sales_growth_5y_pct: i - 20, insider_trades: i % 5 ? { bought: i % 13, sold: i % 3 } : null, more: i % 6 ? { from: 'finviz' as const, at: '2026-12-30', values: { operating_margin: i - 12, profit_forecast: i * 2 - 25, debt: i % 5 ? i / 12 : 0, cash_yield: i / 3, dividend: i / 5, short: i % 5 ? i / 1.5 : 0, target: i * 2 - 30, below_high: i * 1.5 } } : null,
    order_book: i % 3 ? null : { now: 90 + i, prior: 100, end: '2026-09-30', url: 'https://www.sec.gov/' }, plant: { now: 70 + 2 * i, prior: 100, end: '2026-09-30', url: 'https://www.sec.gov/' } }))
  for (const step of STEPS.filter((x) => x.level)) for (const level of [step.level!.axis.from, step.usual, 17, step.level!.axis.to]) for (const turned of step.level!.either ? [false, true] : [false]) {
    const set = setStep(off(), step.id, true, readLevel(step, String(level))!); const settings = turned ? flipStep(set, step) : set
    const p = spread(step, mixed, settings); const total = (key: 'stay' | 'go') => p.bars.reduce((sum, b) => sum + b[key], 0)
    assert.equal(total('stay') + total('go') + p.losses + p.unknown, 60, `${step.id} holds everyone`); assert.equal(total('go') + p.losses, stage(runFunnel(mixed, groups, freshPicks(groups), settings), step.id).dropped, `${step.id} at ${level}`)
  }
}

// Settings kept by an older page: null was how it said "off".
assert.deepEqual(readSettings(null), freshSettings()); assert.deepEqual(readSettings({ levels: 'x' }), freshSettings())
{
  const read = readSettings({ levels: { moat: 25, scale: null, valuation: 'cheap', monopoly: 3, gone: 4 }, knownOnly: ['moat', 'gone'], aiProof: 1 })
  assert.equal(read.levels.moat, 25); assert.equal(read.levels.scale, 10); assert.equal(read.levels.valuation, 30); assert.ok(!('gone' in read.levels)); assert.deepEqual(read.knownOnly, ['moat']); assert.equal(read.aiProof, false)
  assert.deepEqual(read.off, ['peers', 'scale', 'orders', 'guidance', 'discovered', 'capacity', ...STEPS.filter((s) => s.group).map((s) => s.id)], 'off where it said so, and where it said nothing the start')
  const now = { ...setStep(setStep(freshSettings(), 'moat', false, 22), 'peers', true, -20), knownOnly: ['peers'] }
  assert.deepEqual(readSettings(JSON.parse(JSON.stringify(now))), now)
}

// Words.
assert.equal(signed(-7.26), '−7.3%'); assert.equal(signed(0), '0%'); assert.equal(money(1_500_000), '$1.5tn'); assert.equal(money(2300), '$2.3bn'); assert.equal(money(124_400), '$124bn')
assert.equal(levelWords(stepOf('valuation'), 22), '22× or less')
{
  const text = (c: ScreenCompany, id: StepId) => answersFor(c, freshSettings()).find((a) => a.id === id)!.text
  assert.equal(text(co('A', { sales_growth_pct: 12, sales_growth_5y_pct: 9 }), 'scale'), 'Latest quarter’s sales +12% on a year ago, +9% a year over five')
  assert.equal(text(co('A', { order_book: { now: 2.5e9, prior: 2e9, end: '2026-09-30', url: 'https://www.sec.gov/' } }), 'orders'), 'Contracted sales still to come, all years ahead: $2.5bn, +25% in a year (30 Sept 2026)')
  assert.equal(text(co('A', { plant: { now: 4.5e8, prior: 4.5e8, end: '2026-09-30', url: 'https://www.sec.gov/' } }), 'capacity'), 'Plant and equipment, net book value $450m, 0% in a year (30 Sept 2026)')
  assert.equal(text(co('A', { pe_vs_peers_pct: 0, peer_pe: 14 }), 'peers'), 'In line with its industry’s 14×')
  const orders = { now: 2.5e9, prior: 2e9, end: '2026-09-30', url: 'https://www.sec.gov/' }
  // An outage or somebody else's deal is no change in the order book: the headline stands apart and the answer is the filing's.
  const bare = answersFor(co('A', { order_book: orders }), freshSettings()).find((a) => a.id === 'orders')!
  const beside = answersFor(co('A', { order_book: orders, contracts: [news('negative')] }), freshSettings()).find((a) => a.id === 'orders')!
  assert.deepEqual({ ...beside, aside: undefined }, { ...bare, aside: undefined }); assert.equal(beside.news, undefined); assert.deepEqual(beside.aside, { label: 'Contract news, not part of the number', news: [news('negative')] })
  const only = answersFor(co('A', { capacity: [news('positive')] }), freshSettings()).find((a) => a.id === 'capacity')!
  assert.deepEqual([only.text, only.verdict, only.aside?.news.length], ['No number yet', 'unknown', 1], 'news is no number')
  assert.equal(text(co('A', { guidance: [news('positive'), news('negative')] }), 'guidance'), 'Latest news is mixed')
  const mixed = (c: ScreenCompany) => answersFor(c, freshSettings()).filter((a) => a.mixed).map((a) => a.label)
  assert.deepEqual([mixed(co('A', { order_book: orders, contracts: [news('negative')], guidance: [news('positive'), news('negative')] })), mixed(co('A', { order_book: orders, contracts: [news('positive')], guidance: [news('negative')] }))], [['Results and outlook news'], []])
  assert.ok(answersFor(co('A'), freshSettings()).every((a) => a.verdict === 'unknown' && a.text === (a.id === 'governance' ? 'No news could be matched to it' : 'No number yet')))
}

// Governance: news with nothing bad, no news, news of nobody certain, and news that is not clear are four answers. An
// archive that was not read, or that stopped, is none of them.
{
  const said = (c: ScreenCompany, id: StepId = 'governance', read: ScreenNewsRead = archive, settings = freshSettings()) => { const a = answersFor(c, settings, read).find((x) => x.id === id)!; return `${a.verdict}: ${a.text}` }
  assert.deepEqual([co('A', { red_flags: [], in_news: true }), co('A', { red_flags: [] }), co('A'), co('A', { in_news: true })].map((c) => said(c)),
    ['pass: No bad report on management or accounts in 90 days of news', 'unknown: No important news in 90 days', 'unknown: No news could be matched to it', 'unknown: A report does not say if it is good or bad for it'])
  assert.deepEqual((['reading', 'old', 'failed'] as const).map((state) => said(co('A'), 'governance', { ...archive, state })), ['unknown: News not read yet', 'unknown: No new report for two days, so the news says nothing', 'unknown: The news could not be read'])
  // A regulator that names a company a gatekeeper has not found its managers at fault. It stands beside the answer, and has a filter of its own.
  const gatekeeper = co('MSFT', { in_news: true, red_flags: [], legal: [news('negative', 'EU names cloud services gatekeepers')] })
  const calm = answersFor(gatekeeper, freshSettings(), archive).find((a) => a.id === 'governance')!
  assert.deepEqual([calm.verdict, calm.news, calm.aside], ['pass', undefined, { label: 'Lawsuits and regulators, not counted here', news: gatekeeper.legal }])
  const asked = addStep(freshSettings(), stepOf('legal'))
  assert.equal(said(gatekeeper, 'legal', archive, asked), 'fail: Bad report on lawsuits or regulators'); assert.equal(answersFor(gatekeeper, asked, archive).find((a) => a.id === 'governance')!.aside, undefined, 'said once')
  assert.deepEqual([stage(runFunnel([gatekeeper], groups, freshPicks(groups), freshSettings()), 'governance').dropped, stage(runFunnel([gatekeeper], groups, freshPicks(groups), asked), 'legal').dropped], [0, 1])
  assert.equal(said(co('BAD', { in_news: true, red_flags: [news('negative', 'Finance chief leaves over restated accounts')], legal: [] })), 'fail: Bad report on management or accounts')
}

// The tick on what AI undercuts: it counts who reaches the filter, and unticked it removes those the level would keep.
{
  const list = [co('KEEP', { return_pct: 30 }), co('HIT', { return_pct: 30, ai_undercut: true }), co('LOW', { return_pct: 3, ai_undercut: true }), co('GAP', { ai_undercut: true })]
  const ticked = setStep(off(), 'moat', true, 15); const unticked = { ...ticked, aiProof: true }
  const left = (s: Settings) => stage(runFunnel(list, groups, freshPicks(groups), s), 'moat').left
  assert.deepEqual(undercutHere(stepOf('moat'), list, ticked), { n: 3, removes: 2 }, 'LOW is under 15% and goes either way')
  assert.equal(left(ticked).length - left(unticked).length, 2); assert.equal(names(left(unticked)), 'KEEP'); assert.deepEqual(undercutHere(stepOf('moat'), list, unticked), { n: 3, removes: 2 }, 'the same count when it is unticked')
  const known = { ...ticked, knownOnly: ['moat'] }
  assert.deepEqual(undercutHere(stepOf('moat'), list, known), { n: 3, removes: 1 }); assert.equal(left(known).length - left({ ...known, aiProof: true }).length, 1)
}

// Every added number keeps its own day, and one that is too old for a price is not used.
{
  const settings = (['debt', 'cash_yield', 'below_high'] as const).reduce((s, id) => addStep(s, stepOf(id)), off())
  const vrt = co('VRT', { more: { from: 'finviz', at: '2026-12-30', values: { debt: 0.61, cash_yield: 4.4 }, old: { below_high: '2026-12-11' } } })
  const said = answersFor(vrt, settings).slice(-3).map((a) => [a.id, a.verdict, a.text, a.source])
  assert.deepEqual(said, [['cash_yield', 'pass', '4.4%', 'Finviz, read 30 Dec, period not given'], ['debt', 'pass', '0.61× · newest balance sheet', 'Finviz, read 30 Dec'], ['below_high', 'unknown', 'Too old to use', 'Finviz, read 11 Dec']])
  const mixed = co('MIX', { more: { from: 'finviz', at: '2026-12-28', values: { debt: 0.5, cash_yield: 5 }, read: { debt: '2026-12-30', cash_yield: '2026-12-28' } } })
  assert.deepEqual(answersFor(mixed, settings).slice(-3).map((a) => a.source), ['Finviz, read 28 Dec, period not given', 'Finviz, read 30 Dec', undefined]); assert.deepEqual([sourcesOf(stepOf('debt'), [vrt, mixed]), sourcesOf(stepOf('cash_yield'), [vrt, mixed]), sourcesOf(stepOf('moat'), [vrt])], [[{ from: 'finviz', n: 2, first: '2026-12-30', last: '2026-12-30' }], [{ from: 'finviz', n: 2, first: '2026-12-28', last: '2026-12-30' }], []])
  assert.deepEqual([tooOld(stepOf('below_high'), [vrt, mixed]), tooOld(stepOf('debt'), [vrt])], [{ n: 1, day: '2026-12-11' }, null])
  const closes = co('NEW', { more: { from: 'filing', by: { below_high: 'closes' }, at: '2026-09-30', values: { debt: 0.5, below_high: 31.4 }, read: { below_high: '2026-12-14' } } })
  const card = answersFor(closes, settings).find((a) => a.id === 'below_high')!; assert.deepEqual([card.verdict, card.text, card.source], ['pass', '31% · past 52 weeks', 'SEC prices, 14 Dec'], 'its own source beside the filing’s')
  const high = (list: ScreenCompany[]) => stage(runFunnel(list, groups, freshPicks(groups), settings), 'below_high')
  assert.deepEqual([high([vrt]).note, high([vrt, mixed]).note, high([mixed]).note], ['past 52 weeks · all too old to use', 'past 52 weeks · 1 too old to use', 'past 52 weeks'], 'the closed row says it too'); assert.equal(high([vrt]).unknown, 1)
}

// The SEC's files name a filing, not the report in it. Our server finds the report, for an old and a new form of the link.
assert.deepEqual(['https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/', 'https://www.sec.gov/Archives/edgar/data/789019/000119312526436133/0001193125-26-436133-index.htm', 'https://example.com/Archives/edgar/data/789019/000119312526436133/'].map(reportLink),
  ['/api/screener/filing/789019/0001193125-26-436133', '/api/screener/filing/789019/0001193125-26-436133', 'https://example.com/Archives/edgar/data/789019/000119312526436133/'])

// Equal on the filters: the larger company comes first.
assert.equal(names(sortCompanies([co('SMALL', { return_pct: 30, market_cap_musd: 3000 }), co('LARGE', { return_pct: 30, market_cap_musd: 90_000 })], off(), 'fits', true)), 'LARGE SMALL')

// The link to Google Finance, in the codes Google itself lists, and none on a guess.
assert.deepEqual([['CAT', 'NYSE'], ['BRK-B', 'NYSE'], ['NVDA', 'NASD'], ['META', 'NASDAQ'], ['IMO', 'AMEX'], ['BAJAJ-AUTO', 'NSE'], ['6501', 'TSE'], ['2317.TW', 'TWSE'], ['SU.PA', 'Euronext Paris'], ['BT-A.L', 'LSE'], ['ATCO-A.ST', 'Nasdaq Stockholm'], ['005930.KS', 'KRX'], ['247540.KQ', 'KOSDAQ']].map(([ticker, exchange]) => googleFinance({ ticker, exchange })!.split('/quote/')[1]),
  ['CAT:NYSE', 'BRK.B:NYSE', 'NVDA:NASDAQ', 'META:NASDAQ', 'IMO:NYSEAMERICAN', 'BAJAJ-AUTO:NSE', '6501:TYO', '2317:TPE', 'SU:EPA', 'BT.A:LON', 'ATCO-A:STO', '005930:KRX', '247540:KOSDAQ'])
assert.deepEqual([['LFTO', 'US'], ['RY', 'TSE'], ['DNB.OL', 'Oslo Bors'], ['X', null]].map(([ticker, exchange]) => googleFinance({ ticker: ticker!, exchange })), [null, null, null, null])

// What ties a company to the theme.
{
  const page: ScreenLink = { kind: 'page', says: 'It makes transformers for power grids.', gap: 'How much of its sales they are.', url: 'https://www.eaton.com/grid', publisher: 'Eaton', by: 'company', published: '2026-10-28', opened: '2026-12-30' }
  const list = [
    co('SAID', { groups: [0], links: { 0: { kind: 'named', says: 'Named for grid orders.', source_refs: ['x'], also: page } } }), co('PAGE', { groups: [0, 1], links: { 0: { kind: 'industry', industry: 'Steel' }, 1: page } }),
    co('PART', { groups: [2], links: { 2: { ...page, kind: 'part', by: 'press', published: null } } }), co('INDU', { groups: [0, 2], links: { 0: { kind: 'unchecked' }, 2: { kind: 'industry', industry: 'Copper' } } }), co('OPEN', { links: { 0: { kind: 'unchecked', industry: 'Steel' } } })]
  const fresh = freshPicks(groups)
  const kinds = (p: typeof fresh) => list.map((c) => linkNow(c, groups, p).kind)
  assert.deepEqual(kinds(fresh), ['named', 'industry', 'part', 'industry', 'unchecked'], 'the strongest link in what is ticked, not one from a row that is not')
  assert.deepEqual(kinds({ ...fresh, groups: [0, 1, 2] }), ['named', 'page', 'part', 'industry', 'unchecked'])
  assert.equal(linkNow(list[3], groups, { ...fresh, chain: 'direct' }).kind, 'unchecked', 'with the suppliers left out, what a supplier row says does not count')
  assert.equal(linkNow(list[1], groups, { ...fresh, groups: [3] }).kind, 'page', 'in no ticked row: the best it has')

  // The step stands right after the suppliers, starts with all of them in, and says how many nobody has checked.
  const run = (s: Settings) => { const stages = runFunnel(list, groups, fresh, s); const x = stage(stages, 'link'); return [stages.map((y) => y.id).indexOf('link'), names(x.left), x.setting, x.unknown, x.unknownOut] }
  assert.deepEqual(run(off()), [3, 'SAID PAGE PART INDU OPEN', 'All', 1, 0], 'nobody is dropped unasked')
  assert.deepEqual(run({ ...off(), linksOut: ['unchecked'] }), [3, 'SAID PAGE PART INDU', '4 of 5', 0, 1])
  assert.deepEqual(run({ ...off(), linksOut: ['industry', 'unchecked'] }), [3, 'SAID PART', '3 of 5', 0, 1])
  assert.deepEqual([readSettings({ ...freshSettings(), linksOut: ['unchecked', 'proof', 3] }).linksOut, readSettings({ levels: {} }).linksOut], [['unchecked'], []], 'kept, and settings from before it leave nobody out')

  // The words on the card.
  assert.deepEqual(Object.values(LINK_LABEL), ['Named by a source', 'Shown on a page', 'Partly shown', 'Whole industry', 'Not checked'])
  const shown = { text: 'It makes transformers for power grids.', url: page.url, gap: 'How much of its sales they are.', claim: 'Company’s own claim, Eaton, 28 Oct 2026' }
  assert.deepEqual(reasonFor(page), shown)
  assert.deepEqual(reasonFor(linkIn(list[0], 0), ['Capital Group', 'Citrini']), { text: 'Named by Capital Group, Citrini: Named for grid orders.', also: shown })
  assert.equal(reasonFor(linkIn(list[2], 2)).claim, 'Press, Eaton, no date on the page, opened 30 Dec 2026', 'the reader sees how old our look at it is')
  assert.equal(reasonFor({ ...page, by: 'filing' }).claim, 'Company filing, Eaton, 28 Oct 2026'); assert.equal(reasonFor({ ...page, by: 'official' }).claim, 'Official, Eaton, 28 Oct 2026')
  assert.deepEqual(reasonFor({ kind: 'industry', industry: 'Airlines', condition: 'debt to equity of 2 or more' }), { text: 'In this theme because its whole industry is: Airlines, for companies with debt to equity of 2 or more. Not checked one by one.' })
  assert.deepEqual([reasonFor({ kind: 'unchecked' }), reasonFor({ kind: 'unchecked', industry: 'Steel' })], [{ text: 'Nobody has checked this one yet.' }, { text: 'Nobody has checked this one yet. It is here through its industry: Steel.' }])

  // An older engine sends none: no step and no column. A newer one may use words this page does not have: never a check.
  assert.ok(!hasLinks([co('A')]) && !runFunnel([co('A')], groups, fresh, { ...off(), linksOut: ['unchecked'] }).some((s) => s.id === 'link'))
  const odd = co('ODD', { links: { 0: { kind: 'proof', says: 'x' } } as unknown as ScreenCompany['links'] })
  assert.ok(!hasLinks([odd]) && hasLinks([odd, list[4]])); assert.equal(linkNow(odd, groups, fresh).kind, 'unchecked')
  assert.deepEqual([null, 'x', [], { kind: 'page', says: 3, url: 'javascript:alert(1)', by: 'us', published: 5, also: 'x', source_refs: [1, 'a'] }].map(readLink), [null, null, null, { kind: 'page', source_refs: ['a'] }], 'an address that is no web page never becomes a link')
  for (const links of [undefined, null, 'x', 4, [], { 0: null }, { 0: { kind: 'proof' } }, { 99: page }]) {
    const c = co('A', { links: links as ScreenCompany['links'] })
    assert.ok(isThemeScreenRead({ state: 'ok', theme_id: 't', groups, companies: [c], scope: { total: 1, home: [], oldest: null, newest: null }, filings_end: null, news: archive, undercut_by: [] }), JSON.stringify(links))
    assert.equal(linkNow(c, groups, fresh).kind, 'unchecked'); assert.ok(runFunnel([c], groups, fresh, off()).length)
  }

  const csv = toCsv(list, groups, off(), fresh).split('\r\n').map((line) => line.split(','))
  assert.deepEqual(csv.map((r) => r.slice(5, 7)), [['Link to the theme', 'Evidence link'], ['Named by a source', page.url], ['Whole industry', ''], ['Partly shown', page.url], ['Whole industry', ''], ['Not checked', '']])
  assert.ok(!toCsv([co('A')], groups, off()).includes('Link to the theme'))
}

// The spreadsheet.
{
  const csv = toCsv([co('A', { name: '=HYPERLINK("x")', loss_making: true, price_change_1y_pct: -12 }), co('B', { name: 'Black, Decker' })], groups, freshSettings()).split('\r\n')
  assert.equal(csv.length, 3); assert.ok(csv[1].startsWith(`"'=HYPERLINK(""x"")",A,`)); assert.ok(csv[1].includes(',Loss,') && csv[1].includes(',-12,')); assert.ok(csv[2].startsWith('"Black, Decker",B,'))
}
// What is only known between two bounds is an answer where the level lies outside them, and not known where it lies between.
{
  const list = [co('FIRST', { sales_rank: 2, industry_size: 9 }), co('IN', { sales_place: [1, 4], industry_size: 9, sources: { sales: { from: 'filing', at: '2026-10-31' } }, filing: { end: '2026-10-31', url: 'https://example.com/f' } }), co('OPEN', { sales_place: [4, 7], industry_size: 9 }), co('OUT', { sales_place: [6, 9], industry_size: 9 }), co('GAP')]
  const s = setStep(off(), 'monopoly', true, 5); const verdicts = (id: StepId, settings: Settings) => list.map((c) => verdictOf(stepOf(id), c, settings))
  assert.deepEqual(verdicts('monopoly', s), ['pass', 'pass', 'unknown', 'fail', 'unknown']); assert.deepEqual(verdicts('monopoly', setStep(s, 'monopoly', true, 7)), ['pass', 'pass', 'pass', 'unknown', 'unknown'])
  assert.deepEqual(list.map((c) => stepOf('monopoly').show(c)), ['#2', '#1–4', '#4–7', '#6–9', null])
  const rank = spread(stepOf('monopoly'), list, s); assert.equal(rank.unknown, 2); assert.deepEqual(rank.bars.flatMap((b) => (b.stay || b.go ? [[b.to, b.stay, b.go]] : [])), [[1, 1, 0], [2, 1, 0], [6, 0, 1]])
  assert.equal(names(sortCompanies(list, s, 'monopoly', false)), 'IN FIRST OPEN OUT GAP')
  const card = (c: ScreenCompany, id: StepId, settings: Settings) => answersFor(c, settings).find((a) => a.id === id)!
  assert.equal(card(list[1], 'monopoly', s).text, 'Between #1 and #4 of 9 by sales (to 31 Oct 2026): 3 of the others have no sales figure')

  const filing = { end: '2026-10-31', url: 'https://example.com/f' }; const t = setStep(off(), 'moat', true, 15); const moat = stepOf('moat')
  const low = co('LOW', { return_most: 8.2, filing }); const high = co('HIGH', { return_most: 31, filing }); const loss = co('LOSS', { return_most: 0, filing })
  assert.deepEqual([low, high, loss].map((c) => [verdictOf(moat, c, t), moat.show(c)]), [['fail', '≤ 8.2%'], ['unknown', '≤ 31%'], ['fail', '< 0%']], 'debt can only lower it, so a high one proves nothing')
  assert.deepEqual([card(low, 'moat', t).text, card(loss, 'moat', t).text, card(low, 'moat', t).links], ['At most 8.2% (to 31 Oct 2026): its filing does not show its long-term debt, which can only lower the return', 'Below 0%, after a loss (to 31 Oct 2026): its filing does not show its long-term debt, which can only lower the return', [{ url: filing.url, label: 'Filing' }]])
  assert.deepEqual(sourcesOf(moat, [low, high]), [{ from: 'filing', n: 2, first: '2026-10-31', last: '2026-10-31' }])
}

// Accounts that are too old: nothing is worked out from them, and the step and the card say so.
{
  const old = co('OLD', { old_filing: { end: '2025-12-31', url: 'https://example.com/old' } }); const older = co('OLDER', { old_filing: { end: '2025-09-30', url: 'https://example.com/old' } })
  const s = setStep(off(), 'moat', true); const moat = stage(runFunnel([old, older, co('NEW', { return_pct: 20 })], groups, freshPicks(groups), s), 'moat')
  assert.deepEqual([moat.note, moat.unknown], ['Moat · past 12 months', 2]); assert.deepEqual(tooOld(stepOf('moat'), [old, older]), { n: 2, day: '2025-09-30', accounts: true })
  const answer = (id: StepId) => answersFor(old, s).find((a) => a.id === id)!
  assert.deepEqual([answer('moat').text, answer('moat').links], ['Too old to use: accounts to 31 Dec 2025', [{ url: 'https://example.com/old', label: 'Filing' }]]); assert.equal(answer('orders').text, 'No number yet', 'the order book has a day of its own')
  assert.equal(tooOld(stepOf('discovered'), [old]), null, 'a share price is no part of the accounts')
}

// The stretch of time a number is about: a company that files once a year has a year of accounts, never the past twelve months.
{
  const filed = (ticker: string, from: 'filing' | 'annual' | 'twse', yearly?: true) => co(ticker, { return_pct: 20, sales_growth_pct: 12, gross_margin_pct: 40, more: { from, at: '2025-12-31', values: { operating_margin: 9 } }, sources: { return: { from, at: '2025-12-31' }, growth: { from, at: '2025-12-31' }, margin: { from, at: '2025-12-31' } }, filing: from === 'twse' ? null : { end: '2025-12-31', url: 'https://example.com/f', ...(yearly ? { yearly } : {}) } })
  const s = addStep(addStep(setStep(setStep(off(), 'moat', true), 'scale', true), stepOf('gross')), stepOf('operating_margin'))
  const note = (id: StepId, ...list: ScreenCompany[]) => stage(runFunnel(list, groups, freshPicks(groups), s), id).note
  const [us, abroad, france, taiwan] = [filed('US', 'filing'), filed('ABROAD', 'filing', true), filed('FR', 'annual'), filed('TW', 'twse')]
  assert.deepEqual([note('moat', us), note('moat', us, abroad), note('moat', us, france)], ['Moat · past 12 months', 'Moat · past 12 months or last full year', 'Moat · past 12 months or last full year'])
  assert.deepEqual([note('scale', us, abroad), note('scale', us, france), note('scale', us, taiwan), note('scale', us, france, taiwan)], ['Scale · latest quarter on a year ago', 'Scale · latest quarter or year on a year ago', 'Scale · latest quarter or year on a year ago', 'Scale · latest quarter or year on a year ago'])
  const said = (c: ScreenCompany) => ['moat', 'gross', 'operating_margin'].map((id) => answersFor(c, s).find((a) => a.id === id)!.text)
  assert.deepEqual(said(abroad), ['20% return on capital (year to 31 Dec 2025), 40% gross margin', '40% (year to 31 Dec 2025)', '9% · year to 31 Dec 2025'])
  assert.deepEqual(said(us), ['20% return on capital (to 31 Dec 2025), 40% gross margin', '40% · past 12 months (to 31 Dec 2025)', '9% · past 12 months'])
}

// A company in two rows leaves only when both are unticked. And of two that fit as well, the better evidenced comes first.
{
  const two = [co('BOTH', { groups: [0, 1], market_cap_musd: 9000 }), co('ONE', { groups: [0] }), co('TWO', { groups: [1], industry: 'Steel' })]; const picks = { groups: [1], out: {}, chain: 'all' as const }
  assert.deepEqual([keptElsewhere(two, groups, picks, 0), keptElsewhere(two, groups, picks, 0, 'Copper'), keptElsewhere(two, groups, picks, 0, 'Steel'), keptElsewhere(two, groups, picks, 1)], [1, 1, 0, 0], 'what is ticked is not "still in"')
  assert.equal(keptElsewhere([co('WIRE', { groups: [0, 2] })], groups, { groups: [2], out: {}, chain: 'direct' }, 0), 0, 'suppliers that are left out keep nobody in')
  const stages = runFunnel([co('GOOD', { return_pct: 30 }), co('LOW', { return_pct: 2 }), co('LOSER', { groups: [1] })], groups, freshPicks(groups), setStep(off(), 'moat', true)); assert.deepEqual(stages[0].left.map((c) => removedBy(stages, c)?.label ?? null), [null, 'Return on capital', 'Sector'])
  const kinds = { BOTH: 'unchecked', ONE: 'named', TWO: 'part' } as Record<string, LinkKind>; const tie = (c: ScreenCompany) => kinds[c.ticker]
  assert.equal(names(sortCompanies(two, off(), 'fits', true, tie)), 'ONE TWO BOTH'); assert.equal(names(sortCompanies(two, off(), 'fits', true)), 'BOTH ONE TWO', 'without links the larger one first')
  assert.equal(names(sortCompanies(two, off(), 'link', true, tie)), 'ONE TWO BOTH'); assert.equal(names(sortCompanies(two, off(), 'link', false, tie)), 'BOTH TWO ONE')
  assert.equal(names(sortCompanies([co('FIT', { return_pct: 30 }), two[1]], off(), 'fits', true, (c) => (c.ticker === 'FIT' ? 'unchecked' : 'named'))), 'FIT ONE', 'a link never goes before a better fit')
}

console.log('themeScreen: funnel counts, honest gaps, suppliers, scores, settings, spreadsheet')
