// The scoring program of the historical test (PROTOCOL.md, sections 6 and 8). Written before any result was opened.
//   node score.mjs                  reads frozen/*.json and industry-returns.json, writes industry-results.json
//   extract(csv, cutoffs)           makes industry-returns.json from the library's file; it ran in a browser, because the
//                                   machine this was built on may not open the library's site
export const INDUSTRIES = 'Agric Food Soda Beer Smoke Toys Fun Books Hshld Clths Hlth MedEq Drugs Chems Rubbr Txtls BldMt Cnstr Steel FabPr Mach ElcEq Autos Aero Ships Guns Gold Mines Coal Oil Util Telcm PerSv BusSv Hardw Softw Chips LabEq Paper Boxes Trans Whlsl Rtail Meals Banks Insur RlEst Fin Other'.split(' ')

const add = (month, n) => { const i = Math.floor(month / 100) * 12 + (month % 100) - 1 + n; return Math.floor(i / 12) * 100 + (i % 12) + 1 }
export function extract(csv, cutoffs) {
  const lines = csv.split(/\r?\n/)
  const table = (heading) => {
    const at = lines.findIndex((l) => l.trim().startsWith(heading)); if (at < 0) throw new Error(`No table: ${heading}`)
    const names = lines[at + 1].split(',').slice(1).map((s) => s.trim())
    if (names.join() !== INDUSTRIES.join()) throw new Error(`Other industries than expected: ${names}`)
    const rows = new Map()
    for (let i = at + 2; /^\s*\d{6},/.test(lines[i] ?? ''); i++) { const [m, ...v] = lines[i].split(','); rows.set(Number(m), v.map(Number)) }
    return rows
  }
  const returns = table('Average Value Weighted Returns -- Monthly'); const firms = table('Number of Firms in Portfolios'); const size = table('Average Firm Size')
  const over = (from, to, i) => {
    let v = 1
    for (let m = from; m <= to; m = add(m, 1)) { const r = returns.get(m)?.[i]; if (r === undefined || r <= -99) return null; v *= 1 + r / 100 }
    return Math.round((v - 1) * 1e5) / 1e3
  }
  return Object.fromEntries(cutoffs.map((day) => {
    const month = Number(day.slice(0, 7).replace('-', ''))
    return [day, Object.fromEntries(INDUSTRIES.map((name, i) => [name, {
      before12: over(add(month, -11), month, i), next6: over(add(month, 1), add(month, 6), i), next12: over(add(month, 1), add(month, 12), i),
      firms: firms.get(month)[i], value: Math.round(firms.get(month)[i] * size.get(month)[i]),
    }]))]
  }))
}

/** What every voice says about one industry: its own narrower words have been put first by whoever filled in the file. */
export function votes(voices) {
  const count = {}
  for (const v of voices) {
    const said = (key) => new Set((v[key] ?? []).flatMap((x) => x.industries))
    const [yes, no, both] = [said('favours'), said('avoids'), said('mixed')]
    for (const i of new Set([...yes, ...no, ...both])) {
      if (!INDUSTRIES.includes(i)) throw new Error(`${v.voice}: no industry ${i}`)
      const c = (count[i] ??= { favour: [], avoid: [], mixed: [] })
      c[both.has(i) || yes.has(i) && no.has(i) ? 'mixed' : yes.has(i) ? 'favour' : 'avoid'].push(v.voice)
    }
  }
  return count
}
/** THEME_BOARD.md section 3, for one industry, in whole numbers. `least`: how many voices it takes, 3 by the rule. */
export function label({ favour, avoid, mixed }, least = 3) {
  const [f, a] = [favour.length, avoid.length]; const n = f + a + mixed.length
  if (f >= least && f * 5 >= n * 3 && a * 4 < n) return 'winner'
  if (a >= least && a * 5 >= n * 3 && f * 4 < n) return 'loser'
  return f >= least || a >= least ? 'divided' : 'too few'
}

