/**
 * Investor themes board — the wire contract shared by the server reader and the cockpit's themes desk.
 *
 * The board is a published reading of what the investors and banks on the trusted list expect over the
 * next 6 to 12 months (frameworks/screener/THEME_BOARD.md). Its authoritative gate is the Python checker
 * (scripts/validate_theme_board.py) run by the refresh command and by CI. This module is the RUNTIME gate:
 * it re-checks the shape and the references the screen depends on, so a malformed or newer-format file is
 * refused (fail closed) instead of half-rendering. The value lists below mirror
 * frameworks/screener/theme_board.schema.json; a server test asserts they stay identical.
 */

export const THEME_BOARD_SCHEMA_VERSION = 'theme-board/v1'

export const SOURCE_KINDS = ['official_body', 'asset_manager', 'sell_side', 'alternative_manager', 'hedge_fund', 'independent_research', 'named_person', 'industry_participant', 'venture_capital'] as const
export const SOURCE_STATUSES = ['read', 'paywalled', 'unreachable', 'no_recent_outlook', 'gated'] as const
export const DOCUMENT_ACCESS = ['primary', 'secondary'] as const
/** The first three are votes on the theme's proposition. `related` is context: shown, never counted. */
export const VIEW_STANCES = ['supports', 'challenges', 'mixed', 'related'] as const
export const DOCUMENT_COVERAGE = ['full', 'part'] as const
export const DOCUMENT_GATES = ['terms', 'investor_type', 'residency', 'sign_in'] as const
export const VIEW_HORIZONS = ['window', 'longer', 'past', 'not_stated'] as const
export const VIEW_SAID_AS = ['forecast', 'preference', 'risk', 'fact'] as const
export const WATCH_OUTCOMES = ['gated', 'paywalled', 'failed', 'nothing_recent', 'no_answer', 'same_house', 'not_authoritative'] as const
export const SECTOR_SIDES = ['beneficiary', 'harmed'] as const
export const COMPANY_SIDES = ['beneficiary', 'harmed', 'mixed'] as const
export const CLAIM_BASES = ['source', 'inference'] as const
export const GICS_SECTORS = ['Energy', 'Materials', 'Industrials', 'Consumer Discretionary', 'Consumer Staples', 'Health Care', 'Financials',
  'Information Technology', 'Communication Services', 'Utilities', 'Real Estate'] as const
export const THEME_CATEGORIES = ['technology', 'rates_and_money', 'energy_and_resources', 'geopolitics', 'credit', 'consumer', 'health', 'regions', 'portfolio',
  'oil_gas_coal', 'precious_metals', 'base_metals', 'critical_minerals', 'agriculture'] as const
export const CONSENSUS_LABELS = ['consensus', 'majority', 'contested', 'emerging'] as const
export const HYPE_PHASES = ['innovation_trigger', 'peak_of_inflated_expectations', 'trough_of_disillusionment', 'slope_of_enlightenment', 'plateau_of_productivity'] as const
export const HYPE_POSITIONS = ['early', 'mid', 'late'] as const
export const HYPE_BASES = ['gartner', 'inference', 'combined'] as const
export const TIME_TO_PLATEAU = ['under_2_years', '2_to_5_years', '5_to_10_years', 'over_10_years', 'not_stated'] as const
export const HYPE_EVIDENCE = ['gartner_page', 'secondary_report', 'publisher_page', 'own_words'] as const
export const REPORT_ACCESS = ['paywalled', 'public'] as const
/** What was published: a hype-cycle chart, or something a scale turns into one of our phases. The publisher of
 *  an `expert_view` is one named person speaking for themselves; of every other kind it is an organisation. */
export const HYPE_REPORT_KINDS = ['hype_cycle', 'maturity_survey', 'technology_radar', 'market_positioning', 'data_check', 'research_view', 'expert_view'] as const
export const HYPE_MAPPINGS = ['own_hype_cycle', 'translated'] as const
/** How far apart the firms are. Derived by the publish gate, never chosen (THEME_BOARD.md §7). */
export const HYPE_AGREEMENTS = ['agree', 'mixed', 'split', 'single'] as const
/** Why a vote pulled a theme to a new place at the last refresh. */
export const HYPE_MOVE_CHANGES = ['new', 'changed', 'left'] as const
export const FREE_ACCESS = ['free', 'partly_free', 'paywalled'] as const

export type SourceKind = (typeof SOURCE_KINDS)[number]
export type SourceStatus = (typeof SOURCE_STATUSES)[number]
export type DocumentAccess = (typeof DOCUMENT_ACCESS)[number]
export type ViewStance = (typeof VIEW_STANCES)[number]
export type Vote = Exclude<ViewStance, 'related'>
export type WatchOutcome = (typeof WATCH_OUTCOMES)[number]
export type SectorSide = (typeof SECTOR_SIDES)[number]
export type CompanySide = (typeof COMPANY_SIDES)[number]
export type ClaimBasis = (typeof CLAIM_BASES)[number]
export type GicsSector = (typeof GICS_SECTORS)[number]
export type ThemeCategory = (typeof THEME_CATEGORIES)[number]
export type ConsensusLabel = (typeof CONSENSUS_LABELS)[number]
export type HypePhase = (typeof HYPE_PHASES)[number]
export type HypePosition = (typeof HYPE_POSITIONS)[number]
export type HypeBasis = (typeof HYPE_BASES)[number]
export type TimeToPlateau = (typeof TIME_TO_PLATEAU)[number]
export type HypeEvidence = (typeof HYPE_EVIDENCE)[number]
export type HypeReportKind = (typeof HYPE_REPORT_KINDS)[number]
export type HypeMapping = (typeof HYPE_MAPPINGS)[number]
export type HypeAgreement = (typeof HYPE_AGREEMENTS)[number]
export type FreeAccess = (typeof FREE_ACCESS)[number]

