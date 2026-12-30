import { parseTickers, SEC_TICKERS_URL } from './filing-facts'
import { NOT_A_SHARE } from './sec-companies'
import { secDate, zipLinks } from './sec-market'
import { createSourceStore, type SourceDeps } from './source-store'
import { zipTable } from './zip-lines'

// Who inside a company bought its shares, and who sold. Officers, directors and holders of more than a tenth report every
// trade to the SEC (forms 3, 4 and 5), and the SEC puts the reports of each quarter in one file. Counted are people, not
// shares: an officer or a director counts once however often they bought.
//   - Only code P, a purchase, and code S, a sale. Shares that were granted, given away, held back for tax or got for an
//     option are other codes, and say nothing about what somebody thinks the share is worth.
//   - Only a report of $10,000 or more, so that a dividend put into shares again is no purchase.
//   - Somebody who only holds more than a tenth is an investor, mostly a fund, and is not counted.
// A company with reports and no purchase among them has none, and that is an answer. One without any report is not known.

export const INSIDERS_PAGE = 'https://www.sec.gov/data-research/sec-markets-data/insider-transactions-data-sets'
/** A year. */
const SETS = 4
const LEAST = 10_000
const DAY_MS = 86_400_000
/** The next quarter's file comes out within weeks of its end. Far older than that, the last year is not the last year. */
const OLD_MS = 200 * DAY_MS

/** Everybody who signed one report as an officer or a director, by their number at the SEC. */
type Who = number[]
/** One report with a purchase or a sale: the newest day in it, and when it was filed. A correction has the filing day of the
 *  report it corrects. */
type Trade = [who: Who, day: string, filed: string]
export interface InsiderReports {
  /** The tickers its reports name. */
  as?: string
  bought?: Trade[]; sold?: Trade[]
  /** Purchases whose price or day is not in the table: there was one, but nobody can say how large, or when. */
  open?: Trade[]
  /** Corrections: whose, the filing day of the report they correct, and which of the two sides they still show. */
  fixed?: [who: Who, filed: string | null, shows: string][]
}
/** The reports that came in during one quarter, by the company's number at the SEC. */
interface Quarter { end: string; companies: Record<string, InsiderReports> }
export interface SecInsiders { version: 1; retrieved_at: string; sets: Quarter[]; tickers: [ticker: string, cik: number][] }

/** The quarters the page lists, newest first, each with its last day. */
export function insiderSets(html: string): { end: string; url: string }[] {
  const sets = new Map(zipLinks(html, INSIDERS_PAGE).flatMap((url) => { const [, year, quarter] = /\/(\d{4})q([1-4])_form345\.zip$/i.exec(url) ?? []; return year ? [[lastDay(Number(year), Number(quarter)), url] as const] : [] }))
  return [...sets].map(([end, url]) => ({ end, url })).sort((a, b) => b.end.localeCompare(a.end))
}
const lastDay = (year: number, quarter: number) => new Date(Date.UTC(year, quarter * 3, 0)).toISOString().slice(0, 10)
/** The last day of the quarter `back` quarters before the one that ends on `end`. */
const quarterBefore = (end: string, back: number) => new Date(Date.UTC(Number(end.slice(0, 4)), Number(end.slice(5, 7)) - 3 * back, 0)).toISOString().slice(0, 10)

