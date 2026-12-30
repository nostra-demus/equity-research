// The funnel behind the Screening panel. What it holds, and why each part can fail:
//   - a company is dropped only by a number that fails; no number keeps it, unless the reader asks otherwise;
//   - each step counts from the one before it, and the counts add up;
//   - the sector and supplier steps pick groups, and a supplier is never lost at the sector step;
//   - the score never flatters: unknown points are not passes, and are not counted as answers;
//   - settings from an older page keep only what still means something;
//   - the spreadsheet cannot carry a formula.
import assert from 'node:assert/strict'
import type { ScreenCompany, ScreenGroup } from '../../../shared/theme-screen'
import { STEPS, answersFor, freshPicks, freshSettings, growth, levelWords, money, readSettings, runFunnel, scorecard, signed, sortCompanies, toCsv, type Settings } from './themeScreen'

const co = (ticker: string, extra: Partial<ScreenCompany> = {}): ScreenCompany => ({
  ticker, name: `${ticker} Inc`, industry: 'Copper', country: 'USA', groups: [0], named: false, covered: true, market_cap_musd: 5000, return_pct: null, return_basis: 'capital', gross_margin_pct: null,
  sales_rank: null, sales_share_pct: null, industry_size: null, forward_pe: null, loss_making: false, pe_vs_peers_pct: null, peer_pe: null, sales_growth_pct: null, sales_growth_5y_pct: null, order_book: null, plant: null,
  insider_own_pct: null, insider_change_pct: null, institutions_own_pct: null, price_change_1y_pct: null, ai_undercut: false, contracts: null, guidance: null, red_flags: null, capacity: null, ...extra })
const groups: ScreenGroup[] = [
  { side: 'beneficiary', sector: 'Industrials', label: 'Grid makers', industries: ['A'] }, { side: 'harmed', sector: 'Materials', label: 'Power users', industries: ['B'] },
  { side: 'supplier', sector: null, label: 'Copper', feeds: 'grid makers', industries: ['C'] }, { side: 'beneficiary', sector: 'Industrials', label: 'Start-ups', industries: [], none_listed: 'Private' }]
const off = (): Settings => ({ levels: Object.fromEntries(STEPS.map((s) => [s.id, null])), knownOnly: [], aiProof: false })
const names = (list: ScreenCompany[]) => list.map((c) => c.ticker).join(' ')
const stage = (stages: ReturnType<typeof runFunnel>, id: string) => stages.find((s) => s.id === id)!
const news = (direction: 'positive' | 'negative' | 'mixed', headline = 'x') => ({ headline, url: 'https://example.com/a', source: 'Reuters', reported_at: '2026-12-01T00:00:00Z', direction })

// The steps are his points: 13 first, then 1 to 12 in order, with point 2 left to the panel.
const all = runFunnel([co('A')], groups, freshPicks(groups), freshSettings())
assert.deepEqual(all.map((s) => s.point), [null, 13, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])

// Dropped by a number, never by a gap.
{
  const list = [co('HI', { return_pct: 30 }), co('LO', { return_pct: 5 }), co('GAP')]
  const s: Settings = { ...off(), levels: { ...off().levels, moat: 15 } }
  const moat = stage(runFunnel(list, groups, freshPicks(groups), s), 'moat')
  assert.equal(names(moat.left), 'HI GAP'); assert.equal(moat.dropped, 1); assert.equal(moat.unknown, 1); assert.equal(moat.setting, '15%+')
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
  assert.equal(names(stage(run({ ...picks, chain: 'direct' }), 'suppliers').left), 'MAKER')
  assert.equal(names(stage(run({ ...picks, chain: 'suppliers' }), 'suppliers').left), 'WIRE BOTH')
  assert.equal(names(stage(run({ groups: [0, 1], chain: 'all' }), 'suppliers').left), 'MAKER USER BOTH', 'a supplier group switched off')
  assert.equal(stage(runFunnel(list.slice(0, 2), groups.slice(0, 2), { groups: [0], chain: 'all' }, off()), 'suppliers').setting, null, 'a theme with no supplier group has nothing to choose')
  assert.equal(names(stage(runFunnel(list.slice(0, 2), groups.slice(0, 2), { groups: [0], chain: 'suppliers' }, off()), 'suppliers').left), 'MAKER', 'a kept "only suppliers" drops nobody once the supplier groups are gone')
}

