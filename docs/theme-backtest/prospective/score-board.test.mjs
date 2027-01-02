// node score-board.test.mjs: the saved boards are unchanged, and the scoring gives the right answer on made-up returns.
import assert from 'node:assert/strict'
import { INDUSTRIES } from '../score.mjs'
import { SAVED, expected, saved, score } from './score-board.mjs'

for (const day of Object.keys(SAVED)) {
  const m = saved(day); const e = expected(m)
  assert.ok(m.window.start >= m.board.as_of, `${day}: the period starts before the board`)
  assert.ok(e.winners.length + e.losers.length > 0)
  for (const t of m.themes) assert.ok(t.measure ? t.proposition && t.measure.sources.length : t.why_no_measure, `${t.theme_id}: neither a measure nor a reason`)
  const made = (up) => ({ [m.window.start]: Object.fromEntries(INDUSTRIES.map((i) => [i, { before12: 0, next6: up.includes(i) ? 5 : 0, next12: up.includes(i) ? 10 : 0, firms: 10, value: 100 }])) })
  const good = score(m, made(e.winners)); assert.ok(good.main.result.next12.gap > 0 && good.main.result.next12.beats_random_pct > 95)
  const bad = score(m, made(INDUSTRIES.filter((i) => !e.winners.includes(i)))); assert.ok(bad.main.result.next12.gap < 0 && bad.main.result.next12.beats_random_pct < 5)
  assert.ok(good.sentences.every((s) => s.answer === 'not read yet' && s.majority_right === null), 'nothing is answered before it is read')
  // At the first look only six months are out: twelve months stay without a number, over the board and for each theme.
  const half = made(e.winners); for (const x of Object.values(half[m.window.start])) x.next12 = null
  const look = score(m, half); assert.ok(look.main.result.next6.gap > 0); assert.ok(look.by_theme.some((t) => t.gap_6_months !== null))
  assert.deepEqual([look.main.result.next12.gap, look.main.result.next12.beats_random_pct], [null, null]); assert.ok(look.by_theme.every((t) => t.gap_12_months === null))
  const [first] = m.themes.filter((t) => t.measure); const right = first.sources.agree > first.sources.disagree
  const answered = (answer) => score(m, made([]), { [first.theme_id]: { answer } }).sentences[0].majority_right
  assert.equal(answered('true'), right ? 'yes' : 'no'); assert.equal(answered('false'), right ? 'no' : 'yes'); assert.equal(answered('cannot be told'), null)
  assert.throws(() => answered('probably'), /is no answer/)
}
console.log('ok')
