// A US-listed company's own annual and quarterly report, straight from the SEC, put in its data folder when the
// folder has none as recent. The SEC is the audited source itself (CLAUDE.md §4), free, with no key; it allows ten
// requests a second and this asks for a handful per company, at most once an hour.
//
// The file is the filing's own page, byte for byte. Nothing is added when it is not certain what it is: the listing
// must be a US one, the filer's name must fit, and the document must hold a balance sheet. No other country is
// covered here: a company's home regulator is a different source with its own terms.

import fs from 'node:fs'
import path from 'node:path'
import type { FastifyInstance } from 'fastify'
import { DATA_DIR, fetchedFiling } from './config'
import { analyzeTicker, monthsSince, poolDocuments } from './data-status'
import { SEC_TICKERS_URL, parseTickers } from './filing-facts'
import { identifyListing, type Listing, type MarketPriceDeps } from './market-price'
import { listingCountry, namesMatch, nameTokens } from './news/equity-quote'
import { normTicker } from './news/symbology'
import { safeSubjectSegment } from './sandbox'
import type { ClassifiedFile, FileType } from './types'

export interface SecReport { form: string; period: string; filed: string; accession: string; url: string }
interface Kind {
  type: FileType
  words: string
  forms: string[]
  /** A folder's newest report that trails the SEC's by this many months is an earlier one, not the same one dated
   *  loosely: a name that says only "FY25" can be read up to nine months early. */
  behind: number
  /** Older than this, the company has stopped filing here and an old report would pass for a recent one. */
  oldest: number
}
const KINDS: Kind[] = [
  { type: 'annual_filing', words: 'annual report', forms: ['10-K', '20-F'], behind: 10, oldest: 18 },
  { type: 'quarterly_filing', words: 'quarterly report', forms: ['10-Q'], behind: 2, oldest: 9 },
]

export interface FilingDeps extends MarketPriceDeps {
  files?: ClassifiedFile[]
  identify?: () => Promise<Listing | null>
}

const ASK_AGAIN_MS = 60 * 60_000
const LINK_TIMEOUT_MS = 8_000
const TICKERS_KEPT_MS = 24 * 60 * 60_000
const TIMEOUT_MS = 60_000
const MAX_BYTES = 40_000_000

async function read(url: string, fetchFn: typeof fetch, signal: AbortSignal): Promise<Buffer> {
  // The reader says what it is and gives no contact: the owner's address is not to be sent (2026-12-30).
  const response = await fetchFn(url, { signal, headers: { 'User-Agent': 'Nostra-Research/1.0 (company filings reader)' } })
  if (!response.ok) { await response.body?.cancel(); throw new Error(`The SEC answered HTTP ${response.status}.`) }
  if (Number(response.headers.get('content-length')) > MAX_BYTES) { await response.body?.cancel(); throw new Error('The SEC file is larger than expected.') }
  const body = Buffer.from(await response.arrayBuffer())
  if (body.length > MAX_BYTES) throw new Error('The SEC file is larger than expected.')
  return body
}

/** The newest report of each kind in a filer's own list of filings. Amendments are partial, so they do not count. */
export function newestReports(cik: number, raw: unknown): Map<FileType, SecReport> {
  const recent = (raw as any)?.filings?.recent
  const found = new Map<FileType, SecReport>()
  if (!Array.isArray(recent?.form)) throw new Error('The SEC list of filings has an unexpected form.')
  recent.form.forEach((form: unknown, i: number) => {
    const kind = KINDS.find((k) => k.forms.includes(String(form)))
    const [period, filed, accession, page] = [recent.reportDate?.[i], recent.filingDate?.[i], recent.accessionNumber?.[i], recent.primaryDocument?.[i]].map(String)
    if (!kind || !/^\d{4}-\d{2}-\d{2}$/.test(period) || !/^\d{4}-\d{2}-\d{2}$/.test(filed) || !/^\d{10}-\d{2}-\d{6}$/.test(accession) || !/^[\w.-]+\.html?$/i.test(page)) return
    if (period <= (found.get(kind.type)?.period ?? '')) return
    found.set(kind.type, { form: String(form), period, filed, accession, url: `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replace(/-/g, '')}/${page}` })
  })
  return found
}

/** The filers whose list was asked for, so a second look at a company's reports asks nobody. */
const pages = new Map<number, { at: number; reports: Promise<Map<string, string>> }>()
/** The report inside a filing, as a page to open: the filer's own list names it. Where that list does not have it, or
 *  cannot be read, it is the filing's index page, which lists what was filed. */
export async function reportPage(cik: number, accession: string, fetchFn: typeof fetch = fetch, now = Date.now()): Promise<string> {
  const folder = `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replace(/-/g, '')}/`
  let held = pages.get(cik)
  if (!held || now - held.at > ASK_AGAIN_MS) {
    const reports = read(`https://data.sec.gov/submissions/CIK${String(cik).padStart(10, '0')}.json`, fetchFn, AbortSignal.timeout(LINK_TIMEOUT_MS)).then((raw) => {
      const recent = JSON.parse(raw.toString('utf8'))?.filings?.recent
      if (!Array.isArray(recent?.accessionNumber)) throw new Error('The SEC list of filings has an unexpected form.')
      return new Map<string, string>(recent.accessionNumber.map((id: unknown, i: number) => [String(id), String(recent.primaryDocument?.[i] ?? '')]))
    })
    held = { at: now, reports }
    pages.set(cik, held)
    if (pages.size > 500) pages.delete(pages.keys().next().value!)
    reports.catch(() => { pages.delete(cik) })
  }
  const page = await held.reports.then((reports) => reports.get(accession), () => undefined)
  return folder + (page && /^[\w.-]+\.html?$/i.test(page) ? page : `${accession}-index.htm`)
}
/** Opens a filing's report from the two numbers that name it. It leads to the SEC's site and nowhere else. */
export function registerFilingLinks(app: FastifyInstance, fetchFn: typeof fetch = fetch) {
  app.get<{ Params: { cik: string; accession: string } }>('/api/screener/filing/:cik/:accession', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { cik, accession } = req.params
    if (!/^[1-9]\d{0,9}$/.test(cik) || !/^\d{10}-\d{2}-\d{6}$/.test(accession)) return reply.code(404).send({ error: 'unknown filing' })
    return reply.header('Cache-Control', 'no-store').redirect(await reportPage(Number(cik), accession, fetchFn))
  })
}

