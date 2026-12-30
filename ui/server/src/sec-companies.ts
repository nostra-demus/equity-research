import { parseTickers, SEC_TICKERS_URL, type FilingFacts } from './filing-facts'
import { namesMatch } from './news/equity-quote'
import { heldPart, marketSymbol, recentClose, zipLinks, type MarketLine, type SecMarket } from './sec-market'
import { createSourceStore, type SourceDeps } from './source-store'
import { ANY_TRUST, industryOf, isFinancial, US_NAMED } from './us-companies'
import { zipTable } from './zip-lines'
import type { ModelListing, ModelRow } from '../../shared/universe-model'

// Who is on the list of US-listed companies, from the SEC alone:
//   - its list of tickers says which company files under which number, and on which exchange each share trades;
//   - its quarterly data sets name every company that filed accounts, with its industry code, the country it is run from
//     and the form it used. A company that files the American forms (10-K, 10-Q) counts as American to the SEC;
//   - size is the newest close on the shares in the filing, by the rules of sec-market.ts. Where that gives none, as for a
//     foreign company, what the funds hold says that it is large enough.
// The industry is our own list's, or the SEC code's where it means one (us-companies.ts).

const PAGE = 'https://www.sec.gov/data-research/sec-markets-data/financial-statement-data-sets'
/** A foreign company files once a year, some of them late. */
const SETS = 5
/** The list is for companies above this, in millions of dollars. */
const LEAST_MUSD = 2_000
/** The funds hold about seven tenths of most companies. So much of one without a known size, in millions of dollars, says
 *  that it is large enough. */
const HELD_MUSD = 1_400
/** Far fewer companies than this is a fault somewhere, and no list. */
const FEWEST = 1_000
const DAY_MS = 86_400_000

export interface Filer { name: string; sic: string | null; country: string | null; domestic: boolean; filed: string }
/** `at`: when it was read, also while a part is still missing. `first`: whose the tickers were at the first read, made while
 *  the last list from Finviz was new. It tells a ticker that went to another company since from a company in use under another
 *  name than its legal one (GE Aerospace is General Electric Co). */
export interface SecCompanies { version: 1; retrieved_at: string; at: string; first: [ticker: string, cik: number][]; sets: string[]; filers: Record<string, Filer>; tickers: [ticker: string, cik: number, exchange: string][] }

const FORM = /^(10-[KQ]|20-F|40-F)/
export function dataSets(html: string): string[] {
  const sets = new Map(zipLinks(html, PAGE).flatMap((url) => { const quarter = /\/(\d{4}q[1-4])\.zip$/i.exec(url)?.[1].toLowerCase(); return quarter ? [[quarter, url] as const] : [] }))
  return [...sets].sort(([a], [b]) => b.localeCompare(a)).slice(0, SETS).map(([, url]) => url)
}
/** The companies of one set, added to those found so far: what a company said last stands. */
export async function readFilers(file: string, filers: Map<number, Filer>, check?: () => void): Promise<void> {
  await zipTable(file, /^sub\.txt$/i, '\t', ['CIK', 'NAME', 'SIC', 'COUNTRYBA', 'FORM', 'FILED'], (cik, name, sic, country, form, filed) => {
    if (!/^\d+$/.test(cik) || !name.trim() || !FORM.test(form) || !/^\d{8}$/.test(filed) || (filers.get(Number(cik))?.filed ?? '') > filed) return
    filers.set(Number(cik), { name: name.trim(), sic: /^\d{4}$/.test(sic) ? sic : /^\d{3}$/.test(sic) ? `0${sic}` : null, country: country.trim().toUpperCase() || null, domestic: form.startsWith('10-'), filed })
  }, check)
}

