// The investor themes board — manifest capability (swarms.ts parseThemeBoardDecl), the shared runtime
// contract (ui/shared/theme-board.ts) and the server reader (theme-board.ts).
//
// What this proves, and why each part can fail:
//   1. the screener and commodity manifests POSITIVELY declare a board; research declares none, and an
//      undeclared board serializes as an ABSENT key (the client's deploy-skew gate);
//   2. a manifest block that names an upward path, a non-JSON file, a file outside the swarm's own data
//      root, or a trusted list outside schemas_root declares NOTHING (fail closed);
//   3. the value lists in ui/shared/theme-board.ts are identical to the JSON Schema's enums, so the two
//      gates (Python at publish time, TypeScript at serve time) cannot drift apart silently;
//   4. the frozen fixture passes, and each kind of damage the screen could not survive is refused;
//   4a. the two kinds of board (hype cycle, price outlook with leading companies) both pass, and half of
//      either is refused;
//   4b. on blank text the publish gate (Python) is at least as strict as the serve gate (this contract),
//      so a board that publishes cannot then be refused whole by the screen for an empty field;
//   5. the reader answers missing / invalid / ok honestly, never falls back to another file, and refuses
//      a link that leaves the store folder.
// This file reads only the frozen fixtures (frameworks/{screener,commodity}/fixtures/theme_board.json), never a
// live board.
// Run: npx tsx test/theme-board.test.ts
process.env.ENGINE_ACTIVITY_LOG_DISABLED = '1'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { listSwarms } from '../src/swarms'
import { readThemeBoard, themeBoardRefreshCommand } from '../src/theme-board'
import type { SwarmManifest } from '../src/types'
import * as shared from '../../shared/theme-board'

let passed = 0
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok  ${name}`) }
  catch (e: any) { console.error(`FAIL  ${name}\n      ${e?.stack || e?.message || e}`); process.exitCode = 1 }
}

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..')
const tmpdirs: string[] = []
const tmp = (prefix: string) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); tmpdirs.push(d); return d }
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'))
const fixture = () => readJson('frameworks/screener/fixtures/theme_board.json')
const commodityFixture = () => readJson('frameworks/commodity/fixtures/theme_board.json')
const errorsOf = (value: unknown): string[] => { const r = shared.parseThemeBoard(value); return r.ok ? [] : r.errors }

// ---- 1. the REAL repo manifests ----
const swarms = listSwarms(true)

check('the screener manifest declares the themes board, resolved to repo-relative paths', () => {
  const s = swarms.find((x) => x.id === 'screener')
  assert.ok(s, 'screener SWARM.md not discovered')
  assert.deepEqual(s!.themeBoard, { path: 'screener/themes/board.json', sources: 'frameworks/screener/theme_sources.json', command: 'themes', screen: 'screener/themes/screen_map.json', impact: 'screener/themes/impact_map.json' })
  assert.equal(themeBoardRefreshCommand(s!), '/screener:themes')
  for (const rel of [s!.themeBoard!.sources!, s!.themeBoard!.impact!, 'frameworks/screener/screen_map.schema.json', 'frameworks/screener/impact_map.schema.json', 'frameworks/screener/theme_board.schema.json', 'frameworks/screener/THEME_BOARD.md', '.claude/commands/screener/themes.md']) {
    assert.ok(fs.existsSync(path.join(repoRoot, rel)), `${rel} is declared or referenced but missing`)
  }
})

check('the commodity manifest declares its own board, trusted list, title and voices', () => {
  const s = swarms.find((x) => x.id === 'commodity')
  assert.ok(s, 'commodity SWARM.md not discovered')
  assert.deepEqual(s!.themeBoard, {
    path: 'commodity/themes/board.json', sources: 'frameworks/commodity/theme_sources.json', command: 'themes',
    title: 'Commodity themes', voices: 'energy and farm agencies, banks, research houses and big producers',
  })
  assert.equal(themeBoardRefreshCommand(s!), '/commodity:themes')
  for (const rel of [s!.themeBoard!.sources!, '.claude/commands/commodity/themes.md']) assert.ok(fs.existsSync(path.join(repoRoot, rel)), `${rel} is declared or referenced but missing`)
})

check('research declares NO themes board → the key is absent, not null (fail-closed)', () => {
  const s = swarms.find((x) => x.id === 'research')
  assert.ok(s, 'research swarm not discovered')
  assert.equal(s!.themeBoard, undefined)
  assert.ok(!('themeBoard' in JSON.parse(JSON.stringify(s))), 'themeBoard must serialize as ABSENT')
  assert.equal(readThemeBoard(s!), null, 'an undeclared swarm has no board to read (the endpoint 404s)')
})

// ---- 2. parseThemeBoardDecl edge cases via a tmpdir AGENTS_DIR in a subprocess ----
check('a theme_board block outside its narrow shape declares nothing', () => {
  const repo = tmp('themeboard-manifest-')
  const agents = path.join(repo, '.claude', 'agents')
  fs.mkdirSync(path.join(repo, 'frameworks', 'tb'), { recursive: true })
  const write = (id: string, yaml: string, schemasRoot = true) => {
    const dir = path.join(agents, id)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'SWARM.md'),
      `---\nid: ${id}\nrun_root_template: ${id}/runs/{X}\nplaceholder: X\n${schemasRoot ? 'schemas_root: frameworks/tb\n' : ''}${yaml}---\n\n${id}\n`)
  }
  write('tbfull', 'theme_board:\n  path: tbfull/themes/board.json\n  sources: list.json\n  command: themes\n')
  write('tbminimal', 'theme_board:\n  path: tbminimal/board.json\n')
  write('tbnone', '')
  write('tbempty', 'theme_board:\n')
  write('tbupward', 'theme_board:\n  path: ../outside/board.json\n')
  write('tbforeign', 'theme_board:\n  path: analyses/board.json\n') // another store's root
  write('tbprompt', 'theme_board:\n  path: .claude/agents/tbprompt/SWARM.json\n')
  write('tbnotjson', 'theme_board:\n  path: tbnotjson/themes/board.md\n')
  write('tbsourcepath', 'theme_board:\n  path: tbsourcepath/board.json\n  sources: ../secrets.json\n')
  write('tbnoschemas', 'theme_board:\n  path: tbnoschemas/board.json\n  sources: list.json\n', false)
  write('tbbadcommand', 'theme_board:\n  path: tbbadcommand/board.json\n  command: "themes; rm -rf"\n')
  write('tbscreen', 'theme_board:\n  path: tbscreen/board.json\n  screen: tbscreen/map.json\n')
  write('tbscreenaway', 'theme_board:\n  path: tbscreenaway/board.json\n  screen: analyses/map.json\n') // another store's root
  write('tbscreenmd', 'theme_board:\n  path: tbscreenmd/board.json\n  screen: tbscreenmd/map.md\n')
  write('tbimpact', 'theme_board:\n  path: tbimpact/board.json\n  impact: tbimpact/rules.json\n')
  write('tbimpactaway', 'theme_board:\n  path: tbimpactaway/board.json\n  impact: ../rules.json\n')
  write('tbimpactmd', 'theme_board:\n  path: tbimpactmd/board.json\n  impact: tbimpactmd/rules.md\n')
  write('tbtitled', 'theme_board:\n  path: tbtitled/board.json\n  title: Weather themes\n  voices: weather offices\n')
  write('tblongtitle', `theme_board:\n  path: tblongtitle/board.json\n  title: ${'long '.repeat(20)}\n`)

  const probe = path.join(repo, 'probe.ts')
  fs.writeFileSync(probe, [
    `import { listSwarms } from ${JSON.stringify(path.resolve(here, '..', 'src', 'swarms'))}`,
    `console.log(JSON.stringify(listSwarms(true).map((s) => ({ id: s.id, themeBoard: s.themeBoard ?? null }))))`,
    '',
  ].join('\n'))
  const tsx = path.join(here, '..', 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx')
  const r = spawnSync(tsx, [probe], { encoding: 'utf8', env: { ...process.env, ENGINE_REPO_ROOT: repo, ENGINE_ACTIVITY_LOG_DISABLED: '1' } })
  assert.equal(r.status, 0, `probe subprocess failed: ${r.stderr || r.error}`)
  const lines = r.stdout.trim().split('\n')
  const out: { id: string; themeBoard: Record<string, string> | null }[] = JSON.parse(lines[lines.length - 1])
  const by = (id: string) => { const s = out.find((x) => x.id === id); assert.ok(s, `tmp swarm ${id} not discovered: ${r.stdout}`); return s!.themeBoard }
  assert.deepEqual(by('tbscreen'), { path: 'tbscreen/board.json', screen: 'tbscreen/map.json' })
  for (const id of ['tbscreenaway', 'tbscreenmd']) assert.equal(by(id), null, `${id}: a company map outside the swarm's own data declares nothing`)
  assert.deepEqual(by('tbimpact'), { path: 'tbimpact/board.json', impact: 'tbimpact/rules.json' })
  for (const id of ['tbimpactaway', 'tbimpactmd']) assert.equal(by(id), null, `${id}: company rules outside the swarm's own data declare nothing`)
  assert.deepEqual(by('tbfull'), { path: 'tbfull/themes/board.json', sources: 'frameworks/tb/list.json', command: 'themes' })
  assert.deepEqual(by('tbminimal'), { path: 'tbminimal/board.json' }, 'path alone is a valid declaration')
  assert.deepEqual(by('tbtitled'), { path: 'tbtitled/board.json', title: 'Weather themes', voices: 'weather offices' })
  for (const id of ['tbnone', 'tbempty', 'tbupward', 'tbforeign', 'tbprompt', 'tbnotjson', 'tbsourcepath', 'tbnoschemas', 'tbbadcommand', 'tblongtitle']) {
    assert.equal(by(id), null, `${id} must declare no themes board`)
  }
})

