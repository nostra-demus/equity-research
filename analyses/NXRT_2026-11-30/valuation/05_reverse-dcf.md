# Reverse DCF — What's Priced In — NXRT

NXRT is a U.S. GAAP, USD-reporting multifamily REIT. Its equity is valued directly, so this report reverses `04`'s dividend-discount model (DDM), not an enterprise-value / FCFF model: free cash flow (FCF), enterprise value (EV), WACC, and EBIT-margin solves are not the relevant valuation basis for this issuer. [Valuation Data Triage — NXRT, §§1A, 6A; Valuation Module Rules, Business-Type Method Map]

## 1. Inputs

| Input | Value | Source |
|---|---:|---|
| Current price | $15.53 per NXRT common share; **price-state: pool-verified**, quote date unconfirmed | [Price & Capital Structure — NXRT, §§1, 7; Capital IQ Financials export, Key Stats — Current Capitalization; Capital IQ Estimates export, Consensus — Market Summary] |
| Enterprise value | $1,976.863m, carrying-debt / strict-cash basis; informational only, not the DDM solve | [Price & Capital Structure — NXRT, §§4, 7] |
| Equity cash-flow base | Q4 2026 declared distribution $0.530/share; FY2027–FY2031 DDM distributions $1.595, $1.590, $1.060, $1.060 and $1.060/share | [Q3 2026 Form 10-Q, Dividends Declared, p.20; Intrinsic Dividend Discount Model — NXRT, §2] |
| Discount rate used | **10.10% cost of equity**, not WACC: `4.94% risk-free rate + 1.17 beta × 4.41% ERP` | [Intrinsic Dividend Discount Model — NXRT, §3] |
| Terminal growth | 1.50% distribution growth | [Intrinsic Dividend Discount Model — NXRT, §§2, 5] |
| Forecast horizon | Q4 2026 at one month, then FY2027–FY2031 at mid-year dates; five fiscal years | [Intrinsic Dividend Discount Model — NXRT, §4] |

The upstream DDM inputs above are carried verbatim: the declared Q4 payment remains fixed, the annual FY2027–FY2031 distribution path is the same Capital IQ mean-DPS path, the terminal-growth assumption is unchanged, and the mid-year discounting convention is unchanged. This is therefore an inversion of `04`, not a new DDM. The price is usable but has an unconfirmed quote date; that prevents a staleness calculation rather than changing its `pool-verified` state. [Price & Capital Structure — NXRT, §§1, 7; Intrinsic Dividend Discount Model — NXRT, §§2–4]

Evidence-integrity check: each relevant source/sheet has literal `warnings: []` in `numeric_reading_check`; the preserved scope is `repeated monetary separator patterns only; not semantic verification`, and coordinate convention is `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has no labelled extractor-warning annotation for the Q3 2026 Form 10-Q or Capital IQ Estimates `Consensus` extract. No warning token, source/extract reference, or LF-line/column span applies; the empty limited check is not independent verification. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q source and Capital IQ Estimates Report → Consensus sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extractor annotations]

## 2. Implied Expectations

The primary solve changes one variable only: an annual distribution-growth spread `u` applied to the `04` distribution path, so `D_t = D_t(04) × (1 + u)^t` for FY2027–FY2031 (`t = 1…5`). Q4 2026's declared $0.530 payment, the 10.10% cost of equity, the 1.50% terminal growth rate, the five-year horizon, and the mid-year convention are held fixed. This preserves `04`'s cash-flow timing and all its other mechanics while solving the distribution-growth requirement; it is an inference, not a company forecast.

| What the Price Implies | Solved Value |
|---|---:|
| Implied annual distribution-growth spread versus `04`'s FY2027–FY2031 path | **+3.02 percentage points per year** |
| Implied FY2027–FY2031 distributions/share | **$1.643, $1.687, $1.159, $1.194, $1.230** |
| Equivalent FY2026–FY2031 distribution CAGR | **(10.32%)** versus **(12.94%)** on `04`'s base path |
| Same-path level solve, preserving every annual change in `04`'s path | **1.129×**, or **12.9%** higher FY2027–FY2031 distributions than `04` |
| Implied years of above-GDP growth | Not applicable: the price-implied path still cuts the annual distribution overall. |
| Implied FCF / EBIT margin | Not applicable: a REIT equity-direct DDM does not solve FCFF or EBIT margin. |

The growth-spread solve implies a 22.5% FY2027 distribution decline from the FY2026 $2.120 annualized declared amount, then 2.7% growth in FY2028, a 31.3% fall in FY2029, and 3.0% growth in each of FY2030–FY2031. Thus the price does not require a return to historic distribution growth; it requires a less severe cash-flow decline than the vendor mean path in `04`. [Q3 2026 Form 10-Q, Dividends Declared, p.20; Capital IQ Estimates export, Consensus — DPS, FY2026–FY2031]

The nonlinear root was executed, not hand-calculated:

```text
$ python3 - <<'PY'
price=15.53; ke=0.100997; term_g=0.015; q4=0.53
base=[1.595,1.590,1.060,1.060,1.060]
def pv(u):
    d=[x*(1+u)**(i+1) for i,x in enumerate(base)]
    explicit=q4/(1+ke)**(1/12)+sum(x/(1+ke)**(i+.5) for i,x in enumerate(d))
    terminal=d[-1]*(1+term_g)/(ke-term_g)/(1+ke)**4.5
    return explicit+terminal