const COUNTRY: Record<string, string> = { US: 'USA', PR: 'USA', CA: 'Canada', BR: 'Brazil', MX: 'Mexico', AR: 'Argentina', CL: 'Chile', CO: 'Colombia', PE: 'Peru', UY: 'Uruguay', PA: 'Panama', JP: 'Japan', TW: 'Taiwan', KR: 'South Korea', IN: 'India', CN: 'China', HK: 'Hong Kong', MO: 'Macau', SG: 'Singapore', MY: 'Malaysia',
  TH: 'Thailand', ID: 'Indonesia', PH: 'Philippines', VN: 'Vietnam', KZ: 'Kazakhstan', AU: 'Australia', NZ: 'New Zealand', IL: 'Israel', AE: 'United Arab Emirates', TR: 'Turkey', ZA: 'South Africa', GB: 'United Kingdom', IE: 'Ireland', FR: 'France', DE: 'Germany', NL: 'Netherlands', BE: 'Belgium', LU: 'Luxembourg',
  CH: 'Switzerland', AT: 'Austria', IT: 'Italy', ES: 'Spain', PT: 'Portugal', DK: 'Denmark', SE: 'Sweden', NO: 'Norway', FI: 'Finland', IS: 'Iceland', GR: 'Greece', CY: 'Cyprus', MT: 'Malta', PL: 'Poland', CZ: 'Czech Republic', HU: 'Hungary', MC: 'Monaco', GG: 'Guernsey', JE: 'Jersey', IM: 'Isle of Man',
  BM: 'Bermuda', KY: 'Cayman Islands', BS: 'Bahamas', VG: 'British Virgin Islands', MH: 'Marshall Islands' }
/** Where companies run from the US have their seat for tax or law. One of those that files the American forms is American. */
const SEATS = new Set(['IE', 'GB', 'CH', 'NL', 'LU', 'BM', 'KY', 'JE', 'GG', 'IM', 'SG', 'PA', 'BS', 'VG', 'MH', 'US', 'PR'])

/** Notes, preferred shares, warrants, units and rights trade under a ticker of their own. */
const NOT_A_SHARE = /-(P[A-Z]?|WS|WT|UN|U|R|RT)$/
/** Bundles of loans, trusts that hold a metal, a coin or other shares, and shells that look for a company to buy. */
const NO_COMPANY = new Set(['6189', '6221', '6726', '6770'])
const OURS = new Set(US_NAMED.map(([ticker]) => ticker))

const SMALL = new Set(['of', 'and', 'the', 'for', 'de', 'in', 'on', '&'])
const FULL = new Map([['INC', 'Inc'], ['CORP', 'Corp'], ['CO', 'Co'], ['LTD', 'Ltd'], ['PLC', 'plc'], ['TRUST', 'Trust'], ['OLD', 'Old']])
/** "CATERPILLAR INC /DE/" as it is written. Capitals alone do not tell a name from an abbreviation, so a word without a
 *  vowel, or of two letters, stays as it is. */
