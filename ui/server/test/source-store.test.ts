// The large files of a source go on where a restart cut them off, and a store says what it is doing.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { createSourceStore } from '../src/source-store'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'source-store-'))
const file = path.join(dir, 'facts.json')
let data = Buffer.from(Array.from({ length: 300_000 }, (_, i) => i % 251))
let tag = '"one"'
/** So many bytes per request, then the line is cut. */
let limit = Infinity
let ranges = true
const asked: { range?: string; sent: number }[] = []
const server = http.createServer((req, res) => {
  const range = ranges && req.headers['if-range'] === tag ? /bytes=(\d+)-/.exec(req.headers.range ?? '') : null
  const from = range ? Number(range[1]) : 0
  const body = data.subarray(from)
  asked.push({ range: req.headers.range, sent: from })
  res.writeHead(range ? 206 : 200, { etag: tag, 'content-length': body.length, ...(range ? { 'content-range': `bytes ${from}-${data.length - 1}/${data.length}` } : {}) })
  if (body.length > limit) { res.write(body.subarray(0, limit)); setTimeout(() => res.destroy(), 50) } else res.end(body)
})
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/2026q3.zip`

type Facts = { retrieved_at: string; bytes: number }
let use = async (at: string): Promise<number> => { assert.ok(fs.readFileSync(at).equals(data), 'the file is whole'); return data.length }
const parts = () => fs.readdirSync(dir).filter((f) => /\.part/.test(f)).length
const store = () => createSourceStore<Facts>(file, {
  every: 86_400_000, retry: 3_600_000, valid: (v): v is Facts => !!(v as Facts)?.retrieved_at, size: (f) => f.bytes,
  collect: async (source, now) => { source.step('the large file'); return { retrieved_at: new Date(now).toISOString(), bytes: (await source.file(url, use)) ?? 0 } },
}, { wait: async () => {} })
const run = async () => { const s = store(); await s.read(); await s.settled(); const status = s.status(); await s.close(); return status }
const warn = console.warn; console.warn = () => {}

// Cut off twice in one start (a file is asked for twice), then once more after a restart: every try goes on.
limit = 100_000
const first = await run()
assert.equal(first.state, 'failed'); assert.ok(first.error)
assert.equal(asked[0].range, undefined)
assert.equal(asked[1].range, 'bytes=100000-', 'the second try goes on')
limit = Infinity; asked.length = 0
const second = await run()
assert.deepEqual(asked.map((a) => a.sent), [200_000], 'one request, for the rest only')
assert.deepEqual([second.state, second.step, second.error], ['read', null, null])
assert.equal(parts(), 0, 'nothing is left behind')

// Another file under the same address starts from the beginning, and so does one from a server that sends no parts.
for (const change of [() => { tag = '"two"'; data = Buffer.from(data).reverse() }, () => { ranges = false }]) {
  fs.rmSync(file); limit = 100_000; await run(); limit = Infinity; change(); asked.length = 0
  assert.equal((await run()).state, 'read'); assert.deepEqual(asked.map((a) => a.sent), [0]); assert.equal(parts(), 0)
}

// A stop while the file is being read keeps it, and the next start does not ask for it again.
fs.rmSync(file); ranges = true
const whole = use
let reading!: () => void; const begun = new Promise<void>((ok) => { reading = ok })
let go!: () => void
use = async () => { reading(); await new Promise<void>((ok) => { go = ok }); throw new Error('stopped') }
const stopped = store(); await stopped.read(); await begun
assert.deepEqual([stopped.status().state, stopped.status().step], ['reading', 'the large file'])
const end = stopped.close(); go(); await end
assert.equal(parts(), 2); use = whole; asked.length = 0
assert.equal((await run()).state, 'read'); assert.deepEqual(asked, []); assert.equal(parts(), 0)

// A file that cannot be used is not kept: the next try gets it fresh.
fs.rmSync(file); use = async () => { throw new Error('not a zip') }
assert.match((await run()).error!, /not a zip/); assert.equal(parts(), 0)

// A large file that a reader can do without stays half read for the next time, and one nobody asks for any more goes.
fs.rmSync(file, { force: true }); use = whole; limit = 100_000; asked.length = 0
fs.writeFileSync(`${file}.0123456789ab.part`, 'old'); fs.writeFileSync(`${file}.0123456789ab.part.mark`, 'old')
const spare = async () => {
  const s = createSourceStore<Facts>(file, { every: 0, retry: 3_600_000, valid: (v): v is Facts => !!(v as Facts)?.retrieved_at, size: () => 1,
    collect: async (source, now) => ({ retrieved_at: new Date(now).toISOString(), bytes: await source.file(url, use).catch(() => null) ?? 1 }) }, { wait: async () => {} })
  await s.read(); await s.settled(); const { state } = s.status(); await s.close(); return state
}
assert.equal(await spare(), 'read'); assert.deepEqual(fs.readdirSync(dir).filter((f) => /0123456789ab/.test(f)), []); assert.equal(parts(), 2)
limit = Infinity; asked.length = 0; assert.equal(await spare(), 'read'); assert.deepEqual(asked.map((a) => a.sent), [200_000]); assert.equal(parts(), 0)

// A refusal makes the store wait the full time, also when something else failed after it. One bad moment does not.
for (const [faults, minutes] of [[['HTTP 429', 'HTTP 429', 'HTTP 503', 'HTTP 503'], 60], [['HTTP 429', null, 'HTTP 503', 'HTTP 503'], 10]] as const) {
  fs.rmSync(file, { force: true }); const answers = [...faults]; const at = Date.now()
  const s = createSourceStore<Facts>(file, { every: 86_400_000, retry: 3_600_000, valid: (v): v is Facts => !!(v as Facts)?.retrieved_at, size: () => 1,
    collect: async (source) => { await source.text('a').catch(() => null); await source.text('b'); throw new Error('not reached') } },
  { wait: async () => {}, now: () => at, fetchText: async () => { const fault = answers.shift(); if (fault) throw new Error(fault); return '' } })
  await s.read(); await s.settled(); assert.deepEqual([s.status().error, s.status().retry_at], ['HTTP 503', new Date(at + minutes * 60_000).toISOString()]); await s.close()
}

// What is in use is whole or not by what was saved, whatever an earlier read brought: a read that fails after it kept a
// part has replaced the full one, and the next try is no quiet re-read.
fs.rmSync(file, { force: true })
let clock = Date.now(); let fails = false
const slow = () => createSourceStore<Facts>(file, {
  every: 86_400_000, retry: 3_600_000, valid: (v): v is Facts => !!(v as Facts)?.retrieved_at, size: (f) => f.bytes,
  parts: { prices: { name: 'Prices', url: 'https://a.test', of: 120, days: (f) => [...Array.from({ length: f.bytes }, (_, i) => [`S${i}`, '2026-12-11'] as const), ['NEW', '2026-12-14'], ['NEW', '2026-12-11'], ['NONE', undefined]], left_out: () => ['no price', 'under $2bn', 'no price'] }, funds: { name: 'Funds', url: 'https://b.test', days: () => [['S1', undefined]] } },
  collect: async (source, now, _last, keep) => { source.step('the large file'); await keep({ retrieved_at: '', bytes: 80 }); if (fails) throw new Error('HTTP 503'); return { retrieved_at: new Date(now).toISOString(), bytes: 100 } },
}, { wait: async () => {}, now: () => clock })
const long = slow()
const said = () => long.rows().map((r) => [r.state, r.reason, r.companies, r.data_as_of])
assert.deepEqual(long.rows()[0], { id: 'facts:prices', name: 'Prices', url: 'https://a.test', of: 120, state: 'not_tried' }, 'nobody has asked yet')
await long.read(); assert.deepEqual(said(), [['running', 'The large file.', undefined, undefined], ['running', 'The large file.', undefined, undefined]])
await long.settled(); assert.deepEqual([long.status().state, long.status().whole], ['read', true])
const began = new Date(clock).toISOString()
assert.deepEqual(long.rows()[0], { id: 'facts:prices', name: 'Prices', url: 'https://a.test', companies: 101, of: 120, state: 'current', reason: 'Not in the screen: no price 2, under $2bn 1.', last_try: began, last_success: began, data_as_of: '2026-12-14', next_run: new Date(clock + 86_400_000).toISOString() })
assert.deepEqual([said()[1], long.rows()[1].of], [['nothing_recent', undefined, 0, undefined], undefined], 'read, and nobody has the number: not up to date')
fails = true; clock += 25 * 3_600_000; await long.read(); assert.deepEqual([long.status().state, long.status().whole], ['reading', true], 'a day later, with all there')
await long.settled(); assert.deepEqual([long.status().state, long.status().whole], ['failed', false])
assert.deepEqual(said(), [['stale', 'HTTP 503. Not in the screen: no price 2, under $2bn 1.', 81, '2026-12-14'], ['failed', 'HTTP 503.', undefined, undefined]], 'what is there stays, with its own day and why it is not newer')
assert.deepEqual([long.rows()[0].last_try, long.rows()[0].last_success], [new Date(clock).toISOString(), began], 'the last try is not the last that worked')
clock += 11 * 60_000; await long.read(); assert.deepEqual([long.status().state, long.status().whole], ['reading', false]); await long.close()
const held = slow(); await held.close(); await held.read() // a start that may not read yet, as while an update waits
assert.deepEqual([held.status().state, held.status().whole, !!held.status().read_at], ['waiting', false, true])
assert.deepEqual([held.rows()[0].state, held.rows()[0].reason], ['part', 'Not read to the end yet. Not in the screen: no price 2, under $2bn 1.'])

// One source of two fails: the other one was read, and that day stays said through a failed read and a restart.
fs.rmSync(file, { force: true }); let trouble: 'part' | 'all' | null = null
const two = () => createSourceStore<Facts>(file, {
  every: 86_400_000, retry: 3_600_000, valid: (v): v is Facts => !!(v as Facts)?.retrieved_at, size: () => 1,
  parts: { prices: { name: 'Prices', url: 'https://a.test', screened: 'all', days: () => [['A-B', '2026-12-14'], ['AB', '2026-12-14'], ['ELSE', '2026-12-29'], ['GONE', undefined]] }, funds: { name: 'Funds', url: 'https://b.test', screened: 'some', days: () => [['A-B', '2026-09-30']] } },
  collect: async (source, now) => { if (trouble === 'all') throw new Error('HTTP 503'); if (trouble) source.missed('funds not read.', 'funds'); return { retrieved_at: new Date(now).toISOString(), bytes: 1 } },
}, { wait: async () => {}, now: () => clock })
const again = async (s: ReturnType<typeof two>, hours: number) => { clock += hours * 3_600_000; await s.read(); await s.settled(); return s.rows().map((r) => [r.state, r.last_success]) }
const at = () => new Date(clock).toISOString()
let pair = two(); await again(pair, 0); const both = at()
trouble = 'part'; assert.deepEqual(await again(pair, 25), [['current', at()], ['part', both]]); const half = at()
trouble = 'all'; assert.deepEqual(await again(pair, 1), [['stale', half], ['stale', both]])
await pair.close(); pair = two(); assert.deepEqual(await again(pair, 0), [['stale', half], ['stale', both]], 'after a restart too')
trouble = null; assert.deepEqual(await again(pair, 2), [['current', at()], ['current', at()]])
// A source that knows every share is counted by the companies of the screen's list, each once. Before there is one the count is unknown.
const company = {}; const listed = { of: 3, company: (ticker: string) => (/^A-?B$/.test(ticker) ? company : undefined) }
assert.deepEqual(pair.rows().map((r) => [r.companies, r.of]), [[undefined, undefined], [undefined, undefined]])
assert.deepEqual(pair.rows(listed).map((r) => [r.companies, r.of]), [[1, 3], [1, undefined]]); await pair.close()
console.warn = warn
server.close(); fs.rmSync(dir, { recursive: true, force: true })
console.log('source-store.test.ts: all checks passed')
