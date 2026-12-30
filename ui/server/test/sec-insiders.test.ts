// Insider buying from the SEC's quarterly files (sec-insiders.ts).
// It proves: the files are found by their links and each is read once; only officers and directors who paid at least
// $10,000 in one report are counted, each once; no purchase among a company's reports is a zero, and no report is no
// answer, and neither is one that may have had one more buyer; nothing is said with a quarter missing or a year that is long over; the oldest quarter stays until the newest is
// there; and a file without trades is a fault, not a market in which nobody bought.
// Run: npx tsx test/sec-insiders.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createSecInsiders, insiderSets, insiderTrades, readInsiders, type SecInsiders } from '../src/sec-insiders'
import { zip } from './zip-file'

const NOW = Date.parse('2026-12-30T08:00:00Z'); const DAY = 86_400_000
const table = (head: string[], rows: (string | number)[][]) => [head, ...rows].map((r) => r.join('\t')).join('\n')
/** Reports as [company, people, trades, more]. A person is [number, role], a trade [day, code, shares, price]. */
type Report = [cik: number, people: [number, string][], trades: [string, string, number, number | string][], more?: { form?: string; filed?: string; corrects?: string; as?: string }]
const quarter = (reports: Report[]) => zip({
  'FORM_345_readme.htm': 'x',
  'SUBMISSION.tsv': table(['ACCESSION_NUMBER', 'FILING_DATE', 'DATE_OF_ORIG_SUB', 'DOCUMENT_TYPE', 'ISSUERCIK', 'ISSUERNAME', 'ISSUERTRADINGSYMBOL'], reports.map(([cik, , , more], i) => [`r${i}`, more?.filed ?? '01-AUG-2026', more?.corrects ?? '', more?.form ?? '4', String(cik).padStart(10, '0'), 'X', more?.as ?? 'N/A'])),
  'REPORTINGOWNER.tsv': table(['ACCESSION_NUMBER', 'RPTOWNERCIK', 'RPTOWNERNAME', 'RPTOWNER_RELATIONSHIP'], reports.flatMap(([, people], i) => people.map(([who, role]) => [`r${i}`, String(who).padStart(10, '0'), 'N', role]))),
  'NONDERIV_TRANS.tsv': table(['ACCESSION_NUMBER', 'NONDERIV_TRANS_SK', 'TRANS_DATE', 'TRANS_CODE', 'TRANS_SHARES', 'TRANS_PRICEPERSHARE'], reports.flatMap(([, , trades], i) => trades.map(([day, code, shares, price], n) => [`r${i}`, n, day, code, shares, price]))),
})
const link = (q: string) => `/files/structureddata/data/insider-transactions-data-sets/${q}_form345.zip`
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-insiders-'))
try {
  // 1. The files, by their links. The folder on the SEC's site is not the same for every quarter.
  const page = ['2025q3', '2025q4', '2026q2', '2026q1'].map((q) => `<a href="${link(q)}">x</a>`).join('') + '<a href="/files/other/2026q3_form345.zip">x</a><a href="/files/2026q3_form13f.zip">x</a><a href="https://elsewhere.example/2026q4_form345.zip">x</a>'
  assert.deepEqual(insiderSets(page).map((s) => s.end), ['2026-09-30', '2026-06-30', '2026-03-31', '2025-12-31', '2025-09-30'])
  assert.equal(insiderSets(page)[0].url, 'https://www.sec.gov/files/other/2026q3_form345.zip')

  { // 2. One quarter: who counts.
    const file = path.join(dir, 'one.zip'); const read = async (reports: Report[]) => { fs.writeFileSync(file, quarter(reports)); return readInsiders(file, '2026-09-30') }
    const seller: Report = [99, [[990, 'Officer']], [['05-AUG-2026', 'S', 1000, 50]]]
    const got = await read([seller,
      [1, [[11, 'Director']], [['03-AUG-2026', 'P', 500, 15], ['04-AUG-2026', 'P', 500, 15]]], // $15,000 in two trades
      [1, [[11, 'Director']], [['20-AUG-2026', 'P', 1000, 15]]], // the same person again
      [1, [[12, 'Officer'], [7, 'TenPercentOwner'], [13, 'Director,TenPercentOwner']], [['05-AUG-2026', 'P', 1000, 15]]], // one report by three
      [2, [[21, 'Officer']], [['05-AUG-2026', 'P', 100, 15]]], // $1,500
      [2, [[22, 'TenPercentOwner']], [['05-AUG-2026', 'P', 1e6, 15]]], // an investor
      [2, [[23, 'Officer']], [['05-AUG-2026', 'A', 1000, 15], ['05-AUG-2026', 'M', 1000, 15], ['05-AUG-2026', 'F', 1000, 15], ['05-AUG-2026', 'S', 1000, '']], { as: 'NYSE: TWO.A, TWO' }], // granted, for an option, for tax, a sale without a price
      [3, [[31, 'Officer']], []], // a first report without a trade
      [4, [[41, 'Officer']], [['05-AUG-2026', 'P', 1000, '']]], [4, [[42, 'Officer']], [['05-AUG-2036', 'P', 1000, 15]]], // no price, a day that has not come
      [5, [[51, 'Officer']], [['05-AUG-2026', 'S', 1000, 50]], { form: '4/A', filed: '20-AUG-2026', corrects: '06-AUG-2026' }], [5, [[51, 'Officer']], [], { form: '3/A', corrects: '06-AUG-2026' }]])
    const on = '2026-08-01'
    assert.deepEqual(got, { 99: { sold: [[[990], '2026-08-05', on]] }, 1: { bought: [[[11], '2026-08-04', on], [[11], '2026-08-20', on], [[12, 13], '2026-08-05', on]] }, 2: { as: 'TWO-A TWO' }, 3: {},
      4: { open: [[[41], on, on], [[42], on, on]] }, 5: { sold: [[[51], '2026-08-05', '2026-08-06']], fixed: [[[51], '2026-08-06', 'S']] } })
    await assert.rejects(read([seller]), /no insider trades/, 'nobody bought in the whole market: that is a fault')
    await assert.rejects(read([[1, [[11, 'A new word']], [['03-AUG-2026', 'P', 500, 150], ['03-AUG-2026', 'S', 500, 150]]]]), /no insider trades/)
  }

  { // 3. Who is told, and when nobody can say.
    const end = '2026-09-30'; const on = '2026-08-06'; const day = '2026-08-05'
    const tell = (reports: object, tickers: [string, number][] = [['X', 1]], older: object = {}) => insiderTrades({ version: 1, retrieved_at: '', tickers, sets: [end, '2026-06-30', '2026-03-31', '2025-12-31'].map((e, i) => ({ end: e, companies: (i ? i === 3 ? older : {} : reports) as SecInsiders['sets'][0]['companies'] })) }, NOW)
    const told = (...args: Parameters<typeof tell>) => { const t = tell(...args).get('X'); return t && [t.bought, t.sold] }
    assert.deepEqual(told({ 1: { bought: [[[100], day, on], [[50, 100], day, on], [[7], day, on]] } }), [2, 0], 'alone once, and once with the fund: one person')
    assert.deepEqual(told({ 1: { bought: [[[5], day, on], [[6], day, on], [[5, 6], day, on]] } }), [1, 0])
    const T: [string, number][] = [['T', 2], ['TPC', 1], ['X', 1]]; assert.deepEqual([tell({ 1: {}, 2: { bought: [[[9], day, on]] } }, T).get('TPC')!.bought, tell({ 2: { bought: [[[9], day, on]] } }, T).get('TPC')], [0, undefined], 'nobody else’s buyers')
    // A correction that shows no purchase any more, also one from a later quarter.
    assert.equal(told({ 1: { fixed: [[[9], '2025-11-06', 'S']] } }, undefined, { 1: { bought: [[[9], '2025-11-05', '2025-11-06']] } }), undefined, 'one report says so and the other does not')
    assert.deepEqual(told({ 1: { bought: [[[9], day, on], [[9], day, on]], fixed: [[[9], on, 'P']] } }), [1, 0], 'it still shows it'); assert.deepEqual(told({ 1: { bought: [[[9], day, on]], fixed: [[[9], '2026-07-01', ''], [[8], on, '']] } }), [1, 0], 'another report, another person')
    assert.deepEqual(told({ 1: { sold: [[[9], day, on], [[8], day, on]], fixed: [[[9], null, 'P']] } }), [0, 1])
    assert.equal(told({ 1: { open: [[[9], on, on]] } }), undefined, 'a purchase without a price'); assert.equal(told({ 1: { open: [[[9], on, on]], bought: [[[8], day, on]] } }), undefined, 'one or two'); assert.deepEqual(told({ 1: { open: [[[9], on, on]], bought: [[[9], day, on]] } }), [1, 0])
    // A number that is on no list now, with trades under the same ticker.
    const old = { 77: { as: 'X XB', bought: [[[9], '2025-11-05', '2025-11-06']] } }
    assert.equal(told({ 1: {} }, undefined, old), undefined, 'they can be the same company’s'); assert.equal(told({ 1: {} }, [['XC', 1], ['XB', 1], ['X', 1]], { 77: { ...old[77], as: 'XB' } }), undefined, 'nor by its other class'); assert.deepEqual(told({ 1: {} }, [['X', 1], ['Y', 77]], old), [0, 0], 'another company, which wrote the wrong ticker'); assert.deepEqual(told({ 1: {} }, undefined, { 77: { as: 'X' } }), [0, 0])
  }

  // 4. The reader: four quarters, a year.
  const buy = (cik: number, who: number, day: string): Report => [cik, [[who, 'Director']], [[day, 'P', 1000, 15]]]
  const sell = (cik: number, who: number, day: string): Report => [cik, [[who, 'Officer']], [[day, 'S', 1000, 15]]]
  const sets: Record<string, Report[]> = {
    '2025q3': [buy(9, 91, '01-SEP-2025'), sell(9, 92, '01-SEP-2025')],
    '2025q4': [buy(1, 11, '30-SEP-2025'), buy(1, 12, '10-NOV-2025'), sell(1, 13, '10-NOV-2025')], // the first of them a day before the year
    '2026q1': [buy(1, 12, '10-FEB-2026'), sell(2, 21, '10-FEB-2026')],
    '2026q2': [buy(3, 31, '10-MAY-2026'), sell(1, 13, '10-MAY-2026'), sell(1, 14, '10-MAY-2026')],
    '2026q3': [buy(1, 15, '10-AUG-2026'), sell(2, 21, '10-AUG-2026'), sell(4, 41, '10-AUG-2026')],
  }
  const tickers = [[1, 'BRK-B', 'NYSE'], [1, 'BRK-A', 'NYSE'], [2, 'TWO', 'NYSE'], [3, 'HOLD', 'NYSE'], [4, 'HOLD', 'NYSE'], [5, 'NONE', 'NYSE'], [9, 'OLD', 'NYSE'], [2, 'ONE-PB', 'NYSE']]
  const file = path.join(dir, 'sec-insiders.json'); const asked: string[] = []; let clock = NOW; let missing = '2026q2'; let listed = Object.keys(sets)
  const deps = { now: () => clock, wait: async () => {}, fetchJson: async () => ({ fields: ['cik', 'name', 'ticker', 'exchange'], data: tickers.map(([cik, t, x]) => [cik, 'x', t, x]) }),
    fetchText: async () => listed.map((q) => `<a href="${link(q)}">x</a>`).join(''),
    download: async (url: string, to: string) => { const q = url.slice(-18, -12).replace(/^\//, ''); asked.push(q); if (q === missing) return false; fs.writeFileSync(to, quarter(sets[q])); return true } }
  const reader = createSecInsiders(file, deps); const now = async () => insiderTrades((await reader.read())!, clock)
  await reader.read(); await reader.settled()
  assert.deepEqual([asked, reader.status().state], [['2025q4', '2026q1', '2026q2', '2026q3'], 'partly']); assert.match(reader.status().error!, /2026q2_form345\.zip is not there/)
  assert.equal((await now()).size, 0, 'with a quarter missing nobody can say that no one bought')
  missing = ''; clock += DAY; asked.length = 0; await reader.read(); await reader.settled(); assert.deepEqual([asked, reader.status().state], [['2026q2'], 'read'])
  const end = '2026-09-30'
  assert.deepEqual([...await now()], [['BRK-B', { bought: 2, sold: 2, end }], ['BRK-A', { bought: 2, sold: 2, end }], ['TWO', { bought: 0, sold: 1, end }], ['HOLD', { bought: 1, sold: 1, end }]], 'people, each once; a true zero; both holding companies of a ticker; nothing for a company without a report')
  const [row] = reader.rows({ of: 9, company: (t) => (t.startsWith('BRK') ? deps : { t }) }); assert.deepEqual([row.state, row.companies, row.of, row.data_as_of], ['current', 3, undefined, end])

  { // 5. A new quarter that is not there yet, then one with far too little, then the whole one. A restart keeps all of it.
    listed = [...listed, '2026q4']; sets['2026q4'] = [buy(2, 22, '10-NOV-2026')]; missing = '2026q4'; clock = Date.parse('2027-01-20T08:00:00Z'); asked.length = 0
    await reader.read(); await reader.settled(); assert.deepEqual([asked, reader.status().state, (await now()).get('TWO')], [['2026q4'], 'partly', { bought: 0, sold: 1, end }], 'the last whole year stays')
    missing = ''; clock += DAY; await reader.read(); await reader.settled(); assert.match(reader.status().error!, /no insider trades/); assert.equal((await now()).get('TWO')!.end, end)
    sets['2026q4'] = [buy(2, 22, '10-NOV-2026'), sell(1, 13, '10-NOV-2026'), sell(4, 41, '10-NOV-2026')]; clock += DAY; await reader.read(); await reader.settled(); await reader.close()
    const again = createSecInsiders(file, { ...deps, fetchText: async () => assert.fail('it was just read') }); const kept = (await again.read())!
    assert.deepEqual([again.status().state, kept.sets.map((s) => s.end), insiderTrades(kept, clock).get('TWO')], ['read', ['2026-12-31', end, '2026-06-30', '2026-03-31'], { bought: 1, sold: 1, end: '2026-12-31' }])
    assert.equal(insiderTrades(kept, Date.parse('2027-07-01T00:00:00Z')).size > 0, true); assert.equal(insiderTrades(kept, Date.parse('2027-08-01T00:00:00Z')).size, 0, 'a year that is long over is not the last one')
    assert.equal(insiderTrades({ ...kept, sets: [] } as SecInsiders, clock).size, 0); await again.close()
  }
  console.log('sec-insiders: all passed')
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