export function tidyName(name: string): string {
  const bare = name.replace(/\s*[/\\](?:[A-Z]{2,4}|NEW|ADR|FI)[/\\]?\s*$/i, '').replace(/\s+/g, ' ').trim() || name
  if (bare !== bare.toUpperCase()) return bare
  return bare.split(' ').map((word, i) => {
    const plain = word.replace(/[.,]/g, '')
    if (FULL.has(plain)) return word.replace(plain, FULL.get(plain)!)
    if (i && SMALL.has(word.toLowerCase())) return word.toLowerCase()
    return plain.length <= 2 || !/[AEIOUY]/.test(plain) || /[&\d]/.test(plain) ? word : word.toLowerCase().replace(/(^|[-'(])([a-z])/g, (_, a, b) => a + b.toUpperCase())
  }).join(' ')
}

/** A company on the last list read at Finviz: the name in use, and where it was put. */
export interface KnownCompany { company: string; industry: string | null; country: string | null; exchange: string | null }
export interface UsList { at: string; rows: ModelRow[]
  /** This many have no industry, because their code can mean several. */
  no_industry: number
  /** This many are here, or in their industry, only by the last list read at Finviz. */
  carried: number
  /** The industry on our own list is not the one the SEC's code means. */
  unlike: string[]
  /** The SEC's newest close, only for telling a quote on a wrong scale apart. */
  close: Map<string, number> }
/** `known`: the last list read at Finviz. A company keeps its name from there, because what was read about it is filed under
 *  it. One the SEC's files leave open stays on the list, and keeps its industry, so nobody is lost for want of an answer. */
export function usList(sec: SecCompanies, filings: FilingFacts, market: SecMarket, known: Map<string, KnownCompany>, now: number, fewest = FEWEST): UsList | null {
  // The first read is not through: the companies that file once a year are missing, or which shares are certificates.
  if (sec.sets.length < SETS - 1 || !market.funds?.ads) return null
  // After a new holding company a ticker can stand under both. It is the one's that filed last.
  const owner = new Map<string, number>()
  for (const [ticker, cik] of sec.tickers) if (!owner.has(ticker) || (sec.filers[cik]?.filed ?? '') > (sec.filers[owner.get(ticker)!]?.filed ?? '')) owner.set(ticker, cik)
  const first = new Set(sec.first.map(([ticker, cik]) => `${ticker} ${cik}`))
  const lines = new Map<number, { ticker: string; exchange: string; line: MarketLine; held: number }[]>()
  for (const [ticker, cik, exchange] of sec.tickers) {
    const line = market.lines[marketSymbol(ticker)]
    if (owner.get(ticker) !== cik || NOT_A_SHARE.test(ticker) || !line || !recentClose(line, now)) continue
    const all = lines.get(cik) ?? []; all.push({ ticker, exchange, line, held: (line.funds ?? 0) * line.last[1] / 1e6 }); lines.set(cik, all)
  }
  const rows: ModelRow[] = []; const unlike: string[] = []; const close = new Map<string, number>(); let no_industry = 0; let carried = 0
  for (const [cik, shares] of lines) {
    const filer = sec.filers[cik]
    // What the last list said, unless the ticker is another company's now.
    const lastOf = (ticker: string) => { const said = known.get(ticker); return said && (!filer || first.has(`${ticker} ${cik}`) || namesMatch(said.company, filer.name)) ? said : undefined }
    // The share is the line the funds hold most of. Right after a jump in its price nobody can count what they hold, and the
    // company's notes would come first, so a line on either list without a count goes before them. A second class of it (GOOG,
    // BF-A) is one on either list, or one with a class letter at about the same price: the same company's notes can trade
    // there too, under tickers like any other.
    const listed = (s: { ticker: string }) => OURS.has(s.ticker) || !!lastOf(s.ticker)
    const uncounted = (s: { ticker: string; line: MarketLine }) => Number(s.line.funds === undefined && listed(s))
    const [main, ...others] = shares.sort((a, b) => uncounted(b) - uncounted(a) || b.held - a.held || a.ticker.length - b.ticker.length || a.ticker.localeCompare(b.ticker))
    const last = lastOf(main.ticker)
    if (!filer && !last) continue // a fund, or a company that files no accounts
    const sic = filer?.sic ?? null; const ours = OURS.has(main.ticker)
    const { industry, unlike: other } = industryOf(main.ticker, sic, last?.industry)
    // A shell that has found its company keeps the code until its next yearly report, so a name on either list comes first.
    if (!ours && (!last || last.industry === 'Shell Companies') && NO_COMPANY.has(sic ?? '')) continue
    const near = (s: typeof main) => Math.max(s.line.last[1], main.line.last[1]) / Math.min(s.line.last[1], main.line.last[1]) < 1.6
    const group = [main, ...others.filter((s) => listed(s) || /-[A-Z]$/.test(s.ticker) && near(s))]
    const files_10k = filer ? filer.domestic : last!.country === 'USA'
    const book = group.map((s) => filings.companies[s.ticker]?.accounts).find(Boolean)
    const size = files_10k && heldPart(book, group.map((s) => s.line), main.line, now) !== null ? main.line.last[1] * book!.shares! / 1e6 : null
    // Without a size: what the funds hold is enough. Where that cannot be compared or counted, our own list is, which is one
    // of large companies.
    const foreign = !files_10k || !!main.line.ads
    const large = size !== null ? size >= LEAST_MUSD : group.reduce((sum, s) => sum + s.held, 0) >= HELD_MUSD || ours && (foreign || main.line.funds === undefined)
    if (!large && (size !== null || !last)) continue
    if (!industry || industry === ANY_TRUST) no_industry += 1
    if (!large || !filer || industry !== industryOf(main.ticker, sic).industry) carried += 1
    if (other) unlike.push(main.ticker)
    const seat = filer?.country ?? null
    const listing: ModelListing = { industry, country: seat ? COUNTRY[seat] ?? seat : last?.country ?? null, exchange: null, files_10k, financial: isFinancial(industry, sic), american: files_10k && SEATS.has(seat ?? 'US') }
    const name = group.map((s) => lastOf(s.ticker)?.company).find(Boolean) ?? tidyName(filer!.name)
    for (const s of group) {
      close.set(s.ticker, s.line.last[1])
      // The SEC writes "NYSE" for its sister markets too, where the last list was finer.
      rows.push({ ticker: s.ticker, company: name, price: null, currency: 'USD', retrieved_at: sec.at, signals: null, listing: { ...listing, exchange: s.exchange === 'NYSE' && lastOf(s.ticker)?.exchange || s.exchange } })
    }
  }
  return rows.length < fewest ? null : { at: sec.at, rows: rows.sort((a, b) => a.ticker.localeCompare(b.ticker)), no_industry, carried, unlike: unlike.sort(), close }
}

function valid(value: unknown): value is SecCompanies {
  const v = value as SecCompanies | null
  return !!v && v.version === 1 && Number.isFinite(Date.parse(v.retrieved_at)) && Number.isFinite(Date.parse(v.at)) && Array.isArray(v.sets) && v.sets.every((s) => typeof s === 'string')
    && !!v.filers && typeof v.filers === 'object' && Object.values(v.filers).every((f) => typeof f?.name === 'string' && typeof f.domestic === 'boolean' && typeof f.filed === 'string')
    && Array.isArray(v.first) && v.first.every((t) => Array.isArray(t) && typeof t[0] === 'string' && Number.isInteger(t[1])) && Array.isArray(v.tickers) && v.tickers.every((t) => Array.isArray(t) && typeof t[0] === 'string' && Number.isInteger(t[1]) && typeof t[2] === 'string')
}
export const createSecCompanies = (file: string, deps: SourceDeps = {}) => createSourceStore<SecCompanies>(file, {
  every: 7 * DAY_MS, retry: 6 * 60 * 60_000, valid, size: (v) => Object.keys(v.filers).length,
  parts: { list: { name: 'US company list, countries and industries (SEC)', url: PAGE, days: (v) => [...new Set(v.tickers.map(([, cik]) => cik))].map((cik) => v.filers[cik]?.filed.replace(/^(\d{4})(\d\d)/, '$1-$2-')) } },
  collect: async (sec, now, last, keep) => {
    const listed = [...parseTickers(await sec.json(SEC_TICKERS_URL))].flatMap(([cik, all]) => all.flatMap(({ ticker, exchange }) => (exchange && !/^OTC/i.test(exchange) ? [[ticker, cik, exchange] as [string, number, string]] : [])))
    const first = last?.first ?? listed.map(([ticker, cik]): [string, number] => [ticker, cik])
    const wanted = dataSets(await sec.text(PAGE))
    if (wanted.length < SETS - 1) throw new Error('The SEC page lists less than a year of data sets.')
    // A set never changes, so only a new one is read. Its companies are laid over those of the older ones, and each one is
    // kept as soon as it is through: together they are half a gigabyte.
    const old = last && wanted.some((url) => last.sets.includes(url)) ? last : null
    const filers = new Map(Object.entries(old?.filers ?? {}).map(([cik, f]) => [Number(cik), f]))
    const sets = old?.sets.filter((url) => wanted.includes(url)) ?? []
    // Every filer is kept, not only those listed today: a set is read once, and a company can list after it filed.
    const from = new Date(now - 500 * DAY_MS).toISOString().slice(0, 10).replace(/-/g, '')
    const all = (): SecCompanies => ({ version: 1, retrieved_at: new Date(now).toISOString(), at: new Date(now).toISOString(), first, sets, tickers: listed, filers: Object.fromEntries([...filers].filter(([, f]) => f.filed >= from)) })
    const due = wanted.filter((u) => !sets.includes(u)).reverse()
    for (const [i, url] of due.entries()) {
      sec.step(`filers, file ${i + 1} of ${due.length}`)
      if (await sec.file(url, (path) => readFilers(path, filers, sec.check).then(() => true))) { sets.push(url); await keep(all()) }
      else sec.missed(`The SEC's file ${url.split('/').pop()} is not there.`)
    }
    return all()
  },
}, deps)
