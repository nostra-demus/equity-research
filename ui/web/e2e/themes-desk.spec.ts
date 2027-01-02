import { expect, test, type BrowserContext } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CONSENSUS_LABEL, CONSENSUS_MEANING, parseThemeBoard, parseTrustedSources, themeTally, type ConsensusLabel, type ThemeBoard, type ThemeTally } from '../../shared/theme-board'

// The themes desk in a real browser, against the frozen board fixture. No engine and no network: the
// board API is answered here, and nothing on the desk can start a run.

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const readJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf8'))
const rawBoard = readJson('frameworks/screener/fixtures/theme_board.json')
const parsed = parseThemeBoard(rawBoard)
if (!parsed.ok) throw new Error(`fixture board is invalid: ${parsed.errors.join('; ')}`)
const board: ThemeBoard = parsed.board
const trusted = parseTrustedSources(readJson('frameworks/screener/theme_sources.json'))
const okRead = { state: 'ok', board: rawBoard, trusted, refresh_command: '/screener:themes' }

type Answer = { status?: number; json: unknown }
async function serveBoard(context: BrowserContext, answer: () => Answer) {
  await context.route('**/api/swarm/theme-board?*', (route) => {
    const a = answer()
    return route.fulfill({ status: a.status ?? 200, json: a.json })
  })
}

