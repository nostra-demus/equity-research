// Pure helpers behind the themes desk (components/screener/ThemeDesk.tsx): the browser-side re-check of
// what the engine sent, and the groupings the screen shows. No React, no store — unit-tested as plain data.
//
// The board REPORTS what named investors published; these helpers only regroup it. Nothing here adds,
// drops, reorders by preference or re-labels a view — a source that disagrees is listed first inside its
// group so a "show more" fold can never be what hides the dissent (CLAUDE.md §3: do not hide contradictions).

import {
  CONSENSUS_COUNTING_NOTE, KINDS_KEPT_APART, KINDS_NOT_COUNTED, SOURCE_KINDS, countsTowardLabel, leastFavourable, parseThemeBoard, parseTrustedSources,
  type BoardFact, type BoardWatch, type FreeAccess, type InvestorTheme, type SourceKind, type SourceStatus,
  type ThemeBoard, type ThemeBoardRead, type ThemeDocument, type ThemeSource, type ThemeTally, type ThemeView, type TrustedSource, type ViewStance,
} from '../../../shared/theme-board'
import type { SourceState, SourceStatusRow } from '../../../shared/source-status'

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

const STANCE_RANK: Record<ViewStance, number> = { related: 0, supports: 1, mixed: 2, challenges: 3 }

export interface SourceViews {
  source: ThemeSource
  /** The source's least favourable stance across its views on this theme. */
  stance: ViewStance
  views: { view: ThemeView; doc: ThemeDocument | null }[]
}
export interface ViewGroup {
  kind: SourceKind
  label: string
  /** false for the kinds kept apart (KINDS_KEPT_APART): shown, but they can never lift the theme's label. */
  countsTowardLabel: boolean
  /** false for the kinds that are no part of the label at all (KINDS_NOT_COUNTED). */
  counted: boolean
  sources: SourceViews[]
  supports: number
  challenges: number
  mixed: number
  related: number
}

/** A theme's views, one entry per source, grouped by the kind of source. Groups follow the fixed kind
 *  order (the kinds that cannot lift a label last). Inside a group, sources that disagree come first, then those in two
 *  minds, then those that agree, then those with something beside the claim; ties keep the board's own order. */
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
      entry.stance = leastFavourable(entry.stance, view.stance)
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
      kind, label: SOURCE_KIND_GROUP_LABEL[kind], countsTowardLabel: countsTowardLabel(kind), counted: !KINDS_NOT_COUNTED.includes(kind), sources: members,
      supports: members.filter((m) => m.stance === 'supports').length,
      challenges: members.filter((m) => m.stance === 'challenges').length,
      mixed: members.filter((m) => m.stance === 'mixed').length,
      related: members.filter((m) => m.stance === 'related').length,
    })
  }
  return groups
}

/** How many of a group's sources stay on screen while the group is folded. Sources that disagree or
 *  are in two minds are listed first and are ALL kept, however many there are; the rest fill what is
 *  left of `fold`. So a fold can only tuck away agreement and context, never dissent. */
export function foldedCount(members: readonly Pick<SourceViews, 'stance'>[], fold: number): number {
  return Math.max(fold, members.filter((m) => m.stance === 'challenges' || m.stance === 'mixed').length)
}

/** What an agreement label is, beside it on the page, and the sentence behind it. A label counts who says so. */
export const LABEL_KIND = { tag: 'Not a probability', bar: 'Agreement, not probability', note: 'How many of the sources we read say so, not how likely it is to come true.' } as const

/** The views a reader should meet before the label settles the matter. Both keep each source's own words and links. */
export interface Dissent {
  /** Sources whose vote is against the claim: as many as the tally counts. */
  disagree: SourceViews[]
  /** Against it too, from a kind that has no vote. */
  notCounted: SourceViews[]
  /** Something a source calls a risk. It is no forecast and no vote, whichever way it points. */
  risks: SourceViews[]
}
/** Null where no source disagrees and none names a risk. */
export function dissentOf(theme: Pick<InvestorTheme, 'views'>, sources: readonly ThemeSource[]): Dissent | null {
  const groups = viewsBySourceKind(theme, sources)
  const pick = (from: SourceViews[], keep: (v: ThemeView) => boolean) => from.flatMap((e) => { const views = e.views.filter(({ view }) => keep(view)); return views.length ? [{ ...e, views }] : [] })
  const against = (counted: boolean) => pick(groups.filter((g) => g.counted === counted).flatMap((g) => g.sources), (v) => v.stance === 'challenges')
  const found = { disagree: against(true), notCounted: against(false), risks: pick(groups.flatMap((g) => g.sources), (v) => v.said_as === 'risk' && v.stance !== 'challenges') }
  return found.disagree.length || found.notCounted.length || found.risks.length ? found : null
}
/** How the votes against a claim stand to those for it. Only fewer of them are a minority. */
export const dissentWeight = ({ supports, challenges }: Pick<ThemeTally, 'supports' | 'challenges'>): string =>
  (challenges < supports ? 'Minority view' : challenges === supports ? 'As many as agree' : 'More than agree')
