import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { companyFrom, type Book, type HeldShare, type Year } from './europe-facts'
import { DOLLAR, inDollars, type InDollars } from './fed-rates'
import { KOREA } from './korea-companies'
import { createSourceStore, fetchSecText, type Source, type SourceDeps } from './source-store'
import { fetchText } from './taiwan-facts'
import type { HomeCompany } from './theme-screen'
import type { SourceId } from '../../shared/theme-screen'
import { fromKorean, zipLines, zipNames } from './zip-lines'

// The larger companies of the Korea Exchange. The accounts come from the regulator (Financial Supervisory Service), which
// puts the statements of every listed company into one file for each report and statement. The files are open to anybody,
// without a login or a key, and may be used for one's own purposes such as investment decisions. Asking too much of the
// server can lead to limits (its terms, article 10), so each file is read once and again only when the regulator made it anew.
//
// Income and cash flow are the last yearly report, with this year's months in and the same months of last year out: the
// past 12 months. How many shares there are is the profit divided by the profit per share. The price is the newest one from
// the shared price reader, or else the one that US funds put on the share in their reports (europe-facts.ts).

const REGULATOR = 'https://opendart.fss.or.kr'
export const KOREA_PAGE = `${REGULATOR}/disclosureinfo/fnltt/dwld/main.do`
export const KOREA_LIST = `${REGULATOR}/disclosureinfo/fnltt/dwld/list.do`
export const koreaFile = (name: string) => `${REGULATOR}/cmm/downloadFnlttZip.do?fl_nm=${name}`
/** A company's own reports at the regulator. */
const reportsOf = (code: string) => `https://dart.fss.or.kr/html/search/SearchCompany_M2.html?textCrpNM=${code}`
export const WON_PAGE = 'https://www.federalreserve.gov/releases/h10/hist/dat00_ko.htm'

const DAY_MS = 86_400_000
const RETRY_MS = 6 * 60 * 60_000
/** The files have 4 to 7 MB, and the server sends about 1 MB a minute. */
const MAX_BYTES = 40_000_000
const FILE_SECONDS = 20 * 60
/** A yearly report is out three months after the year. One this old means the next is missing here, not late. */
const OLD_MS = 580 * DAY_MS

// ---- The regulator's files ----------------------------------------------------------------------------------------

type Kind = 'PL' | 'BS' | 'CF'
/** An item for the months of the year so far and for the same months a year before, then the same for the last three months.
 *  A yearly report has the first two. A balance sheet has the first. */
type Four = [now: number | null, prior: number | null, quarter: number | null, quarter_prior: number | null]
export interface Part { end: string; currency: string; /** In the form for banks, insurers and brokers. */ money?: true; items: Record<string, Four> }
/** One company in one file: its accounts with those of its subsidiaries (`group`), and without them. */
export interface Filed { name: string; market: string; group?: Part; own?: Part }
/** By year, report and statement ("2026_3Q_PL"): the name of the file it was read from, and the companies by their code. */
export type Sheets = Record<string, { file: string; companies: Record<string, Filed> }>

const REVENUE = ['ifrs-full_Revenue']; const GROSS = ['ifrs-full_GrossProfit']; const COST = ['ifrs-full_CostOfSales']
const OPERATING = ['dart_OperatingIncomeLoss', 'ifrs-full_ProfitLossFromOperatingActivities']
const PROFIT = ['ifrs-full_ProfitLossAttributableToOwnersOfParent', 'ifrs-full_ProfitLoss']
const EACH = 'ifrs-full_BasicEarningsLossPerShare'
const EQUITY = ['ifrs-full_EquityAttributableToOwnersOfParent', 'ifrs-full_Equity']; const LATER = ['ifrs-full_NoncurrentLiabilities']
const CASH = ['ifrs-full_CashFlowsFromUsedInOperatingActivities']
const PLANT = ['ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities']; const RIGHTS = ['ifrs-full_PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities']
const DIVIDENDS = ['ifrs-full_DividendsPaidClassifiedAsFinancingActivities']
const ITEMS = new Set([REVENUE, GROSS, COST, OPERATING, PROFIT, [EACH, `${EACH}FromContinuingOperations`, `${EACH}FromDiscontinuedOperations`], EQUITY, LATER, CASH, PLANT, RIGHTS, DIVIDENDS].flat())

