# Downside Stress Test — NXRT

## 1. Base Case (today)

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts are USD millions. The stress base is **pro forma for the October 2026 subsequent events**, rather than the 30 September balance sheet alone: the OP drew $33.0m on its credit facility on 1 October and acquired Midtown Crossing for $32.0m on 2 October. The filing does not expressly link the draw to the purchase, disclose the acquired property's EBITDA, or disclose assumed target debt. The scenarios therefore give no EBITDA credit for the property and use $1,608.350m strict net debt: reported strict net debt of $1,575.350m plus the $33.0m draw, without crediting the unproved $1.0m residual or any closing-cost treatment. This is a conservative partial pro-forma, not a full property-level leverage calculation. [Q3 2026 Form 10-Q (data/NXRT/NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt), Note 4—Debt, pp. 9–10; Note 12—Subsequent Events, p. 20]

The acquired property's EBITDA is not disclosed. The denominator is thus the parent’s $122.615m LTM standard Capital IQ EBITDA; the true pro-forma denominator is `$122.615m + acquired-property EBITDA`, but has no sourced upper or lower range. The shown leverage is a no-EBITDA-credit survival bound, and target debt / cash-free-debt-free terms are not proven from available data. [Capital IQ Financials workbook, Income Statement, LTM Sep. 30, 2026; frozen `ciq_facts.json`, `ltm_ebitda_m`, status `present`; Q3 2026 Form 10-Q, Note 12, p. 20]

Data control: the exact generation manifest records the literal token `warnings: []` for the Q3 2026 Form 10-Q and the Capital IQ Financials workbook `Income Statement`, `Cash Flow`, `Balance Sheet`, and `Capital Structure Details` sheets. Its scope is `repeated monetary separator patterns only; not semantic verification`; a warning would carry literal LF-line/Unicode-column coordinates, but none exists here. The frozen corpus contains no labelled extractor annotation for these sources, so no warning token, extract reference, or line/column span needs to travel forward. The empty, limited check is not proof that the inputs are accurate. [Frozen generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen generation `corpus.txt`]

| Input | Value | Source |
|---|---:|---|
| Base EBITDA (cash-backed) | $122.615 standard LTM EBITDA; cash backing is only $74.386m CFO / $122.615m EBITDA = 60.7%. No separate cash-backed EBITDA or management-adjusted EBITDA is disclosed, so no higher adjusted base is used. | [Capital IQ Financials workbook, Income Statement and Cash Flow, LTM Sep. 30, 2026; frozen `ciq_facts.json`, `ltm_ebitda_m` and `ltm_ocf_m`, status `present`] |
| Net debt | **$1,608.350 strict, partial pro forma** = $1,575.350 reported strict net debt + $33.000 post-quarter facility draw; the reported figure is $1,591.153 carrying debt − $15.803 cash. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 12, p. 20] |
| Net debt / EBITDA | **13.12x** = $1,608.350 / $122.615. This is not a full acquired-property pro-forma ratio because its EBITDA is undisclosed. | [Calculation from cited inputs] |
| EBITDA / interest | **1.83x** = $122.615 / $67.133; $67.133 = $65.100 LTM gross interest expense + $2.033 annualised at the filed 6.16% rate on the $33.0m October draw. | [Capital IQ Financials workbook, Income Statement, LTM Sep. 30, 2026; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Note 12, p. 20] |
| Tightest covenant + threshold | **Not assessable.** The facility lists maximum total leverage, minimum fixed-charge coverage, tangible-net-worth, debt-yield, cash-reserve and payout-ratio tests, but not thresholds, tested values, covenant EBITDA, springing terms, or cure rights. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Next-12m obligations | **$106.294–$109.620 partial gross-obligations bound** = $0 maturities + $81.776 cash interest ($79.743 LTM + $2.033 draw overlay) + $10.977–$14.303 maintenance/replacement range + $13.541 declared Q4 dividend. | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10; Statements of Cash Flows, p. 5; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39; Note 12, p. 20; Q3 2026 earnings-call transcript, prepared remarks, p. 6] |
| Committed liquidity | **$106.255 partial pro forma** = $15.803 cash + $4.597 trading securities + $85.855 facility availability. The last amount is $118.855 reported availability less the October $33.0m draw; no unproved $1.0m residual is credited. Any cash-reserve minimum is undisclosed and not deducted, so usable liquidity may be overstated. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4—Credit Facility, p. 10; Note 12, p. 20; Capital IQ Financials workbook, Balance Sheet, Sep. 30, 2026] |
| Floating-rate debt (gross) | **$1,621.857 contractual principal** = $1,588.857 reported floating principal + $33.000 October facility draw; 97.96% of $1,655.674m pro-forma contractual principal. | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10; Note 12, p. 20] |
| Hedge coverage (if any) | $192.5m swaps at a 2.676% weighted-average fixed rate; $1.5bn mortgage caps at an 8.01% weighted-average SOFR strike. The new facility draw has no separately disclosed hedge. Caps limit a high-rate tail; they do not fix current interest expense. | [Q3 2026 Form 10-Q, Note 5—Derivative Financial Instruments, pp. 10–12; Item 3—Market Risk, p. 42] |
| Working-capital seasonality / peak build | **Not disclosed / not computable.** Management describes Q3 as expense-heavy but gives no seasonal working-capital build or peak-liquidity amount. | [Q3 2026 earnings-call transcript, prepared remarks, p. 4; Q3 2026 Form 10-Q, MD&A—Liquidity and Capital Resources, pp. 34–35] |