export interface ThemeDocument {
  doc_id: string
  title: string
  url: string
  published: string // YYYY | YYYY-MM | YYYY-MM-DD, as the source dates it
  retrieved: string
  access: DocumentAccess
  via?: string // the publisher of a secondary report
  authors?: string
  /** Absent on a board published before this was recorded. */
  coverage?: (typeof DOCUMENT_COVERAGE)[number]
  coverage_note?: string // what was and was not read, when coverage is `part`
  /** What the page asks for before reading. Such a document carries no view. */
  gate?: (typeof DOCUMENT_GATES)[number]
}
export interface ThemeSource {
  source_id: string
  name: string
  kind: SourceKind
  status: SourceStatus
  status_note?: string
  checked?: string // the last day somebody tried to read it
  last_read?: string // the last day that worked
  documents: ThemeDocument[]
}
export interface ThemeView {
  source_id: string
  doc_id: string
  stance: ViewStance
  claim: string
  quote?: string
  speaker?: string
  locator?: string
  horizon?: (typeof VIEW_HORIZONS)[number]
  said_as?: (typeof VIEW_SAID_AS)[number]
  speaks_for_source?: boolean
  checked?: string // the day a second agent found it again in the document
}
/** A fact several themes lean on that an event can change (a policy rate, a price). */
export interface BoardFact {
  fact_id: string
  label: string
  value: string
  as_of: string
  change?: string // the decision behind the value, in a few words: 'Fed rate rise'
  source_name: string
  url: string
  checked: string
  next_event: string
  themes: string[]
}
/** What the refresh looked at and did not use: sources off the list, claims short of a theme, themes gone. */
export interface BoardWatch {
  sources: { name: string; url?: string; checked: string; outcome: WatchOutcome; reason: string }[]
  claims: { claim: string; sources: string[]; first_seen: string; checked: string; missing: string }[]
  retired: { theme_id: string; title: string; on: string; reason: string }[]
}
export interface SectorRow {
  side: SectorSide
  sector: GicsSector
  sub_sector: string
  mechanism: string
  basis: ClaimBasis // 'inference' is the engine's own reasoning and is always shown as such
  source_refs: string[]
}
export interface ThemeCompany {
  name: string
  ticker: string | null
  exchange: string | null
  /** The standard industry group the board files the company under. The board's own filing, not a source's
   *  statement. Absent only on a board published before this field existed. */
  sector?: GicsSector
  /** Set when the company falls under one of this theme's sector rows: that row's `sub_sector`, word for
   *  word, with `sector` equal to that row's sector. */
  sub_sector?: string
  side: CompanySide
  note: string
  /** The sources that named the company. Empty = nobody named it: it is here as one of the industry's largest
   *  listed names, `proof_of_scale` shows that, and the note is the engine's own reasoning. */
  source_refs: string[]
  country?: string
  proof_of_scale?: ProofOfScale
}
/** The dated page that shows a company is one of the largest in its industry. */
export interface ProofOfScale {
  fact: string
  source_name: string
  url: string
  published: string
  retrieved: string
}
/** Where the sources of one theme put one price, beside the latest price. Every number is a source's own. */
export interface PriceOutlook {
  commodity: string
  unit: string
  latest: { value: number; as_of: string; source_name: string; url: string }
  forecasts: PriceForecast[]
}
export interface PriceForecast {
  source_id: string
  doc_id: string
  value: number
  period: string // what the number is for, as the source states it: '2027 average', 'end of 2027'
}
export interface ChangeTrigger {
  trigger: string
  basis: ClaimBasis
  source_refs: string[]
}
/** One of the 15 places on the curve: a phase, and how far into it. */
export interface HypeSlot {
  phase: HypePhase
  position: HypePosition
}
/** The last refresh changed the theme's place: where it was, on which board, and the votes that carried it. */
export interface HypeMove {
  from: HypeSlot
  since: string
  by: { voice: string; change: (typeof HYPE_MOVE_CHANGES)[number] }[]
}
export interface ThemeHype extends HypeSlot {
  basis: HypeBasis
  gartner_ref?: string
  /** `combined` only: the readings it was worked out from, our own vote, where the middle half of the votes
   *  fall, the readings that argue against the theme, and what the last refresh moved. */
  reading_refs?: string[]
  own_reading?: HypeSlot
  range?: { low: HypeSlot; high: HypeSlot }
  agreement?: HypeAgreement
  against?: string[]
  moved?: HypeMove
  /** Present only on a theme with fewer sources than the rule asks for: where we looked. */
  short_note?: string
  rationale: string
}
export interface InvestorTheme {
  theme_id: string
  title: string
  summary: string
  /** The one sentence the votes are about. Absent on a board published before votes were tied to one. */
  proposition?: string
  category: ThemeCategory
  consensus: ConsensusLabel
  what_is_changing: string
  why_now: string
  views: ThemeView[]
  sectors: SectorRow[]
  companies: ThemeCompany[]
  what_would_change_it: ChangeTrigger[]
  /** The board's second angle on a theme (THEME_BOARD.md §7). A technology-led board places every theme on
   *  the hype cycle; a commodity board has no hype cycle and shows where the sources put the price instead. */
  hype_cycle?: ThemeHype
  price_outlook?: PriceOutlook[]
  first_seen: string
  updated: string
}
export interface HypeReport {
  report_id: string
  title: string
  publisher: string
  role?: string // who the person is, on an expert_view
  published: string
  url?: string
  access: (typeof REPORT_ACCESS)[number]
  kind?: HypeReportKind
  scale_note?: string
}
/** One firm's reading of one subject. Several firms may read the same one: then each row has a reading_id. */
export interface HypePlacement {
  reading_id?: string
  technology_id: string
  technology: string
  phase: HypePhase
  position: HypePosition
  time_to_plateau: TimeToPlateau
  report_id: string
  evidence: HypeEvidence
  source_name: string
  url: string
  published: string
  retrieved: string
  stage_in_source?: string
  mapping?: HypeMapping
  quote?: string
}
export interface ThemeBoard {
  schema_version: typeof THEME_BOARD_SCHEMA_VERSION
  generated_at: string
  as_of: string
  horizon: string
  method: string
  sources: ThemeSource[]
  themes: InvestorTheme[]
  refresh?: { last_run: string; next_run: string; last_search: string }
  facts?: BoardFact[]
  watch?: BoardWatch
  /** Present exactly when the themes carry `hype_cycle`. */
  hype_cycle_reference?: { note: string; reports: HypeReport[]; placements: HypePlacement[] }
}
/** One row of the trusted list (frameworks/screener/theme_sources.json): who may be cited, and why. */
export interface TrustedSource {
  source_id: string
  name: string
  kind: SourceKind
  free_access: FreeAccess
  why_trusted: string
  where_to_look: string[]
}

