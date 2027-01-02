// The themes desk's data layer (lib/themeDesk.ts), against the frozen board fixture.
// Run: npx tsx src/lib/themeDesk.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  SOURCE_KIND_GROUP_LABEL, SOURCE_STATUS_LABEL, agreementWords, boardAgeDays, boardCounts, checkThemeBoardRead, clickGlide, countingNotes, dissentOf, dissentWeight, factIsDue, foldedCount, glideBehavior, lookedAtRows, minorityViews, missedRefresh, readingOf, sourceGroups,
  sourceNames, stanceLine, viewTags, viewsBySourceKind, voteWords,
} from './themeDesk'
import {
  SOURCE_KINDS, SOURCE_STATUSES, parseThemeBoard, parseTrustedSources, themeTally, type InvestorTheme, type ThemeBoard, type ThemeDocument, type ThemeSource, type ThemeView,
} from '../../../shared/theme-board'

const repoFile = (rel: string) => JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../../../../${rel}`, import.meta.url)), 'utf8'))
const rawBoard = repoFile('frameworks/screener/fixtures/theme_board.json')
const parsedFixture = parseThemeBoard(rawBoard)
assert.ok(parsedFixture.ok, 'the frozen fixture meets the contract')
const board: ThemeBoard = parsedFixture.board
const trusted = parseTrustedSources(repoFile('frameworks/screener/theme_sources.json'))
assert.ok(trusted.length >= board.sources.length)

// ---- the browser re-checks what the engine sent ----
{
  assert.equal(checkThemeBoardRead(null).state, 'invalid')
  assert.equal(checkThemeBoardRead('board').state, 'invalid')
  assert.equal(checkThemeBoardRead([]).state, 'invalid')
  assert.deepEqual(checkThemeBoardRead({ state: 'missing', refresh_command: '/x:themes' }), { state: 'missing', refresh_command: '/x:themes' })
  assert.deepEqual(checkThemeBoardRead({ state: 'missing', refresh_command: 7 }), { state: 'missing', refresh_command: null })

  const refused = checkThemeBoardRead({ state: 'invalid', errors: ['a', 3, 'b', ...Array.from({ length: 60 }, (_, i) => `e${i}`)], refresh_command: null })
  assert.equal(refused.state, 'invalid')
  assert.ok(refused.state === 'invalid' && refused.errors.length === 40 && refused.errors[0] === 'a' && refused.errors[1] === 'b', 'only text reasons are kept, and at most 40')
  const bare = checkThemeBoardRead({ state: 'invalid' })
  assert.ok(bare.state === 'invalid' && bare.errors.length === 1, 'a refusal with no reasons still says something')

  const ok = checkThemeBoardRead({ state: 'ok', board: rawBoard, trusted, refresh_command: '/x:themes' })
  assert.ok(ok.state === 'ok' && ok.board.themes.length === board.themes.length && ok.trusted.length === trusted.length && ok.refresh_command === '/x:themes')
  const noList = checkThemeBoardRead({ state: 'ok', board: rawBoard, trusted: 'nope', refresh_command: null })
  assert.ok(noList.state === 'ok' && noList.trusted.length === 0, 'a missing trusted list never blocks the board')

  // A board from a server that speaks a different contract must read as refused — never as blank fields.
  const skewed = checkThemeBoardRead({ state: 'ok', board: { ...rawBoard, schema_version: 'theme-board/v2' }, trusted, refresh_command: null })
  assert.ok(skewed.state === 'invalid' && skewed.errors.length > 0)
  const damaged = structuredClone(rawBoard)
  damaged.themes[0].views[0].source_id = 'not-a-source'
  assert.equal(checkThemeBoardRead({ state: 'ok', board: damaged, trusted, refresh_command: null }).state, 'invalid', 'a view that cites an unknown source refuses the whole board')
  assert.equal(checkThemeBoardRead({ state: 'ok' }).state, 'invalid')
  assert.equal(checkThemeBoardRead({ state: 'something-new', board: rawBoard }).state, 'invalid', 'an unknown state is refused, not guessed at')
}

// ---- who says what: one entry per source, grouped by kind, dissent first ----
for (const theme of board.themes) {
  const groups = viewsBySourceKind(theme, board.sources)
  const tally = themeTally(theme, board.sources)
  const all = groups.flatMap((g) => g.sources)
  assert.equal(all.length, tally.sources, `${theme.theme_id}: every source appears exactly once`)
  assert.equal(new Set(all.map((s) => s.source.source_id)).size, all.length)
  assert.equal(all.reduce((n, s) => n + s.views.length, 0), theme.views.length, `${theme.theme_id}: no view is dropped`)
  const counted = groups.filter((g) => g.counted)
  assert.equal(counted.reduce((n, g) => n + g.supports, 0), tally.supports)
  assert.equal(counted.reduce((n, g) => n + g.challenges, 0), tally.challenges)
  assert.equal(counted.reduce((n, g) => n + g.mixed, 0), tally.mixed)
  assert.equal(groups.reduce((n, g) => n + g.related, 0), tally.related)
  const kindOrder = groups.map((g) => SOURCE_KINDS.indexOf(g.kind))
  assert.deepEqual(kindOrder, [...kindOrder].sort((x, y) => x - y), 'groups follow the fixed kind order')
  for (const g of groups) {
    assert.equal(g.label, SOURCE_KIND_GROUP_LABEL[g.kind])
    assert.equal(g.countsTowardLabel, g.kind !== 'venture_capital')
    assert.ok(g.sources.every((s) => s.source.kind === g.kind))
    const rank = { related: 0, supports: 1, mixed: 2, challenges: 3 } as const
    const ranks = g.sources.map((s) => rank[s.stance])
    assert.deepEqual(ranks, [...ranks].sort((x, y) => y - x), 'inside a group, sources that disagree come first')
    for (const s of g.sources) for (const v of s.views) assert.ok(v.doc && v.doc.doc_id === v.view.doc_id, 'each view carries its document')
  }
}

// A hand-built case: order, the least favourable stance, and venture capital kept apart.
{
  const doc = (id: string) => ({ doc_id: id, title: id, url: 'https://example.test/x', published: '2026-12', retrieved: '2026-12-28', access: 'primary' as const })
  const sources: ThemeSource[] = [
    { source_id: 'am-1', name: 'Manager One', kind: 'asset_manager', status: 'read', documents: [doc('d1')] },
    { source_id: 'am-2', name: 'Manager Two', kind: 'asset_manager', status: 'read', documents: [doc('d2')] },
    { source_id: 'am-3', name: 'Manager Three', kind: 'asset_manager', status: 'read', documents: [doc('d3')] },
    { source_id: 'vc-1', name: 'Venture One', kind: 'venture_capital', status: 'read', documents: [doc('d4')] },
    { source_id: 'bank-1', name: 'Bank One', kind: 'sell_side', status: 'read', documents: [doc('d5')] },
  ]
  const view = (source_id: string, doc_id: string, stance: ThemeView['stance']) => ({ source_id, doc_id, stance, claim: `${source_id} ${stance}` })
  const theme: Pick<InvestorTheme, 'views'> = { views: [
    view('am-1', 'd1', 'supports'), view('vc-1', 'd4', 'challenges'), view('am-2', 'd2', 'mixed'),
    view('am-3', 'd3', 'supports'), view('am-1', 'd1', 'challenges'), view('bank-1', 'd5', 'supports'), view('ghost', 'd9', 'supports'),
    view('bank-1', 'd5', 'related'),
  ] }
  const groups = viewsBySourceKind(theme, sources)
  assert.deepEqual(groups.map((g) => g.kind), ['asset_manager', 'sell_side', 'venture_capital'])
  assert.deepEqual(groups[0].sources.map((s) => [s.source.source_id, s.stance, s.views.length]), [['am-1', 'challenges', 2], ['am-2', 'mixed', 1], ['am-3', 'supports', 1]],
    'a source with a supporting and a disagreeing view is listed as disagreeing, first in its group')
  assert.deepEqual([groups[0].supports, groups[0].challenges, groups[0].mixed], [1, 1, 1])
  assert.deepEqual(groups.map((g) => [g.countsTowardLabel, g.counted]), [[true, true], [true, true], [false, false]])
  assert.deepEqual([groups[1].supports, groups[1].related], [1, 0], 'a source that votes is not also listed as related')
  const tally = themeTally({ views: theme.views.filter((v) => v.source_id !== 'ghost') }, sources)
  assert.equal(voteWords(tally), '4 votes, 5 sources', 'the venture firm is on the page and is no vote')
  assert.equal(voteWords({ votes: 1, sources: 1 }), '1 source')
  assert.equal(countingNotes(tally), 'Venture capital firms are not counted.')
  assert.equal(groups.flatMap((g) => g.sources).length, 5, 'a view from a source the board does not carry is left out')
  assert.equal(stanceLine(groups[0]), '1 agrees · 1 in two minds · 1 disagrees', 'in the order of the agreement bar')
  assert.equal(agreementWords({ supports: 21, challenges: 3, mixed: 7 }), '21 agree, 7 in two minds, 3 disagree')
  assert.equal(agreementWords({ supports: 0, challenges: 0, mixed: 0 }), '')
  assert.equal(stanceLine({ supports: 12, challenges: 0, mixed: 0 }), '12 agree')
  assert.equal(stanceLine({ supports: 2, challenges: 0, mixed: 0, related: 3 }), '2 agree · 3 related')
  assert.equal(stanceLine({ supports: 0, challenges: 2, mixed: 0 }), '2 disagree')
  assert.equal(stanceLine({ supports: 0, challenges: 0, mixed: 0 }), '')
  assert.deepEqual(sourceNames(['bank-1', 'ghost', 'am-2'], sources), ['Bank One', 'Manager Two'])
}

// ---- a click-initiated move glides for a pointer, and lands at once for the keyboard or reduced motion ----
{
  assert.equal(glideBehavior(1, false), 'smooth', 'a mouse or touch click glides')
  assert.equal(glideBehavior(2, false), 'smooth', 'so does the second click of a double click')
  assert.equal(glideBehavior(0, false), 'auto', 'Enter or Space on the control lands at once')
  assert.equal(glideBehavior(1, true), 'auto', 'reduced motion lands at once')
  assert.equal(glideBehavior(0, true), 'auto')
  assert.equal(clickGlide({ detail: 1 }), 'smooth', 'with no window to ask (this test), motion is not reduced')
  assert.equal(clickGlide({ detail: 0 }), 'auto')
}

// ---- the sources view: the trusted list joined to what the board read ----
{
  const groups = sourceGroups(board, trusted)
  const rows = groups.flatMap((g) => g.rows)
  const counts = boardCounts(groups)
  assert.equal(rows.length, trusted.length, 'every trusted source is listed once')
  assert.equal(new Set(rows.map((r) => r.source_id)).size, rows.length)
  assert.equal(counts.listed, trusted.length)
  assert.equal(counts.read, board.sources.filter((s) => s.status === 'read').length)
  assert.equal(counts.paywalled, board.sources.filter((s) => s.status === 'paywalled').length)
  assert.ok(counts.paywalled >= 1, 'the fixture keeps a paywalled source, listed and marked')
  assert.equal(counts.notOnBoard, trusted.length - board.sources.length, 'a trusted source the board has no row for is "not read yet", never "read"')
  assert.equal(counts.read + counts.gated + counts.paywalled + counts.noRecentOutlook + counts.unreachable + counts.notOnBoard, counts.listed, 'the counts add up to the list')
  assert.equal(groups.reduce((n, g) => n + g.read, 0), counts.read)
  const kindOrder = groups.map((g) => SOURCE_KINDS.indexOf(g.kind))
  assert.deepEqual(kindOrder, [...kindOrder].sort((x, y) => x - y))
  assert.equal(groups.at(-1)?.kind, 'venture_capital', 'venture capital is its own group, last')

  assert.equal(counts.pressOnly, board.sources.filter((s) => s.status === 'read' && s.documents.every((d) => d.access === 'secondary')).length)
  assert.ok(counts.pressOnly > 0 && counts.readInPart === 0, 'a source known only from a press report is counted apart; an older board records no partial reads')

  const paywalled = rows.find((r) => r.status === 'paywalled')!
  assert.equal(paywalled.themes, 0, 'a paywalled source is never quoted')
  assert.equal(paywalled.documents.length, 0)
  for (const r of rows.filter((x) => x.status === 'read')) {
    const expected = board.themes.filter((t) => t.views.some((v) => v.source_id === r.source_id)).length
    assert.equal(r.themes, expected, `${r.source_id}: theme count`)
    assert.ok(r.why_trusted, 'a listed source carries the reason it is trusted')
  }
  for (const status of [...SOURCE_STATUSES, 'not_on_board'] as const) assert.ok(SOURCE_STATUS_LABEL[status])

  // A source the board cites that the list does not carry is shown, not hidden.
  const shortList = trusted.filter((t) => t.source_id !== board.sources[0].source_id)
  const without = sourceGroups(board, shortList).flatMap((g) => g.rows)
  const stray = without.find((r) => r.source_id === board.sources[0].source_id)
  assert.ok(stray && stray.why_trusted === null && stray.free_access === null && stray.status === board.sources[0].status)
  assert.equal(without.length, trusted.length)
  assert.equal(boardCounts(sourceGroups(board, [])).listed, board.sources.length, 'with no trusted list the board\'s own sources are still listed')
}

// ---- the fold in "who says what" can only tuck away agreement ----
{
  const stances = (challenges: number, mixed: number, supports: number) => [
    ...Array.from({ length: challenges }, () => ({ stance: 'challenges' as const })),
    ...Array.from({ length: mixed }, () => ({ stance: 'mixed' as const })),
    ...Array.from({ length: supports }, () => ({ stance: 'supports' as const })),
  ]
  assert.equal(foldedCount(stances(0, 0, 9), 4), 4, 'all agree: the fold keeps its ordinary four')
  assert.equal(foldedCount(stances(1, 1, 7), 4), 4, 'two dissenters and two who agree')
  assert.equal(foldedCount(stances(2, 4, 3), 4), 6, 'six dissenters: every one stays on screen, only agreement is folded')
  assert.equal(foldedCount(stances(3, 4, 0), 4), 7, 'nothing but dissent: nothing is left to fold')
  assert.equal(foldedCount(stances(1, 0, 1), 4), 4, 'a short group is never folded (the caller compares against its length)')
  // The groups come dissent-first, so "the first N" really is every dissenter: hold the ordering this relies on.
  for (const theme of board.themes) for (const group of viewsBySourceKind(theme, board.sources)) {
    const keep = foldedCount(group.sources, 4)
    assert.ok(group.sources.slice(keep).every((s) => s.stance === 'supports' || s.stance === 'related'), `${theme.theme_id} / ${group.kind}: a dissenting source would be folded away`)
  }
}

// ---- how old the board is ----
assert.equal(boardAgeDays('2026-12-28', Date.parse('2026-12-28T09:00:00Z')), 0)
assert.equal(boardAgeDays('2026-12-28', Date.parse('2027-01-12T00:00:00Z')), 15)
assert.equal(boardAgeDays('2026-12-28', Date.parse('2026-12-20T00:00:00Z')), 0, 'a board dated ahead of the clock is not "minus" days old')
assert.equal(boardAgeDays('not a date'), null)

// ---- how much was read, what to know about a view, and whether the refresh ran ----
{
  const doc = (more: Partial<ThemeDocument>): ThemeDocument => ({ doc_id: 'd', title: 'd', url: 'https://example.test/x', published: '2026-12-01', retrieved: '2026-12-28', access: 'primary', ...more })
  assert.equal(readingOf([doc({})]), 'full', 'a board from before coverage was recorded')
  assert.equal(readingOf([doc({ coverage: 'part', coverage_note: 'p. 1' }), doc({ coverage: 'full' })]), 'full')
  assert.equal(readingOf([doc({ coverage: 'part', coverage_note: 'p. 1' }), doc({ access: 'secondary', via: 'A paper' })]), 'part')
  assert.equal(readingOf([doc({ access: 'secondary', via: 'A paper' }), doc({ gate: 'terms' })]), 'press', 'a page behind a gate was not read')

  const fact = { fact_id: 'fed', label: 'Fed policy rate', value: '4%', as_of: '2026-12-09', change: 'Fed rate rise', source_name: 'Fed', url: 'https://example.test/f', checked: '2026-12-28', next_event: '2027-01-27', themes: ['t'] }
  const at = { as_of: '2026-12-28', facts: [fact] }
  const view = (more: Partial<ThemeView>): ThemeView => ({ source_id: 's', doc_id: 'd', stance: 'supports', claim: 'c', ...more })
  const words = (v: Partial<ThemeView>, d: Partial<ThemeDocument>, theme = 't') => viewTags(view(v), doc(d), at, theme).map((t) => t.text)
  assert.deepEqual(words({ said_as: 'forecast', horizon: 'window' }, { published: '2026-12-10' }), [])
  assert.deepEqual(words({}, {}), ['Before the Fed rate rise'])
  assert.deepEqual(words({}, {}, 'another'), [], 'a fact marks only the themes that rest on it')
  assert.deepEqual(words({}, { published: '2026-12' }), [], 'a month alone is not known to be before the 9th')
  assert.deepEqual(words({}, { published: '2026-06-28' }), ['Before the Fed rate rise'], '183 days old is still fresh')
  assert.deepEqual(words({}, { published: '2026-06-27' }), ['Before the Fed rate rise', 'Over six months old'])
  assert.deepEqual(words({}, { published: '2026-06' }), ['Before the Fed rate rise', 'Over six months old'], 'a month is as old as its first day, as in the publish check')
  assert.deepEqual(words({ said_as: 'risk', horizon: 'longer', speaks_for_source: false }, { published: '2026-12-10', coverage: 'part', coverage_note: 'p. 1' }), ['A risk, not a forecast', 'Beyond 12 months', 'Own view, not the firm’s', 'Read in part'])

  const clock = (day: string) => Date.parse(`${day}T09:00:00Z`)
  assert.equal(factIsDue(fact, clock('2027-01-27')), false)
  assert.equal(factIsDue(fact, clock('2027-01-28')), true, 'the day after the next event, the value may have changed')
  const refresh = { last_run: '2026-12-28', next_run: '2027-01-04', last_search: '2026-12-28' }
  assert.equal(missedRefresh(refresh, clock('2027-01-05')), null, 'a run has a day to land')
  assert.equal(missedRefresh(refresh, clock('2027-01-06')), '2027-01-04')
  assert.equal(missedRefresh(undefined), null)
  assert.deepEqual(lookedAtRows({ sources: [{ name: 'A', checked: '2026-12-28', outcome: 'gated', reason: 'Asks first.' }, { name: 'B', url: 'https://b.test', checked: '2026-12-28', outcome: 'same_house', reason: 'Owned by A.' }] }), [
    { id: 'A', name: 'A', state: 'gated', reason: 'Asks first.', last_try: '2026-12-28' }, { id: 'B', name: 'B', url: 'https://b.test', state: 'not_used', reason: 'Owned by A.', last_try: '2026-12-28' },
  ])
}

// ---- what a few say, never shown as what most say ----
{
  const doc: ThemeDocument = { doc_id: 'd', title: 'd', url: 'https://example.test/x', published: '2026-12-01', retrieved: '2026-12-28', access: 'primary' }
  const source = (source_id: string, kind: ThemeBoard['sources'][number]['kind'] = 'sell_side'): ThemeBoard['sources'][number] => ({ ...board.sources[0], source_id, name: source_id, kind, documents: [doc] })
  const sources = [source('yes'), source('also'), source('no'), source('risky'), source('fund', 'venture_capital')]
  const view = (source_id: string, stance: ThemeView['stance'], more: Partial<ThemeView> = {}): ThemeView => ({ source_id, doc_id: 'd', stance, claim: `${source_id} ${stance}`, ...more })
  const themed = (views: ThemeView[]) => ({ ...board.themes[0], theme_id: 't', views })
  const ids = (list: { source: { source_id: string }; views: { view: ThemeView }[] }[]) => list.map((e) => [e.source.source_id, ...e.views.map(({ view: v }) => v.claim)])

  // One dissenter of three votes, with the words of the dissent alone; a venture firm's is told apart; a risk is no vote.
  const views = [view('yes', 'supports'), view('also', 'supports'), view('no', 'supports', { claim: 'no, beside it' }), view('no', 'challenges'), view('risky', 'related', { said_as: 'risk' }), view('fund', 'challenges')]
  const theme = themed(views); const tally = themeTally(theme, sources); const found = dissentOf(theme, sources)!
  assert.deepEqual([ids(found.disagree), ids(found.notCounted), ids(found.risks)], [[['no', 'no challenges']], [['fund', 'fund challenges']], [['risky', 'risky related']]])
  assert.equal(found.disagree.length, tally.challenges, 'as many as the label counts')
  assert.equal(dissentWeight(tally), 'Minority view')
  assert.equal(dissentOf(themed([view('yes', 'supports'), view('also', 'mixed')]), sources), null, 'nobody disagrees and no risk is named: nothing is shown')

  // Where most disagree it is no minority, and the board-wide list leaves it out. The risk in it stays.
  const against = themed([view('yes', 'supports'), view('no', 'challenges'), view('also', 'challenges'), view('risky', 'related', { said_as: 'risk' })])
  assert.equal(dissentWeight(themeTally(against, sources)), 'More than agree'); assert.equal(dissentWeight({ supports: 2, challenges: 2 }), 'As many as agree')
  const all = (themes: ThemeBoard['themes'], claims: { claim: string; sources: string[] }[] = []) => {
    const at = { themes, sources, watch: { sources: [], retired: [], claims: claims.map((c) => ({ ...c, first_seen: '2026-12-28', checked: '2026-12-28', missing: 'One house says it.' })) } }
    return minorityViews(at, new Map(themes.map((t) => [t.theme_id, themeTally(t, sources)])))
  }
  assert.deepEqual(all([against])!.themes.map(({ dissent }) => [ids(dissent.disagree), ids(dissent.risks)]), [[[], [['risky', 'risky related']]]])
  assert.equal(all([themed([view('yes', 'supports'), view('no', 'challenges'), view('also', 'challenges')])]), null)
  // A claim of one or two houses is their own warning. With three it is a theme in the making, listed under the sources.
  assert.deepEqual(all([], [{ claim: 'one', sources: ['a'] }, { claim: 'two', sources: ['a', 'b'] }, { claim: 'three', sources: ['a', 'b', 'c'] }])!.claims.map((c) => c.claim), ['one', 'two'])
  assert.equal(all([]), null)
}

console.log('themeDesk: ok')