/** The files on the regulator's page, by year, report and statement. The newest one, should a statement be there twice. */
export function koreaFiles(html: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const [name, key] of html.matchAll(/\b(\d{4}_[1-4]Q_(?:PL|BS|CF))_\d{14}\.zip/g)) if (name > (found.get(key) ?? '')) found.set(key, name)
  return found
}
/** Which of them are read: the newest yearly report, the newest one of the months after it, and the income statement of the
 *  same months a year before, because banks, insurers and brokers do not repeat those in the newer file. */
export function wantedSheets(files: Iterable<string>): string[] {
  const all = new Set(files); const income = [...all].filter((k) => k.endsWith('PL')).sort().reverse()
  const year = income.find((k) => k[5] === '4'); const later = income.find((k) => k[5] !== '4' && (!year || k > year))
  if (!year) return []
  const three = (key: string) => (['PL', 'BS', 'CF'] as Kind[]).map((kind) => key.slice(0, 8) + kind)
  return [...three(year), ...(later ? [...three(later), `${Number(later.slice(0, 4)) - 1}${later.slice(4)}`] : [])].filter((k) => all.has(k))
}

interface Columns { code: number; name: number; market: number; end: number; currency: number; item: number; values: number[] }
function columns(line: string, annual: boolean): Columns {
  const head = fromKorean(line).split('\t').map((h) => h.replace(/\s/g, ''))
  const like = (...names: RegExp[]) => names.map((re) => head.findIndex((h) => re.test(h))).find((i) => i >= 0) ?? -1
  const [code, name, market, end, currency, item] = ['종목코드', '회사명', '시장구분', '결산기준일', '통화', '항목코드'].map((h) => head.indexOf(h))
  // "전기" alone is the whole last year, also in a report of nine months.
  const values = annual ? [like(/^당기/), like(/^전기/), -1, -1] : [like(/^당기.*누적$/, /^당기(?!.*3개월)/), like(/^전기.*누적$/, /^전기.*(분기|반기)$/), like(/^당기.*3개월$/), like(/^전기.*3개월$/)]
  if ([code, name, market, end, currency, item, values[0]].includes(-1)) throw new Error('The columns of the regulator’s file have changed.')
  return { code, name, market, end, currency, item, values }
}
const amount = (text = ''): number | null => { const v = Number(text.replaceAll(',', '')); return text.trim() && Number.isFinite(v) ? v : null }

/** The wanted companies in one file of the regulator. */
export async function readSheet(file: string, annual: boolean, wanted: Set<string>, check: () => void = () => {}): Promise<Record<string, Filed>> {
  const found: Record<string, Filed> = {}
  // An income statement of its own (02) stands before the one that goes on to all other income (03), and the first number
  // of an item counts.
  for (const name of (await zipNames(file)).filter((n) => /\.txt$/i.test(n)).sort()) {
    const basis = name.includes('_연결_') ? 'group' : 'own'; const money = /_(금융기타|보험|은행|증권)_/.test(name)
    let at = null as Columns | null
    await zipLines(file, name, (line) => {
      if (!at) { at = columns(line, annual); return }
      const cells = line.split('\t')
      const code = cells[at.code]?.slice(1, -1); const item = cells[at.item]
      if (!wanted.has(code) || !ITEMS.has(item)) return
      const values = at.values.map((i) => amount(cells[i])) as Four
      if (values.every((v) => v === null)) return
      const company = found[code] ??= { name: fromKorean(cells[at.name]).trim(), market: fromKorean(cells[at.market]).trim() }
      const part = company[basis] ??= { end: cells[at.end].trim(), currency: cells[at.currency].trim(), ...(money ? { money: true as const } : {}), items: {} }
      if (part.end === cells[at.end].trim()) part.items[item] ??= values
    }, check)
  }
  return found
}

// ---- One company --------------------------------------------------------------------------------------------------

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS
const places = (v: number) => String(v).split('.')[1]?.length ?? 0

