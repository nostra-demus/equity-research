// A US company's missing annual and quarterly report, fetched from the SEC (company-filings.ts). What matters most is
// what it must NOT do: add a second copy, add another company's filing, add a page without accounts, or start a paid
// analysis. Temp folders and stubbed pages; no network.
// Run: npx tsx test/company-filings.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Fastify from 'fastify'

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'company-filings-'))
process.env.ENGINE_REPO_ROOT = TMP
const { addMissingReports, annualExhibit, newestReports, registerFilingLinks } = await import('../src/company-filings')
const { analyzeTicker } = await import('../src/data-status')
const { fetchedFiling } = await import('../src/config')

let passed = 0
async function check(name: string, fn: () => Promise<void> | void) {
  try { await fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

// Month ends counted back from today, because a report's age is measured against today.
const monthEnd = (back: number) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back + 1, 0)).toISOString().slice(0, 10) }
const YEAR = monthEnd(11), QUARTER = monthEnd(2)
const ACCOUNTS = '<html><body><p>Consolidated balance sheet</p><td><b>Total</b>&#160;<b>assets</b></td><td>1,234</td></body></html>'
const COVER = '<html><body><p>The accounts are in our annual report to shareholders, exhibit 13.</p></body></html>'
const row = (form: string, period: string, n: number, page = `acme-${n}.htm`) => ({ form, period, filed: period, accession: `0000000007-26-${String(n).padStart(6, '0')}`, page })
type Row = ReturnType<typeof row>
const filer = (rows: Row[], name = 'ACME HOLDINGS CO') => ({ name, filings: { recent: {
  form: rows.map((r) => r.form), reportDate: rows.map((r) => r.period), filingDate: rows.map((r) => r.filed),
  accessionNumber: rows.map((r) => r.accession), primaryDocument: rows.map((r) => r.page),
} } })
const BOTH = [row('8-K', QUARTER, 1), row('10-Q', QUARTER, 2), row('10-Q', monthEnd(5), 3), row('10-K/A', YEAR, 4), row('10-K', YEAR, 5), row('10-K', monthEnd(23), 6)]
const US = { ticker: 'ACME', exchange: 'NYSE', currency: 'USD', companyName: 'Acme Holdings Co' }

let folders = 0
function company(files: Record<string, string> = { 'Acme deck.txt': 'Investor presentation' }) {
  const folder = `ACME${folders++}`
  fs.mkdirSync(path.join(TMP, 'data', folder), { recursive: true })
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(TMP, 'data', folder, name), text)
  const asked: string[] = []
  const run = (sec: { filer?: unknown; pages?: Record<string, string>; down?: boolean }, listing: any = US, now = Date.now()) => addMissingReports(folder, {
    now: () => new Date(now), identify: async () => listing,
    fetchFn: (async (url: string, init: any) => {
      asked.push(url)
      assert.ok(!/@/.test(JSON.stringify(init?.headers)), 'no contact address goes out')
      if (sec.down) return new Response('', { status: 403 })
      if (url.endsWith('company_tickers_exchange.json')) return new Response(JSON.stringify({ fields: ['cik', 'name', 'ticker', 'exchange'], data: [[7, 'Acme', 'ACME', 'NYSE']] }))
      if (url.includes('/submissions/')) return new Response(JSON.stringify(sec.filer ?? filer(BOTH)))
      return new Response(sec.pages?.[url.slice(url.lastIndexOf('/') + 1)] ?? ACCOUNTS)
    }) as unknown as typeof fetch,
  })
  const names = () => fs.readdirSync(path.join(TMP, 'data', folder)).filter((n) => fetchedFiling(n)).sort()
  return { folder, asked, run, names }
}

await check('when the SEC does not answer, nothing changes and nothing throws', async () => {
  const c = company()
  assert.deepEqual(await c.run({ down: true }), [])
  assert.deepEqual(c.names(), [])
  assert.equal((await c.run({})).length, 2, 'and the next look asks again')
})

await check('both missing reports come in, byte for byte, and the list counts them as recent', async () => {
  const c = company()
  const added = await c.run({})
  assert.deepEqual(added, [`ACME annual report 10-K ${YEAR} (SEC).htm`, `ACME quarterly report 10-Q ${QUARTER} (SEC).htm`])
  assert.equal(fs.readFileSync(path.join(TMP, 'data', c.folder, added[0]), 'utf8'), ACCOUNTS)
  const { coverage } = await analyzeTicker(c.folder)
  for (const [key, months] of [['annual', 11], ['interim', 2]] as const) {
    const g = coverage.find((x) => x.key === key)!
    assert.deepEqual([g.present, g.stale, g.ageMonths], [true, false, months], key)
  }
})

await check('a second look within the hour asks nobody, and a later one adds no second copy', async () => {
  const c = company()
  await c.run({})
  const asked = c.asked.length
  await c.run({})
  assert.equal(c.asked.length, asked)
  assert.deepEqual(await c.run({}, US, Date.now() + 2 * 3_600_000), [])
  assert.equal(c.names().length, 2)
})

await check('a report the person already added is not fetched again, an older one is not enough', async () => {
  const c = company({ [`Acme 10-K FY${YEAR.slice(2, 4)}.pdf`]: 'x', [`Acme 10-Q Q1 ${Number(QUARTER.slice(0, 4)) - 1}.pdf`]: 'x' })
  assert.deepEqual(await c.run({}), [`ACME quarterly report 10-Q ${QUARTER} (SEC).htm`])
})

