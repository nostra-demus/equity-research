// A rehearsal of "can a run start in every tab": the engine's own launch() is driven for every discovered
// swarm, with each provider, up to the moment a provider process has started and ended. The provider is a
// stand-in (a two-line Node program), so nothing is spent; the repository and state folders are throwaway
// copies, so nothing is written, published or shown anywhere real.
//
// Why it exists. From 2026-08-30 to 2027-01-02 a check inside the launch path refused every commodity and
// screener run before its provider started, and nobody knew until somebody clicked Run. The same rehearsal
// runs in CI (test/swarm-run-start.test.ts drives it) and, after every restart, on the computer that serves
// the app (start-check.ts), where a failure that the version before did not have undoes the update.
//
// It is a program of its own because the engine reads its folders once, when it is loaded: a rehearsal
// inside the live engine would write into the live folders. It prints one JSON line (RehearsalReport).
//
//   node --import tsx src/start-rehearsal.ts            (START_REHEARSAL_SOURCE=<repository root>)
//
// start-check.ts starts it (runRehearsal) and holds the types; nothing else imports this file.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { RehearsalCase, RehearsalReport } from './start-check'

const STAND_IN_MODEL = 'stand-in-model-1'
const CASE_TIMEOUT_MS = 45_000

async function rehearse(): Promise<RehearsalReport> {
  const started = Date.now()
  const here = path.dirname(fileURLToPath(import.meta.url))
  const source = path.resolve(process.env.START_REHEARSAL_SOURCE || path.join(here, '..', '..', '..'))
  // A short real path: each run opens a local socket whose whole path must fit in about a hundred characters.
  // start-check.ts makes the folder and removes it, so that a rehearsal that is cut off leaves nothing behind.
  const base = process.env.START_REHEARSAL_DIR || fs.mkdtempSync(path.join(fs.realpathSync('/tmp'), 'nsr-'))
  const repo = path.join(base, 'repo')
  const state = path.join(base, 'state')
  const home = path.join(base, 'home')
  const cases: RehearsalCase[] = []
  try {
    for (const dir of [repo, state, home, path.join(repo, 'data')]) fs.mkdirSync(dir, { recursive: true })
    // Real copies, never links: the engine refuses a program tree it reaches through a link.
    for (const name of ['.claude', 'frameworks', 'scripts']) {
      fs.cpSync(path.join(source, name), path.join(repo, name), {
        recursive: true,
        filter: (from) => !/(^|\/)(node_modules|\.venv|__pycache__)(\/|$)/.test(path.relative(source, from)),
      })
    }
    process.env.ENGINE_REPO_ROOT = repo
    process.env.ENGINE_STATE_DIR = state
    process.env.HOME = home
    // The engine's own guard against a test or rehearsal publishing anything (commit-run.ts).
    process.env.ENGINE_TEST_RUN = '1'
    delete process.env.ENGINE_ACTIVITY_LOG_DISABLED // the saved reason is read back from the run log

    const { ACTIVITY_LOG_PATH } = await import('./config')
    const { listSwarms, RESEARCH_SWARM_ID } = await import('./swarms')
    const { getProviderAdapter, isProviderEnabled, listProviderAdapters } = await import('./providers/registry')
    await import('./providers/claude')
    await import('./providers/codex')
    const everyProvider = listProviderAdapters().map((adapter) => adapter.profile.provider)
    const { launch } = await import('./launcher')
    const { getRun } = await import('./registry')

    const standIn = [
      `console.log(JSON.stringify({ type: 'system', subtype: 'init', model: '${STAND_IN_MODEL}', session_id: 'stand-in' }))`,
      `setTimeout(() => console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'ok', total_cost_usd: 0 })), 50)`,
    ].join(';')
    for (const provider of everyProvider) {
      const adapter = getProviderAdapter(provider) as any
      adapter.getAvailability = async () => ({ available: true, availability: 'available' })
      adapter.buildLaunch = async (context: any) => (
        { command: process.execPath, args: ['-e', standIn], cwd: context.cwd, env: context.env, cliVersion: '0.0.0-stand-in' }
      )
      // The stand-in speaks one stream format. The real parsers and exit rules stay covered by their own tests.
      adapter.parseStreamLine = (line: string) => {
        let row: any
        try { row = JSON.parse(line) } catch { return [] }
        if (row?.type === 'system') return [{ type: 'session', sessionId: String(row.session_id), model: row.model }]
        if (row?.type === 'result') return [{ type: 'result', cliResult: { subtype: 'success', isError: false }, costUsd: 0 }]
        return []
      }
      adapter.classifyExit = () => ({ outcome: 'success' })
    }

    const swarms = listSwarms(true)
    // Every swarm's declared folders exist in a working checkout; a subject's own folder does not yet.
    for (const swarm of swarms) {
      for (const root of [swarm.runRootTemplate.split('{')[0], swarm.inboxRoot, swarm.ledgerRoot]) {
        if (root) fs.mkdirSync(path.join(repo, root), { recursive: true })
      }
    }

    // What to start in each swarm is read from its manifest, never from its name, so a swarm added later is
    // rehearsed without an edit here. A swarm laid out as modules starts a whole run and a single module; a
    // swarm with an inbox starts a sweep and one item. The research swarm is the engine's built-in default
    // (CLAUDE.md §26): a full run or a module there waits for a person to look at the company's documents
    // before its provider may start, which a rehearsal cannot answer, so it starts the calls tracker, the
    // research run that needs no documents.
    const plans: Array<{ swarm: string; kind: string; params: Record<string, unknown> }> = []
    for (const swarm of swarms) {
      if (swarm.id === RESEARCH_SWARM_ID) {
        plans.push({ swarm: swarm.id, kind: 'track', params: { kind: 'track', ticker: 'REHEARSAL' } })
        continue
      }
      const swarmDir = path.join(repo, '.claude', 'agents', swarm.id)
      // A module that waits on no other module: its synthesis declares `depends_on: []`.
      const moduleDirs = fs.readdirSync(swarmDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
        .filter((name) => fs.readdirSync(path.join(swarmDir, name)).some((file) => /^99_.*-synthesis\.md$/.test(file)
          && /^depends_on:\s*\[\s*\]\s*$/m.test(fs.readFileSync(path.join(swarmDir, name, file), 'utf8'))))
      if (swarm.layout === 'constellation') {
        plans.push({ swarm: swarm.id, kind: 'full', params: { kind: 'full', swarm: swarm.id, ticker: 'REHEARSAL' } })
        if (moduleDirs[0]) {
          plans.push({ swarm: swarm.id, kind: 'module', params: { kind: 'module', swarm: swarm.id, ticker: 'REHEARSAL', module: moduleDirs[0] } })
        }
      } else if (swarm.inboxRoot) {
        plans.push({ swarm: swarm.id, kind: 'sweep', params: { kind: 'sweep', swarm: swarm.id } })
        plans.push({ swarm: swarm.id, kind: 'signal', params: { kind: 'signal', swarm: swarm.id, intake: { headline: 'Start rehearsal: no real event' } } })
      }
    }

    const logged = (runId: string): Array<{ event: string; note?: string; modelId?: string; swarm?: string }> => {
      let raw = ''
      try { raw = fs.readFileSync(ACTIVITY_LOG_PATH, 'utf8') } catch { /* nothing logged yet */ }
      return raw.split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((row) => row.runId === runId)
    }

    // Only a provider that is switched on here can be asked to run, as on the real page.
    const providers = everyProvider.filter((provider) => isProviderEnabled(provider))
    for (const plan of plans) {
      for (const provider of providers) {
        const one: RehearsalCase = { id: `${plan.swarm} ${plan.kind} on ${provider}`, swarm: plan.swarm, kind: plan.kind, provider, ok: false }
        cases.push(one)
        try {
          const { runId } = await launch({ provider, user: 'start-rehearsal', userVia: 'local', ...plan.params } as any)
          const deadline = Date.now() + CASE_TIMEOUT_MS
          while (getRun(runId)?.endedAt === undefined && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 40))
          }
          const rows = logged(runId)
          const finished = rows.find((row) => row.event === 'finished')
          const launched = rows.find((row) => row.event === 'launched')
          // The run's own record names the swarm it ran in. A start that landed in another swarm rehearsed
          // that one, not this one, and must not pass in this one's name.
          const ranIn = launched?.swarm ?? RESEARCH_SWARM_ID
          const elsewhere = launched && ranIn !== plan.swarm ? `the run started in ${ranIn}, not in ${plan.swarm}` : null
          one.ok = !!launched && !elsewhere && finished?.modelId === STAND_IN_MODEL
          if (!one.ok) one.reason = String(elsewhere || finished?.note || (finished ? 'the provider never started' : 'the run did not end in time')).slice(0, 400)
          // A run that was still going when the wait ran out proves nothing either way (a busy computer).
          if (!one.ok && !finished && !elsewhere) one.inconclusive = true
        } catch (error: any) {
          one.reason = String(error?.message || error).slice(0, 400)
        }
      }
    }
    if (!cases.length) return { state: 'unknown', cases, reason: 'no swarm could be rehearsed', ms: Date.now() - started }
    // Failed means a run ended without reaching its provider, or the engine refused to start it. A run that
    // merely did not finish in time is not that, and on its own makes the whole rehearsal "unknown".
    const failed = cases.filter((one) => !one.ok && !one.inconclusive)
    const unsure = cases.filter((one) => one.inconclusive)
    const first = failed[0] ?? unsure[0]
    return {
      state: failed.length ? 'failed' : unsure.length ? 'unknown' : 'passed',
      cases,
      ...(first ? { reason: `${first.id}: ${first.reason}` } : {}),
      ms: Date.now() - started,
    }
  } catch (error: any) {
    // The rehearsal could not be set up. That says nothing about whether runs start, so it is never "failed".
    return { state: 'unknown', cases, reason: String(error?.message || error).slice(0, 400), ms: Date.now() - started }
  } finally {
    try { fs.rmSync(base, { recursive: true, force: true }) } catch { /* best effort */ }
  }
}

const report = await rehearse()
process.stdout.write(`\n${JSON.stringify(report)}\n`)
process.exit(0)
