// Runs the company part on a page of www.sec.gov after names.js. SICTEXT is the text of sic-49.txt.
// Splits were found from jumps in the price and confirmed by the share count in the company's next report (data.sec.gov);
// split-offs and special payouts by a jump with an unchanged share count.
globalThis.NTRUN = async (SICTEXT, WIN, LOSE) => {
  const PLAN = { '2012-12-31': '2012q1 2012q2 2012q3 2012q4', '2015-12-31': '2015q1 2015q2 2015q3 2015q4', '2019-12-31': '2019q1 2019q2 2019q3 2019q4', '2020-03-31': '2019q2 2019q3 2019q4 2020q1', '2021-12-31': '2021q1 2021q2 2021q3 2021q4' }
  const SPLITS = { // symbol, new shares for one old, first day at the new price
    '2012-12-31': 'GILD 2 130131,CL 2 130521,BEN 3 130731,CRM 4 130423,NBL 2 130603,WFM 2 130604,VFC 4 131227,LO 3 130122,CERN 2 130705,FISV 2 131220,DVA 2 130912,COG 2 130820,BWA 2 131220,TRMB 2 130326,FLS 3 130627,TSCO 2 131002,OGE 2 130708,MD 2 131223,JAH 1.5 130322,SIX 2 130702,FLO 1.5 130625,ELS 2 130719,DSW 2 131107,PRA 2 130103,MMS 2 130705,WWW 2 131107',
    '2015-12-31': 'BFB 2 160824,MNST 3 161114,ICE 5 161109,HRL 2 160216,UA 2 160413,LNT 2 160525,AOS 2 161007,CHD 2 160908,SSNC 2 160630,TTC 2 160922,HOMB 2 160614,AFSI 2 160208,EVHC 0.334 161205', // EVHC: exchanged in a merger
    '2019-12-31': 'AAPL 4 200902,NEE 4 201029,TSLA 5 200902,EW 3 200603,MKC 2 201203,ROL 1.5 201215,TREX 2 200917,POWI 2 200821,SF 1.5 201221,TPX 4 201127,VER 0.2 201222',
    '2020-03-31': 'AAPL 4 200902,NEE 4 201029,TSLA 5 200902,EW 3 200603,APH 2 210309,MKC 2 201203,ROL 1.5 201215,TREX 2 200917,POWI 2 200821,SF 1.5 201221,TPX 4 201127,VRNS 3 210317,VER 0.2 201222,LSI 1.5 210201',
    '2021-12-31': 'GOOG 20 220720,AMZN 20 220608,TSLA 3 220829,FTNT 5 220624,DXCM 4 220615,PANW 3 220916,CPRT 2 221108,NDAQ 3 220831,TECH 4 221202,GME 4 220726,MFA 0.25 220407,NLY 0.25 220928,TWO 0.25 221104,DBRG 0.25 220825',
  }
  const PART_SPLIT_OFF = { '2012-12-31': 'ABT NWS LMCA PENN DF NRGY', '2015-12-31': 'AA HTZ YUM MTW LMCA VC', '2019-12-31': 'SNX ARNC IAC NLOK IR AIV AAN QRTEA UTX', '2020-03-31': 'ARNC IAC AIV SNX VRNT QRTEA UTX', '2021-12-31': 'POST XPO AMC' }
  const url = (ym, half) => `${ym <= 201706 ? '/files/data/frequently-requested-foia-document-fails-deliver-data/' : ym >= 202002 && ym <= 202004 ? '/files/node/add/data_distribution/' : '/files/data/fails-deliver-data/'}cnsfails${ym}${half}.zip`
  const lists = (ym) => ['a', 'b'].map((h) => url(ym, h)); const out = {}
  for (const [cutoff, quarters] of Object.entries(PLAN)) {
    const month = Number(cutoff.slice(0, 7).replace('-', '')); const T = Number(cutoff.replace(/-/g, ''))
    const list = NT.usable((await NT.universe(cutoff, quarters.split(' '), lists(month), NT.industries(SICTEXT))).rows)
    const all = await NT.follow(cutoff, list, Array.from({ length: 12 }, (_, i) => lists(NT.step(month, i + 1))).flat())
    const splits = {}; for (const s of SPLITS[cutoff].split(',')) { const [y, x, d] = s.split(' '); (splits[y] ??= []).push([20000000 + Number(d), Number(x)]) }
    // one symbol used by two companies in turn: Caesars and Eldorado in July 2020, Biohaven old and new in October 2022
    const get = (s) => all.find((o) => o.symbol === s); const old = get('CZR'); const eri = get('ERI')
    if (old && T < 20200720) { const later = old.seen.filter(([d]) => d >= 20200721); old.seen = old.seen.filter(([d]) => d < 20200721); if (eri) eri.seen = eri.seen.filter(([d]) => d < 20200721).concat(later) }
    if (T === 20211231 && get('BHVN')) get('BHVN').seen = get('BHVN').seen.filter(([d]) => d < 20221006)
    for (const o of all) for (let i = 1; i < o.seen.length - 1; i++) { const [a, b, c] = [o.seen[i - 1][1], o.seen[i][1], o.seen[i + 1][1]]; if ((b / a > 1.9 || b / a < 0.53) && c / a > 0.85 && c / a < 1.18) o.seen.splice(i--, 1) } // one odd price between two that agree is a misprint
    const used = all.filter((o) => !PART_SPLIT_OFF[cutoff].split(' ').includes(o.symbol) && o.seen.length > 1)
    for (const o of used) { o.six = NT.outcome(cutoff, o, 6, splits); o.twelve = NT.outcome(cutoff, o, 12, splits) }
    const win = new Set(WIN[cutoff]); const lose = new Set(LOSE[cutoff]); const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length; const middle = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
    const stat = (rows) => rows.length ? { companies: rows.length, average_12: mean(rows.map((o) => o.twelve.change)), middle_12: middle(rows.map((o) => o.twelve.change)), average_6: mean(rows.map((o) => o.six.change)), middle_6: middle(rows.map((o) => o.six.change)), stopped: rows.filter((o) => o.twelve.stopped).length } : null
    out[cutoff] = { whole_list: stat(used), names: stat(used.filter((o) => o.pass && win.has(o.industry))), names_with_all_three_numbers: stat(used.filter((o) => o.pass && o.known && win.has(o.industry))), pass_the_filters_in_any_industry: stat(used.filter((o) => o.pass)), winner_industries_without_the_filters: stat(used.filter((o) => win.has(o.industry))), loser_industries: stat(used.filter((o) => lose.has(o.industry))) }
  }
  return out
}
