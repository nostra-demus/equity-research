# Intrinsic Dividend Discount Model — NXRT

## 1. Business-Type Gate, Distribution Base & Evidence Integrity

NXRT is a U.S. GAAP, USD-reporting multifamily REIT with a 31 December year-end. The REIT / real-estate gate applies: an operating FCFF DCF and EV bridge would treat depreciation as an economic property cost and are not valid headline methods. This report therefore values equity directly with a dividend-discount model (DDM). It does not construct WACC, FCFF, or an EV-to-equity bridge. [Valuation Data Triage — NXRT, §§1A, 6A; Valuation Module Rules, Business-Type Method Map]

The distribution base is the declared Q4 2026 dividend of $0.53 per share, payable 31 December to holders of record on 15 December. At the 30 November task date it remains available to a buyer, although the pool does not state the exchange ex-date and the price quote date is unconfirmed. [Q3 2026 Form 10-Q, Dividends Declared, p.20; Price & Capital Structure — NXRT, §§1, 6A]

| Item | Value | Treatment in DDM | Source |
|---|---:|---|---|
| Q4 2026 declared distribution / share | $0.530 | Explicit cash flow at (t=1/12) year | [Q3 2026 Form 10-Q, Dividends Declared, p.20] |
| FY2026 distribution / share | $2.120 | Consistent with $1.59 declared in 9M plus the declared $0.53 Q4 payment; not re-forecast as a whole year | [Q3 2026 Form 10-Q, FFO/Core FFO/AFFO reconciliation, pp.31–33; Capital IQ Estimates export, Consensus — DPS, FY2026] |
| 9M 2026 Core FFO / diluted share | $1.87 | Coverage context only; not substituted for a dividend | [Q3 2026 Form 10-Q, FFO/Core FFO/AFFO reconciliation, pp.31–33] |
| FY2026 Core FFO guidance / diluted share | $2.17–$2.27; midpoint $2.22 | Coverage context only; the DDM discounts dividends | [Q3 2026 earnings call, prepared remarks, p.6; Earnings Guidance & Consensus — NXRT, §2] |
| FY2027 vendor Adjusted FFO / share | $1.590 | Definition differs from company Core FFO and is not used as an earnings forecast; it is only a caution on the $1.595 FY2027 DPS estimate | [Capital IQ Estimates export, Consensus — Adjusted FFO / Share, FY2027; Earnings Guidance & Consensus — NXRT, §§1, 3] |

The model uses distributions rather than FFO/AFFO because dividends are the actual shareholder cash flows. Its main limitation is that Capital IQ's “Adjusted FFO” has not been reconciled to NXRT's Core FFO or AFFO definitions. The FY2027 distribution estimate of $1.595 is 24.8% below FY2026's $2.120; the FY2029 estimate of $1.060 is a further 33.3% below FY2028's $1.590. Those cuts, not a continuing $2.12 distribution, are in the base case. [Capital IQ Estimates export, Consensus — DPS, FY2026–FY2031; Q3 2026 Form 10-Q, pp.31–33; Earnings Guidance & Consensus — NXRT, §§1, 3]