const SIDES = { P: 'bought', S: 'sold' } as const
/** One quarter's file. */
export async function readInsiders(file: string, end: string, check?: () => void): Promise<Quarter['companies']> {
  const reports = new Map<string, { cik: string; filed: string; corrects?: string | null; who: Who; open?: true; P?: { value: number; day: string }; S?: { value: number; day: string } }>()
  const companies = new Map<string, InsiderReports>(); const named = new Map<string, Set<string>>()
  await zipTable(file, /^SUBMISSION\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'FILING_DATE', 'DATE_OF_ORIG_SUB', 'DOCUMENT_TYPE', 'ISSUERCIK', 'ISSUERTRADINGSYMBOL'], (id, date, first, form, number, symbol) => {
    const filed = secDate(date)
    if (!filed || !/^\d+$/.test(number.trim())) return
    const cik = String(Number(number)); const corrects = /^[45]\/A$/i.test(form.trim()) ? secDate(first) : undefined
    reports.set(id, { cik, filed: corrects ?? filed, corrects, who: [] })
    companies.set(cik, companies.get(cik) ?? {}); const names = named.get(cik) ?? new Set(); named.set(cik, names)
    for (const name of symbol.toUpperCase().split(/[,;\s]+/)) if (/^[A-Z]{1,5}([.-][A-Z]{1,2})?$/.test(name)) names.add(name.replace('.', '-'))
  }, check)
  await zipTable(file, /^REPORTINGOWNER\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'RPTOWNERCIK', 'RPTOWNER_RELATIONSHIP'], (id, cik, role) => {
    if (/officer|director/i.test(role) && Number(cik) > 0) reports.get(id)?.who.push(Number(cik))
  }, check)
  await zipTable(file, /^NONDERIV_TRANS\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'TRANS_DATE', 'TRANS_CODE', 'TRANS_SHARES', 'TRANS_PRICEPERSHARE'], (id, date, letter, shares, price) => {
    const report = reports.get(id); const code = letter.trim()
    if (!report || code !== 'P' && code !== 'S') return
    const day = secDate(date); const value = Number(shares) * Number(price)
    if (!day || day > end || !(value > 0)) { if (code === 'P') report.open = true; return }
    const sum = report[code]
    report[code] = { value: (sum?.value ?? 0) + value, day: sum && sum.day > day ? sum.day : day }
  }, check)
  for (const { cik, filed, corrects, who, open, ...sums } of reports.values()) {
    if (!who.length) continue
    const company = companies.get(cik)!
    const large = (['P', 'S'] as const).filter((code) => (sums[code]?.value ?? 0) >= LEAST)
    for (const code of large) (company[SIDES[code]] ??= []).push([who, sums[code]!.day, filed])
    if (open && !large.includes('P')) (company.open ??= []).push([who, filed, filed])
    if (corrects !== undefined) (company.fixed ??= []).push([who, corrects, `${large.join('')}${open ? 'P' : ''}`])
  }
  // With no buyer or no seller in the whole market the file is not what it was, and "nobody bought" would be false.
  for (const side of ['bought', 'sold'] as const) if (![...companies.values()].some((c) => c[side])) throw new Error('The SEC file holds no insider trades.')
  return Object.fromEntries([...companies].map(([cik, c]) => [cik, { ...c, ...(named.get(cik)!.size ? { as: [...named.get(cik)!].join(' ') } : {}) }]))
}

const share = (a: Who, b: Who) => a.some((who) => b.includes(who))
/** How many people stand behind these reports. Two that share a signer are one: somebody who signs alone, and the next time
 *  with the fund they trade through. */
function people(reports: Trade[]): Who[] {
  let found: Who[] = []
  for (const [who] of reports) found = [...found.filter((p) => !share(p, who)), [...new Set([...who, ...found.filter((p) => share(p, who)).flat()])]]
  return found
}

export interface InsiderTrades { bought: number; sold: number; end: string }
/** Over the year to the end of the newest quarter: how many bought and how many sold, by ticker. Empty while a quarter is
 *  missing, because nobody can say then that there was no purchase. A company is left out for the same reason where one more
 *  person may have bought: a purchase without a price, or one that a correction no longer shows. */