// Every test at its edge, in the direction it reads.
{
  const verdict = (id: string, c: ScreenCompany, level: number) => STEPS.find((s) => s.id === id)!.test(c, level)
  const filing = (now: number, prior: number) => ({ now, prior, end: '2026-09-30', url: 'https://www.sec.gov/' })
  assert.equal(verdict('moat', co('A', { return_pct: 15 }), 15), 'pass')
  assert.equal(verdict('monopoly', co('A', { sales_rank: 5 }), 5), 'pass'); assert.equal(verdict('monopoly', co('A', { sales_rank: 6 }), 5), 'fail')
  assert.equal(verdict('valuation', co('A', { forward_pe: 31 }), 30), 'fail'); assert.equal(verdict('valuation', co('A', { loss_making: true }), 30), 'fail', 'a loss is not a missing number'); assert.equal(verdict('valuation', co('A'), 30), 'unknown')
  assert.equal(verdict('peers', co('A', { pe_vs_peers_pct: -21 }), -20), 'pass'); assert.equal(verdict('peers', co('A', { pe_vs_peers_pct: 3 }), 0), 'fail')
  assert.equal(growth(filing(150, 100)), 50); assert.equal(verdict('orders', co('A', { order_book: filing(100, 100) }), 0), 'fail', 'flat is not growing'); assert.equal(verdict('orders', co('A', { order_book: filing(101, 100) }), 0), 'pass')
  assert.equal(verdict('governance', co('A', { red_flags: [] }), 0), 'pass'); assert.equal(verdict('governance', co('A', { red_flags: [news('negative')] }), 0), 'fail'); assert.equal(verdict('governance', co('A'), 0), 'unknown')
  assert.equal(verdict('guidance', co('A', { guidance: [news('mixed'), news('negative'), news('positive')] }), 0), 'fail', 'the newest report that takes a side decides'); assert.equal(verdict('guidance', co('A', { guidance: [] }), 0), 'unknown')
  assert.equal(verdict('discovered', co('A', { price_change_1y_pct: 80 }), 50), 'fail'); assert.equal(verdict('capacity', co('A', { plant: filing(110, 100) }), 10), 'pass')
}

// The AI half of point 1 works with the return test on or off.
{
  const list = [co('SAFE', { return_pct: 20 }), co('COPY', { return_pct: 40, ai_undercut: true })]
  // Whoever that choice drops fails Moat on the card and in the marks too, and passes there again without it.
  const strict = { levels: { ...off().levels, moat: 15 }, knownOnly: [], aiProof: true }
  assert.equal(scorecard(list[1], strict).marks[0].verdict, 'fail'); assert.equal(answersFor(list[1], strict)[0].verdict, 'fail'); assert.equal(scorecard(list[0], strict).marks[0].verdict, 'pass')
  assert.equal(scorecard(list[1], { ...strict, aiProof: false }).marks[0].verdict, 'pass')
  for (const moat of [15, null]) {
    const m = stage(runFunnel(list, groups, freshPicks(groups), { levels: { ...off().levels, moat }, knownOnly: [], aiProof: true }), 'moat')
    assert.equal(names(m.left), 'SAFE'); assert.ok(m.setting!.includes('AI-proof'))
  }
}