The liquidity calculation preserves `03`’s **gross-obligations** basis because reported FCF is negative and its cash-interest classification and maintenance/value-add/acquisition split are unresolved. Cash interest appears once in the uses; FCF is not subtracted. This is a zero-operating-inflow survival bound, not a cash-flow forecast. The historical EBITDA high-to-low decline in the available FY2021–FY2025 vendor series was 25.3% ($140.643m in FY2023 to $105.086m in FY2021), so the required −30% scenario is already deeper than that observed range; NXRT is cyclical but not a deep commodity business requiring an extra commodity-trough case. [Capital IQ Financials workbook, Income Statement, FY2021–FY2025; `analyses/NXRT_2026-11-30/earnings/06_earnings-quality.md`, §1; `analyses/NXRT_2026-11-30/business-model/10_external-dependency.md`, §§1–3]

## 2. Stress Scenarios

The rate scenario uses the company’s disclosed static sensitivity: eight 25bp steps × $3.490m = $27.920m, plus $0.660m on the new $33.0m variable facility draw (`$33.0m × 2%`), for $28.580m. It assumes the stated 3.75% SOFR rises by 200bp to 5.75%, below the 8.01% weighted-average mortgage-cap strike; it assumes no liability, hedge, or management-response change. [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42; Note 4—Credit Facility, p. 10; Note 5—Derivative Financial Instruments, pp. 10–12]

| Metric | Base | −30% EBITDA | −40% EBITDA | −60% EBITDA | −40% + WC shock | −40% + rates +200bp |
|---|---:|---:|---:|---:|---:|---:|
| EBITDA | $122.615 | $85.830 | $73.569 | $49.046 | Not computable — no disclosed WC build | $73.569 |
| Net debt / EBITDA | 13.12x | 18.74x | 21.86x | 32.79x | Not computable | 21.86x |
| EBITDA / interest | 1.83x | 1.28x | 1.10x | 0.73x | Not computable | 0.77x = $73.569 / $95.713 |
| Tightest covenant headroom | Actual: not assessable | Actual: not assessable | Actual: not assessable | Actual: not assessable | Not computable | Actual: not assessable |
| Covenant breach? (Y/N) | Actual: not assessable; generic proxy: Y | Actual: not assessable; generic proxy: Y | Actual: not assessable; generic proxy: Y | Actual: not assessable; generic proxy: Y | Not computable | Actual: not assessable; generic proxy: Y |
| 12-month liquidity gap *(negative = deficit; gross-obligations basis)* | $(0.039)–$(3.365) | $(0.039)–$(3.365) | $(0.039)–$(3.365) | $(0.039)–$(3.365) | Not computable | $(28.619)–$(31.945) |
| Survives without external action? (Y/N) | **N** — partial gross-bound deficit; relies on facility compliance/cash generation | **N** | **N** | **N** | Not assessable | **N** — material deficit |

