// The company part of the historical test (PROTOCOL.md section 8). Runs on a page of www.sec.gov, because the machine it
// was written on may not open that site. Keeps what it read in the browser's own store, so a second run reads nothing again.
globalThis.NT = (() => {
  const SALES = ['Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense'] // SalesRevenueNet: the usual name until 2018
  const DEBT = ['LongTermDebtNoncurrent', 'LongTermDebt', 'LongTermDebtAndCapitalLeaseObligations']
  const TAGS = [...SALES, 'NetIncomeLoss', 'StockholdersEquity', ...DEBT, 'WeightedAverageNumberOfDilutedSharesOutstanding', 'EntityCommonStockSharesOutstanding', 'MinorityInterest']
  const FORMS = new Set(['10-K', '10-Q', '10-KT', '10-QT', '10-K405'])
  // --- files
  const files = async (url) => {
    const res = await fetch(url); if (!res.ok) throw new Error(`${res.status} ${url}`)
    const buf = await res.arrayBuffer(); const d = new DataView(buf); const out = {}
    let e = buf.byteLength - 22; while (d.getUint32(e, true) !== 0x06054b50) e--
    let p = d.getUint32(e + 16, true)
    for (let i = d.getUint16(e + 10, true); i > 0; i--) {
      const [method, size, n, x, c, at] = [d.getUint16(p + 10, true), d.getUint32(p + 20, true), d.getUint16(p + 28, true), d.getUint16(p + 30, true), d.getUint16(p + 32, true), d.getUint32(p + 42, true)]
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, n)); const from = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true)
      out[name.toLowerCase()] = async (line) => {
        let s = new Blob([new Uint8Array(buf, from, size)]).stream(); if (method === 8) s = s.pipeThrough(new DecompressionStream('deflate-raw'))
        const r = s.pipeThrough(new TextDecoderStream('latin1')).getReader(); let rest = ''
        for (;;) { const { value, done } = await r.read(); if (done) break; const parts = (rest + value).split('\n'); rest = parts.pop(); for (const l of parts) line(l) }
        if (rest) line(rest)
      }
      p += 46 + n + x + c
    }
    return out
  }
  const db = () => new Promise((ok, no) => { const q = indexedDB.open('theme-test', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error) })
  const kept = async (key, make) => {
    const d = await db(); const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
    const had = await ask(d.transaction('k').objectStore('k').get(key)); if (had) return had
    const made = await make(); await ask(d.transaction('k', 'readwrite').objectStore('k').put(made, key)); return made
  }
  // --- accounts, as first filed in one quarter: { filings: [cik, name, sic, form, period, filed, prefix], facts: [filing, tag, yyyymm, quarters, value] }
  const accounts = (q) => kept(`accounts ${q}`, async () => {
    const zip = await files(`/files/dera/data/financial-statement-data-sets/${q}.zip`); const filings = []; const facts = []; const at = new Map(); let head = null
    await zip['sub.txt']((l) => {
      const c = l.replace(/\r$/, '').split('\t'); if (!head) { head = Object.fromEntries(c.map((n, i) => [n, i])); return }
      if (!FORMS.has(c[head.form])) return
      at.set(c[head.adsh], filings.length); filings.push([Number(c[head.cik]), c[head.name], c[head.sic], c[head.form], c[head.period], c[head.filed], (c[head.instance] ?? '').match(/^([a-z]{1,5})-\d{8}/)?.[1]?.toUpperCase() ?? ''])
    })
    head = null; const tags = new Map(TAGS.map((t, i) => [t, i]))
    await zip['num.txt']((l) => {
      if (!head) { head = Object.fromEntries(l.replace(/\r$/, '').split('\t').map((n, i) => [n, i])); return }
      const a = l.indexOf('\t'); const b = l.indexOf('\t', a + 1); const t = tags.get(l.slice(a + 1, b)); if (t === undefined) return
      const c = l.replace(/\r$/, '').split('\t'); const f = at.get(c[0])
      if (f === undefined || c[head.coreg] || c[head.segments] || !/^(USD|shares)$/.test(c[head.uom]) || c[head.value] === '') return
      facts.push([f, t, Number(c[head.ddate].slice(0, 6)), Number(c[head.qtrs]), Number(c[head.value])])
    })
    return { filings, facts }
  })
  // --- prices: every line of one fails list with a price: [day, cusip, symbol, text, price]
  const prices = (url) => kept(`prices ${url.split('/').pop()}`, async () => {
    const zip = await files(url); const rows = []
    for (const read of Object.values(zip)) await read((l) => { const c = l.split('|'); const p = Number(c[5]); if (/^\d{8}$/.test(c[0]) && p > 0) rows.push([Number(c[0]), c[1], c[2], c[4], p]) })
    return rows
  })
  // --- one company
  const step = (m, n) => { const i = Math.floor(m / 100) * 12 + (m % 100) - 1 + n; return Math.floor(i / 12) * 100 + (i % 12) + 1 }
  const book = (facts, end) => {
    const v = (tag, m, q) => facts.get(`${TAGS.indexOf(tag)}|${m}|${q}`)
    const quarter = (tag, m) => { const x = v(tag, m, 1); if (x !== undefined) return x; const [y, n] = [v(tag, m, 4), v(tag, step(m, -3), 3)]; return y !== undefined && n !== undefined ? y - n : null }
    const year = (tag, m) => {
      const x = v(tag, m, 4); if (x !== undefined) return x
      for (const q of [3, 2, 1]) { const [a, b, c] = [v(tag, step(m, -3 * q), 4), v(tag, m, q), v(tag, step(m, -12), q)]; if (a !== undefined && b !== undefined && c !== undefined) return a + b - c }
      return null
    }
    let sales = null // the widest name is the total
    for (const t of SALES) { const [n, p] = [quarter(t, end), quarter(t, step(end, -12))]; if (n !== null && n >= 0 && p > 0 && (!sales || n > sales.now)) sales = { now: n, prior: p } }
    const equity = v('StockholdersEquity', end, 0); const debt = DEBT.map((t) => v(t, end, 0)).find((x) => x !== undefined)
    const average = v('WeightedAverageNumberOfDilutedSharesOutstanding', end, 1) ?? v('WeightedAverageNumberOfDilutedSharesOutstanding', end, 4) ?? v('WeightedAverageNumberOfDilutedSharesOutstanding', end, 3) ?? v('WeightedAverageNumberOfDilutedSharesOutstanding', end, 2)
    const cover = [0, 1, 2, 3, 4].map((n) => v('EntityCommonStockSharesOutstanding', step(end, n), 0)).filter((x) => x > 0).pop()
    const most = Math.max(average ?? 0, cover ?? 0); const others = v('MinorityInterest', end, 0)
    const shares = most > 0 && most <= 1.5 * Math.min(average || most, cover ?? most) && !(others !== undefined && equity !== undefined && others > (equity + others) / 3) ? most : null
    return { sales, income: year('NetIncomeLoss', end), equity, debt, shares }
  }
  const words = (s) => s.toUpperCase().replace(/&AMP;/g, '&').replace(/[.,'()/]/g, ' ').replace(/^THE /, '').split(/[\s;-]+/).filter(Boolean)
  const same = (a, b) => { const [x, y] = [words(a), words(b)]; if (!x.length || !y.length) return false; const [p, q] = [x[0], y[0]]; return p === q || Math.min(p.length, q.length) >= 4 && (p.startsWith(q) || q.startsWith(p)) || (x[0] + (x[1] ?? '')) === q || p === y[0] + (y[1] ?? '') }
  const day = (n) => Date.UTC(Math.floor(n / 1e4), Math.floor(n / 100) % 100 - 1, n % 100) / 864e5
  /** Every company of $2bn and more at the cutoff, with its three numbers. `urls`: the fails lists of the cutoff's month. */
  const universe = async (cutoff, quarters, urls, industryOf) => {
    const T = Number(cutoff.replace(/-/g, '')); const last = new Map(); const byName = new Map()
    for (const u of urls) for (const [d, cusip, symbol, text, price] of await prices(u)) {
      if (d > T || day(T) - day(d) > 30) continue
      const had = last.get(symbol); if (!had || d >= had.d) last.set(symbol, { d, cusip, symbol, text, price })
    }
    for (const x of last.values()) if (!/\b(PFD|PREF|WTS?|WARRANTS?|UNITS?|RTS?|NOTES?|ETF|FUND|TR UNIT)\b/i.test(x.text)) { const k = words(x.text).slice(0, 2).join(' '); byName.set(k, [...(byName.get(k) ?? []), x]) }
    const firms = new Map()
    for (const q of quarters) {
      const { filings, facts } = await accounts(q)
      const mine = filings.map(([cik, name, sic, form, period, filed, prefix]) => { if (Number(filed) > T) return null; const f = firms.get(cik) ?? { cik, facts: new Map(), prefixes: [], period: 0, filed: 0 }; firms.set(cik, f)
        if (prefix) f.prefixes.unshift(prefix); const p = Number(period.slice(0, 6)); if (p > f.period || p === f.period && Number(filed) >= f.filed) Object.assign(f, { name, sic, form, period: p, filed: Number(filed) }); return { f, filed: Number(filed) } })
      for (const [i, t, m, n, v] of facts) { const o = mine[i]; if (!o) continue; const k = `${t}|${m}|${n}`; const was = o.f.facts.get(k + '@'); if (was === undefined || o.filed >= was) { o.f.facts.set(k, v); o.f.facts.set(k + '@', o.filed) } }
    }
    const count = { filers: firms.size, shell_or_fund: 0, old: 0, no_price: 0, no_price_large: [], no_shares: 0, small: 0 }; const by = new Map()
    for (const f of firms.values()) {
      if (/^(6770|6726|6799)$/.test(f.sic) || !f.sic) { count.shell_or_fund++; continue }
      if (day(T) - day(f.period * 100 + 28) > 200) { count.old++; continue }
      const b = book(f.facts, f.period)
      let x = f.prefixes.map((p) => last.get(p)).find((r) => r && same(f.name, r.text)); let how = 'symbol'
      if (!x) { const c = byName.get(words(f.name).slice(0, 2).join(' ')) ?? []; if (c.length === 1) { x = c[0]; how = 'name' } }
      if (!x) { count.no_price++; if ((b.equity ?? 0) > 2e9) count.no_price_large.push(f.name); continue }
      if (!b.shares) { count.no_shares++; continue }
      const size = b.shares * x.price; if (size < 2e9) { count.small++; continue }
      const sic = Number(f.sic); const bank = sic >= 6000 && sic < 6500; const trust = sic === 6798
      const invested = bank ? b.equity : b.equity !== undefined && b.debt !== undefined ? b.equity + b.debt : undefined
      const back = b.income !== null && invested > 0 ? b.income / invested * 100 : null; const loss = !trust && b.income !== null && b.income < 0
      const pe = !trust && b.income > 0 ? size / b.income : null; const growth = b.sales ? (b.sales.now / b.sales.prior - 1) * 100 : null
      const tests = [back === null ? null : back >= 15, loss ? false : pe === null ? null : pe <= 30, growth === null ? null : growth >= 10]
      const row = { cik: f.cik, name: f.name, symbol: x.symbol, cusip: x.cusip, sic, industry: industryOf(sic), size: Math.round(size / 1e6), price: x.price, price_day: x.d, how, back, pe, growth, loss, tests, pass: tests.every((t) => t !== false), known: tests.every((t) => t !== null), filed: f.filed }
      const had = by.get(x.symbol); if (!had || row.filed > had.filed) by.set(x.symbol, row)
    }
    return { count, rows: [...by.values()].sort((a, b) => b.size - a.size) }
  }
  const industries = (text) => { const r = text.split(' ').flatMap((g) => { const [n, all] = g.split(':'); return all.split(',').map((x) => { const [a, b] = x.split('-').map(Number); return [a, b ?? a, n] }) }); return (sic) => r.find(([a, b]) => sic >= a && sic <= b)?.[2] ?? 'Other' }
  return { TAGS, accounts, prices, universe, industries, book, same, words, step, day }
})()
