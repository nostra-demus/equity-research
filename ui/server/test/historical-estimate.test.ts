process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const state = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-estimate-'))
process.env.ENGINE_STATE_DIR = state
const { estimateRun } = await import('../src/run-estimate')
const { claudeModelLabel } = await import('../src/providers/claude-control')
const { codexModelLabel } = await import('../src/providers/codex-contract')

const MINUTE = 60_000
let clock = 1_700_000_000_000
const rows: Record<string, unknown>[] = []
function run(fields: Record<string, unknown>, done: { minutes: number; costUsd?: number; status?: string; modelId?: string }) {
  const runId = `run-${rows.length}`
  const base = { v: 1, runId, user: 'local', userVia: 'local', kind: 'full', ticker: 'SUGAR', swarm: 'commodity', provider: 'claude', profileKey: 'claude:opus:default', model: 'opus', ...fields }
  const start = (fields.start as number) ?? (clock += 1_000 * MINUTE)
  rows.push({ ...base, event: 'launched', ts: start })
  rows.push({ ...base, event: 'finished', ts: start + done.minutes * MINUTE, status: done.status ?? 'done', durationMs: done.minutes * MINUTE, costUsd: done.costUsd, modelId: done.modelId })
}
const steps: Record<string, number> = { 'commodity/full': 20, 'research/full': 21, 'research/module/a': 8, 'research/module/b': 12 }
const agentCountOf = (scope: { kind: string; swarm: string; module?: string }) => steps[[scope.swarm, scope.kind, scope.module].filter(Boolean).join('/')] ?? 0
function ask(fields: Record<string, unknown> = {}) {
  fs.writeFileSync(path.join(state, 'activity-log.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n') + '\n')
  return estimateRun({
    kind: 'full', provider: 'claude', profileKey: 'claude:opus:default', swarm: 'commodity', modelId: 'claude-opus-5-6',
    agentCount: 20, agentCountOf, modelLabel: claudeModelLabel, ...fields,
  } as any)
}

try {
  assert.deepEqual(ask(), {}, 'no history: no figure at all, never a made-up one')

  // Only a different kind of run exists, on a version nobody recorded.
  run({ kind: 'module', module: 'a', swarm: 'research' }, { minutes: 30, costUsd: 8 })
  // A news check stops early, so its few cents never stand in for a run that does every step.
  run({ kind: 'signal', swarm: 'screener', agentCount: 20 }, { minutes: 4, costUsd: 0.5 })
  assert.deepEqual(ask(), {
    cost: { range: [20, 20], basis: { runs: 1, scope: 'scaled', model: 'earlier' } },
  }, 'cost scales by steps and says so. Time does not carry over from another kind of run')

  // The same run on the previous Opus beats scaling, and one past run is enough.
  run({}, { minutes: 40, costUsd: 30, modelId: 'claude-opus-5' })
  assert.deepEqual(ask(), {
    cost: { range: [30, 30], basis: { runs: 1, scope: 'same', model: 'earlier', modelLabel: 'Opus 5' } },
    time: { range: [40, 40], basis: { runs: 1, scope: 'same', model: 'earlier', modelLabel: 'Opus 5' } },
  })

  // The new Opus's first finished run takes over by itself. Unfinished and failed runs never count.
  run({}, { minutes: 5, costUsd: 1, status: 'error', modelId: 'claude-opus-5-6' })
  run({}, { minutes: 25, costUsd: 22.4, modelId: 'claude-opus-5-6' })
  assert.deepEqual(ask().cost, { range: [22, 22], basis: { runs: 1, scope: 'same', model: 'same', modelLabel: 'Opus 5.6' } })
  assert.deepEqual(ask({ modelId: undefined }).cost?.basis.model, 'earlier', 'an unknown version is never claimed to match')
  assert.deepEqual(ask({ modelId: 'claude-opus-6' }).cost?.basis.runs, 2, 'a model that comes out tomorrow starts from today\'s runs')

  // One stalled run does not stretch the range once there are enough.
  for (const [minutes, costUsd] of [[20, 20], [24, 24], [26, 26], [900, 400]]) run({}, { minutes, costUsd, modelId: 'claude-opus-5-6' })
  assert.deepEqual([ask().cost?.range, ask().time?.range], [[22, 26], [24, 26]])

  // Fewer steps to do, as when a stopped run is continued: scaled, and labelled so.
  assert.deepEqual([ask({ agentCount: 10 }).cost?.range, ask({ agentCount: 10 }).cost?.basis.scope], [[11, 13], 'scaled'])

  // A full equity run is saved as one row per module plus a last write-up. It counts once, as the whole.
  const start = (clock += 1_000 * MINUTE)
  const step = { swarm: 'research', chained: true, chainId: 'chain-1', ticker: 'AMZN' }
  run({ ...step, kind: 'module', module: 'a', start }, { minutes: 30, costUsd: 15, modelId: 'claude-opus-5-6' })
  run({ ...step, kind: 'module', module: 'b', start: start + 5 * MINUTE }, { minutes: 45, costUsd: 25, modelId: 'claude-opus-5-6' })
  run({ ...step, kind: 'full', start: start + 50 * MINUTE }, { minutes: 10, costUsd: 4, modelId: 'claude-opus-5-6' })
  assert.deepEqual(ask({ swarm: 'research', agentCount: 21 }), {
    cost: { range: [44, 44], basis: { runs: 1, scope: 'same', model: 'same', modelLabel: 'Opus 5.6' } },
    time: { range: [60, 60], basis: { runs: 1, scope: 'same', model: 'same', modelLabel: 'Opus 5.6' } },
  })

  // A run nobody has done yet is scaled from its own tab first, before any other tab's runs.
  assert.deepEqual(ask({ kind: 'module', module: 'new', agentCount: 10 }).cost, {
    range: [11, 13], basis: { runs: 5, scope: 'scaled', model: 'same', modelLabel: 'Opus 5.6' },
  })

  // Another choice of model never borrows Opus prices.
  assert.deepEqual(ask({ profileKey: 'claude:sonnet:default', modelId: 'claude-sonnet-5-6' }), {})

  // Codex: time from its own runs, also across versions, and never a price.
  run({ provider: 'codex', profileKey: 'codex|gpt-5.6-sol:max|gpt-5.6-terra:xhigh', model: 'gpt-5.6-sol' }, { minutes: 55, costUsd: 9 })
  assert.deepEqual(ask({ provider: 'codex', profileKey: 'codex|gpt-6.2-sol:max|gpt-6.1-terra:xhigh', modelId: 'gpt-6.2-sol', modelLabel: codexModelLabel }), {
    time: { range: [55, 55], basis: { runs: 1, scope: 'same', model: 'earlier', modelLabel: 'GPT-5.6 Sol' } },
  })
  console.log('estimates: closest history first, labelled, carried to new models, and nothing invented')
} finally {
  fs.rmSync(state, { recursive: true, force: true })
}