// ---- 3. the TypeScript value lists mirror the JSON Schema ----
check('every enum in theme_board.schema.json equals its TypeScript list (same values, same order)', () => {
  const schema = readJson('frameworks/screener/theme_board.schema.json')
  const def = (name: string) => schema.definitions[name]
  const pairs: [string, readonly string[], unknown][] = [
    ['source.kind', shared.SOURCE_KINDS, def('source').properties.kind.enum],
    ['source.status', shared.SOURCE_STATUSES, def('source').properties.status.enum],
    ['document.access', shared.DOCUMENT_ACCESS, def('document').properties.access.enum],
    ['document.coverage', shared.DOCUMENT_COVERAGE, def('document').properties.coverage.enum],
    ['document.gate', shared.DOCUMENT_GATES, def('document').properties.gate.enum],
    ['view.stance', shared.VIEW_STANCES, def('view').properties.stance.enum],
    ['view.horizon', shared.VIEW_HORIZONS, def('view').properties.horizon.enum],
    ['view.said_as', shared.VIEW_SAID_AS, def('view').properties.said_as.enum],
    ['watch.sources.outcome', shared.WATCH_OUTCOMES, def('watch_source').properties.outcome.enum],
    ['side', shared.SECTOR_SIDES, def('side').enum],
    ['company.side', shared.COMPANY_SIDES, def('company').properties.side.enum],
    ['basis', shared.CLAIM_BASES, def('basis').enum],
    ['gics_sector', shared.GICS_SECTORS, def('gics_sector').enum],
    ['theme.category', shared.THEME_CATEGORIES, def('theme').properties.category.enum],
    ['theme.consensus', shared.CONSENSUS_LABELS, def('theme').properties.consensus.enum],
    ['phase', shared.HYPE_PHASES, def('phase').enum],
    ['position', shared.HYPE_POSITIONS, def('position').enum],
    ['theme_hype.basis', shared.HYPE_BASES, def('theme_hype').properties.basis.enum],
    ['hype_placement.time_to_plateau', shared.TIME_TO_PLATEAU, def('hype_placement').properties.time_to_plateau.enum],
    ['hype_placement.evidence', shared.HYPE_EVIDENCE, def('hype_placement').properties.evidence.enum],
    ['hype_report.access', shared.REPORT_ACCESS, def('hype_report').properties.access.enum],
    ['hype_report.kind', shared.HYPE_REPORT_KINDS, def('hype_report').properties.kind.enum],
    ['hype_placement.mapping', shared.HYPE_MAPPINGS, def('hype_placement').properties.mapping.enum],
    ['theme_hype.agreement', shared.HYPE_AGREEMENTS, def('theme_hype').properties.agreement.enum],
  ]
  for (const [name, ts, json] of pairs) assert.deepEqual([...ts], json, `${name}: the TypeScript list and the JSON Schema enum differ`)
  assert.equal(schema.properties.schema_version.const, shared.THEME_BOARD_SCHEMA_VERSION)
  // every label map covers its whole list — a new enum value cannot reach the screen without a plain name
  assert.deepEqual(Object.keys(shared.SOURCE_KIND_LABEL).sort(), [...shared.SOURCE_KINDS].sort())
  assert.deepEqual(Object.keys(shared.CATEGORY_LABEL).sort(), [...shared.THEME_CATEGORIES].sort())
  assert.deepEqual(Object.keys(shared.CONSENSUS_LABEL).sort(), [...shared.CONSENSUS_LABELS].sort())
  assert.deepEqual(Object.keys(shared.CONSENSUS_MEANING).sort(), [...shared.CONSENSUS_LABELS].sort())
  assert.deepEqual(Object.keys(shared.HYPE_PHASE_LABEL).sort(), [...shared.HYPE_PHASES].sort())
  assert.deepEqual(Object.keys(shared.TIME_TO_PLATEAU_LABEL).sort(), [...shared.TIME_TO_PLATEAU].sort())
  // a kind that cannot lift a label always has the words for it (the label's tooltip and its group's)
  assert.deepEqual(Object.keys(shared.CONSENSUS_COUNTING_NOTE).sort(), [...shared.KINDS_KEPT_APART].sort())
  for (const list of ['frameworks/screener/theme_sources.json', 'frameworks/commodity/theme_sources.json']) {
    const freeAccess = new Set<string>(readJson(list).sources.map((s: any) => s.free_access))
    for (const v of freeAccess) assert.ok((shared.FREE_ACCESS as readonly string[]).includes(v), `${list} uses free_access '${v}' the screen does not know`)
  }
})

