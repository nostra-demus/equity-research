import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmod, link, mkdir, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import { registerPrivateMemoRoutes } from '../src/private-memos'

const repo = fileURLToPath(new URL('../../../', import.meta.url))
const cache = path.join(repo, '.cache')
await mkdir(cache, { recursive: true })
const store = await realpath(await mkdtemp(path.join(cache, 'private-memo-test-')))
const ticker = 'DEMO'
const owner = 'reader@example.test'
const other = 'other@example.test'
const memo = '\uFEFF# A synthetic memo\r\n\r\nSynthetic text with a £ sign.\r\n'
const app = Fastify({ logger: false })
app.addHook('onRequest', async (req, reply) => {
  // A global CORS allow-list and an early rate-limit/error hook cannot expose this endpoint.
  reply.header('Access-Control-Allow-Origin', 'http://localhost:3333')
  if (req.headers['x-synthetic-limit']) return reply.code(429).send({ error: 'test limit' })
})
let principal: string | null = owner
registerPrivateMemoRoutes(app, store, async () => principal)
const prefix = '/api/private-memos/' + ticker
const tickerDir = path.join(store, ticker)
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex')
const dir = (date: string) => path.join(tickerDir, date)
async function seed(date: string, options: Record<string, unknown> = {}, content: string | Buffer = memo) {
  await mkdir(dir(date), { mode: 0o700, recursive: true })
  await writeFile(path.join(dir(date), 'receipt.json'), JSON.stringify({
    schema_version: 1, ticker, date, owner, sha256: sha(content), bytes: Buffer.byteLength(content), ...options,
  }), { mode: 0o600 })
  await writeFile(path.join(dir(date), 'memo.md'), content, { mode: 0o400 })
}
async function get(url: string, status: number) {
  const res = await app.inject({ method: 'GET', url })
  assert.equal(res.statusCode, status, url)
  assert.equal(res.headers['cache-control'], 'private, no-store')
  assert.equal(res.headers['x-content-type-options'], 'nosniff')
  assert.equal(res.headers['cross-origin-resource-policy'], 'same-origin')
  assert.equal(res.headers['access-control-allow-origin'], undefined)
  return res.json()
}
try {
  await seed('2026-03-01')
  await seed('2026-01-01')
  await seed('2026-02-01', { owner: other })
  await seed('2026-03-02', { owner: ' reader@example.test' })
  await seed('2026-03-03', { ticker: 'ANOTHER' })
  await seed('2026-03-04', { date: '2026-03-03' })
  await seed('2026-03-05', {}, 'sealed A')
  const changed = path.join(dir('2026-03-05'), 'memo.md')
  await chmod(changed, 0o600)
  await writeFile(changed, 'sealed B') // same length as the original, mismatched SHA-256
  await seed('2026-03-06', { bytes: 5 })
  await seed('2026-03-07', { schema_version: 2 })
  await seed('2026-03-08', {}, Buffer.from([0xff, 0xff]))
  await seed('2026-03-09')
  await chmod(path.join(dir('2026-03-09'), 'receipt.json'), 0o644)
  await seed('2026-03-10')
  await chmod(path.join(dir('2026-03-10'), 'memo.md'), 0o644)
  await seed('2026-03-11')
  await chmod(dir('2026-03-11'), 0o755)
  await seed('2026-03-12')
  const hidden = path.join(store, 'synthetic-external-file')
  await rename(path.join(dir('2026-03-12'), 'memo.md'), hidden)
  await symlink(hidden, path.join(dir('2026-03-12'), 'memo.md'))
  await seed('2026-03-13')
  await link(path.join(dir('2026-03-13'), 'memo.md'), path.join(store, 'synthetic-hard-link'))
  await seed('2026-03-14')
  await rm(path.join(dir('2026-03-14'), 'memo.md'))
  await seed('2026-03-15')
  await writeFile(path.join(dir('2026-03-15'), 'receipt.json'), '{broken')
  await seed('2026-02-31')
  await symlink(dir('2026-03-01'), dir('2026-03-16'))
  await symlink(tickerDir, path.join(store, 'ALIAS'))
  // A matching filesystem name alone is insufficient: both levels must be actual directories.
  await writeFile(dir('2026-03-17'), 'fixture', { mode: 0o600 })
  await writeFile(path.join(store, 'PLAIN'), 'fixture', { mode: 0o600 })
  // An owned receipt can advertise a date when file type, size and permissions match.
  // Opening still refuses same-size tampering (05) and hash-valid invalid UTF-8 (08).
  const dates = { memos: ['2026-03-08', '2026-03-05', '2026-03-01', '2026-01-01'].map(date => ({ date })) }
  const missing = { error: 'not found' }
  assert.deepEqual(await get(prefix, 200), dates)
  assert.deepEqual(await get(prefix + '/2026-03-01', 200), { markdown: memo })
  assert.deepEqual(await get(prefix + '/2026-03-01?file=receipt.json', 200), { markdown: memo })
  for (const date of ['2026-02-01', '2026-02-31', 'receipt.json', ...Array.from({ length: 16 }, (_, i) => '2026-03-' + String(i + 2).padStart(2, '0'))]) {
    assert.deepEqual(await get(prefix + '/' + date, 404), missing)
  }
  for (const name of ['ALIAS', 'PLAIN', 'UNKNOWN', 'BAD%2FSYMBOL', 'lowercase']) {
    assert.deepEqual(await get('/api/private-memos/' + name, 200), { memos: [] })
    assert.deepEqual(await get('/api/private-memos/' + name + '/2026-03-01', 404), missing)
  }
  principal = other
  assert.deepEqual(await get(prefix, 200), { memos: [{ date: '2026-02-01' }] })
  assert.deepEqual(await get(prefix + '/2026-03-01', 404), missing)
  principal = null
  for (const url of [prefix, prefix + '/2026-03-01']) {
    assert.deepEqual(await get(url, 401), { error: 'unauthorized' })
    const forged = await app.inject({ method: 'GET', url, headers: { 'cf-access-authenticated-user-email': owner } })
    assert.equal(forged.statusCode, 401)
  }
  principal = owner
  await chmod(store, 0o755)
  assert.deepEqual(await get(prefix, 200), { memos: [] })
  assert.deepEqual(await get(prefix + '/2026-03-01', 404), missing)
  const early = await app.inject({ method: 'GET', url: prefix, headers: { 'x-synthetic-limit': '1' } })
  assert.equal(early.statusCode, 429)
  assert.equal(early.headers['cache-control'], 'private, no-store')
  assert.equal(early.headers['access-control-allow-origin'], undefined)
  // Requests, including invalid ones, have never changed the sealed bytes.
  assert.equal(await readFile(path.join(dir('2026-03-01'), 'memo.md'), 'utf8'), memo)
  console.log('Private memo route checks passed')
} finally {
  await app.close()
  await rm(store, { recursive: true, force: true })
}