/** What GET /api/swarm/theme-board answers for a swarm that declares the capability. */
export type ThemeBoardRead =
  | { state: 'ok'; board: ThemeBoard; trusted: TrustedSource[]; refresh_command: string | null }
  | { state: 'missing'; refresh_command: string | null }
  | { state: 'invalid'; errors: string[]; refresh_command: string | null }

// ---------------------------------------------------------------------------------------------------
// Runtime check
// ---------------------------------------------------------------------------------------------------

const ID = /^[a-z0-9][a-z0-9-]{1,59}$/
const HTTPS = /^https:\/\/[^\s]+$/
const LOOSE_DATE = /^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$/
const FULL_DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/
const MAX_ERRORS = 40

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)

class Check {
  errors: string[] = []
  fail(where: string, message: string): void {
    if (this.errors.length < MAX_ERRORS) this.errors.push(`${where}: ${message}`)
  }
  obj(v: unknown, where: string): Obj | null {
    if (isObj(v)) return v
    this.fail(where, 'must be an object')
    return null
  }
  str(o: Obj, key: string, where: string, pattern?: RegExp): string {
    const v = o[key]
    if (typeof v !== 'string' || !v.trim()) { this.fail(`${where}.${key}`, 'must be non-empty text'); return '' }
    if (pattern && !pattern.test(v)) { this.fail(`${where}.${key}`, 'has the wrong format'); return '' }
    return v
  }
  optStr(o: Obj, key: string, where: string): string | undefined {
    const v = o[key]
    if (v === undefined) return undefined
    if (typeof v !== 'string') { this.fail(`${where}.${key}`, 'must be text when present'); return undefined }
    return v
  }
  nullableStr(o: Obj, key: string, where: string): string | null {
    const v = o[key]
    if (v === null) return null
    if (typeof v !== 'string' || !v.trim()) { this.fail(`${where}.${key}`, 'must be text or null'); return null }
    return v
  }
  /** An optional full date, and an optional value from a fixed list: absent is fine, wrong is not. */
  optDate(o: Obj, key: string, where: string): string | undefined {
    return o[key] === undefined ? undefined : this.str(o, key, where, FULL_DATE) || undefined
  }
  optOneOf<T extends string>(o: Obj, key: string, where: string, allowed: readonly T[]): T | undefined {
    return o[key] === undefined ? undefined : this.oneOf(o, key, where, allowed)
  }
  positive(o: Obj, key: string, where: string): number {
    const v = o[key]
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v
    this.fail(`${where}.${key}`, 'must be a number above zero')
    return 1
  }
  oneOf<T extends string>(o: Obj, key: string, where: string, allowed: readonly T[]): T {
    const v = o[key]
    if (typeof v === 'string' && (allowed as readonly string[]).includes(v)) return v as T
    this.fail(`${where}.${key}`, `must be one of ${allowed.join(', ')}`)
    return allowed[0]
  }
  list(o: Obj, key: string, where: string, min = 0): unknown[] {
    const v = o[key]
    if (!Array.isArray(v)) { this.fail(`${where}.${key}`, 'must be a list'); return [] }
    if (v.length < min) this.fail(`${where}.${key}`, `needs at least ${min} item${min === 1 ? '' : 's'}`)
    return v
  }
  ids(o: Obj, key: string, where: string): string[] {
    return this.list(o, key, where).filter((v, i): v is string => {
      if (typeof v === 'string' && ID.test(v)) return true
      this.fail(`${where}.${key}[${i}]`, 'must be an id')
      return false
    })
  }
}

function parseDocument(c: Check, v: unknown, where: string): ThemeDocument | null {
  const o = c.obj(v, where)
  if (!o) return null
  const access = c.oneOf(o, 'access', where, DOCUMENT_ACCESS)
  const via = c.optStr(o, 'via', where)
  if (access === 'secondary' && !via) c.fail(where, 'a secondary document must say who reported it (via)')
  const authors = c.optStr(o, 'authors', where)
  const coverage = c.optOneOf(o, 'coverage', where, DOCUMENT_COVERAGE)
  const coverage_note = o.coverage_note === undefined ? undefined : c.str(o, 'coverage_note', where)
  const gate = c.optOneOf(o, 'gate', where, DOCUMENT_GATES)
  if (coverage === 'part' && !coverage_note) c.fail(where, 'a document read in part must say what was read (coverage_note)')
  return {
    doc_id: c.str(o, 'doc_id', where, ID), title: c.str(o, 'title', where), url: c.str(o, 'url', where, HTTPS),
    published: c.str(o, 'published', where, LOOSE_DATE), retrieved: c.str(o, 'retrieved', where, FULL_DATE), access,
    ...(via ? { via } : {}), ...(authors ? { authors } : {}),
    ...(coverage ? { coverage } : {}), ...(coverage_note ? { coverage_note } : {}), ...(gate ? { gate } : {}),
  }
}

