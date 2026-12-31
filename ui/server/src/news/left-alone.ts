import fs from 'node:fs'
import path from 'node:path'

// A source that said no is left alone for a while, also across a restart, which is why it is written down. A no holds for
// everything here that reads from that service, whichever part of the app was told it.

/** The one name under which prices are asked for: our own, never a browser's. */
export const PLAIN_NAME = 'company-data-reader/1.0'
/** A no, as an error says it. Not one: 400, 404 and 414, which are about what was asked for (these shares), and 408 and 425,
 *  which say to ask again. */
export const NO = /HTTP 4(?!00|04|08|14|25)\d\d|with a page/
export const isNo = (status: number) => NO.test(`HTTP ${status}`)
/** Words where data should be, such as a page that asks for consent, are a no too. An empty or cut-off answer is a mishap. */
export const isPage = (text: string) => /^\s*[^\s{[]/.test(text)

const HOUR = 3_600_000
/** CNBC refuses a plain name now and then and answers it again soon after, and the Watchlist, its alerts and the commodity
 *  tiles have no other price: an hour. Every other source: half a day. */
export const leftAloneFor = (source: string): number => (source.startsWith('cnbc') ? HOUR : 12 * HOUR)
const fileIn = (dir: string) => path.join(dir, 'left-alone.json')
const read = (dir: string): Record<string, string> => {
  try { const kept: unknown = JSON.parse(fs.readFileSync(fileIn(dir), 'utf8')); return kept && typeof kept === 'object' ? kept as Record<string, string> : {} } catch { return {} }
}
/** Until when it is left alone, or null: it can be asked. A time farther off than we ever set is a damaged file. */
export function leftAloneUntil(dir: string, source: string, now: number): string | null {
  const until = Date.parse(read(dir)[source] ?? '')
  return until > now && until <= now + leftAloneFor(source) ? new Date(until).toISOString() : null
}
export function leaveAlone(dir: string, source: string, now: number): void {
  try {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(`${fileIn(dir)}.new`, JSON.stringify({ ...read(dir), [source]: new Date(now + leftAloneFor(source)).toISOString() }))
    fs.renameSync(`${fileIn(dir)}.new`, fileIn(dir))
  } catch (error) { console.warn(`[left-alone] ${source}: ${error instanceof Error ? error.message : error}`) }
}
