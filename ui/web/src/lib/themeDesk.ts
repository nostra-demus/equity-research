// Pure helpers behind the themes desk (components/screener/ThemeDesk.tsx): the browser-side re-check of
// what the engine sent, and the groupings the screen shows. No React, no store — unit-tested as plain data.
//
// The board REPORTS what named investors published; these helpers only regroup it. Nothing here adds,
// drops, reorders by preference or re-labels a view — a source that disagrees is listed first inside its
// group so a "show more" fold can never be what hides the dissent (CLAUDE.md §3: do not hide contradictions).

import {
  CONSENSUS_COUNTING_NOTE, KINDS_KEPT_APART, SOURCE_KINDS, countsTowardLabel, parseThemeBoard, parseTrustedSources,
  type FreeAccess, type InvestorTheme, type SourceKind, type SourceStatus,
  type ThemeBoard, type ThemeBoardRead, type ThemeDocument, type ThemeSource, type ThemeTally, type ThemeView, type TrustedSource, type ViewStance,
} from '../../../shared/theme-board'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Re-check the engine's answer in the browser. A new server in front of an old page (or the reverse) must
 *  read as "this board cannot be shown", never as a page of blank fields — so anything that is not a known
 *  state, and any `ok` board that fails the shared contract, becomes `invalid` with the reasons. */
export function checkThemeBoardRead(raw: unknown): ThemeBoardRead {
  if (!isObj(raw)) return { state: 'invalid', errors: ['The engine answered with something that is not a themes board.'], refresh_command: null }
  const refresh_command = typeof raw.refresh_command === 'string' && raw.refresh_command ? raw.refresh_command : null
  if (raw.state === 'missing') return { state: 'missing', refresh_command }
  if (raw.state === 'invalid') {
    const errors = Array.isArray(raw.errors) ? raw.errors.filter((e): e is string => typeof e === 'string').slice(0, 40) : []
    return { state: 'invalid', errors: errors.length ? errors : ['The published board does not meet its contract.'], refresh_command }
  }
  if (raw.state === 'ok') {
    const parsed = parseThemeBoard(raw.board)
    if (!parsed.ok) return { state: 'invalid', errors: parsed.errors, refresh_command }
    return { state: 'ok', board: parsed.board, trusted: parseTrustedSources({ sources: raw.trusted }), refresh_command }
  }
  return { state: 'invalid', errors: ['The engine answered with a board state this page does not know. Reload the page.'], refresh_command }
}

// ---- who says what ------------------------------------------------------------------------------------

const STANCE_RANK: Record<ViewStance, number> = { supports: 0, mixed: 1, challenges: 2 }

export interface SourceViews {
  source: ThemeSource
  /** The source's least favourable stance across its views on this theme. */
  stance: ViewStance
  views: { view: ThemeView; doc: ThemeDocument | null }[]
}
export interface ViewGroup {
  kind: SourceKind
  label: string
  /** false for the kinds kept apart (KINDS_KEPT_APART): shown and counted in the balance, but they can never lift the theme's label. */
  countsTowardLabel: boolean
  sources: SourceViews[]
  supports: number
  challenges: number
  mixed: number
}

/** A theme's views, one entry per source, grouped by the kind of source. Groups follow the fixed kind
 *  order (the kinds that cannot lift a label last). Inside a group, sources that disagree come first, then those in two
 *  minds, then those that agree; ties keep the board's own order. */
export function viewsBySourceKind(theme: Pick<InvestorTheme, 'views'>, sources: readonly ThemeSource[]): ViewGroup[] {
  const byId = new Map(sources.map((s) => [s.source_id, s]))
  const perSource = new Map<string, SourceViews>()
  for (const view of theme.views) {
    const source = byId.get(view.source_id)
    if (!source) continue // the contract check already refuses a view from an unknown source
    const doc = source.documents.find((d) => d.doc_id === view.doc_id) ?? null
    const entry = perSource.get(source.source_id)
    if (entry) {
      entry.views.push({ view, doc })
      if (STANCE_RANK[view.stance] > STANCE_RANK[entry.stance]) entry.stance = view.stance
    } else {
      perSource.set(source.source_id, { source, stance: view.stance, views: [{ view, doc }] })
    }
  }
  const groups: ViewGroup[] = []
  for (const kind of SOURCE_KINDS) {
    const members = [...perSource.values()].filter((s) => s.source.kind === kind)
    if (!members.length) continue
    // Array.prototype.sort is stable, so equal stances keep the board's order.
    members.sort((a, b) => STANCE_RANK[b.stance] - STANCE_RANK[a.stance])
    groups.push({
      kind, label: SOURCE_KIND_GROUP_LABEL[kind], countsTowardLabel: countsTowardLabel(kind), sources: members,
      supports: members.filter((m) => m.stance === 'supports').length,
      challenges: members.filter((m) => m.stance === 'challenges').length,
      mixed: members.filter((m) => m.stance === 'mixed').length,
    })
  }
  return groups
}

