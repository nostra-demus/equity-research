import { execa } from 'execa'
import type { CreditPreflight } from '../types'

/** One row of the installed Claude Code's own model list. */
export interface ClaudeOfferedModel {
  /** The family name a run is started with, such as "opus". */
  alias: string
  /** The exact model that name means today, such as "claude-opus-5-6". */
  id: string
  /** The exact name people see, such as "Opus 5.6". */
  label: string
}

export interface ClaudeSelfReport {
  models: ClaudeOfferedModel[]
  /** null when this sign-in cannot read the plan, never a guessed zero. */
  usage: CreditPreflight | null
}

const CLAUDE_MODEL_ID_RE = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?:\[1m\])?$/

/** "claude-opus-5-6" -> "Opus 5.6". Anything that does not look like a model id is shown as it came. */
export function claudeModelLabel(id: string): string {
  const match = id.match(CLAUDE_MODEL_ID_RE)
  return match ? `${match[1][0].toUpperCase()}${match[1].slice(1)} ${match[2]}${match[3] ? `.${match[3]}` : ''}` : id
}

export function parseClaudeModels(rows: unknown): ClaudeOfferedModel[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((row: any) => {
    const alias = typeof row?.value === 'string' ? row.value.replace(/\[1m\]$/, '') : ''
    const id = typeof row?.resolvedModel === 'string' ? row.resolvedModel.replace(/\[1m\]$/, '') : ''
    return alias && alias !== 'default' && CLAUDE_MODEL_ID_RE.test(id) ? [{ alias, id, label: claudeModelLabel(id) }] : []
  })
}

/** The plan-usage answer, in the same shape every other usage reading has. */
export function parseClaudePlanUsage(answer: any): CreditPreflight | null {
  const limits = answer?.rate_limits_available === true ? answer.rate_limits : null
  if (!limits || typeof limits !== 'object') return null
  const windows: NonNullable<CreditPreflight['windows']> = {}
  const add = (key: string, window: any) => {
    if (typeof window?.utilization !== 'number' || !Number.isFinite(window.utilization)) return
    const resetsAt = typeof window.resets_at === 'string' ? Math.floor(Date.parse(window.resets_at) / 1000) : Number.NaN
    windows[key] = {
      utilization: Math.max(0, window.utilization) / 100,
      ...(Number.isFinite(resetsAt) ? { resetsAt } : {}),
      status: window.utilization >= 100 ? 'rejected' : 'allowed',
    }
  }
  for (const key of ['five_hour', 'seven_day', 'seven_day_opus', 'seven_day_sonnet']) add(key, limits[key])
  for (const scoped of Array.isArray(limits.model_scoped) ? limits.model_scoped : []) {
    const name = String(scoped?.display_name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    if (name && !windows[`seven_day_${name}`]) add(`seven_day_${name}`, scoped)
  }
  const planWide = ['five_hour', 'seven_day'].filter((key) => windows[key])
  if (!planWide.length) return null
  const headline = planWide.sort((left, right) => windows[right].utilization! - windows[left].utilization!)[0]
  const full = windows[headline].status === 'rejected'
  const extra = limits.extra_usage
  const onExtraUsage = full && extra?.is_enabled === true && !(typeof extra.utilization === 'number' && extra.utilization >= 100)
  return {
    ok: !full || onExtraUsage,
    checked: true,
    status: full && !onExtraUsage ? 'rejected' : 'allowed',
    ...(full && !onExtraUsage ? { reason: 'plan_limit_reached' } : {}),
    ...(onExtraUsage ? { isUsingOverage: true } : {}),
    rateLimitType: headline,
    utilization: windows[headline].utilization,
    resetsAt: windows[headline].resetsAt,
    windows,
  }
}

/** The smallest message whose reply carries the plan's numbers. One word is all of it: no tools, and the
 * project's long instructions stay out. */
export function claudePlanQuestionArgs(flags: ReadonlySet<string>): string[] {
  return [
    '--print', 'ok', '--output-format', 'stream-json', '--verbose', '--model', 'haiku', '--tools', '',
    ...(flags.has('--max-turns') ? ['--max-turns', '1'] : []),
    ...(flags.has('--setting-sources') ? ['--setting-sources', ''] : []),
  ]
}

/**
 * Ask the installed Claude Code about itself: which exact models its names mean today, and how much of the
 * plan is used. No message is sent to a model, so this costs nothing. Returns null when it gives no answer.
 */
export async function readClaudeSelfReport(options: {
  command: string
  env: NodeJS.ProcessEnv
  cwd: string
  flags: ReadonlySet<string>
  timeoutMs?: number
}): Promise<ClaudeSelfReport | null> {
  const child = execa(options.command, [
    '--print', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
    '--strict-mcp-config', '--mcp-config', JSON.stringify({ mcpServers: {} }),
    '--setting-sources', '',
    ...(options.flags.has('--no-session-persistence') ? ['--no-session-persistence'] : []),
  ], {
    cwd: options.cwd, env: options.env, extendEnv: false, reject: false, buffer: false,
    timeout: options.timeoutMs ?? 20_000,
    stdin: 'pipe', stdout: 'pipe', stderr: 'ignore',
  })
  return await new Promise((resolve) => {
    let models: ClaudeOfferedModel[] | null = null
    let buffer = ''
    const finish = (report: ClaudeSelfReport | null) => {
      resolve(report)
      try { child.stdin?.end() } catch { /* already closed */ }
      try { child.kill('SIGTERM') } catch { /* already gone */ }
    }
    void child.then(() => finish(models ? { models, usage: null } : null), () => finish(null))
    child.stdin?.on('error', () => undefined)
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      buffer += chunk
      for (let newline = buffer.indexOf('\n'); newline >= 0; newline = buffer.indexOf('\n')) {
        const line = buffer.slice(0, newline)
        buffer = buffer.slice(newline + 1)
        let message: any
        try { message = JSON.parse(line) } catch { continue }
        if (message?.type !== 'control_response') continue
        const response = message.response
        if (response?.request_id === 'models') models = parseClaudeModels(response.response?.models)
        else if (response?.request_id === 'usage') finish({ models: models ?? [], usage: parseClaudePlanUsage(response.response) })
      }
    })
    for (const [id, request] of [
      ['models', { subtype: 'initialize' }], ['usage', { subtype: 'get_usage', skip_behaviors: true }],
    ] as const) child.stdin?.write(`${JSON.stringify({ type: 'control_request', request_id: id, request })}\n`)
  })
}