Evidence-integrity check: the frozen generation manifest reports literal `warnings: []` for both the Q3 2026 Form 10-Q extract (`NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt`) and the Capital IQ Estimates Report `Consensus` sheet (`NexPointResidentialTrust-IncNYSENXRTEstimatesReport__Consensus.txt`). The preserved scope is `repeated monetary separator patterns only; not semantic verification`; coordinate convention is `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus contains the labelled `===== EXTRACT: ... =====` boundaries but no extractor-warning annotation for either source. There is therefore no warning token, source/extract reference, or LF-line/column span to carry forward; the empty, limited check is not proof that the figures are correct. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q source and Estimates Report → Consensus sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extract boundaries]

## 2. Distribution Forecast Assumptions

| Assumption | Q4 2026 | FY2027 | FY2028 | FY2029 | FY2030 | FY2031 | Terminal | Source / Basis |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Distribution / share | $0.530 | $1.595 | $1.590 | $1.060 | $1.060 | $1.060 | — | Q4 declared by the Board; FY2027–FY2031 Capital IQ consensus mean. FY2027 has 4/4 estimates, FY2028 2/2, and FY2029–FY2031 1/1 each. [Q3 2026 Form 10-Q, Dividends Declared, p.20; Capital IQ Estimates export, Consensus — DPS] |
| Distribution growth | — | (24.8%) vs FY2026 | (0.3%) | (33.3%) | 0.0% | 0.0% | 1.5% | FY2027–FY2031 arithmetic from consensus DPS; terminal growth is an analyst assumption, not company-guided. |
| Cost of equity | 10.10% | 10.10% | 10.10% | 10.10% | 10.10% | 10.10% | 10.10% | CAPM assembly in §3. |

The FY2029–FY2031 estimates have only one contributor each, so they are not a broad consensus. The 1.5% terminal distribution growth is a conservative nominal USD analyst assumption. It carries no moat premium: the business-model work says no moat is proven and does not establish an improving moat trajectory. A declining/runoff terminal is not mandatory because the moat trajectory is *not assessable*, rather than eroding, and the industry rate-of-change / disruption score is 78, above the ≤40 runoff trigger. [Moat — NXRT, §§3, 5; Business Quality — NXRT, §1]

## 3. Cost of Equity (DDM Discount Rate — Not WACC)

DDM is equity-direct. The discount rate is the cost of equity, not WACC, and capital weights, a debt tax shield, and an EV bridge do not apply. The CAPM assembly is `k_e = risk-free rate + beta × equity-risk premium = 4.94% + 1.17 × 4.41% = 10.10%`.

| Component | Value | Source |
|---|---:|---|
| Risk-free rate | 4.94% | [Web: Aswath Damodaran, NYU Stern home page, 2026-11-01 — web-sourced, unverified] |
| Equity-risk premium | 4.41% | [Web: Aswath Damodaran, NYU Stern home page, 2026-11-01 — web-sourced, unverified] |
| Beta | 1.17 | [Web: Yahoo Finance, NXRT Statistics, accessed 2026-11-30 — indicative, unverified; 5-year monthly beta] |
| **Cost of equity (CAPM)** | **10.10%** | 4.94% + 1.17 × 4.41%; executed calculation in §4. |
| Pre-tax mortgage cost — comparator, not a DDM input | 4.68% adjusted weighted average | [Q3 2026 Form 10-Q, Note 4 — Debt, p.10] |
| Structural REIT tax rate — comparator, not a DDM input | 0% | NXRT says it has no significant taxable-REIT-subsidiary taxes; [Q3 2026 Form 10-Q, pp.21, 39; Moat — NXRT, §3] |
| WACC / capital weights | Not applicable | DDM values the common equity cash flow directly; [Valuation Module Rules, Business-Type Method Map] |

Low-side checks pass: `k_e − risk-free rate = 5.16 percentage points`, above the roughly 4-point floor; the 1.17 beta is above the 0.8 cyclical-business floor; and no country-risk premium is added because the portfolio and cash flows are U.S.-based and USD-denominated. The 10.10% equity cost also exceeds the 4.68% adjusted mortgage-cost comparator. [Capital IQ Financials export, Segments — United States 100% of FY2025 revenue; Q3 2026 Form 10-Q, Note 4, p.10]

## 3A. Cost-of-Capital Reality Test

| Reference | Rate | Source / Scope | Gap vs 10.10% model cost of equity |
|---|---:|---|---:|
| Model cost of equity (CAPM, §3) | 10.10% | Listed NXRT common equity, USD, post-tax equity return | — |
| Scope-matched group discount rate | **Group discount rate not disclosed** | The filing describes impairment cash-flow and capitalization-rate inputs but gives no group WACC, cost of equity, geography-matched impairment rate, lease borrowing rate, or pension rate that can anchor listed-equity cash flows. [Q3 2026 Form 10-Q, Impairment, p.7; Note 4 — Debt, pp.9–10] | Not assessable |
| Mortgage cost — comparator only | 4.68% adjusted rate | Mortgage debt, USD, pre-tax borrowing cost; it is not a group equity discount rate. [Q3 2026 Form 10-Q, Note 4 — Debt, p.10] | (5.42pp) |
| Price-implied cost of equity under this exact DDM path | 9.01% | Internal inversion of the §2 distribution path and 1.5% terminal growth at the pool price of $15.53; this is not an independent operating reverse-DCF. [Price & Capital Structure — NXRT, §7; executed calculation in §4] | (1.09pp) |
| Trailing FCF / earnings yield | Not assessable | GAAP earnings are a loss and FCFF is not a valid primary REIT cash-flow measure. Context only: the forward-declared $2.12 distribution annualised at $15.53 is 13.65%, but it is not a cost-of-equity estimate. [Price & Capital Structure — NXRT, §6A; Valuation Module Rules, Business-Type Method Map] | N/A |
| Peer / industry cost of equity | Not assessable | The admitted peer export names competitors but supplies no peer valuation or cost-of-capital data. [Valuation Data Triage — NXRT, §§3, 5] | N/A |

**Escalation branch:** No scope-matched company discount rate is disclosed, and the same-path price-implied equity cost is only 1.09pp below the model rate. The low-rate escalation trigger does not fire; no `RF-VAL-003` tag is applicable.

## 4. Dividend Forecast & Discounting

The declared Q4 payment is discounted separately at one month (`t=1/12`). FY2027–FY2031 distributions use the mid-year convention (`t = 0.5, 1.5, …, 4.5`), appropriate for quarterly distributions received through each fiscal year.

| Cash-flow period | Distribution / Share | Discount Factor | PV / Share |
|---|---:|---:|---:|
| Q4 2026 declared | $0.530 | 0.9920 | $0.526 |
| FY2027 | $1.595 | 0.9530 | $1.520 |
| FY2028 | $1.590 | 0.8656 | $1.376 |
| FY2029 | $1.060 | 0.7862 | $0.833 |
| FY2030 | $1.060 | 0.7141 | $0.757 |
| FY2031 | $1.060 | 0.6486 | $0.688 |
| **PV of explicit distributions** |  |  | **$5.700** |

The calculation was executed as follows. It deliberately does not show a WACC blend or EV-to-equity bridge because both are invalid for this REIT DDM.

```text
$ ruby --disable-gems - <<'RUBY'
rf = 0.0494; erp = 0.0441; beta = 1.17; ke = rf + beta * erp
declared_q4 = 0.53; q4_t = 1.0 / 12.0
dividends = [1.595, 1.590, 1.060, 1.060, 1.060]; g = 0.015
shares = 26.529520; price = 15.53
pv_q4 = declared_q4 / (1 + ke) ** q4_t
pv_divs = dividends.each_with_index.map { |d, i| d / (1 + ke) ** (i + 0.5) }.sum
tv = dividends[-1] * (1 + g) / (ke - g)
pv_tv = tv / (1 + ke) ** (dividends.length - 0.5); value = pv_q4 + pv_divs + pv_tv
puts format('rf=%.4f%%; erp=%.4f%%; beta=%.2f; cost_of_equity=%.4f%%', rf*100, erp*100, beta, ke*100)
puts format('Q4_2026_declared_dividend=%.4f; t=%.6f; discount_factor=%.6f; pv=%.4f', declared_q4, q4_t, 1/(1+ke)**q4_t, pv_q4)
puts 'FY2027_to_FY2031_midyear_factors=' + dividends.each_index.map { |i| format('%.6f', 1/(1+ke)**(i+0.5)) }.join(', ')
puts format('pv_FY2027_to_FY2031_dividends_per_share=%.4f; pv_all_explicit_dividends_per_share=%.4f', pv_divs, pv_q4+pv_divs)
puts format('terminal_value_at_FY2031_per_share=%.4f; pv_terminal_per_share=%.4f', tv, pv_tv)
puts format('equity_value_per_share=%.4f; equity_value_m=%.4f; terminal_pct=%.2f%%', value, value*shares, pv_tv/value*100)
puts format('vs_price=%.2f%%; margin_of_safety=%.2f%%', (value-price)/price*100, (value-price)/value*100)
puts 'sensitivity_per_share'
[0.020, 0.015, 0.010].each do |gg|
  row = [ke-0.01, ke, ke+0.01].map do |kk|
    pv = declared_q4/(1+kk)**q4_t + dividends.each_with_index.map { |d, i| d/(1+kk)**(i+0.5) }.sum
    tv2 = dividends[-1]*(1+gg)/(kk-gg)
    format('%.2f', pv + tv2/(1+kk)**(dividends.length-0.5))
  end
  puts format('g=%.1f%%: %s', gg*100, row.join(' | '))
