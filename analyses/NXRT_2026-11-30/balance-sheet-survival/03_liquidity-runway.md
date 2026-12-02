# Liquidity Runway — NXRT

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts below are USD millions and use the latest reported balance-sheet date, 30 September 2026, unless a trailing-12-month (LTM) cash-flow period is stated.

## 1. Liquidity Sources (committed only)

| Source | Amount | Usable? | Notes | Source |
|---|---:|---|---|---|
| Cash & equivalents | $15.803 | Y | No trapped or offshore restriction is disclosed. Restricted cash is excluded. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1] |
| Liquid short-term investments | $4.597 | Y | Trading securities; no restriction is disclosed in the vendor balance-sheet export. | [Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export] |
| Revolver / facilities (commitment) | $200.000 | N — not added separately | Committed JPM Credit Facility. The optional additional $200.000m requires lender consent and is excluded. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Revolver availability (if disclosed) | $118.855 | Y, subject to continuing compliance | This is the filed availability after $79.145m drawn and a $2.000m letter of credit; it is counted instead of the $200.000m commitment. The facility matures 30 Jun. 2028. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| **Total usable liquidity** | **$139.255** |  | **$15.803m + $4.597m + $118.855m.** Restricted cash of $38.845m is excluded. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export] |

The filing identifies a cash-reserve covenant category but does not disclose its minimum, whether it is currently binding, or any facility reserve. No unproven reserve is deducted from the $139.255m figure; this may overstate usable liquidity. It also describes about $5.5m of renovation value-add reserves, without establishing that these are restricted cash within the reported cash balance, so they are flagged rather than deducted. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39]

Data-control note: the frozen-generation manifest records the literal token `warnings: []` for the Q3 2026 Form 10-Q and the Capital IQ Financials workbook Balance Sheet and Cash Flow sheets. Its scope is `repeated monetary separator patterns only; not semantic verification`; coordinates, if warnings existed, would be literal LF lines and Unicode columns, 1-based, start-inclusive/end-exclusive. The corpus has no labelled extractor annotation for these sources, so there is no warning token, extract reference, or LF-line/column span to carry forward. This limited empty check is not proof of accuracy. [Frozen-generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen-generation `corpus.txt`]

## 2. Near-Term Uses (next 12 months)

| Use | Amount | Source |
|---|---:|---|
| Debt maturities (from 02) | $0.000 | No contractual principal is due through 30 Sep. 2027. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10] |
| Cash interest | $79.743 | LTM cash interest paid, a backward-looking 12-month measure. The filing reports $59.258m paid in the first nine months of 2026; that interim amount is not annualised. [Capital IQ Financials workbook, Cash Flow sheet, LTM Sep. 2026 — tier-5 vendor export; Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p. 5] |
| Cash finance costs absent from the chosen FCF (separate-use amount only) | Not assessable | The filing reports cash interest paid only as a supplemental disclosure; it does not identify the payment as inside CFO, investing, or financing cash flow. This is not treated as zero. It is not needed as a separate adjustment under the gross-obligations basis below. [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p. 5] |
| Maintenance capex | $10.977–$14.303 indicative annual maintenance/replacement range | Calculation: 13,305 portfolio units × ($575–$725 repairs and maintenance + $250–$350 non-recurring capex/lender replacement reserve per unit). Repairs are expensed and the filing does not establish the cash classification or a forward total; this is a management-guidance range, not a filed 12-month cash forecast. [Q3 2026 Form 10-Q, MD&A—Portfolio, p. 28; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39] |
| Committed dividends / buybacks | $13.541 minimum disclosed common dividend; $0 committed buybacks | The Board declared a Q4 dividend of $0.53 per share payable 31 Dec. 2026. The $13.541m is an inference: $0.53 × 25.549813m common shares at 30 Sep.; it excludes any amount not disclosed for OP noncontrolling interests. The $150m repurchase authorization discussed on the call is discretionary, not a committed cash use. | [Q3 2026 earnings-call transcript, prepared remarks, p. 6; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export; Q3 2026 earnings-call transcript, Q&A, pp. 11–12] |
| **Total near-term uses** | **$104.261–$107.587 partial gross-obligations build** | **$0.000m maturities + $79.743m LTM cash interest + $10.977–$14.303m maintenance/replacement range + $13.541m one declared common dividend.** It excludes no known cash use, but subsequent dividends, OP distributions, the exact maintenance cash split, and any undisclosed cash-reserve requirement are not proven. |

## 3. Runway