/** The shares behind a profit per share, or nothing where the printed one is too round to tell. */
function sharesIn(part: Part | undefined, column: 0 | 2): number | undefined {
  const of = (name: string) => part?.items[name]?.[column] ?? null
  const going = of(`${EACH}FromContinuingOperations`)
  const each = of(EACH) ?? (going === null ? null : going + (of(`${EACH}FromDiscontinuedOperations`) ?? 0))
  const profit = PROFIT.map(of).find((v) => v !== null)
  if (!each || !profit || profit / each <= 0) return undefined
  return 0.5 * 10 ** -places(each) / Math.abs(each) <= 0.05 ? profit / each : undefined
}

/** `before`: the shares at the end of the last full year, where the newest report counts them anew. */
export interface Accounts { book: Book; before?: number }
/** The past 12 months of one company, or its last full year where the months since then cannot be added. */
export function accountsOf(code: string, sheets: Sheets): Accounts | null {
  const income = Object.keys(sheets).filter((k) => k.endsWith('PL')).sort().reverse()
  for (const basis of ['group', 'own'] as const) {
    const get = (key: string | undefined, kind: Kind) => (key ? sheets[key.slice(0, 8) + kind]?.companies[code]?.[basis] : undefined)
    const has = (key: string) => PROFIT.some((name) => (get(key, 'PL')?.items[name]?.[0] ?? null) !== null)
    const year = income.find((k) => k[5] === '4' && has(k)); const full = get(year, 'PL')
    if (!full) continue
    const since = income.find((k) => k[5] !== '4' && has(k) && days(full.end, get(k, 'PL')!.end) > 80 && days(full.end, get(k, 'PL')!.end) < 290)
    /** One line under the first of its names that every report in it has: the year alone, or the past 12 months. */
    const line = (names: string[], kind: Kind, later = since): Year | undefined => {
      const before = later && get(`${Number(later.slice(0, 4)) - 1}${later.slice(4)}`, kind)
      for (const name of names) {
        const all = get(year, kind)?.items[name]; const now = get(later, kind)?.items[name]
        const whole = all?.[0] ?? null
        if (whole === null) continue
        if (!later) return { now: whole, ...(all![1] === null ? {} : { prior: all![1] }) }
        const prior = now?.[1] ?? (before && Math.abs(days(before.end, get(later, kind)?.end ?? '') - 365) < 5 ? before.items[name]?.[0] : null) ?? null
        if (now && now[0] !== null && prior !== null) return { now: whole + now[0] - prior }
      }
      return undefined
    }
    const later = line(PROFIT, 'PL') ? since : undefined
    const newest = get(later, 'PL')
    const of = (names: string[], kind: Kind) => line(names, kind, later)
    const last = (names: string[]) => { for (const name of names) { const v = (get(later, 'BS') ?? get(year, 'BS'))?.items[name]?.[0]; if (v !== null && v !== undefined) return { now: v } } return undefined }
    const sales = full.money ? undefined : of(REVENUE, 'PL'); const cost = of(COST, 'PL')
    const plant = of(PLANT, 'CF')
    const sold = !full.money && newest ? newest.items[REVENUE[0]] : undefined
    // In a first quarter the three months are the whole year so far.
    const [quarter, quarter_prior] = sold ? (sold[2] !== null && sold[3] !== null ? [sold[2], sold[3]] : later![5] === '1' ? [sold[0], sold[1]] : [null, null]) : [null, null]
    const before = sharesIn(full, 0); const shares = (newest && (sharesIn(newest, 2) ?? sharesIn(newest, 0))) ?? before
    const end = newest?.end ?? full.end
    const book = {
      start: new Date(Date.parse(end) - 364 * DAY_MS).toISOString().slice(0, 10), end, currency: full.currency, shares, sales,
      gross: of(GROSS, 'PL') ?? (sales && cost ? { now: sales.now - Math.abs(cost.now) } : undefined), operating: of(OPERATING, 'PL'), profit: of(PROFIT, 'PL'),
      equity: last(EQUITY), later: last(LATER), cash: of(CASH, 'CF'), capex: plant && { now: Math.abs(plant.now) + Math.abs(of(RIGHTS, 'CF')?.now ?? 0) }, dividends: of(DIVIDENDS, 'CF'),
      ...(newest ? { months: quarter !== null && quarter_prior !== null ? { now: quarter, prior: quarter_prior } : null } : {}),
    }
    return { book: Object.fromEntries(Object.entries(book).filter(([, v]) => v !== undefined)) as unknown as Book, ...(newest && before ? { before } : {}) }
  }
  return null
}