lo,hi=-.5,.5
for _ in range(200):
    mid=(lo+hi)/2
    if (pv(lo)-price)*(pv(mid)-price)<=0: hi=mid
    else: lo=mid
u=(lo+hi)/2
print(u, pv(u))
PY
0.030202843... 15.530000
```

## 2A. Implied Discount Rate — the dual solve (always run this)

| Solve | Held fixed | Solved value |
|---|---|---:|
| Implied cost of equity at `04`'s base-case distribution path | `04`'s Q4 2026 and FY2027–FY2031 distributions, 1.50% terminal growth, five-year mid-year convention | **9.01%** |
| `04`'s model cost of equity (for comparison) | — | **10.10%** |
| Ratio (implied ÷ model) | — | **0.892×** |

The mirror root was also executed: holding the exact `04` path fixed, `k_e = 9.0072%` returns the $15.53 price, versus $13.8143/share at the 10.0997% model rate. The 1.09-percentage-point gap is below the ~1.5× escalation threshold, and `04`'s equity-risk-premium and beta floors passed; this cuts toward a moderately lower required equity return or moderately higher distributions, not evidence that the market requires an unprecedented cash-flow collapse. Carry-forward for `04`'s Cost-of-Capital Reality Test: market-implied cost of equity **9.01%**, 1.09pp below the model's 10.10%. [Intrinsic Dividend Discount Model — NXRT, §§3, 3A, 4]

```text
$ python3 - <<'PY'
# Exact `04` cash path; bisection root in k_e
price=15.53; q4=.53; g=.015; d=[1.595,1.590,1.060,1.060,1.060]
def pv(k):
    return q4/(1+k)**(1/12)+sum(x/(1+k)**(i+.5) for i,x in enumerate(d))+d[-1]*(1+g)/(k-g)/(1+k)**4.5
lo,hi=g+.0001,.30
for _ in range(200):
    mid=(lo+hi)/2
    if (pv(lo)-price)*(pv(mid)-price)<=0: hi=mid
    else: lo=mid