const hasBalanceSheet = (html: Buffer): boolean => /total(?:\s|&nbsp;|&#160;|&#xa0;|<[a-z\/][^>]*>)+assets/i.test(html.toString('utf8'))

/** Some annual reports keep their accounts in a separate exhibit 13. Its name, from the filing's own index page. */
export function annualExhibit(index: string): string | null {
  for (const row of index.split(/<tr\b/i)) {
    const page = />\s*EX-13(?:\.\d+)?\s*</i.test(row) && /href="(?:[^"]*\/)?([\w.-]+\.html?)"/i.exec(row)
    if (page) return page[1]
  }
  return null
}

let tickers: { at: number; ciks: Promise<Map<string, number>> } | null = null // one read, shared by everybody who asks meanwhile
async function filerNumber(ticker: string, fetchFn: typeof fetch, signal: AbortSignal, now: number): Promise<number | null> {
  if (!tickers || now - tickers.at > TICKERS_KEPT_MS) {
    const ciks = read(SEC_TICKERS_URL, fetchFn, signal).then((raw) =>
      new Map([...parseTickers(JSON.parse(raw.toString('utf8')))].flatMap(([cik, rows]) => rows.map((r) => [normTicker(r.ticker), cik] as const))))
    ciks.catch(() => { tickers = null })
    tickers = { at: now, ciks }
  }
  return (await tickers.ciks).get(normTicker(ticker)) ?? null
}

async function addReports(folder: string, deps: FilingDeps, now: number): Promise<string[]> {
  const dir = path.join(DATA_DIR, safeSubjectSegment(folder))
  if (!dir.startsWith(DATA_DIR + path.sep)) return []
  const documents = poolDocuments(folder)
  if (!documents.length) return [] // an empty folder stays empty: a run still stops and asks what it is about
  const listing = await (deps.identify ?? (() => identifyListing(folder, documents, deps)))()
  if (!listing || listingCountry(listing.exchange, listing.currency) !== 'US' || !nameTokens(listing.companyName).size) return []

  const fetchFn = deps.fetchFn ?? fetch
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const cik = await filerNumber(listing.ticker, fetchFn, signal, now)
  if (cik === null) return []
  const filer = JSON.parse((await read(`https://data.sec.gov/submissions/CIK${String(cik).padStart(10, '0')}.json`, fetchFn, signal)).toString('utf8'))
  if (!nameTokens(filer?.name).size || !namesMatch(listing.companyName, filer.name)) return []
  const reports = newestReports(cik, filer)

  const files = deps.files ?? (await analyzeTicker(folder)).files
  const added: string[] = []
  for (const kind of KINDS) {
    const report = reports.get(kind.type)
    if (!report) continue
    const age = monthsSince(Number(report.period.slice(0, 4)), Number(report.period.slice(5, 7)))
    const have = files.filter((f) => f.type === kind.type && !f.external).map((f) => f.ageMonths ?? 0)
    if (age > kind.oldest || have.length && Math.min(...have) - age < kind.behind) continue

    const pages = [{ part: '', html: await read(report.url, fetchFn, signal) }]
    if (!hasBalanceSheet(pages[0].html)) {
      if (kind.type !== 'annual_filing') continue
      const base = report.url.slice(0, report.url.lastIndexOf('/') + 1)
      const exhibit = annualExhibit((await read(`${base}${report.accession}-index.htm`, fetchFn, signal)).toString('utf8'))
      if (!exhibit) continue
      pages.push({ part: ' exhibit 13', html: await read(base + exhibit, fetchFn, signal) })
      if (!hasBalanceSheet(pages[1].html)) continue
    }
    for (const { part, html } of pages) {
      const name = `${normTicker(listing.ticker).replace(/[^A-Z0-9.]/g, '')} ${kind.words} ${report.form}${part} ${report.period} (SEC).htm`
      if (!fetchedFiling(name)) throw new Error(`A fetched filing got a name nothing recognises: ${name}`)
      const file = path.join(dir, name)
      if (fs.existsSync(file)) continue
      const unfinished = path.join(dir, `.${name}.part`) // whole or not at all: a cut-off report would read as a complete one
      await fs.promises.writeFile(unfinished, html)
      await fs.promises.rename(unfinished, file)
      added.push(name)
    }
  }
  return added
}

const asked = new Map<string, { at: number; done: Promise<string[]> }>()
/** Add what is missing and say which files came in. It never throws, and once answered it does not ask again for an hour: a
 *  report that cannot be had leaves the folder, the list and the run as they were. */
export function addMissingReports(folder: string, deps: FilingDeps = {}): Promise<string[]> {
  const now = (deps.now ?? (() => new Date()))().getTime()
  const last = asked.get(folder)
  if (last && now - last.at < ASK_AGAIN_MS) return last.done
  const done = addReports(folder, deps, now).catch((e: unknown) => {
    console.warn(`[company-filings] no reports for ${folder}:`, (e as Error)?.message || e)
    asked.delete(folder) // no answer is not an answer: the next scan or run may ask again
    return []
  })
  asked.set(folder, { at: now, done })
  return done
}
