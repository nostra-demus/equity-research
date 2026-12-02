# Earnings Quality — NXRT

NXRT is a US GAAP, USD-reporting multifamily REIT with a 31 December year-end. Amounts below are USD millions unless stated. The FY2021–FY2025 bridge uses the Capital IQ annual workbook because the audited FY2025 Form 10-K is not in the frozen evidence; the latest nine-month figures come from the Q3 2026 Form 10-Q. [Capital IQ Financials workbook, Cash Flow and Income Statement sheets, FY2021–FY2025; Q3 2026 Form 10-Q, filed 2026-11-04, Consolidated Statements of Cash Flows, p.5]

## 1. EBITDA → CFO → FCF Bridge (3–5 years)

| Item | FY2021 | FY2022 | FY2023 | FY2024 | FY2025 | Trend |
|---|---:|---:|---:|---:|---:|---|
| EBITDA | 105.086 | 129.217 | 140.643 | 128.637 | 124.205 | Deteriorating since FY2023 |
| Working capital change* | (1.342) | (12.924) | 0.589 | (18.400) | (0.809) | Volatile |
| Tax paid | N/D | N/D | N/D | N/D | N/D | Not separately disclosed |
| Interest paid (memo) | 27.391 | 52.671 | 109.049 | 105.991 | 83.347 | Higher than FY2021 |
| Other operating items (reconciliation residual)** | (30.476) | (37.197) | (44.651) | (36.664) | (39.807) | Deteriorating vs FY2021 |
| **CFO** | **73.268** | **79.096** | **96.581** | **73.573** | **83.589** | Volatile |
| Maintenance capex | N/D | N/D | N/D | N/D | N/D | Not disclosed |
| Growth capex | N/D | N/D | N/D | N/D | N/D | Not disclosed |
| **FCF (CFO − Total Capex)** | **(260.032)** | **(123.804)** | **25.181** | **36.273** | **(32.311)** | Volatile / negative in 3 of 5 years |
| **CFO / EBITDA %** | **69.72%** | **61.21%** | **68.67%** | **57.19%** | **67.30%** | Below 70% throughout |

*Working-capital adjustment is the signed sum of the cash-flow statement's changes in accounts receivable, income-tax accounts, and other net operating assets. A negative number used cash. **Residual = CFO − EBITDA − working-capital adjustment. It reconciles the bridge exactly but includes cash-interest effects, non-cash adjustments and any unseparated cash-tax/timing effects; interest is therefore shown as a memorandum row rather than deducted a second time. [Capital IQ Financials workbook, Cash Flow sheet, FY2021–FY2025]

Capex split not disclosed — total capex used. FCF may understate true recurring free cash flow. The cash-flow line is `Acquisition of Real Estate Assets`; it does not separate maintenance, value-add investment, or acquisitions in the annual workbook. The current filing separately says that ordinary repairs and maintenance are expensed, while non-recurring capital expenditure and lender reserves may be capitalized or expensed. [Capital IQ Financials workbook, Cash Flow sheet, FY2021–FY2025; Q3 2026 Form 10-Q, MD&A, Capital Expenditures and Value-Add Program, pp. 38–39]

The table's FCF is the required mechanical definition, CFO minus total capex. No FY2021–FY2025 normalised operating-FCF adjustment is made: the available annual source does not itemise a material cash one-off that can be removed without guessing. This is not proof that every CFO component is recurring. In the latest primary filing, 9M 2026 CFO of $68.294m includes $16.078m of net cash received on derivative settlements; it is a material hedge-related cash inflow, but the filing does not call it a one-off, so it is not removed as a normalisation. [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p.5]