function parseSource(c: Check, v: unknown, where: string): ThemeSource | null {
  const o = c.obj(v, where)
  if (!o) return null
  const status = c.oneOf(o, 'status', where, SOURCE_STATUSES)
  const note = c.optStr(o, 'status_note', where)
  const documents = c.list(o, 'documents', where, status === 'read' ? 1 : 0)
    .map((d, i) => parseDocument(c, d, `${where}.documents[${i}]`)).filter((d): d is ThemeDocument => d !== null)
  if (status !== 'read' && !note) c.fail(where, 'a source that was not read must say why (status_note)')
  const checked = c.optDate(o, 'checked', where)
  const last_read = c.optDate(o, 'last_read', where)
  return {
    source_id: c.str(o, 'source_id', where, ID), name: c.str(o, 'name', where), kind: c.oneOf(o, 'kind', where, SOURCE_KINDS), status,
    ...(note ? { status_note: note } : {}), ...(checked ? { checked } : {}), ...(last_read ? { last_read } : {}), documents,
  }
}

function parseView(c: Check, v: unknown, where: string): ThemeView | null {
  const o = c.obj(v, where)
  if (!o) return null
  const quote = c.optStr(o, 'quote', where)
  const speaker = c.optStr(o, 'speaker', where)
  const locator = c.optStr(o, 'locator', where)
  const horizon = c.optOneOf(o, 'horizon', where, VIEW_HORIZONS)
  const said_as = c.optOneOf(o, 'said_as', where, VIEW_SAID_AS)
  const checked = c.optDate(o, 'checked', where)
  if (o.speaks_for_source !== undefined && typeof o.speaks_for_source !== 'boolean') c.fail(`${where}.speaks_for_source`, 'must be true or false')
  return {
    source_id: c.str(o, 'source_id', where, ID), doc_id: c.str(o, 'doc_id', where, ID), stance: c.oneOf(o, 'stance', where, VIEW_STANCES),
    claim: c.str(o, 'claim', where), ...(quote ? { quote } : {}), ...(speaker ? { speaker } : {}), ...(locator ? { locator } : {}),
    ...(horizon ? { horizon } : {}), ...(said_as ? { said_as } : {}), ...(checked ? { checked } : {}),
    ...(typeof o.speaks_for_source === 'boolean' ? { speaks_for_source: o.speaks_for_source } : {}),
  }
}

function parseRefresh(c: Check, v: unknown): NonNullable<ThemeBoard['refresh']> {
  const o = c.obj(v, 'refresh') || {}
  const day = (key: string) => c.str(o, key, 'refresh', FULL_DATE)
  return { last_run: day('last_run'), next_run: day('next_run'), last_search: day('last_search') }
}

function parseFact(c: Check, v: unknown, where: string): BoardFact | null {
  const o = c.obj(v, where)
  if (!o) return null
  return {
    fact_id: c.str(o, 'fact_id', where, ID), label: c.str(o, 'label', where), value: c.str(o, 'value', where), as_of: c.str(o, 'as_of', where, FULL_DATE),
    ...(o.change === undefined ? {} : { change: c.str(o, 'change', where) }),
    source_name: c.str(o, 'source_name', where), url: c.str(o, 'url', where, HTTPS), checked: c.str(o, 'checked', where, FULL_DATE),
    next_event: c.str(o, 'next_event', where, FULL_DATE), themes: c.ids(o, 'themes', where),
  }
}

function parseWatch(c: Check, v: unknown): BoardWatch {
  const o = c.obj(v, 'watch') || {}
  const rows = <T>(key: string, read: (row: Obj, at: string) => T): T[] => c.list(o, key, 'watch').flatMap((x, i) => {
    const row = c.obj(x, `watch.${key}[${i}]`)
    return row ? [read(row, `watch.${key}[${i}]`)] : []
  })
  return {
    sources: rows('sources', (r, at) => ({
      name: c.str(r, 'name', at), ...(r.url === undefined ? {} : { url: c.str(r, 'url', at, HTTPS) }), checked: c.str(r, 'checked', at, FULL_DATE),
      outcome: c.oneOf(r, 'outcome', at, WATCH_OUTCOMES), reason: c.str(r, 'reason', at),
    })),
    claims: rows('claims', (r, at) => ({
      claim: c.str(r, 'claim', at), sources: c.list(r, 'sources', at, 1).filter((x): x is string => typeof x === 'string'),
      first_seen: c.str(r, 'first_seen', at, FULL_DATE), checked: c.str(r, 'checked', at, FULL_DATE), missing: c.str(r, 'missing', at),
    })),
    retired: rows('retired', (r, at) => ({ theme_id: c.str(r, 'theme_id', at, ID), title: c.str(r, 'title', at), on: c.str(r, 'on', at, FULL_DATE), reason: c.str(r, 'reason', at) })),
  }
}

function parseSector(c: Check, v: unknown, where: string): SectorRow | null {
  const o = c.obj(v, where)
  if (!o) return null
  return {
    side: c.oneOf(o, 'side', where, SECTOR_SIDES), sector: c.oneOf(o, 'sector', where, GICS_SECTORS), sub_sector: c.str(o, 'sub_sector', where),
    mechanism: c.str(o, 'mechanism', where), basis: c.oneOf(o, 'basis', where, CLAIM_BASES), source_refs: c.ids(o, 'source_refs', where),
  }
}

function parseCompany(c: Check, v: unknown, where: string): ThemeCompany | null {
  const o = c.obj(v, where)
  if (!o) return null
  // The sector is optional here so a board published before the field existed still loads; the publish gate
  // (scripts/validate_theme_board.py) requires it on every new board.
  const sector = o.sector === undefined ? undefined : c.oneOf(o, 'sector', where, GICS_SECTORS)
  const sub = o.sub_sector === undefined ? undefined : c.str(o, 'sub_sector', where)
  if (sub !== undefined && sector === undefined) c.fail(where, 'a company tied to a sub-sector must name its sector')
  const country = o.country === undefined ? undefined : c.str(o, 'country', where)
  const proof = o.proof_of_scale === undefined ? undefined : parseProof(c, o.proof_of_scale, `${where}.proof_of_scale`)
  const source_refs = c.ids(o, 'source_refs', where)
  if (!source_refs.length && !proof) c.fail(where, 'a company needs a source that names it, or a page that shows its size (proof_of_scale)')
  return {
    name: c.str(o, 'name', where), ticker: c.nullableStr(o, 'ticker', where), exchange: c.nullableStr(o, 'exchange', where),
    ...(sector ? { sector } : {}), ...(sector && sub ? { sub_sector: sub } : {}),
    side: c.oneOf(o, 'side', where, COMPANY_SIDES), note: c.str(o, 'note', where), source_refs,
    ...(country ? { country } : {}), ...(proof ? { proof_of_scale: proof } : {}),
  }
}