/** A claim this few sources make is somebody's own warning. With more it is a theme in the making (THEME_BOARD.md §3). */
const FEW = 2
/** What only a few say, over the whole board: votes against a claim that more agree with, risks a source names, and
 *  claims that are not a theme. Empty parts are left out; null when the board records none. */
export function minorityViews(board: Pick<ThemeBoard, 'themes' | 'sources' | 'watch'>, tallies: ReadonlyMap<string, ThemeTally>): { themes: { theme: InvestorTheme; dissent: Dissent }[]; claims: BoardWatch['claims'] } | null {
  const themes = board.themes.flatMap((theme) => {
    const all = dissentOf(theme, board.sources); const tally = tallies.get(theme.theme_id)
    if (!all || !tally) return []
    const dissent = tally.challenges < tally.supports ? all : { ...all, disagree: [] }
    return dissent.disagree.length || dissent.notCounted.length || dissent.risks.length ? [{ theme, dissent }] : []
  })
  const claims = (board.watch?.claims ?? []).filter((c) => c.sources.length <= FEW)
  return themes.length || claims.length ? { themes, claims } : null
}

/** Group headings: the kind of source, in the plural. Venture capital is always named as such. */
export const SOURCE_KIND_GROUP_LABEL: Record<SourceKind, string> = {
  official_body: 'Official agencies',
  asset_manager: 'Asset managers',
  sell_side: 'Bank research',
  alternative_manager: 'Private-markets managers',
  hedge_fund: 'Hedge funds',
  independent_research: 'Independent research',
  named_person: 'Named people',
  industry_participant: 'Producers, users and their trade bodies',
  venture_capital: 'Venture capital firms',
}

/** What the kinds kept apart cannot do, for each one that speaks to the theme; empty when none does. */
export const countingNotes = (tally: Pick<ThemeTally, 'apart' | 'cannotLift'>): string =>
  KINDS_KEPT_APART.filter((kind) => tally.apart[kind] || tally.cannotLift.includes(kind)).map((kind) => CONSENSUS_COUNTING_NOTE[kind]).join(' ')

/** How many voted, and out of how many on the page when those differ: "13 votes, 25 sources". */
export function voteWords({ votes, sources }: Pick<ThemeTally, 'votes' | 'sources'>): string {
  const all = `${sources} ${sources === 1 ? 'source' : 'sources'}`
  return votes === sources ? all : `${votes} ${votes === 1 ? 'vote' : 'votes'}, ${all}`
}

export const STANCE_LABEL: Record<ViewStance, string> = { supports: 'Agrees', challenges: 'Disagrees', mixed: 'In two minds', related: 'Related' }

