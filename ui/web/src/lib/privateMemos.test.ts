import assert from 'node:assert/strict'
import { privateMemoBody, privateMemoDates, privateMemoHref, privateMemoTarget } from './privateMemos'

const target = { ticker: 'SAMPLE', date: '2026-12-09' }, signal = new AbortController().signal
assert.deepEqual(privateMemoTarget(privateMemoHref(target).slice(1)), target)
for (const query of ['?privateMemo=../2025-01-01', '?privateMemo=SAMPLE/2025-02-29', '?privateMemo=SAMPLE/2025-01-01/a', '?privateMemo=SAMPLE/2025-01-01&privateMemo=OTHER/2025-01-01']) {
  assert.equal(privateMemoTarget(query), null)
}
let calls = 0
globalThis.fetch = async (u, options) => {
  calls++
  assert.equal(options?.cache, 'no-store')
  assert.equal(options?.redirect, 'error')
  assert.equal(options?.referrerPolicy, 'no-referrer')
  return Response.json(String(u).endsWith('/SAMPLE')
    ? { memos: [{ date: target.date }, { date: 'bad' }, null, { date: target.date }] } : { markdown: 'Test only' })
}
assert.deepEqual(await privateMemoDates(target.ticker, signal), [])
await assert.rejects(privateMemoBody(target, signal))
assert.equal(calls, 0)
Object.assign(globalThis, { window: { __ENGINE_LIVE__: true } })
assert.deepEqual(await privateMemoDates(target.ticker, signal), [target.date])
assert.equal(await privateMemoBody(target, signal), 'Test only')
globalThis.fetch = async () => new Response(null, { status: 403 })
assert.deepEqual(await privateMemoDates(target.ticker, signal), [])
await assert.rejects(privateMemoBody(target, signal), /Memo unavailable/)
console.log('private memo live-only reads, dates, links, and denied access passed')
