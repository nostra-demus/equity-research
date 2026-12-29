// "Always the newest model" needs a CLI new enough to run it. The live one sat at an old version for weeks and
// quietly ran last month's model. The engine now updates both CLIs itself, never under a running report.
// Run: npx tsx test/cli-updates.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-cli-updates-'))
process.env.ENGINE_STATE_DIR = path.join(fixture, 'state')
const { cliUpdatesEnabled, cliUpdateSettled, updateClis } = await import('../src/cli-updates')
const { acquireProviderRunDeployLease, providerDeployIntentPath } = await import('../src/deploy-barrier')

const stateDir = path.join(fixture, 'state')
fs.mkdirSync(stateDir, { recursive: true })
const version = path.join(fixture, 'version')
const newest = path.join(fixture, 'newest')
const cli = path.join(fixture, 'claude')
fs.writeFileSync(cli, `#!/bin/sh
case "$1" in
  --version) echo "$(cat '${version}') (Claude Code)" ;;
  update) sleep 0.2; cat '${newest}' > '${version}' ;;
  install) echo "$2" > '${version}' ;;
esac
`, { mode: 0o755 })
const set = (installed: string, available: string) => { fs.writeFileSync(version, installed); fs.writeFileSync(newest, available) }
const installed = () => fs.readFileSync(version, 'utf8').trim()
const logs: string[] = []
const update = (works: (version: string) => boolean | null) => updateClis(['claude'], {
  command: () => cli, env: () => ({ PATH: process.env.PATH }), stateDir, log: (line) => { logs.push(line) }, works: async () => works(installed()),
})

try {
  set('2.1.241', '2.1.358')
  assert.deepEqual(await update(() => true), [{ provider: 'claude', from: '2.1.241', to: '2.1.358', outcome: 'updated' }])
  assert.equal((await update(() => true))?.[0].outcome, 'current')
  assert.equal(logs.length, 1, 'an update is logged, "nothing new" is not')

  // An update that stops runs from starting is put back.
  set('2.1.358', '2.1.400')
  assert.equal((await update((current) => current !== '2.1.400'))?.[0].outcome, 'rolled_back')
  assert.equal(installed(), '2.1.358')
  // One that merely could not be checked, or that was already not working before, stays.
  assert.equal((await update((current) => current === '2.1.400' ? null : true))?.[0].outcome, 'updated')
  set('2.1.100', '2.1.400')
  assert.equal((await update(() => false))?.[0].outcome, 'updated', 'a CLI too old to work is healed by its update')

  // Never while a run is going, or while a deployment waits.
  set('2.1.241', '2.1.358')
  const release = acquireProviderRunDeployLease(stateDir)
  assert.equal(await update(() => true), null)
  release()
  fs.writeFileSync(providerDeployIntentPath(stateDir), '')
  assert.equal(await update(() => true), null)
  fs.rmSync(providerDeployIntentPath(stateDir))
  assert.equal(installed(), '2.1.241')

  // A launch that arrives meanwhile waits for it, then starts on the new version.
  const running = update(() => true)
  assert.throws(() => acquireProviderRunDeployLease(stateDir), /in progress/)
  await cliUpdateSettled()
  acquireProviderRunDeployLease(stateDir)()
  assert.equal(installed(), '2.1.358')
  await running

  assert.deepEqual([{}, { XPC_SERVICE_NAME: 'com.nostradamus.engine' }, { XPC_SERVICE_NAME: 'com.nostradamus.engine', ENGINE_CLI_AUTO_UPDATE: '0' }].map((env) => cliUpdatesEnabled(env)),
    [false, true, false], 'only the installed engine service updates its CLIs')
  console.log('CLI updates: newest version, never under a run, put back when it breaks')
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
process.exit(0)