await check('another company behind the same ticker is refused', async () => {
  const c = company()
  assert.deepEqual(await c.run({ filer: filer(BOTH, 'ZENITH MINERALS CORP') }), [])
})

await check('a listing outside the US, or one with no known name, is not asked about', async () => {
  for (const listing of [{ ...US, exchange: 'NSE', currency: 'INR' }, { ...US, companyName: null }, null]) {
    const c = company()
    assert.deepEqual(await c.run({}, listing), [])
    assert.equal(c.asked.length, 0)
  }
})

await check('a folder with nothing in it stays empty, so a run still stops and asks', async () => {
  for (const files of [{}, { 'Acme deck.pdf': '' }]) assert.deepEqual(await company(files).run({}), [])
})

await check('a company that stopped filing keeps its gap', async () => {
  const c = company()
  assert.deepEqual(await c.run({ filer: filer([row('10-K', monthEnd(30), 1), row('10-Q', monthEnd(20), 2)]) }), [])
})

await check('accounts kept in exhibit 13 come in with the report', async () => {
  const c = company()
  const index = '<tr><td>1</td><td>10-K</td><td><a href="/ix?doc=/Archives/edgar/data/7/1/acme-5.htm">acme-5.htm</a></td><td>10-K</td></tr><tr><td>4</td><td>EX-13 ANNUAL REPORT</td><td><a href="/Archives/edgar/data/7/1/ex13.htm">ex13.htm</a></td><td>EX-13.1</td></tr>'
  const only = filer([row('10-K', YEAR, 5)])
  assert.deepEqual(await c.run({ filer: only, pages: { 'acme-5.htm': COVER, '0000000007-26-000005-index.htm': index } }),
    [`ACME annual report 10-K ${YEAR} (SEC).htm`, `ACME annual report 10-K exhibit 13 ${YEAR} (SEC).htm`])
  assert.ok(c.asked.at(-1)!.endsWith('/000000000726000005/ex13.htm'))
})

await check('a report whose accounts cannot be found is not passed off as one', async () => {
  const c = company()
  const only = filer([row('10-K', YEAR, 5), row('10-Q', QUARTER, 2)])
  assert.deepEqual(await c.run({ filer: only, pages: { 'acme-5.htm': COVER, 'acme-2.htm': COVER, '0000000007-26-000005-index.htm': '<tr><td>EX-21</td></tr>' } }), [])
  assert.equal(annualExhibit('<tr><td>EX-13</td><td>paper only</td></tr>'), null)
  assert.equal(annualExhibit('<tr><td><a href="ex13.htm">ex13.htm</a></td><td>EX-13</td></tr>'), 'ex13.htm', 'a link with no folder in front is one too')
})

await check('the newest report counts, an amendment does not, and a strange file name is never asked for', () => {
  const found = newestReports(7, filer([...BOTH, row('10-K', monthEnd(1), 9, '../../etc/passwd.htm')]))
  assert.equal(found.get('annual_filing')?.period, YEAR)
  assert.equal(found.get('annual_filing')?.form, '10-K')
  assert.equal(found.get('annual_filing')?.url, 'https://www.sec.gov/Archives/edgar/data/7/000000000726000005/acme-5.htm')
  assert.throws(() => newestReports(7, { filings: {} }))
})

await check('only a file the engine fetched is known as one, so only those arrive without starting an analysis', () => {
  assert.equal(fetchedFiling('/data/ACME/ACME annual report 10-K 2025-12-31 (SEC).htm'), '2025-12-31')
  for (const name of ['Acme 10-K 2025.pdf', 'ACME annual report 10-K 2025-12-31.htm', 'nostra_live_price.txt']) assert.equal(fetchedFiling(name), null)
})

await check('a filing opens on its report, on its index where the report is not known, and never on another site', async () => {
  let down = false; const asked: string[] = []
  const app = Fastify()
  registerFilingLinks(app, (async (url: string, init: any) => { asked.push(url); assert.ok(!/@/.test(JSON.stringify(init?.headers))); return down ? new Response('', { status: 403 }) : new Response(JSON.stringify(filer([row('10-Q', QUARTER, 2, 'acme-q3.htm'), row('10-K', YEAR, 5, '//evil.test/x.htm')]))) }) as unknown as typeof fetch)
  const open = async (at: string) => { const r = await app.inject(`/api/screener/filing/${at}`); return r.statusCode === 302 ? r.headers.location : r.statusCode }
  const folder = (n: number) => `https://www.sec.gov/Archives/edgar/data/7/00000000072600000${n}/`
  assert.equal(await open('7/0000000007-26-000002'), `${folder(2)}acme-q3.htm`)
  assert.equal(await open('7/0000000007-26-000005'), `${folder(5)}0000000007-26-000005-index.htm`, 'a strange page name is never followed')
  assert.equal(await open('7/0000000007-26-000009'), `${folder(9)}0000000007-26-000009-index.htm`)
  assert.deepEqual(asked, ['https://data.sec.gov/submissions/CIK0000000007.json'], 'one read answers for all of a company’s filings')
  for (const bad of ['0/0000000007-26-000002', '7/12', 'x/0000000007-26-000002', '7/0000000007-26-000002%2F..', '12345678901/0000000007-26-000002']) assert.equal(await open(bad), 404, bad)
  down = true
  assert.equal(await open('8/0000000008-26-000001'), 'https://www.sec.gov/Archives/edgar/data/8/000000000826000001/0000000008-26-000001-index.htm', 'a refusal still leads to the filing')
  await app.close()
})

fs.rmSync(TMP, { recursive: true, force: true })
console.log(`\ncompany-filings: ${passed} checks passed`)