Latest TTM (Q4 2025–Q3 2026) CFO is $74.386m: FY2025 $83.589m − 9M 2025 $77.497m + 9M 2026 $68.294m. Total real-estate additions are $112.383m: FY2025 $115.900m − 9M 2025 $31.681m + 9M 2026 $28.164m. Thus TTM FCF is **$(37.997)m** and CFO/EBITDA is **60.67%** using $122.615m vendor LTM EBITDA. The deterministic sidecar's status-present workbook reads are CFO $74.4m (`ltm_ocf_m`) and EBITDA $122.6m (`ltm_ebitda_m`), which reconcile by rounding. Its status-present $72.7m `levered_fcf_m` is explicitly a different after-interest vendor measure, not CFO − capex, and is not substituted for FCF here. [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p.5; Capital IQ Financials workbook, Cash Flow and Income Statement sheets, LTM Sep-30-2026; `ciq_facts.json`, `ltm_ocf_m`, `ltm_ebitda_m`, and `levered_fcf_m`]

Data-control note: the exact generation manifest records `warnings: []` for the Financials workbook's `Income Statement`, `Balance Sheet`, and `Cash Flow` sheets and for the Q3 2026 Form 10-Q; the literal scope is `repeated monetary separator patterns only; not semantic verification`, with coordinates `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled extractor annotation for these sources. There is therefore no warning token or LF-line/column span to carry forward, but the empty check is not evidence of numerical accuracy. [Frozen-generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen-generation `corpus.txt`]

## 2. Cash Conversion Assessment

CFO has remained positive and follows EBITDA in direction, but the conversion ratio was only 57.19%–69.72% in every FY2021–FY2025 year and 60.67% on the latest TTM. That is below the 70% healthy benchmark throughout, but it was not below 50% in any of the latest three annual periods (FY2023–FY2025: 68.67%, 57.19%, 67.30%), so the cash-conversion-breakdown trigger is not met. [Capital IQ Financials workbook, Cash Flow and Income Statement sheets, FY2021–FY2025 and LTM Sep-30-2026]

The key qualifier is capital intensity: FCF after total real-estate additions was negative in FY2021, FY2022, FY2025, and the latest TTM. Because those additions are not split between ordinary upkeep, value-add work, and acquisitions, this does not prove that recurring property cash generation is negative; it does show that operating cash has not consistently funded all recorded real-estate investment. [Capital IQ Financials workbook, Cash Flow sheet, FY2021–FY2025 and LTM Sep-30-2026]

## 3. Working Capital Trends

The table uses average accounts receivable for DSO: `365 × average receivables ÷ as-reported revenue`. NXRT reports no inventory, and no matched COGS/purchases denominator or accounts-payable scope that would support clean DIO, DPO, or cash-conversion-cycle measures. Substituting revenue for COGS, or property expense for a broader accounts-payable balance, would be a mismatched-basis ratio.

| Metric | FY2023 | FY2024 | FY2025 | Direction | Risk |
|---|---:|---:|---:|---|---|
| Receivable days (DSO) | 20.86 | 18.93 | 15.54 | Improving | Low — collections did not build |
| Inventory days (DIO) | N/A — no inventory reported | N/A — no inventory reported | N/A — no inventory reported | N/A | Not applicable |
| Payable days (DPO) | Not assessable — no matched COGS/purchases and payable scope | Not assessable | Not assessable | Not assessable | No conclusion |
| Cash conversion cycle (DSO + DIO − DPO) | Not assessable | Not assessable | Not assessable | Not assessable | No conclusion |

Average receivables fell from $15.860m in FY2023 to $13.468m in FY2024 and $10.698m in FY2025, while as-reported revenue fell from $277.526m to $259.701m and $251.281m. That is a favourable collections signal, not a revenue-recognition warning. Latest primary-filing accounts receivable also fell to $7.196m at Sep-30-2026 from $9.059m at Dec-31-2025. [Capital IQ Financials workbook, Balance Sheet and Income Statement sheets, FY2022–FY2025; Q3 2026 Form 10-Q, Consolidated Balance Sheets, p.1]

## 4. Non-GAAP Adjustments