print((lo+hi)/2)
PY
0.09007197...
```

## 3. Implied vs Achievable

| Implied Requirement | Company History (same metric · level · period) | Base-rate basis | Earnings-Module Evidence | Achievable? |
|---|---|---|---|---|
| Distribution CAGR of **(10.32%)** from FY2026 to FY2031; equivalently a 3.02pp annual uplift to `04`'s forward DPS path | Consolidated common-share DPS rose from **$1.40375 in FY2021 to $2.060 in FY2025**, a **10.06% CAGR**; FY2026 is $2.120 from $1.590 paid in 9M plus the $0.530 declared Q4 payment. The price-implied path is therefore a sharp reversal from the historic cash-distribution trend. [Capital IQ Estimates export, Consensus — DPS, FY2021–FY2026; Q3 2026 Form 10-Q, FFO/Core FFO/AFFO reconciliation, pp.31–33; Dividends Declared, p.20] | **Matched:** DPS per common share, consolidated single-segment REIT, FY2021–FY2025 actual history; FY2026 declared distribution is context, not an historical actual. No segment re-aggregation is needed because the sole reportable segment is NXRT. [Q3 2026 Form 10-Q, Note 11 — Segment Reporting] | FY2026 Core FFO guidance is $2.17–$2.27/share against $2.120 FY2026 DPS. But 2027 has $0.14/share sensitivity to a 25bp SOFR move after the swap ends, and the disclosed FY2026 vacancy and controllable-cost guide components are $0.08 and $0.07/share; these components overlap and cannot be summed. [Q3 2026 earnings call, prepared remarks, pp.5–6; Earnings Sensitivity — NXRT, §2] | **Stretch** |

The market's implied cash-distribution expectation is **fair but fragile**, not conservative. The absolute path is far below the FY2021–FY2025 DPS growth base rate, but it is still 12.9% above the `04` vendor-mean distribution path; that difference matters because the current operating record shows lower occupancy, rent pressure, higher costs, and material rate sensitivity. No moat is proven, so there is no evidence of a durable advantage that would make the higher payout path dependable. [Capital IQ Estimates export, Consensus — DPS, FY2021–FY2031; Q3 2026 Form 10-Q, Dividends Declared, p.20; Earnings Sensitivity — NXRT, §§2–6; Moat — NXRT, §§2, 5]

Market-ceiling check: skipped. A revenue total-addressable-market test is not meaningful for a REIT valued through an equity-direct DDM; this report does not force an operating-company revenue-TAM test onto NXRT. [Valuation Module Rules, Business-Type Method Map; Reverse DCF role instructions, Market-ceiling sanity check]

## 4. Robustness

| Cost of Equity | Implied Annual Distribution-Growth Spread to Justify $15.53 |
|---|---:|
| 9.10% (model rate −1pp) | 0.27% |
| **10.10% (model rate)** | **3.02%** |
| 11.10% (model rate +1pp) | 5.58% |

The available cash-base band is Capital IQ's low / mean / high DPS rows: only FY2027 and FY2028 have more than one estimate; FY2029–FY2031 are each a single $1.060 estimate. It is a sparse vendor range, not a measured probability distribution. [Capital IQ Estimates export, Consensus — DPS, FY2027–FY2031]

| Distribution Base Used in the Same Solve | FY2027–FY2031 DPS / Share | Implied Annual Distribution-Growth Spread |
|---|---|---:|
| Low | $1.200, $1.060, $1.060, $1.060, $1.060 | 4.48% |
| **Base (mean, used by `04`)** | **$1.595, $1.590, $1.060, $1.060, $1.060** | **3.02%** |
| High | $2.120, $2.120, $1.060, $1.060, $1.060 | 1.34% |

At the primary growth root, terminal value is 60.63% of the $15.53 price, so terminal growth is also stressed:

| Terminal Distribution Growth | Implied Annual Distribution-Growth Spread |
|---|---:|
| 1.0% | 3.99% |
| **1.5%** | **3.02%** |
| 2.0% | 2.00% |

The executed robustness roots span 0.27%–5.58% for a ±1pp cost-of-equity change (5.32pp), 1.34%–4.48% across the supplied DPS band (3.14pp), and 2.00%–3.99% for terminal growth of 1.0%–2.0% (1.99pp). On these source-bound ranges the result is more sensitive to the discount rate than to the DPS band; that finding is limited because FY2029–FY2031 each have only one DPS estimate.

```text
$ python3 - <<'PY'
# Same bisection root as §2; vary only the named input
cost_of_equity: 9.0997% -> 0.266151%; 10.0997% -> 3.020284%; 11.0997% -> 5.581951%
DPS base: low -> 4.475443%; mean -> 3.020284%; high -> 1.338199%
terminal_g: 1.00% -> 3.985585%; 1.50% -> 3.020284%; 2.00% -> 2.000560%
PY
```

## 5. What's-Priced-In Read

At $15.53, the market is pricing a FY2026–FY2031 distribution CAGR of about **(10.3%)**, or a **3.0pp** annual cash-distribution uplift versus `04`'s vendor-mean payout path, for five fiscal years. That is **fair but fragile**: it is much weaker than the FY2021–FY2025 10.1% DPS growth history, yet it asks for more cash than the forward vendor path while NXRT has no proven moat and faces rate, vacancy, rent and property-cost pressure. If `04`'s base payout path holds, its DDM is $13.81/share; if the higher implied path holds, or the appropriate equity return is closer to 9.01%, the current price reconciles. [Intrinsic Dividend Discount Model — NXRT, §§4, 6; Capital IQ Estimates export, Consensus — DPS, FY2021–FY2031; Earnings Sensitivity — NXRT, §§2–6; Moat — NXRT, §5]
