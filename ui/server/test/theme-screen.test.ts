// The company screen of a theme (theme-screen.ts): which companies are in it, and the measured facts beside them.
//
// What this proves, and why each part can fail:
//   1. membership follows the map: whole industries, named companies, narrowed rows, supplier groups;
//   2. a number that is missing stays missing (null) and is never a zero, and a loss is an answer of its own;
//   3. rank, share and the peers' middle P/E are taken over companies, not share classes;
//   4. a reused ticker never brings in another company, and a source's named company is kept without numbers;
//   5. a number comes from the company's own filing first, Finviz fills in, and where they differ both are told;
//   6. every company says what ties it to each of its rows, the strongest first, and nobody is called checked who was not;
//   7. the route says loading / unmapped / invalid / ok honestly, and is closed where no manifest declares it.
// Run: npx tsx test/theme-screen.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EUROPE, europeCompanies } from '../src/europe-facts'
import type { InDollars } from '../src/fed-rates'
import type { Listed, SourceStatus } from '../src/source-store'
import { isSourceStatusRow } from '../../shared/source-status'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { buildThemeScreen, companyFacts, parseScreenMap, registerThemeScreen, sameCompany, undercutBy, undercutTickers, type HomeCompany, type ScreenMap, type ScreenRow, type ScreenUniverse } from '../src/theme-screen'
import { isThemeScreenRead } from '../../shared/theme-screen'
import type { ModelEvent, ModelRow } from '../../shared/universe-model'
import { identityOnly } from '../../shared/finviz-data'
import type { InvestorTheme } from '../../shared/theme-board'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const AT = '2026-12-30T05:00:00.000Z'
type Numbers = Record<string, number | null>
const company = (ticker: string, name: string, industry: string, numbers: Numbers = {}, more: { sector?: string; country?: string; signals?: unknown; bad?: ModelEvent[]; outlook?: ModelEvent[]; exchange?: string; index?: string } = {}): ScreenRow => ({
  ticker, company: name, price: 10, currency: 'USD', retrieved_at: AT, signals: (more.signals === undefined ? {} : more.signals) as ModelRow['signals'],
  window: more.signals === null ? null : {
    outlook: more.outlook ?? [], governance: filed(more.signals, 'governance'), legal: more.bad ? { bad: more.bad, unclear: false } : filed(more.signals, 'legal') },
  finviz: { overview: { source_url: 'https://finviz.com/', retrieved_at: AT, text: { industry, sector: more.sector ?? 'Technology', country: more.country ?? 'USA', exchange: more.exchange ?? 'NYSE', ...(more.index ? { index: more.index } : {}) }, numbers: { averageVolume: 1, ...numbers } } },
})
/** What the archive reader files as bad reports of one kind, when the window holds no more than the signals do. */
const filed = (signals: any, kind: 'governance' | 'legal') => { const all: ModelEvent[] = signals?.[kind] ?? []
  return { bad: all.filter((e) => e.direction === 'negative').sort((a, b) => b.reported_at.localeCompare(a.reported_at)), unclear: all.some((e) => e.direction === 'unknown' || e.direction === 'mixed') } }