/** How many of a group's sources stay on screen while the group is folded. Sources that disagree or
 *  are in two minds are listed first and are ALL kept, however many there are; sources that agree fill
 *  what is left of `fold`. So a fold can only tuck away agreement, never dissent. */
export function foldedCount(members: readonly Pick<SourceViews, 'stance'>[], fold: number): number {
  return Math.max(fold, members.filter((m) => m.stance !== 'supports').length)
}

/** Group headings: the kind of source, in the plural. Venture capital is always named as such. */
export const SOURCE_KIND_GROUP_LABEL: Record<SourceKind, string> = {
  official_body: 'Official agencies',
  asset_manager: 'Asset managers',
  sell_side: 'Bank research',
  alternative_manager: 'Private-markets managers',
  hedge_fund: 'Hedge funds',
  independent_research: 'Independent research',
  industry_participant: 'Producers, users and their trade bodies',
  venture_capital: 'Venture capital firms',
}

/** "21 public-market, 10 venture capital", or on a board that reads the industry itself "14 from outside the
 *  industry, 2 from inside it": how many sources can lift a label and how many are kept apart. */
export function sourceMix(counted: number, apart: ThemeTally['apart'], sources: readonly Pick<ThemeSource, 'kind'>[]): string {
  const industry = sources.some((s) => s.kind === 'industry_participant')
  const parts = [`${counted} ${industry ? 'from outside the industry' : 'public-market'}`]
  if (apart.industry_participant) parts.push(`${apart.industry_participant} from inside it`)
  if (apart.venture_capital) parts.push(`${apart.venture_capital} venture capital`)
  return parts.join(', ')
}

/** What the kinds kept apart cannot do, for each one that speaks to the theme; empty when none does. */
export const countingNotes = (apart: ThemeTally['apart']): string =>
  KINDS_KEPT_APART.filter((kind) => apart[kind]).map((kind) => CONSENSUS_COUNTING_NOTE[kind]).join(' ')

export const STANCE_LABEL: Record<ViewStance, string> = { supports: 'Agrees', challenges: 'Disagrees', mixed: 'In two minds' }

/** "7 agree · 1 in two minds · 2 disagree", leaving out the zero parts. The order is the agreement bar's. */
export function stanceLine(t: { supports: number; challenges: number; mixed: number }): string {
  return stanceParts(t).join(' · ')
}

/** The same counts as one phrase, for a picture's label: "21 agree, 7 in two minds, 3 disagree". */
export function agreementWords(t: { supports: number; challenges: number; mixed: number }): string {
  return stanceParts(t).join(', ')
}

function stanceParts(t: { supports: number; challenges: number; mixed: number }): string[] {
  const parts: string[] = []
  if (t.supports) parts.push(`${t.supports} ${t.supports === 1 ? 'agrees' : 'agree'}`)
  if (t.mixed) parts.push(`${t.mixed} in two minds`)
  if (t.challenges) parts.push(`${t.challenges} ${t.challenges === 1 ? 'disagrees' : 'disagree'}`)
  return parts
}

// ---- moving down the page ---------------------------------------------------------------------------

/** How a move the reader asked for with a click travels: a jump to a section, a company's row, an industry
 *  on the map. It glides for a pointer, so the reader sees where the page went. It lands at once when the
 *  control was worked from the keyboard (a click event's `detail` is then 0) or when the reader asked the
 *  system for reduced motion (ui/web/DESIGN.md §3). */
export function glideBehavior(clickDetail: number, reducedMotion: boolean): ScrollBehavior {
  return clickDetail > 0 && !reducedMotion ? 'smooth' : 'auto'
}

/** `glideBehavior` for a real click, reading the reduced-motion setting at that moment. */
export function clickGlide(event: { detail: number }): ScrollBehavior {
  const reduced = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return glideBehavior(event.detail, reduced)
}

// ---- who gains, who loses: the map itself is lib/sectorMap.ts ---------------------------------------

