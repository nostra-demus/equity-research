import { createSourceStore, type Source, type SourceDeps } from './source-store'
import { zipTable } from './zip-lines'

// Two things the SEC knows about every US-listed share and no company files itself: how many of its shares the large
// investors hold, and what it closed at a year ago. Both come from free files for the whole market.
//   - Every manager of $100m or more reports its shares each quarter (form 13F). The SEC puts all of them in one file.
//   - Twice a month the SEC lists the trades that were not settled in time. Beside each share stands its number (CUSIP,
//     which the fund reports use too), its ticker and its last close. Nearly every share is in it nearly every day.
//
// Neither file is made for this, so what cannot be read with certainty is left out:
//   - the closes are never corrected for a split. A jump that looks like one is kept beside the price, and only who
//     compares it with another source can tell a split from a crash (theme-screen.ts);
//   - a fund's row whose value and shares do not give the market price is a typing error, and is not counted.

const PAGES = 'https://www.sec.gov/data-research/sec-markets-data/'
export const CLOSES_PAGE = `${PAGES}fails-deliver-data`
export const FUNDS_PAGE = `${PAGES}form-13f-data-sets`

export type Close = [day: string, price: number]
export interface MarketLine {
  /** The newest close in the files. They come out two to six weeks late. */
  last: Close
  /** The closes around a year ago. */
  year_ago: Close[]
  /** How many of today's shares one share of a year ago became, going by jumps in the price. 1: no such jump. */
  split: number
  /** Shares held by the funds at `funds_end`. */
  funds?: number
  /** The close a year before `last`. Left out where a jump in between looks like a split: these files alone cannot tell it
   *  from a crash. */
  before?: Close
  /** The highest close from `before` to `last`. Left out where the list has no close for more than two weeks in between, and
   *  a higher one can be missing, and where any step from one close to the next is large enough for a split of five for four. */
  high?: Close
  /** The day of the newest such jump. Shares counted before it are not today's. */
  jump?: string
  /** An American certificate, which can stand for several shares of the company, or for a part of one. */
  ads?: true
}
export interface SecMarket {
  /** Version 1 has no `before` and `jump`, version 2 no `ads`, version 3 no `high`. They stay in use while the new one is read. */
  version: 1 | 2 | 3 | 4
  retrieved_at: string
  /** The newest quarter of fund reports: its file, its last day, the shares behind each CUSIP, and which of those the
   *  funds call American certificates. */
  funds: { file: string; end: string; shares: Record<string, number>; ads?: string[] } | null
  /** By ticker, without the dot or dash of a share class. */
  lines: Record<string, MarketLine>
}

const DAY_MS = 86_400_000
/** The files change twice a month. Read weekly, with closes enough around the day to last until the next read. */
const EVERY = 7 * DAY_MS
const RETRY = 6 * 60 * 60_000
/** A year of a price change is 52 weeks. */
export const PRICE_YEAR_MS = 364 * DAY_MS
const YEAR_AGO_FROM = 7; const YEAR_AGO_TO = 15
/** The newest close can be this old when its file comes out, and the one a year before it as much older. */
const LATE = 46
/** A share can miss from the list for a few days. For longer, its highest close can be one nobody saw. */
const MOST_DAYS_OUT = 14
/** `splitIn` finds the splits that would spoil a change over a year. A high is spoiled by a smaller one too: after five new
 *  shares for four, a share that lost nothing stands a fifth under its old price. */