const news = (headline: string, direction: string, day = '2026-12-20') => ({ id: headline, headline, url: `https://example.com/${encodeURIComponent(headline)}`, source: 'Reuters', reported_at: `${day}T00:00:00.000Z`, direction, source_tier: 'A' }) as unknown as ModelEvent
const theme = (extra: Partial<InvestorTheme> = {}): InvestorTheme => ({
  theme_id: 'grid', title: 'Grid', sectors: [
    { side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers' },
    { side: 'harmed', sector: 'Materials', sub_sector: 'Power users' },
    { side: 'beneficiary', sector: 'Industrials', sub_sector: 'Start-ups' },
  ], ...extra, companies: (extra.companies ?? []).map((c) => ({ note: 'A source says why.', source_refs: ['a-source'], ...c })) } as unknown as InvestorTheme)
const map = (rows: object[], suppliers: object[] = []): ScreenMap => {
  const parsed = parseScreenMap({ schema_version: 'theme-screen-map/v1', as_of: '2026-12-30', themes: [{ theme_id: 'grid', rows, suppliers }] })
  assert.ok(parsed.ok, JSON.stringify(parsed)); return parsed.map
}
const tickers = (built: ReturnType<typeof buildThemeScreen>, group: number) => built!.companies.filter((c) => c.groups.includes(group)).map((c) => c.ticker).sort()

{ // 1. Membership.
  const facts = companyFacts([
    company('ETN', 'Eaton Corp plc', 'Electrical Equipment & Parts', {}, { index: 'S&P 500' }), company('ABBN', 'Abb Ltd', 'Electrical Equipment & Parts', {}, { country: 'Switzerland' }),
    company('AA', 'Alcoa Corp', 'Aluminum', { debtEq: 1.4 }), company('KALU', 'Kaiser Aluminum', 'Aluminum', { debtEq: 0.2 }), company('CENX', 'Century Aluminum', 'Aluminum'),
    company('FCX', 'Freeport-McMoRan Inc', 'Copper'), company('MSFT', 'Microsoft Corporation', 'Software - Infrastructure'),
  ], null)
  const m = map([
    { side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Electrical Equipment & Parts'], where: { countries: ['USA'] }, companies: [{ ticker: 'MSFT', name: 'Microsoft' }] },
    { side: 'harmed', sub_sector: 'Power users', industries: ['Aluminum'], where: { min_debt_to_equity: 1 } },
    { side: 'beneficiary', sub_sector: 'Start-ups', none_listed: 'Private companies' },
  ], [{ label: 'Copper', feeds: 'grid makers', companies: [{ ticker: 'FCX', name: 'Freeport' }] }])
  const built = buildThemeScreen(theme(), m, facts)
  assert.deepEqual(tickers(built, 0), ['ETN', 'MSFT'], 'an industry narrowed by country, plus a named company')
  assert.deepEqual(['ETN', 'AA'].map((t) => built!.companies.find((c) => c.ticker === t)!.american), [true, undefined], 'Eaton: a seat in Ireland, run from the US')
  assert.deepEqual(tickers(built, 1), ['AA'], 'a company whose debt is unknown is not taken for an indebted one')
  assert.deepEqual(tickers(built, 2), [])
  assert.equal(built!.groups[2].none_listed, 'Private companies')
  assert.deepEqual(built!.groups[3], { side: 'supplier', sector: null, label: 'Copper', feeds: 'grid makers', industries: [] })
  assert.deepEqual(tickers(built, 3), ['FCX'])
  assert.equal(buildThemeScreen(theme({ theme_id: 'other' }), m, facts), null, 'a theme nobody mapped has no screen')
  const partial = buildThemeScreen(theme(), map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Copper'] }]), facts)
  assert.equal(partial!.groups[1].none_listed, 'Companies not mapped yet', 'a row the map misses must not read as a row with no listed company')
}

{ // 2. Missing is missing; a loss is a loss; a bank is measured on equity; a property trust has no P/E.
  const facts = companyFacts([
    company('AAA', 'Alpha Inc', 'Semiconductors', { roi: 22, roe: 40, forwardPE: 18.44, salesQoQ: 12, eps: 2 }),
    company('LOS', 'Loser Inc', 'Semiconductors', { eps: -3, forwardPE: null }), company('DIP', 'Dipping Inc', 'Semiconductors', { eps: 2, forwardPE: -14 }), company('FCL', 'Forecast Loss Inc', 'Semiconductors', { forwardPE: -14 }), company('TRN', 'Turning Inc', 'Semiconductors', { eps: -3, forwardPE: 25 }), company('UNK', 'Unknown Inc', 'Semiconductors', {}, { signals: null }),
    company('JPM', 'JPMorgan', 'Banks - Diversified', { roi: 3, roe: 16 }, { sector: 'Financial' }), company('PLD', 'Prologis', 'REIT - Industrial', { forwardPE: 44, eps: 3 }),
    company('NEW', 'News Inc', 'Semiconductors', {}, { signals: { results: [news('Results up', 'positive', '2026-11-01')], guidance: [news('Outlook cut', 'negative', '2026-12-01')], legal: [news('Sued', 'negative'), news('Case closed', 'positive')], governance: [news('CFO leaves', 'negative', '2026-12-22')] } }),
    company('DIM', 'Dim Inc', 'Semiconductors', {}, { signals: { legal: [news('Court date set', 'unknown')] } }), company('DIR', 'Dire Inc', 'Semiconductors', {}, { signals: { legal: [news('Court date set', 'unknown'), news('Fined', 'negative')] } }),
  ], { version: 2, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { order_book: { now: 120, prior: 100, end: '2026-09-30', url: 'https://www.sec.gov/x' } } } })
  const get = (t: string) => facts.get(t)!
  assert.equal(get('AAA').return_pct, 22); assert.equal(get('AAA').return_basis, 'capital'); assert.equal(get('AAA').loss_making, false); assert.equal(get('AAA').order_book!.now, 120)
  assert.equal(get('LOS').forward_pe, null); assert.equal(get('LOS').loss_making, true)
  assert.deepEqual(['DIP', 'FCL', 'TRN'].map((t) => [get(t).forward_pe, get(t).loss_making]), [[null, true], [null, true], [25, false]], 'the forecast decides before last year does')
  assert.deepEqual([get('UNK').return_pct, get('UNK').forward_pe, get('UNK').sales_growth_pct, get('UNK').loss_making, get('UNK').red_flags, get('UNK').guidance], [null, null, null, false, null, null])
  assert.equal(get('JPM').return_pct, 16); assert.equal(get('JPM').return_basis, 'equity')
  assert.equal(get('PLD').forward_pe, null); assert.equal(get('PLD').loss_making, false)
  assert.deepEqual([get('NEW').red_flags, get('NEW').legal].map((list) => list!.map((n) => n.headline)), [['CFO leaves'], ['Sued']], 'only bad news counts, and a lawsuit is not a report on its management')
  assert.deepEqual(get('NEW').guidance!.map((n) => n.headline), ['Outlook cut', 'Results up'])
  assert.deepEqual([get('DIM').legal, get('DIM').red_flags], [null, []], 'a report whose direction nobody read is not a clean record, for its own kind only')
  assert.deepEqual(get('DIR').legal!.map((n) => n.headline), ['Fined'])
  assert.deepEqual([get('AAA').red_flags, get('AAA').legal], [[], []], 'news that was read and holds nothing is an answer')
  const old = companyFacts([company('OLD', 'Old Flag Inc', 'Semiconductors', {}, { signals: { legal: ['a', 'b', 'c'].map((h) => news(h, 'neutral')) }, bad: [news('Fined in October', 'negative', '2026-10-05')] })], null)
  assert.deepEqual(old.get('OLD')!.legal!.map((n) => n.headline), ['Fined in October'], 'three newer reports never hide an older bad one')
}

{ // 2b. The numbers for the filters a reader can add, and whether there is any news on a company at all.
  const rows = [
    company('ADD', 'Added Inc', 'Semiconductors', { operMargin: 21.34, epsYoY1: 18, debtEq: 0.456, PFCF: 25, dividendYield: 1.2, shortInterestShare: 3.1, price: 10, targetPrice: 12, high52w: -8.4 }),
    company('RED', 'Red Inc', 'Semiconductors', { debtEq: -2, PFCF: -9, high52w: 0.3 }, { signals: { contracts: [news('Order won', 'positive')] } }),
    company('BNK', 'Bank Inc', 'Banks - Diversified', { debtEq: 3, PFCF: 12, dividendYield: 4 }, { sector: 'Financial', signals: null }), company('NIL', 'Nil Inc', 'Semiconductors')]
  const facts = companyFacts(rows, null, Date.parse(AT) + 3_600_000)
  assert.deepEqual(facts.get('ADD')!.more, { from: 'finviz', at: AT.slice(0, 10), values: { operating_margin: 21.3, profit_forecast: 18, dividend: 1.2, short: 3.1, debt: 0.46, cash_yield: 4, target: 20, below_high: 8.4 } })
  assert.deepEqual(facts.get('RED')!.more!.values, { below_high: 0 }, 'debt against equity below zero says nothing, and cash that goes out is no yield')
  assert.deepEqual(facts.get('BNK')!.more!.values, { dividend: 4 }, 'a bank has neither a debt nor a cash flow to test')
  assert.equal(facts.get('NIL')!.more, null)
  // Each table of the provider is read at its own time, so each number has its own day. How far a share stands under its
  // high is worthless after two days: it is left out, and the day it was read on is told.
  const tables = company('VRT', 'Vertiv Holdings Co', 'Semiconductors', { debtEq: 0.6101 })
  const table = (day: string, numbers: Numbers) => ({ source_url: 'https://finviz.com/', retrieved_at: `${day}T13:15:39.429Z`, text: {}, numbers })
  tables.finviz!.valuation = table('2026-12-29', { PFCF: 22.7 }); tables.finviz!.technical = table('2026-12-11', { high52w: -21 })
  const vrt = (now: string) => companyFacts([tables], null, Date.parse(now)).get('VRT')!.more!
  assert.deepEqual(vrt(AT), { from: 'finviz', at: '2026-12-29', values: { debt: 0.61, cash_yield: 4.4 }, read: { debt: '2026-12-30', cash_yield: '2026-12-29' }, old: { below_high: '2026-12-11' } })
  assert.deepEqual([vrt('2026-12-13T13:00:00Z').values.below_high, vrt('2026-12-13T13:16:00Z').values.below_high], [21, undefined])
  assert.deepEqual(['ADD', 'RED', 'BNK'].map((t) => [facts.get(t)!.in_news, facts.get(t)!.red_flags]), [[false, []], [true, []], [false, null]], 'no news, news that is not bad, and news that could not be read are three answers')
}

{ // 3. Rank and peers over companies, not share classes. Fewer than five peers is no comparison.
  const rows = [company('GOOG', 'Alphabet Inc', 'Internet Content & Information', { marketCap: 1000, PS: 5, forwardPE: 20, averageVolume: 2 }), company('GOOGL', 'Alphabet Inc', 'Internet Content & Information', { marketCap: 1000, PS: 5, forwardPE: 20, averageVolume: 9 }),
    ...[10, 12, 14, 16, 18].map((pe, i) => company(`P${i}`, `Peer ${i}`, 'Internet Content & Information', { marketCap: 100, PS: 2 + i, forwardPE: pe }))]
  const facts = companyFacts(rows, null)
  assert.equal(facts.get('GOOG'), facts.get('GOOGL')); assert.equal(facts.get('GOOG')!.ticker, 'GOOGL', 'the more traded line stands for both')
  assert.equal(facts.get('GOOGL')!.sales_rank, 1); assert.equal(facts.get('GOOGL')!.industry_size, 6)
  assert.equal(facts.get('GOOGL')!.peer_pe, 14); assert.equal(facts.get('GOOGL')!.pe_vs_peers_pct, 42.9)
  assert.equal(companyFacts(rows.slice(0, 6), null).get('GOOGL')!.pe_vs_peers_pct, null, 'four peers are too few')
  // News filed under the less traded class belongs to the company all the same.
  const split = (goog: unknown, googl: unknown) => companyFacts([company('GOOG', 'Alphabet Inc', 'Internet Content & Information', { averageVolume: 2 }, { signals: goog }), company('GOOGL', 'Alphabet Inc', 'Internet Content & Information', { averageVolume: 9 }, { signals: googl })], null).get('GOOGL')!
  const other = split({ guidance: [news('Outlook up', 'positive')], legal: [news('Fined', 'negative')] }, {})
  assert.deepEqual([other.guidance!.map((n) => n.headline), other.red_flags!.map((n) => n.headline), other.contracts], [['Outlook up'], [], []]); assert.deepEqual(other.legal!.map((n) => n.headline), ['Fined'])
  const crowd = ['Beat', 'Record quarter', 'Sales up'].map((h) => news(h, 'positive')); const plunge = news('Shares plunge on outlook', 'negative', '2026-12-19')
  const mixed = companyFacts([company('MIX', 'Mix Inc', 'Semiconductors', {}, { signals: { results: crowd }, outlook: [crowd[0], plunge], exchange: 'NASD' })], null).get('MIX')!
  assert.deepEqual(mixed.guidance!.map((n) => n.headline), ['Beat', 'Record quarter', 'Sales up', 'Shares plunge on outlook'], 'a side the newest three leave out is put in with them'); assert.equal(mixed.exchange, 'NASD')
  assert.deepEqual([split(null, {}).red_flags, split(null, {}).legal, split(null, {}).guidance], [null, null, null], 'a class nobody could look up leaves the answer open')
  assert.equal(split(null, { legal: [news('Fined', 'negative')] }).legal!.length, 1)
  const built = buildThemeScreen(theme(), map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Internet Content & Information'], companies: [{ ticker: 'GOOG', name: 'Alphabet' }] }]), facts)
  assert.equal(built!.companies.filter((c) => c.name === 'Alphabet Inc').length, 1)
}

{ // 4. Names. A ticker alone never proves the company; a named company without numbers is kept and says so.
  assert.ok(sameCompany('Eaton', 'Eaton Corp plc')); assert.ok(!sameCompany('Ford', 'Eaton Corp plc')); assert.ok(!sameCompany('', 'Eaton'))
  for (const [listed, provider] of [['Eli Lilly', 'Lilly(Eli) & Co'], ['Lilly', 'Lilly(Eli) & Co'], ['Disney', 'Walt Disney Co'], ['C.H. Robinson', 'C.H. Robinson Worldwide, Inc.'], ["O'Reilly", "O'Reilly Automotive, Inc."], ['JPMorgan Chase', 'JPMorgan Chase & Co.'], ['Alphabet (Google)', 'Alphabet Inc']]) assert.ok(sameCompany(listed, provider), listed)
  for (const [listed, provider] of [['Archer', 'Archrock Inc'], ['The Group', 'Man Group plc'], ['General Dynamics', 'General Motors Company'], ['Apollo', 'Ares Management Corp']]) assert.ok(!sameCompany(listed, provider), listed)
  const facts = companyFacts([company('ETN', 'Eaton Corp plc', 'Copper'), company('RIL', 'Rill Holdings', 'Copper')], null)
  const m = map([{ side: 'beneficiary', sub_sector: 'Grid makers', companies: [{ ticker: 'ETN', name: 'Ethan Allen' }] }])
  assert.deepEqual(buildThemeScreen(theme(), m, facts)!.companies, [], 'the ticker now belongs to someone else')
  const named = buildThemeScreen(theme({ companies: [
    { name: 'Eaton', ticker: 'ETN', exchange: 'NYSE', side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers' },
    { name: 'Reliance Industries', ticker: 'RIL', exchange: 'NSE', side: 'beneficiary', sector: 'Industrials' }, { name: 'Private Co', ticker: null, side: 'beneficiary', sector: 'Industrials' },
  ] as InvestorTheme['companies'] }), m, facts)!
  assert.deepEqual(named.companies.map((c) => [c.ticker, c.name, c.named, c.covered, c.groups]), [['ETN', 'Eaton Corp plc', true, true, [0]], ['RIL', 'Reliance Industries', true, false, [0]]])
  assert.equal(named.companies[1].return_pct, null)
  const twice = buildThemeScreen(theme({ companies: (['Industrials', 'Materials'] as const).map((sector) => ({ name: 'Reliance Industries', ticker: 'RELIANCE', exchange: 'NSE', side: sector === 'Materials' ? 'harmed' : 'beneficiary', sector })) as InvestorTheme['companies'] }), m, facts)!
  assert.deepEqual(twice.companies.map((c) => [c.ticker, c.groups]), [['RELIANCE', [0, 1]]], 'a company named in two rows is one company in two places')
  // The provider's own spelling, or an old name, never makes a second copy without numbers.
  const drug = companyFacts([company('LLY', 'Lilly(Eli) & Co', 'Drug Manufacturers - General', { roi: 5 }), company('XYZ', 'Block Inc', 'Drug Manufacturers - General')], null)
  const one = buildThemeScreen(theme({ companies: [{ name: 'Eli Lilly', ticker: 'LLY', exchange: 'NYSE', side: 'beneficiary', sector: 'Industrials' }, { name: 'Square', ticker: 'XYZ', exchange: 'NYSE', side: 'beneficiary', sector: 'Industrials' }] as InvestorTheme['companies'] }),
    map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Drug Manufacturers - General'] }]), drug)!
  assert.deepEqual(one.companies.map((c) => [c.ticker, c.named, c.covered]).sort(), [['LLY', true, true], ['XYZ', true, true]])
  // A named company in a sector the board has no row for keeps a place of its own, unless a row already holds it.
  const stray = buildThemeScreen(theme({ companies: [
    { name: 'Bharti Airtel', ticker: 'BHARTIARTL', exchange: 'NSE', side: 'beneficiary', sector: 'Communication Services' }, { name: 'Vodafone Idea', ticker: 'IDEA', exchange: 'NSE', side: 'beneficiary', sector: 'Communication Services' },
    { name: 'Eaton', ticker: 'ETN', exchange: 'NYSE', side: 'beneficiary', sector: 'Utilities' }, { name: 'Rill', ticker: 'RIL', exchange: 'NYSE', side: 'harmed', sector: 'Utilities' },
  ] as InvestorTheme['companies'] }), map([{ side: 'beneficiary', sub_sector: 'Grid makers', companies: [{ ticker: 'ETN', name: 'Eaton' }] }]), facts)!
  assert.deepEqual(stray.groups.slice(3).map((g) => [g.side, g.sector, g.label]), [['beneficiary', 'Communication Services', 'Communication Services, named by the sources'], ['harmed', 'Utilities', 'Utilities, named by the sources']])
  assert.deepEqual(stray.companies.map((c) => [c.ticker, c.named, c.groups]).sort(), [['BHARTIARTL', true, [3]], ['ETN', true, [0]], ['IDEA', true, [3]], ['RIL', true, [4]]])
}

{ // What ties a company to a row. Each kind, the strongest first, and never one that says more than somebody looked at.
  const page = { verdict: 'shown', says: 'Eaton says it makes transformers for power grids.', gap: 'How much of its sales they are.', url: 'https://www.eaton.com/grid', publisher: 'Eaton', by: 'company', published: '2026-10-28', opened: '2026-12-30' } as const
  const { verdict: _v, ...shown } = page
  const facts = companyFacts([
    company('ETN', 'Eaton Corp plc', 'Electrical Equipment & Parts'), company('HUBB', 'Hubbell Inc', 'Electrical Equipment & Parts'), company('NVT', 'nVent Electric', 'Electrical Equipment & Parts'),
    company('AA', 'Alcoa Corp', 'Aluminum', { debtEq: 2.4 }, { country: 'USA' }), company('CENX', 'Century Aluminum', 'Aluminum', { debtEq: 3 }), company('FCX', 'Freeport-McMoRan Inc', 'Copper'), company('SCCO', 'Southern Copper', 'Copper'),
    company('GOOG', 'Alphabet Inc', 'Internet Content & Information', { averageVolume: 2 }), company('GOOGL', 'Alphabet Inc', 'Internet Content & Information', { averageVolume: 9 }), company('META', 'Meta Platforms', 'Internet Content & Information'),
  ], null)
  const ties = (built: ReturnType<typeof buildThemeScreen>, ticker: string) => built!.companies.find((c) => c.ticker === ticker)?.links
  const m = map([
    { side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Electrical Equipment & Parts'], covers: 'some', not: [{ ticker: 'HUBB', name: 'Hubbell', why: 'Wiring for homes' }], companies: [{ ticker: 'ETN', name: 'Eaton', link: page }, { ticker: 'FCX', name: 'Freeport' }] },
    { side: 'harmed', sub_sector: 'Power users', industries: ['Aluminum'], covers: 'all', where: { min_debt_to_equity: 2, countries: ['USA'] }, companies: [{ ticker: 'CENX', name: 'Century Aluminum', link: { ...page, verdict: 'partly', published: null } }] },
  ], [{ label: 'Copper', feeds: 'grid makers', industries: ['Copper'] }])
  const built = buildThemeScreen(theme(), m, facts)!
  assert.deepEqual(ties(built, 'ETN'), { 0: { kind: 'page', ...shown } }, 'a page somebody opened stands over the industry it is in too')
  assert.deepEqual(ties(built, 'NVT'), { 0: { kind: 'unchecked', industry: 'Electrical Equipment & Parts' } }, 'a row that means only some of the industry vouches for nobody')
  assert.deepEqual(ties(built, 'FCX'), { 0: { kind: 'unchecked' }, 3: { kind: 'unchecked', industry: 'Copper' } }, 'picked by hand without a page, and an industry nobody decided on: neither is a check')
  assert.deepEqual(ties(built, 'AA'), { 1: { kind: 'industry', industry: 'Aluminum', condition: 'debt to equity of 2 or more and a home in the US' } })
  assert.deepEqual(ties(built, 'CENX'), { 1: { kind: 'part', ...shown, published: null } }, 'a page that shows part of it still says more than its industry')
  assert.equal(ties(built, 'HUBB'), undefined, 'left out of the row its industry would bring it into')
  assert.ok(isThemeScreenRead(JSON.parse(JSON.stringify({ state: 'ok', theme_id: 'grid', ...built, scope: { total: 1, home: [], oldest: null, newest: null }, filings_end: null, news: { state: 'read', days: 90, reports: 1, newest: null }, undercut_by: [] }))))

  // A source that names the company goes first, with the board's own note, and only in the row the source put it in. A page
  // opened for it stays beside that. Where the board has no row for it, the row it has keeps the source's word too.
  const note = 'Capital Group names it for grid orders.'
  const named = buildThemeScreen(theme({ companies: [
    { name: 'Eaton', ticker: 'ETN', exchange: 'NYSE', side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers', note, source_refs: ['capital-group'] },
    { name: 'Freeport', ticker: 'FCX', exchange: 'NYSE', side: 'beneficiary', sector: 'Utilities', note }, { name: 'Hubbell', ticker: 'HUBB', exchange: 'NYSE', side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers', note },
    { name: 'nVent', ticker: 'NVT', exchange: 'NYSE', side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers', note, source_refs: [] }, { name: 'Reliance', ticker: 'RELIANCE', exchange: 'NSE', side: 'harmed', sector: 'Materials', note },
  ] as unknown as InvestorTheme['companies'] }), m, facts)!
  assert.deepEqual(ties(named, 'ETN'), { 0: { kind: 'named', says: note, source_refs: ['capital-group'], also: { kind: 'page', ...shown } } })
  assert.deepEqual([ties(named, 'FCX')![0].kind, ties(named, 'FCX')![3].kind], ['named', 'unchecked'], 'the supplier row is ours, not the source\u2019s')
  assert.equal(ties(named, 'HUBB')![0].kind, 'named', 'a source outweighs our own list of who to leave out')
  assert.equal(ties(named, 'NVT')![0].kind, 'unchecked', 'a company on the board that nobody named is not called named')
  assert.deepEqual(ties(named, 'RELIANCE'), { 1: { kind: 'named', says: note, source_refs: ['a-source'] } }, 'also outside our numbers')

  // Picked by hand on the one side, a company does not come back on the other through its industry, whichever of its tickers
  // is written down. With a line of its own on both sides it is on both. A supplier group is on neither side.
  const other = (rows: object[], suppliers: object[] = []) => { const b = buildThemeScreen(theme(), map(rows, suppliers), facts); return [tickers(b, 0), tickers(b, 1), suppliers.length ? tickers(b, 3) : []] }
  const web = ['Internet Content & Information']; const alphabet = { ticker: 'GOOG', name: 'Alphabet' }
  assert.deepEqual(other([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: web }, { side: 'harmed', sub_sector: 'Power users', companies: [alphabet] }], [{ label: 'Sites', feeds: 'both', industries: web }]), [['META'], ['GOOGL'], ['GOOGL', 'META']])
  assert.deepEqual(other([{ side: 'beneficiary', sub_sector: 'Grid makers', companies: [alphabet] }, { side: 'harmed', sub_sector: 'Power users', industries: web, covers: 'all' }]), [['GOOGL'], ['META'], []])
  assert.deepEqual(other([{ side: 'beneficiary', sub_sector: 'Grid makers', companies: [alphabet] }, { side: 'harmed', sub_sector: 'Power users', industries: web, companies: [alphabet] }]), [['GOOGL'], ['GOOGL', 'META'], []])
  assert.deepEqual(other([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: web, not: [{ ...alphabet, why: 'x' }] }]), [['META'], [], []], 'the other share class of a company left out is left out')
  assert.deepEqual(other([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: web, not: [{ ticker: 'META', name: 'Metals Inc', why: 'x' }] }]), [['GOOGL', 'META'], [], []], 'a ticker that went to another company leaves nobody out')
}

{ // The AI mark: set by a row the sources say AI undercuts, and lifted for a company that also gains from the theme.
  const facts = companyFacts([company('DXC', 'DXC Technology', 'Information Technology Services'), company('IBM', 'IBM', 'Information Technology Services')], null)
  const m = map([{ side: 'harmed', sub_sector: 'Power users', industries: ['Information Technology Services'], ai_undercuts: true }, { side: 'beneficiary', sub_sector: 'Grid makers', companies: [{ ticker: 'IBM', name: 'IBM' }] }])
  assert.deepEqual([...undercutTickers({ themes: [theme()] }, m, facts)], ['DXC'])
}

{ // The map's shape: the join never trips on a damaged file.
  assert.equal(parseScreenMap(null).ok, false); assert.equal(parseScreenMap({ schema_version: 'x', themes: [] }).ok, false)
  for (const rows of [[{ side: 'up', sub_sector: 'x' }], [{ side: 'harmed', sub_sector: 'x', industries: 'Copper' }], [{ side: 'harmed', sub_sector: 'x', companies: [{ ticker: 'A' }] }], [{ side: 'harmed', sub_sector: 'x', where: { min_debt_to_equity: '1' } }],
    [{ side: 'harmed', sub_sector: 'x', industries: ['Copper'], covers: 'most' }], [{ side: 'harmed', sub_sector: 'x', industries: ['Copper'], not: 'FCX' }], [{ side: 'harmed', sub_sector: 'x', companies: [{ ticker: 'A', name: 'A', link: { verdict: 'shown', says: 'x' } }] }]]) {
    assert.equal(parseScreenMap({ schema_version: 'theme-screen-map/v1', themes: [{ theme_id: 'grid', rows, suppliers: [] }] }).ok, false, JSON.stringify(rows))
  }
}

{ // 5. Two sources. The filing goes first, Finviz fills in, and a difference is told and never averaged.
  const NOW = Date.parse(AT); const READ = '2026-12-30'; const URL = 'https://www.sec.gov/Archives/edgar/data/1/2/'
  const year = { end: '2026-09-30', url: URL, quarter_sales: { now: 112e6, prior: 100e6 }, sales: 400e6, gross_profit: 160e6, net_income: 60e6, equity: 200e6, long_term_debt: 100e6, shares: 50e6, average: 50e6 }
  const nv = { price: 20, marketCap: 1050, PS: 2.5, roi: 21, roe: 30, grossMargin: 40.4, salesQoQ: 12.4, forwardPE: 18, instOwn: 70, perf52w: 9 }
  const only = (numbers: Numbers, accounts: object | undefined, more: Parameters<typeof company>[4] = {}) =>
    companyFacts([company('AAA', 'Alpha Inc', 'Semiconductors', numbers, more)], accounts ? { version: 2, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: accounts as typeof year, exchange: 'NASDAQ' } } } : null, NOW).get('AAA')!
  const both = only(nv, year)
  assert.deepEqual([both.return_pct, both.gross_margin_pct, both.sales_growth_pct], [20, 40, 12], 'the number is the filing\u2019s, not a blend')
  assert.deepEqual(both.sources.return, { from: 'filing', at: '2026-09-30', agrees: true, other: 21, other_at: READ }, 'what agrees is told too: it can still lie on the other side of a level'); assert.deepEqual(both.sources.growth, { from: 'filing', at: '2026-09-30', agrees: true, other: 12.4, other_at: READ })
  // The size beside Finviz's: the newest close in the SEC's files on the shares of the filing, where the funds' count fits.
  const close = { last: ['2026-12-10', 20] as [string, number], year_ago: [], split: 1, funds: 35e6 }
  const sized = (numbers: Numbers, l: object = {}, more: Parameters<typeof company>[4] = {}, shares = year.shares) => companyFacts([company('AAA', 'Alpha Inc', 'Semiconductors', numbers, more)], { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: { ...year, shares } } } }, NOW,
    { version: 2, retrieved_at: AT, funds: { file: 'f', end: '2026-09-30', shares: {} }, lines: { AAA: { ...close, ...l } } }).get('AAA')!
  assert.deepEqual([sized(nv).market_cap_musd, sized(nv).sources.size], [1050, { from: 'finviz', at: '2026-12-30', agrees: true, other: 1000, other_at: '2026-12-10' }], '50m shares at $20 is $1.0bn: within reach')
  assert.deepEqual([both.market_cap_musd, both.sources.size], [1050, { from: 'finviz', at: '2026-12-30' }])
  assert.equal(both.sales_musd, 420); assert.deepEqual(both.sources.sales, { from: 'finviz', at: '2026-12-30', agrees: true, other: 400, other_at: '2026-09-30' }, 'an industry is ranked on one measure')
  assert.deepEqual(both.sources.earnings, { from: 'finviz', at: '2026-12-30' }, 'one source is not an agreement'); assert.deepEqual(both.filing, { end: '2026-09-30', url: URL, return_of: { income: 60e6, equity: 200e6, debt: 100e6 } })
  assert.deepEqual([both.sources.owners, both.sources.price], [{ from: 'finviz', at: '2026-12-30' }, { from: 'finviz', at: '2026-12-30' }])

  const apart = only({ ...nv, roi: 9, salesQoQ: 2 }, year)
  assert.equal(apart.return_pct, 20); assert.deepEqual(apart.sources.return, { from: 'filing', at: '2026-09-30', agrees: false, other: 9, other_at: READ })
  assert.deepEqual(apart.sources.growth, { from: 'filing', at: '2026-09-30', agrees: false, other: 2, other_at: READ })
  assert.deepEqual(sized({ ...nv, marketCap: 3000 }).sources.size, { from: 'finviz', at: '2026-12-30', agrees: false, other: 1000, other_at: '2026-12-10' })
  assert.equal(sized({ ...nv, marketCap: 3000 }, {}, { country: 'Taiwan' }).sources.size!.agrees, undefined, 'a foreign share can stand for several, so its size has one source')

  const alone = only({}, year); assert.deepEqual([alone.return_pct, alone.sales_musd, alone.sources.return], [20, 400, { from: 'filing', at: '2026-09-30' }], 'Finviz has nothing: the filing stands')
  const finviz = only(nv, undefined); assert.deepEqual([finviz.return_pct, finviz.sources.return, finviz.filing], [21, { from: 'finviz', at: '2026-12-30' }, null], 'no filing: Finviz stands')
  const none = only({}, undefined); assert.deepEqual([none.return_pct, none.sales_growth_pct, none.sources], [null, null, {}], 'neither: a gap, and no source')

  const old = { ...year, end: '2026-06-30' }
  assert.deepEqual([only(nv, old).return_pct, only(nv, old).sources.return], [21, { from: 'finviz', at: '2026-12-30' }], 'a filing with a newer quarter due is not held against a newer number')
  assert.deepEqual([only({}, old).return_pct, only({}, old).sources.return], [20, { from: 'filing', at: '2026-06-30' }], 'an old filing still beats a gap, with its date')
  // Finviz is not read any more, so its numbers stand still while companies go on filing.
  const next = only({ ...nv, roi: 9, salesQoQ: 2 }, { ...year, end: '2026-12-31' })
  assert.deepEqual([next.return_pct, next.sources.return, next.sales_growth_pct, next.sources.growth], [20, { from: 'filing', at: '2026-12-31' }, 12, { from: 'filing', at: '2026-12-31' }], 'a quarter filed after the last reading stands alone: another quarter is no disagreement')
  assert.deepEqual(next.sources.sales, { from: 'finviz', at: READ }, 'a rank keeps its one measure, with its own day')
  const later = companyFacts([company('AAA', 'Alpha Inc', 'Semiconductors', nv)], { version: 2, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: year, exchange: 'NASDAQ' } } }, NOW + 100 * 86_400_000).get('AAA')!
  assert.deepEqual([later.return_pct, later.sources.return], [20, both.sources.return], 'an aging filing never gives way to a reading that cannot know a newer quarter')

  // Accounts are used for 200 days by a company that files every quarter, and for 490 by one that files once a year.
  const aged = (days: number, more: Parameters<typeof company>[4] = {}) => companyFacts([company('AAA', 'Alpha Inc', 'Semiconductors', {}, more)], { version: 2, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: year } } }, Date.parse('2026-09-30') + days * 86_400_000).get('AAA')!
  assert.deepEqual([aged(200).return_pct, aged(200).old_filing, aged(200).filing!.yearly], [20, undefined, undefined])
  assert.deepEqual([aged(201).return_pct, aged(201).sales_growth_pct, aged(201).sales_musd, aged(201).loss_making, aged(201).filing, aged(201).sources], [null, null, null, false, null, {}], 'nothing is worked out from accounts that a newer report is overdue for')
  assert.deepEqual(aged(201).old_filing, { end: '2026-09-30', url: URL }, 'but the company says what there is')
  const yearly = { country: 'Israel' }; assert.deepEqual([aged(489, yearly).return_pct, aged(489, yearly).filing!.yearly, aged(491, yearly).return_pct], [20, true, null])
  // A foreign company that gives its quarters is held to them, whatever form it files.
  const gives = (days: number) => companyFacts([company('AAA', 'Alpha Inc', 'Semiconductors', {}, yearly)], { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: { ...year, quarterly: true } } } }, Date.parse('2026-09-30') + days * 86_400_000).get('AAA')!
  assert.deepEqual([gives(200).return_pct, gives(200).filing!.yearly, gives(201).return_pct, gives(201).old_filing?.end], [20, undefined, null, '2026-09-30'], 'its twelve months are not its last full year')

  // What a bank earns under contracts is its fees, and a landlord's is without the rent: no sales, no growth and no margin on them.
  const fees = (industry: string, net_income: number, contracts_only?: true) => { const f = companyFacts([company('AAA', 'Alpha Inc', industry)], { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: { ...year, net_income, ...(contracts_only ? { contracts_only } : {}), year: { end: '2025-12-31', sales: 300e6, sales_before: 200e6 } } } } }, NOW).get('AAA')!; return [f.sales_musd, f.sales_growth_pct, f.net_margin_pct, f.sales_growth_5y_pct] }
  const nothing = [null, null, null, null]
  assert.deepEqual(fees('Banks - Regional', 60e6, true), nothing); assert.deepEqual(fees('Banks - Regional', 60e6), [400, 12, 15, 8.4], 'its whole sales are')
  assert.deepEqual([fees('REIT - Residential', 500e6, true), fees('REIT - Hotel & Motel', 60e6, true)], [nothing, [400, 12, 15, 8.4]], 'a trust that earns more than its contracts bring has other sales'); assert.deepEqual(fees('Semiconductors', 500e6, true).slice(0, 2), [400, 12])

  // Without the long-term debt in the filing the return is not known, but it cannot be more than the income on equity alone.
  const open = (numbers: object) => { const { long_term_debt: _d, ...rest } = year; const f = only({}, { ...rest, ...numbers }); return [f.return_pct, f.return_most] }
  assert.deepEqual([open({}), open({ net_income: -5e6 }), open({ equity: -1 }), [only({}, year).return_pct, only({}, year).return_most]], [[null, 30], [null, 0], [null, undefined], [20, undefined]], 'debt can only lower it')

  // Closed, only who is on the list leaves the collector: what no filing gives is not known, and never a zero.
  const bare = (ticker: string, name: string): ScreenRow => { const c = company(ticker, name, 'Semiconductors'); return { ...c, price: null, finviz: identityOnly(c.finviz) } }
  const filings = (...tickers: string[]) => ({ version: 2 as const, retrieved_at: AT, newest_end: '2026-09-30', companies: Object.fromEntries(tickers.map((t) => [t, { accounts: year, exchange: 'NASDAQ' }])) })
  const market = { version: 1 as const, retrieved_at: AT, funds: { file: 'f', end: '2026-09-30', shares: {} }, lines: { AAA: { last: ['2026-12-10', 19.5] as [string, number], year_ago: [['2025-12-31', 18.2]] as [string, number][], split: 1, funds: 35e6 } } }
  const closed = companyFacts([bare('AAA', 'Alpha Inc'), bare('BBB', 'Beta Inc')], filings('AAA'), NOW, market); const a = closed.get('AAA')!
  assert.deepEqual([a.name, a.industry, a.return_pct, a.gross_margin_pct, a.sales_growth_pct, a.sales_musd, a.debt_to_equity], ['Alpha Inc', 'Semiconductors', 20, 40, 12, 400, 0.5], 'its own filing stands')
  // 50m shares at the SEC's close of $19.50, and what follows from it. Each with its own source and day.
  assert.deepEqual([a.market_cap_musd, a.trailing_pe, a.price_to_sales, a.institutions_own_pct], [975, 16.25, 2.44, 70])
  assert.deepEqual([a.sources.size, a.sources.earnings, a.sources.owners], [{ from: 'closes', at: '2026-12-10' }, { from: 'filing', at: '2026-09-30' }, { from: 'funds', at: '2026-09-30' }])
  assert.deepEqual([a.forward_pe, a.pe_vs_peers_pct, a.price_change_1y_pct, a.insider_own_pct, a.insider_trades, a.sales_growth_5y_pct, a.more, a.loss_making], [null, null, null, null, null, null, null, false], 'what no file gives is not known')
  { // Who inside it bought and sold, for a company whose insiders have to report to the SEC.
    const people = new Map([['AAA', { bought: 0, sold: 4, end: '2026-09-30' }]])
    const of = (country: string) => { const c = company('AAA', 'Alpha Inc', 'Semiconductors', {}, { country }); return companyFacts([{ ...c, price: null, finviz: identityOnly(c.finviz) }], null, NOW, null, [], people).get('AAA')! }
    assert.deepEqual([of('USA').insider_trades, of('USA').sources.trades], [{ bought: 0, sold: 4 }, { from: 'insiders', at: '2026-09-30' }], 'nobody bought is an answer')
    assert.deepEqual([of('Taiwan').insider_trades, of('Taiwan').sources.trades], [null, undefined], 'a foreign company’s insiders can report at home instead')
  }
  const b = closed.get('BBB')!; assert.deepEqual([b.market_cap_musd, b.trailing_pe, b.price_to_sales, b.sources], [null, null, null, {}])
  { // The rest of a full filing: a year's cash and dividends stand against the size.
    const full = { ...year, debt: 150e6, operating_income: 80e6, year: { end: '2025-12-31', free_cash: 39e6, dividends: 19.5e6, sales: 380e6, sales_before: 200e6 } }
    const at = (accounts: object, l: object = {}, sector = 'Technology', country = 'USA', index?: string) => { const c = company('AAA', 'Alpha Inc', 'Semiconductors', {}, { sector, country, index }); return companyFacts([{ ...c, price: null, finviz: identityOnly(c.finviz) }], { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: accounts as typeof year } } }, NOW,
      { ...market, version: 2, lines: { AAA: { ...market.lines.AAA, before: ['2025-12-11', 15], ...l } } }).get('AAA')! }
    const f = at(full)
    assert.deepEqual(f.more, { from: 'filing', at: '2025-12-31', values: { operating_margin: 20, debt: 0.75, cash_yield: 4, dividend: 2 }, read: { operating_margin: '2026-09-30', debt: '2026-09-30', cash_yield: '2025-12-31', dividend: '2025-12-31' } })
    assert.deepEqual([f.debt_to_equity, f.sales_growth_5y_pct, f.sources.growth5, f.price_change_1y_pct, f.sources.price], [0.75, 13.7, { from: 'filing', at: '2025-12-31' }, 30, { from: 'closes', at: '2026-12-10' }])
    const low = at(full, { high: ['2026-03-02', 26] }).more!; assert.deepEqual([low.from, low.by, low.values.below_high, low.read!.below_high], ['filing', { below_high: 'closes' }, 25, '2026-12-10'], 'under its highest close, by the SEC’s prices')
    assert.equal(at(full, { last: ['2026-11-09', 19.5], high: ['2026-03-02', 26] }).more!.values.below_high, undefined, 'the newest close is too old')
    assert.deepEqual(at(full, {}, 'Financial').more?.values, { dividend: 2 }, 'a bank’s debt and cash say nothing')
    { // CNBC's and Yahoo's price of the last session goes before that close, and each number says whose price it stands on.
      const feed = (price: number, more: object = {}) => ({ version: 1 as const, retrieved_at: AT, prices: { AAA: { price, at: '2026-12-29T21:00:00.000Z', close: true as const, ...more } } })
      const on = (prices: NonNullable<Parameters<typeof companyFacts>[6]>) => { const c = company('AAA', 'Alpha Inc', 'Semiconductors'); return companyFacts([{ ...c, price: null, finviz: identityOnly(c.finviz) }], { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: full } } }, NOW,
        { ...market, version: 2, lines: { AAA: { ...market.lines.AAA, before: ['2025-12-11', 15], high: ['2026-03-02', 26] } } }, [], null, prices).get('AAA')! }
      const both = on({ cnbc: feed(20.8), yahoo: feed(20.9) })
      const day = '2026-12-29'
      assert.deepEqual(both.share_price, { value: 20.8, at: `${day}T21:00:00.000Z`, from: 'cnbc', close: true })
      assert.deepEqual([both.market_cap_musd, both.sources.size], [1040, { from: 'cnbc', at: day, agrees: true, other: 1045, other_at: day, other_from: 'yahoo' }])
      assert.deepEqual([both.trailing_pe, both.price_change_1y_pct, both.sources.price?.from, both.sources.price?.other_from, both.more!.values.dividend, both.institutions_own_pct], [17.33, 14.3, 'cnbc', 'yahoo', 1.9, 70])
      assert.deepEqual([both.more!.values.below_high, both.more!.by, both.more!.read!.below_high], [25, { below_high: 'closes' }, '2026-12-10'], 'without a high from the feed, both numbers are the SEC’s')
      const high = on({ cnbc: feed(20.8, { high: 26.2 }) }).more!
      assert.deepEqual([high.values.below_high, high.by, high.read!.below_high], [20.6, { below_high: 'cnbc' }, day])
      assert.deepEqual(on({ cnbc: feed(20.8, { high: 22 }) }).more!.by, { below_high: 'closes' }, 'a high under one the SEC printed is not the high of the year')
      assert.deepEqual(on({ cnbc: feed(20.8), yahoo: feed(20.9, { high: 26.2 }) }).more!.by, { below_high: 'yahoo' }, 'the other feed has one')
      const one = on({ cnbc: null, yahoo: feed(20.9) })
      assert.deepEqual([one.market_cap_musd, one.sources.size], [1045, { from: 'yahoo', at: day }])
      const off = on({ cnbc: feed(20.8), yahoo: feed(23) })
      assert.deepEqual([off.share_price?.value, off.share_price?.other, off.market_cap_musd, off.trailing_pe, off.price_change_1y_pct, off.more!.values.below_high, off.more!.values.dividend], [20.8, { value: 23, from: 'yahoo' }, null, null, null, undefined, undefined], 'two that disagree are both told, and neither is proven')
      for (const none of [{}, { cnbc: null, yahoo: null }, { cnbc: feed(20.8, { at: '2026-12-20T21:00:00.000Z' }) }]) {
        const old = on(none)
        assert.deepEqual([old.market_cap_musd, old.sources.size, old.share_price], [975, { from: 'closes', at: '2026-12-10' }, { value: 19.5, at: '2026-12-10', from: 'closes', close: true }], 'the SEC’s close stands in, under its own name and day')
      }
      const jump = on({ cnbc: feed(9.8, { high: 13 }) })
      assert.deepEqual([jump.share_price?.value, jump.market_cap_musd, jump.trailing_pe, jump.price_change_1y_pct, jump.more!.values.dividend, jump.more!.values.below_high, jump.gross_margin_pct], [9.8, null, null, null, undefined, undefined, 40], 'half the price since the SEC saw it can be a split, so nothing is worked out from it')
    }
    const each = { ...full, year: { end: '2025-12-31', per_share: 0.39 } }
    assert.deepEqual([at(each), at(each, { jump: '2025-12-20' }), at(each, { jump: '2026-08-02' })].map((x) => x.more?.values.dividend), [2, 2, undefined], 'the dividend of one share against the price of one, and none after a split')
    assert.deepEqual(at({ ...full, year: { ...full.year, free_cash: -39e6 } }).more?.values.cash_yield, -4, 'more cash out than in is a number too')
    assert.deepEqual(at(full, { last: ['2026-11-09', 19.5] }).sources.size, undefined, 'no close for 50 days is no price'); assert.equal(at(full, { last: ['2026-11-09', 19.5] }).price_change_1y_pct, null)
    assert.equal(at({ ...full, recount: true }, { jump: '2026-08-02' }).market_cap_musd, 975, 'a split the prices show, before the count')
    assert.equal(at({ ...full, net_income: -5e6 }).loss_making, true, 'with a size a loss is an answer again')
    // No size where the two counts of the shares do not fit, where the shares changed since, and where one share stands for several.
    for (const [what, l, accounts, country, index] of [['in thousands', {}, { shares: 50e3 }, 'USA'], ['in A shares', { funds: 900e6 }, {}, 'USA'], ['a thousand times too many', {}, { shares: 50e9 }, 'USA'], ['not counted by the funds', { funds: undefined }, {}, 'USA'], ['split since', { jump: '2026-11-02' }, {}, 'USA'], ['many more shares, and no jump in the price yet', {}, { recount: true }, 'USA'], ['foreign', {}, {}, 'China']] as [string, object, object, string, string?][]) {
      const g = at({ ...full, ...accounts }, l, 'Technology', country, index)
      assert.deepEqual([g.market_cap_musd, g.trailing_pe, g.price_to_sales, g.institutions_own_pct, g.more?.values.dividend, g.loss_making], [null, null, null, null, undefined, false], what)
    }
    assert.deepEqual([{ ...full, shares: 70e6 }, { ...full, average: 25e6 }, { ...full, average: undefined }, { ...full, end: '2026-06-01' }].map((b) => at(b).institutions_own_pct), [70, null, null, null], 'against the shares of the funds’ own quarter, and not far over all of them')
    { // The company from the SEC's own list: its industry, its country, and whether its share is one of its own.
      const from = (listing: object) => companyFacts([{ ticker: 'AAA', company: 'Alpha Inc', price: null, currency: 'USD', retrieved_at: AT, signals: null, window: null, listing: { industry: 'Semiconductors', country: 'USA', exchange: 'NYSE', files_10k: true, financial: false, american: true, ...listing } }],
        { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: full } } }, NOW, { ...market, version: 2, lines: { AAA: { ...market.lines.AAA, before: ['2025-12-11', 15] } } }).get('AAA')!
      const seat = from({ country: 'Ireland' }); assert.deepEqual([seat.country, seat.american, seat.industry, seat.exchange, seat.market_cap_musd], ['Ireland', true, 'Semiconductors', 'NYSE', 975], 'a seat abroad and American reports')
      const abroad = from({ country: 'Taiwan', files_10k: false, american: false }); assert.deepEqual([abroad.american, abroad.market_cap_musd, abroad.trailing_pe], [undefined, null, null])
      assert.deepEqual([from({ industry: null, financial: true }).more?.values, from({ industry: null }).industry], [{ dividend: 2 }, null], 'a bank is not measured like the others, also with no clear industry')
    }
    assert.equal(at(full, { jump: '2026-08-02' }).market_cap_musd, 975, 'the shares were counted after it'); assert.equal(at(full, {}, 'Technology', 'Ireland', 'S&P 500').market_cap_musd, 975)
  }
  { // P/E against the industry: on last year's earnings where nobody has a forecast.
    const seven = [10, 20, 30, 40, 50, 60, 70].map((v, i) => ({ t: `C${i}`, v }))
    const all = companyFacts(seven.map(({ t }) => bare(t, `Company ${t}`)), { version: 3, retrieved_at: AT, newest_end: '2026-09-30', companies: Object.fromEntries(seven.map(({ t, v }) => [t, { accounts: { ...year, net_income: 1000e6 / v } }])) }, NOW,
      { ...market, version: 2, lines: Object.fromEntries(seven.map(({ t }) => [t, { ...market.lines.AAA, last: ['2026-12-10', 20] as [string, number] }])) })
    assert.deepEqual([all.get('C0')!.trailing_pe, all.get('C0')!.peer_pe, all.get('C0')!.pe_vs_peers_pct], [10, 45, -77.8])
  }
  assert.deepEqual([a.sales_rank, a.sales_place, a.industry_size, a.sales_share_pct], [null, [1, 2], 2, null], 'with one company’s sales missing it is first or second, and never simply first')
  { // Three with sales and two without: each place is certain only within two.
    const sizes = filings('AAA', 'BBB', 'CCC'); const of = (sales: number) => ({ accounts: { ...year, sales }, exchange: 'NASDAQ' })
    Object.assign(sizes.companies, { AAA: of(900e6), BBB: of(500e6), CCC: of(100e6) })
    const ranked = companyFacts(['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((t) => bare(t, `${t} Inc`)), sizes, NOW)
    assert.deepEqual(['AAA', 'BBB', 'CCC', 'DDD'].map((t) => ranked.get(t)!.sales_place), [[1, 3], [2, 4], [3, 5], undefined]); assert.equal(ranked.get('CCC')!.industry_size, 5)
  }
  assert.deepEqual([...companyFacts([bare('AAA', 'Alpha Inc'), bare('BBB', 'Beta Inc')], filings('AAA', 'BBB'), NOW).values()].map((f) => f.sales_rank), [1, 2])
  const unpriced = companyFacts([bare('AAA', 'Alpha Inc'), bare('BBB', 'Beta Inc')], filings('AAA'), NOW)
  const dear = buildThemeScreen(theme(), map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Semiconductors'], where: { min_price_to_sales: 15 } }, { side: 'harmed', sub_sector: 'Power users', industries: ['Semiconductors'] }, { side: 'beneficiary', sub_sector: 'Start-ups', none_listed: 'Private companies' }]), unpriced)!
  assert.deepEqual([dear.groups[0].not_known, dear.groups[1].not_known, tickers(dear, 1)], ['US-listed companies not known: no price to sales', undefined, ['AAA', 'BBB']], 'an empty row says why')
  // One that also trades at home has the number from there, which says nothing about the others.
  const abroad: HomeCompany = { ticker: '9999.TW', us_ticker: 'BBB', name: 'Beta', industry: 'Semiconductors', country: 'Taiwan', exchange: 'TWSE', sources: {}, market_cap_musd: 5000, sales_musd: 900, sales_growth_pct: null, return_pct: null, return_basis: 'capital', gross_margin_pct: null, trailing_pe: 20, loss_making: false, net_margin_pct: 5, price_to_sales: 16 }
  const mixed = buildThemeScreen(theme(), map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Semiconductors'], where: { min_price_to_sales: 15 } }, { side: 'harmed', sub_sector: 'Power users', industries: ['Copper'] }, { side: 'beneficiary', sub_sector: 'Start-ups', none_listed: 'Private companies' }]), companyFacts([bare('AAA', 'Alpha Inc'), bare('BBB', 'Beta Inc')], filings('AAA'), NOW, null, [abroad, { ...abroad, ticker: 'CCC.TW', us_ticker: undefined }]))!
  assert.deepEqual([tickers(mixed, 0), mixed.groups[0].not_known, mixed.companies.some((c) => 'home' in c)], [['CCC.TW'], 'US-listed companies not known: no price to sales', false])
  // The long-term part of the debt can only be too low: over the level it is an answer, under it the row says what it stands on.
  const owing = (min_debt_to_equity: number) => { const built = buildThemeScreen(theme(), map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Semiconductors'], where: { min_debt_to_equity } }, { side: 'harmed', sub_sector: 'Power users', industries: ['Copper'] }, { side: 'beneficiary', sub_sector: 'Start-ups', none_listed: 'Private companies' }]), closed)!; return [tickers(built, 0), built.groups[0].not_known] }
  const part = 'US-listed companies by long-term debt alone, so some can be missing'
  assert.deepEqual([owing(0.4), owing(1.5)], [[['AAA'], undefined], [[], part]])
  // A loss a year ago takes nobody out while no company has a P/E, and the forecast that would decide is hidden.
  const lost = { version: 2 as const, retrieved_at: AT, newest_end: '2026-09-30', companies: { AAA: { accounts: { ...year, net_income: -5e6 } } } }
  assert.equal(companyFacts([bare('AAA', 'Alpha Inc')], lost, NOW).get('AAA')!.loss_making, false)
  assert.equal(companyFacts([company('AAA', 'Alpha Inc', 'Semiconductors', { marketCap: 1000 })], lost, NOW).get('AAA')!.loss_making, true)
  // Two banks can file two different lines as their sales.
  const lender = (t: string, n: string) => { const c = company(t, n, 'Banks - Diversified', {}, { sector: 'Financial' }); return { ...c, price: null, finviz: identityOnly(c.finviz) } }
  const banks = [...companyFacts([lender('AAA', 'Alpha Bank'), lender('BBB', 'Beta Bank')], filings('AAA', 'BBB'), NOW).values()]
  assert.deepEqual(banks.map((f) => [f.sales_musd, f.sales_rank]), [[400, null], [400, null]])
  // Two share classes: the one the funds hold more of stands for the company where no trading is known.
  const lines = (a: number, b: number) => ({ ...market, lines: { BRKA: { ...market.lines.AAA, funds: a }, BRKB: { ...market.lines.AAA, funds: b } } })
  for (const [a, b, first] of [[1, 9, 'BRK-B'], [9, 1, 'BRK-A']] as const) assert.equal(companyFacts([bare('BRK-A', 'Berkshire Hathaway'), bare('BRK-B', 'Berkshire Hathaway')], null, NOW, lines(a, b)).get('BRK-A')!.ticker, first)

  // The sum behind a filing's return goes with it, so that a reader can check it. Newmont, year to 30 Sep 2026.
  const newmont = only({ roi: 21 }, { ...year, net_income: 9240e6, equity: 35675e6, long_term_debt: 5087e6 })
  assert.deepEqual([newmont.return_pct, newmont.filing!.return_of], [22.7, { income: 9240e6, equity: 35675e6, debt: 5087e6 }])
  const from = { end: '2025-12-31', url: URL }; assert.deepEqual(only({ roi: 21 }, { ...year, income_year: from }).filing!.return_of!.year, from)
  assert.equal(only(nv, old).filing!.return_of, undefined, 'the number shown is Finviz\u2019s, so the filing\u2019s sum is not behind it')
  // Banks are measured on equity, whoever says it.
  const bank = only({ ...nv, roe: 31 }, year, { sector: 'Financial' }); assert.deepEqual([bank.return_pct, bank.return_basis, bank.sources.return!.agrees], [30, 'equity', true]); assert.equal('debt' in bank.filing!.return_of!, false)
  // Debt that is not filed is not nought.
  const { long_term_debt: _d, ...debtless } = year; assert.deepEqual([only(nv, debtless).return_pct, only(nv, debtless).sources.return!.from], [21, 'finviz'])

  // Nobody forecasts next year: last year's earnings stand in under a name of their own, and peers ignore them.
  const { forwardPE: _f, ...unforecast } = nv
  const past = only({ ...unforecast, PE: 14 }, year); assert.deepEqual([past.forward_pe, past.trailing_pe, past.sources.earnings], [null, 14, { from: 'finviz', at: '2026-12-30' }])
  const sum = only(unforecast, year); assert.deepEqual([sum.trailing_pe, sum.sources.earnings], [17.5, { from: 'filing', at: '2026-09-30' }], '$1,050m for $60m a year')
  assert.equal(only({ ...nv, PE: 14 }, year).trailing_pe, null, 'a forecast is used when there is one'); assert.equal(only({ ...unforecast }, { ...year, net_income: -5e6 }).loss_making, true); assert.equal(only({ ...unforecast }, { ...year, net_income: -5e6 }).trailing_pe, null)
  assert.equal(only(nv, year).exchange, 'NYSE', 'the SEC writes plain NYSE for its sister markets, so it only fills a gap'); assert.equal(only(nv, year, { exchange: ' ' }).exchange, 'NASDAQ')

  // What the funds report, and what the SEC says the share closed at a year ago. Finviz leads on both.
  const line = { last: ['2026-12-10', 19.5] as [string, number], year_ago: [['2025-12-24', 17], ['2025-12-31', 18.2], ['2026-01-08', 19]] as [string, number][], split: 1, funds: 35e6 }
  const seen = (l: Partial<typeof line>, numbers: Numbers = nv, rows?: ScreenRow[], end = '2026-09-30') => companyFacts(rows ?? [company('AAA', 'Alpha Inc', 'Semiconductors', numbers, { country: 'Taiwan' })], null, NOW,
    { version: 1, retrieved_at: AT, funds: { file: 'f', end, shares: {} }, lines: { AAA: { ...line, ...l } as typeof line } }).get('AAA')!
  const second = seen({})
  assert.deepEqual([second.institutions_own_pct, second.sources.owners], [70, { from: 'finviz', at: READ, agrees: true, other: 66.7, other_at: '2026-09-30' }], '35m shares at $20 of a company worth $1,050m, foreign or not')
  assert.deepEqual([second.price_change_1y_pct, second.sources.price], [9, { from: 'finviz', at: READ, agrees: true, other: 9.9, other_at: READ }], '$18.20 to $20, on the day nearest to 52 weeks ago')
  assert.deepEqual([seen({ funds: 20e6 }).sources.owners!.agrees, seen({}, { ...nv, perf52w: 40 }).sources.price!.agrees], [false, false], 'and a difference is told')
  assert.equal(seen({}, { ...nv, perf52w: 200, price: 56.4 }).sources.price!.agrees, true, '+200% and +210% are nearly the same price')
  assert.equal(seen({ funds: undefined }).sources.owners!.other, undefined); assert.equal(seen({ funds: 90e6 }).sources.owners!.other, undefined, 'more than the company has')
  assert.equal(seen({}, nv, undefined, '2026-06-30').sources.owners!.other, undefined, 'a newer quarter is out')
  assert.deepEqual([seen({}, nv, undefined, '2026-12-31').institutions_own_pct, seen({}, nv, undefined, '2026-12-31').sources.owners], [66.7, { from: 'funds', at: '2026-12-31' }], 'fund reports from after the last reading stand alone')
  assert.equal(seen({ year_ago: [['2025-12-20', 17]] }).sources.price!.other, undefined, 'no close near enough to the day')
  const alone52 = seen({}, { price: 20, marketCap: 1050 }); assert.deepEqual([alone52.price_change_1y_pct, alone52.sources.price, alone52.institutions_own_pct, alone52.sources.owners], [9.9, { from: 'closes', at: READ }, 66.7, { from: 'funds', at: '2026-09-30' }], 'and the SEC fills in where Finviz has nothing')
  // A share split two for one in October: $36.40 a year ago is $18.20 now. A jump is read the way Finviz can confirm, or not at all.
  const halved = { year_ago: [['2025-12-31', 36.4]] as [string, number][], split: 2 }
  assert.deepEqual([seen(halved).sources.price!.other, seen(halved, { ...nv, perf52w: -45 }).sources.price!.other], [9.9, -45.1], 'a split, or a share that lost half its price')
  assert.deepEqual(seen(halved, { ...nv, perf52w: 60 }).sources.price, { from: 'finviz', at: READ }, 'neither: nothing is held against Finviz')
  assert.equal(seen(halved, { price: 20, marketCap: 1050 }).price_change_1y_pct, null, 'and nothing stands in for it')
  const since = seen({ last: ['2026-12-10', 60], year_ago: [['2025-12-31', 54.6]] }); assert.deepEqual([since.sources.price!.other, since.sources.owners!.other], [9.9, undefined], 'a split since the last file: the funds’ shares were counted before it')
  // Two listed classes are one company here and two lines for the funds.
  const twins = [company('AAA', 'Alpha Inc', 'Semiconductors', { ...nv, averageVolume: 9 }), company('AAB', 'Alpha Inc', 'Semiconductors', nv)]
  assert.deepEqual([seen({}, nv, twins).sources.owners!.other, seen({}, nv, twins).sources.price!.other], [undefined, 9.9])
}
// 5b. A company listed only at home stands beside the US-listed ones, with what its exchange publishes and no more.
{
  const home = (ticker: string, name: string, more: Partial<HomeCompany> = {}): HomeCompany => ({ ticker, name, industry: 'Electronic Components', country: 'Taiwan', exchange: 'TWSE', sources: { size: { from: 'twse', at: '2026-12-29' } }, market_cap_musd: 97_000, sales_musd: 230_000,
    sales_growth_pct: 41.4, return_pct: 9.3, return_basis: 'capital', gross_margin_pct: 6.1, trailing_pe: 13.5, loss_making: false, net_margin_pct: 2.4, price_to_sales: 0.4, ...more })
  const rows = [company('APH', 'Amphenol Corp', 'Electronic Components', { marketCap: 160_000, PS: 8, forwardPE: 30 }), company('TSM', 'Taiwan Semiconductor Manufacturing ADR', 'Semiconductors', { marketCap: 1_600_000 }, { country: 'Taiwan' })]
  const facts = companyFacts(rows, null, Date.parse(AT), null, [home('2317.TW', 'Hon Hai'), home('2330.TW', 'TSMC', { industry: 'Semiconductors', us_ticker: 'TSM' }), home('2303.TW', 'UMC', { industry: 'Semiconductors', us_ticker: 'UMC' })])
  assert.equal(facts.get('2330.TW'), facts.get('TSM'), 'a company in both lists is there once, and either ticker finds it')
  assert.ok(facts.has('2303.TW'), 'its US line is not in the list, so the home one stands')
  const hon = facts.get('2317.TW')!
  assert.deepEqual([hon.sales_rank, hon.industry_size, facts.get('APH')!.sales_rank], [1, 2, 2], 'one industry, ranked across markets')
  assert.deepEqual([hon.covered, hon.trailing_pe, hon.forward_pe, hon.pe_vs_peers_pct, hon.red_flags, hon.price_change_1y_pct], [true, 13.5, null, null, null, null], 'what its exchange does not publish is not known')
  // Its US line without accounts of its own takes the ones from home, each with its source, and keeps what it has. What turns
  // on the price of the share at home belongs to that share.
  const adr = company('TSM', 'Taiwan Semiconductor Manufacturing ADR', 'Semiconductors', { averageVolume: null as unknown as number }, { country: 'Taiwan' })
  const more = { from: 'twse' as const, at: '2026-12-29', values: { dividend: 1.4, debt: 0.2 } }
  const tsmc = home('2330.TW', 'TSMC', { industry: 'Semiconductors', us_ticker: 'TSM', more, sources: { size: { from: 'twse', at: '2026-12-29' }, return: { from: 'twse', at: '2026-09-30' }, earnings: { from: 'twse', at: '2026-12-29' } } })
  const f = companyFacts([adr, company('NVDA', 'Nvidia Corp', 'Semiconductors', { marketCap: 4e6, PS: 20 })], null, Date.parse(AT), null, [tsmc]).get('TSM')!
  assert.deepEqual([f.ticker, f.market_cap_musd, f.return_pct, f.debt_to_equity, f.sales_rank, f.trailing_pe, f.price_to_sales, f.more], ['TSM', 97_000, 9.3, 0.2, 1, null, null, null])
  assert.deepEqual([f.sources.size?.from, f.sources.return?.from, f.sources.earnings], ['twse', 'twse', undefined])
  // With its own accounts at the SEC, a gap in them stays a gap: the link beside its numbers opens that filing.
  const own = companyFacts([adr], { version: 2, retrieved_at: AT, newest_end: '2026-09-30', companies: { TSM: { accounts: { end: '2026-09-30', url: 'https://www.sec.gov/a', sales: 4e8 } } } }, Date.parse(AT), null, [tsmc]).get('TSM')!
  assert.deepEqual([own.gross_margin_pct, own.sources.margin, own.filing!.url], [null, undefined, 'https://www.sec.gov/a'])
  assert.deepEqual([facts.get('TSM')!.market_cap_musd, facts.get('TSM')!.sources.size?.from], [1_600_000, 'finviz'], 'a number it has is not replaced')
  const grid = map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Electronic Components'], where: { countries: ['Taiwan'] } }, { side: 'harmed', sub_sector: 'Power users', industries: ['Copper'] }, { side: 'beneficiary', sub_sector: 'Start-ups', none_listed: 'Private' }])
  const named = (exchange: string, ticker = '2317') => theme({ companies: [{ name: 'Foxconn', ticker, exchange, side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers' }] as unknown as InvestorTheme['companies'] })
  for (const [exchange, ticker] of [['TWSE', '2317'], ['Taiwan', '2317.TW']]) {
    const built = buildThemeScreen(named(exchange, ticker), grid, facts)!
    assert.deepEqual(built.companies.map((c) => [c.ticker, c.named, c.covered]), [['2317.TW', true, true]], 'a company the sources name by its home code is the one with numbers')
  }
  assert.deepEqual(buildThemeScreen(named('TSE'), grid, facts)!.companies.map((c) => [c.ticker, c.covered]), [['2317.TW', true], ['2317', false]], 'the same number in Tokyo is another company')
  // A source writes a listing its own way. Every market that is read at home finds the company with the numbers, once.
  const at = (country: string, exchange: string, us_ticker?: string) => ({ country, exchange, ...(us_ticker ? { us_ticker } : {}) })
  const world = companyFacts([company('BA', 'Boeing Co', 'Copper'), company('SKHY', 'SK Hynix ADR', 'Copper', {}, { country: 'South Korea' }), company('HDB', 'HDFC BANK LTD', 'Copper', {}, { country: 'India' }), company('IBN', 'ICICI Bank ADR', 'Copper', {}, { country: 'India' })], null, Date.parse(AT), null, [
    home('BA.L', 'BAE Systems', at('United Kingdom', 'LSE')), home('BT-A.L', 'BT Group', at('United Kingdom', 'LSE')), home('RR.L', 'Rolls-Royce', { ...at('United Kingdom', 'LSE'), industry: 'Aerospace & Defense' }), home('VOLV-B.ST', 'Volvo', at('Sweden', 'Nasdaq Stockholm')), home('005930.KS', 'Samsung Electronics', at('South Korea', 'KRX')),
    home('247540.KQ', 'EcoPro BM', at('South Korea', 'KOSDAQ')), home('000660.KS', 'SK Hynix', at('South Korea', 'KRX', 'SKHY'))])
  const makers = map([{ side: 'beneficiary', sub_sector: 'Grid makers', industries: ['Electronic Components', 'Copper'] }, { side: 'harmed', sub_sector: 'Power users', none_listed: 'None' }, { side: 'beneficiary', sub_sector: 'Start-ups', none_listed: 'Private' }])
  const cards = (name: string, ticker: string, exchange: string) => buildThemeScreen(theme({ companies: [{ name, ticker, exchange, side: 'beneficiary', sector: 'Industrials', sub_sector: 'Grid makers', note: 'Named', source_refs: ['a'] }] as unknown as InvestorTheme['companies'] }), makers, world)!.companies
  for (const [name, ticker, exchange, finds] of [['BAE Systems', 'BA', 'LSE', 'BA.L'], ['BAE Systems plc', 'BA.', 'London Stock Exchange', 'BA.L'], ['BT', 'BT.A', 'LSE', 'BT-A.L'], ['Volvo', 'VOLV B', 'Nasdaq Stockholm', 'VOLV-B.ST'], ['Samsung', '005930', 'KRX', '005930.KS'], ['Samsung Electronics', '005930.KS', 'KOSPI', '005930.KS'],
    ['EcoPro BM', '247540', 'KOSDAQ', '247540.KQ'], ['SK Hynix', '000660', 'KRX', 'SKHY'], ['Boeing', 'BA', 'NYSE', 'BA'], ['HDFC Bank', 'HDFCBANK', 'NSE', 'HDB'], ['ICICI Bank', 'ICICIBANK', 'NSE', 'IBN']]) {
    const all = cards(name, ticker, exchange)
    assert.deepEqual([all.length, all.filter((c) => c.named).map((c) => c.ticker), all.filter((c) => c.links![0].kind === 'named').length], [9, [finds], 1], `${name}, ${ticker} on ${exchange}`)
  }
  for (const [name, ticker, exchange] of [['Ridge Road', 'RR', 'LSE'], ['HDFC Life Insurance', 'HDFCLIFE', 'NSE'], ['HDFC Bank', 'HDFCBANK', 'Borsa Italiana']])
    assert.deepEqual(cards(name, ticker, exchange).filter((c) => c.named).map((c) => [c.ticker, c.covered]), [[ticker, false]], `${name} is none of them`)
}

// 6. The route, on a repository of its own so a refreshed board never changes this test.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-screen-'))
try {
  const board = JSON.parse(fs.readFileSync(path.join(repoRoot, 'frameworks/screener/fixtures/theme_board.json'), 'utf8'))
  const put = (rel: string, value: unknown) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), typeof value === 'string' ? value : JSON.stringify(value)) }
  put('screener/themes/board.json', board)
  fs.mkdirSync(path.join(root, 'frameworks/screener'), { recursive: true })
  fs.copyFileSync(path.join(repoRoot, 'frameworks/screener/theme_sources.json'), path.join(root, 'frameworks/screener/theme_sources.json'))
  const first = board.themes[0]
  const good = { schema_version: 'theme-screen-map/v1', as_of: '2026-12-30', themes: [{ theme_id: first.theme_id, rows: first.sectors.map((s: any) => ({ side: s.side, sub_sector: s.sub_sector, industries: ['Copper'] })), suppliers: [] }] }
  let rows: ScreenRow[] = []
  let failed: ScreenUniverse['failed'] = null
  let reads = 0
  const archive = { state: 'read' as const, days: 90, reports: 50_000, newest: AT }
  const app = Fastify()
  const alone = { ticker: '2317.TW', name: 'Hon Hai', industry: 'Copper', country: 'Taiwan', exchange: 'TWSE', sources: {}, market_cap_musd: 97_000 } as unknown as HomeCompany
  let trouble: 'slow' | 'fails' | null = null
  let us: Listed | undefined
  const reader = { id: 'sec-market:prices', name: 'US share prices (SEC)', state: 'current' as const, companies: 5_900, data_as_of: '2026-12-14' }
  registerThemeScreen(app, { repoRoot: root, patience: 50, universe: async () => { reads++; if (trouble === 'fails') throw new Error('disk'); if (trouble === 'slow') await new Promise((resolve) => { setTimeout(resolve, 400) }); return { rows, news: archive, failed, closed: true } }, filings: async () => null, sources: (listed) => { us = listed; return [reader] }, home: { Taiwan: { read: async () => ({ companies: [alone] }) }, Japan: { read: async () => null } } })
  const ask = async (query: string) => { const r = await app.inject({ url: `/api/swarm/theme-screen?${query}` }); return { status: r.statusCode, body: r.json() } }
  const here = `swarm=screener&theme=${first.theme_id}`
  assert.equal((await ask(`swarm=commodity&theme=${first.theme_id}`)).status, 404, 'a swarm that maps no companies has no screen')
  assert.equal((await ask('swarm=screener&theme=no-such-theme')).status, 404)
  assert.deepEqual((await ask(here)).body, { state: 'unmapped' })
  put('screener/themes/screen_map.json', '{ not json')
  assert.equal((await ask(here)).body.state, 'invalid')
  put('screener/themes/screen_map.json', good)
  // The sources tell how they do before there is a list. The news and what nothing reads any more follow with it.
  const sources = async (swarm = 'screener') => { const r = await app.inject({ url: `/api/swarm/theme-screen/sources?swarm=${swarm}` }); return r.statusCode === 200 ? r.json().rows : r.statusCode }
  assert.deepEqual([await sources(), await sources('commodity')], [[reader], 404])
  assert.deepEqual((await ask(here)).body, { state: 'loading' }, 'no company collected yet is not an empty theme, and Taiwan alone is not the list')
  failed = { retry_at: AT }
  assert.deepEqual((await ask(here)).body, { state: 'unavailable', retry_at: AT }, 'a collection that failed is not still loading'); assert.ok(isThemeScreenRead((await ask(here)).body))
  failed = null
  rows = [company('FCX', 'Freeport-McMoRan Inc', 'Copper', { marketCap: 60_000, PS: 2 }, { bad: [news('Fined', 'negative')], outlook: [news('Raised its outlook', 'positive')], signals: { guidance: [news('Raised its outlook', 'positive')] } }),
    company('SCCO', 'Southern Copper Corp', 'Copper', {}, { signals: { guidance: [news('Holds a call', 'unknown', '2026-12-21'), news('Cut its outlook', 'negative')] } })]
  const before = reads
  const [ok, again] = await Promise.all([ask(here), ask(here)])
  assert.equal(ok.body.state, 'ok'); assert.ok(isThemeScreenRead(ok.body)); assert.deepEqual(again.body, ok.body)
  assert.equal(reads, before + 1, 'readers at the same moment share one join')
  assert.deepEqual(ok.body.scope.home, [{ market: 'Taiwan', companies: 1 }, { market: 'Japan', companies: null }], 'a market not read yet is said to be missing')
  assert.equal(ok.body.scope.newest, AT); assert.deepEqual(ok.body.news, archive); assert.deepEqual(ok.body.undercut_by, []); assert.equal(ok.body.companies.find((c: any) => c.ticker === 'FCX').groups.length, first.sectors.length)
  const told = await sources(); assert.ok(told.every(isSourceStatusRow)); assert.deepEqual(told.map((r: any) => [r.id, r.state, r.data_as_of]), [['sec-market:prices', 'current', '2026-12-14'], ['news', 'current', archive.newest], ['finviz', 'not_used', undefined]])
  assert.deepEqual([us!.of, us!.company('FCX') !== us!.company('SCCO'), us!.company('2317.TW'), us!.company('XYZ')], [2, true, undefined, undefined], 'counted by the companies of the US list')
  // A new list that is slow or fails leaves the last one on screen, and the reader waits a moment at most.
  const clock = Date.now; const warn = console.warn; const said: string[] = []; console.warn = (text: string) => { said.push(text) }
  try {
    for (const [what, minutes] of [['fails', 2], ['slow', 4]] as const) {
      trouble = what; Date.now = () => clock() + minutes * 60_000
      const began = clock(); const seen = reads; const kept = await ask(here)
      assert.deepEqual([kept.status, kept.body.state, reads - seen, clock() - began < 300], [200, 'ok', 1, true], what); assert.deepEqual(kept.body.companies, ok.body.companies)
    }
    assert.deepEqual(said, ['[theme-screen] the companies could not be put together: disk'], 'a failure leaves a trace')
    await new Promise((resolve) => { setTimeout(resolve, 450) })
    // Its numbers stand with their own dates. Its news does not: after five minutes it cannot say that nothing bad came out.
    for (const [what, minutes, state] of [['slow', 10, 'reading'], ['fails', 20, 'failed']] as const) {
      trouble = what; Date.now = () => clock() + minutes * 60_000
      const { body } = await ask(here); assert.ok(isThemeScreenRead(body)); assert.equal(body.news.state, state, what)
      const row = (await sources()).find((r: any) => r.id === 'news'); assert.deepEqual([row.state, row.data_as_of], [state === 'failed' ? 'failed' : 'running', AT], 'the list of sources says the same')
      assert.ok(body.companies.length && body.companies.every((c: any) => [c.red_flags, c.legal, c.guidance, c.contracts, c.capacity].every((v) => v === null || v.length > 0)), what)
      assert.deepEqual(body.companies.find((c: any) => c.ticker === 'FCX').legal.map((n: any) => n.headline), ['Fined'], 'a bad report it holds is still true')
      assert.deepEqual(['FCX', 'SCCO'].map((t) => body.companies.find((c: any) => c.ticker === t).guidance?.map((n: any) => n.headline)), [undefined, ['Holds a call', 'Cut its outlook']], 'a good outlook is not')
      assert.deepEqual(body.companies.map((c: any) => c.market_cap_musd), ok.body.companies.map((c: any) => c.market_cap_musd))
      await new Promise((resolve) => { setTimeout(resolve, 450) })
    }
    // With no list at all yet a failure is told, not shown as loading for ever, and the next reader tries again.
    const cold = Fastify(); let ill = true
    registerThemeScreen(cold, { repoRoot: root, universe: async () => { if (ill) throw new Error('disk'); return { rows, news: archive, failed: null } }, filings: async () => null })
    const first = await cold.inject({ url: `/api/swarm/theme-screen?${here}` }); assert.deepEqual([first.statusCode, first.json()], [200, { state: 'unavailable', retry_at: null }])
    ill = false; assert.equal((await cold.inject({ url: `/api/swarm/theme-screen?${here}` })).json().state, 'ok'); await cold.close()
  } finally { Date.now = clock; console.warn = warn; trouble = null }
  // A company listed only in Europe, from its fund reports and its yearly report to the answer the page reads.
  {
    const listed = EUROPE.filter((c) => c.ticker === 'SU.PA'); assert.equal(listed.length, 1)
    const year = (now: number, prior = now) => ({ now, prior })
    const { companies } = europeCompanies({ held: { sets: [], shares: { [listed[0].isin]: { lei: 'L', prices: [['2026-09-30', 260]] } } }, certificates: { files: [], closes: {} },
      accounts: { L: { json: 'https://filings.xbrl.org/su.json', page: 'https://filings.xbrl.org/su', added: '2026-03-01', book: { start: '2025-01-01', end: '2025-12-31', currency: 'EUR', shares: 5.6e8, sales: year(4e10, 3.8e10), gross: year(1.7e10), operating: year(6.5e9), profit: year(4.4e9), equity: year(3e10), later: year(1.5e10) } } } },
    { EUR: { on: () => 1.1, over: () => 1.1 } as unknown as InDollars }, Date.parse(AT), listed)
    put('screener/themes/screen_map.json', { ...good, themes: [{ ...good.themes[0], rows: good.themes[0].rows.map((r: any) => ({ ...r, industries: [listed[0].industry] })) }] })
    const whole = Fastify(); let read: { companies: HomeCompany[] } | null = { companies: [] }
    let status: SourceStatus = { state: 'failed', step: null, since: AT, read_at: null, whole: false, error: 'HTTP 503', retry_at: AT, every_hours: 24 }
    registerThemeScreen(whole, { repoRoot: root, universe: async () => ({ rows, news: archive, failed: null }), filings: async () => null, home: { Europe: { read: async () => read, status: () => status } } })
    const see = async () => (await whole.inject({ url: `/api/swarm/theme-screen?${here}` })).json()
    const without = await see(); assert.deepEqual([without.scope.home, without.companies.filter((c: any) => c.ticker === 'SU.PA')], [[{ market: 'Europe', companies: null, reading: { step: null, failed: true, retry_at: AT } }], []], 'nobody from a market that is not read yet')
    assert.ok(isThemeScreenRead(without)); read = { companies }; status = { ...status, state: 'partly' }; const real = Date.now; Date.now = () => real() + 120_000
    try {
      const body = await see(); const su = body.companies.find((c: any) => c.ticker === 'SU.PA')
      assert.ok(isThemeScreenRead(body)); assert.deepEqual(body.scope.home, [{ market: 'Europe', companies: 1, reading: { step: null, failed: true, retry_at: AT } }], 'some companies are not the whole market')
      assert.deepEqual([su.country, su.exchange, su.gross_margin_pct, su.sources.margin, su.more.values.operating_margin, su.more.from, su.more.at, su.filing.url], ['France', 'Euronext Paris', 42.5, { from: 'annual', at: '2025-12-31' }, 16.3, 'annual', '2025-12-31', 'https://filings.xbrl.org/su'])
      // Tried again: still said, also where an earlier read had been a full one.
      status = { ...status, state: 'reading', step: 'exchange rates', read_at: AT, retry_at: null }; Date.now = () => real() + 240_000
      assert.deepEqual((await see()).scope.home, [{ market: 'Europe', companies: 1, reading: { step: 'exchange rates', failed: false, retry_at: null } }])
      // Read again a day later: what is there is the whole market, so nothing is missing meanwhile.
      status = { ...status, whole: true, error: null }; Date.now = () => real() + 360_000
      assert.deepEqual((await see()).scope.home, [{ market: 'Europe', companies: 1 }])
    } finally { Date.now = real; await whole.close(); put('screener/themes/screen_map.json', good) }
  }
  // The browser refuses a shape it does not know.
  const bent = structuredClone(ok.body); bent.companies[0].groups = [99]; assert.equal(isThemeScreenRead(bent), false)
  const mute = structuredClone(ok.body); delete mute.news.state; assert.equal(isThemeScreenRead(mute), false)
  const text = structuredClone(ok.body); text.companies[0].forward_pe = '18'; assert.equal(isThemeScreenRead(text), false)
  await app.close()
} finally { fs.rmSync(root, { recursive: true, force: true }) }
console.log('theme-screen: membership, honest gaps, companies not share classes, names, two sources, route')
