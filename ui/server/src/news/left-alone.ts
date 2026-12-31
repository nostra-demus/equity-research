import fs from 'node:fs'
import path from 'node:path'

// A source that said no is left alone for a while, also across a restart, which is why it is written down. A no holds for
// everything here that reads from that service, whichever part of the app was told it.

/** The one name under which prices are asked for: our own, never a browser's. */
export const PLAIN_NAME = 'company-data-reader/1.0'
/** An answer to a request that is no answer. 404 only says that nothing in the request is known. A page where data should be,
 *  such as one that asks for consent, is a no as well; only the reader can see that. */
export const isNo = (status: number) => status >= 400 && status < 500 && status !== 404

const HOUR = 3_600_000
const LONGEST_MS = 12 * HOUR
/** CNBC refuses a plain name now and then and answers it again soon after, and the Watchlist, its alerts and the commodity
 *  tiles have no other price: an hour. Every other source: half a day. */
export const leftAloneFor = (source: string): number => (source.startsWith('cnbc') ? HOUR : LONGEST_MS)
const fileIn = (dir: string) => path.join(dir, 'left-alone.json')
const read = (dir: string): Record<string, string> => {
  try { const kept: unknown = JSON.parse(fs.readFileSync(fileIn(dir), 'utf8')); return kept && typeof kept === 'object' ? kept as Record<string, string> : {} } catch { return {} }
}
/** Until when it is left alone, or null: it can be asked. A time farther off than we ever set is a damaged file. */
export function leftAloneUntil(dir: string, source: string, now: number): string | null {
  const until = Date.parse(read(dir)[source] ?? '')
  return until > now && until <= now + LONGEST_MS ? new Date(until).toISOString() : null
}
export function leaveAlone(dir: string, source: string, now: number): void {
  try {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(`${fileIn(dir)}.new`, JSON.stringify({ ...read(dir), [source]: new Date(now + leftAloneFor(source)).toISOString() }))
    fs.renameSync(`${fileIn(dir)}.new`, fileIn(dir))
  } catch (error) { console.warn(`[left-alone] ${source}: ${error instanceof Error ? error.message : error}`) }
}