const LARGEST_STEP = 1.2
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export const marketSymbol = (ticker: string) => ticker.toUpperCase().replace(/[^A-Z0-9]/g, '')
const iso = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10)
const dayOf = (text: string) => Date.parse(text) / DAY_MS
/** "30-SEP-2026", or the same day the other way round. */
export function secDate(text: string): string | null {
  const [, d, m, y] = /^(\d{1,2})-([A-Z]{3})-(\d{4})$/i.exec(text.trim()) ?? []
  const day = d ? `${y}-${String(MONTHS.indexOf(m.toLowerCase()) + 1).padStart(2, '0')}-${d.padStart(2, '0')}` : text.trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) ? day : null
}
export const zipLinks = (html: string, page: string) => [...html.matchAll(/href="([^"]+\.zip)"/gi)].flatMap(([, href]) => {
  try { const url = new URL(href, page); return url.protocol === 'https:' && url.hostname.replace(/^www\./, '') === 'sec.gov' ? [url.href] : [] } catch { return [] }
})
/** The half-month files that reach from a year ago to now, oldest first. */
export function closeFiles(html: string, now: number, late = 0): string[] {
  const from = new Date(now - PRICE_YEAR_MS - (YEAR_AGO_FROM + late) * DAY_MS)
  const first = `${from.toISOString().slice(0, 7).replace('-', '')}${from.getUTCDate() < 16 ? 'a' : 'b'}`
  const files = new Map(zipLinks(html, CLOSES_PAGE).flatMap((url) => { const half = /cnsfails(\d{6}[ab])\.zip$/i.exec(url)?.[1].toLowerCase(); return half && half >= first ? [[half, url] as const] : [] }))
  return [...files].sort(([a], [b]) => a.localeCompare(b)).map(([, url]) => url)
}
/** The newest set of fund reports, by the last day its reports came in. */
export function fundsFile(html: string): string | null {
  const sets = zipLinks(html, FUNDS_PAGE).flatMap((url) => { const end = secDate(/-(\d{2}[a-z]{3}\d{4})_form13f\.zip$/i.exec(url)?.[1].replace(/^(\d{2})([a-z]{3})/i, '$1-$2-') ?? ''); return end ? [{ end, url }] : [] })
  return sets.sort((a, b) => b.end.localeCompare(a.end))[0]?.url ?? null
}

/** What a jump between two closes says about a split: two new shares for one old give 2, one for ten gives 0.1, and an
 *  ordinary move gives 1. A share that lost half its price looks the same as one that was split. */
export function splitIn(before: number, after: number): number {
  const ratio = Math.max(before, after) / Math.min(before, after)
  const whole = ratio < 1.75 ? 1.5 : Math.round(ratio)
  return ratio < 1.35 || Math.abs(ratio / whole - 1) > 0.12 ? 1 : before > after ? whole : 1 / whole
}

/** The SEC's newest close is two to six weeks old. A share that has not been in its list for longer has no price. */
const CLOSE_OLD_MS = 50 * DAY_MS
export const recentClose = (line: MarketLine, now: number) => now - Date.parse(line.last[0]) <= CLOSE_OLD_MS
/** How much of a company the funds hold, in percent, and with it whether its price can be put on the shares in its filing:
 *  null says no. The funds' own count of all its listed shares says whether the filing's count is in the same unit (Berkshire
 *  files in A shares, some in thousands). A jump in the price since the filing leaves no answer, and so does one in the
 *  count that no price shows. A certificate can stand for several shares, so it says nothing about the price of one. */
export function heldPart(book: { shares?: number; end: string; recount?: true } | undefined, listed: (MarketLine | undefined)[], line: MarketLine | undefined, now: number): number | null {
  if (!book?.shares || !line || line.ads || !recentClose(line, now) || listed.some((l) => l?.funds === undefined)) return null
  const part = listed.reduce((sum, l) => sum + l!.funds!, 0) / book.shares * 100
  return part >= 1 && part <= 130 && (line.jump ? line.jump <= book.end : !book.recount) ? part : null
}

