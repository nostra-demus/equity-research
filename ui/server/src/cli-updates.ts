import fs from 'node:fs'
import { execa } from 'execa'
import { CLAUDE_BIN, STATE_DIR } from './config'
import { providerDeployBarrierPath, providerDeployPending } from './deploy-barrier'
import { claudeChildEnv } from './providers/claude'
import { codexChildEnv, resolveCodexBin } from './providers/codex'
import { getProviderAdapter, isProviderEnabled } from './providers/registry'
import type { RunProvider } from './providers/types'
import { acquireRetainedFlockSync, releaseRetainedFlock } from './singleton-lock'

// A new Claude or Codex model needs a new enough CLI: an old one keeps running last month's model and nobody
// notices. So the engine keeps both CLIs current itself, a few times a day, only while nothing is running.

const CHECK_EVERY_MS = 6 * 60 * 60_000
const BUSY_RETRY_MS = 5 * 60_000
const AFTER_ROLLBACK_MS = 24 * 60 * 60_000
const UPDATE_TIMEOUT_MS = 5 * 60_000

export interface CliUpdateResult {
  provider: RunProvider
  from: string | null
  to: string | null
  outcome: 'current' | 'updated' | 'rolled_back' | 'broken' | 'failed'
}

interface UpdateDeps {
  command: (provider: RunProvider) => string
  env: (provider: RunProvider) => NodeJS.ProcessEnv
  /** true: runs can start. false: definitely not. null: could not be told. `fresh` proves it again. */
  works: (provider: RunProvider, fresh: boolean) => Promise<boolean | null>
  stateDir: string
  log: (message: string) => void
}

const defaultDeps: UpdateDeps = {
  command: (provider) => provider === 'claude' ? CLAUDE_BIN : resolveCodexBin(),
  env: (provider) => provider === 'claude' ? claudeChildEnv(process.env) : codexChildEnv(process.env),
  works: async (provider, fresh) => {
    const { availability } = await getProviderAdapter(provider).getAvailability({ refresh: fresh })
    return availability === 'unknown' ? null : availability === 'available'
  },
  stateDir: STATE_DIR,
  log: (message) => console.log(`[cli-update] ${message}`), // eslint-disable-line no-console
}

let updating: Promise<unknown> | null = null

/** A launch that arrives during an update waits the few seconds it takes, instead of failing. */
export async function cliUpdateSettled(): Promise<void> {
  while (updating) await updating.catch(() => undefined)
}

async function run(command: string, args: string[], env: NodeJS.ProcessEnv, timeout: number) {
  return await execa(command, args, { env, extendEnv: false, reject: false, timeout, stdin: 'ignore', all: true })
}

async function versionOf(command: string, env: NodeJS.ProcessEnv): Promise<string | null> {
  const result = await run(command, ['--version'], env, 30_000)
  return result.failed ? null : String(result.stdout ?? '').match(/\d+\.\d+\.\d+[\w.-]*/)?.[0] ?? null
}

/** How to put an exact earlier version back. null where the installer has no way to. */
function restoreCommand(provider: RunProvider, command: string, version: string): [string, string[]] | null {
  let real = command
  try { real = fs.realpathSync(command) } catch { /* use the path as given */ }
  const npmPackage = real.match(/^(.*)\/lib\/node_modules\/(@openai\/codex|@anthropic-ai\/claude-code)\//)
  if (npmPackage) return ['npm', ['install', '-g', '--prefix', npmPackage[1], `${npmPackage[2]}@${version}`]]
  return provider === 'claude' ? [command, ['install', version]] : null
}

async function updateOne(provider: RunProvider, deps: UpdateDeps): Promise<CliUpdateResult> {
  const command = deps.command(provider)
  const env = deps.env(provider)
  const worked = await deps.works(provider, false)
  const from = await versionOf(command, env)
  const result = await run(command, ['update'], env, UPDATE_TIMEOUT_MS)
  const to = await versionOf(command, env)
  if (to && to === from) {
    if (result.failed) deps.log(`${provider} ${from} could not be updated: ${String(result.all ?? '').trim().split('\n').at(-1)?.slice(0, 200)}`)
    return { provider, from, to, outcome: result.failed ? 'failed' : 'current' }
  }
  // The same proof every launch needs. Only a CLI that worked before and now does not is put back: one that
  // was too old to work, or that nobody could check, is better off new.
  if (to && (await deps.works(provider, true) !== false || worked !== true)) {
    deps.log(`${provider} ${from ?? 'unknown'} -> ${to}`)
    return { provider, from, to, outcome: 'updated' }
  }
  const restore = from ? restoreCommand(provider, command, from) : null
  if (restore) await run(restore[0], restore[1], env, UPDATE_TIMEOUT_MS)
  const now = await versionOf(command, env)
  const restored = !!now && now === from
  if (restored) await deps.works(provider, true)
  deps.log(`${provider} ${to ?? 'update'} did not work here; ${restored ? `back on ${from}` : 'it could not be put back'}`)
  return { provider, from, to: now, outcome: restored ? 'rolled_back' : 'broken' }
}

/**
 * Update both CLIs once. It takes the same lock a deployment takes, so it never touches a CLI that a run is
 * using. null: something is running, or a deployment is waiting, so try again soon.
 */
export async function updateClis(
  providers: RunProvider[] = (['claude', 'codex'] as const).filter((provider) => isProviderEnabled(provider)),
  overrides: Partial<UpdateDeps> = {},
): Promise<CliUpdateResult[] | null> {
  const deps = { ...defaultDeps, ...overrides }
  if (updating || providerDeployPending(deps.stateDir)) return null
  let lock: number
  try {
    lock = acquireRetainedFlockSync(providerDeployBarrierPath(deps.stateDir), { mode: 'exclusive', waitMs: 0, busyMessage: 'busy' })
  } catch {
    return null
  }
  const work = (async () => {
    const results: CliUpdateResult[] = []
    try {
      for (const provider of providers) results.push(await updateOne(provider, deps))
    } finally {
      releaseRetainedFlock(lock)
    }
    return results
  })()
  updating = work
  try { return await work } finally { updating = null }
}

/** Only the installed engine service updates CLIs. A developer's own copy is never touched. */
export function cliUpdatesEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.ENGINE_CLI_AUTO_UPDATE) return env.ENGINE_CLI_AUTO_UPDATE === '1'
  return env.XPC_SERVICE_NAME === 'com.nostradamus.engine'
}

export function startCliUpdates(): void {
  if (!cliUpdatesEnabled()) return
  const next = (delay: number) => { setTimeout(() => { void tick() }, delay).unref() }
  const tick = async () => {
    let delay = CHECK_EVERY_MS
    try {
      const results = await updateClis()
      if (!results) delay = BUSY_RETRY_MS
      else if (results.some((result) => result.outcome === 'rolled_back')) delay = AFTER_ROLLBACK_MS
    } catch (error: any) {
      defaultDeps.log(`stopped: ${String(error?.message || error).slice(0, 200)}`)
    }
    next(delay)
  }
  next(60_000)
}