// ---- 4. the runtime contract ----
check('the frozen fixture passes the runtime contract unchanged', () => {
  const raw = fixture()
  const r = shared.parseThemeBoard(raw)
  assert.ok(r.ok, `fixture refused: ${JSON.stringify(!r.ok && r.errors.slice(0, 5))}`)
  if (!r.ok) return
  assert.deepEqual(r.board, raw, 'a valid board must come out exactly as it went in (nothing dropped or invented)')
  assert.ok(r.board.themes.length >= 3 && r.board.themes.every((t) => t.sectors.some((s) => s.side === 'beneficiary') && t.sectors.some((s) => s.side === 'harmed')))
})

check('a board that ties votes to an exact claim, and records its refresh, comes out unchanged', () => {
  const raw = fixture()
  const day = '2026-12-28'
  const [source, theme] = [raw.sources[0], raw.themes[0]]
  Object.assign(source, { checked: day, last_read: day })
  Object.assign(source.documents[0], { coverage: 'part', coverage_note: 'The first of its two pages.' })
  raw.sources.find((s: any) => s.status !== 'read').documents = [{ doc_id: 'asks-first', title: 'Outlook', url: 'https://example.com/o', published: day, retrieved: day, access: 'primary', gate: 'investor_type' }]
  theme.proposition = 'A claim that a source can agree or disagree with.'
  Object.assign(theme.views[0], { stance: 'related', horizon: 'longer', said_as: 'risk', speaks_for_source: false, checked: day })
  raw.refresh = { last_run: day, next_run: '2027-01-04', last_search: day }
  raw.facts = [{ fact_id: 'fed', label: 'Fed policy rate', value: '3.75% to 4%', as_of: '2026-12-09', change: 'Fed rate rise', source_name: 'Federal Reserve', url: 'https://example.com/fed', checked: day, next_event: '2027-01-27', themes: [theme.theme_id] }]
  raw.watch = {
    sources: [{ name: 'Some House', url: 'https://example.com/s', checked: day, outcome: 'gated', reason: 'Asks what kind of investor you are.' }],
    claims: [{ claim: 'The dollar falls in 2027.', sources: ['Some House'], first_seen: day, checked: day, missing: 'Two more houses.' }],
    retired: [{ theme_id: 'an-old-theme', title: 'An old theme', on: day, reason: 'Nobody says it any more.' }],
  }
  const r = shared.parseThemeBoard(raw)
  assert.ok(r.ok, `refused: ${JSON.stringify(!r.ok && r.errors)}`)
  if (r.ok) assert.deepEqual(r.board, raw)
})

