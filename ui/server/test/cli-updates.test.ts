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

  // A new CLI can pass every check on the computer and still be refused by the provider it talks to. One real
  // word after the update decides: a sign-in that answered before and refuses now puts the old CLI back.
  const asked: boolean[] = []
  const withSignIn = (before: boolean | null, after: boolean | null) => updateClis(['claude'], {
    command: () => cli, env: () => ({ PATH: process.env.PATH }), stateDir, log: (line) => { logs.push(line) }, works: async () => true,
    signIn: async (_provider, ask) => { asked.push(ask); return ask ? after : before },
  })
  set('2.1.358', '2.1.401')
  assert.equal((await withSignIn(true, false))?.[0].outcome, 'rolled_back')
  assert.equal(installed(), '2.1.358')
  // The old CLI is asked once it is back: the refusals were the new one's, and without this the provider stays
  // reported as unable to run until the next hourly check.
  assert.deepEqual(asked, [false, true, true], 'the last answer is read for free; a word is sent after a real update, and again to the CLI put back')
  // A sign-in that was already refusing, or that nobody has an answer from, is not the update's doing.
  assert.equal((await withSignIn(false, false))?.[0].outcome, 'updated')
  set('2.1.358', '2.1.402')
  assert.equal((await withSignIn(null, false))?.[0].outcome, 'updated')
  set('2.1.358', '2.1.403')
  assert.equal((await withSignIn(true, null))?.[0].outcome, 'updated', 'no answer is not a refusal')
  // An update undone because the computer's own checks failed never reached the sign-in, so nothing is sent.
  set('2.1.358', '2.1.404')
  asked.length = 0
  const notReady = await updateClis(['claude'], {
    command: () => cli, env: () => ({ PATH: process.env.PATH }), stateDir, log: (line) => { logs.push(line) },
    works: async () => installed() !== '2.1.404', signIn: async (_provider, ask) => { asked.push(ask); return true },
  })
  assert.equal(notReady?.[0].outcome, 'rolled_back')
  assert.deepEqual(asked, [false])
  set('2.1.403', '2.1.403')
  asked.length = 0
  assert.equal((await withSignIn(true, false))?.[0].outcome, 'current')
  assert.deepEqual(asked, [false], 'nothing is sent when nothing was updated')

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

  // Two copies on one computer, as on the live one: the engine runs the copy under `own`, and that copy's
  // `update` upgrades the copy under `other` and reports success. The copy in use never moved, nothing was
  // logged, and Codex stayed "not ready" for weeks. The engine now installs the newest version into the
  // folder of the copy it runs.
  const own = path.join(fixture, 'own')
  const other = path.join(fixture, 'other')
  const registry = path.join(fixture, 'registry-newest')
  const packageBin = path.join(own, 'lib', 'node_modules', '@openai', 'codex', 'bin')
  fs.mkdirSync(packageBin, { recursive: true })
  fs.mkdirSync(path.join(own, 'bin'), { recursive: true })
  fs.mkdirSync(other, { recursive: true })
  const ownVersion = path.join(own, 'version')
  const otherVersion = path.join(other, 'version')
  fs.writeFileSync(path.join(packageBin, 'codex.js'), `#!/bin/sh
case "$1" in
  --version) echo "codex-cli $(cat '${ownVersion}')" ;;
  update) cat '${registry}' > '${otherVersion}' ;;
esac
`, { mode: 0o755 })
  const codex = path.join(own, 'bin', 'codex')
  fs.symlinkSync(path.join(packageBin, 'codex.js'), codex)
  const npmCalls = path.join(fixture, 'npm-calls')
  const npm = path.join(fixture, 'npm')
  const npmBroken = path.join(fixture, 'npm-broken')
  fs.writeFileSync(npm, `#!/bin/sh
echo "$*" >> '${npmCalls}'
if [ -f '${npmBroken}' ]; then echo "npm error code E401" >&2; echo "npm error Check if you need to log in: npm whoami" >&2; exit 1; fi
if [ "$1" = view ]; then cat '${registry}'; exit 0; fi
if [ "$1" = install ] && [ "$2" = -g ] && [ "$3" = --prefix ]; then echo "\${5##*@}" > "$4/version"; exit 0; fi
exit 2
`, { mode: 0o755 })
  const ownInstalled = () => fs.readFileSync(ownVersion, 'utf8').trim()
  const npmLog = () => { try { return fs.readFileSync(npmCalls, 'utf8').trim().split('\n').filter(Boolean) } catch { return [] } }
  const updateCodex = (works: (version: string) => boolean | null) => updateClis(['codex'], {
    command: () => codex, env: () => ({ PATH: process.env.PATH }), stateDir, npm,
    log: (line) => { logs.push(line) }, works: async () => works(ownInstalled()),
  })
  const reset = (installedVersion: string, newestVersion: string) => {
    fs.writeFileSync(ownVersion, installedVersion); fs.writeFileSync(otherVersion, installedVersion); fs.writeFileSync(registry, newestVersion)
    fs.rmSync(npmCalls, { force: true }); fs.rmSync(npmBroken, { force: true }); logs.length = 0
  }

  reset('0.149.0', '0.180.0')
  assert.deepEqual(await updateCodex((current) => current === '0.180.0'),
    [{ provider: 'codex', from: '0.149.0', to: '0.180.0', outcome: 'updated' }], 'the copy the engine runs is the one that moves')
  assert.equal(ownInstalled(), '0.180.0')
  assert.deepEqual(npmLog(), ['view @openai/codex version', `install -g --prefix ${fs.realpathSync(own)} @openai/codex@0.180.0`])
  assert.deepEqual(logs, ['codex 0.149.0 -> 0.180.0'])

  // Already the newest: one cheap question to the registry, no install, no log line.
  reset('0.180.0', '0.180.0')
  assert.equal((await updateCodex(() => true))?.[0].outcome, 'current')
  assert.deepEqual(npmLog(), ['view @openai/codex version'])
  assert.deepEqual(logs, [])

  // The registry's "newest" is never a reason to step back from a later copy.
  reset('0.181.0', '0.180.0')
  assert.equal((await updateCodex(() => true))?.[0].outcome, 'current')
  assert.equal(ownInstalled(), '0.181.0')
  assert.deepEqual(npmLog(), ['view @openai/codex version'])

  // An update that cannot be done is said out loud, with the installer's own words. It used to be silent.
  reset('0.149.0', '0.180.0')
  fs.writeFileSync(npmBroken, '')
  assert.equal((await updateCodex(() => false))?.[0].outcome, 'failed')
  assert.equal(ownInstalled(), '0.149.0')
  assert.equal(logs.length, 1)
  assert.match(logs[0], /^codex 0\.149\.0 could not be updated: the newest version could not be read: .*npm whoami/)

  // A direct install that breaks a copy that worked is put back into the same folder.
  reset('0.149.0', '0.180.0')
  assert.equal((await updateCodex((current) => current !== '0.180.0'))?.[0].outcome, 'rolled_back')
  assert.equal(ownInstalled(), '0.149.0')
  assert.equal(npmLog().at(-1), `install -g --prefix ${fs.realpathSync(own)} @openai/codex@0.149.0`)

  assert.deepEqual([{}, { XPC_SERVICE_NAME: 'com.nostradamus.engine' }, { XPC_SERVICE_NAME: 'com.nostradamus.engine', ENGINE_CLI_AUTO_UPDATE: '0' }].map((env) => cliUpdatesEnabled(env)),
    [false, true, false], 'only the installed engine service updates its CLIs')
  console.log('CLI updates: newest version, the copy the engine runs, never under a run, put back when it breaks')
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
process.exit(0)