function parseProof(c: Check, v: unknown, where: string): ProofOfScale | undefined {
  const o = c.obj(v, where)
  if (!o) return undefined
  return {
    fact: c.str(o, 'fact', where), source_name: c.str(o, 'source_name', where), url: c.str(o, 'url', where, HTTPS),
    published: c.str(o, 'published', where, LOOSE_DATE), retrieved: c.str(o, 'retrieved', where, FULL_DATE),
  }
}

function parsePriceOutlook(c: Check, v: unknown, where: string): PriceOutlook | null {
  const o = c.obj(v, where)
  if (!o) return null
  const latest = c.obj(o.latest, `${where}.latest`) || {}
  return {
    commodity: c.str(o, 'commodity', where), unit: c.str(o, 'unit', where),
    latest: {
      value: c.positive(latest, 'value', `${where}.latest`), as_of: c.str(latest, 'as_of', `${where}.latest`, FULL_DATE),
      source_name: c.str(latest, 'source_name', `${where}.latest`), url: c.str(latest, 'url', `${where}.latest`, HTTPS),
    },
    forecasts: c.list(o, 'forecasts', where, 1).flatMap((x, i) => {
      const at = `${where}.forecasts[${i}]`
      const f = c.obj(x, at)
      return f ? [{ source_id: c.str(f, 'source_id', at, ID), doc_id: c.str(f, 'doc_id', at, ID), value: c.positive(f, 'value', at), period: c.str(f, 'period', at) }] : []
    }),
  }
}

function parseTrigger(c: Check, v: unknown, where: string): ChangeTrigger | null {
  const o = c.obj(v, where)
  if (!o) return null
  return { trigger: c.str(o, 'trigger', where), basis: c.oneOf(o, 'basis', where, CLAIM_BASES), source_refs: c.ids(o, 'source_refs', where) }
}

function parseSlot(c: Check, v: unknown, where: string): HypeSlot {
  const o = c.obj(v, where) || {}
  return { phase: c.oneOf(o, 'phase', where, HYPE_PHASES), position: c.oneOf(o, 'position', where, HYPE_POSITIONS) }
}

function parseHype(c: Check, v: unknown, where: string): ThemeHype {
  const o = c.obj(v, where) || {}
  const basis = c.oneOf(o, 'basis', where, HYPE_BASES)
  const ref = c.optStr(o, 'gartner_ref', where)
  if (basis === 'gartner' && !ref) c.fail(where, 'a Gartner placement must name its reference (gartner_ref)')
  const hype: ThemeHype = { ...parseSlot(c, v, where), basis, ...(ref ? { gartner_ref: ref } : {}), rationale: c.str(o, 'rationale', where), ...(o.short_note === undefined ? {} : { short_note: c.str(o, 'short_note', where) }) }
  if (basis !== 'combined') return hype
  const reading_refs = c.ids(o, 'reading_refs', where)
  if (Array.isArray(o.reading_refs) && !reading_refs.length) c.fail(where, 'a combined position must name the readings it was worked out from')
  const range = c.obj(o.range, `${where}.range`) || {}
  return {
    ...hype, reading_refs, own_reading: parseSlot(c, o.own_reading, `${where}.own_reading`),
    range: { low: parseSlot(c, range.low, `${where}.range.low`), high: parseSlot(c, range.high, `${where}.range.high`) },
    agreement: c.oneOf(o, 'agreement', where, HYPE_AGREEMENTS),
    ...(o.against === undefined ? {} : { against: c.ids(o, 'against', where) }),
    ...(o.moved === undefined ? {} : { moved: parseMove(c, o.moved, `${where}.moved`) }),
  }
}

function parseMove(c: Check, v: unknown, where: string): HypeMove {
  const o = c.obj(v, where) || {}
  return {
    from: parseSlot(c, o.from, `${where}.from`), since: c.str(o, 'since', where, FULL_DATE),
    by: c.list(o, 'by', where, 1).map((x, i) => {
      const vote = c.obj(x, `${where}.by[${i}]`) || {}
      return { voice: c.str(vote, 'voice', `${where}.by[${i}]`), change: c.oneOf(vote, 'change', `${where}.by[${i}]`, HYPE_MOVE_CHANGES) }
    }),
  }
}

function parseTheme(c: Check, v: unknown, where: string): InvestorTheme | null {
  const o = c.obj(v, where)
  if (!o) return null
  const keep = <T>(items: (T | null)[]): T[] => items.filter((x): x is T => x !== null)
  return {
    theme_id: c.str(o, 'theme_id', where, ID), title: c.str(o, 'title', where), summary: c.str(o, 'summary', where),
    ...(o.proposition === undefined ? {} : { proposition: c.str(o, 'proposition', where) }),
    category: c.oneOf(o, 'category', where, THEME_CATEGORIES), consensus: c.oneOf(o, 'consensus', where, CONSENSUS_LABELS),
    what_is_changing: c.str(o, 'what_is_changing', where), why_now: c.str(o, 'why_now', where),
    views: keep(c.list(o, 'views', where, 1).map((x, i) => parseView(c, x, `${where}.views[${i}]`))),
    sectors: keep(c.list(o, 'sectors', where, 2).map((x, i) => parseSector(c, x, `${where}.sectors[${i}]`))),
    companies: keep(c.list(o, 'companies', where).map((x, i) => parseCompany(c, x, `${where}.companies[${i}]`))),
    what_would_change_it: keep(c.list(o, 'what_would_change_it', where, 1).map((x, i) => parseTrigger(c, x, `${where}.what_would_change_it[${i}]`))),
    ...(o.hype_cycle === undefined ? {} : { hype_cycle: parseHype(c, o.hype_cycle, `${where}.hype_cycle`) }),
    ...(o.price_outlook === undefined ? {} : {
      price_outlook: keep(c.list(o, 'price_outlook', where, 1).map((x, i) => parsePriceOutlook(c, x, `${where}.price_outlook[${i}]`))),
    }),
    first_seen: c.str(o, 'first_seen', where, FULL_DATE), updated: c.str(o, 'updated', where, FULL_DATE),
  }
}