check('a company is filed under a sector and tied to the sector map; a board from before that field still loads', () => {
  const raw = fixture()
  const r = shared.parseThemeBoard(raw)
  assert.ok(r.ok)
  if (!r.ok) return
  const companies = r.board.themes.flatMap((t) => t.companies.map((c) => ({ t, c })))
  assert.ok(companies.length >= 4 && companies.every(({ c }) => (shared.GICS_SECTORS as readonly string[]).includes(c.sector ?? '')), 'every fixture company is filed under a standard sector')
  const tied = companies.filter(({ c }) => c.sub_sector)
  assert.ok(tied.length >= 3 && tied.length < companies.length, 'the fixture holds both a tied company and one filed under a sector only')
  for (const { t, c } of tied) assert.ok(t.sectors.some((row) => row.sector === c.sector && row.sub_sector === c.sub_sector), `${c.name} is tied to a row its theme has`)

  // Published before the field existed: no sector, no tie. It loads, and nothing is invented for it.
  const older = fixture()
  for (const t of older.themes) for (const c of t.companies) { delete c.sector; delete c.sub_sector }
  const o = shared.parseThemeBoard(older)
  assert.ok(o.ok, `a board without company sectors must still load: ${JSON.stringify(!o.ok && o.errors.slice(0, 3))}`)
  if (o.ok) assert.ok(o.board.themes.flatMap((t) => t.companies).every((c) => !('sector' in c) && !('sub_sector' in c)))
})

check('each kind of damage the screen could not survive is refused', () => {
  const cases: [string, (b: any) => void, RegExp][] = [
    ['a newer format', (b) => { b.schema_version = 'theme-board/v2' }, /schema_version/],
    ['an http link', (b) => { b.sources[0].documents[0].url = 'http://example.com/a' }, /url: has the wrong format/],
    ['a script link', (b) => { b.sources[0].documents[0].url = 'javascript:alert(1)' }, /url: has the wrong format/],
    ['a script link on a hype placement', (b) => { b.hype_cycle_reference.placements[0].url = 'javascript:alert(1)' }, /url: has the wrong format/],
    ['a non-https report link', (b) => { b.hype_cycle_reference.reports[0].url = 'ftp://example.com/x' }, /must be an https link/],
    ['an unknown source kind', (b) => { b.sources[0].kind = 'influencer' }, /kind: must be one of/],
    ['an unknown stance', (b) => { b.themes[0].views[0].stance = 'loves' }, /stance: must be one of/],
    ['an unknown sector', (b) => { b.themes[0].sectors[0].sector = 'Crypto' }, /sector: must be one of/],
    ['an unknown hype phase', (b) => { b.themes[0].hype_cycle.phase = 'bubble' }, /phase: must be one of/],
    ['a view from a source the board does not list', (b) => { b.themes[0].views[0].source_id = 'ghost-source' }, /unknown source ghost-source/],
    ['a view citing a document its source does not list', (b) => { b.themes[0].views[0].doc_id = 'ghost-doc' }, /document ghost-doc/],
    ['a sector row citing an unknown source', (b) => { b.themes[0].sectors[0].source_refs = ['ghost-source'] }, /cites an unknown source ghost-source/],
    ['a company filed under a sector the standard does not have', (b) => { b.themes[0].companies[0].sector = 'Crypto' }, /companies\[0\]\.sector: must be one of/],
    ['a company tied to a row its theme does not have', (b) => { b.themes[0].companies[0].sub_sector = 'An industry this theme never names' }, /is not a sector row of this theme/],
    ['a company tied to a real sub-sector under the wrong sector', (b) => { const c = b.themes[0].companies[0]; c.sector = c.sector === 'Utilities' ? 'Energy' : 'Utilities' }, /is not a sector row of this theme/],
    ['a company tied to a sub-sector with no sector', (b) => { delete b.themes[0].companies[0].sector }, /must name its sector/],
    ['a dangling Gartner reference', (b) => { b.themes[0].hype_cycle.gartner_ref = 'ghost-tech' }, /unknown Gartner placement ghost-tech/],
    ['a Gartner basis with no reference', (b) => { b.themes[0].hype_cycle.basis = 'gartner'; delete b.themes[0].hype_cycle.gartner_ref }, /must name its reference/],
    ['a placement naming an unknown report', (b) => { b.hype_cycle_reference.placements[0].report_id = 'ghost-report' }, /unknown report ghost-report/],
    ['a duplicate theme', (b) => { b.themes.push(structuredClone(b.themes[0])) }, /duplicate theme/],
    ['a duplicate source', (b) => { b.sources.push(structuredClone(b.sources[0])) }, /duplicate source/],
    ['a theme with no views', (b) => { b.themes[0].views = [] }, /views: needs at least 1 item/],
    ['a theme missing its summary', (b) => { delete b.themes[0].summary }, /summary: must be non-empty text/],
    ['a read source with no document', (b) => { const s = b.sources.find((x: any) => x.status === 'read'); s.documents = [] }, /documents: needs at least 1 item/],
    ['an unread source with no reason', (b) => { const s = b.sources.find((x: any) => x.status !== 'read'); delete s.status_note }, /must say why/],
    ['a document read in part that does not say what was read', (b) => { b.sources[0].documents[0].coverage = 'part' }, /must say what was read/],
    ['an unknown way of reading', (b) => { b.sources[0].documents[0].coverage = 'skimmed' }, /coverage: must be one of/],
    ['an unknown gate', (b) => { b.sources[0].documents[0].gate = 'password' }, /gate: must be one of/],
    ['a check on no real day', (b) => { b.sources[0].checked = '2026-12' }, /checked: has the wrong format/],
    ['a view that does not say how it was said in a known word', (b) => { b.themes[0].views[0].said_as = 'hunch' }, /said_as: must be one of/],
    ['a fact with no next event', (b) => { b.facts = [{ fact_id: 'fed', label: 'Fed policy rate', value: '3.75%', as_of: '2026-12-09', source_name: 'Fed', url: 'https://example.com/fed', checked: '2026-12-28', themes: [b.themes[0].theme_id] }] }, /next_event/],
    ['a source looked at with no reason', (b) => { b.watch = { sources: [{ name: 'X', checked: '2026-12-28', outcome: 'gated' }], claims: [], retired: [] } }, /reason/],
    ['a secondary document with no publisher', (b) => { const d = b.sources.flatMap((s: any) => s.documents).find((x: any) => x.access === 'secondary'); delete d.via }, /must say who reported it/],
    ['themes that are not a list', (b) => { b.themes = { a: 1 } }, /themes: must be a list/],
  ]
  for (const [name, damage, expected] of cases) {
    const b = fixture()
    damage(b)
    const errors = errorsOf(b)
    assert.ok(errors.some((e) => expected.test(e)), `${name}: expected an error matching ${expected}, got ${JSON.stringify(errors.slice(0, 3))}`)
  }
  for (const junk of [null, undefined, 42, 'board', [], [fixture()]]) assert.ok(errorsOf(junk).length > 0, `${JSON.stringify(junk)?.slice(0, 20)} must be refused`)
  const flood = fixture()
  flood.themes = Array.from({ length: 200 }, () => ({}))
  assert.ok(errorsOf(flood).length <= 40, 'the error list is bounded however broken the file is')
})