test('themes in the left bar, one theme at a time, with gainers, losers, named companies and sources', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')

  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar.getByRole('heading', { name: 'Investor themes' })).toBeVisible()
  const read = board.sources.filter((s) => s.status === 'read').length
  await expect(bar.getByText(`${read} of ${trusted.length} sources read`, { exact: false })).toBeVisible()
  const items = bar.getByRole('listitem')
  await expect(items).toHaveCount(board.themes.length)

  // It opens on the first theme.
  const first = board.themes[0]
  const reader = page.getByRole('article')
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(first.title)
  await expect(items.first().getByRole('button')).toHaveAttribute('aria-current', 'page')
  await expect(reader.getByText(first.summary)).toBeVisible()

  // The second theme, picked from the left bar.
  const second = board.themes[1]
  await bar.getByRole('button', { name: new RegExp(second.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(second.title)
  const tally = themeTally(second, board.sources)
  // The top of a theme is two cards and no more: how widely held, and where it sits on the hype cycle.
  await expect(reader.locator('.treader__facts dt')).toHaveText(['How widely held', 'On the hype cycle'])

  // Who gains and who loses, as a map: losers left of the centre line and gainers right of it, every
  // industry the board names drawn once, inference said plainly.
  const map = reader.locator('#treader-sectors .smap')
  await expect(map.getByRole('heading', { name: /Likely to gain/ })).toBeVisible()
  await expect(map.getByRole('heading', { name: /Likely to lose/ })).toBeVisible()
  await expect(map.locator('.smap__side--gain .smap__item')).toHaveCount(second.sectors.filter((r) => r.side === 'beneficiary').length)
  await expect(map.locator('.smap__side--lose .smap__item')).toHaveCount(second.sectors.filter((r) => r.side === 'harmed').length)
  const inferred = second.sectors.filter((r) => r.basis === 'inference').length
  await expect(map.locator('.treader__inference')).toHaveCount(inferred)
  await expect(map.locator('.smap__lane')).toHaveCount(new Set(second.sectors.map((r) => r.sector)).size)

  // Companies: only the ones the sources name, each filed under a sector.
  const companies = reader.locator('#treader-companies')
  if (second.companies.length) {
    // The Sector column says in its own heading that the filing is ours, not a source's.
    await expect(companies.getByRole('columnheader')).toHaveText(['Company', 'Sector Our filing', 'Side', 'Why the source names it', 'Named by'])
    await expect(companies.getByRole('columnheader', { name: /Sector/ })).toHaveAttribute('title', /not the source’s words/)
    await expect(companies.locator('tbody tr')).toHaveCount(second.companies.length)
    await expect(companies.getByText(second.companies[0].name, { exact: true })).toBeVisible()
    await expect(companies.locator('tbody tr').first().locator('.treader__cosectorname')).toHaveText(second.companies[0].sector!)
  } else {
    await expect(companies.getByText('None of the sources read names a company', { exact: false })).toBeVisible()
  }
  await expect(companies.getByRole('button', { name: /Open research/ })).toHaveCount(0) // nothing in the research pool here

  // Who says what: every source is reachable, each with a link to its document.
  const views = reader.locator('#treader-views')
  for (const more of await views.getByRole('button', { name: /^Show all \d+ sources$/ }).all()) await more.click()
  await expect(views.locator('.treader__source')).toHaveCount(tally.sources)
  const link = views.locator('.treader__doc a').first()
  await expect(link).toHaveAttribute('href', /^https:\/\//)
  await expect(link).toHaveAttribute('target', '_blank')
  if (tally.challenges) {
    await views.getByRole('button', { name: /^Disagree/ }).click()
    await expect(views.locator('.treader__source')).toHaveCount(tally.challenges)
    await views.getByRole('button', { name: /^Everyone/ }).click()
  }
  // Venture capital is its own group. What that does to the label is the heading's tooltip, never a box.
  if (tally.apart.venture_capital) await expect(views.getByRole('heading', { name: /^Venture capital firms/ })).toHaveAttribute('title', 'Venture capital firms are not counted.')

  // No paragraph on the page explains how to read it (DESIGN.md §12): a section goes from its heading
  // straight to its content, and the footer is the one line that says what the page is.
  await expect(reader.locator('.treader__lede, .treader__note, .hype__rule')).toHaveCount(0)
  for (const gone of ['Sectors and their industries', 'Only companies a source named', 'Each source’s own claim', 'invest in private companies', 'No source names these sectors']) {
    await expect(reader.getByText(gone, { exact: false })).toHaveCount(0)
  }
  await expect(reader.locator('#treader-sectors > h3 + .smap')).toHaveCount(1)
  await expect(reader.locator('#treader-views > h3 + .treader__filters')).toHaveCount(1)
  await expect(reader.locator('.treader__foot')).toContainText('not our forecast and not a recommendation')

  // The page has these sections and no others. The board still records what would change a theme, but
  // that section was taken off the page at the owner's request.
  await expect(reader.getByRole('navigation', { name: 'Sections of this theme' }).getByRole('button'))
    .toHaveText(['What is changing', 'Who gains, who loses', 'Companies named', 'Who says what', 'Hype cycle'])
  await expect(reader.getByRole('heading', { name: 'What would change it' })).toHaveCount(0)
  expect(second.what_would_change_it.length).toBeGreaterThan(0)
  await expect(reader.getByText(second.what_would_change_it[0].trigger)).toHaveCount(0)

  // One theme to the next from the bottom of the page.
  const third = board.themes[2]
  await reader.locator('.treader__pager').getByRole('button', { name: new RegExp(third.title.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(third.title)

  // The old tabs are gone from this screen.
  for (const name of ['Events', 'Long', 'Short', 'Chain', 'Idea archives', 'Portfolio', 'Watchlist', 'Universe']) {
    await expect(page.getByRole('tab', { name, exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }

  // The choice survives a reload.
  await page.reload()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(third.title)
})

test('the agreement label follows the balance of views, with a bar of the same counts beside it', async ({ page, context }) => {
  // The fixture re-cut so one board carries all four labels. The screen shows the label the board carries
  // (the publish gate derives it); what is held here is that each label has its own word and that the bar
  // beside it is drawn from the same sources the page counts.
  const cut = structuredClone(rawBoard)
  const soften = (theme: { views: { stance: string }[] }, n: number) => theme.views.filter((v) => v.stance === 'supports').slice(0, n).forEach((v) => { v.stance = 'mixed' })
  const agreed = structuredClone(cut.themes[1])
  Object.assign(agreed, { theme_id: `${agreed.theme_id}-as-published`, title: `${agreed.title} (as published)` })
  soften(cut.themes[0], 5)
  soften(cut.themes[1], 3)
  cut.themes = [cut.themes[0], cut.themes[1], agreed, cut.themes[2]]
  const labels: ConsensusLabel[] = ['contested', 'majority', 'consensus', 'emerging']
  cut.themes.forEach((t: { consensus: string }, i: number) => { t.consensus = labels[i] })
  const recut = parseThemeBoard(cut)
  if (!recut.ok) throw new Error(`the re-cut board is invalid: ${recut.errors.join('; ')}`)
  await serveBoard(context, () => ({ json: { ...okRead, board: cut } }))
  await page.goto('/e2e/themes.html')

  const words = (t: ThemeTally) => [
    t.supports ? `${t.supports} ${t.supports === 1 ? 'agrees' : 'agree'}` : '',
    t.mixed ? `${t.mixed} in two minds` : '',
    t.challenges ? `${t.challenges} ${t.challenges === 1 ? 'disagrees' : 'disagree'}` : '',
  ].filter(Boolean).join(', ')
  const items = page.getByRole('navigation', { name: 'Investor themes' }).getByRole('listitem')
  await expect(items.locator('.tdesk__label')).toHaveText(['Divided', 'Mostly agreed', 'Widely agreed', 'Early'])
  expect(new Set(Object.values(CONSENSUS_LABEL)).size).toBe(labels.length) // no two labels share a word
  const reader = page.getByRole('article')
  for (const [i, theme] of recut.board.themes.entries()) {
    const tally = themeTally(theme, recut.board.sources)
    const parts = (['supports', 'mixed', 'challenges'] as const).filter((k) => tally[k] > 0)

    // The left bar: one bar per theme, always agree, then in two minds, then disagree.
    const mini = items.nth(i).locator('.agree--mini')
    await expect(mini).toHaveAttribute('aria-label', words(tally))
    await expect(mini.locator('.agree__part')).toHaveCount(parts.length)
    for (const [at, key] of parts.entries()) await expect(mini.locator('.agree__part').nth(at)).toHaveClass(new RegExp(`agree__part--${key}`))

    // The theme page: the same label and the same bar, the counts in words, and what the label means.
    await items.nth(i).getByRole('button').click()
    await expect(reader.getByRole('heading', { level: 2 })).toHaveText(theme.title)
    const held = reader.locator('.treader__held')
    await expect(held.locator('.tdesk__label')).toHaveText(CONSENSUS_LABEL[theme.consensus])
    await expect(held.locator('.agree--full')).toHaveAttribute('aria-label', words(tally))
    await expect(held.locator('.agree__counts > span')).toHaveText(parts.map((k) => new RegExp(`^${tally[k]} `)))
    await expect(held.locator('.tdesk__label')).toHaveAttribute('title', new RegExp(`^${CONSENSUS_MEANING[theme.consensus].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
    await expect(held).not.toContainText(CONSENSUS_MEANING[theme.consensus]) // the rule is the label's tooltip, not a sentence under it
    await expect(held.getByText('Not a probability', { exact: true })).toHaveAttribute('title', /not how likely it is to come true/)
    if (parts.length > 1) {
      const widths = await held.locator('.agree--full .agree__part').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
      const order = parts.map((k) => tally[k])
      for (let a = 0; a < order.length; a++) for (let b = 0; b < order.length; b++) if (order[a] > order[b]) expect(widths[a]).toBeGreaterThan(widths[b])
    }
  }
})

test('who disagrees stands near the top with its share of the votes, and is called a minority only where it is one', async ({ page, context }) => {
  // One theme with a single vote against, one with more against than for.
  const raw = structuredClone(rawBoard); const [few, most] = raw.themes
  for (const v of few.views) if (v.stance === 'challenges') v.stance = 'mixed'
  few.views[0].stance = 'challenges'
  for (const v of most.views) v.stance = 'challenges'
  const recut = parseThemeBoard(raw)
  if (!recut.ok) throw new Error(`the re-cut board is invalid: ${recut.errors.join('; ')}`)
  const [a, b] = recut.board.themes.map((t) => themeTally(t, recut.board.sources))
  expect([a.challenges < a.supports, b.challenges > b.supports]).toEqual([true, true])
  await serveBoard(context, () => ({ json: { ...okRead, board: raw } }))
  await page.goto('/e2e/themes.html')
  const bar = page.getByRole('navigation', { name: 'Investor themes' }); const reader = page.getByRole('article')
  const against = reader.locator('#treader-against')
  await expect(against.getByRole('heading')).toHaveText(`Who disagrees${a.challenges} of ${a.votes} votesMinority view`)
  await expect(against.getByRole('listitem').first()).toContainText(few.views[0].claim)
  await bar.getByRole('listitem').nth(1).getByRole('button').click()
  await expect(against.getByRole('heading')).toHaveText(`Who disagrees${b.challenges} of ${b.votes} votesMore than agree`)
  // The rest of a long list is under "Who says what", with that filter on.
  await against.getByRole('button', { name: `Show all ${b.challenges}` }).click()
  await expect(reader.locator('#treader-views').getByRole('button', { name: /^Disagree/ })).toHaveAttribute('aria-pressed', 'true')
  // The list of minority views has the first theme and not the second, and leads back to it.
  await bar.getByRole('button', { name: 'Minority views and risks' }).click()
  const minority = page.getByRole('region', { name: 'Minority views and risks' })
  await expect(minority.getByRole('region', { name: few.title })).toContainText(`Disagrees, ${a.challenges} of ${a.votes} votes`)
  await expect(minority.getByRole('region', { name: most.title })).toHaveCount(0)
  await minority.getByRole('button', { name: few.title }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(few.title)
})

test('a vote is told apart from context and from venture firms, and the page says what was not fully read', async ({ page, context }) => {
  // The fixture as a refresh now writes it: a claim to vote on, related views, a fact, a gate, a missed run.
  const raw = structuredClone(rawBoard)
  const theme = raw.themes[1]
  const supporters = theme.views.filter((v: { stance: string }) => v.stance === 'supports')
  const [vote, other, venture] = [...new Map(supporters.map((v: { source_id: string }) => [v.source_id, v])).values()] as { source_id: string; doc_id: string }[]
  raw.sources.find((s: { source_id: string }) => s.source_id === venture.source_id).kind = 'venture_capital'
  theme.proposition = 'Spending on this is higher in 2027 than in 2026.'
  Object.assign(other, { stance: 'related', said_as: 'risk', horizon: 'longer' })
  const doc = raw.sources.find((s: { source_id: string }) => s.source_id === vote.source_id).documents.find((d: { doc_id: string }) => d.doc_id === vote.doc_id)
  Object.assign(doc, { coverage: 'part', coverage_note: 'The first two pages.' })
  const unread = raw.sources.find((s: { status: string }) => s.status !== 'read')
  Object.assign(unread, { status: 'gated', status_note: 'Asks what kind of investor you are.', checked: '2026-12-28' })
  raw.refresh = { last_run: '2026-12-28', next_run: '2026-12-29', last_search: '2026-12-28' }
  raw.facts = [{ fact_id: 'fed', label: 'Fed policy rate', value: '3.75% to 4%', as_of: '2026-12-27', change: 'Fed rate rise', source_name: 'Federal Reserve', url: 'https://example.com/fed', checked: '2026-12-28', next_event: '2026-12-29', themes: [theme.theme_id] }]
  raw.watch = {
    sources: [{ name: 'Some House', url: 'https://example.com/s', checked: '2026-12-28', outcome: 'no_answer', reason: 'Its outlook answers none of the themes.' }],
    claims: [{ claim: 'The dollar falls in 2027.', sources: ['Some House'], first_seen: '2026-12-28', checked: '2026-12-28', missing: 'Two more houses.' }],
    retired: [],
  }
  const recut = parseThemeBoard(raw)
  if (!recut.ok) throw new Error(`the re-cut board is invalid: ${recut.errors.join('; ')}`)
  await page.clock.setFixedTime(new Date('2027-01-02T09:00:00Z'))
  await serveBoard(context, () => ({ json: { ...okRead, board: raw } }))
  await page.goto('/e2e/themes.html')
  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar.locator('.tdesk__stale')).toContainText('The refresh due 29 Dec 2026 did not run.')
  await expect(bar.locator('.tdesk__asof')).toContainText(/, \d+ not in full$/)

  const at = recut.board.themes.findIndex((t) => t.theme_id === theme.theme_id)
  const tally = themeTally(recut.board.themes[at], recut.board.sources)
  const item = bar.getByRole('listitem').nth(at)
  await expect(item.locator('.tdesk__itemmeta')).toContainText(`${tally.votes} votes, ${tally.sources} sources`)
  await item.getByRole('button').click()
  const reader = page.getByRole('article')
  await expect(reader.locator('.treader__held')).toContainText(`The claim: ${theme.proposition}`)
  await expect(reader.locator('.treader__apart')).toHaveText(/^Venture capital firms, not counted: \d+ agrees?/)
  await expect(reader.locator('.treader__latest')).toContainText('Fed policy rate: 3.75% to 4%, 27 Dec 2026')
  await expect(reader.locator('.treader__latest .treader__tag')).toHaveText('Due a check')

  // Nobody votes against it, so nothing says so. A risk that a source names is there, and is no forecast.
  await expect(reader.getByRole('heading', { name: /^Who disagrees/ })).toHaveCount(0)
  await expect(reader.locator('#treader-against li')).toHaveCount(1)
  await expect(reader.locator('#treader-against .treader__tag').first()).toHaveText('A risk, not a forecast')

  // Each filter shows exactly the sources it counts; the venture firms are in none of the vote filters.
  const views = reader.locator('#treader-views')
  for (const [name, n] of [[/^Agree/, tally.supports], [/^Related/, tally.related], [/^Venture capital firms/, tally.sources - tally.votes - tally.related]] as const) {
    await views.getByRole('button', { name }).click()
    await expect(views.locator('.treader__source')).toHaveCount(n)
  }
  await views.getByRole('button', { name: /^Related/ }).click()
  await expect(views.locator('.treader__tag').filter({ hasText: 'A risk, not a forecast' })).toHaveCount(1)
  await expect(views.locator('.treader__tag').filter({ hasText: 'Beyond 12 months' })).toHaveCount(1)
  await views.getByRole('button', { name: /^Agree/ }).click()
  await expect(views.getByText('Read in part', { exact: true }).first()).toHaveAttribute('title', 'The first two pages.')

  // Over the whole board: what one house warns of, though it is no theme.
  await bar.getByRole('button', { name: 'Minority views and risks' }).click()
  await expect(page.getByRole('region', { name: 'Minority views and risks' }).getByRole('region', { name: 'Not a theme' })).toContainText('Some HouseThe dollar falls in 2027.')

  // The sources view: a partial read and a gate are never a plain "Read", and what was not added is listed.
  await bar.getByRole('button', { name: 'Sources we read' }).click()
  const sources = page.getByRole('region', { name: 'Sources we read' })
  await expect(sources.locator('.hype__facts')).toContainText('Next refresh29 Dec 2026')
  await expect(sources.locator('.tsources__status--part').first()).toBeVisible()
  await expect(sources.locator('.tsources__status--gated')).toContainText('Asks for terms or who you are')
  await sources.getByText('Looked at, not added (1)').click()
  await expect(sources.getByRole('table', { name: 'Sources looked at and not added' })).toContainText('Its outlook answers none of the themes.')
  await sources.getByText('Possible new themes (1)').click()
  await expect(sources.getByRole('table', { name: 'Claims that are not yet a theme' })).toContainText('Two more houses.')
})

test('the gain and lose map reads without colour, opens its reasons, and is tied both ways to the companies table', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  const reader = page.getByRole('article')
  const theme = board.themes[0]
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(theme.title)
  const map = reader.locator('#treader-sectors .smap')

  // A sector with industries on both sides is one band across the centre line, and says so in words.
  const both = [...new Set(theme.sectors.map((r) => r.sector))]
    .filter((sector) => new Set(theme.sectors.filter((r) => r.sector === sector).map((r) => r.side)).size === 2)
  expect(both.length).toBeGreaterThan(0)
  const band = map.getByRole('region', { name: `${both[0]}: on both sides` })
  await expect(band.locator('.smap__both')).toHaveText('on both sides')
  await expect(band.locator('.smap__side--gain .smap__item')).toHaveCount(theme.sectors.filter((r) => r.sector === both[0] && r.side === 'beneficiary').length)
  await expect(band.locator('.smap__side--lose .smap__item')).toHaveCount(theme.sectors.filter((r) => r.sector === both[0] && r.side === 'harmed').length)

  // The bar is one block for each source that says it, and the count is printed beside it.
  const said = theme.sectors.findIndex((r) => r.basis === 'source')
  const saidBy = new Set(theme.sectors[said].source_refs).size
  const row = map.locator(`[data-row="row-${said}"]`)
  await expect(row.locator('.smap__blocks i')).toHaveCount(saidBy)
  await expect(row.locator('.smap__count')).toHaveText(String(saidBy))
  await expect(row.getByRole('button', { expanded: false })).toContainText(theme.sectors[said].sub_sector)

  // A row opens its reason and who said it. One control opens and closes them all.
  await expect(map.getByText(theme.sectors[said].mechanism)).toHaveCount(0)
  await row.locator('.smap__row').click()
  await expect(row.locator('.smap__row')).toHaveAttribute('aria-expanded', 'true')
  await expect(row.getByText(theme.sectors[said].mechanism)).toBeVisible()
  await expect(row.locator('.treader__basis')).toContainText('Said by')
  await map.getByRole('button', { name: 'Show every reason' }).click()
  await expect(map.locator('.smap__why')).toHaveCount(theme.sectors.length)
  await map.getByRole('button', { name: 'Hide the reasons' }).click()
  await expect(map.locator('.smap__why')).toHaveCount(0)

  // A company on the map takes the reader to its line in the table.
  const tied = theme.companies.findIndex((c) => c.sub_sector)
  expect(tied).toBeGreaterThanOrEqual(0)
  const company = theme.companies[tied]
  const tableRow = reader.locator(`#treader-companies [data-company="${tied}"]`)
  await map.getByRole('button', { name: new RegExp(`^${company.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: `) }).click()
  await expect(tableRow).toHaveClass(/treader__corow--target/)
  await expect(tableRow).toBeInViewport()

  // And its sector in the table goes back up to the industry on the map, with the reason open.
  await expect(tableRow.locator('.treader__cosectorname')).toHaveText(company.sector!)
  await tableRow.getByRole('button', { name: new RegExp(company.sub_sector!.slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  const mapRow = map.locator('.smap__item--target')
  await expect(mapRow).toHaveCount(1)
  await expect(mapRow.locator('.smap__name')).toContainText(company.sub_sector!)
  await expect(mapRow.locator('.smap__why')).toBeVisible()
  await expect(mapRow).toBeInViewport()
  await expect(tableRow).not.toHaveClass(/treader__corow--target/)
})

test('an inference on the map is a hollow block with no count, and a board from before companies were filed still reads', async ({ page, context }) => {
  // The same board, as an older refresh would have written it: no sector on any company.
  const older = structuredClone(rawBoard)
  for (const t of older.themes) for (const c of t.companies) { delete c.sector; delete c.sub_sector }
  await serveBoard(context, () => ({ json: { ...okRead, board: older } }))
  await page.goto('/e2e/themes.html')
  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  const reader = page.getByRole('article')
  const index = board.themes.findIndex((t) => t.sectors.some((r) => r.basis === 'inference' && r.source_refs.length > 0) && t.companies.length > 0)
  expect(index).toBeGreaterThanOrEqual(0)
  const theme = board.themes[index]
  await bar.getByRole('listitem').nth(index).getByRole('button').click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(theme.title)

  // Our own reasoning never draws a solid block, even when it builds on a source: no source said it.
  const map = reader.locator('#treader-sectors .smap')
  const inferredAt = theme.sectors.findIndex((r) => r.basis === 'inference' && r.source_refs.length > 0)
  const row = map.locator(`[data-row="row-${inferredAt}"]`)
  await expect(row.locator('.smap__blocks--none i')).toHaveCount(1)
  await expect(row.locator('.smap__blocks--gain, .smap__blocks--lose')).toHaveCount(0)
  await expect(row.locator('.smap__count')).toHaveText('')
  await expect(row.locator('.treader__inference')).toHaveText('Our inference')
  await row.locator('.smap__row').click()
  await expect(row.locator('.treader__basis')).toContainText('Not stated by a source')

  // Without a filing the table says so, ties nothing to the map, and the map shows no company.
  const table = reader.locator('#treader-companies')
  await expect(table.locator('tbody tr')).toHaveCount(theme.companies.length)
  await expect(table.locator('tbody tr').first().locator('.treader__cosector')).toHaveText('Not filed')
  await expect(table.locator('.treader__cosub')).toHaveCount(0)
  await expect(map.locator('.smap__chips')).toHaveCount(0)
})

test('the "Hype cycle" button on a theme lands on the curve itself, with that theme pointed out', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  const reader = page.getByRole('article')
  const first = board.themes[0]
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(first.title)

  await reader.getByRole('navigation', { name: 'Sections of this theme' }).getByRole('button', { name: 'Hype cycle' }).click()
  const section = reader.locator('#treader-hype')
  const plot = section.locator('.hype__plot')
  await expect(plot).toBeInViewport({ ratio: 0.9 }) // the picture, not just the words, is what the click shows

  // This theme is the one filled, labelled marker; every other theme is a plain marker.
  const current = plot.locator('.hype__marker--current')
  await expect(current).toHaveCount(1)
  await expect(current).toContainText('1')
  await expect(current.locator('.hype__pin')).toHaveText('This theme')
  await expect(current).toBeInViewport()
  await expect(current).toHaveAttribute('aria-label', new RegExp(`^This theme, number 1: ${first.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
  await expect(plot.locator('.hype__marker--other')).toHaveCount(board.themes.length - 1)
  await expect(plot.locator('.hype__marker')).toHaveCount(board.themes.length)
  await expect(plot.locator('.hype__phase--current')).toHaveText('Trough of disillusionment')
  await expect(section.locator('.hype__lane')).toHaveCount(0) // Gartner's own technologies stay on the all-themes view

  // It sits on the curve where the board places it: the trough is the lowest marker, right of the peak.
  const box = async (sel: string) => (await plot.locator(sel).first().boundingBox())!
  const mine = await box('.hype__marker--current')
  const others = await Promise.all((await plot.locator('.hype__marker--other').all()).map(async (m) => ({ label: (await m.getAttribute('aria-label')) ?? '', b: (await m.boundingBox())! })))
  const peak = others.find((o) => o.label.includes('Peak of inflated expectations'))!
  const plateau = others.find((o) => o.label.includes('Plateau of productivity'))!
  expect(peak.b.x).toBeLessThan(mine.x)
  expect(plateau.b.x).toBeGreaterThan(mine.x)
  expect(mine.y + mine.height / 2).toBeGreaterThan(peak.b.y + peak.b.height / 2)
  expect(mine.y + mine.height / 2).toBeGreaterThan(plateau.b.y + plateau.b.height / 2)
  expect(mine.width).toBeGreaterThan(peak.b.width) // larger, so it does not rest on colour alone

  // The words stay under the picture.
  await expect(section.getByText(first.hype_cycle.rationale)).toBeVisible()

  // Another theme's marker names it on focus and opens it; the picture then points that one out.
  const third = board.themes[2]
  const other = plot.getByRole('button', { name: new RegExp(`^Theme 3: `) })
  await other.focus()
  await expect(section.getByRole('status')).toContainText(third.title)
  await other.click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(third.title)
  await expect(page.getByRole('article').locator('#treader-hype .hype__marker--current')).toContainText('3')
  await expect(page.getByRole('article').locator('#treader-hype .hype__phase--current')).toHaveText('Peak of inflated expectations')

  // On a pane narrower than the drawing it scrolls sideways, and the pointed-out marker is brought into view.
  await page.setViewportSize({ width: 760, height: 800 })
  await page.reload()
  const narrow = page.getByRole('article').locator('#treader-hype')
  await page.getByRole('article').getByRole('navigation', { name: 'Sections of this theme' }).getByRole('button', { name: 'Hype cycle' }).click()
  await expect(narrow.locator('.hype__marker--current')).toBeInViewport()
})

test('a section button glides to its section for a pointer, and lands at once for the keyboard or reduced motion', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  // Record how each move is asked for, then let the browser carry it out.
  await page.addInitScript(() => {
    const moves: string[] = []
    ;(window as unknown as { __moves: string[] }).__moves = moves
    const real = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
      moves.push(typeof arg === 'object' && arg ? arg.behavior ?? 'unset' : 'unset')
      return real.call(this, arg)
    }
  })
  await page.goto('/e2e/themes.html')
  const reader = page.getByRole('article')
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)
  const nav = reader.getByRole('navigation', { name: 'Sections of this theme' })
  const moves = () => page.evaluate(() => (window as unknown as { __moves: string[] }).__moves)

  await nav.getByRole('button', { name: 'Who says what' }).click()
  expect(await moves()).toEqual(['smooth'])
  await expect(reader.getByRole('heading', { name: 'Who says what' })).toBeInViewport()

  await nav.getByRole('button', { name: 'Companies named' }).focus()
  await page.keyboard.press('Enter')
  expect(await moves()).toEqual(['smooth', 'auto'])
  await expect(reader.getByRole('heading', { name: 'Companies the sources name' })).toBeInViewport()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await nav.getByRole('button', { name: 'Hype cycle' }).click()
  expect(await moves()).toEqual(['smooth', 'auto', 'auto'])
  await expect(reader.getByRole('heading', { name: 'Where it sits on the hype cycle' })).toBeInViewport()
})

test('every theme sits on the hype cycle, by mouse and by keyboard, with the Gartner reference in words', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: 'All themes on the hype cycle' }).click()

  const hype = page.getByRole('region', { name: 'All themes on the hype cycle' })
  const markers = hype.locator('.hype__marker')
  await expect(markers).toHaveCount(board.themes.length)
  await expect(hype.locator('.hype__marker--gartner')).toHaveCount(board.themes.filter((t) => t.hype_cycle.basis === 'gartner').length)
  await expect(hype.locator('.hype__marker--inference')).toHaveCount(board.themes.filter((t) => t.hype_cycle.basis === 'inference').length)

  // Markers are real controls: big enough to hit, never on top of each other, and inside the drawing.
  const plot = (await hype.locator('.hype__plot').boundingBox())!
  const boxes = await markers.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }))
  for (const b of boxes) {
    expect(b.w).toBeGreaterThanOrEqual(24); expect(b.h).toBeGreaterThanOrEqual(24)
    expect(b.x).toBeGreaterThanOrEqual(plot.x); expect(b.x + b.w).toBeLessThanOrEqual(plot.x + plot.width + 1)
    expect(b.y).toBeGreaterThanOrEqual(plot.y); expect(b.y + b.h).toBeLessThanOrEqual(plot.y + plot.height + 1)
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]
    const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
    expect(apart, `markers ${i + 1} and ${j + 1} overlap`).toBe(true)
  }

  // Hover and keyboard focus show the same detail.
  const theme = board.themes[0]
  await markers.first().hover()
  await expect(hype.getByRole('status')).toContainText(theme.title)
  await page.mouse.move(2, 2)
  await expect(hype.getByRole('status')).toHaveCount(0)
  await markers.first().focus()
  await expect(hype.getByRole('status')).toContainText(theme.title)

  // Nothing is gated behind the hover: the themes by phase and the Gartner rows are written out.
  await expect(hype.locator('.hype__phases button')).toHaveCount(board.themes.length)
  const placements = board.hype_cycle_reference.placements
  await expect(hype.locator('.hype__table tbody tr')).toHaveCount(placements.length)
  await expect(hype.locator('.hype__lanegrid li')).toHaveCount(placements.length)
  await expect(hype.getByText('unverified', { exact: false }).first()).toBeVisible()
  await expect(hype.locator('.hype__table').getByRole('link', { name: new RegExp(placements[0].source_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).first()).toHaveAttribute('href', placements[0].url)

  // Enter on a marker opens the theme.
  await markers.first().press('Enter')
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(theme.title)
})

/** The fixture re-cut as our own hype cycle (frameworks/screener/THEME_BOARD.md §7): three organisations,
 *  two named people and seven readings. Theme 1 is placed by all five, who differ, and moved at the last
 *  refresh; theme 2 by nobody at all, theme 3 by one organisation. */
function combinedBoard() {
  const raw = structuredClone(rawBoard)
  const slot = (phase: string, position: string) => ({ phase, position })
  const reading = (reading_id: string, technology_id: string, technology: string, report_id: string, at: { phase: string; position: string }, extra: Record<string, string>) => ({
    reading_id, technology_id, technology, ...at, time_to_plateau: 'not_stated', report_id, evidence: 'publisher_page', url: `https://example.com/${reading_id}`,
    published: '2026-10-01', retrieved: '2026-12-28', mapping: 'translated', ...extra,
  })
  raw.hype_cycle_reference = {
    note: 'This is our own hype cycle, not Gartner’s: a best guess from five sources plus our own reading.',
    reports: [
      { report_id: 'gartner-hc-ai-2026', title: 'Hype Cycle for Artificial Intelligence, 2026', publisher: 'Gartner', published: '2026-08-28', access: 'paywalled', kind: 'hype_cycle' },
      { report_id: 'mckinsey-tech-trends-2026', title: 'Technology Trends Outlook 2026', publisher: 'McKinsey', published: '2026-09-15', url: 'https://example.com/mckinsey', access: 'public', kind: 'maturity_survey', scale_note: 'Scored in five steps, from first experiments to fully rolled out.' },
      { report_id: 'thoughtworks-radar-35', title: 'Technology Radar, volume 35', publisher: 'Thoughtworks', published: '2026-11', url: 'https://example.com/radar', access: 'public', kind: 'technology_radar', scale_note: 'Four rings, from Assess to Adopt.' },
      { report_id: 'jane-doe-essay', title: 'What the models still cannot do', publisher: 'Jane Doe', role: 'Economist, Example University', published: '2026-11-04', url: 'https://example.com/doe', access: 'public', kind: 'expert_view', scale_note: 'Their own words, placed on nine steps.' },
      { report_id: 'john-roe-talk', title: 'Talk on software in 2027', publisher: 'John Roe', role: 'Investor', published: '2026-12-02', url: 'https://example.com/roe', access: 'public', kind: 'expert_view', scale_note: 'Their own words, placed on nine steps.' },
    ],
    placements: [
      reading('gartner-genai-chart', 'generative-ai', 'Generative AI', 'gartner-hc-ai-2026', slot('trough_of_disillusionment', 'mid'), { evidence: 'secondary_report', source_name: 'FourWeekMBA', mapping: 'own_hype_cycle', stage_in_source: 'In the Trough, under two years from the plateau', quote: 'sits in the trough' }),
      reading('mckinsey-genai', 'generative-ai', 'Generative AI', 'mckinsey-tech-trends-2026', slot('slope_of_enlightenment', 'early'), { source_name: 'McKinsey', stage_in_source: 'Adoption score 4 of 5, scaling' }),
      reading('thoughtworks-genai', 'generative-ai', 'Generative AI', 'thoughtworks-radar-35', slot('peak_of_inflated_expectations', 'mid'), { source_name: 'Thoughtworks', stage_in_source: 'Trial ring' }),
      reading('jane-doe-genai', 'generative-ai', 'Generative AI', 'jane-doe-essay', slot('peak_of_inflated_expectations', 'mid'), { evidence: 'own_words', source_name: 'Example Review', stage_in_source: 'Hopes are far ahead of results', quote: 'the hopes are far ahead of the results' }),
      reading('john-roe-genai', 'generative-ai', 'Generative AI', 'john-roe-talk', slot('slope_of_enlightenment', 'early'), { evidence: 'own_words', source_name: 'Example Talks', stage_in_source: 'Starting to pay', quote: 'it is starting to pay' }),
      reading('mckinsey-robots', 'physical-ai', 'Physical AI', 'mckinsey-tech-trends-2026', slot('innovation_trigger', 'late'), { source_name: 'McKinsey', stage_in_source: 'Adoption score 2 of 5, experimenting' }),
      reading('gartner-sovereign-page', 'sovereign-ai', 'Sovereign AI', 'gartner-hc-ai-2026', slot('peak_of_inflated_expectations', 'mid'), { evidence: 'gartner_page', source_name: 'Gartner', mapping: 'own_hype_cycle', stage_in_source: 'At the Peak' }),
    ],
  }
  raw.themes[0].hype_cycle = {
    ...slot('trough_of_disillusionment', 'mid'), basis: 'combined', reading_refs: ['gartner-genai-chart', 'mckinsey-genai', 'thoughtworks-genai', 'jane-doe-genai', 'john-roe-genai'],
    against: ['jane-doe-genai'], short_note: 'Looked at the firms on our list and in two journals.',
    moved: { from: slot('peak_of_inflated_expectations', 'late'), since: '2026-12-21', by: [{ voice: 'John Roe', change: 'new' }] },
    own_reading: slot('trough_of_disillusionment', 'early'), range: { low: slot('peak_of_inflated_expectations', 'mid'), high: slot('slope_of_enlightenment', 'early') },
    agreement: 'mixed', rationale: 'Gartner and our own reading put it in the trough. Thoughtworks still reads a peak.',
  }
  raw.themes[1].hype_cycle = { ...slot('plateau_of_productivity', 'early'), basis: 'inference', rationale: 'Nobody places it, so this is our own reading alone.' }
  raw.themes[2].hype_cycle = {
    ...slot('innovation_trigger', 'late'), basis: 'combined', reading_refs: ['mckinsey-robots'], own_reading: slot('innovation_trigger', 'late'),
    range: { low: slot('innovation_trigger', 'late'), high: slot('innovation_trigger', 'late') }, agreement: 'single', rationale: 'Only McKinsey places it.',
  }
  return raw
}

test('our own hype cycle shows each theme’s best guess, how far apart the sources are, and every reading', async ({ page, context }) => {
  const raw = combinedBoard()
  expect(parseThemeBoard(raw).ok, 'the re-cut fixture is a valid board').toBe(true)
  await serveBoard(context, () => ({ json: { ...okRead, board: raw } }))
  await page.goto('/e2e/themes.html')
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: 'All themes on the hype cycle' }).click()
  const hype = page.getByRole('region', { name: 'All themes on the hype cycle' })

  // It says whose chart this is, and how much went into it.
  await expect(hype.locator('.hype__head h2 .treader__inference')).toHaveText('Our own, not Gartner’s')
  await expect(hype.locator('.hype__head p')).toHaveCount(0) // a tag in the title, never a paragraph under it
  await expect(hype.locator('.hype__facts dd')).toHaveText(['3', '2', '7', '3']) // organisations, people, readings, themes

  // A marker's look says how sure its place is, and the legend lists only the looks on show.
  await expect(hype.locator('.hype__marker')).toHaveCount(3)
  await expect(hype.locator('.hype__marker--differ')).toHaveCount(1)
  await expect(hype.locator('.hype__marker--thin')).toHaveCount(2) // one source, and none
  await expect(hype.locator('.hype__marker--gartner, .hype__marker--inference, .hype__marker--agree')).toHaveCount(0)
  const legend = hype.getByRole('list', { name: 'What the marks mean' })
  await expect(legend.getByRole('listitem')).toHaveCount(3)
  await expect(legend).toContainText('Sources differ')
  await expect(legend).toContainText('Little to go on')
  await expect(legend).not.toContainText('Sources agree')

  // Every reading is a dot under the place it lands on; a diamond was drawn on the firm's own chart.
  const rug = hype.locator('.hype__rug')
  await expect(rug).toHaveAttribute('aria-label', /^7 readings by where they land\. Innovation trigger: 1\. Peak of inflated expectations: 3\. Trough of disillusionment: 1\. Slope of enlightenment: 2\. Plateau of productivity: 0\./)
  await expect(rug.locator('.hype__rugdot')).toHaveCount(7)
  await expect(rug.locator('.hype__rugdot--chart')).toHaveCount(2)
  await expect(hype.locator('.hype__lanegrid')).toHaveCount(0) // the older row of Gartner's technologies is gone

  // Pointing at a theme, by keyboard or mouse, draws its range along the curve and lights its readings.
  await expect(hype.locator('.hype__range')).toHaveCount(0)
  const first = hype.getByRole('button', { name: /^Theme 1: / })
  await expect(first).toHaveAttribute('aria-label', /Our best guess from 3 organisations, 2 people and our own reading: sources differ\. The middle half of the votes: Peak of inflated expectations, mid to Slope of enlightenment, early\.$/)
  await first.focus()
  await expect(hype.locator('.hype__range')).toHaveCount(1)
  await expect(rug.locator('.hype__rugdot--lit')).toHaveCount(5)
  const tip = hype.getByRole('status')
  await expect(tip).toContainText('Our best guess from 3 organisations, 2 people and our own reading: sources differ')
  await expect(tip).toContainText('The middle half of the votes: Peak of inflated expectations, mid to Slope of enlightenment, early')
  const stretch = (await hype.locator('.hype__range').boundingBox())!
  const marker = (await first.boundingBox())!
  expect(stretch.x).toBeLessThan(marker.x) // the best guess sits inside the stretch, not at its end
  expect(stretch.x + stretch.width).toBeGreaterThan(marker.x + marker.width)
  await first.blur()
  await expect(hype.locator('.hype__range')).toHaveCount(0)
  await expect(rug.locator('.hype__rugdot--lit')).toHaveCount(0)
  await hype.getByRole('button', { name: /^Theme 3: / }).hover()
  await expect(hype.locator('.hype__range')).toHaveCount(0) // one source: one place, so there is no stretch to draw
  await expect(rug.locator('.hype__rugdot--lit')).toHaveCount(1)
  await rug.locator('.hype__rugdot').nth(1).hover() // peak, mid: Gartner's own page on a subject no theme uses
  await expect(tip).toContainText('Gartner: Sovereign AI')
  await expect(tip).toContainText('No theme uses this reading')
  await rug.locator('.hype__rugdot').nth(2).hover()
  await expect(tip).toContainText('Thoughtworks: Generative AI')
  await expect(tip).toContainText('Counts toward theme 1')
  await page.mouse.move(2, 2)

  // Nothing is gated behind pointing: the list repeats every range as a strip, and in words.
  const rows = hype.locator('.hype__phases button')
  await expect(rows).toHaveCount(3)
  const one = rows.filter({ hasText: raw.themes[0].title })
  await expect(one.locator('.hrange')).toHaveAttribute('aria-label', 'Best guess: Trough of disillusionment, mid. The middle half of the votes: Peak of inflated expectations, mid to Slope of enlightenment, early.')
  await expect(one.locator('.hrange__cell')).toHaveCount(15)
  await expect(one.locator('.hrange__cell--in')).toHaveCount(6)
  await expect(one.locator('.hrange__cell--best')).toHaveCount(1)
  await expect(one.locator('.hype__phasemeta')).toHaveText('mid · 5 sources differ · 3 of 10 organisations, 2 of 5 people')
  await expect(one.locator('.hype__mark--moved')).toHaveText('Moved from the peak, late')
  await expect(one.locator('.hype__mark--moved')).toHaveAttribute('title', 'New: John Roe.')
  await expect(hype.locator('.hype__mark--moved')).toHaveCount(1)
  await expect(rows.filter({ hasText: raw.themes[1].title }).locator('.hype__phasemeta')).toHaveText('early · our reading alone')
  await expect(rows.filter({ hasText: raw.themes[2].title }).locator('.hype__phasemeta')).toHaveText('late · 1 source')
  const best = (await one.locator('.hrange__cell--best').boundingBox())!
  const inside = (await one.locator('.hrange__cell--in').first().boundingBox())!
  expect(best.height).toBeGreaterThan(inside.height) // the best guess is the tall cell, so it does not rest on colour

  // Where the readings come from: who was read, at a glance, the tables folded until asked for.
  await expect(hype.getByRole('heading', { name: 'Where the readings come from' })).toBeVisible()
  await expect(hype.getByRole('heading', { name: 'Where the Gartner placements come from' })).toHaveCount(0)
  await expect(hype.getByRole('list', { name: 'Organisations read, with how many readings each gave' }).getByRole('listitem')).toHaveText(['Gartner 2', 'McKinsey 2', 'Thoughtworks 1'])
  await expect(hype.getByRole('list', { name: 'People read, with how many readings each gave' }).getByRole('listitem')).toHaveText(['Jane Doe 1', 'John Roe 1'])
  await expect(hype.locator('.hype__readings')).toBeHidden()
  await hype.getByText('The 5 publications, and how each one’s scale is read').click()
  const publications = hype.locator('details.hype__fold').first().locator('tbody tr')
  await expect(publications).toHaveCount(5)
  await expect(publications.nth(0)).toContainText('Its own hype cycle: read where the firm drew it.')
  await expect(publications.nth(1)).toContainText('Scored in five steps, from first experiments to fully rolled out.')
  await hype.getByText('All 7 readings, in their own words').click()
  const all = hype.locator('.hype__readings tbody tr[data-reading]')
  await expect(all).toHaveCount(7)
  await expect(all.nth(0)).toContainText('In the Trough, under two years from the plateau')
  await expect(all.nth(0)).toContainText('Drawn on its own hype cycle (counts twice)')
  await expect(all.nth(0)).toContainText('reported by FourWeekMBA, unverified')
  await expect(all.nth(0).getByRole('link')).toHaveAttribute('href', 'https://example.com/gartner-genai-chart')
  await expect(all.nth(4)).toContainText('Gartner’s own page')
  await expect(all.nth(5)).toContainText('own words, Example Review')

  // One theme: the picture shows its range and who puts it where; the table gives each firm's own words.
  await first.click()
  const reader = page.getByRole('article')
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(raw.themes[0].title)
  // The top card is the curve in miniature: the dot at the best guess, the stretch of the votes, few words.
  const card = reader.locator('.treader__hypecard')
  await expect(card.locator('strong')).toHaveText('Trough of disillusionment, mid')
  await expect(card.locator('.hype__agree--mixed')).toHaveText('Sources differ')
  await expect(card).not.toContainText('Moved') // the card stays short: the mark is in the section
  await expect(card.locator('.hmini')).toHaveAttribute('aria-label', 'Best guess: Trough of disillusionment, mid. The middle half of the votes: Peak of inflated expectations, mid to Slope of enlightenment, early.')
  await expect(card.locator('.hmini__range, .hmini__dot')).toHaveCount(2)
  const dot = (await card.locator('.hmini__dot').boundingBox())!
  const band = (await card.locator('.hmini__band').boundingBox())!
  expect(dot.x).toBeGreaterThan(band.x) // the dot sits inside the band drawn over its own phase
  expect(dot.x + dot.width).toBeLessThan(band.x + band.width)
  const section = reader.locator('#treader-hype')
  await expect(section.locator('.hype__agree--mixed')).toHaveText('Sources differ')
  await expect(section.locator('.hype__range')).toHaveCount(1) // drawn without pointing: this theme is the subject
  await expect(section.getByRole('list', { name: 'How to read the markers' })).toContainText('Where the middle half of the votes fall')
  await expect(section.locator('.hype__agree--moved')).toHaveText('Moved from the peak, late')
  await expect(section.locator('.hype__agree--moved')).toHaveAttribute('title', 'New: John Roe.')
  const voices = section.locator('.hype__lane--firms .hype__voice')
  await expect(voices).toHaveCount(6) // three organisations, two people and our own reading
  await expect(section.getByRole('list', { name: 'Peak of inflated expectations: who puts this theme here' }).getByRole('listitem')).toHaveText(['Thoughtworks mid', 'Jane Doe mid'])
  await expect(section.getByRole('list', { name: 'Trough of disillusionment: who puts this theme here' }).getByRole('listitem')).toHaveText(['Our own reading early', 'Gartner mid'])
  await expect(section.locator('.hype__voice--own')).toHaveCount(1)
  await page.mouse.move(2, 2) // off the drawing, so only the keyboard is pointing
  await voices.first().focus()
  await expect(section.getByRole('status')).toContainText('Generative AI: Trial ring')
  await voices.first().blur()
  // Whose chart it is: three words in the heading. How a place is worked out: tooltips, not sentences.
  await expect(section.getByRole('heading', { level: 3 }).locator('.treader__inference')).toHaveText('Our own, not Gartner’s')
  await expect(section.locator('.hype__agree--mixed')).toHaveAttribute('title', 'The middle half of the votes lie 4 to 6 places apart, out of 15 on the curve.')
  await expect(section.getByRole('list', { name: 'How to read the markers' }).getByRole('listitem').filter({ hasText: 'Where the middle half of the votes fall' })).toHaveAttribute('title', /^One vote per organisation and per person, plus our own\./)
  await expect(section).not.toContainText('Our own best guess, not Gartner’s chart')
  // Organisations and people are two groups, each with its count; a theme short of the rule says so in a tag.
  await expect(section.locator('.hype__count')).toContainText('3 organisations, 2 people')
  await expect(section.locator('.hype__count .treader__inference')).toHaveText('Fewer than our 10 and 5')
  await expect(section.locator('.hype__group')).toHaveText(['Organisations 3', 'People 2'])
  const mine = section.locator('.hype__readings tbody tr[data-reading]')
  await expect(mine).toHaveCount(6)
  await expect(mine.locator('.treader__coname')).toHaveText(['Thoughtworks', 'Gartner', 'McKinsey', 'Jane Doe', 'John Roe', 'Our own reading']) // earliest place first in each group, ours last
  await expect(mine.nth(3)).toContainText('Economist, Example University')
  await expect(mine.nth(3).locator('.hype__mark')).toHaveText('Disagrees')
  await expect(mine.nth(4).locator('.hype__mark')).toHaveText('Moved it')
  await expect(section.locator('.hype__readings .hype__mark')).toHaveCount(2)
  await expect(mine.nth(5)).toContainText('Trough of disillusionment, early')
  await expect(section).not.toContainText('One vote per')
  await expect(section).toContainText(raw.themes[0].hype_cycle.rationale)
  await expect(section).not.toContainText('Gartner does not chart this theme itself')

  // A theme nobody places says so, and shows no range, no names and no table.
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: new RegExp(raw.themes[1].title.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(raw.themes[1].title)
  await expect(reader.locator('.treader__hypecard .treader__inference')).toHaveText('Our inference')
  await expect(reader.locator('.treader__hypecard .hmini__range')).toHaveCount(0)
  const lone = reader.locator('#treader-hype')
  await expect(lone).toContainText('Nobody we read places this theme.')
  await expect(lone.locator('.hype__range, .hype__lane, .hype__readings, .hype__agree')).toHaveCount(0)

  // A theme one source places: one place, so no stretch, and the words say there is nothing to check it against.
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: new RegExp(raw.themes[2].title.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
  await expect(reader.getByRole('heading', { level: 2 })).toHaveText(raw.themes[2].title)
  const single = reader.locator('#treader-hype')
  await expect(single.locator('.hype__agree--single')).toHaveText('One source only')
  await expect(single.locator('.hype__range')).toHaveCount(0)
  await expect(single.getByRole('list', { name: 'How to read the markers' })).not.toContainText('Where the middle half of the votes fall')
  await expect(single.locator('.hype__readings tbody tr[data-reading]')).toHaveCount(2)
  await expect(single.locator('.hype__group')).toHaveCount(0) // no named people: one plain table, as before
})

test('the sources view lists who was read and marks a paywalled source instead of quoting it', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await page.goto('/e2e/themes.html')
  await page.getByRole('navigation', { name: 'Investor themes' }).getByRole('button', { name: 'Sources we read' }).click()
  const view = page.getByRole('region', { name: 'Sources we read' })
  await expect(view.locator('.tsources__row')).toHaveCount(trusted.length)
  const paywalled = board.sources.find((s) => s.status === 'paywalled')!
  const row = view.locator('.tsources__row', { hasText: paywalled.name })
  await expect(row.getByText('Behind a paywall')).toBeVisible()
  await expect(row.locator('details')).toHaveCount(0)
  // The counts open the page, because they say how complete the board is. How it was built waits in a fold.
  await expect(view.locator('.hype__facts dt').first()).toHaveText('On the trusted list')
  await expect(view.locator('.hype__facts dd').first()).toHaveText(String(trusted.length))
  await expect(view.getByText('/screener:themes')).toBeHidden()
  await view.getByText('How this board was built').click()
  await expect(view.getByText('/screener:themes')).toBeVisible()
  await expect(view.locator('.tsources__why:not(.tsources__why--note), .treader__note')).toHaveCount(0) // no line says who a source is
  const readSource = board.sources.find((s) => s.status === 'read' && s.documents.length > 0)!
  const readRow = view.locator('.tsources__row', { hasText: readSource.name }).first()
  await readRow.locator('summary').click()
  await expect(readRow.getByRole('link').first()).toHaveAttribute('href', readSource.documents[0].url)
})

test('not published, refused, unreachable and a failed refresh are each said plainly', async ({ page, context }) => {
  let answer: Answer = { json: { state: 'missing', refresh_command: '/screener:themes' } }
  await serveBoard(context, () => answer)
  await page.goto('/e2e/themes.html')
  await expect(page.getByRole('heading', { name: 'No themes board has been published yet' })).toBeVisible()
  await expect(page.getByText('/screener:themes')).toBeVisible()

  answer = { json: { state: 'invalid', errors: ['themes[0].views[0] cites an unknown source x'], refresh_command: '/screener:themes' } }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').getByRole('heading', { name: 'The published themes board did not pass its checks' })).toBeVisible()
  await expect(page.getByText('cites an unknown source x')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0) // a refused board is never shown in part

  // A board the page itself cannot accept (a newer contract) is refused the same way.
  answer = { json: { ...okRead, board: { ...rawBoard, schema_version: 'theme-board/v9' } } }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').getByText('schema_version', { exact: false })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)

  answer = { status: 503, json: { error: 'Engine is restarting' } }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert').getByRole('heading', { name: 'The themes board could not be loaded' })).toBeVisible()
  await expect(page.getByText('Engine is restarting')).toBeVisible()

  // It recovers in place.
  answer = { json: okRead }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)

  // A later refresh that fails keeps the board on screen and says so.
  answer = { status: 503, json: { error: 'Engine is restarting' } }
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar.getByText('A newer board could not be loaded', { exact: false })).toBeVisible()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)
  answer = { json: okRead }
  await bar.getByRole('button', { name: 'Try again' }).click()
  await expect(bar.getByText('A newer board could not be loaded', { exact: false })).toHaveCount(0)
})

test('the store decides what takes the stage, and the check it selects by itself stays behind the themes', async ({ page, context }) => {
  await serveBoard(context, () => ({ json: okRead }))
  await context.route('**/api/screener/run?*', (route) => route.fulfill({ json: { modules: {}, runRoot: 'screener/signals/SIG-TEST-1' } }))
  await page.goto('/e2e/themes.html')
  const bar = () => page.getByRole('navigation', { name: 'Investor themes' })
  const checks = page.getByTestId('checks-view')
  const back = page.getByRole('button', { name: '← Themes' })
  await expect(bar()).toBeVisible()
  await expect(bar().getByRole('button', { name: /event check|check is running/ })).toHaveCount(0)

  // The live landing: the store's landing flag is up, and the bootstrap then selects the newest signal by
  // itself. That is not the reader asking for it — the themes stay, with one link to the check.
  await page.evaluate(() => window.__deskStore!.setState({ ideasOpen: true }))
  await page.evaluate(() => window.__deskStore!.setState({ scSelectedSignal: 'SIG-TEST-1' }))
  await expect(bar().getByRole('button', { name: 'Open the event check ▸' })).toBeVisible()
  await expect(checks).toHaveCount(0)

  // A check queued or running on it is said on the link, still without taking the stage.
  await page.evaluate(() => window.__deskStore!.setState({ scRuntime: { 'signal-gate/01_intake': { status: 'running' } } }))
  await expect(bar().getByRole('button', { name: 'A check is running. Open it ▸' })).toBeVisible()
  await expect(checks).toHaveCount(0)
  await page.evaluate(() => window.__deskStore!.setState({ scRuntime: {} }))

  // The reader opens it; one link returns to the themes.
  await bar().getByRole('button', { name: 'Open the event check ▸' }).click()
  await expect(checks).toBeVisible()
  await expect(bar()).toHaveCount(0)
  await back.click()
  await expect(page.getByRole('article')).toBeVisible()

  // An explicit open of the SAME signal from elsewhere (a replay, a resumed conversation) takes the stage.
  await page.evaluate(() => window.__deskStore!.getState().scSelectSignal('SIG-TEST-1', undefined, true))
  await expect(checks).toBeVisible()

  // From the run view an opened company takes the stage, and closing it returns to the run view.
  const openCompany = () => page.evaluate(() => window.__deskStore!.getState().scFocusCompany({ name: 'Example Industries', ticker: null }))
  const closeCompany = () => page.evaluate(() => window.__deskStore!.getState().scFocusCompany(null))
  await openCompany()
  await expect(checks).toHaveCount(0)
  await expect(back).toBeVisible()
  await closeCompany()
  await expect(checks).toBeVisible()

  // From the themes, a company closed from inside its own reader returns to the themes — not to the
  // check that happens to be selected.
  await back.click()
  await expect(page.getByRole('article')).toBeVisible()
  await openCompany()
  await expect(bar()).toHaveCount(0)
  await closeCompany()
  await expect(bar()).toBeVisible()
  await expect(checks).toHaveCount(0)

  // "← Themes" closes what was open, so opening the same company again brings it back.
  await openCompany()
  await back.click()
  await expect(page.getByRole('article')).toBeVisible()
  expect(await page.evaluate(() => window.__deskStore!.getState().scFocusedCompany)).toBeNull()
  await openCompany()
  await expect(back).toBeVisible()
})

test('the app opens on the themes desk only when the swarm says it has a themes board', async ({ page }) => {
  const { liveDesktopShell } = await import('../../server/src/static-shell')
  const { origin } = new URL(test.info().project.use.baseURL!)
  let declared = true
  let boardReads = 0
  let releaseSwarms!: () => void
  let swarmsHeld = new Promise<void>((done) => { releaseSwarms = done })
  // The shell the engine serves: it announces the desk only for a swarm that declares the board.
  await page.route(origin + '/', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: liveDesktopShell(await response.text(), null, { themeDesk: declared }) })
  })
  await page.route('**/api/swarms', async (route) => {
    await swarmsHeld
    await route.fulfill({ json: [{
      id: 'screener', label: 'Screener', color: '#2bb3bd', unit: 'signal', order: 2, layout: 'flow',
      ...(declared ? { themeBoard: { refreshCommand: '/screener:themes' } } : {}),
    }] })
  })
  await page.route('**/api/swarm/theme-board?*', (route) => { boardReads++; return route.fulfill({ json: okRead }) })
  // A screener with one saved signal, so the bootstrap selects it by itself as it does on the live engine.
  await page.route('**/api/swarm?swarm=screener*', (route) => route.fulfill({ json: {
    modules: [], masterSynthesizer: { name: '', description: '' }, totals: { modules: 0, agents: 0, specialists: 0, synthesis: 0 },
    swarm: { id: 'screener', label: 'Screener', color: '#2bb3bd', unit: 'signal', layout: 'flow', order: 2 },
  } }))
  await page.route('**/api/screener/board', (route) => route.fulfill({ json: {
    generated_at: null, inbox: [], theses: [], handoffs: [], counts: {}, live: [],
    signals: [{ signal_id: 'SIG-TEST-1', headline: 'A saved signal', status: 'logged' }],
  } }))
  await page.route('**/api/screener/run?*', (route) => route.fulfill({ json: { modules: {}, runRoot: 'screener/signals/SIG-TEST-1' } }))

  // While swarm discovery is still in flight the stage holds the desk's own loading frame: the tabbed
  // workspace is never painted for the length of that round trip.
  await page.goto('/')
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(page.getByRole('status', { name: 'Loading the themes board' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Companies to follow' })).toHaveCount(0)
  expect(boardReads).toBe(0)
  releaseSwarms()

  const bar = page.getByRole('navigation', { name: 'Investor themes' })
  await expect(bar).toBeVisible()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)
  await expect(page.getByRole('region', { name: 'Companies to follow' })).toHaveCount(0)
  expect(boardReads).toBeGreaterThan(0)
  // The bootstrap has selected the saved signal (the link to it is there) and the themes are still on the stage.
  await expect(bar.getByRole('button', { name: 'Open the event check ▸' })).toBeVisible()
  await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText(board.themes[0].title)
  await expect(page.getByRole('button', { name: '← Themes' })).toHaveCount(0)

  // An engine that does not declare the board (an older one, mid-deploy): the previous stage, no desk, no board request.
  declared = false
  boardReads = 0
  swarmsHeld = Promise.resolve()
  await page.reload()
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Companies to follow' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Investor themes' })).toHaveCount(0)
  expect(boardReads).toBe(0)
})
