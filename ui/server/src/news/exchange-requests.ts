// What this app really sends to the exchanges and other sites whose rules forbid programs. Node announces every request its fetch
// sends, each step of a redirect included, so this sees the traffic itself and not what the code means to do.
// It covers the engine's own process. A Claude or Codex run is a program of its own and is not counted here.

import diagnostics from 'node:diagnostics_channel'
import fs from 'node:fs'
import path from 'node:path'
import { barsPrograms } from './sources/approved-domains'

const FILE = 'exchange-requests.ndjson'
const MAX_BYTES = 2_000_000 // about five days of the permitted feeds

interface Line { at: string; host?: string; path?: string }
export interface ExchangeRequests {
  since: string | null // counting from here; null = not counting now, so an empty list proves nothing
  requests: { host: string; path: string; published_feed: boolean; count: number; last_at: string }[]
}

let logging: string | null = null

/** Every host this process asked since it started counting, barred or not. A site that is missing here was not asked, and
 *  the sites that are here show that the counting sees the traffic. Host names only: an address can carry a key. */
export interface OutboundHosts { since: string | null; hosts: { host: string; count: number; last_at: string }[] }
const hosts = new Map<string, { count: number; last_at: string }>()
let counting: string | null = null
export const outboundHosts = (): OutboundHosts => ({ since: counting, hosts: [...hosts].map(([host, seen]) => ({ host, ...seen })).sort((a, b) => b.count - a.count || a.host.localeCompare(b.host)) })

/** Write down every request to these exchanges from now on. Called once by whichever process runs the scanner. */
export function logExchangeRequests(stateDir: string): void {
  const write = (line: Line) => {
    try {
      const file = path.join(logging!, FILE)
      fs.mkdirSync(logging!, { recursive: true })
      if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) {
        const kept = fs.readFileSync(file, 'utf8').slice(-MAX_BYTES / 2)
        fs.writeFileSync(file, kept.slice(kept.indexOf('\n') + 1))
      }
      fs.appendFileSync(file, JSON.stringify(line) + '\n')
    } catch { /* the count must never stop a read */ }
  }
  if (!logging) {
    counting = new Date().toISOString()
    diagnostics.subscribe('undici:request:create', (message: any) => {
      try {
        const host = new URL(String(message.request.origin)).hostname
        hosts.set(host, { count: (hosts.get(host)?.count ?? 0) + 1, last_at: new Date().toISOString() })
        if (logging && barsPrograms(host)) write({ at: new Date().toISOString(), host, path: String(message.request.path).split('?')[0] })
      } catch { /* not an address: nothing to count */ }
    })
  }
  if (logging === stateDir) return
  logging = stateDir
  write({ at: new Date().toISOString() }) // counting began, so "no requests" can be told from "not counting"
}

/** The last 24 hours, one row per address, the ones that are not a feed the exchange publishes first. The feeds are asked
 *  every few minutes and are counted too, so an hour without a line means that the counting stopped. */
export function readExchangeRequests(stateDir: string, feedUrls: string[], now = new Date()): ExchangeRequests {
  // A feed can move to another host of the same exchange, so it is known by its exchange and its path.
  const feedAt = (host: string, path: string) => `${barsPrograms(host)} ${path}`
  const feeds = new Set(feedUrls.map((u) => { try { return feedAt(new URL(u).hostname, new URL(u).pathname) } catch { return '' } }))
  const from = new Date(now.getTime() - 24 * 3_600_000).toISOString()
  const rows = new Map<string, ExchangeRequests['requests'][number]>()
  let first: string | null = null, last = ''
  let text = ''
  try { text = fs.readFileSync(path.join(stateDir, FILE), 'utf8') } catch { /* nothing counted yet */ }
  for (const raw of text.split('\n')) {
    let line: Line
    try { line = JSON.parse(raw) } catch { continue }
    if (!line.at) continue
    first ??= line.at
    last = line.at
    if (!line.host || !line.path || line.at < from) continue
    const key = line.host + line.path
    const row = rows.get(key) ?? { host: line.host, path: line.path, published_feed: feeds.has(feedAt(line.host, line.path)), count: 0, last_at: line.at }
    row.count++
    row.last_at = line.at
    rows.set(key, row)
  }
  return {
    since: now.getTime() - Date.parse(last) < 3_600_000 ? (first! < from ? from : first) : null,
    requests: [...rows.values()].sort((a, b) => Number(a.published_feed) - Number(b.published_feed) || b.count - a.count),
  }
}