export function insiderTrades({ sets, tickers }: SecInsiders, now: number): Map<string, InsiderTrades> {
  const out = new Map<string, InsiderTrades>()
  const end = sets[0]?.end
  if (!end || now - Date.parse(end) > OLD_MS || !Array.from({ length: SETS }, (_, i) => quarterBefore(end, i)).every((day, i) => sets[i]?.end === day)) return out
  const from = quarterBefore(end, SETS)
  // After a new holding company a ticker can stand under both numbers. It is one company.
  const companies = new Map<string, number[]>(); const listed = new Set<string>()
  for (const [ticker, cik] of tickers) { companies.set(ticker, [...companies.get(ticker) ?? [], cik]); listed.add(String(cik)) }
  // Or the list has only the new number, and trades of before are under the old one, which is on no list now.
  const gone = new Set(sets.flatMap((s) => Object.entries(s.companies).flatMap(([cik, c]) => (c.as && !listed.has(cik) && (c.bought || c.sold || c.open) ? c.as.split(' ') : []))))
  const doubted = new Set(tickers.flatMap(([ticker, cik]) => (gone.has(ticker) ? [cik] : []))) // with all its share classes
  for (const [ticker, ciks] of companies) {
    const reports = sets.flatMap((s) => ciks.flatMap((cik) => s.companies[cik] ?? []))
    if (!reports.length || ciks.some((cik) => doubted.has(cik))) continue
    const fixed = reports.flatMap((r) => r.fixed ?? [])
    const taken = (code: string, [who, , filed]: Trade) => fixed.some(([by, corrects, shows]) => !shows.includes(code) && (corrects === null || corrects === filed) && share(by, who))
    const inYear = (all: Trade[]) => all.filter(([, day]) => day > from)
    const bought = inYear(reports.flatMap((r) => r.bought ?? [])); const buyers = people(bought.filter((t) => !taken('P', t)))
    const unsure = [...inYear(reports.flatMap((r) => r.open ?? [])), ...bought.filter((t) => taken('P', t))]
    if (unsure.some(([who]) => !buyers.some((p) => share(p, who)))) continue
    out.set(ticker, { bought: buyers.length, sold: people(inYear(reports.flatMap((r) => r.sold ?? [])).filter((t) => !taken('S', t))).length, end })
  }
  return out
}

function valid(value: unknown): value is SecInsiders {
  const v = value as SecInsiders | null
  const rows = (all: unknown) => all === undefined || Array.isArray(all) && all.every((x) => Array.isArray(x) && Array.isArray(x[0]) && x[0].every(Number.isInteger) && typeof x[2] === 'string')
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && Array.isArray(v.tickers) && v.tickers.every((t) => Array.isArray(t) && typeof t[0] === 'string' && Number.isInteger(t[1]))
    && Array.isArray(v.sets) && v.sets.every((s) => typeof s?.end === 'string' && Number.isFinite(Date.parse(s.end)) && !!s.companies && typeof s.companies === 'object' && Object.values(s.companies).every((c) => !!c && rows(c.bought) && rows(c.sold) && rows(c.open) && rows(c.fixed) && (c.as === undefined || typeof c.as === 'string')))
}
export const createSecInsiders = (file: string, deps: SourceDeps = {}) => createSourceStore<SecInsiders>(file, {
  every: 7 * DAY_MS, retry: 6 * 60 * 60_000, valid, size: (v) => Object.keys(v.sets[0]?.companies ?? {}).length,
  parts: { trades: { name: 'US insider buying and selling (SEC)', url: INSIDERS_PAGE, screened: 'some', days: (v, now) => [...insiderTrades(v, now)].map(([ticker, t]) => [ticker, t.end]) } },
  collect: async (sec, now, last, keep) => {
    const tickers = [...parseTickers(await sec.json(SEC_TICKERS_URL))].flatMap(([cik, all]) => all.flatMap(({ ticker }): [string, number][] => (NOT_A_SHARE.test(ticker) ? [] : [[ticker, cik]])))
    const wanted = insiderSets(await sec.text(INSIDERS_PAGE)).slice(0, SETS)
    if (wanted.length < SETS) throw new Error('The SEC page lists less than a year of insider reports.')
    // A quarter's file never changes, so only a new one is read. The oldest stays until the newest is there.
    let sets = last?.sets ?? []
    const all = (): SecInsiders => ({ version: 1, retrieved_at: new Date(now).toISOString(), sets, tickers })
    const due = wanted.filter(({ end }) => !sets.some((s) => s.end === end)).reverse()
    for (const [i, { end, url }] of due.entries()) {
      sec.step(`insider reports, file ${i + 1} of ${due.length}`)
      const companies = await sec.file(url, (path) => readInsiders(path, end, sec.check))
      if (!companies) { sec.missed(`The SEC's file ${url.split('/').pop()} is not there.`); continue }
      sets = [{ end, companies }, ...sets].sort((a, b) => b.end.localeCompare(a.end)).slice(0, SETS)
      await keep(all())
    }
    return all()
  },
}, deps)
