// Four times a run stopped between the click and the provider starting, and each time a person found it by
// clicking Run. The engine now asks the question itself (src/start-check.ts): it rehearses a run start in every
// tab after each restart, keeps the providers proven, and remembers a run that never reached its provider.
// Run: npx tsx test/start-check.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-start-check-'))
process.env.ENGINE_STATE_DIR = path.join(fixture, 'state')
const {
  askSignIn, checkProviders, confirmSignIn, recordFailedStart, recordStart, resetStartCheckForTest, runRehearsal,
  settleRehearsal, signInWorked, startCheckRefusal, startCheckSnapshot, startChecksEnabled,
} = await import('../src/start-check')
type Report = Awaited<ReturnType<typeof runRehearsal>>

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const fresh = (name: string) => { const dir = path.join(fixture, name); resetStartCheckForTest(dir); return dir }
const report = (state: Report['state'], reason?: string): Report => ({
  state, ms: 1, ...(reason ? { reason } : {}),
  cases: state === 'unknown' ? [] : [{ id: 'commodity full on claude', swarm: 'commodity', kind: 'full', provider: 'claude', ok: state === 'passed', ...(reason ? { reason } : {}) }],
})

try {
  // ---- 1. The rehearsal itself: the engine's real launch(), every tab, every provider, nothing spent ----
  const rehearsalEnv = { PATH: process.env.PATH, ENGINE_CODEX_ENABLED: '1', ENGINE_FULL_PER_MODULE: '1', ANTHROPIC_API_KEY: 'must-not-travel' }
  const passed = await runRehearsal({ env: rehearsalEnv })
  assert.equal(passed.state, 'passed', `the rehearsal must pass on this code: ${passed.reason ?? ''}`)
  const swarmDirs = fs.readdirSync(path.join(repoRoot, '.claude', 'agents'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(repoRoot, '.claude', 'agents', entry.name, 'SWARM.md')))
    .map((entry) => entry.name)
  assert.ok(swarmDirs.length >= 2, 'the repository has swarms to rehearse')
  for (const swarm of [...swarmDirs, 'research']) {
    for (const provider of ['claude', 'codex']) {
      assert.ok(passed.cases.some((one) => one.swarm === swarm && one.provider === provider && one.ok), `${swarm} started on ${provider}`)
    }
  }
  // Codex is rehearsed only where it is switched on, as on the real page.
  const claudeOnly = await runRehearsal({ env: { PATH: process.env.PATH } })
  assert.equal(claudeOnly.state, 'passed')
  assert.ok(claudeOnly.cases.length > 0 && claudeOnly.cases.every((one) => one.provider === 'claude'))

  // A tab whose run cannot start is named, with the engine's own reason. The 2026 failure was a launch check
  // that refused every run folder outside Research (PR 939). Here one tab declares a run folder that check
  // must refuse, so its starts fail at the same place with the same words, and the other tabs still start.
  const broken = path.join(fixture, 'broken-source')
  for (const name of ['.claude', 'frameworks', 'scripts']) {
    fs.cpSync(path.join(repoRoot, name), path.join(broken, name), {
      recursive: true, filter: (from) => !/(^|\/)(node_modules|\.venv|__pycache__)(\/|$)/.test(path.relative(repoRoot, from)),
    })
  }
  const victim = swarmDirs.find((name) => passed.cases.some((one) => one.swarm === name && one.kind === 'full'))
  assert.ok(victim, 'a swarm with a full run exists')
  const manifest = path.join(broken, '.claude', 'agents', victim!, 'SWARM.md')
  const declared = fs.readFileSync(manifest, 'utf8')
  assert.match(declared, /^run_root_template: /m)
  fs.writeFileSync(manifest, declared.replace(/^run_root_template: (\S+)\/\{/m, 'run_root_template: $1/not allowed/{'))
  // A second tab of the inbox kind (sweep and signal). Each rehearsal must start in the tab it is named for:
  // left to itself the launcher sends those two kinds to the first inbox tab, so a second one would be
  // reported as proven without one of its runs ever starting.
  const inbox = swarmDirs.find((name) => passed.cases.some((one) => one.swarm === name && one.kind === 'sweep'))
  assert.ok(inbox, 'a swarm with a sweep exists')
  const twin = 'scout'
  const renamed = (text: string) => text.split(inbox!).join(twin).split(inbox![0].toUpperCase() + inbox!.slice(1)).join('Scout')
  const clone = (from: string, to: string) => {
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      const source = path.join(from, entry.name)
      const target = path.join(to, renamed(entry.name))
      if (entry.isDirectory()) { fs.mkdirSync(target, { recursive: true }); clone(source, target) }
      else fs.writeFileSync(target, renamed(fs.readFileSync(source, 'utf8')))
    }
  }
  for (const parent of [['.claude', 'agents'], ['.claude', 'commands'], ['frameworks']]) {
    const from = path.join(broken, ...parent, inbox!)
    if (!fs.existsSync(from)) continue
    fs.mkdirSync(path.join(broken, ...parent, twin), { recursive: true })
    clone(from, path.join(broken, ...parent, twin))
  }
  const failing = await runRehearsal({ source: broken, env: rehearsalEnv })
  assert.equal(failing.state, 'failed')
  for (const kind of ['sweep', 'signal']) {
    const own = failing.cases.filter((one) => one.swarm === twin && one.kind === kind)
    assert.ok(own.length > 0 && own.every((one) => one.ok), `the second inbox tab's ${kind} starts: ${own[0]?.reason ?? 'not rehearsed'}`)
  }
  const refused = failing.cases.filter((one) => one.swarm === victim && !one.ok)
  assert.ok(refused.length > 0 && refused.every((one) => one.reason), 'the broken starts are named with their reason')
  assert.ok(refused.some((one) => /invalid provider spawn gate identity/.test(one.reason ?? '')), `the engine's own reason is kept: ${refused[0]?.reason}`)
  assert.ok(failing.cases.some((one) => one.swarm !== victim && one.ok), 'the tabs that still start are not blamed')
  assert.match(failing.reason ?? '', new RegExp(`^${victim} \\w+ on `))

  // Now only the second inbox tab is broken. Its own starts fail, and the first inbox tab's do not: so each
  // was started where it was named, and neither stood in for the other.
  fs.writeFileSync(manifest, declared)
  const twinManifest = path.join(broken, '.claude', 'agents', twin, 'SWARM.md')
  fs.writeFileSync(twinManifest, fs.readFileSync(twinManifest, 'utf8').replace(/^run_root_template: (\S+)\/\{/m, 'run_root_template: $1/not allowed/{'))
  const twinFailing = await runRehearsal({ source: broken, env: rehearsalEnv })
  assert.equal(twinFailing.state, 'failed')
  assert.deepEqual(
    [...new Set(twinFailing.cases.filter((one) => !one.ok).map((one) => one.swarm))], [twin],
    `only the broken tab fails: ${twinFailing.reason}`,
  )
  assert.ok(twinFailing.cases.filter((one) => one.swarm === twin).length >= 4, 'sweep and signal, on both providers')
  assert.ok(twinFailing.cases.filter((one) => one.swarm === inbox).every((one) => one.ok))

  // A rehearsal that cannot be set up says "unknown", never "failed": it proves nothing about runs.
  const noSource = await runRehearsal({ source: path.join(fixture, 'no-such-folder'), env: rehearsalEnv })
  assert.equal(noSource.state, 'unknown')
  const cutOff = await runRehearsal({ env: rehearsalEnv, timeoutMs: 1500 }) // stopped in the middle of its work
  assert.equal(cutOff.state, 'unknown')
  // Nothing of the rehearsal is left behind.
  assert.deepEqual(fs.readdirSync(fs.realpathSync('/tmp')).filter((name) => name.startsWith('nsr-')), [])

  // ---- 2. When an update is undone: only a failure that follows a pass ----
  fresh('verdicts')
  assert.equal(startCheckSnapshot().state, 'off', 'a developer copy is never rehearsed')
  // A start that was still going when the wait ran out is not a failed start.
  const slow = { ...report('failed', 'the run did not end in time'), cases: [{ id: 'commodity full on claude', swarm: 'commodity', kind: 'full', provider: 'claude', ok: false, inconclusive: true, reason: 'the run did not end in time' }] }
  assert.equal(settleRehearsal(slow).failed, undefined)
  assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, false, 'a first failure has nothing better to go back to')
  assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, false, 'nor does a failure after a failure')
  assert.equal(settleRehearsal(report('passed')).undoUpdate, false)
  assert.equal(settleRehearsal(report('unknown', 'cut off')).undoUpdate, false)
  const undo = settleRehearsal(report('failed', 'commodity full on claude: invalid provider spawn gate identity'))
  assert.equal(undo.undoUpdate, true, 'a failure after a pass is an update that broke the starts, even with an unknown in between')
  const served = JSON.stringify({ ok: true, startCheck: startCheckSnapshot() })
  assert.ok(served.includes('"startCheck":{"state":"failed","undoUpdate":true'), 'the exact text scripts/ops/deploy.sh reads')
  assert.match(served, /invalid provider spawn gate identity/)
  // The version put back is rehearsed too. It passes, and the broken one is undone again if it is tried again.
  assert.equal(settleRehearsal(report('passed')).undoUpdate, false)
  assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, true)
  // The verdict survives a restart of the engine: it is read back from the state folder.
  const kept = fresh('verdicts-restart')
  settleRehearsal(report('passed'))
  resetStartCheckForTest(kept)
  assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, true)

  // ---- 3. The providers, checked before anybody clicks ----
  fresh('providers')
  const logs: string[] = []
  const asked: string[] = []
  let ready: Record<string, { availability: 'available' | 'unavailable' | 'unknown'; reason?: string }> = {
    claude: { availability: 'available' }, codex: { availability: 'available' },
  }
  let answer: Record<string, { ok: boolean; reason?: string; usage?: any } | null> = { claude: { ok: true }, codex: { ok: true } }
  const usageSeen: string[] = []
  const proven: string[] = []
  const deps = {
    providers: () => ['claude', 'codex'] as const as any,
    ready: async (provider: string) => { proven.push(provider); return ready[provider] },
    signIn: async (provider: string) => { asked.push(provider); return answer[provider] },
    usage: (provider: string) => { usageSeen.push(provider) },
    log: (line: string) => { logs.push(line) },
  }
  const HOUR = 60 * 60_000
  let now = 1_800_000_000_000
  assert.equal(await checkProviders({ now }, deps), false)
  assert.deepEqual(asked, ['claude', 'codex'], 'each sign-in is asked once at the start')
  assert.equal(signInWorked('claude' as any), true)
  // An hour later the free readiness proof is taken again; nothing is sent to a model.
  now += HOUR
  await checkProviders({ now }, deps)
  assert.deepEqual(asked, ['claude', 'codex'])
  // After six hours each sign-in is asked again: four words a day to the smallest Claude model, none to Codex.
  now += 5 * HOUR
  answer = { claude: { ok: true, usage: { ok: true, reason: 'ok', checked: true } }, codex: { ok: true } }
  await checkProviders({ now }, deps)
  assert.deepEqual(asked, ['claude', 'codex', 'claude', 'codex'])
  assert.deepEqual(usageSeen, ['claude'], 'plan numbers that come back with an answer are kept')

  // Readiness lost (PRs 859, 861, 881: a check that could not pass, a model list that changed): recorded with
  // the real reason and the time it began, and looked at again in five minutes.
  now += HOUR
  ready = { ...ready, codex: { availability: 'unavailable', reason: 'No model Codex offers can run here.' } }
  assert.equal(await checkProviders({ now }, deps), true)
  let snap = startCheckSnapshot(now)
  assert.equal(snap.providers.codex.ready, 'no')
  assert.equal(snap.providers.codex.readyReason, 'No model Codex offers can run here.')
  assert.equal(snap.providers.codex.readySince, new Date(now).toISOString())
  assert.equal(snap.providers.claude.ready, 'yes')
  assert.ok(logs.some((line) => /codex readiness: yes -> no/.test(line)))
  const since = now
  now += 5 * 60_000
  await checkProviders({ now }, deps)
  assert.equal(startCheckSnapshot(now).providers.codex.readySince, new Date(since).toISOString(), 'the start of the trouble is kept')
  assert.equal(asked.filter((provider) => provider === 'codex').length, 2, 'a provider that is not ready is not asked anything')
  ready = { ...ready, codex: { availability: 'available' } }
  now += 5 * 60_000
  assert.equal(await checkProviders({ now }, deps), false)
  assert.equal(startCheckSnapshot(now).providers.codex.ready, 'yes')
  // A check that could not conclude is "unknown", never "no".
  ready = { ...ready, codex: { availability: 'unknown', reason: 'The check was cut off.' } }
  now += HOUR
  assert.equal(await checkProviders({ now }, deps), true)
  assert.equal(startCheckSnapshot(now).providers.codex.ready, 'unknown')
  ready = { ...ready, codex: { availability: 'available' } }

  // A sign-in that refuses a real message. The computer's own checks cannot see this (they only read the
  // computer), so it used to surface as a failed run. One refusal may be a passing fault: nothing closes.
  now += HOUR
  answer = { claude: { ok: false, reason: 'Invalid bearer token' }, codex: { ok: true } }
  assert.equal(await checkProviders({ now, askSignIn: true }, deps), true)
  assert.equal(startCheckRefusal('claude' as any), null, 'one refusal closes nothing')
  assert.equal(signInWorked('claude' as any), false)
  // The second, minutes later, closes it with the provider's own words, and the other provider is untouched.
  now += 5 * 60_000
  await checkProviders({ now }, deps)
  assert.match(startCheckRefusal('claude' as any) ?? '', /Invalid bearer token/)
  assert.equal(startCheckRefusal('codex' as any), null)
  snap = startCheckSnapshot(now)
  assert.equal(snap.providers.claude.closed, true)
  assert.equal(snap.providers.claude.signInReason, 'Invalid bearer token')
  // No answer at all (cut off) neither opens nor closes anything.
  now += 5 * 60_000
  answer = { ...answer, claude: null }
  await checkProviders({ now }, deps)
  assert.ok(startCheckRefusal('claude' as any))
  // The first answer opens it again, by itself.
  now += 5 * 60_000
  answer = { ...answer, claude: { ok: true } }
  assert.equal(await checkProviders({ now }, deps), false)
  assert.equal(startCheckRefusal('claude' as any), null)
  assert.ok(logs.some((line) => /claude sign-in answers again/.test(line)))
  // Silence from a sign-in that was answering is "unknown", never a refusal.
  now += 7 * HOUR
  answer = { ...answer, claude: null }
  await checkProviders({ now }, deps)
  assert.equal(signInWorked('claude' as any), null)
  assert.equal(startCheckRefusal('claude' as any), null)
  // A provider that is switched off later is not reported as unable to run.
  const providersDir = path.join(fixture, 'providers')
  resetStartCheckForTest(providersDir, (provider) => provider === 'claude')
  assert.deepEqual(Object.keys(startCheckSnapshot(now).providers), ['claude'])
  resetStartCheckForTest(providersDir)
  assert.deepEqual(Object.keys(startCheckSnapshot(now).providers).sort(), ['claude', 'codex'])

  // A provider's own words are masked like every other saved failure text.
  answer = { ...answer, claude: { ok: false, reason: 'rejected   Bearer abcdefghijklmnop1234' } }
  now += 7 * HOUR
  await checkProviders({ now }, { ...deps, redact: (text: string) => text.replace(/Bearer \S+/, 'Bearer ***') })
  assert.equal(startCheckSnapshot(now).providers.claude.signInReason, 'rejected Bearer ***')
  answer = { ...answer, claude: { ok: true } }
  now += 5 * 60_000
  await checkProviders({ now }, deps)

  // One provider can be asked alone (a person pressing "Check again"), and however many pages ask, a sign-in
  // is asked at most once in the gap given.
  asked.length = 0
  now += 5 * 60_000
  await checkProviders({ now, askSignIn: true, only: 'codex' as any, signInGapMs: 60_000 }, deps)
  await checkProviders({ now: now + 20_000, askSignIn: true, only: 'codex' as any, signInGapMs: 60_000 }, deps)
  assert.deepEqual(asked, ['codex'])
  await checkProviders({ now: now + 61_000, askSignIn: true, only: 'codex' as any, signInGapMs: 60_000 }, deps)
  assert.deepEqual(asked, ['codex', 'codex'])

  // The timer looks every five minutes and leaves alone a provider that is well and was proven within the
  // hour, so the cost stays one free proof an hour each. A provider in trouble is looked at every time,
  // whoever found the trouble: the timer, a CLI update, or a person pressing "Check again".
  now += HOUR
  await checkProviders({ now }, deps)
  proven.length = 0
  asked.length = 0
  now += 5 * 60_000
  await checkProviders({ now, onlyDue: true }, deps)
  assert.deepEqual(proven, [], 'nothing is due five minutes after a good check')
  answer = { ...answer, codex: { ok: false, reason: 'token expired' } }
  await checkProviders({ now, askSignIn: true, only: 'codex' as any }, deps) // found by something other than the timer
  proven.length = 0
  asked.length = 0
  now += 5 * 60_000
  await checkProviders({ now, onlyDue: true }, deps)
  assert.deepEqual(proven, ['codex'], 'only the provider in trouble is looked at')
  assert.deepEqual(asked, ['codex'])
  assert.ok(startCheckRefusal('codex' as any), 'and its second refusal closes it')
  answer = { ...answer, codex: { ok: true } }
  now += 5 * 60_000
  await checkProviders({ now, onlyDue: true }, deps)
  assert.equal(startCheckRefusal('codex' as any), null)
  proven.length = 0
  now += HOUR
  await checkProviders({ now, onlyDue: true }, deps)
  assert.deepEqual(proven, ['claude', 'codex'], 'an hour on, both are proven again')

  // The answer that decides whether a CLI update stays is the sign-in's answer NOW. The saved state keeps a
  // refusal through a silence, which is right for the page; read for this decision it turned "refused once,
  // then no answer" into two refusals, and a good update was undone.
  fresh('confirm')
  const replies: Array<{ ok: boolean; reason?: string } | null> = []
  let waits = 0
  const confirmDeps = { ...deps, signIn: async () => replies.shift() ?? null }
  const confirm = (...next: Array<{ ok: boolean; reason?: string } | null>) => {
    replies.splice(0, replies.length, ...next)
    return confirmSignIn('claude' as any, confirmDeps, async () => { waits += 1 })
  }
  assert.equal(await confirm({ ok: true }), true)
  assert.equal(waits, 0, 'a sign-in that answers is asked once')
  assert.equal(await confirm({ ok: false, reason: 'busy' }, null), null, 'a refusal and then silence is not two refusals')
  assert.equal(waits, 1)
  assert.equal(signInWorked('claude' as any), false, 'the page still reads the refusal')
  assert.equal(startCheckRefusal('claude' as any), null, 'and one refusal closes nothing')
  assert.equal(await confirm({ ok: false, reason: 'busy' }, { ok: true }), true, 'a passing fault is forgiven')
  assert.equal(await confirm({ ok: false, reason: 'Invalid bearer token' }, { ok: false, reason: 'Invalid bearer token' }), false)
  assert.ok(startCheckRefusal('claude' as any), 'two refusals in a row close the provider')
  assert.equal(await confirm(null), null, 'no answer at all decides nothing')
  // The old CLI is back and answers: the provider opens again at once, not an hour later.
  assert.equal(await confirm({ ok: true }), true)
  assert.equal(startCheckRefusal('claude' as any), null)
  // A provider that is not ready is not asked, and that is not a refusal either.
  ready = { ...ready, claude: { availability: 'unavailable', reason: 'not signed in' } }
  assert.equal(await askSignIn('claude' as any, confirmDeps), null)
  ready = { ...ready, claude: { availability: 'available' } }

  // ---- 4. A run that never reached its provider is remembered with its reason ----
  fresh('failed-starts')
  assert.equal(startCheckSnapshot().failedStart, undefined)
  recordFailedStart({ provider: 'claude', what: 'commodity full COCOA', reason: 'invalid provider spawn gate identity' }, now)
  recordFailedStart({ provider: 'codex', what: 'screener sweep', reason: 'Failed to spawn codex CLI' }, now + 1000)
  assert.equal(startCheckSnapshot(now + 2000).failedStart?.what, 'screener sweep', 'the newest one is shown')
  recordStart('codex')
  const shown = startCheckSnapshot(now + 3000).failedStart
  assert.deepEqual([shown?.provider, shown?.what, shown?.reason], ['claude', 'commodity full COCOA', 'invalid provider spawn gate identity'])
  assert.equal(startCheckSnapshot(now + 25 * HOUR).failedStart, undefined, 'a day-old failure is no longer news')
  recordStart('claude')
  assert.equal(startCheckSnapshot(now + 4000).failedStart, undefined, 'a run that starts on that provider clears it')

  // ---- 5. The saved state is served on /api/health, so nothing unusable in it may ever reach that route ----
  // A file that parses but is not whole: each unusable part is dropped and the whole parts are kept. Before
  // this, one provider entry without its times made the health route throw, which reads as an engine down.
  const damaged = fresh('damaged')
  fs.mkdirSync(damaged, { recursive: true })
  fs.writeFileSync(path.join(damaged, 'start-check.json'), JSON.stringify({
    v: 1,
    rehearsal: { state: 'passed', at: now },
    providers: {
      claude: { ready: 'yes' },
      codex: { ready: 'no', readyReason: 'No model Codex offers can run here.', readyAt: now, readySince: now, signIn: 'maybe', signInAt: 'yesterday', signInRefusals: 'many' },
      gone: null, odd: 'text', wrong: { ready: 'perhaps', readyAt: now, readySince: now },
    },
    failedStarts: [{ at: 'x', provider: 'claude', what: 'w', reason: 'r' }, null, { at: now, provider: 'codex', what: 'screener sweep', reason: 'Failed to spawn codex CLI' }],
  }))
  resetStartCheckForTest(damaged)
  const mended = startCheckSnapshot(now)
  assert.deepEqual(Object.keys(mended.providers), ['codex'], 'only the whole provider entry is kept')
  assert.deepEqual([mended.providers.codex.ready, mended.providers.codex.signIn, mended.providers.codex.signInAt, mended.providers.codex.closed], ['no', undefined, undefined, false])
  assert.equal(mended.failedStart?.what, 'screener sweep', 'only the whole failed start is kept')
  assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, true, 'and the last verdict survives the damage')
  // Not JSON, the wrong version, the wrong shapes, nothing at all: begin again, and never throw.
  for (const content of ['', 'not json', '[]', 'null', '{"v":2,"providers":{"claude":{"ready":"yes"}}}', '{"v":1,"providers":[1],"failedStarts":{"a":1},"rehearsal":"passed"}']) {
    const dir = fresh(`damaged-${content.length}`)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'start-check.json'), content)
    resetStartCheckForTest(dir)
    const served = startCheckSnapshot(now)
    assert.deepEqual([served.state, served.undoUpdate, Object.keys(served.providers).length, served.failedStart], ['off', false, 0, undefined], JSON.stringify(content))
    assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, false)
  }
  // A file that is there but cannot be read just now is neither empty nor overwritten: the next read finds it.
  const blinking = fresh('blinking')
  const blinkingFile = path.join(blinking, 'start-check.json')
  fs.mkdirSync(blinkingFile, { recursive: true }) // reading a folder fails with an error that is not "missing"
  resetStartCheckForTest(blinking)
  assert.equal(startCheckSnapshot(now).state, 'off')
  recordFailedStart({ provider: 'claude', what: 'w', reason: 'r' }, now)
  assert.equal(fs.statSync(blinkingFile).isDirectory(), true, 'nothing was written over what could not be read')
  fs.rmdirSync(blinkingFile)
  fs.writeFileSync(blinkingFile, JSON.stringify({ v: 1, rehearsal: { state: 'passed', at: now }, providers: {}, failedStarts: [] }))
  assert.equal(settleRehearsal(report('failed', 'x')).undoUpdate, true, 'the verdict is read once the file can be read again')

  // ---- 6. Only the installed engine service checks itself ----
  assert.equal(startChecksEnabled({}), false)
  assert.equal(startChecksEnabled({ XPC_SERVICE_NAME: 'com.nostradamus.engine' }), true)
  assert.equal(startChecksEnabled({ XPC_SERVICE_NAME: 'com.nostradamus.engine', ENGINE_START_CHECK: '0' }), false)
  assert.equal(startChecksEnabled({ ENGINE_START_CHECK: '1' }), true)

  console.log('start check: every tab rehearsed with both providers, an update undone only after a pass, providers proven before a click, failed starts remembered') // eslint-disable-line no-console
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