The generic covenant proxy is a labelled partial-data check, not a finding about NXRT’s facility: on the pro-forma inputs, a 4.5x maximum net-leverage proxy has −191.5% signed headroom at base and a 2.0x minimum EBITDA/interest proxy has −8.7% signed headroom at base. The filing says management was compliant at 30 September 2026, which confirms these assumed tests do not replicate the undisclosed contractual definitions. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Balance-Sheet-Survival `MODULE_RULES.md`, Partial-Data Rules]

The working-capital-shock column is deliberately not calculated. No filing source measures a seasonal cash build or a peak liquidity need, and inventing a percentage of revenue would create a false-precision result. The market-closure test is applied in the survival read: no principal matures over the next 12 months, but the gross cash-use bound still needs the currently drawable facility. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10; `analyses/NXRT_2026-11-30/balance-sheet-survival/03_liquidity-runway.md`, §3]

All scenarios assume zero management mitigation — this is a survival bound, not a forecast; the earnings module's realised-offset case (`earnings/07` §2) is the expected-outcome read. No `earnings/07` output was supplied to this run, so this report does not assert a realised-offset outcome.

Calculation audit — executed against the cited frozen inputs:

```text
$ python3.12 -c '
E=122.615; nd=1608.350; interest=65.100+33*0.0616; liquidity=15.803+4.597+(118.855-33); cash_interest=79.743+33*0.0616; maint=(10.977,14.303); dividend=13.541; rate_extra=8*3.490+33*0.02
print(f"inputs E={E:.3f}, nd={nd:.3f}, interest={interest:.3f}, liquidity={liquidity:.3f}, cash_interest={cash_interest:.3f}, rate_extra={rate_extra:.3f}")
print("case, EBITDA, ND/EBITDA, EBITDA/interest, liquidity_gap_low, liquidity_gap_high")
for label,h in (("base",0),("minus30",.30),("minus40",.40),("minus60",.60)):
    e=E*(1-h); low=liquidity-(cash_interest+maint[0]+dividend); high=liquidity-(cash_interest+maint[1]+dividend); print(f"{label},{e:.3f},{nd/e:.2f}x,{e/interest:.2f}x,{low:+.3f},{high:+.3f}")
e=E*.60; shocked_interest=interest+rate_extra; low=liquidity-(cash_interest+rate_extra+maint[0]+dividend); high=liquidity-(cash_interest+rate_extra+maint[1]+dividend); print(f"minus40_rate200,{e:.3f},{nd/e:.2f}x,{e/shocked_interest:.2f}x,{low:+.3f},{high:+.3f}")
print(f"generic_max4_h={(1-nd/(4*E))*100:.1f}%; generic_max4_5_h={(1-nd/(4.5*E))*100:.1f}%; generic_min2_h={(1-(2*interest)/E)*100:.1f}%; generic_min3_h={(1-(3*interest)/E)*100:.1f}%; netlev6_h={(1-nd/(6*E))*100:.1f}%")
print(f"gross_liquidity_break=0.0% because gap_at_h0={liquidity-(cash_interest+maint[0]+dividend):+.3f} to {liquidity-(cash_interest+maint[1]+dividend):+.3f}")
print(f"unadopted_FCF_scaling_h={(liquidity-13.541-37.997)/74.386*100:.1f}%")
'
inputs E=122.615, nd=1608.350, interest=67.133, liquidity=106.255, cash_interest=81.776, rate_extra=28.580
case, EBITDA, ND/EBITDA, EBITDA/interest, liquidity_gap_low, liquidity_gap_high
base,122.615,13.12x,1.83x,-0.039,-3.365
minus30,85.830,18.74x,1.28x,-0.039,-3.365
minus40,73.569,21.86x,1.10x,-0.039,-3.365
minus60,49.046,32.79x,0.73x,-0.039,-3.365
minus40_rate200,73.569,21.86x,0.77x,-28.619,-31.945
generic_max4_h=-227.9%; generic_max4_5_h=-191.5%; generic_min2_h=-9.5%; generic_min3_h=-64.3%; netlev6_h=-118.6%
gross_liquidity_break=0.0% because gap_at_h0=-0.039 to -3.365
unadopted_FCF_scaling_h=73.6%
```

