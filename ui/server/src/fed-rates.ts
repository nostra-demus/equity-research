// The Federal Reserve's daily exchange rates (H.10), one page for each currency from the year 2000 on. Free, no key.

const DAY_MS = 86_400_000
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAY_RATE = new RegExp(`(\\d{1,2})-(${MONTHS.join('|')})-(\\d{2})\\s+(\\d+\\.\\d+)`, 'gi')

/** Every day on the page and its rate as printed, oldest first. */
export function dayRates(html: string, now: number): { at: number; rate: number }[] {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')
  const days = [...text.matchAll(DAY_RATE)].map(([, d, m, y, rate]) => ({ at: Date.UTC(2000 + Number(y), MONTHS.indexOf(m.toUpperCase()), Number(d)), rate: Number(rate) })).filter((r) => r.rate > 0).sort((a, b) => a.at - b.at)
  const last = days.at(-1)
  if (!last || now - last.at > 45 * DAY_MS) throw new Error('The Federal Reserve page has no recent exchange rate.')
  return days
}

/** What one unit of a currency is worth in US dollars: on a day, or in the middle over a stretch of days. */
export interface InDollars { on(day: number): number; over(from: number, to: number): number }
export const DOLLAR: InDollars = { on: () => 1, over: () => 1 }
/** The euro and the pound are printed as dollars for one of them, every other currency as units for one dollar. */
export function inDollars(html: string, now: number): InDollars {
  const direct = /Rates in U\.?S\.? dollars per/i.test(html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' '))
  if (!direct && !/per U\.?S\.? dollar/i.test(html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' '))) throw new Error('The Federal Reserve page does not say which way its rates go.')
  const days = dayRates(html, now).map(({ at, rate }) => ({ at, usd: direct ? rate : 1 / rate }))
  const on = (day: number) => (days.findLast((r) => r.at <= day) ?? days[0]).usd
  return { on, over: (from, to) => { const within = days.filter((r) => r.at >= from && r.at < to); return within.length ? within.reduce((sum, r) => sum + r.usd, 0) / within.length : on(to) } }
}