| Adjustment | Amount | Recurring? (Y/N) | Concern Level (Low / Mid / High) | Evidence |
|---|---:|---|---|---|
| FFO add-back: depreciation and amortization | 71.415 (9M 2026) | Y | Mid | Standard REIT FFO adjustment, but it is not cash and FFO is not a cash-flow measure. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO reconciliation, pp. 31–32] |
| Core FFO: deferred-financing-cost amortization | 5.051 (9M 2026) | Y | High | $4.929m in 9M 2025 and $5.051m in 9M 2026; excluding a recurring debt-financing cost raises Core FFO. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO reconciliation, p.32] |
| Core FFO: casualty recoveries/gain and interest-cap mark-to-market | (1.753) combined (9M 2026) | N / variable | Low | These are small versus Core FFO and identified separately; their recurrence is not proven. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO reconciliation, p.32] |
| AFFO: equity-based compensation, net of noncontrolling-interest adjustment | 7.879 (9M 2026) | Y | High | $7.910m gross less $0.031m noncontrolling-interest adjustment; the annual vendor series shows $6.997m–$10.543m in FY2021–FY2025. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO reconciliation, p.32; Capital IQ Financials workbook, Cash Flow sheet, FY2021–FY2025] |

The company itself says that FFO, Core FFO, and AFFO are non-GAAP measures, do not represent CFO or net income, and do not indicate cash available for future requirements. The recurring $7.879m SBC add-back equals 16.6% of 9M Core FFO ($7.879m ÷ $47.567m), so AFFO is meaningfully higher than cash-neutral operating earnings on a basis that excludes an ongoing employee cost. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO discussion and reconciliation, pp. 31–32]

## 5. One-Off Items (last 3 years)

| Item | Period | Amount | Classification (Genuine / Suspicious / Recurring "one-off") | Evidence |
|---|---|---:|---|---|
| Gain on sale of assets | FY2023 | 67.926 | Recurring "one-off" — property-sale gains also occurred in FY2021, FY2022, and FY2024, so they should not be treated as rent earnings | [Capital IQ Financials workbook, Income Statement sheet, FY2021–FY2025] |
| Gain on sale of assets | FY2024 | 54.246 | Recurring "one-off" — absent in FY2025, but repeated sales gains in prior years make a clean operating-earnings read essential | [Capital IQ Financials workbook, Income Statement sheet, FY2021–FY2025] |
| Other unusual items | FY2023 / FY2024 / FY2025 | (3.000) / (26.000) / (0.400) | Not classifiable from available data — underlying FY2023–FY2025 annual filings are absent | [Capital IQ Financials workbook, Income Statement sheet, FY2021–FY2025] |
| Voluntary adviser-fee waivers | 9M 2026 / 9M 2025 | 16.5 / 16.0 | Recurring "one-off" — permanently waived for past periods, but not contractually required for New Assets | [Q3 2026 Form 10-Q, MD&A, Results of Operations, pp. 23–25] |
| Net cash received on derivative settlements | 9M 2026 / 9M 2025 | 16.078 / 24.279 | Variable hedge cash flow, not identified as a one-off | [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p.5] |

The $16.5m fee waiver is not a non-GAAP add-back: it reduces reported GAAP expense. The filing calls the waived amounts permanent for the periods waived, but explicitly says the adviser is not contractually obligated to waive fees on New Assets in future periods. It therefore improves currently reported earnings while remaining discretionary, rather than proving a permanent lower cost base. [Q3 2026 Form 10-Q, MD&A, Results of Operations, pp. 23–25]

## 6. Accrual Quality Flags

