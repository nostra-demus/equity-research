import fs from 'node:fs'
import path from 'node:path'

// A source that said no is left alone for half a day, also across a restart, which is why it is written down. It holds for
// both readers of Yahoo and for the list of prices from CNBC, not for the older reader of single CNBC prices.

export const LEFT_ALONE_MS = 12 * 3_600_000
const fileIn = (dir: string) => path.join(dir, 'left-alone.json')
const read = (dir: string): Record<string, string> => {
  try { const kept: unknown = JSON.parse(fs.readFileSync(fileIn(dir), 'utf8')); return kept && typeof kept === 'object' ? kept as Record<string, string> : {} } catch { return {} }
}
/** Until when it is left alone, or null: it can be asked. A time farther off than we ever set is a damaged file. */
export function leftAloneUntil(dir: string, source: string, now: number): string | null {
  const until = Date.parse(read(dir)[source] ?? '')
  return until > now && until <= now + LEFT_ALONE_MS ? new Date(until).toISOString() : null
}
export function leaveAlone(dir: string, source: string, now: number): void {
  try {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(`${fileIn(dir)}.new`, JSON.stringify({ ...read(dir), [source]: new Date(now + LEFT_ALONE_MS).toISOString() }))
    fs.renameSync(`${fileIn(dir)}.new`, fileIn(dir))
  } catch (error) { console.warn(`[left-alone] ${source}: ${error instanceof Error ? error.message : error}`) }
}