// Score and order.
{
  const strong = co('S', { return_pct: 30, forward_pe: 12, sales_growth_pct: 20, market_cap_musd: 1 }); const thin = co('T', { return_pct: 30, market_cap_musd: 900_000 })
  assert.deepEqual([scorecard(strong, off()).passed, scorecard(strong, off()).known], [3, 3], 'a step that is off is still judged, at its usual level')
  assert.deepEqual([scorecard(thin, off()).passed, scorecard(thin, off()).known], [1, 1])
  assert.equal(scorecard(strong, { ...off(), levels: { ...off().levels, moat: 40 } }).passed, 2, 'and at the reader’s own level once it is set')
  assert.equal(names(sortCompanies([thin, strong], off(), 'fits', true)), 'S T', 'one known point must not outrank three')
  assert.equal(names(sortCompanies([co('N'), co('B', { forward_pe: 9 }), co('L', { loss_making: true }), co('A', { forward_pe: 4 })], off(), 'valuation', false)), 'A B L N', 'cheapest first, then losses, then no number')
  assert.equal(names(sortCompanies([co('N'), co('B', { forward_pe: 9 }), co('A', { forward_pe: 4 })], off(), 'valuation', true)), 'B A N', 'no number is last in either direction')
}

// Settings kept by an older page.
assert.deepEqual(readSettings(null), freshSettings()); assert.deepEqual(readSettings({ levels: 'x' }), freshSettings())
{
  const read = readSettings({ levels: { moat: 25, scale: null, valuation: 'cheap', gone: 4 }, knownOnly: ['moat', 'gone'], aiProof: 1 })
  assert.equal(read.levels.moat, 25); assert.equal(read.levels.scale, null); assert.equal(read.levels.valuation, 30); assert.ok(!('gone' in read.levels)); assert.deepEqual(read.knownOnly, ['moat']); assert.equal(read.aiProof, false)
}

// Words.
assert.equal(signed(-7.26), '−7.3%'); assert.equal(signed(0), '0%'); assert.equal(money(1_500_000), '$1.5tn'); assert.equal(money(2300), '$2.3bn'); assert.equal(money(124_400), '$124bn')
assert.equal(levelWords(STEPS.find((s) => s.id === 'valuation')!, 22), 'Under 22×')
{
  const text = (c: ScreenCompany, point: number) => answersFor(c, freshSettings()).find((a) => a.point === point)!.text
  assert.equal(text(co('A', { sales_growth_pct: 12, sales_growth_5y_pct: 9 }), 6), 'Latest quarter’s sales +12% on a year ago, +9% a year over five')
  assert.equal(text(co('A', { order_book: { now: 2.5e9, prior: 2e9, end: '2026-09-30', url: 'https://www.sec.gov/' } }), 8), 'Signed orders $2.5bn, +25% in a year (30 Sept 2026)')
  assert.equal(text(co('A', { plant: { now: 4.5e8, prior: 4.5e8, end: '2026-09-30', url: 'https://www.sec.gov/' } }), 12), 'Plant and equipment $450m, 0% in a year (30 Sept 2026)')
  assert.equal(text(co('A', { pe_vs_peers_pct: 0, peer_pe: 14 }), 5), 'In line with its industry’s 14×')
  assert.ok(answersFor(co('A'), freshSettings()).every((a) => a.verdict === 'unknown' && a.text === 'No number yet'))
}

// The spreadsheet.
{
  const csv = toCsv([co('A', { name: '=HYPERLINK("x")', loss_making: true, price_change_1y_pct: -12 }), co('B', { name: 'Black, Decker' })], groups, freshSettings()).split('\r\n')
  assert.equal(csv.length, 3); assert.ok(csv[1].startsWith(`"'=HYPERLINK(""x"")",A,`)); assert.ok(csv[1].includes(',Loss,') && csv[1].includes(',-12,')); assert.ok(csv[2].startsWith('"Black, Decker",B,'))
}
console.log('themeScreen: funnel counts, honest gaps, suppliers, scores, settings, spreadsheet')