end
lo = 0.0201; hi = 0.30
100.times do
  kk = (lo + hi) / 2
  pv = declared_q4/(1+kk)**q4_t + dividends.each_with_index.map { |d, i| d/(1+kk)**(i+0.5) }.sum
  tv2 = dividends[-1]*(1+g)/(kk-g); val = pv + tv2/(1+kk)**(dividends.length-0.5)
  val > price ? lo = kk : hi = kk
end
puts format('same_path_price_implied_cost_of_equity=%.4f%%', (lo+hi)/2*100)
RUBY
rf=4.9400%; erp=4.4100%; beta=1.17; cost_of_equity=10.0997%
Q4_2026_declared_dividend=0.5300; t=0.083333; discount_factor=0.992014; pv=0.5258
FY2027_to_FY2031_midyear_factors=0.953031, 0.865607, 0.786203, 0.714083, 0.648578
pv_FY2027_to_FY2031_dividends_per_share=5.1742; pv_all_explicit_dividends_per_share=5.7000
terminal_value_at_FY2031_per_share=12.5109; pv_terminal_per_share=8.1143
equity_value_per_share=13.8143; equity_value_m=366.4857; terminal_pct=58.74%
vs_price=-11.05%; margin_of_safety=-12.42%
sensitivity_per_share
g=2.0%: 16.09 | 14.36 | 13.00
g=1.5%: 15.37 | 13.81 | 12.58
g=1.0%: 14.73 | 13.33 | 12.21
same_path_price_implied_cost_of_equity=9.0072%
```

## 5. Terminal Value

- **Method and formula:** Gordon-growth DDM: `TV = D_(n+1) / (k_e − g) = D_n × (1 + g) / (k_e − g)`. Here `D_(2032) = $1.060 × 1.015` and `k_e − g = 10.10% − 1.50% = 8.60 percentage points`.
- **Undiscounted terminal value at FY2031:** $12.511 per share.
- **PV of terminal value:** $8.114 per share.
- **Terminal value as a share of equity value:** 58.74%. This is below the 75% terminal-dominance trigger, but the FY2029–FY2031 one-estimate distribution path still makes intrinsic confidence Low.
- **Terminal economics:** No moat premium is included. The 1.5% nominal terminal growth is a fade to slow long-run distribution growth, not a claim of persistent excess return. A structural-decline / runoff terminal is not the base case because neither required trigger is evidenced: moat trajectory is not assessable, not eroding; industry disruption risk is scored 78/100, not ≤40. [Moat — NXRT, §5; Business Quality — NXRT, §1]

## 6. DDM Output

| Step | Value |
|---|---:|
| PV of explicit distributions | $5.700 / share |
| + PV of terminal value | $8.114 / share |
| **= DDM equity value** | **$13.814 / share** |
| × Fully diluted shares | 26.529520m |
| **= Equity value** | **$366.486m** |
| EV bridge / net debt deduction | Not applicable — DDM cash distributions are equity cash flows after property operations, financing and the Board's distribution decision. |
| Current price | $15.53 / share, pool-sourced with quote date unconfirmed |
| **DDM value vs current price** | **(11.05%)** |
| **Margin of safety** `(base value − price) / base value` | **(12.42%) — negative; no cushion on this model** |

The per-share result uses 26.529520m fully diluted shares: 25.549813m current common shares plus 0.979707m unvested RSUs, the conservative fully diluted construct established by the price-and-capital-structure anchor. [Price & Capital Structure — NXRT, §§2, 7]

**NAV cross-check, not a second valid method:** Capital IQ reports mean NAV/share of $34.02 (median $35.86, 5/5 estimates). The pool does not provide property-level fair values, property-level NOI, cap rates, or an NAV bridge to reproduce it. It is therefore a vendor comparator, not an independent value used in this DDM; its $34.02 mean is 146.3% above the $13.81 DDM point, a disagreement that cannot be averaged away. [Capital IQ Estimates export, Consensus — Market Summary, NAV/Share; Valuation Data Triage — NXRT, §6A]

## 7. Sensitivity Grid (Per-Share DDM Value)

Cost of equity across columns; terminal distribution growth down rows. Every cell has `k_e − g` well above 0.5pp, so none is invalid.

| Terminal growth | Cost of Equity 9.10% | Cost of Equity 10.10% | Cost of Equity 11.10% |
|---|---:|---:|---:|
| 2.0% | $16.09 | $14.36 | $13.00 |
| **1.5%** | **$15.37** | **$13.81** | **$12.58** |
| 1.0% | $14.73 | $13.33 | $12.21 |

The grid is the sensitivity output of the executed calculation in §4 and includes the declared Q4 2026 payment.

## 8. Intrinsic Read

**Base DDM intrinsic value is $13.81 per NXRT share**, versus the pool price of $15.53, a 11.05% price premium to the model; the sensitivity grid spans $12.21–$16.09. The dominant assumption is not terminal growth — terminal value is 58.74% of the result — but whether the consensus distribution cuts to $1.595 in FY2027 and then $1.060 from FY2029 are the right cash-flow path. The unrebuildable $34.02 vendor NAV is far above this DDM and prevents high confidence; absent property-level appraisal and cap-rate evidence, this is a Low-confidence equity-cash-flow cross-check, not a final fair-value conclusion.