function parseReport(c: Check, v: unknown, where: string): HypeReport | null {
  const o = c.obj(v, where)
  if (!o) return null
  const url = c.optStr(o, 'url', where)
  if (url !== undefined && !HTTPS.test(url)) c.fail(`${where}.url`, 'must be an https link')
  return {
    report_id: c.str(o, 'report_id', where, ID), title: c.str(o, 'title', where), publisher: c.str(o, 'publisher', where),
    ...(o.role === undefined ? {} : { role: c.str(o, 'role', where) }),
    published: c.str(o, 'published', where, LOOSE_DATE), ...(url && HTTPS.test(url) ? { url } : {}), access: c.oneOf(o, 'access', where, REPORT_ACCESS),
    ...(o.kind === undefined ? {} : { kind: c.oneOf(o, 'kind', where, HYPE_REPORT_KINDS) }),
    ...(o.scale_note === undefined ? {} : { scale_note: c.str(o, 'scale_note', where) }),
  }
}

function parsePlacement(c: Check, v: unknown, where: string): HypePlacement | null {
  const o = c.obj(v, where)
  if (!o) return null
  const quote = c.optStr(o, 'quote', where)
  return {
    ...(o.reading_id === undefined ? {} : { reading_id: c.str(o, 'reading_id', where, ID) }),
    ...(o.stage_in_source === undefined ? {} : { stage_in_source: c.str(o, 'stage_in_source', where) }),
    ...(o.mapping === undefined ? {} : { mapping: c.oneOf(o, 'mapping', where, HYPE_MAPPINGS) }),
    technology_id: c.str(o, 'technology_id', where, ID), technology: c.str(o, 'technology', where),
    phase: c.oneOf(o, 'phase', where, HYPE_PHASES), position: c.oneOf(o, 'position', where, HYPE_POSITIONS),
    time_to_plateau: c.oneOf(o, 'time_to_plateau', where, TIME_TO_PLATEAU), report_id: c.str(o, 'report_id', where, ID),
    evidence: c.oneOf(o, 'evidence', where, HYPE_EVIDENCE), source_name: c.str(o, 'source_name', where), url: c.str(o, 'url', where, HTTPS),
    published: c.str(o, 'published', where, LOOSE_DATE), retrieved: c.str(o, 'retrieved', where, FULL_DATE), ...(quote ? { quote } : {}),
  }
}

/**
 * Check a parsed JSON value against the board contract. Unknown extra keys are ignored (a newer server may
 * add optional fields); a different schema_version, a missing field, an unknown enum value, a non-https
 * link, or a dangling reference refuses the whole board.
 */
