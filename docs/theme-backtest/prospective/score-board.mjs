// Scores one saved themes board by its manifest, which was written before the first day it is about.
//   node score-board.mjs                       checks that the saved board and its manifest are the ones that were frozen, and lists what they expect
//   node score-board.mjs --returns <file>      the same with results: the file is made by extract(csv, ['<window start>']) in ../score.mjs
// Never writes into a saved folder. answers.json is written by hand, one line for each measured sentence.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { INDUSTRIES, group, label, minus, scoreDate, votes } from '../score.mjs'

const HERE = new URL('.', import.meta.url).pathname
/** The boards that were saved, by their SHA-256 and that of their manifest. A new one gets a line. A line is never changed. */
export const SAVED = {
  '2026-12-28': { board: '133e5d21a221e33d', manifest: 'd3c2f5d6a9c189f4' },
}
const ANSWERS = ['true', 'partly true', 'false', 'cannot be told']
const read = (file) => fs.readFileSync(`${HERE}${file}`)
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

export function saved(day) {
  const manifest = read(`${day}/manifest.json`); const m = JSON.parse(manifest); const board = read(`${day}/${m.board.file}`)
  if (hash(board) !== m.board.sha256 || !m.board.sha256.startsWith(SAVED[day].board)) throw new Error(`${day}: the saved board was changed`)
  if (!hash(manifest).startsWith(SAVED[day].manifest)) throw new Error(`${day}: the manifest was changed`)
  const b = JSON.parse(board)
  m.themes.forEach((t, i) => {
    const on = b.themes[i]; const rows = on?.sectors ?? []
    if (on?.theme_id !== t.theme_id || rows.length !== t.rows.length || rows.some((r, j) => r.sub_sector !== t.rows[j].sub_sector || r.side !== t.rows[j].side)) throw new Error(`${day}: ${t.theme_id} is not as on the board`)
    for (const r of t.rows) for (const x of r.industries) if (!INDUSTRIES.includes(x)) throw new Error(`${day}: no industry ${x}`)
  })
  return m
}
/** The themes as voices, so that the historical test's own rule (score.mjs) can name the winners and losers. */
export const voicesOf = (m, whole = false) => m.themes.map((t) => {
  const side = (s) => t.rows.filter((r) => r.side === s && (!whole || r.fit === 'whole')).map((r) => ({ industries: r.industries }))
  return { voice: t.theme_id, favours: side('beneficiary'), avoids: side('harmed') }
})
export function expected(m, whole) {
  const count = votes(voicesOf(m, whole)); const by = (l) => Object.keys(count).filter((i) => label(count[i]) === l).sort()
  return { winners: by('winner'), losers: by('loser'), divided: by('divided') }
}
export function score(m, returns, answers = {}) {
  const data = returns[m.window.start]; if (!data) throw new Error(`No returns for ${m.window.start}`)
  const one = (whole) => { const e = expected(m, whole); return { ...e, result: e.winners.length || e.losers.length ? scoreDate(data, e.winners, e.losers) : null } }
  const by_theme = voicesOf(m).map((v) => {
    const c = votes([v]); const pick = (k) => Object.keys(c).filter((i) => c[i][k].length); const [gain, lose] = [pick('favour'), pick('avoid')]
    const gap = (key) => { const d = gain.length && lose.length ? minus(group(data, gain, key), group(data, lose, key)) : null; return d === null ? null : Math.round(d * 10) / 10 }
    return { theme_id: v.voice, gain, lose, gap_12_months: gap('next12'), gap_6_months: gap('next6') }
  })
  const sentences = m.themes.filter((t) => t.measure).map((t) => {
    const a = answers[t.theme_id]; if (a && !ANSWERS.includes(a.answer)) throw new Error(`${t.theme_id}: ${a.answer} is no answer`)
    const more = t.sources.agree > t.sources.disagree
    return { theme_id: t.theme_id, stand_in: t.measure.stand_in, answer: a?.answer ?? 'not read yet', majority_right: !a || a.answer === 'cannot be told' ? null : a.answer === 'partly true' ? 'partly true' : (a.answer === 'true') === more ? 'yes' : 'no' }
  })
  return { board: m.board.as_of, main: one(false), only_rows_that_name_a_whole_industry: one(true), by_theme, sentences }
}

if (process.argv[1]?.endsWith('score-board.mjs')) {
  const at = process.argv.indexOf('--returns'); const returns = at > 0 ? JSON.parse(fs.readFileSync(process.argv[at + 1], 'utf8')) : null
  for (const day of Object.keys(SAVED)) {
    const m = saved(day); const answers = fs.existsSync(`${HERE}${day}/answers.json`) ? JSON.parse(read(`${day}/answers.json`)) : {}
    console.log(JSON.stringify(returns ? score(m, returns, answers) : { board: day, unchanged: true, measured: m.themes.filter((t) => t.measure).length, main: expected(m), only_rows_that_name_a_whole_industry: expected(m, true) }, null, 1))
  }
}
