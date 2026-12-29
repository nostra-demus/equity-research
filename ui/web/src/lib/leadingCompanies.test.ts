// The leading-companies helpers (lib/leadingCompanies.ts), on the frozen fixtures.
// Run: npx tsx src/lib/leadingCompanies.test.ts
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { companyGroups, companyReach, hasLeadingCompanies } from './leadingCompanies'
import { parseThemeBoard, type ThemeBoard } from '../../../shared/theme-board'

const read = (rel: string): ThemeBoard => {
  const r = parseThemeBoard(JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../../../../${rel}`, import.meta.url)), 'utf8')))
  assert.ok(r.ok, `${rel} meets the contract`)
  return r.board
}
const board = read('frameworks/commodity/fixtures/theme_board.json')

// Only a board that lists companies for their size gets the view; the Screener's names only what a source names.
assert.equal(hasLeadingCompanies(board), true)
assert.equal(hasLeadingCompanies(read('frameworks/screener/fixtures/theme_board.json')), false)

const groups = companyGroups(board)
const reach = companyReach(board)
const names = new Set(board.themes.flatMap((t) => t.companies.map((c) => c.name)))
assert.equal(reach.companies, names.size)
assert.equal(reach.countries, new Set(board.themes.flatMap((t) => t.companies.map((c) => c.country))).size)
assert.deepEqual(new Set(groups.flatMap((g) => g.industries.flatMap((i) => i.companies.map((c) => c.name)))), names, 'every company is listed')
for (const g of groups) {
  assert.equal(g.companies, new Set(g.industries.flatMap((i) => i.companies.map((c) => c.name))).size)
  for (const i of g.industries) {
    assert.equal(new Set(i.companies.map((c) => c.name)).size, i.companies.length, `${i.name}: no company twice`)
    for (const c of i.companies) {
      const own = board.themes.filter((t) => t.companies.some((x) => x.name === c.name))
      assert.deepEqual(c.themes.map((t) => t.theme.theme_id), own.map((t) => t.theme_id), `${c.name}: every theme that touches it, in board order`)
      for (const t of c.themes) assert.equal(t.side, t.theme.companies.find((x) => x.name === c.name)!.side)
      assert.equal(!!c.proof, own.some((t) => t.companies.some((x) => x.name === c.name && x.proof_of_scale)) && !!c.proof)
    }
  }
}
// A miner of two metals shows both themes, each with its own side.
assert.ok(groups.some((g) => g.industries.some((i) => i.companies.some((c) => c.themes.length > 1))), 'the fixture holds a company in two themes')

// A size recorded on a later row of the same industry is not lost.
{
  const cut: ThemeBoard = structuredClone(board)
  const theme = cut.themes.find((t) => t.companies.some((c) => c.proof_of_scale))!
  const big = theme.companies.find((c) => c.proof_of_scale)!
  const { proof_of_scale: _, ...bare } = big
  cut.themes = [{ ...theme, companies: [{ ...bare, source_refs: [theme.views[0].source_id] }, big] }]
  assert.deepEqual(companyGroups(cut).flatMap((g) => g.industries.flatMap((i) => i.companies)).map((c) => [c.name, !!c.proof]), [[big.name, true]])
}

console.log('leadingCompanies.test.ts: ok')