/** "7 agree · 1 in two minds · 2 disagree · 3 related", leaving out the zero parts. The order is the agreement bar's. */
export function stanceLine(t: { supports: number; challenges: number; mixed: number; related?: number }): string {
  return [...stanceParts(t), ...(t.related ? [`${t.related} related`] : [])].join(' · ')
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
/** How much of a source was read. `press` = only somebody else's report of it was. */
export type Reading = 'full' | 'part' | 'press'
export const READING_LABEL: Record<Reading, string> = { full: 'Read', part: 'Read in part', press: 'From a press report' }

/** What a source's documents amount to. A document from before coverage was recorded counts as read in full;
 *  one behind a gate was not read at all. */
export function readingOf(documents: readonly ThemeDocument[]): Reading {
  const own = documents.filter((d) => d.access === 'primary' && !d.gate)
  if (own.some((d) => d.coverage !== 'part')) return 'full'
  return own.length ? 'part' : 'press'
}

export interface SourceRow {
  source_id: string
  name: string
  kind: SourceKind
  status: SourceRowStatus
  status_note: string | null
  free_access: FreeAccess | null
  why_trusted: string | null
  documents: ThemeDocument[]
  /** null for a source that was not read. */
  reading: Reading | null
  checked: string | null
  last_read: string | null
  /** The date on its newest document that was read. */
  newest: string | null
  /** How many themes on the board carry a view from this source. */
  themes: number
}
export interface SourceGroup { kind: SourceKind; label: string; rows: SourceRow[]; read: number; notInFull: number }

export const SOURCE_STATUS_LABEL: Record<SourceRowStatus, string> = {
  read: 'Read',
  paywalled: 'Behind a paywall',
  unreachable: 'Could not be reached',
  gated: 'Asks for terms or who you are',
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
  const reading = (b?: ThemeSource) => ({
    documents: b?.documents ?? [], reading: b?.status === 'read' ? readingOf(b.documents) : null, checked: b?.checked ?? null, last_read: b?.last_read ?? null,
    newest: b?.documents.filter((d) => !d.gate).map((d) => d.published).sort().at(-1) ?? null,
  })
  const rows: SourceRow[] = []
  const listed = new Set<string>()
  for (const t of trusted) {
    const b = onBoard.get(t.source_id)
    listed.add(t.source_id)
    rows.push({
      source_id: t.source_id, name: b?.name ?? t.name, kind: b?.kind ?? t.kind,
      status: b ? b.status : 'not_on_board', status_note: b?.status_note ?? null,
      free_access: t.free_access, why_trusted: t.why_trusted, ...reading(b), themes: themeCount.get(t.source_id) ?? 0,
    })
  }
  for (const b of board.sources) {
    if (listed.has(b.source_id)) continue
    rows.push({
      source_id: b.source_id, name: b.name, kind: b.kind, status: b.status, status_note: b.status_note ?? null,
      free_access: null, why_trusted: null, ...reading(b), themes: themeCount.get(b.source_id) ?? 0,
    })
  }
  const groups: SourceGroup[] = []
  for (const kind of SOURCE_KINDS) {
    const members = rows.filter((r) => r.kind === kind)
    if (members.length) groups.push({ kind, label: SOURCE_KIND_GROUP_LABEL[kind], rows: members, read: members.filter((r) => r.status === 'read').length, notInFull: members.filter((r) => r.reading === 'part' || r.reading === 'press').length })
  }
  return groups
}

/** `read` holds the three ways of reading; the two that are not a full read are counted again beside it. */
export interface BoardCounts { listed: number; read: number; readInPart: number; pressOnly: number; gated: number; paywalled: number; noRecentOutlook: number; unreachable: number; notOnBoard: number }

/** The headline counts, from the same rows the sources view lists — so the two can never disagree. */
export function boardCounts(groups: readonly SourceGroup[]): BoardCounts {
  const rows = groups.flatMap((g) => g.rows)
  const read = rows.filter((r) => r.status === 'read')
  return {
    listed: rows.length,
    read: read.length,
    readInPart: read.filter((r) => r.reading === 'part').length,
    pressOnly: read.filter((r) => r.reading === 'press').length,
    gated: rows.filter((r) => r.status === 'gated').length,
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

// ---- what the refresh recorded beside the views -------------------------------------------------------

const today = (now: number): string => new Date(now).toISOString().slice(0, 10)
const daysAfter = (date: string, days: number): string => today(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000)

/** The day a refresh was due and did not happen, or null. A run lands within a day of its date. */
export function missedRefresh(refresh: ThemeBoard['refresh'], now: number = Date.now()): string | null {
  if (!refresh) return null
  return today(now) > daysAfter(refresh.next_run, 1) ? refresh.next_run : null
}

/** A fact whose next event has passed may no longer be true. */
export const factIsDue = (fact: Pick<BoardFact, 'next_event'>, now: number = Date.now()): boolean => today(now) > fact.next_event

/** Views older than this are marked (THEME_BOARD.md §2: about six months). */
const FRESH_DAYS = 183

/** What a reader has to know about one view before leaning on it, in a few words each. A board from before
 *  these were recorded gives none of them. */
export function viewTags(view: ThemeView, doc: ThemeDocument | null, board: Pick<ThemeBoard, 'as_of' | 'facts'>, themeId: string): { text: string; title?: string }[] {
  const tags: { text: string; title?: string }[] = []
  if (view.said_as === 'risk') tags.push({ text: 'A risk, not a forecast' })
  if (view.said_as === 'fact') tags.push({ text: 'A fact, not a forecast' })
  if (view.said_as === 'preference') tags.push({ text: 'A preference' })
  if (view.horizon === 'longer') tags.push({ text: 'Beyond 12 months' })
  if (view.horizon === 'past') tags.push({ text: 'Looks back' })
  if (view.speaks_for_source === false) tags.push({ text: 'Own view, not the firm’s' })
  if (!doc) return tags
  if (doc.coverage === 'part') tags.push({ text: 'Read in part', title: doc.coverage_note })
  // A loose date is compared only as far as it goes: "2026-12" is not known to be before 9 December.
  const upTo = (day: string) => day.slice(0, doc.published.length)
  for (const fact of board.facts ?? []) {
    if (fact.change && fact.themes.includes(themeId) && doc.published < upTo(fact.as_of)) tags.push({ text: `Before the ${fact.change}`, title: `${fact.label}: ${fact.value}` })
  }
  // Its age is measured from the first day the date can mean, as the publish check does.
  if (`${doc.published}-01-01`.slice(0, 10) < daysAfter(board.as_of, -FRESH_DAYS)) tags.push({ text: 'Over six months old' })
  return tags
}

const OUTCOME_STATE: Record<BoardWatch['sources'][number]['outcome'], SourceState> = {
  gated: 'gated', paywalled: 'paywalled', failed: 'failed', nothing_recent: 'nothing_recent', no_answer: 'not_used', same_house: 'not_used', not_authoritative: 'not_used',
}

/** Sources somebody looked at and did not add, in the shape every source table uses. */
export function lookedAtRows(watch: Pick<BoardWatch, 'sources'>): SourceStatusRow[] {
  return watch.sources.map((s) => ({ id: s.name, name: s.name, ...(s.url ? { url: s.url } : {}), state: OUTCOME_STATE[s.outcome], reason: s.reason, last_try: s.checked }))
}
