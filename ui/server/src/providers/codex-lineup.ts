import fs from 'node:fs'
import path from 'node:path'
import { STATE_DIR } from '../config'
import {
  codexLineupFromCatalogue,
  setCodexLineup,
  type CodexCatalogueModel,
  type CodexLineup,
} from './codex-contract'

/** The last model list this computer read from the signed-in ChatGPT account, kept across restarts so the run
 * popup names the right models straight away instead of waiting for the next check. It only decides what is
 * shown and what is newest: every launch still proves its exact models against a fresh list. */
const REMEMBERED = path.join(STATE_DIR, 'codex-models.json')
const KEPT_FIELDS = [
  'slug', 'visibility', 'supported_in_api', 'priority', 'upgrade', 'supported_reasoning_levels',
  'multi_agent_version', 'supports_search_tool', 'supports_parallel_tool_calls',
] as const

export function loadRememberedCodexLineup(file = REMEMBERED): CodexLineup | null {
  try {
    const { models } = JSON.parse(fs.readFileSync(file, 'utf8'))
    const lineup = Array.isArray(models) ? codexLineupFromCatalogue(models) : null
    if (lineup) setCodexLineup(lineup)
    return lineup
  } catch {
    return null // never read yet, or unreadable: the built-in list stands until the next check
  }
}

/** Follow a freshly proved live list. Returns null, and changes nothing, when it offers no usable model. */
export function adoptCodexCatalogue(models: readonly CodexCatalogueModel[], file = REMEMBERED): CodexLineup | null {
  const lineup = codexLineupFromCatalogue(models)
  if (!lineup) return null
  setCodexLineup(lineup)
  const kept = models.map((model) => Object.fromEntries(KEPT_FIELDS.map((field) => [field, model[field]])))
  try {
    const next = `${file}.${process.pid}.tmp`
    fs.writeFileSync(next, JSON.stringify({ models: kept }), { mode: 0o600 })
    fs.renameSync(next, file)
  } catch { /* remembered only until the next restart */ }
  return lineup
}

loadRememberedCodexLineup()