const CERTIFICATE = /\bAD[RS]S?\b|\bSPON|AMERICAN DEP/i
export interface Share { symbol: string; name: string; seen: number; days: number[]; prices: number[] }
/** One half-month file, added to the shares found so far. */
export async function readCloses(file: string, shares: Map<string, Share>, check: () => void): Promise<void> {
  await zipTable(file, /fails|\.txt$/i, '|', ['SETTLEMENT DATE', 'CUSIP', 'SYMBOL', 'DESCRIPTION', 'PRICE'], (date, cusip, ticker, name, price) => {
    if (!/^\d{8}$/.test(date) || !/^[0-9A-Z]{9}$/.test(cusip)) return
    // A number that was replaced, or is not in use yet, has its ticker with four letters more.
    const symbol = marketSymbol(ticker).replace(/^(.+)(?:XXXX|ZZZZ)$/, '$1')
    const settled = dayOf(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}`)
    if (!symbol || !Number.isFinite(settled)) return
    const share = shares.get(cusip) ?? { symbol, name, seen: 0, days: [], prices: [] }
    shares.set(cusip, share)
    if (settled >= share.seen) Object.assign(share, { symbol, name, seen: settled })
    const close = Number(price)
    if (!(close > 0)) return
    // The price is the close of the weekday before.
    share.days.push(settled - ([3, 1, 1, 1, 1, 1, 2][(settled + 3) % 7]))
    share.prices.push(close)
  }, check)
}
/** The last close of a share on or before a day, when there is one from the month before it. */
function closeOn(share: Share | undefined, day: number): number | null {
  let best = -1
  share?.days.forEach((d, i) => { if (d <= day && d > day - 31 && (best < 0 || d >= share.days[best])) best = i })
  return best < 0 ? null : share!.prices[best]
}

/** The shares each number has in the reports of the newest quarter, over all managers. */
export async function readFunds(file: string, priced: (cusip: string, end: string) => number | null, check: () => void = () => {}): Promise<{ end: string; shares: Record<string, number>; ads: string[] }> {
  const reports: { id: string; at: string; amends: boolean; manager: string; end: string }[] = []
  await zipTable(file, /^SUBMISSION\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'FILING_DATE', 'SUBMISSIONTYPE', 'CIK', 'PERIODOFREPORT'], (id, filed, type, manager, period) => {
    const at = secDate(filed); const end = secDate(period)
    if (at && end && /^13F-HR(\/A)?$/.test(type)) reports.push({ id, at, amends: type.endsWith('A'), manager: manager.replace(/^0+/, ''), end })
  }, check)
  const adds = new Set<string>()
  await zipTable(file, /^COVERPAGE\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'AMENDMENTTYPE'], (id, type) => { if (/^NEW HOLDINGS$/i.test(type.trim())) adds.add(id) }, check)
  // Late reports for older quarters are in the same file. The quarter is the one most managers report on.
  const ends = new Map<string, number>()
  for (const r of reports) ends.set(r.end, (ends.get(r.end) ?? 0) + 1)
  const end = [...ends].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (!end) throw new Error('The SEC file holds no fund report.')
  // A corrected report takes the place of the one before it. One that only adds holdings is counted with it.
  const counted = new Map<string, string[]>()
  for (const r of reports.filter((r) => r.end === end).sort((a, b) => a.at.localeCompare(b.at) || Number(a.amends) - Number(b.amends) || a.id.localeCompare(b.id))) {
    counted.set(r.manager, r.amends && adds.has(r.id) ? [...counted.get(r.manager) ?? [], r.id] : [r.id])
  }
  const use = new Set([...counted.values()].flat())
  const prices = new Map<string, number | null>()
  const shares: Record<string, number> = {}
  const titles = new Map<string, [rows: number, ads: number]>()
  await zipTable(file, /^INFOTABLE\.tsv$/i, '\t', ['ACCESSION_NUMBER', 'CUSIP', 'VALUE', 'SSHPRNAMT', 'SSHPRNAMTTYPE', 'PUTCALL', 'TITLEOFCLASS'], (id, number, value, amount, kind, option, title) => {
    // Options and bonds are not shares.
    if (!use.has(id) || option.trim() || kind.trim().toUpperCase() !== 'SH') return
    const cusip = number.trim().toUpperCase().padStart(9, '0'); const held = Number(amount)
    if (!(held > 0)) return
    const said = titles.get(cusip) ?? [0, 0]; said[0] += 1; if (CERTIFICATE.test(title)) said[1] += 1; titles.set(cusip, said)
    if (!prices.has(cusip)) prices.set(cusip, priced(cusip, end))
    const price = prices.get(cusip)
    if (price) {
      const paid = Number(value) / held / price
      // Some still give the value in thousands, as the form asked until 2023. Their shares are right.
      if (![paid, paid * 1000].some((x) => x > 0.5 && x < 2)) return
    }
    shares[cusip] = (shares[cusip] ?? 0) + held
  }, check)
  // Each manager writes the title by hand, and many write "COM" for everything. Nobody calls a plain share a certificate.
  return { end, shares, ads: [...titles].filter(([, [rows, ads]]) => ads * 4 >= rows).map(([cusip]) => cusip) }
}

/** What the files say about each ticker. A year of closes of every share is a second of work, so it lets others in. */
export async function marketLines(shares: Map<string, Share>, funds: SecMarket['funds'], now: number): Promise<SecMarket['lines']> {
  const byTicker = new Map<string, [string, Share][]>()
  for (const entry of shares) byTicker.set(entry[1].symbol, [...byTicker.get(entry[1].symbol) ?? [], entry])
  const target = Math.floor((now - PRICE_YEAR_MS) / DAY_MS)
  const word = (s: Share) => s.name.toUpperCase().match(/[A-Z0-9]+/)?.[0]
  const lines: SecMarket['lines'] = {}
  const certificates = new Set(funds?.ads)
  let done = 0
  for (const [symbol, found] of byTicker) {
    if (++done % 100 === 0) await new Promise((resolve) => { setImmediate(resolve) })
    found.sort((a, b) => b[1].seen - a[1].seen)
    // A share gets a new number when the company moves its seat or merges its shares, and keeps its ticker. A ticker
    // that went to another company starts anew.
    const same = found.filter(([, s]) => word(s) === word(found[0][1]))
    const byDay = new Map<number, number>()
    for (const [, s] of [...same].reverse()) s.days.forEach((d, i) => byDay.set(d, s.prices[i]))
    const closes = [...byDay].sort((a, b) => a[0] - b[0])
    if (!closes.length) continue
    const year_ago = closes.filter(([d]) => d >= target - YEAR_AGO_FROM && d <= target + YEAR_AGO_TO).map(([d, p]): Close => [iso(d), p])
    const jumps = closes.slice(1).map(([d, p], i) => ({ d, by: splitIn(closes[i][1], p) })).filter((j) => j.by !== 1)
    const split = jumps.filter((j) => j.d > target).reduce((n, j) => n * j.by, 1)
    const held = same.reduce((sum, [cusip]) => sum + (funds?.shares[cusip] ?? 0), 0)
    // Shares counted before a split cannot be held against today's price.
    const usable = held > 0 && !jumps.some((j) => j.d > dayOf(funds!.end))
    const [d, p] = closes[closes.length - 1]
    const then = d - PRICE_YEAR_MS / DAY_MS
    const [near] = closes.filter(([x]) => Math.abs(x - then) <= 6).sort((a, b) => Math.abs(a[0] - then) - Math.abs(b[0] - then))
    const newest = jumps[jumps.length - 1]?.d
    const year = near && !jumps.some((j) => j.d > near[0]) ? closes.filter(([x]) => x >= near[0]) : null
    const high = year?.every(([x, p], i) => { const [y, q] = year[i - 1] ?? [x, p]; return x - y <= MOST_DAYS_OUT && Math.max(p, q) / Math.min(p, q) < LARGEST_STEP }) ? year.reduce((top, c) => (c[1] >= top[1] ? c : top)) : null
    lines[symbol] = { last: [iso(d), p], year_ago, split, ...(usable ? { funds: held } : {}), ...(year ? { before: [iso(near[0]), near[1]] as Close } : {}), ...(high ? { high: [iso(high[0]), high[1]] as Close } : {}), ...(newest === undefined ? {} : { jump: iso(newest) }), ...(certificates.has(found[0][0]) || CERTIFICATE.test(found[0][1].name) ? { ads: true as const } : {}) }
  }
  return lines
}

async function collect(sec: Source, now: number, last: SecMarket | null): Promise<SecMarket> {
  const files = closeFiles(await sec.text(CLOSES_PAGE), now, LATE)
  // A year is 23 files, or a few less while the newest are late.
  if (files.length < 20) throw new Error('The SEC page lists less than a year of files.')
  const shares = new Map<string, Share>()
  for (const url of files) await sec.file(url, (file) => readCloses(file, shares, sec.check))
  // The fund reports are a hundred megabytes and change once a quarter, so a set that was read is kept. A bad moment
  // there does not cost the prices: the last quarter stays, with its own date, and the read is tried again soon.
  let funds = last?.funds ?? null
  try {
    const url = fundsFile(await sec.text(FUNDS_PAGE))
    if (!url) sec.missed('The SEC page lists no fund reports.', 'funds')
    else if (url !== funds?.file || !funds.ads) {
      const read = await sec.file(url, (file) => readFunds(file, (cusip, end) => closeOn(shares.get(cusip), dayOf(end)), sec.check))
      if (read && read.end >= (funds?.end ?? '') && Object.keys(read.shares).length >= 0.7 * Object.keys(funds?.shares ?? {}).length) funds = { file: url, ...read }
      else sec.missed('The newest fund reports are not all there.', 'funds')
    }
  } catch (error) { sec.check(); sec.missed(`Fund reports not read: ${error instanceof Error ? error.message : String(error)}.`, 'funds') }
  const lines = await marketLines(shares, funds, now)
  if (!Object.values(lines).some((l) => l.year_ago.length)) throw new Error('The SEC files hold no price of a year ago.')
  return { version: 4, retrieved_at: new Date(now).toISOString(), funds, lines }
}

export function isSecMarket(value: unknown): value is SecMarket {
  const m = value as SecMarket | null
  const record = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
  const amount = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0
  const close = (v: unknown) => Array.isArray(v) && typeof v[0] === 'string' && Number.isFinite(Date.parse(v[0])) && amount(v[1])
  return record(m) && [1, 2, 3, 4].includes(m!.version) && typeof m!.retrieved_at === 'string' && Number.isFinite(Date.parse(m!.retrieved_at))
    && (m!.funds === null || record(m!.funds) && typeof m!.funds!.file === 'string' && secDate(m!.funds!.end) !== null && record(m!.funds!.shares) && Object.values(m!.funds!.shares).every(amount) && (m!.funds!.ads === undefined || Array.isArray(m!.funds!.ads)))
    && record(m!.lines) && Object.values(m!.lines).every((l) => record(l) && close(l.last) && Array.isArray(l.year_ago) && l.year_ago.every(close) && amount(l.split) && (l.funds === undefined || amount(l.funds)) && (l.before === undefined || close(l.before)) && (l.high === undefined || close(l.high)) && (l.jump === undefined || secDate(l.jump) !== null))
}

export const createSecMarket = (file: string, deps: SourceDeps = {}) => createSourceStore<SecMarket>(file, {
  every: EVERY, retry: RETRY, valid: isSecMarket, outdated: (m) => m.version < 4, size: (m) => Object.values(m.lines).filter((l) => l.year_ago.length).length, collect,
  parts: {
    prices: { name: 'US share prices (SEC)', url: CLOSES_PAGE, screened: 'all', days: (m, now) => Object.entries(m.lines).map(([ticker, l]) => [ticker, recentClose(l, now) ? l.last[0] : undefined]) },
    funds: { name: 'US shares held by funds (SEC)', url: FUNDS_PAGE, screened: 'all', days: (m) => Object.entries(m.lines).map(([ticker, l]) => [ticker, l.funds === undefined ? undefined : m.funds?.end]) },
  },
}, deps)