check('a board with a price outlook and leading companies passes unchanged, and has no hype cycle', () => {
  const raw = commodityFixture()
  const r = shared.parseThemeBoard(raw)
  assert.ok(r.ok, `fixture refused: ${JSON.stringify(!r.ok && r.errors.slice(0, 5))}`)
  if (!r.ok) return
  assert.deepEqual(r.board, raw, 'a valid board must come out exactly as it went in (nothing dropped or invented)')
  assert.equal(shared.withHypeCycle(r.board), null)
  const prices = r.board.themes.flatMap((t) => t.price_outlook ?? [])
  assert.ok(prices.length >= 4 && r.board.themes.some((t) => !t.price_outlook), 'the fixture holds themes with a price and one without')
  const companies = r.board.themes.flatMap((t) => t.companies)
  assert.ok(companies.some((c) => c.proof_of_scale && !c.source_refs.length) && companies.some((c) => c.source_refs.length), 'the fixture holds a company listed for its size and one a source names')

  const f = shared.parseThemeBoard(fixture())
  assert.ok(f.ok && shared.withHypeCycle(f.board), 'the other fixture places every theme on the hype cycle')
})

check('half a second angle, or a company nothing vouches for, is refused', () => {
  const priced = (b: any) => b.themes.find((t: any) => t.price_outlook).price_outlook[0]
  const cases: [string, () => any, (b: any) => void, RegExp][] = [
    ['one theme missing from the hype cycle', fixture, (b) => { delete b.themes[0].hype_cycle }, /has no hype_cycle while the board carries one/],
    ['themes on the hype cycle with no list of placements', fixture, (b) => { delete b.hype_cycle_reference }, /hype_cycle_reference: must be an object/],
    ['a price from a source the board does not list', commodityFixture, (b) => { priced(b).forecasts[0].source_id = 'ghost-source' }, /a price names an unknown source ghost-source/],
    ['a price from a document its source does not list', commodityFixture, (b) => { priced(b).forecasts[0].doc_id = 'ghost-doc' }, /a price names a document ghost-doc/],
    ['a price of zero', commodityFixture, (b) => { priced(b).forecasts[0].value = 0 }, /forecasts\[0\]\.value: /],
    ['a price written as text', commodityFixture, (b) => { priced(b).forecasts[0].value = '$80' }, /forecasts\[0\]\.value: /],
    ['no latest price to compare with', commodityFixture, (b) => { delete priced(b).latest }, /latest/],
    ['a price outlook with no forecast', commodityFixture, (b) => { priced(b).forecasts = [] }, /forecasts: needs at least 1 item/],
    ['a script link on the latest price', commodityFixture, (b) => { priced(b).latest.url = 'javascript:alert(1)' }, /url: has the wrong format/],
    ['a company with no source and no proof of its size', commodityFixture, (b) => { const c = b.themes[0].companies.find((x: any) => !x.source_refs.length); delete c.proof_of_scale }, /needs a source that names it, or a page that shows its size/],
    ['a script link on a proof of size', commodityFixture, (b) => { b.themes[0].companies.find((x: any) => x.proof_of_scale).proof_of_scale.url = 'javascript:alert(1)' }, /proof_of_scale\.url: has the wrong format/],
  ]
  for (const [name, make, damage, expected] of cases) {
    const b = make()
    damage(b)
    const errors = errorsOf(b)
    assert.ok(errors.some((e) => expected.test(e)), `${name}: expected an error matching ${expected}, got ${JSON.stringify(errors.slice(0, 3))}`)
  }
})