| Flag | Triggered (Y/N) | Evidence |
|---|---|---|
| Revenue growing faster than CFO for 2+ years | N | Revenue outgrew CFO in FY2022 (20.39% versus 7.95%), but CFO grew faster in FY2023 and FY2025; there is no two-year pattern. [Capital IQ Financials workbook, Income Statement and Cash Flow sheets, FY2021–FY2025] |
| Receivables growing faster than revenue | N | Receivables fell in FY2023–FY2025 while revenue was flat-to-down; DSO fell from 20.86 to 15.54 days. [Capital IQ Financials workbook, Balance Sheet and Income Statement sheets, FY2022–FY2025] |
| Inventory growing faster than COGS | N/A | NXRT is a residential-property REIT and no inventory is reported in the supplied balance-sheet series. [Capital IQ Financials workbook, Balance Sheet sheet, FY2021–FY2025] |
| Deferred revenue declining (if subscription/contract business) | N/A | Long-term apartment rental leases, generally one year or less, are not a subscription/deferred-revenue business; this test is not applicable. [Q3 2026 Form 10-Q, MD&A, Components of Our Revenues and Expenses, p.22] |
| Capitalized costs growing as % of revenue | Y — mechanical only | Total real-estate additions rose to $115.900m, 46.1% of FY2025 revenue, from $37.300m, 14.4%, in FY2024. The source does not split acquisition, value-add, and maintenance spend, so this is not evidence of aggressive capitalization. [Capital IQ Financials workbook, Cash Flow and Income Statement sheets, FY2024–FY2025] |
| Frequent accounting policy changes | N — not identified in supplied Q3 filing | No policy change was identified in the supplied Q3 10-Q; the absent FY2025 10-K prevents a full annual-policy comparison. [Q3 2026 Form 10-Q, Note 2 and Item 2 MD&A] |

Only one applicable accrual-quality flag is triggered, and it is a mechanically defined investment-intensity signal rather than evidence of a revenue accrual. The rising-accruals divergent-from-cash-earnings red-flag condition is therefore not met.

## 7. Reported vs Adjusted Reconciliation

| Metric | Reported | Adjusted | Difference | % of Reported | Recurring? | Evidence |
|---|---:|---:|---:|---:|---|---|
| EBITDA | N/A — not a GAAP line; $29.594m Q3 vendor calculation | No company-adjusted EBITDA disclosed | N/A | N/A | N/A | [Capital IQ Estimates Report, Consensus sheet, Q3 2026 actual EBITDA; Q3 2026 Form 10-Q, Statements of Operations, p.2] |
| EBIT | $6.363m Q3 GAAP operating income | No adjusted EBIT disclosed | N/A | N/A | N/A | [Q3 2026 Form 10-Q, Statements of Operations, p.2] |
| Net income | $(11.532)m Q3 GAAP net loss | FFO $11.653m; Core FFO $13.366m; AFFO $16.167m | +$23.185m / +$24.898m / +$27.699m | N/M — reported value is a loss | D&A, debt-amortization and SBC adjustments recur | [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO reconciliation, p.32] |
| EPS | $(0.45) Q3 diluted GAAP loss | FFO $0.46; Core FFO $0.52; AFFO $0.63 | +$0.91 / +$0.97 / +$1.08 | N/M — reported value is a loss | Same recurring adjustments | [Q3 2026 Form 10-Q, Statements of Operations, p.2; MD&A, FFO/Core FFO/AFFO reconciliation, p.32] |

The company does not disclose adjusted EBITDA, adjusted EBIT, or adjusted GAAP net income in the supplied evidence. Its FFO measures are separately reconciled REIT measures, not a like-for-like replacement for GAAP earnings or CFO. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO discussion, pp. 31–32]

## 8. Accounting Trap Checklist

