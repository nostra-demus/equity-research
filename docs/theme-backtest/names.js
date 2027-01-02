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
  // --- more share counts, from the newest quarter alone: { cik: [diluted, basic, outstanding, income / earnings per share] }
  const shareCounts = (q) => kept(`shares ${q}`, async () => {
    const zip = await files(`/files/dera/data/financial-statement-data-sets/${q}.zip`); const at = new Map(); let head = null
    const NAMES = { WeightedAverageNumberOfDilutedSharesOutstanding: 'd', WeightedAverageNumberOfShareOutstandingBasicAndDiluted: 'd', WeightedAverageNumberOfSharesOutstandingBasic: 'b', CommonStockSharesOutstanding: 'o', EarningsPerShareDiluted: 'e', EarningsPerShareBasicAndDiluted: 'e', NetIncomeLoss: 'n' }
    await zip['sub.txt']((l) => {
      const c = l.replace(/\r$/, '').split('\t'); if (!head) { head = Object.fromEntries(c.map((n, i) => [n, i])); return }
      if (FORMS.has(c[head.form])) at.set(c[head.adsh], { cik: Number(c[head.cik]), period: Number(c[head.period].slice(0, 6)), filed: Number(c[head.filed]), seen: {} })
    })
    head = null
    await zip['num.txt']((l) => {
      if (!head) { head = Object.fromEntries(l.replace(/\r$/, '').split('\t').map((n, i) => [n, i])); return }
      const a = l.indexOf('\t'); const t = NAMES[l.slice(a + 1, l.indexOf('\t', a + 1))]; if (!t) return
      const c = l.replace(/\r$/, '').split('\t'); const f = at.get(c[0]); const x = Number(c[head.value]); const share = c[head.segments] ?? ''
      if (!f || c[head.coreg] || c[head.value] === '' || share && !/^ClassOfStock=[^;=]*;?$/.test(share) || Number(c[head.ddate].slice(0, 6)) !== f.period) return
      const k = t + (share ? '+' : '') + (t === 'o' ? '' : c[head.qtrs]); f.seen[k] = share ? (t === 'o' ? (f.seen[k] ?? 0) + x : Math.max(f.seen[k] ?? 0, x)) : x
    })
    const out = {}
    for (const f of [...at.values()].sort((a, b) => a.period - b.period || a.filed - b.filed)) {
      const s = f.seen; const first = (t) => { for (const n of [1, 4, 3, 2]) for (const p of ['', '+']) if (s[t + p + n] > 0) return s[t + p + n]; return null }
      const n = [1, 4, 3, 2].find((m) => s['n' + m] !== undefined && Math.abs(s['e' + m] ?? 0) >= 0.05)
      const row = [first('d'), first('b'), s.o ?? s['o+'] ?? null, n && s['n' + n] / s['e' + n] > 0 ? s['n' + n] / s['e' + n] : null]; if (row.some((x) => x > 0)) out[f.cik] = [f.period, f.filed, ...row]
    }
    return out
  })
  /** The count most others agree with, in the order diluted, basic, outstanding, income by earnings per share. A count typed in thousands is put right when another one shows it. */
  const agreed = (list) => {
    const has = list.filter((x) => x > 0); const near = (a, b) => a / b < 1.5 && b / a < 1.5; const scales = [1, 1e-3, 1e-6, 1e3, 1e6]
    const all = scales.flatMap((s) => has.map((x) => x * s)).filter((x) => x > 1e6 && x < 3e10).map((x) => [x, has.filter((y) => scales.some((s) => near(x, y * s))).length, has.filter((y) => near(x, y)).length])
    const most = Math.max(0, ...all.map((b) => b[1])); if (!most || has.length > 1 && most < 2) return null
    const best = all.filter((b) => b[1] === most); const plain = Math.max(...best.map((b) => b[2])); return best.find((b) => b[2] === plain)[0]
  }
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
  const PLAIN = new Set('INC CORP CO COMPANY GROUP HOLDINGS HLDGS HLDG LTD LIMITED PLC LLC LP TRUST TR NEW DE THE OF AND & COM COMMON STOCK CL CLASS A B C INTERNATIONAL INTL AMERICAN AMER NATIONAL NATL UNITED FIRST GENERAL CORPORATION BANCORP ENERGY FINANCIAL FINL PARTNERS'.split(' '))
  /** One telling word starts the same way in both names. Only used together with the share symbol that the company itself put in its filing. */
  const alike = (a, b) => { if (same(a, b)) return true; const [x, y] = [words(a), words(b)]; const tell = (l) => l.filter((w) => !PLAIN.has(w) && w.length > 1); const start = (p, q) => { const n = Math.min(4, p.length, q.length); return n >= 2 && p.slice(0, n) === q.slice(0, n) }
    return tell(x).some((p) => tell(y).some((q) => start(p, q))) || x.join('').slice(0, 4) === y.join('').slice(0, 4) }
  const day = (n) => Date.UTC(Math.floor(n / 1e4), Math.floor(n / 100) % 100 - 1, n % 100) / 864e5
  /** Every company of $2bn and more at the cutoff, with its three numbers. `urls`: the fails lists of the cutoff's month. */
  const universe = async (cutoff, quarters, urls, industryOf) => {
    const counts = await shareCounts(quarters.at(-1))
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
      for (const [i, t, m, n, v] of facts) { const o = mine[i]; if (!o) continue; const k = `${t}|${m}|${n}`; const was = o.f.facts.get(k + '@'); if (was === undefined || o.filed >= was) { o.f.facts.set(k, v); o.f.facts.set(k + '@', o.filed) }
        if (t < SALES.length && (n === 1 || n === 4)) o.f.sales = Math.max(o.f.sales ?? 0, n === 1 ? v * 4 : v) }
    }
    const count = { filers: firms.size, shell_or_fund: 0, old: 0, no_price: 0, no_price_large: [], no_shares: 0, no_shares_large: [], small: 0 }; const by = new Map()
    for (const f of firms.values()) {
      if (/^(6770|6726|6799)$/.test(f.sic) || !f.sic) { count.shell_or_fund++; continue }
      if (day(T) - day(f.period * 100 + 28) > 200) { count.old++; continue }
      const b = book(f.facts, f.period)
      let x = f.prefixes.map((p) => last.get(p)).find((r) => r && alike(f.name, r.text)); let how = 'symbol'
      if (!x) { const c = byName.get(words(f.name).slice(0, 2).join(' ')) ?? []; if (c.length === 1) { x = c[0]; how = 'name' } }
      if (!x) { count.no_price++; if ((b.equity ?? 0) > 2e9) count.no_price_large.push(f.name); continue }
      const more = counts[f.cik]; const usable = more && more[1] <= T && more[0] === f.period; const shares = agreed(usable ? more.slice(2) : [b.shares])
      if (!shares) { count.no_shares++; if ((b.equity ?? 0) > 1e9) count.no_shares_large.push(f.name); continue }
      const size = shares * x.price; if (size < 2e9) { count.small++; continue }
      const sic = Number(f.sic); const bank = sic >= 6000 && sic < 6500; const trust = sic === 6798
      const invested = bank ? b.equity : b.equity !== undefined && b.debt !== undefined ? b.equity + b.debt : undefined
      const back = b.income !== null && invested > 0 ? b.income / invested * 100 : null; const loss = !trust && b.income !== null && b.income < 0
      const pe = !trust && b.income > 0 ? size / b.income : null; const growth = b.sales ? (b.sales.now / b.sales.prior - 1) * 100 : null
      const tests = [back === null ? null : back >= 15, loss ? false : pe === null ? null : pe <= 30, growth === null ? null : growth >= 10]
      const row = { cik: f.cik, name: f.name, symbol: x.symbol, cusip: x.cusip, sic, industry: industryOf(sic), size: Math.round(size / 1e6), price: x.price, price_day: x.d, how, back, pe, growth, loss, tests, pass: tests.every((t) => t !== false), known: tests.every((t) => t !== null), filed: f.filed, equity: b.equity ?? 0, sales: f.sales ?? 0, shares: Math.round(shares), agree: usable ? more.slice(2).filter((y) => y > 0 && y / shares < 1.5 && shares / y < 1.5).length : 0 }
      const had = by.get(x.symbol); if (!had || row.equity > had.equity) by.set(x.symbol, row) // a group and its daughters use one symbol
    }
    return { count, rows: [...by.values()].sort((a, b) => b.size - a.size) }
  }
  /** Takes out what cannot be a company's own ordinary share or its true size: commodity funds, wrong share counts, notes and preferred shares found by name. */
  const usable = (rows) => rows.filter((r) => {
    const m = Math.max(r.equity, r.sales, 0); const s = r.size * 1e6
    return !(r.sic === 6221 || r.agree < 2 && s > 30 * m || m > 0 && r.agree < 4 && s > 100 * m || r.how === 'name' && (/^[A-Z]{2,4}PR[A-Z]?$/.test(r.symbol) || ['JSM', 'TM'].includes(r.symbol))) // JSM: notes of Navient; TM: Toyota's own share, found for its US credit company
  })
  /** What happened to each company after the cutoff: every price of its share in the lists of the next 12 months, joined by CUSIP number or by symbol with a like name. */
  const follow = async (cutoff, rows, urls) => {
    const T = Number(cutoff.replace(/-/g, '')); const cusips = new Map(); const symbols = new Map()
    const all = rows.map((r) => { const o = { ...r, seen: [[r.price_day, r.price]] }; cusips.set(r.cusip, o); symbols.set(r.symbol, o); return o })
    for (const u of urls) for (const [d, cusip, symbol, text, price] of (await prices(u)).sort((a, b) => a[0] - b[0])) {
      if (d <= T) continue
      let o = cusips.get(cusip); if (!o) { const s = symbols.get(symbol); if (s && alike(s.name, text)) { o = s; cusips.set(cusip, o); (o.new_cusip ??= []).push(`${d} ${cusip}`) } }
      if (!o) continue
      if (!symbols.has(symbol)) { symbols.set(symbol, o); (o.new_symbol ??= []).push(`${d} ${symbol}`) }
      if (o.seen.at(-1)[0] !== d) o.seen.push([d, price])
    }
    for (const o of all) { o.jumps = []; for (let i = 1; i < o.seen.length; i++) { const [[a, p], [b, q]] = [o.seen[i - 1], o.seen[i]]; if (q / p < 0.72 || q / p > 1.4) o.jumps.push([a, p, b, q]) } }
    return all
  }
  /** Price change from the cutoff to the end of month `n`. `splits`: { symbol: [[first day at the new price, new shares per old one]] }. */
  const outcome = (cutoff, o, n, splits = {}) => {
    const end = step(Number(cutoff.slice(0, 7).replace('-', '')), n) * 100 + 31; const upTo = o.seen.filter(([d]) => d <= end); const [d, p] = upTo.at(-1)
    const factor = (splits[o.symbol] ?? []).filter(([from]) => from > o.price_day && from <= d).reduce((f, [, x]) => f * x, 1)
    return { change: (p * factor / o.price - 1) * 100, last: d, stopped: day(Math.floor(end / 100) * 100 + 28) - day(d) > 30 }
  }
  const industries = (text) => { const r = text.split(' ').flatMap((g) => { const [n, all] = g.split(':'); return all.split(',').map((x) => { const [a, b] = x.split('-').map(Number); return [a, b ?? a, n] }) }); return (sic) => r.find(([a, b]) => sic >= a && sic <= b)?.[2] ?? 'Other' }
  return { TAGS, accounts, prices, universe, industries, book, same, alike, agreed, words, step, day, shareCounts, usable, follow, outcome }
})()