## 3. Break Points

| Break Point | EBITDA Decline That Triggers It |
|---|---:|
| Tightest actual covenant breaches | **Not assessable.** The contractual threshold, actual test, numerator, covenant EBITDA, springing trigger and cure rights are undisclosed. |
| Committed liquidity exhausted within 12 months | **Already at 0% decline on the pro-forma gross-obligations bound.** $106.255m liquidity − ($81.776m cash interest + $10.977–$14.303m maintenance/replacement + $13.541m declared dividend) = **$(0.039)–$(3.365)m**. |
| Net leverage exceeds 6x | **Already exceeded at base; h = −118.6%.** This 6x line is an illustrative refinancing-market gate, not an NXRT covenant. |

The executed direction-aware generic checks are shown only because the actual covenant is absent. For a MAX/ceiling 4.0x net-leverage proxy, `h = 1 − $1,608.350 / (4.0 × $122.615) = −227.9%`; for the 4.5x proxy, `h = −191.5%`. For a MIN/floor 2.0x EBITDA/interest proxy, `h = 1 − (2.0 × $67.133) / $122.615 = −9.5%`; for 3.0x, `h = −64.3%`. Each is already failed at today’s pro-forma inputs, but none establishes a breach because NXRT’s real definitions and thresholds are not disclosed. The 6x gate uses the same MAX solve: `h = 1 − $1,608.350 / (6.0 × $122.615) = −118.6%`. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Balance-Sheet-Survival `MODULE_RULES.md`, Covenant Definition Rigor]

No FCF-to-EBITDA scaling is used for the liquidity break point: `03` selected a gross-obligations method precisely because the available $37.997m reported FCF is negative, cash-interest classification is unresolved, and total real-estate additions do not split maintenance, value-add and acquisitions. For scale only, an unadopted legacy sensitivity would set `stressed FCF(h) ≈ −$37.997m − $74.386m × h`, using the observed 60.7% CFO/EBITDA conversion and holding additions fixed; applied to the pro-forma $106.255m liquidity and only the declared $13.541m dividend, it solves to about **73.6%**. That figure is not a published liquidity break point because it would substitute an unproven FCF scaling for the selected gross basis and omit unclassified cash-finance effects. [Capital IQ Financials workbook, Cash Flow and Income Statement, LTM Sep. 30, 2026; Q3 2026 Form 10-Q, Statements of Cash Flows, p. 5; `analyses/NXRT_2026-11-30/balance-sheet-survival/03_liquidity-runway.md`, §§2–3]

## 4. Survival Read

The structure first fails the 12-month gross-obligations bound at **0% EBITDA decline** after incorporating the known October draw and acquisition: the deficit is small at $(0.039)–$(3.365)m, but it excludes an undisclosed cash-reserve minimum, future undeclared distributions and any seasonal working-capital peak. A 30–40% EBITDA decline is not independently survivable on this evidence: EBITDA/interest falls to 1.28x–1.10x, actual covenant status remains not assessable, and preserving the facility’s $85.855m availability is necessary. With unsecured refinancing shut for 12 months, no contractual principal is due, but the market-closure test still fails the gross cash-use bound; management would need operating cash generation beyond this zero-inflow bound, lower spending/distributions, an asset sale, or continued facility access, while an equity raise or covenant waiver cannot be ruled in or out without the agreement and compliance certificate. At −40% EBITDA plus a 200bp rate move, the gross deficit widens to $(28.619)–$(31.945)m and interest coverage to 0.77x; that is the clearest external-action case. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10; Note 12, p. 20; Item 3—Market Risk, p. 42]