/** Names for a list of source ids, in the order given; an id with no source on the board is left out. */
export function sourceNames(refs: readonly string[], sources: readonly Pick<ThemeSource, 'source_id' | 'name'>[]): string[] {
  const byId = new Map(sources.map((s) => [s.source_id, s.name]))
  return refs.map((r) => byId.get(r)).filter((n): n is string => !!n)
}

// ---- the sources view ---------------------------------------------------------------------------------

/** 'not_on_board' = on the trusted list, but the published board has no row for it yet. */
export type SourceRowStatus = SourceStatus | 'not_on_board'
export interface SourceRow {
  source_id: string
  name: string
  kind: SourceKind
  status: SourceRowStatus
  status_note: string | null
  free_access: FreeAccess | null
  why_trusted: string | null
  documents: ThemeDocument[]
  /** How many themes on the board carry a view from this source. */
  themes: number
}
export interface SourceGroup { kind: SourceKind; label: string; rows: SourceRow[]; read: number }

export const SOURCE_STATUS_LABEL: Record<SourceRowStatus, string> = {
  read: 'Read',
  paywalled: 'Behind a paywall',
  unreachable: 'Could not be reached',
  no_recent_outlook: 'No recent outlook found',
  not_on_board: 'Not read yet',
}

/** The trusted list joined to what the board actually read, grouped by kind. Order inside a group follows
 *  the trusted list; a source the board cites that the list does not carry is kept at the end of its group
 *  (it should not happen — the publish check refuses it — but it is shown rather than hidden if it does). */
export function sourceGroups(board: Pick<ThemeBoard, 'sources' | 'themes'>, trusted: readonly TrustedSource[]): SourceGroup[] {
  const themeCount = new Map<string, number>()
  for (const theme of board.themes) {
    for (const id of new Set(theme.views.map((v) => v.source_id))) themeCount.set(id, (themeCount.get(id) ?? 0) + 1)
  }
  const onBoard = new Map(board.sources.map((s) => [s.source_id, s]))
  const rows: SourceRow[] = []
  const listed = new Set<string>()
  for (const t of trusted) {
    const b = onBoard.get(t.source_id)
    listed.add(t.source_id)
    rows.push({
      source_id: t.source_id, name: b?.name ?? t.name, kind: b?.kind ?? t.kind,
      status: b ? b.status : 'not_on_board', status_note: b?.status_note ?? null,
      free_access: t.free_access, why_trusted: t.why_trusted, documents: b?.documents ?? [], themes: themeCount.get(t.source_id) ?? 0,
    })
  }
  for (const b of board.sources) {
    if (listed.has(b.source_id)) continue
    rows.push({
      source_id: b.source_id, name: b.name, kind: b.kind, status: b.status, status_note: b.status_note ?? null,
      free_access: null, why_trusted: null, documents: b.documents, themes: themeCount.get(b.source_id) ?? 0,
    })
  }
  const groups: SourceGroup[] = []
  for (const kind of SOURCE_KINDS) {
    const members = rows.filter((r) => r.kind === kind)
    if (members.length) groups.push({ kind, label: SOURCE_KIND_GROUP_LABEL[kind], rows: members, read: members.filter((r) => r.status === 'read').length })
  }
  return groups
}

export interface BoardCounts { listed: number; read: number; countedRead: number; apartRead: ThemeTally['apart']; paywalled: number; noRecentOutlook: number; unreachable: number; notOnBoard: number }

/** The headline counts, from the same rows the sources view lists — so the two can never disagree. */
export function boardCounts(groups: readonly SourceGroup[]): BoardCounts {
  const rows = groups.flatMap((g) => g.rows)
  const read = rows.filter((r) => r.status === 'read')
  return {
    listed: rows.length,
    read: read.length,
    countedRead: read.filter((r) => countsTowardLabel(r.kind)).length,
    apartRead: Object.fromEntries(KINDS_KEPT_APART.map((kind) => [kind, read.filter((r) => r.kind === kind).length])),
    paywalled: rows.filter((r) => r.status === 'paywalled').length,
    noRecentOutlook: rows.filter((r) => r.status === 'no_recent_outlook').length,
    unreachable: rows.filter((r) => r.status === 'unreachable').length,
    notOnBoard: rows.filter((r) => r.status === 'not_on_board').length,
  }
}

/** Whole days between the board's as-of date and now; null when the date cannot be read. */
export function boardAgeDays(asOf: string, now: number = Date.now()): number | null {
  const at = Date.parse(`${asOf}T00:00:00Z`)
  if (!Number.isFinite(at)) return null
  return Math.max(0, Math.floor((now - at) / 86_400_000))
}
