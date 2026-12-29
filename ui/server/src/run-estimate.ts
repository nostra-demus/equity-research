import { readActivity, type ActivityRow } from './activity-log'
import type { RunProvider } from './providers/types'
import type { EstimateBasis, RunKind } from './types'

/** Older history says little about today's engine, so only the latest runs count. */
const RECENT_RUNS = 8

interface EstimateInput {
  kind: RunKind
  provider: RunProvider
  profileKey: string
  /** The exact model this choice starts today, such as "claude-opus-5-6". Unknown until the CLI has said. */
  modelId?: string
  swarm?: string
  module?: string
  agent?: string
  /** Steps this run would do. */
  agentCount: number
  /** Steps a run of that shape does in today's roster, for old rows that did not record it. */
  agentCountOf: (scope: { kind: RunKind; swarm: string; module?: string; agent?: string }) => number
  /** The exact name people see for a model id. */
  modelLabel: (modelId: string) => string
}

export interface RunEstimate {
  cost?: { range: [number, number]; basis: EstimateBasis }
  time?: { range: [number, number]; basis: EstimateBasis }
}

interface PastRun {
  kind: RunKind
  swarm: string
  module?: string
  agent?: string
  at: number
  minutes?: number
  costUsd?: number
  agents: number
  profileKey: string
  modelId?: string
}

/** "codex|gpt-5.6-sol:max|gpt-5.6-terra:xhigh" and its successor are the same choice, one version apart. */
const profileFamily = (key: string) => key.replace(/gpt-[\d.]+-/g, '')

/** The exact model a past run used. Codex keys name it. Claude rows carry it since the CLI's own answer is kept. */
const modelIdOf = (row: { modelId?: string; provider?: RunProvider; model?: string }) =>
  row.modelId ?? (row.provider === 'codex' ? row.model : undefined)

/** Finished runs as people know them: a full run split into module steps counts once, as one full run. */
function pastRuns(rows: ActivityRow[], input: EstimateInput): PastRun[] {
  const runs: PastRun[] = []
  const chains = new Map<string, ActivityRow[]>()
  for (const row of rows) {
    const profileKey = row.profileKey ?? (row.provider === 'claude' && row.model ? `claude:${row.model}:default` : '')
    if (!profileKey) continue
    const swarm = row.swarm || 'research'
    if (row.chained && row.chainId) chains.set(row.chainId, [...chains.get(row.chainId) ?? [], row])
    // The last step of a split full run is only its final write-up, never the price of the whole.
    if (row.status !== 'done' || (row.chained && row.kind === 'full')) continue
    const scope = { kind: row.kind, swarm, module: row.module, agent: row.agent }
    runs.push({
      ...scope, at: row.launchedAt, profileKey, modelId: modelIdOf(row),
      agents: row.agentCount ?? input.agentCountOf(scope),
      ...(row.durationMs ? { minutes: row.durationMs / 60_000 } : {}),
      ...(row.costUsd ? { costUsd: row.costUsd } : {}),
    })
  }
  for (const steps of chains.values()) {
    const last = steps.find((row) => row.kind === 'full' && row.status === 'done')
    if (!last?.finishedAt || !last.profileKey) continue
    const swarm = last.swarm || 'research'
    const modules = new Set(steps.filter((row) => row.kind === 'module' && row.status === 'done').map((row) => row.module))
    const agents = [...modules].reduce((sum, module) => sum + input.agentCountOf({ kind: 'module', swarm, module }), 1)
    // A continued run that reused most of its modules is not the price of a full one.
    if (agents < input.agentCountOf({ kind: 'full', swarm }) * 0.9) continue
    const costs = steps.map((row) => row.costUsd ?? 0)
    const costUsd = costs.reduce((sum, value) => sum + value, 0)
    runs.push({
      kind: 'full', swarm, at: last.launchedAt, profileKey: last.profileKey, modelId: modelIdOf(last), agents,
      minutes: (last.finishedAt - Math.min(...steps.map((row) => row.launchedAt))) / 60_000,
      ...(costUsd > 0 ? { costUsd } : {}),
    })
  }
  return runs.sort((left, right) => right.at - left.at)
}

/**
 * What past runs say this one will cost and take. It answers from the closest history there is and says how
 * close that is: the same run on the same model, then the same run on an earlier version of that model, then
 * other runs scaled by their number of steps, this tab's own runs first. A new model therefore starts from its
 * predecessor's history and moves to its own as runs finish. With no history at all it answers nothing.
 */
export function estimateRun(input: EstimateInput): RunEstimate {
  const swarm = input.swarm || 'research'
  const family = profileFamily(input.profileKey)
  const history = pastRuns(readActivity({ provider: input.provider, limit: null }).rows, input)
    .filter((run) => profileFamily(run.profileKey) === family && run.agents > 0)
  const sameScope = (run: PastRun) => run.kind === input.kind && run.swarm === swarm
    && run.module === input.module && run.agent === input.agent
  const sameModel = (run: PastRun) => run.modelId !== undefined && run.modelId === input.modelId
  // A news check stops as soon as one step says no, so its price says nothing about a run that does every step.
  const everyStep = (kind: RunKind) => kind === 'full' || kind === 'module' || kind === 'rerun'

  const pick = (valueOf: (run: PastRun) => number | undefined, scalable: (run: PastRun) => boolean, round: (value: number) => number) => {
    const known = history.filter((run) => (valueOf(run) ?? 0) > 0)
    const tiers: Array<[EstimateBasis['scope'], EstimateBasis['model'], (run: PastRun) => boolean]> = [
      ['same', 'same', (run) => sameScope(run) && sameModel(run)],
      ['same', 'earlier', sameScope],
      ['scaled', 'same', (run) => scalable(run) && run.swarm === swarm && sameModel(run)],
      ['scaled', 'earlier', (run) => scalable(run) && run.swarm === swarm],
      ['scaled', 'same', (run) => scalable(run) && sameModel(run)],
      ['scaled', 'earlier', scalable],
    ]
    for (const [scope, model, matches] of tiers) {
      const runs = known.filter(matches).slice(0, RECENT_RUNS)
      if (!runs.length) continue
      const values = runs
        // The same run with a different number of steps, such as a resumed one, is scaled too.
        .map((run) => valueOf(run)! * (input.agentCount / run.agents))
        .sort((left, right) => left - right)
      // One stalled or tiny run must not stretch the range once there are enough others.
      const kept = values.length >= 5 ? values.slice(1, -1) : values
      const ids = [...new Set(runs.map((run) => run.modelId))]
      return {
        range: [round(kept[0]), round(kept[kept.length - 1])] as [number, number],
        basis: {
          runs: runs.length, model,
          scope: scope === 'same' && runs.every((run) => run.agents === input.agentCount) ? 'same' as const : 'scaled' as const,
          ...(ids.length === 1 && ids[0] ? { modelLabel: input.modelLabel(ids[0]) } : {}),
        },
      }
    }
    return undefined
  }

  // Codex reports no price per run: it is covered by the ChatGPT plan, and a made-up dollar figure is worse.
  const cost = input.provider === 'claude'
    ? pick((run) => run.costUsd, (run) => everyStep(input.kind) && everyStep(run.kind), (value) => value < 10 ? Math.round(value * 10) / 10 : Math.round(value))
    : undefined
  // Steps run side by side, so time only carries over between runs of the same kind.
  const time = pick((run) => run.minutes, (run) => run.kind === input.kind, (value) => Math.max(1, Math.round(value)))
  return { ...(cost ? { cost } : {}), ...(time ? { time } : {}) }
}