export function parseThemeBoard(value: unknown): { ok: true; board: ThemeBoard } | { ok: false; errors: string[] } {
  const c = new Check()
  const o = c.obj(value, 'board')
  if (!o) return { ok: false, errors: c.errors }
  if (o.schema_version !== THEME_BOARD_SCHEMA_VERSION) {
    return { ok: false, errors: [`board.schema_version: expected ${THEME_BOARD_SCHEMA_VERSION}, got ${JSON.stringify(o.schema_version)}`] }
  }
  const keep = <T>(items: (T | null)[]): T[] => items.filter((x): x is T => x !== null)
  const sources = keep(c.list(o, 'sources', 'board', 1).map((x, i) => parseSource(c, x, `sources[${i}]`)))
  const themes = keep(c.list(o, 'themes', 'board', 1).map((x, i) => parseTheme(c, x, `themes[${i}]`)))
  // The hype cycle is all or nothing: a board either places every theme on it, with the placements it used, or
  // has no hype cycle at all. Half of one would leave themes missing from the curve with no word about it.
  const hasHype = o.hype_cycle_reference !== undefined || themes.some((t) => t.hype_cycle)
  for (const t of themes) if (hasHype && !t.hype_cycle) c.fail(`theme ${t.theme_id}`, 'has no hype_cycle while the board carries one')
  const ref = hasHype ? c.obj(o.hype_cycle_reference, 'hype_cycle_reference') || {} : { reports: [], placements: [] }
  const reports = keep(c.list(ref, 'reports', 'hype_cycle_reference').map((x, i) => parseReport(c, x, `hype_cycle_reference.reports[${i}]`)))
  const placements = keep(c.list(ref, 'placements', 'hype_cycle_reference').map((x, i) => parsePlacement(c, x, `hype_cycle_reference.placements[${i}]`)))
  const board: ThemeBoard = {
    schema_version: THEME_BOARD_SCHEMA_VERSION,
    generated_at: c.str(o, 'generated_at', 'board'), as_of: c.str(o, 'as_of', 'board', FULL_DATE),
    horizon: c.str(o, 'horizon', 'board'), method: c.str(o, 'method', 'board'),
    sources, themes, ...(o.refresh === undefined ? {} : { refresh: parseRefresh(c, o.refresh) }),
    ...(o.facts === undefined ? {} : { facts: keep(c.list(o, 'facts', 'board').map((x, i) => parseFact(c, x, `facts[${i}]`))) }),
    ...(o.watch === undefined ? {} : { watch: parseWatch(c, o.watch) }), ...(hasHype ? { hype_cycle_reference: { note: c.str(ref, 'note', 'hype_cycle_reference'), reports, placements } } : {}),
  }

  // References the screen follows. A dangling one would render a view with no source or a dead link.
  const docsBySource = new Map<string, Set<string>>()
  for (const s of sources) {
    if (docsBySource.has(s.source_id)) c.fail('sources', `duplicate source ${s.source_id}`)
    docsBySource.set(s.source_id, new Set(s.documents.map((d) => d.doc_id)))
  }
  const reportIds = new Set(reports.map((r) => r.report_id))
  // Several firms may place one technology, but then every row needs its own reading_id to be told apart.
  const byTech = new Map<string, HypePlacement[]>()
  const readingIds = new Set<string>()
  for (const p of placements) {
    const rows = byTech.get(p.technology_id) || []
    byTech.set(p.technology_id, [...rows, p])
    if (rows.length && [...rows, p].some((r) => !r.reading_id)) c.fail('hype_cycle_reference', `duplicate technology ${p.technology_id}`)
    if (p.reading_id && readingIds.has(p.reading_id)) c.fail('hype_cycle_reference', `duplicate reading ${p.reading_id}`)
    if (p.reading_id) readingIds.add(p.reading_id)
    if (!reportIds.has(p.report_id)) c.fail('hype_cycle_reference', `placement ${p.technology_id} names an unknown report ${p.report_id}`)
  }
  const themeIds = new Set<string>()
  for (const t of themes) {
    const where = `theme ${t.theme_id}`
    if (themeIds.has(t.theme_id)) c.fail('themes', `duplicate theme ${t.theme_id}`)
    themeIds.add(t.theme_id)
    const cited = [...t.views.map((v) => ({ ...v, what: 'view' })), ...(t.price_outlook ?? []).flatMap((p) => p.forecasts.map((f) => ({ ...f, what: 'price' })))]
    for (const v of cited) {
      const docs = docsBySource.get(v.source_id)
      if (!docs) c.fail(where, `a ${v.what} names an unknown source ${v.source_id}`)
      else if (!docs.has(v.doc_id)) c.fail(where, `a ${v.what} names a document ${v.doc_id} that ${v.source_id} does not list`)
    }
    const refs = [...t.sectors, ...t.companies, ...t.what_would_change_it].flatMap((r) => r.source_refs)
    for (const r of refs) if (!docsBySource.has(r)) c.fail(where, `cites an unknown source ${r}`)
    // A company's tie to the sector map is a reference too: it must land on a row this theme has.
    for (const co of t.companies) {
      if (co.sub_sector && !t.sectors.some((r) => r.sector === co.sector && r.sub_sector === co.sub_sector)) {
        c.fail(where, `${co.name} is tied to "${co.sector}: ${co.sub_sector}", which is not a sector row of this theme`)
      }
    }
    if (t.hype_cycle?.gartner_ref && !byTech.has(t.hype_cycle.gartner_ref)) c.fail(where, `names an unknown Gartner placement ${t.hype_cycle.gartner_ref}`)
    for (const r of [...(t.hype_cycle?.reading_refs || []), ...(t.hype_cycle?.against || [])]) if (!readingIds.has(r)) c.fail(where, `names an unknown reading ${r}`)
  }
  return c.errors.length ? { ok: false, errors: c.errors } : { ok: true, board }
}

