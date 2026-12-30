// A page on another site must not be able to write through a signed-in user's browser. Bodyless and
// form-encoded POSTs need no CORS preflight, so the server itself has to refuse them, on every write route
// including ones added later.
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const { buildApp } = await import('../src/server')
const { app } = await buildApp()
await app.ready()

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')
const writes = fs.readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  .flatMap((f) => [...fs.readFileSync(path.join(src, f), 'utf8').matchAll(/\bapp\.(post|put|patch|delete)(?:<[^(]*>)?\(\s*['"`]([^'"`]+)/g)])
  .map(([, method, url]) => ({ method: method.toUpperCase(), url }))
assert.ok(writes.length > 50, `found the write routes (${writes.length})`)
for (const known of ['/api/launch', '/api/runs/cancel-all']) assert.ok(writes.some((w) => w.url === known), `${known} is covered`)

for (const { method, url } of writes) {
  for (const origin of ['https://evil.example', 'null']) {
    const res = await app.inject({
      method: method as 'POST', url: url.replace(/:[A-Za-z]+/g, 'x'),
      headers: { origin, 'content-type': 'application/x-www-form-urlencoded' }, payload: '{}',
    })
    assert.equal(res.statusCode, 403, `${method} ${url} from ${origin} is refused`)
    assert.equal(res.json().error, 'cross-origin request rejected')
  }
}

// The cockpit itself and command-line callers (no Origin header) still get through to the route.
for (const headers of [{ origin: 'https://app.nostra-demus.com' }, { origin: 'http://localhost:5173' }, {}]) {
  const res = await app.inject({ method: 'POST', url: '/api/launch', headers, payload: { kind: 'sweep', provider: 'nobody' } })
  assert.equal(res.statusCode, 400, `a same-site launch is still read (${JSON.stringify(headers)})`)
}
// Reading is not writing: a link from elsewhere still opens.
assert.equal((await app.inject({ url: '/api/health', headers: { origin: 'https://evil.example' } })).statusCode, 200)

await app.close()
console.log(`cross-site-writes.test.ts: ${writes.length} write routes refuse another site`)
process.exit(0)
