// What the engine found when it checked that a run can start is only useful where it is read: the update
// watcher reads two fields of /api/health as text, and the page reads /api/providers. Both are pinned here
// against the real routes.
// Run: npx tsx test/start-check-routes.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-start-check-routes-'))
process.env.ENGINE_STATE_DIR = path.join(fixture, 'state')
process.env.ENGINE_CODEX_ENABLED = '1'

const { buildApp } = await import('../src/server')
const { getProviderAdapter } = await import('../src/providers/registry')
const { checkProviders, recordFailedStart, resetStartCheckForTest, settleRehearsal } = await import('../src/start-check')

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const deploy = path.join(repoRoot, 'scripts', 'ops', 'deploy.sh')
/** What scripts/ops/deploy.sh itself makes of a health body. */
const watcher = (body: string): string => execFileSync('bash', [deploy, '--start-check-verdict'], {
  input: body, encoding: 'utf8',
  env: { PATH: process.env.PATH, HOME: path.join(fixture, 'home'), ENGINE_REPO_ROOT: path.join(fixture, 'repo'), ENGINE_STATE_DIR: path.join(fixture, 'state') },
}).trim()
const report = (state: 'passed' | 'failed' | 'unknown', reason?: string) => ({
  state, ms: 1, ...(reason ? { reason } : {}),
  cases: state === 'unknown' ? [] : [{ id: 'commodity full on claude', swarm: 'commodity', kind: 'full', provider: 'claude', ok: state === 'passed' }],
})

try {
  fs.mkdirSync(path.join(fixture, 'home'), { recursive: true })
  fs.mkdirSync(path.join(fixture, 'repo'), { recursive: true })
  // Both providers pass the checks on the computer; only what start-check.ts knows can close one.
  for (const provider of ['claude', 'codex'] as const) {
    (getProviderAdapter(provider) as any).getAvailability = async () => ({ available: true, availability: 'available', cliVersion: '1.0.0' })
  }
  const { app } = await buildApp()
  await app.ready()
  const health = async () => (await app.inject({ url: '/api/health' })).body
  const providers = async () => Object.fromEntries((await app.inject({ url: '/api/providers' })).json().providers.map((one: any) => [one.provider, one]))

  // A copy that is never rehearsed (a developer's, a test): the watcher lets the update stand.
  resetStartCheckForTest(path.join(fixture, 'checks'))
  assert.equal(JSON.parse(await health()).startCheck.state, 'off')
  assert.equal(watcher(await health()), 'go')

  // The real route, read by the real watcher function, for each verdict.
  settleRehearsal(report('passed'))
  assert.equal(watcher(await health()), 'go')
  settleRehearsal(report('unknown', 'the rehearsal did not finish in time'))
  assert.equal(watcher(await health()), 'go', 'no verdict never undoes an update')
  settleRehearsal(report('failed', 'commodity full on claude: launch_failed: invalid provider spawn gate identity'))
  const failing = await health()
  assert.equal(watcher(failing), 'undo', 'a failure after a pass is undone')
  assert.deepEqual(JSON.parse(failing).startCheck.failed, ['commodity full on claude'])
  assert.equal(JSON.parse(failing).ok, true, 'the engine is still up: this is not a health failure')
  settleRehearsal(report('failed', 'x'))
  assert.equal(watcher(await health()), 'go', 'a failure with nothing better before it is not undone')
  settleRehearsal(report('passed'))

  // A failed start is served with its reason.
  recordFailedStart({ provider: 'claude', what: 'commodity full COCOA', reason: 'invalid provider spawn gate identity' })
  assert.equal(JSON.parse(await health()).startCheck.failedStart.reason, 'invalid provider spawn gate identity')

  // A sign-in that refuses a real message closes that provider on the route the page reads, with the
  // provider's own words, and leaves the other one open. The computer's checks alone would have said "ready".
  const deps = {
    providers: () => ['claude', 'codex'] as any,
    ready: async () => ({ availability: 'available' as const }),
    signIn: async (provider: string) => provider === 'claude' ? { ok: false, reason: 'Invalid bearer token' } : { ok: true },
    usage: () => undefined, log: () => undefined,
  }
  let now = Date.now()
  await checkProviders({ now }, deps)
  assert.equal((await providers()).claude.available, true, 'one refusal closes nothing')
  now += 5 * 60_000
  await checkProviders({ now }, deps)
  const closed = await providers()
  assert.equal(closed.claude.available, false)
  assert.equal(closed.claude.availability, 'unavailable')
  assert.match(closed.claude.reason, /sign-in refused a test message: Invalid bearer token/)
  assert.equal(closed.codex.available, true)
  assert.equal(JSON.parse(await health()).startCheck.providers.claude.closed, true)
  // It opens again by itself the moment the sign-in answers.
  now += 5 * 60_000
  await checkProviders({ now }, { ...deps, signIn: async () => ({ ok: true }) })
  assert.equal((await providers()).claude.available, true)

  // A saved state that is damaged never takes the health route down: the engine is up, and says so.
  const damaged = path.join(fixture, 'damaged')
  fs.mkdirSync(damaged, { recursive: true })
  fs.writeFileSync(path.join(damaged, 'start-check.json'), JSON.stringify({ v: 1, rehearsal: null, providers: { claude: { ready: 'yes' } }, failedStarts: [{ at: 'x' }] }))
  resetStartCheckForTest(damaged)
  const mended = await app.inject({ url: '/api/health' })
  assert.equal(mended.statusCode, 200)
  assert.equal(mended.json().ok, true)
  assert.deepEqual(mended.json().startCheck.providers, {})
  assert.equal(watcher(mended.body), 'go')

  await app.close()
  console.log('start check routes: the watcher reads the real health route, and a refused sign-in closes its provider on the real provider route') // eslint-disable-line no-console
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