// The fixture stays in the older shape on purpose (a board written before this rule must still be read), so
// the combined one is built here: Gartner's chart, one survey and one named person place the same technology.
const combinedFixture = () => {
  const b = fixture()
  const ref = b.hype_cycle_reference
  const chart = ref.placements[0]
  Object.assign(chart, { reading_id: 'gartner-row', stage_in_source: 'Drawn at the Peak', mapping: 'own_hype_cycle', phase: 'peak_of_inflated_expectations', position: 'mid' })
  ref.reports.find((r: any) => r.report_id === chart.report_id).kind = 'hype_cycle'
  ref.reports.push({
    report_id: 'survey', title: 'Example survey', publisher: 'Example Firm', published: '2026-09', url: 'https://www.example.com/report', access: 'public',
    kind: 'maturity_survey', scale: 'adoption_steps', scale_note: 'Five adoption steps, mapped by the reviewed table.',
  })
  ref.placements.push({
    ...chart, reading_id: 'survey-row', stage_in_source: '4 of 5, scaling', mapping: 'translated', scale_step: 'scaling', phase: 'slope_of_enlightenment', position: 'mid',
    time_to_plateau: 'not_stated', report_id: 'survey', evidence: 'publisher_page', source_name: 'Example Firm', url: 'https://www.example.com/page', published: '2026-09',
  })
  ref.reports.push({
    report_id: 'person', title: 'Example talk', publisher: 'Jane Doe', role: 'Economist, Example University', published: '2026-10', url: 'https://www.example.com/talk', access: 'public',
    kind: 'expert_view', scale: 'stated_judgement', scale_note: 'Plain words, mapped by the reviewed table.',
  })
  const peak = { phase: 'peak_of_inflated_expectations', position: 'mid' }
  ref.placements.push({
    ...chart, ...peak, reading_id: 'person-row', stage_in_source: 'Says it has run ahead of the facts', mapping: 'translated', scale_step: 'ahead_of_itself',
    time_to_plateau: 'not_stated', report_id: 'person', evidence: 'own_words', source_name: 'Example Review', url: 'https://www.example.com/talk', published: '2026-10',
    quote: 'It has run ahead of the facts.',
  })
  b.themes[0].hype_cycle = {
    ...peak, basis: 'combined', reading_refs: ['gartner-row', 'survey-row', 'person-row'], own_reading: { ...peak, position: 'late' },
    range: { low: peak, high: { ...peak, position: 'late' } }, agreement: 'agree', rationale: 'Two firms, one person and our own reading, worked out by the fixed rule.',
    against: ['person-row'], short_note: 'Three sources only: looked in two places.',
    moved: { from: { ...peak, position: 'early' }, since: '2026-12-01', by: [{ voice: 'Jane Doe', change: 'new' }] },
  }
  return b
}

check('a combined hype-cycle position: both gates accept it, and the reader keeps every firm and our own vote', () => {
  const raw = combinedFixture()
  const file = path.join(tmp('theme-combined-'), 'board.json')
  fs.writeFileSync(file, JSON.stringify(raw))
  // This board is a scratch one that follows nothing, so it is its own board before: no published theme is missed.
  const gate = spawnSync('python3', ['-B', path.join(repoRoot, 'scripts', 'validate_theme_board.py'), file, '--previous', file], { encoding: 'utf8' })
  assert.equal(gate.status, 0, `the publish gate refused it: ${gate.stdout}`)
  const r = shared.parseThemeBoard(raw)
  assert.ok(r.ok, `the reader refused a board the publish gate accepts: ${JSON.stringify(!r.ok && r.errors)}`)
  if (!r.ok) return
  assert.deepEqual(r.board.themes[0].hype_cycle, raw.themes[0].hype_cycle)
  const rows = r.board.hype_cycle_reference.placements.filter((p) => p.reading_id)
  assert.deepEqual(rows.map((p) => [p.reading_id, p.stage_in_source, p.mapping]), [['gartner-row', 'Drawn at the Peak', 'own_hype_cycle'], ['survey-row', '4 of 5, scaling', 'translated'], ['person-row', 'Says it has run ahead of the facts', 'translated']])
  assert.equal(r.board.hype_cycle_reference.reports.at(-2)?.scale_note, 'Five adoption steps, mapped by the reviewed table.')
  assert.equal(r.board.hype_cycle_reference.reports.at(-1)?.role, 'Economist, Example University')
  const damaged: [string, (b: any) => void, RegExp][] = [
    ['a reading the board does not list', (b) => { b.themes[0].hype_cycle.reading_refs = ['ghost-row'] }, /unknown reading ghost-row/],
    ['no readings at all', (b) => { b.themes[0].hype_cycle.reading_refs = [] }, /must name the readings/],
    ['no vote of our own', (b) => { delete b.themes[0].hype_cycle.own_reading }, /own_reading: must be an object/],
    ['half a range', (b) => { delete b.themes[0].hype_cycle.range.high }, /range\.high: must be an object/],
    ['a critic the board does not list', (b) => { b.themes[0].hype_cycle.against = ['ghost-row'] }, /unknown reading ghost-row/],
    ['a move with nobody behind it', (b) => { b.themes[0].hype_cycle.moved.by = [] }, /moved\.by: needs at least 1 item/],
    ['a move for an unknown reason', (b) => { b.themes[0].hype_cycle.moved.by[0].change = 'luck' }, /change: must be one of/],
    ['an unknown agreement', (b) => { b.themes[0].hype_cycle.agreement = 'unanimous' }, /agreement: must be one of/],
    ['one technology placed twice with nothing to tell the rows apart', (b) => { delete b.hype_cycle_reference.placements.at(-1).reading_id }, /duplicate technology/],
    ['two rows under one id', (b) => { b.hype_cycle_reference.placements.at(-1).reading_id = 'gartner-row' }, /duplicate reading/],
  ]
  for (const [name, damage, expected] of damaged) {
    const b = combinedFixture()
    damage(b)
    assert.ok(errorsOf(b).some((e) => expected.test(e)), `${name}: expected ${expected}, got ${JSON.stringify(errorsOf(b).slice(0, 3))}`)
  }
})

check('blank text: whatever the serve gate refuses, the publish gate refuses first', () => {
  // The Python validator decides what is published; this contract decides what is shown, and it refuses
  // the WHOLE board on one bad field. So a blank the validator lets through would take every theme off
  // the screen. Blank every text (and null) field of the fixture in turn and hold the two gates to that order.
  const boards = [
    { make: combinedFixture, registry: 'frameworks/screener/theme_sources.json', atLeast: 20, needs: 'ticker = ""' },
    { make: commodityFixture, registry: 'frameworks/commodity/theme_sources.json', atLeast: 20, needs: 'proof_of_scale.fact = ""' },
  ]
  for (const b of boards) blankTextGates(b.make, b.registry, b.atLeast, b.needs)
})