/** The trusted list is context for the Sources view; a malformed row is dropped, never fatal to the board. */
export function parseTrustedSources(value: unknown): TrustedSource[] {
  if (!isObj(value) || !Array.isArray(value.sources)) return []
  const out: TrustedSource[] = []
  for (const row of value.sources) {
    if (!isObj(row)) continue
    const { source_id, name, kind, free_access, why_trusted, where_to_look } = row
    if (typeof source_id !== 'string' || !ID.test(source_id) || typeof name !== 'string' || typeof why_trusted !== 'string') continue
    if (!(SOURCE_KINDS as readonly unknown[]).includes(kind) || !(FREE_ACCESS as readonly unknown[]).includes(free_access)) continue
    out.push({
      source_id, name, kind: kind as SourceKind, free_access: free_access as FreeAccess, why_trusted,
      where_to_look: Array.isArray(where_to_look) ? where_to_look.filter((u): u is string => typeof u === 'string' && HTTPS.test(u)) : [],
    })
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// Reading helpers (pure; used by the screen and by tests)
// ---------------------------------------------------------------------------------------------------

/** Plain names for the source kinds. Venture capital is named as such wherever a source is shown. */
export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  official_body: 'Official agency',
  asset_manager: 'Asset manager',
  sell_side: 'Bank research',
  alternative_manager: 'Private-markets manager',
  hedge_fund: 'Hedge fund',
  independent_research: 'Independent research',
  named_person: 'Named person',
  industry_participant: 'Producer, user or trade body',
  venture_capital: 'Venture capital',
}

/** The kinds that cannot lift a theme's label, and why (THEME_BOARD.md §3). Their views are shown as their own
 *  group. Producers, users and their trade bodies earn more or pay less if the theme comes true: their pushback
 *  counts. Venture firms invest in private companies, not listed markets: they are no part of the label. */
export const KINDS_KEPT_APART: readonly SourceKind[] = ['industry_participant', 'venture_capital']
export const KINDS_NOT_COUNTED: readonly SourceKind[] = ['venture_capital']
export const countsTowardLabel = (kind: SourceKind): boolean => !KINDS_KEPT_APART.includes(kind)

export const CATEGORY_LABEL: Record<ThemeCategory, string> = {
  technology: 'Technology',
  rates_and_money: 'Rates and money',
  energy_and_resources: 'Energy and resources',
  geopolitics: 'Geopolitics',
  credit: 'Credit',
  consumer: 'Consumer',
  health: 'Health',
  regions: 'Regions',
  portfolio: 'Portfolio',
  oil_gas_coal: 'Oil, gas and coal',
  precious_metals: 'Precious metals',
  base_metals: 'Base metals',
  critical_minerals: 'Critical minerals',
  agriculture: 'Farm goods and fertiliser',
}

export const CONSENSUS_LABEL: Record<ConsensusLabel, string> = { consensus: 'Widely agreed', majority: 'Mostly agreed', contested: 'Divided', emerging: 'Early' }

/** What each label means, in the words of the derivation rule (THEME_BOARD.md §3). The label follows the
 *  balance of votes: every source that answers the theme's proposition counts once, under its least favourable stance. The
 *  publish gate (scripts/validate_theme_board.py) derives it; the screen shows what the board carries. */
export const CONSENSUS_MEANING: Record<ConsensusLabel, string> = {
  consensus: 'At least 4 in 5 votes agree, and no more than 1 in 10 disagrees.',
  majority: 'At least 3 in 5 votes agree, and fewer than 1 in 4 disagrees.',
  contested: 'Fewer than 3 in 5 votes agree, or at least 1 in 4 disagrees.',
  emerging: '3 or fewer sources that can lift a label describe it so far: too early to call agreement.',
}

/** What a kept-apart kind cannot do to a label: the tooltip of a theme's label and of that kind's group
 *  heading. It is not printed on the page: the reader is an investor and knows what a venture firm or a
 *  producer is (ui/web/DESIGN.md §12). The label must also hold among the other sources alone
 *  (THEME_BOARD.md §1 rule 7 and §3). */
export const CONSENSUS_COUNTING_NOTE: Partial<Record<SourceKind, string>> = {
  industry_participant: 'Producers, users and their trade bodies cannot lift a label.',
  venture_capital: 'Venture capital firms are not counted.',
}

export const HYPE_PHASE_LABEL: Record<HypePhase, string> = {
  innovation_trigger: 'Innovation trigger',
  peak_of_inflated_expectations: 'Peak of inflated expectations',
  trough_of_disillusionment: 'Trough of disillusionment',
  slope_of_enlightenment: 'Slope of enlightenment',
  plateau_of_productivity: 'Plateau of productivity',
}

export const TIME_TO_PLATEAU_LABEL: Record<TimeToPlateau, string> = {
  under_2_years: 'under 2 years',
  '2_to_5_years': '2 to 5 years',
  '5_to_10_years': '5 to 10 years',
  over_10_years: 'over 10 years',
  not_stated: 'not stated',
}

type Lean = Record<Vote, number>
/** How a theme's sources lean. The three counts are the votes behind the label, and nothing else. */
export interface ThemeTally extends Lean {
  /** Every source with a view on the theme, whether or not it is a vote. */
  sources: number
  /** How many sources voted: supports + mixed + challenges. */
  votes: number
  /** The kinds that are no part of the label, each with its own counts (KINDS_NOT_COUNTED). */
  apart: Partial<Record<SourceKind, Lean>>
  /** Kinds inside the counts that can lower the label and never lift it. */
  cannotLift: SourceKind[]
  /** Sources with something to say beside the proposition: shown, never counted. */
  related: number
}

const STANCE_ORDER: Record<ViewStance, number> = { related: -1, supports: 0, mixed: 1, challenges: 2 }
/** The least favourable of two stances (challenges > mixed > supports), so dissent is never averaged away.
 *  A vote always outranks a related view. */
export const leastFavourable = (a: ViewStance, b: ViewStance): ViewStance => (STANCE_ORDER[b] > STANCE_ORDER[a] ? b : a)

/** How the sources of a theme lean. A source with several views counts once, under its least favourable vote. */
export function themeTally(theme: Pick<InvestorTheme, 'views'>, sources: readonly Pick<ThemeSource, 'source_id' | 'kind'>[]): ThemeTally {
  const worst = new Map<string, ViewStance>()
  for (const v of theme.views) worst.set(v.source_id, leastFavourable(worst.get(v.source_id) ?? 'related', v.stance))
  const kinds = new Map(sources.map((s) => [s.source_id, s.kind]))
  const tally: ThemeTally = { sources: worst.size, votes: 0, supports: 0, mixed: 0, challenges: 0, apart: {}, cannotLift: [], related: 0 }
  for (const [id, stance] of worst) {
    const kind = kinds.get(id)
    if (stance === 'related') tally.related += 1
    else if (kind && KINDS_NOT_COUNTED.includes(kind)) (tally.apart[kind] ??= { supports: 0, mixed: 0, challenges: 0 })[stance] += 1
    else {
      tally.votes += 1
      tally[stance] += 1
      if (kind && !countsTowardLabel(kind) && !tally.cannotLift.includes(kind)) tally.cannotLift.push(kind)
    }
  }
  return tally
}

/** A board whose every theme sits on the hype cycle. `withHypeCycle` is how a screen asks for one: null means
 *  this board has no hype cycle, so nothing about it is shown (parseThemeBoard refuses a half-placed board). */
export type HypeTheme = InvestorTheme & { hype_cycle: ThemeHype }
export type HypeBoard = Omit<ThemeBoard, 'themes' | 'hype_cycle_reference'> & { themes: HypeTheme[]; hype_cycle_reference: NonNullable<ThemeBoard['hype_cycle_reference']> }
export function withHypeCycle(board: ThemeBoard): HypeBoard | null {
  return board.hype_cycle_reference && board.themes.every((t) => t.hype_cycle) ? (board as HypeBoard) : null
}

/** "2026-12-08" -> "8 Dec 2026"; "2026-12" -> "Dec 2026"; "2026" -> "2026". Never guesses a missing day. */
export function formatLooseDate(value: string): string {
  const m = /^([0-9]{4})(?:-([0-9]{2})(?:-([0-9]{2}))?)?$/.exec(value)
  if (!m) return value
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const month = m[2] ? months[Number(m[2]) - 1] : undefined
  if (m[2] && !month) return value
  if (m[3]) return `${Number(m[3])} ${month} ${m[1]}`
  return month ? `${month} ${m[1]}` : m[1]
}
