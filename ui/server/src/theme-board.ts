import fs from 'node:fs'
import path from 'node:path'
import { REPO_ROOT } from './config'
import type { SwarmManifest } from './types'
import { parseThemeBoard, parseTrustedSources, type ThemeBoardRead, type TrustedSource } from '../../shared/theme-board'

// The investor themes board reader (frameworks/screener/THEME_BOARD.md). Generic over swarms: the board's
// location comes from the manifest's self-declared `theme_board:` block, so no swarm id appears here
// (CLAUDE.md §26). The file is published research data; this reader re-checks it on the way out and
// REFUSES a board that does not meet the contract rather than serving part of it — there is no fixture
// fallback and no last-good copy, because a themes screen that quietly shows something other than the
// published board is worse than one that says the board is unavailable (CLAUDE.md §31).

const MAX_BOARD_BYTES = 4 * 1024 * 1024
const MAX_SOURCES_BYTES = 1024 * 1024

export function themeBoardRefreshCommand(swarm: Pick<SwarmManifest, 'commandNs' | 'themeBoard'>): string | null {
  return swarm.themeBoard?.command ? `/${swarm.commandNs}:${swarm.themeBoard.command}` : null
}

type FileRead = { kind: 'missing' } | { kind: 'error'; message: string } | { kind: 'ok'; value: unknown; stamp: string }

// Read one repo-relative JSON file, sandboxed the way the screener's other readers are (sandbox.ts): the
// real path must stay inside the real location of the file's own top-level store folder. That keeps a
// sanctioned projection of a whole store working, and refuses a link placed deeper inside it that points
// somewhere else — a manifest path can never become a read of an arbitrary file.
export function readRepoJson(repoRoot: string, rel: string, maxBytes: number): FileRead {
  const parts = rel.split('/')
  try {
    const baseReal = fs.realpathSync(path.join(repoRoot, parts[0]))
    const real = fs.realpathSync(path.join(repoRoot, ...parts))
    if (!real.startsWith(baseReal + path.sep)) return { kind: 'error', message: `${rel} resolves outside its store folder` }
    const stat = fs.statSync(real)
    if (!stat.isFile()) return { kind: 'error', message: `${rel} is not a file` }
    if (stat.size > maxBytes) return { kind: 'error', message: `${rel} is larger than ${maxBytes} bytes` }
    return { kind: 'ok', value: JSON.parse(fs.readFileSync(real, 'utf8')), stamp: `${stat.mtimeMs}:${stat.size}` }
  } catch (error: any) {
    if (error?.code === 'ENOENT') return { kind: 'missing' }
    return { kind: 'error', message: `${rel} could not be read: ${error instanceof SyntaxError ? 'it is not valid JSON' : error?.code || 'read error'}` }
  }
}

// One parsed answer per (root, board path), reused while neither file changes on disk.
const cache = new Map<string, { stamp: string; read: ThemeBoardRead }>()

/** null => the swarm declares no themes board (the endpoint answers 404 and the client shows nothing new). */
export function readThemeBoard(swarm: SwarmManifest, repoRoot: string = REPO_ROOT): ThemeBoardRead | null {
  const decl = swarm.themeBoard
  if (!decl) return null
  const refresh_command = themeBoardRefreshCommand(swarm)
  const boardFile = readRepoJson(repoRoot, decl.path, MAX_BOARD_BYTES)
  if (boardFile.kind === 'missing') return { state: 'missing', refresh_command }
  if (boardFile.kind === 'error') return { state: 'invalid', errors: [boardFile.message], refresh_command }
  const sourcesFile = decl.sources ? readRepoJson(repoRoot, decl.sources, MAX_SOURCES_BYTES) : null
  const stamp = `${boardFile.stamp}|${sourcesFile?.kind === 'ok' ? sourcesFile.stamp : sourcesFile?.kind || 'none'}|${refresh_command}`
  const key = `${repoRoot}\n${decl.path}`
  const hit = cache.get(key)
  if (hit && hit.stamp === stamp) return hit.read
  const parsed = parseThemeBoard(boardFile.value)
  // The trusted list is context for the Sources view. If it cannot be read the board still stands; the
  // screen then lists only the sources the board itself names.
  const trusted: TrustedSource[] = sourcesFile?.kind === 'ok' ? parseTrustedSources(sourcesFile.value) : []
  const read: ThemeBoardRead = parsed.ok
    ? { state: 'ok', board: parsed.board, trusted, refresh_command }
    : { state: 'invalid', errors: parsed.errors, refresh_command }
  cache.set(key, { stamp, read })
  return read
}