function blankTextGates(make: () => any, registry: string, atLeast: number, needs: string) {
  const leaves: (string | number)[][] = []
  const seen = new Set<string>()
  const walk = (node: unknown, at: (string | number)[]) => {
    if (Array.isArray(node)) node.slice(0, 2).forEach((v, i) => walk(v, [...at, i]))
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, [...at, k])
    else if (typeof node === 'string' || node === null) {
      const shape = at.map((k) => (typeof k === 'number' ? '#' : k)).join('.')
      if (!seen.has(shape)) { seen.add(shape); leaves.push(at) }
    }
  }
  walk(make(), [])
  const refusedAtServe: { where: string; board: unknown }[] = []
  for (const at of leaves) for (const blank of ['', '   ']) {
    const b = make()
    let parent: any = b
    for (const k of at.slice(0, -1)) parent = parent[k]
    parent[at[at.length - 1]] = blank
    if (errorsOf(b).length) refusedAtServe.push({ where: `${at.join('.')} = ${JSON.stringify(blank)}`, board: b })
  }
  assert.ok(refusedAtServe.some((c) => c.where.endsWith(needs)), `a blank must be refused at serve time: ${needs}`)
  assert.ok(refusedAtServe.length >= atLeast, `only ${refusedAtServe.length} blank fields were refused at serve time; the walk is not reaching the board`)
  const dir = tmp('theme-gates-')
  const file = path.join(dir, 'candidates.json')
  fs.writeFileSync(file, JSON.stringify(refusedAtServe.map((c) => c.board)))
  const probe = 'import json, sys\nsys.path.insert(0, sys.argv[1])\nimport validate_theme_board as v\nregistry = v.load_json(sys.argv[3])\n'
    + 'print(json.dumps([bool(v.validate_board(board, registry)) for board in json.load(open(sys.argv[2], encoding="utf-8"))]))\n'
  const r = spawnSync('python3', ['-B', '-c', probe, path.join(repoRoot, 'scripts'), file, path.join(repoRoot, registry)], { encoding: 'utf8' })
  assert.equal(r.status, 0, `the publish validator could not be run: ${r.stderr}`)
  const refusedAtPublish: boolean[] = JSON.parse(r.stdout)
  const leaked = refusedAtServe.filter((_, i) => !refusedAtPublish[i]).map((c) => c.where)
  assert.deepEqual(leaked, [], 'the publish validator accepts a board the screen would refuse whole')
}

check('extra keys from a newer writer are ignored, not fatal and not passed through', () => {
  const b = fixture()
  b.future_field = { anything: true }
  b.themes[0].future_score = 99
  const r = shared.parseThemeBoard(b)
  assert.ok(r.ok)
  if (r.ok) {
    assert.ok(!('future_field' in r.board) && !('future_score' in r.board.themes[0]))
  }
})

check('reading helpers: a source counts once under its least favourable stance; dates never gain a day', () => {
  const theme = { views: [
    { source_id: 'a', stance: 'supports' }, { source_id: 'a', stance: 'challenges' }, { source_id: 'b', stance: 'supports' },
    { source_id: 'c', stance: 'mixed' }, { source_id: 'c', stance: 'supports' }, { source_id: 'd', stance: 'supports' },
    { source_id: 'e', stance: 'related' }, { source_id: 'b', stance: 'related' },
  ] } as unknown as shared.InvestorTheme
  const kinds = [{ source_id: 'a', kind: 'asset_manager' }, { source_id: 'b', kind: 'sell_side' }, { source_id: 'c', kind: 'venture_capital' }, { source_id: 'd', kind: 'industry_participant' }, { source_id: 'e', kind: 'sell_side' }] as const
  assert.deepEqual(shared.themeTally(theme, kinds), {
    sources: 5, votes: 3, supports: 2, challenges: 1, mixed: 0, related: 1, apart: { venture_capital: { supports: 0, mixed: 1, challenges: 0 } }, cannotLift: ['industry_participant'],
  }, 'a venture firm is counted beside the votes, a related view nowhere, and a vote always outranks a related view of the same source')
  assert.deepEqual(shared.themeTally(theme, []), { sources: 5, votes: 4, supports: 2, challenges: 1, mixed: 1, related: 1, apart: {}, cannotLift: [] }, 'an unknown source is never silently kept apart')
  assert.equal(shared.formatLooseDate('2026-12-08'), '8 Dec 2026')
  assert.equal(shared.formatLooseDate('2026-12'), 'Dec 2026')
  assert.equal(shared.formatLooseDate('2026'), '2026')
  assert.equal(shared.formatLooseDate('2026-13'), '2026-13', 'an impossible month is shown as written, never guessed')
  assert.equal(shared.formatLooseDate('soon'), 'soon')
  assert.deepEqual(shared.SOURCE_KINDS.filter((k) => !shared.countsTowardLabel(k)), ['industry_participant', 'venture_capital'])
  assert.equal(shared.SOURCE_KIND_LABEL.venture_capital, 'Venture capital')
})

check('the trusted list parser keeps good rows and drops damaged ones', () => {
  const registry = readJson('frameworks/screener/theme_sources.json')
  for (const list of [registry, readJson('frameworks/commodity/theme_sources.json')]) {
    const rows = shared.parseTrustedSources(list)
    assert.equal(rows.length, list.sources.length, 'every row of a real trusted list must be readable')
    assert.ok(rows.every((r) => r.where_to_look.every((u) => u.startsWith('https://'))))
  }
  const damaged = shared.parseTrustedSources({ sources: [
    registry.sources[0], { ...registry.sources[1], kind: 'influencer' }, { ...registry.sources[2], source_id: 'Bad Id' },
    { ...registry.sources[3], where_to_look: ['javascript:alert(1)', 'https://example.com/ok'] }, 'nonsense', null,
  ] })
  assert.deepEqual(damaged.map((r) => r.source_id), [registry.sources[0].source_id, registry.sources[3].source_id])
  assert.deepEqual(damaged[1].where_to_look, ['https://example.com/ok'], 'a non-https link is dropped from a kept row')
  assert.deepEqual(shared.parseTrustedSources(null), [])
  assert.deepEqual(shared.parseTrustedSources({ sources: 'x' }), [])
})

