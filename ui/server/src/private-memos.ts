import { webcrypto } from 'node:crypto'
import { constants, type Dirent, type Stats } from 'node:fs'
import { lstat, open, readdir, realpath } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { isValidCalendarISODate } from './outputs'
import { privateMemoReader } from './private-memo-access'
import { isValidTicker } from './sandbox'

const store = path.join(os.homedir(), '.config', 'nostra-engine', 'private-memos')
const maxMemoBytes = 8 * 1024 * 1024
type Reader = (req: FastifyRequest) => Promise<string | null>

function owned(stat: Stats, allowedModes: readonly number[]): boolean {
  return typeof process.geteuid === 'function' && stat.uid === process.geteuid()
    && allowedModes.includes(stat.mode & 0o7777)
}

async function directory(dir: string): Promise<string> {
  const stat = await lstat(dir)
  if (!stat.isDirectory() || !owned(stat, [0o500, 0o700]) || await realpath(dir) !== dir) {
    throw new Error('unavailable')
  }
  return dir
}

function requireSafeFile(stat: Stats, maxBytes: number, exactBytes?: number): void {
  if (!stat.isFile() || !owned(stat, [0o400, 0o600]) || stat.nlink !== 1 || stat.size < 1
    || stat.size > maxBytes || (exactBytes !== undefined && stat.size !== exactBytes)) throw new Error('unavailable')
}

async function readFile(file: string, maxBytes: number, exactBytes?: number) {
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = await handle.stat()
    requireSafeFile(stat, maxBytes, exactBytes)
    // Bound allocation and reads even if an operator is in the middle of replacing a file.
    const bytes = Buffer.alloc(stat.size)
    let offset = 0
    while (offset < bytes.length) {
      const n = (await handle.read(bytes, offset, bytes.length - offset, offset)).bytesRead
      if (!n) throw new Error('unavailable')
      offset += n
    }
    if ((await handle.stat()).size !== bytes.length) throw new Error('unavailable')
    return bytes
  } finally {
    await handle.close()
  }
}

async function dateDirectories(tickerDir: string) {
  return (await readdir(tickerDir, { withFileTypes: true })).filter(e => e.isDirectory() && isValidCalendarISODate(e.name))
}

async function ownedMemo(tickerDir: string, ticker: string, entry: Dirent, owner: string): Promise<{ file: string; bytes: number; sha256: string } | null> {
  try {
    const dir = await directory(path.join(tickerDir, entry.name))
    const receipt = JSON.parse((await readFile(path.join(dir, 'receipt.json'), 4096)).toString('utf8'))
    if (receipt?.schema_version !== 1 || receipt.ticker !== ticker || receipt.date !== entry.name || receipt.owner !== owner
        || !Number.isSafeInteger(receipt.bytes) || receipt.bytes < 1 || receipt.bytes > maxMemoBytes
        || typeof receipt.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(receipt.sha256)) return null
    // Discovery reads receipts and metadata only. The detail request verifies the bytes on its own handle.
    const file = path.join(dir, 'memo.md')
    requireSafeFile(await lstat(file), maxMemoBytes, receipt.bytes)
    return { file, bytes: receipt.bytes, sha256: receipt.sha256 }
  } catch { return null }
}

export function registerPrivateMemoRoutes(app: FastifyInstance, root = store, reader: Reader = privateMemoReader): void {
  const route = {
    config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    // Run on every response, including early rejections from application hooks.
    onSend: async (_req: FastifyRequest, reply: FastifyReply, payload: unknown) => {
      reply.removeHeader('Access-Control-Allow-Origin').removeHeader('Access-Control-Allow-Credentials')
      reply.header('Cache-Control', 'private, no-store')
        .header('Vary', 'Origin, Cookie, Cf-Access-Jwt-Assertion')
        .header('Cross-Origin-Resource-Policy', 'same-origin')
        .header('X-Content-Type-Options', 'nosniff')
      return payload
    },
  }
  async function identity(req: FastifyRequest) {
    try { return await reader(req) } catch { return null }
  }

  async function tickerDirectory(ticker: string): Promise<string> {
    if (!isValidTicker(ticker)) throw new Error('unavailable')
    const base = await directory(root)
    const entry = (await readdir(base, { withFileTypes: true })).find(e => e.isDirectory() && e.name === ticker)
    if (!entry) throw new Error('unavailable')
    return directory(path.join(base, entry.name))
  }

  app.get<{ Params: { ticker: string } }>('/api/private-memos/:ticker', route, async (req, reply) => {
    const owner = await identity(req)
    if (!owner) return reply.code(401).send({ error: 'unauthorized' })
    const { ticker } = req.params
    const memos: { date: string }[] = []
    try {
      const dir = await tickerDirectory(ticker)
      const dates = (await dateDirectories(dir)).sort((a, b) => b.name.localeCompare(a.name))
      for (const entry of dates) {
        if (await ownedMemo(dir, ticker, entry, owner)) memos.push({ date: entry.name })
      }
    } catch { /* Missing, invalid and inaccessible tickers disclose no entries. */ }
    return { memos }
  })

  app.get<{ Params: { ticker: string; date: string } }>('/api/private-memos/:ticker/:date', route, async (req, reply) => {
    const owner = await identity(req)
    if (!owner) return reply.code(401).send({ error: 'unauthorized' })
    const { ticker, date } = req.params
    try {
      const dir = await tickerDirectory(ticker)
      // Only directory entries enumerated from the store ever supply path segments.
      const entry = (await dateDirectories(dir)).find(e => e.name === date)
      const memo = entry && await ownedMemo(dir, ticker, entry, owner)
      if (memo) {
        const bytes = await readFile(memo.file, maxMemoBytes, memo.bytes)
        const hash = await webcrypto.subtle.digest('SHA-256', bytes)
        if (Buffer.from(hash).toString('hex') === memo.sha256) {
          // Preserve a legitimate leading BOM as well as every original newline.
          return { markdown: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }
        }
      }
    } catch { /* Same response for missing, unowned, or unverified material. */ }
    return reply.code(404).send({ error: 'not found' })
  })
}