export function random(seed) { // mulberry32
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const round = (v) => (v === null ? null : Math.round(v * 10) / 10)
export function group(data, names, key, equal = false) {
  const has = names.filter((i) => data[i][key] !== null); if (!has.length) return null
  const w = (i) => (equal ? 1 : data[i].value); const all = has.reduce((s, i) => s + w(i), 0)
  return has.reduce((s, i) => s + w(i) * data[i][key], 0) / all
}
/** One side minus the other, and null where either has no number: in JavaScript null minus null is 0, which would read as a result. */
export const minus = (a, b) => (a === null || b === null ? null : a - b)
/** Winners minus losers. Where one side is empty the whole market stands in for it. */
const gap = (data, win, lose, key, equal) => {
  if (!win.length && !lose.length) return null
  const market = group(data, INDUSTRIES, key, equal)
  return minus(win.length ? group(data, win, key, equal) : market, lose.length ? group(data, lose, key, equal) : market)
}
export function scoreDate(data, win, lose, seed = 20261231, draws = 10000) {
  const out = {}
  for (const key of ['next12', 'next6']) for (const equal of [false, true]) {
    const mine = gap(data, win, lose, key, equal); const market = group(data, INDUSTRIES, key, equal)
    const next = random(seed); let worse = 0; let drawn = 0
    if (mine !== null) for (let d = 0; d < draws; d++) {
      const pool = [...INDUSTRIES]
      for (let i = 0; i < win.length + lose.length; i++) { const j = i + Math.floor(next() * (pool.length - i)); [pool[i], pool[j]] = [pool[j], pool[i]] }
      const other = gap(data, pool.slice(0, win.length), pool.slice(win.length, win.length + lose.length), key, equal)
      if (other !== null) { drawn++; if (other < mine) worse++ }
    }
    const ranked = [...INDUSTRIES].sort((a, b) => data[b].before12 - data[a].before12)
    out[key + (equal ? '_equal' : '')] = { winners: round(group(data, win, key, equal)), losers: round(group(data, lose, key, equal)), market: round(market), gap: round(mine),
      beats_random_pct: drawn ? round(worse / drawn * 100) : null,
      last_year_gap: mine === null ? null : round(gap(data, ranked.slice(0, win.length), lose.length ? ranked.slice(-lose.length) : [], key, equal)),
      opposite_of_last_year_gap: mine === null ? null : round(gap(data, win.length ? ranked.slice(-win.length) : [], ranked.slice(0, lose.length), key, equal)) }
  }
  const known = INDUSTRIES.filter((i) => data[i].next12 !== null); const middle = known.map((i) => data[i].next12).sort((a, b) => a - b)[Math.floor(known.length / 2)]
  const beyond = (names, test) => { const has = names.filter((i) => known.includes(i)); return names.length && !has.length ? null : `${has.filter((i) => test(data[i].next12)).length} of ${has.length}` }
  return { ...out, winners_above_middle: beyond(win, (v) => v > middle), losers_below_middle: beyond(lose, (v) => v < middle) }
}

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('score.mjs')) {
  const fs = await import('node:fs'); const here = new URL('.', import.meta.url).pathname
  const returns = fs.existsSync(`${here}industry-returns.json`) ? JSON.parse(fs.readFileSync(`${here}industry-returns.json`, 'utf8')) : null
  const run = (folder, only = () => true, least = 3) => {
    const results = {}
    for (const file of fs.readdirSync(`${here}${folder}`).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort()) {
      const { cutoff, voices } = JSON.parse(fs.readFileSync(`${here}${folder}/${file}`, 'utf8'))
      const count = votes(voices.filter(only)); const by = (l) => Object.keys(count).filter((i) => label(count[i], least) === l).sort()
      const [win, lose] = [by('winner'), by('loser')]
      results[cutoff] = { voices: voices.filter(only).length, winners: win, losers: lose, divided: by('divided'), too_few: by('too few'), votes: Object.fromEntries(Object.entries(count).map(([i, c]) => [i, `${c.favour.length} for, ${c.avoid.length} against, ${c.mixed.length} in two minds`])),
        ...(returns ? { result: scoreDate(returns[cutoff], win, lose) } : {}) }
    }
    if (!returns) return { dates: results }
    const done = Object.values(results).map((r) => r.result); const gaps = done.map((r) => r.next12.gap); const share = done.map((r) => r.next12.beats_random_pct ?? 0)
    const summary = { dates: done.length, dates_with_a_number: gaps.filter((g) => g !== null).length, winners_beat_losers: gaps.filter((g) => g > 0).length, average_share_of_random_pairs_beaten: round(share.reduce((s, x) => s + x, 0) / share.length), the_same_without_dates_that_have_no_number: round(share.reduce((s, x) => s + x, 0) / gaps.filter((g) => g !== null).length) }
    summary.verdict = summary.winners_beat_losers >= 5 && summary.average_share_of_random_pairs_beaten >= 75 ? 'passes the bar set beforehand' : 'no evidence that it adds anything'
    return { summary, dates: results }
  }
  const main = run('frozen')
  // The four other readings named in CHANGES.md, entry 5. They show how much hangs on one choice; the verdict is the main one's.
  const other = { only_houses_on_todays_list: run('frozen', (v) => v.on_todays_list), first_reader_alone: run('frozen/first-reading'), two_voices_enough: run('frozen', undefined, 2), four_voices_needed: run('frozen', undefined, 4) }
  if (returns) {
    fs.writeFileSync(`${here}industry-results.json`, JSON.stringify({ ...main, other_readings: other }, null, 1) + '\n')
    console.log(JSON.stringify([main, ...Object.values(other)].map((r) => r.summary), null, 1))
  } else for (const [name, r] of Object.entries({ main, ...other })) { console.log(`\n${name}`); for (const [d, x] of Object.entries(r.dates)) console.log(` ${d}  up: ${x.winners.join(' ') || 'none'}  | down: ${x.losers.join(' ') || 'none'}  | divided: ${x.divided.join(' ') || 'none'}`) }
}