| Metric | Value |
|---|---:|
| Total committed liquidity | $139.255m |
| Annual FCF (or proxy) | **$(37.997)m reported FCF** = LTM CFO $74.386m − total real-estate additions $112.383m. |
| Reported FCF versus explicitly adjusted FCF / proxy; source period | Reported FCF is $(37.997)m for LTM Sep. 2026. No adjusted FCF/proxy is selected. The sidecar's status-`present` `ltm_ocf_m` of $74.4m reconciles to the $74.386m workbook read by rounding; its $72.711m levered-FCF figure is a different after-interest vendor measure and is not substituted. |
| Cash-finance-cost bridge: paid inside CFO / outside CFO / already deducted / unresolved | Paid: $59.258m in 9M 2026 and $79.743m LTM vendor read. Inside CFO: not separately disclosed. Outside CFO: not identified. Already deducted in reported FCF: not established. Unresolved: cash-interest classification and the cash treatment of capitalised interest/lease items. |
| Cash finance costs added once as a separate use | $79.743m LTM cash interest in the gross-obligations build; it is not also deducted from FCF. |
| Basis used (net-of-FCF / gross-obligations) | **Gross-obligations.** Reported FCF is negative and total real-estate additions do not separate maintenance, value-add spending, and acquisitions. |
| Annual net cash burn (on the stated basis — see step 4) | $104.261–$107.587m partial gross obligations. |
| Monthly net cash burn (annual burn ÷ 12) | $8.688–$8.966m. |
| **Liquidity runway (months) = liquidity ÷ monthly net cash burn** | **15.5–16.0 months, conditional and incomplete—not a fully proven 12-month liquidity conclusion.** |

Formula on the gross-obligations basis: `monthly burn = ($0.000m maturities + $79.743m cash interest + $10.977–$14.303m maintenance/replacement range + $13.541m declared common dividend) / 12 = $8.688–$8.966m`; `runway = $139.255m / monthly burn = 15.5–16.0 months`. Each cash interest and maintenance item appears once; reported FCF is not subtracted. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10; Capital IQ Financials workbook, Cash Flow sheet and Balance Sheet sheet, LTM/Sep. 2026 — tier-5 vendor export; Q3 2026 earnings-call transcript, prepared remarks, p. 6]

Reported FCF is a mechanical CFO-minus-total-capex measure, not proof of recurring property cash burn: the $112.383m real-estate-additions line has no maintenance/value-add/acquisition split. Still, its negative value and the unreconciled cash-finance-cost classification prevent a net-of-FCF self-funding conclusion. The relevant source checks are the executed facility/compliance certificate (cash-reserve requirement and availability mechanics) and a cash-capex schedule that separates maintenance, value-add, acquisitions, lease uses, and capitalised interest. [Capital IQ Financials workbook, Cash Flow sheet, LTM Sep. 2026 — tier-5 vendor export; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39]

### Seasonality / Peak Liquidity Need (Hard Check)

The Q3 call describes a seasonally heavy quarter of expense work, but neither it nor the filing quantifies a seasonal working-capital build or peak liquidity requirement. **Peak working-capital need not disclosed — runway may be overstated.** [Q3 2026 earnings-call transcript, prepared remarks, p. 4; Q3 2026 Form 10-Q, MD&A—Liquidity and Capital Resources, pp. 34–35]

## 4. Sources & Uses Bridge

Already-in-hand cash plus trading securities are only $20.400m, or 14.6% of the $139.255m headline liquidity, and cover roughly 2.3 months of the partial gross-obligations burn. The remaining $118.855m, or 85.4%, is a committed facility draw that adds debt and depends on continued compliance; it is not cash already held. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export]

Internal cash generation is not credited to this runway: LTM reported FCF is $(37.997)m, with the capex split and cash-interest classification unresolved. There is no principal maturity in the next 12 months, but covering the listed cash uses beyond roughly 2.3 months requires the currently available revolver; management's view that cash, operating cash flow, and potential financing will fund the next year is a stated expectation, not evidence that the listed uses are internally self-funded. [Q3 2026 Form 10-Q, MD&A—Liquidity and Capital Resources, pp. 34–35; Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]

## 5. Liquidity Read

**Verdict: 15.5–16.0 months of partial gross-obligations runway, with external facility access required after roughly 2.3 months of in-hand cash/securities.** The calculation does not rely on FCF, because reported LTM FCF is $(37.997)m and its cash-finance-cost and capex classifications are not reconciled.

The single biggest liquidity risk is that $118.855m of the $139.255m headline cushion is revolver availability while the cash-reserve covenant, numerical headroom, and springing terms are not disclosed. The headline months may also be overstated because the build includes only the declared Q4 common dividend and an indicative maintenance range, not uncommitted future distributions or a disclosed peak working-capital need. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Q3 2026 earnings-call transcript, prepared remarks, p. 6]