// ---- 5. the reader ----
function fakeSwarm(extra: Partial<SwarmManifest['themeBoard']> = {}): SwarmManifest {
  return { id: 'tb', commandNs: 'tb', themeBoard: { path: 'store/themes/board.json', sources: 'frameworks/tb/list.json', command: 'themes', ...extra } } as SwarmManifest
}
// board: undefined => no board file. registry: omitted => the real trusted list; null => no list file.
function repoWith(board: unknown | undefined, registry: unknown | null = readJson('frameworks/screener/theme_sources.json')): string {
  const root = tmp('themeboard-reader-')
  fs.mkdirSync(path.join(root, 'store', 'themes'), { recursive: true })
  fs.mkdirSync(path.join(root, 'frameworks', 'tb'), { recursive: true })
  if (board !== undefined) fs.writeFileSync(path.join(root, 'store', 'themes', 'board.json'), typeof board === 'string' ? board : JSON.stringify(board))
  if (registry !== null) fs.writeFileSync(path.join(root, 'frameworks', 'tb', 'list.json'), JSON.stringify(registry))
  return root
}

check('reader: a published valid board is served whole, with the trusted list and the refresh command', () => {
  const read = readThemeBoard(fakeSwarm(), repoWith(fixture()))
  assert.ok(read && read.state === 'ok')
  if (read?.state !== 'ok') return
  assert.deepEqual(read.board, fixture())
  assert.equal(read.trusted.length, readJson('frameworks/screener/theme_sources.json').sources.length)
  assert.equal(read.refresh_command, '/tb:themes')
})

check('reader: no board yet → "missing" (never a fixture, never an error)', () => {
  assert.deepEqual(readThemeBoard(fakeSwarm(), repoWith(undefined)), { state: 'missing', refresh_command: '/tb:themes' })
  assert.deepEqual(readThemeBoard(fakeSwarm({ command: undefined }), repoWith(undefined)), { state: 'missing', refresh_command: null })
})

check('reader: a broken or off-contract board → "invalid" with reasons, and nothing of it is served', () => {
  const notJson = readThemeBoard(fakeSwarm(), repoWith('{ "schema_version": '))
  assert.ok(notJson?.state === 'invalid' && /not valid JSON/.test(notJson.errors[0]))
  const damaged = fixture()
  damaged.themes[0].views[0].source_id = 'ghost-source'
  const offContract = readThemeBoard(fakeSwarm(), repoWith(damaged))
  assert.ok(offContract?.state === 'invalid' && offContract.errors.some((e) => /ghost-source/.test(e)))
  assert.ok(!('board' in (offContract as object)), 'an invalid board must not be served alongside its errors')
  const directory = repoWith(undefined)
  fs.mkdirSync(path.join(directory, 'store', 'themes', 'board.json'))
  assert.ok(readThemeBoard(fakeSwarm(), directory)?.state === 'invalid')
})

check('reader: a missing or unreadable trusted list does not take the board down', () => {
  const noList = readThemeBoard(fakeSwarm(), repoWith(fixture(), null))
  assert.ok(noList?.state === 'ok' && noList.trusted.length === 0)
  const brokenList = readThemeBoard(fakeSwarm(), repoWith(fixture(), { sources: 'not a list' }))
  assert.ok(brokenList?.state === 'ok' && brokenList.trusted.length === 0)
  const noDecl = readThemeBoard(fakeSwarm({ sources: undefined }), repoWith(fixture()))
  assert.ok(noDecl?.state === 'ok' && noDecl.trusted.length === 0)
})

check('reader: a board file that links out of its store folder is refused', () => {
  const root = repoWith(undefined)
  const outside = path.join(tmp('themeboard-outside-'), 'board.json')
  fs.writeFileSync(outside, JSON.stringify(fixture()))
  fs.symlinkSync(outside, path.join(root, 'store', 'themes', 'board.json'))
  const read = readThemeBoard(fakeSwarm(), root)
  assert.ok(read?.state === 'invalid' && /outside its store folder/.test(read.errors[0]), JSON.stringify(read).slice(0, 200))
})

check('reader: a whole store folder that is a sanctioned projection still reads', () => {
  const root = tmp('themeboard-projected-')
  const external = tmp('themeboard-external-store-')
  fs.mkdirSync(path.join(external, 'themes'), { recursive: true })
  fs.writeFileSync(path.join(external, 'themes', 'board.json'), JSON.stringify(fixture()))
  fs.symlinkSync(external, path.join(root, 'store'))
  const read = readThemeBoard(fakeSwarm({ sources: undefined }), root)
  assert.ok(read?.state === 'ok', JSON.stringify(read).slice(0, 200))
})

check('reader: a republished board is picked up (the cache follows the file, not the clock)', () => {
  const root = repoWith(fixture())
  const first = readThemeBoard(fakeSwarm(), root)
  assert.ok(first?.state === 'ok' && first.board.themes.length === fixture().themes.length)
  assert.equal(readThemeBoard(fakeSwarm(), root), first, 'an unchanged file is answered from the cache')
  const smaller = fixture()
  smaller.themes = smaller.themes.slice(0, 1)
  const file = path.join(root, 'store', 'themes', 'board.json')
  fs.writeFileSync(file, JSON.stringify(smaller))
  fs.utimesSync(file, new Date(), new Date(Date.now() + 5000))
  const second = readThemeBoard(fakeSwarm(), root)
  assert.ok(second?.state === 'ok' && second.board.themes.length === 1)
  fs.rmSync(file)
  assert.equal(readThemeBoard(fakeSwarm(), root)?.state, 'missing', 'a removed board is missing, not the cached copy')
})

for (const d of tmpdirs) fs.rmSync(d, { recursive: true, force: true })
console.log(`\ntheme-board.test.ts: ${passed} passed`)
