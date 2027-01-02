// Runs names-run.js again from start to end on what the browser already keeps, with the network closed, and says what came out.
// On a page of www.sec.gov, after names.js and names-run.js. Changes no rule: it only looks at what the two programs pass on.
// `keep`: symbols that names.js takes out and the frozen lists still hold (see reproduction.json).
globalThis.NTCHECK = async (SICTEXT, WIN, LOSE, keep = []) => {
  const hex = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((x) => x.toString(16).padStart(2, '0')).join('')
  const line = (o) => [o.cik, o.symbol, o.cusip, o.industry, o.size, o.price, o.price_day, o.pass ? 1 : 0].join('|')
  const mine = { ...NT }; const seen = {}; const asked = []; const net = globalThis.fetch
  globalThis.fetch = async (url) => { asked.push(String(url)); throw new Error(`the network is closed: ${url}`) }
  NT.usable = (rows) => { const ok = new Set(mine.usable(rows)); return rows.filter((r) => ok.has(r) || keep.includes(r.symbol)) }
  NT.follow = async (cutoff, list, urls) => { const all = await mine.follow(cutoff, list, urls); seen[cutoff] = { list, all }; return all }
  try {
    const results = await NTRUN(SICTEXT, WIN, LOSE); const out = {}
    for (const [cutoff, { list, all }] of Object.entries(seen)) {
      const win = new Set(WIN[cutoff]); const lose = new Set(LOSE[cutoff]); const n = (f) => list.filter(f).length; const r = Math.round
      const names = all.filter((o) => o.pass && win.has(o.industry) && o.twelve).map((o) => `${o.symbol}${o.known ? '!' : ''} ${r(o.six.change) || 0} ${r(o.twelve.change) || 0}`).sort()
      out[cutoff] = { list: list.length, pass: n((o) => o.pass), in_winner_industries: n((o) => win.has(o.industry)), in_loser_industries: n((o) => lose.has(o.industry)), names: n((o) => o.pass && win.has(o.industry)), names_with_all_three_numbers: n((o) => o.pass && o.known && win.has(o.industry)),
        sha256: await hex(list.map(line).join('\n')), names_followed_sha256: await hex(names.join('\n')), names_followed: names, taken_out_no_later_price_found: all.filter((o) => o.seen.length < 2).map((o) => o.symbol),
        results: Object.fromEntries(Object.entries(results[cutoff]).map(([k, v]) => [k, v && Object.fromEntries(Object.entries(v).map(([a, x]) => [a, r(x * 10) / 10 || 0]))])) }
    }
    return { network_requests: asked, dates: out }
  } finally { globalThis.fetch = net; Object.assign(NT, mine) }
}
/** SHA-256 of every file extract the browser keeps, so that a later run can show that it starts from the same data. */
globalThis.NTINPUTS = async () => {
  const d = await new Promise((ok, no) => { const q = indexedDB.open('theme-test', 1); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
  const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }); const out = {}
  for (const k of await ask(d.transaction('k').objectStore('k').getAllKeys())) { const text = JSON.stringify(await ask(d.transaction('k').objectStore('k').get(k))); out[k] = [text.length, [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((x) => x.toString(16).padStart(2, '0')).join('')] }
  return out
}
