// The run popup must name the exact Claude model and show real plan usage, for every version still to come.
// The model lists are the real answers of Claude Code 2.1.241 and 2.1.358.
// Run: npx tsx test/claude-models-and-usage.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'nostra-claude-models-'))
process.env.ENGINE_STATE_DIR = path.join(fixture, 'state')
process.env.CLAUDE_BIN = path.join(fixture, 'claude')
const real = JSON.parse(fs.readFileSync(new URL('./fixtures/claude-models.json', import.meta.url), 'utf8'))
const answers = path.join(fixture, 'answers.json')
const asked = path.join(fixture, 'asked')
fs.writeFileSync(asked, '')

// Speaks the CLI's control protocol, and counts every message that would reach a model.
fs.writeFileSync(process.env.CLAUDE_BIN, `#!${process.execPath}
const fs = require('fs'), args = process.argv.slice(2)
const say = (value) => process.stdout.write(JSON.stringify(value) + '\\n')
if (args.includes('--help')) console.log('--input-format --setting-sources --strict-mcp-config --mcp-config --tools --no-session-persistence')
else if (args.includes('--input-format')) {
  const answers = JSON.parse(fs.readFileSync(${JSON.stringify(answers)}, 'utf8'))
  require('readline').createInterface({ input: process.stdin }).on('line', (line) => {
    const { request_id, request } = JSON.parse(line)
    say({ type: 'control_response', response: { subtype: 'success', request_id, response: request.subtype === 'initialize' ? { models: answers.models } : answers.usage } })
  })
} else {
  fs.appendFileSync(${JSON.stringify(asked)}, 'x')
  say({ type: 'rate_limit_event', rate_limit_info: JSON.parse(fs.readFileSync(${JSON.stringify(answers)}, 'utf8')).event })
  say({ type: 'result', subtype: 'success', is_error: false, result: 'ok' })
}
`, { mode: 0o755 })
const answer = (value: Record<string, unknown>) => fs.writeFileSync(answers, JSON.stringify(value))

const { claudeModelLabel, parseClaudeModels, parseClaudePlanUsage } = await import('../src/providers/claude-control')
const { claudeProviderAdapter } = await import('../src/providers/claude')
const { getCreditStatus, setCreditStatus } = await import('../src/credit')
const { readPlanUsage } = await import('../src/launcher')

try {
  // ---- Exact names come from the installed CLI, whatever version it has ----
  assert.deepEqual(['claude-opus-5-6', 'claude-opus-5[1m]', 'claude-haiku-4-5-20251001', 'claude-opus-6', 'something-else'].map(claudeModelLabel),
    ['Opus 5.6', 'Opus 5', 'Haiku 4.5', 'Opus 6', 'something-else'])
  const named = (version: string) => Object.fromEntries(parseClaudeModels(real[version]).map((model) => [model.alias, model.id]))
  assert.deepEqual([named('2.1.358').opus, named('2.1.358').sonnet], ['claude-opus-5-6', 'claude-sonnet-5-6'])
  assert.deepEqual([named('2.1.241').opus, named('2.1.241').sonnet], ['claude-opus-5', 'claude-sonnet-5'])

  assert.deepEqual(claudeProviderAdapter.profile.profiles.map((profile) => profile.label), ['Opus', 'Sonnet'], 'before the CLI has answered no version is guessed')

  const soon = Math.floor(Date.now() / 1000) + 3_600
  const iso = (seconds: number) => new Date(seconds * 1000).toISOString()
  const plan = (five: number, seven: number, extra = {}) => ({
    rate_limits_available: true,
    rate_limits: {
      five_hour: { utilization: five, resets_at: iso(soon) }, seven_day: { utilization: seven, resets_at: iso(soon + 86_400) },
      model_scoped: [{ display_name: 'Opus', utilization: 12, resets_at: iso(soon) }], ...extra,
    },
  })
  // ---- A setup-token sign-in cannot read the plan. One word at most every half hour brings the numbers ----
  const event = { status: 'allowed', rateLimitType: 'five_hour', resetsAt: soon, unifiedWindows: { five_hour: { utilization: 0.42, resetsAt: soon }, seven_day: { utilization: 0.63, resetsAt: soon + 86_400 } } }
  answer({ models: real['2.1.358'], usage: { rate_limits_available: false, rate_limits: null }, event })
  const both = await Promise.all([readPlanUsage('claude'), readPlanUsage('claude')])
  assert.deepEqual(both.map((usage) => [usage.windows?.five_hour.utilization, usage.windows?.seven_day.utilization]), [[0.42, 0.63], [0.42, 0.63]])
  await readPlanUsage('claude')
  assert.equal(fs.readFileSync(asked, 'utf8'), 'x', 'people opening the popup together, or again, cost one word')

  const labels = () => claudeProviderAdapter.profile.profiles.map((profile) => profile.label)
  answer({ models: real['2.1.358'], usage: plan(31, 64) })
  const free = await claudeProviderAdapter.readUsage!()
  assert.deepEqual(labels(), ['Opus 5.6', 'Sonnet 5.6'])
  assert.equal(claudeProviderAdapter.resolveProfile({}).model, 'opus', 'a run still asks for the family, so the newest one always runs')

  // ---- Plan usage ----
  assert.deepEqual([free?.ok, free?.rateLimitType, free?.utilization, free?.windows?.five_hour.utilization, free?.windows?.seven_day_opus.utilization],
    [true, 'seven_day', 0.64, 0.31, 0.12])
  assert.equal(parseClaudePlanUsage({ rate_limits_available: false, rate_limits: null }), null, 'no answer is never shown as zero')
  assert.equal(parseClaudePlanUsage(plan(100, 20))?.ok, false)
  assert.equal(parseClaudePlanUsage(plan(100, 20, { extra_usage: { is_enabled: true, utilization: 10 } }))?.ok, true)

  assert.equal(fs.readFileSync(asked, 'utf8'), 'x', 'with a full sign-in the reading is free')

  // ---- A run that names its window without a number does not wipe the number already read ----
  setCreditStatus(free!)
  setCreditStatus({ ok: true, checked: true, status: 'allowed', rateLimitType: 'five_hour', resetsAt: soon })
  assert.equal(getCreditStatus().windows?.five_hour.utilization, 0.31)
  setCreditStatus({ ok: true, checked: true, status: 'allowed', rateLimitType: 'five_hour', resetsAt: soon + 18_000 })
  assert.equal(getCreditStatus().windows?.five_hour.utilization, undefined, 'the next window starts without the old number')
  setCreditStatus({ ok: false, checked: true, status: 'rejected', rateLimitType: 'five_hour', resetsAt: soon })
  assert.deepEqual([getCreditStatus().ok, getCreditStatus('claude', (soon + 1) * 1000).ok], [false, true], 'a limit that has reset no longer blocks')

  console.log('Claude models are named exactly, plan usage is real, and reading it stays free where it can be')
} finally {
  fs.rmSync(fixture, { recursive: true, force: true })
}
process.exit(0)
