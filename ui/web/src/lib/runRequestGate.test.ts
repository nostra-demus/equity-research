// The public gate in front of the engine answers "engine-offline" for any ordinary request slower than 15 seconds.
// Checking a provider and starting a run can take longer, so a Run click failed while its run went ahead.
import assert from 'node:assert/strict'

// The gate's own rule, not a copy of it.
const { classifyRequest } = await import(new URL('../../../../edge/offline-gate/src/proxy.mjs', import.meta.url).href)
const previousWindow = (globalThis as any).window
const previousFetch = globalThis.fetch
const previousTimeout = AbortSignal.timeout
;(globalThis as any).window = { __ENGINE_LIVE__: true }
const { api } = await import('./api')

try {
  const sent: Request[] = []
  let respond: (request: Request) => Response | Promise<Response> = () => new Response(JSON.stringify({ provider: 'codex', enabled: true, available: true, checked: true }), {
    headers: { 'content-type': 'application/json' },
  })
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(new URL(String(input), 'https://cockpit.example'), init)
    if (request.method === 'POST') sent.push(request)
    return request.method === 'POST' ? respond(request) : new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } })
  }) as typeof fetch

  const selection = { provider: 'codex', model: 'm', reasoningLevel: 'high', expectedProfileKey: 'k', executionProfile: {} } as any
  await api.providerCheck('codex').catch(() => undefined)
  await api.launch({ selection, kind: 'full', ticker: 'SUGAR', swarm: 'commodity', confirmTicker: 'SUGAR' }).catch(() => undefined)
  assert.deepEqual(sent.map((request) => new URL(request.url).pathname), ['/api/providers/codex/check', '/api/launch'])
  for (const request of sent) {
    assert.equal(classifyRequest(request), 'sse', `the gate puts no 15-second limit on ${request.url}`)
  }

  respond = () => new Response('{"error":"engine-offline"}', { status: 503, headers: { 'content-type': 'application/json' } })
  await assert.rejects(
    api.launch({ selection, kind: 'full', ticker: 'SUGAR', swarm: 'commodity', confirmTicker: 'SUGAR' }),
    (error: any) => /check Activity before you try again/.test(error.message) && error.status === 503,
    'a lost answer never reads as proof that nothing started',
  )

  // Without the gate's limit the page must keep one of its own: a stalled connection must not hold Run shut for good.
  const limits: number[] = []
  AbortSignal.timeout = (ms) => {
    limits.push(ms)
    const deadline = new AbortController()
    setTimeout(() => deadline.abort(new DOMException('timed out', 'TimeoutError')), 5)
    return deadline.signal
  }
  respond = ({ signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  await assert.rejects(api.providerCheck('codex'))
  await assert.rejects(
    api.launch({ selection, kind: 'full', ticker: 'SUGAR', swarm: 'commodity', confirmTicker: 'SUGAR' }),
    /check Activity before you try again/,
  )
  assert.ok(limits.length === 2 && limits.every((ms) => ms > 60_000 && ms <= 600_000), `a long but finite limit: ${limits}`)
  console.log('run requests: no 15-second gate limit, a longer one of their own, and a lost answer points to Activity')
} finally {
  globalThis.fetch = previousFetch
  AbortSignal.timeout = previousTimeout
  ;(globalThis as any).window = previousWindow
}
