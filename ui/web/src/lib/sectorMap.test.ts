// The "who gains and who loses" map (lib/sectorMap.ts). Run: npx tsx src/lib/sectorMap.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MAX_BLOCKS, buildSectorMap, companyRowIndex, mapRowKey, sectorMapSummary, weightLabel } from './sectorMap'
import { GICS_SECTORS, parseThemeBoard, type GicsSector, type SectorRow, type ThemeBoard, type ThemeCompany } from '../../../shared/theme-board'

const repoFile = (rel: string) => JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../../../../${rel}`, import.meta.url)), 'utf8'))
const loaded = (rel: string): ThemeBoard => {
  const parsed = parseThemeBoard(repoFile(rel))
  assert.ok(parsed.ok, `${rel} meets the contract`)
  return parsed.board
}

const row = (side: 'beneficiary' | 'harmed', sector: GicsSector, sub_sector: string, refs: string[], basis: 'source' | 'inference' = 'source'): SectorRow =>
  ({ side, sector, sub_sector, mechanism: `why ${sub_sector}`, basis, source_refs: refs })
const company = (name: string, side: ThemeCompany['side'], sector?: GicsSector, sub_sector?: string): ThemeCompany =>
  ({ name, ticker: null, exchange: null, ...(sector ? { sector } : {}), ...(sub_sector ? { sub_sector } : {}), side, note: 'a note', source_refs: ['a'] })

// ---- a hand-built theme: every ordering rule, and the ties to companies ----
{
  const sectors = [
    row('harmed', 'Information Technology', 'Chip makers', ['a', 'b']),                  // 0
    row('beneficiary', 'Health Care', 'Hospitals', ['a']),                               // 1
    row('beneficiary', 'Information Technology', 'Software', ['a']),                     // 2
    row('beneficiary', 'Industrials', 'Robots', ['a', 'b', 'c']),                        // 3
    row('beneficiary', 'Information Technology', 'Networking', ['a', 'b', 'c', 'd']),    // 4
    row('harmed', 'Energy', 'Refiners', ['a', 'b'], 'inference'),                        // 5: our reasoning, building on two sources
    row('harmed', 'Financials', 'Regional banks', ['a', 'b', 'c']),                      // 6
    row('beneficiary', 'Industrials', 'Logistics', ['a', 'a', 'b']),                     // 7: a repeated source counts once
    row('beneficiary', 'Utilities', 'Chip makers', ['a']),                               // 8: same words as row 0, another sector
  ]
  const companies = [
    company('Robo', 'beneficiary', 'Industrials', 'Robots'),
    company('Chipco', 'mixed', 'Information Technology', 'Chip makers'),
    company('Second robot maker', 'harmed', 'Industrials', 'Robots'),
    company('Filed only', 'beneficiary', 'Consumer Staples'),
    company('From an older board', 'beneficiary'),
    company('Wrong sector for that industry', 'beneficiary', 'Energy', 'Robots'),
  ]
  const theme = { sectors, companies }
  const map = buildSectorMap(theme)

  // Bands: only-gain first (heavier net weight leading), then both sides, then only-lose.
  assert.deepEqual(map.lanes.map((l) => [l.sector, l.standing]), [
    ['Industrials', 'gains'],            // net +5
    ['Health Care', 'gains'],            // net +1, named before Utilities on the board
    ['Utilities', 'gains'],              // net +1
    ['Information Technology', 'split'], // net +3
    ['Energy', 'loses'],                 // net 0
    ['Financials', 'loses'],             // net -3
  ])
  const lane = (sector: GicsSector) => map.lanes.find((l) => l.sector === sector)!
  assert.deepEqual(lane('Information Technology').gains.map((r) => r.row.sub_sector), ['Networking', 'Software'], 'inside a band, the row more sources say comes first')
  assert.deepEqual(lane('Industrials').gains.map((r) => [r.row.sub_sector, r.weight]), [['Robots', 3], ['Logistics', 2]], 'a source cited twice on a row counts once')
  assert.deepEqual(lane('Energy').loses.map((r) => [r.weight, r.blocks]), [[0, 0]], 'no source says an inference row, whichever sources the reasoning builds on, so it draws no solid block')

  // Nothing is dropped or repeated, and each row keeps a key that says where it is on the board.
  const all = map.lanes.flatMap((l) => [...l.gains, ...l.loses])
  assert.equal(all.length, sectors.length)
  assert.deepEqual(all.map((r) => r.key).sort(), sectors.map((_, i) => mapRowKey(i)).sort())
  for (const r of all) assert.equal(sectors[Number(r.key.replace('row-', ''))], r.row, 'a key leads back to its own row')

  assert.equal(map.scale, 4, 'one scale for every bar: the widest row')
  assert.deepEqual([map.gainRows, map.loseRows], [6, 3])
  assert.deepEqual(map.split, ['Information Technology'])
  assert.deepEqual(map.untouched, GICS_SECTORS.filter((s) => !['Industrials', 'Health Care', 'Utilities', 'Information Technology', 'Energy', 'Financials'].includes(s)))
  assert.equal(sectorMapSummary(map), '6 industries likely to gain and 3 likely to lose, across 6 sectors. Information Technology has industries on both sides.')

  // Companies: a tie lands on the row with that sector AND those words; everything else stays off the map.
  assert.equal(companyRowIndex(theme, companies[0]), 3)
  assert.equal(companyRowIndex(theme, companies[1]), 0, 'the same words under another sector (row 8) are a different industry')
  assert.equal(companyRowIndex(theme, companies[3]), -1, 'filed under a sector only')
  assert.equal(companyRowIndex(theme, companies[4]), -1, 'no sector at all')
  assert.equal(companyRowIndex(theme, companies[5]), -1, 'a sub-sector under the wrong sector is no tie')
  assert.deepEqual(lane('Industrials').gains[0].companies.map((c) => c.name), ['Robo', 'Second robot maker'], 'a row lists its companies in the board’s order, whatever their own side')
  assert.deepEqual(lane('Information Technology').loses[0].companies.map((c) => c.name), ['Chipco'])
  assert.equal(all.reduce((n, r) => n + r.companies.length, 0), 3, 'a company sits on one row at most')
}

// ---- the same industry on both sides: a company goes to the row on its own side ----
{
  const sectors = [row('beneficiary', 'Information Technology', 'IT services', ['a']), row('harmed', 'Information Technology', 'IT services', ['b', 'c'])]
  const theme = { sectors, companies: [] }
  assert.equal(companyRowIndex(theme, company('Winner', 'beneficiary', 'Information Technology', 'IT services')), 0)
  assert.equal(companyRowIndex(theme, company('Loser', 'harmed', 'Information Technology', 'IT services')), 1)
  assert.equal(companyRowIndex(theme, company('Two minds', 'mixed', 'Information Technology', 'IT services')), 0, 'no side of its own: the first such row')
  const map = buildSectorMap(theme)
  assert.deepEqual(map.lanes.map((l) => l.standing), ['split'])
  assert.equal(sectorMapSummary(map), '1 industry likely to gain and 1 likely to lose, across 1 sector. Information Technology has industries on both sides.')
}

// ---- a row said by very many sources: the bar stops, the count does not ----
{
  const many = Array.from({ length: 14 }, (_, i) => `s${i}`)
  const map = buildSectorMap({ sectors: [row('beneficiary', 'Energy', 'Pipelines', many), row('harmed', 'Energy', 'Refiners', ['a'])], companies: [] })
  const top = map.lanes[0].gains[0]
  assert.deepEqual([top.weight, top.blocks, map.scale], [14, MAX_BLOCKS, MAX_BLOCKS])
  assert.equal(weightLabel(top), '14 sources')
  assert.equal(weightLabel(map.lanes[0].loses[0]), '1 source')
  assert.equal(weightLabel({ weight: 0 }), 'our inference, no source')
}

// ---- two sectors on both sides are both named ----
{
  const map = buildSectorMap({
    sectors: [row('beneficiary', 'Energy', 'A1x', ['a']), row('harmed', 'Energy', 'B1x', ['a']), row('beneficiary', 'Materials', 'C1x', ['a']), row('harmed', 'Materials', 'D1x', ['a'])],
    companies: [],
  })
  assert.ok(sectorMapSummary(map).endsWith('Energy and Materials have industries on both sides.'))
}

// ---- the frozen fixtures and the published boards: every row is on the map once, every tie resolves ----
for (const rel of ['frameworks/screener/fixtures/theme_board.json', 'screener/themes/board.json', 'frameworks/commodity/fixtures/theme_board.json', 'commodity/themes/board.json']) {
  const board = loaded(rel)
  let tied = 0
  for (const theme of board.themes) {
    const map = buildSectorMap(theme)
    const rows = map.lanes.flatMap((l) => [...l.gains, ...l.loses])
    assert.equal(rows.length, theme.sectors.length, `${rel} ${theme.theme_id}: no row dropped or repeated`)
    assert.equal(new Set(rows.map((r) => r.key)).size, rows.length)
    assert.ok(map.lanes.every((l) => l.gains.every((r) => r.row.side === 'beneficiary' && r.row.sector === l.sector) && l.loses.every((r) => r.row.side === 'harmed' && r.row.sector === l.sector)))
    assert.equal(map.lanes.length + map.untouched.length, GICS_SECTORS.length, 'every standard sector is either a band or listed as not named')
    assert.ok(rows.every((r) => r.blocks <= map.scale && map.scale <= MAX_BLOCKS))
    for (const c of theme.companies) {
      assert.ok(c.sector, `${rel} ${theme.theme_id}: ${c.name} is filed under a sector`)
      const index = companyRowIndex(theme, c)
      if (c.sub_sector) { assert.ok(index >= 0, `${c.name}: its tie resolves`); tied++ } else assert.equal(index, -1)
    }
    assert.equal(rows.reduce((n, r) => n + r.companies.length, 0), theme.companies.filter((c) => c.sub_sector).length)
  }
  assert.ok(tied > 0, `${rel} has at least one company tied to the map`)
}

console.log('sectorMap: ok')
