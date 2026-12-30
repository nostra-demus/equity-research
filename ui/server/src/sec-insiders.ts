import { parseTickers, SEC_TICKERS_URL } from './filing-facts'
import { marketSymbol, secDate, zipLinks } from './sec-market'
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

/** The people who did it, by their number at the SEC, each with the day of the newest trade. */
type People = [person: number, day: string][]
export interface InsiderReports { bought?: People; sold?: People }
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

/** One quarter's file. */
export async function readInsiders(file: string, end: string, check?: () => void): Promise<Quarter['companies']> {
  const company = new Map<string, string>()
  await zipTable(file, /^SUBMISSION\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'ISSUERCIK'], (id, cik) => { if (/^\d+$/.test(cik.trim())) company.set(id, String(Number(cik))) }, check)
  // Several can sign one report, mostly somebody and the trusts they trade through. That is one buyer.
  const person = new Map<string, number>()
  await zipTable(file, /^REPORTINGOWNER\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'RPTOWNERCIK', 'RPTOWNER_RELATIONSHIP'], (id, cik, role) => {
    if (/officer|director/i.test(role) && Number(cik) > 0) person.set(id, Math.min(person.get(id) ?? Infinity, Number(cik)))
  }, check)
  const trades = new Map<string, { id: string; side: 'bought' | 'sold'; day: string; value: number }>()
  await zipTable(file, /^NONDERIV_TRANS\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'TRANS_DATE', 'TRANS_CODE', 'TRANS_SHARES', 'TRANS_PRICEPERSHARE'], (id, date, code, shares, price) => {
    const side = code.trim() === 'P' ? 'bought' : code.trim() === 'S' ? 'sold' : null
    const day = side && secDate(date); const value = Number(shares) * Number(price)
    if (!side || !day || day > end || !(value > 0)) return
    const trade = trades.get(`${id} ${side}`)
    if (!trade) { trades.set(`${id} ${side}`, { id, side, day, value }); return }
    trade.value += value; if (day > trade.day) trade.day = day
  }, check)
  const people = new Map([...company.values()].map((cik) => [cik, { bought: new Map<number, string>(), sold: new Map<number, string>() }]))
  for (const { id, side, day, value } of trades.values()) {
    const who = person.get(id); const by = people.get(company.get(id) ?? '')?.[side]
    if (who !== undefined && by && value >= LEAST && day > (by.get(who) ?? '')) by.set(who, day)
  }
  // With no buyer or no seller in the whole market the file is not what it was, and "nobody bought" would be false.
  for (const side of ['bought', 'sold'] as const) if (![...people.values()].some((p) => p[side].size)) throw new Error('The SEC file holds no insider trades.')
  return Object.fromEntries([...people].map(([cik, p]) => [cik, { ...(p.bought.size ? { bought: [...p.bought] } : {}), ...(p.sold.size ? { sold: [...p.sold] } : {}) }]))
}

export interface InsiderTrades { bought: number; sold: number; end: string }
/** Over the year to the end of the newest quarter: how many bought and how many sold, by ticker as `marketSymbol` writes it.
 *  Empty while a quarter is missing, because nobody can say then that there was no purchase. */
export function insiderTrades({ sets, tickers }: SecInsiders, now: number): Map<string, InsiderTrades> {
  const out = new Map<string, InsiderTrades>()
  const end = sets[0]?.end
  if (!end || now - Date.parse(end) > OLD_MS || !Array.from({ length: SETS }, (_, i) => quarterBefore(end, i)).every((day, i) => sets[i]?.end === day)) return out
  const from = quarterBefore(end, SETS)
  // After a new holding company a ticker can stand under both. It is one company.
  const companies = new Map<string, number[]>()
  for (const [ticker, cik] of tickers) companies.set(marketSymbol(ticker), [...companies.get(marketSymbol(ticker)) ?? [], cik])
  for (const [symbol, ciks] of companies) {
    const reports = sets.flatMap((s) => ciks.flatMap((cik) => s.companies[cik] ?? []))
    const count = (side: 'bought' | 'sold') => new Set(reports.flatMap((r) => (r[side] ?? []).flatMap(([who, day]) => (day > from ? [who] : [])))).size
    if (reports.length) out.set(symbol, { bought: count('bought'), sold: count('sold'), end })
  }
  return out
}

function valid(value: unknown): value is SecInsiders {
  const v = value as SecInsiders | null
  const people = (p: unknown) => p === undefined || Array.isArray(p) && p.every((x) => Array.isArray(x) && Number.isInteger(x[0]) && typeof x[1] === 'string')
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && Array.isArray(v.tickers) && v.tickers.every((t) => Array.isArray(t) && typeof t[0] === 'string' && Number.isInteger(t[1]))
    && Array.isArray(v.sets) && v.sets.every((s) => typeof s?.end === 'string' && Number.isFinite(Date.parse(s.end)) && !!s.companies && typeof s.companies === 'object' && Object.values(s.companies).every((c) => !!c && people(c.bought) && people(c.sold)))
}
export const createSecInsiders = (file: string, deps: SourceDeps = {}) => createSourceStore<SecInsiders>(file, {
  every: 7 * DAY_MS, retry: 6 * 60 * 60_000, valid, size: (v) => Object.keys(v.sets[0]?.companies ?? {}).length,
  parts: { trades: { name: 'US insider buying and selling (SEC)', url: INSIDERS_PAGE, screened: 'some', days: (v, now) => [...insiderTrades(v, now)].map(([ticker, t]) => [ticker, t.end]) } },
  collect: async (sec, now, last, keep) => {
    const tickers = [...parseTickers(await sec.json(SEC_TICKERS_URL))].flatMap(([cik, all]) => all.map(({ ticker }): [string, number] => [ticker, cik]))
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