| Trap | Triggered? (Y/N) | Evidence | Severity /100 *(higher = WORSE — inverted)* |
|---|---|---|---:|
| Stock-based compensation excluded from adjusted earnings | Y | AFFO adds back $7.910m of 9M 2026 SBC, less $0.031m noncontrolling interests; annual SBC has recurred at $6.997m–$10.543m. [Q3 2026 Form 10-Q, MD&A, FFO/Core FFO/AFFO reconciliation, p.32; Capital IQ Financials workbook, Cash Flow sheet, FY2021–FY2025] | 70 |
| Restructuring costs recur every year | N — no restructuring line identified | The supplied Q3 10-Q does not identify restructuring costs; missing annual filings limit the historical test. [Q3 2026 Form 10-Q, Statements of Operations, p.2] | 10 |
| Capitalized costs rising faster than revenue | Y — mechanical only | FY2025 real-estate additions/revenue were 46.1% versus 14.4% in FY2024, but the source does not classify the additions. [Capital IQ Financials workbook, Cash Flow and Income Statement sheets, FY2024–FY2025] | 45 |
| Receivable factoring / supplier finance disclosed | N — not disclosed, not proof of absence | The Q3 filing reports no off-balance-sheet arrangements; it does not provide a specific factoring or supplier-finance disclosure. [Q3 2026 Form 10-Q, Item 2 MD&A, Off-Balance Sheet Arrangements, p.40] | 10 |
| Inventory write-downs or reserve releases | N/A | No inventory is reported for this residential-property REIT. [Capital IQ Financials workbook, Balance Sheet sheet, FY2021–FY2025] | 0 |
| Revenue recognized before cash collection risk is clear | N | DSO declined and latest accounts receivable fell; rental leases generally run one year or less. This does not prove zero collection risk, but no trigger is visible. [Capital IQ Financials workbook, Balance Sheet and Income Statement sheets, FY2022–FY2025; Q3 2026 Form 10-Q, MD&A, Components of Our Revenues and Expenses, p.22] | 20 |
| Change in useful life / depreciation assumptions | N — not identified | No such change was identified in the supplied Q3 10-Q; the annual-filing history is incomplete. [Q3 2026 Form 10-Q, Note 2; MD&A, Critical Accounting Policies and Estimates, pp. 40–41] | 10 |
| Tax rate unusually low or boosted by one-off | N | REIT taxable income is generally distributed; the company reports no significant TRS taxes for 9M 2026 or 9M 2025. This is a REIT structure point, not an identified one-off tax boost. [Q3 2026 Form 10-Q, MD&A, REIT Tax Election and Income Taxes, p.39] | 15 |
| Large fair-value / mark-to-market gains | N — large gain not shown in the non-GAAP bridge | The 9M interest-rate-cap mark-to-market adjustment is $(0.205)m, less than 0.5% of Core FFO; this is not a large reported gain. [Q3 2026 Form 10-Q, MD&A, Interest Expense and FFO/Core FFO/AFFO reconciliation, pp. 25, 32] | 15 |

## 9. Earnings Quality Score

**54 / 100 — Material concerns: cash conversion is below 70% in all five available fiscal years, total-investment FCF is negative in three of five years and the latest TTM, and headline REIT measures exclude recurring SBC and recurring deferred-financing-cost amortization.** The score is not lower because receivables/DSO improved, cash conversion did not breach 50% in two of the latest three annual years, and the supplied primary filing provides a clear FFO-to-GAAP reconciliation. [Capital IQ Financials workbook, Cash Flow, Balance Sheet, and Income Statement sheets, FY2021–FY2025; Q3 2026 Form 10-Q, pp. 5, 31–32]

## 10. The Single Biggest Quality Concern

The clearest earnings-quality risk is the **$16.5m of discretionary adviser-fee waivers in 9M 2026** (versus $16.0m in 9M 2025). The waived amounts are permanent for the periods already reported, but the adviser is not contractually required to keep waiving fees on New Assets. That makes current GAAP, FFO and cash earnings partly dependent on an affiliate's continuing choice rather than only on property operations. The risk is compounded by CFO/EBITDA conversion of 57%–70%, a $16.078m current-period hedge-settlement cash receipt, and the inability to split property investment into maintenance and growth. These facts do not establish accounting misconduct or fictitious earnings; they limit how much reported FFO/AFFO can be treated as durable, fully cash-backed earnings. [Q3 2026 Form 10-Q, MD&A, Results of Operations, pp. 23–25; Consolidated Statements of Cash Flows, p.5; Capital IQ Financials workbook, Cash Flow and Income Statement sheets, FY2021–FY2025]
