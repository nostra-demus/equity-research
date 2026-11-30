# Accounting Forensics — NXRT

## 0. Sector Gate & Inputs

All monetary amounts are USD millions unless stated. NXRT is a US GAAP, externally managed multifamily residential REIT, not a bank, NBFC, or insurer; the financials-sector overlay does not apply.

| Item | Detail | Source |
|---|---|---|
| Sector (from triage 00) | Residential multifamily REIT; externally managed. | [management-governance/00_governance-data-triage.md, §5A] |
| Financials overlay applied? (bank/NBFC/insurer → battery invalid) | No. REIT accounting is not excluded from the battery by the financials overlay. | [management-governance/00_governance-data-triage.md, §5A] |
| Years of audited annual history in pool | 0. The corpus has one unaudited Q3 2026 Form 10-Q; the FY2025 Form 10-K is explicitly absent. Capital IQ carries vendor annual columns, but those are not audited filings. | [management-governance/00_governance-data-triage.md, §§1–3; Q3 2026 Form 10-Q, Note 1 and Note 2] |
| earnings/06 baseline present? | Yes. It uses the available filing for 9M 2026 and vendor annual history where annual filings are absent. | [earnings/06_earnings-quality.md, opening paragraph] |
| balance-sheet-survival/01 debt stack present? | Yes. | [balance-sheet-survival/01_capital-structure-and-leverage.md, §§1–7] |
| Battery computable? (needs 2 consecutive annual filings) | No — required audited FY2024 and FY2025 annual filings are absent. Vendor figures are not substituted into Beneish or Dechow. | [management-governance/00_governance-data-triage.md, §3] |

Evidence-control note: the frozen generation manifest records numeric_reading_check version 1 for the Q3 2026 Form 10-Q and relevant Capital IQ sheets. Its literal scope is “repeated monetary separator patterns only; not semantic verification”; every relevant entry has literal warnings: [] and the corpus carries no labelled extractor annotation for these sources. Therefore there is no warning token, source/extract reference, or canonical LF-line/Unicode-column span to carry forward. The empty limited-pattern check is not proof of numerical accuracy. [Frozen generation manifest.json, relevant source/sheet numeric_reading_check; frozen corpus.txt]

## 1. Battery Inputs (two consecutive audited annual filings — every number cited, verbatim per §5)

| Input line item | FY{t−1} | FY{t} | Evidence |
|---|---:|---:|---|
| Revenue | Not proven | Not proven | Required audited annual filings absent; vendor annual figures deliberately not substituted. [management-governance/00_governance-data-triage.md, §3] |
| Trade receivables | Not proven | Not proven | Same limitation. |
| Cost of goods sold / gross margin | Not proven | Not proven | Same limitation. |
| Current assets | Not proven | Not proven | Same limitation. |
| Net PP&E | Not proven | Not proven | Same limitation. |
| Securities / non-current investments | Not proven | Not proven | Same limitation. |
| Total assets | Not proven | Not proven | Same limitation. |
| Depreciation & amortization | Not proven | Not proven | Same limitation. |
| SG&A | Not proven | Not proven | Same limitation. |
| Long-term debt | Not proven | Not proven | Same limitation. |
| Current liabilities | Not proven | Not proven | Same limitation. |
| CFO (cash from operations) | Not proven | Not proven | Same limitation. |
| Net income from continuing operations | Not proven | Not proven | Same limitation. |
| Inventory | Not proven | Not proven | Same limitation. |
| Cash & bank deposits | Not proven | Not proven | Same limitation. |
| Interest income | Not proven | Not proven | Same limitation. |
| Cash taxes paid | Not proven | Not proven | Same limitation. |
| Securities issued during FY{t} (equity/debt/convertible/QIP) | Not proven | Not proven | Same limitation. |

The current filing is an interim document and says its annual audited statements are in the 2025 Annual Report. It cannot supply two annual audited periods or the t−2 opening balance needed for Dechow. [Q3 2026 Form 10-Q, Note 1 and Note 2]

## 2. Beneish M-Score (A8-14) — computation withheld

Battery not computable: the frozen evidence contains no audited annual 10-Ks. The Beneish M-score must be computed from two consecutive audited annual filings; calculating it from vendor workbook rows would violate the required input and source rules.

| Composite / rule | Value | Green band | Amber band | Red band | Verdict |
|---|---:|---|---|---|---|
| M-score | Not computable | < −2.22, no component in zone | −2.22 to −1.78 | > −1.78 | Insufficient Data |
| Components in manipulator zone | Not computable | 0 | 1–2 | ≥3 | Insufficient Data |

## 3. Dechow F-Score & Accrual Battery (A8-17, A8-18) — computation withheld

Battery not computable: the two audited annual periods, including the t−2 opening balance required for ΔCASH_SALES and ΔROA, are absent. No composite F-score or issuance-in-a-flagged-year conclusion is made.

| Test | Value | Green band | Red band | Verdict | Evidence |
|---|---:|---|---|---|---|
| Dechow F-score (1.00 = average company) | Not computable | <1.00 | ≥1.85 | Insufficient Data | [management-governance/00_governance-data-triage.md, §3] |
| RSST accruals / average assets | Not computable | ≤3% | ≥10% | Insufficient Data | Same limitation. |
| Soft assets % of total assets | Not computable | <50% | >65% and rising | Insufficient Data | Same limitation. |
| Δ receivables / average assets | Not computable | <2% | ≥5% without acquisition | Insufficient Data | Same limitation. |
| Δ inventory / average assets | Not computable | <2% | ≥5% without acquisition | Not Applicable — no inventory is reported for the REIT; battery still cannot be computed. | [earnings/06_earnings-quality.md, §3] |
| A8-18 — issuance in a flagged year | Not computable | none while flagged | issued while F ≥1.85 or TATA ≥0.031 | Insufficient Data | The 10-Q reports 185,343 LTIP shares issued in 9M 2026 and no ATM shares in that period, but the required annual accrual test is unavailable. [Q3 2026 Form 10-Q, Note 6—Stockholders’ Equity] |

## 4. Cash Authenticity (A8-19)

| Test | Value | Band | Verdict | Evidence |
|---|---:|---|---|---|
| Interest income ÷ average cash & deposits (implied yield) | Not computable — no scope-matched cash/deposit-interest line. The filing identifies $0.7m Waterford related-party loan interest within other income, which cannot be treated as deposit interest. | Not applicable until numerator is scope-matched. | Insufficient Data | [Q3 2026 Form 10-Q, Statements of Operations p.2; Note 9, p.18] |
| Period risk-free rate (instrument, source, date) | Not used because implied cash yield is not computable. | — | Not applicable | Same limitation. |
| Gap | Not computable. | Green within ~150bp; Red implied yield <50% of risk-free on a material pile. | Insufficient Data | Same limitation. |
| Cash held in company's own name at major banks? | $15.803 cash and equivalents and $38.845 restricted cash reported; bank names/custody terms are not disclosed in the supplied filing. | Red: held in trust / third-party custody. | Insufficient Data | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| Auditor obtained independent bank confirmations? | Not proven — FY2025 audited report is absent. | Red: confirmations not independently obtained. | Insufficient Data | [management-governance/00_governance-data-triage.md, §2] |

## 5. Revenue Quality (A8-15)

| Cross-check | FY{t−1} | FY{t} | Band | Verdict | Evidence |
|---|---:|---:|---|---|---|
| Revenue growth vs cash-taxes-paid growth | 9M 2025 revenue $189.194; cash taxes paid not separately disclosed. | 9M 2026 revenue $192.621, +1.8%; cash taxes paid not separately disclosed. | Red requires revenue growth while cash taxes stay flat. | Insufficient Data — no cash-tax line. | [Q3 2026 Form 10-Q, Statements of Operations p.2; Statements of Cash Flows p.5] |
| Collections proxy (revenue − Δreceivables) vs revenue | Not comparable from primary evidence because the 9M 2025 opening receivable is absent. | $194.484 = $192.621 revenue − ($7.196 − $9.059 receivables); receivables fell $1.863. | Red requires flat collections while revenue grows. | Amber — current-period proxy supports collections, but no matched prior-period primary comparison. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Statements of Operations p.2] |
| Unbilled revenue + contract assets, % of revenue | Not proven. | Not proven. | Green <10%; Red >25% or mark-to-model. | Insufficient Data — no contract-asset amount in the supplied interim filing. | [Q3 2026 Form 10-Q, Note 2] |
| Order book: contractually binding or MOU-paper? | Not applicable. | Not applicable. | Red: non-binding MOUs presented as demand. | Not Applicable — apartment-rental REIT; no order-book claim was used. | [Q3 2026 Form 10-Q, MD&A—Components of Revenues and Expenses, p.22] |

## 6. Accrual & Conversion Baseline (A8-01, A8-11, A8-12) — figures from earnings/06 where present

CFO means cash from operations, the operating cash the business generated. EBITDA means earnings before interest, tax, depreciation and amortisation, an operating-earnings measure rather than cash flow.

| Test | Raw value | Green band | Red band | Trend (3–5y) | Verdict | Evidence |
|---|---:|---|---|---|---|---|
| A8-01 — CFO/PAT | Not meaningful in the interim period: CFO was $68.294 while GAAP net loss was $26.958. | ≥0.8 sustained | <0.6, esp. persistent | Not proven from audited annual filings. | Insufficient Data | [Q3 2026 Form 10-Q, Statements of Cash Flows p.5; Statements of Operations p.2] |
| A8-11 — cash EPS / accounting EPS | Not meaningful: 9M 2026 GAAP diluted EPS was a $(1.05) loss and no cash-EPS measure is reported. | ≈1 | <0.7 | Not proven. | Insufficient Data | [Q3 2026 Form 10-Q, Statements of Operations p.2] |
| A8-12 — CFO/EBITDA | 60.67% LTM = $74.386 CFO / $122.615 vendor standard EBITDA. CIQ sidecar's status-present reads round to $74.4m and $122.6m. | ≥0.7 | <0.5 sustained | FY2023 68.67%; FY2024 57.19%; FY2025 67.30%; latest LTM 60.67%. | Amber — below 70% but not a sustained <50% red trigger. | [earnings/06_earnings-quality.md, §§1–2; CIQ facts: ltm_ocf_m and ltm_ebitda_m] |

## 7. Balance-Sheet Hygiene (A8-02, A8-03, A8-04, A8-06)

| Test | Raw value | Green band | Red band | Trend | Verdict | Evidence |
|---|---:|---|---|---|---|---|
| A8-02 — working-capital days | Receivable days: FY2023 20.86, FY2024 18.93, FY2025 15.54; interim receivables fell to $7.196 from $9.059 at 2025 year-end. | stable or negative | rising >20% without disclosed change | Improving. | Green | [earnings/06_earnings-quality.md, §3; Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| A8-03 — receivables aged >6 months | No ageing ladder. Related-party receivables shown as $0.0m at both Sep-2026 and Dec-2025. | minimal, stable, dispersed | rising sharply or related-party concentrated | Ageing not assessable. | Insufficient Data | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| A8-04 — expense capitalization | $5.977 rehab expenditure in 9M 2026 versus $4.207m in 9M 2025. The filing says non-recurring capex may be capitalized or expensed depending on type; its classification mix is not quantified. | conservative, stable rate | capitalized development/interest rising | Spend increased, classification unknown. | Amber | [Q3 2026 Form 10-Q, MD&A—Capital Expenditures and Value-Add Program, pp.38–39] |
| A8-06 — goodwill vs net worth; impairment history | No goodwill line appears on the interim balance sheet; annual impairment history is absent. | modest and genuinely tested | goodwill > net worth or serial impairments | Not assessable annually. | Insufficient Data | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; management-governance/00_governance-data-triage.md, §2] |

## 8. P&L Quality (A8-05, A8-08, A8-09, A8-10)

| Test | Raw value | Green band | Red band | Trend | Verdict | Evidence |
|---|---:|---|---|---|---|---|
| A8-05 — exceptionals frequency; other income % of PBT | 9M 2026 other income $8.363; pre-tax income was a $26.958 loss, so an other-income/PBT percentage is not meaningful. The $0.7m Waterford related-party loan interest sits in other income. | rare; <10% of PBT or clearly treasury | one-offs yearly or other income >⅓ PBT | Annual primary series absent. | Amber | [Q3 2026 Form 10-Q, Statements of Operations p.2; Note 9, p.18] |
| A8-08 — depreciation charge vs asset base | 9M depreciation and amortisation $71.415 versus $72.192, down 1.1%; net operating real estate also fell to $1,772.220 from $1,813.894. | charge tracks asset base | unexplained large drop on stable base | No large interim drop. | Green | [Q3 2026 Form 10-Q, Statements of Operations p.2; Consolidated Balance Sheets p.1] |
| A8-09 — provisioning adequacy | Provision for bad debts was $1.184 in 9M 2026 versus $1.118 in 9M 2025; no annual allowance/coverage disclosure is available. | coverage stable | releases fund earnings | Interim charge rose $0.066. | Insufficient Data | [Q3 2026 Form 10-Q, Statements of Cash Flows p.5] |
| A8-10 — effective tax rate vs statutory | The REIT distributes taxable income to maintain REIT status; it reports no significant taxes associated with its TRS in either 9M period. | near statutory or fully explained | persistently far below, unexplained | Structural REIT tax treatment. | Not Applicable — effective-rate test is not a useful fabrication screen for the qualifying REIT business. | [Q3 2026 Form 10-Q, MD&A—REIT Tax Election and Income Taxes, p.39] |

## 9. Policy, Estimate & Perimeter Stability (A8-07, A8-13, A8-16)

| Test | Finding | Green band | Red band | Verdict | Evidence |
|---|---|---|---|---|---|
| A8-07 — policy / estimate / year-end changes | No profit-boosting policy or fiscal-year change was identified in the Q3 10-Q, but annual policy comparison is not possible. | stable | profit-boosting changes or FY-end change | Insufficient Data | [Q3 2026 Form 10-Q, Note 2 and MD&A—Critical Accounting Policies and Estimates, pp.40–41] |
| A8-13 — consolidation perimeter | The 10-Q reports the operating partnership, its general partner and a wholly owned taxable REIT subsidiary, but a year-over-year annual perimeter test is unavailable. | stable, changes explained | churn or engineered deconsolidation | Insufficient Data | [Q3 2026 Form 10-Q, Note 1, pp.6–7] |
| A8-16 — segment / geography disclosure shifts | The Q3 10-Q presents one NXRT reportable segment; no annual segment-history comparison is supplied. | stable or visibility-improving | merger/redefinition when a segment deteriorates | Insufficient Data | [Q3 2026 Form 10-Q, Note 11—Segment Reporting] |

## 10. Regulator-Found Divergence (A8-20) — swept per frameworks/GOVERNANCE_DATABASES.md

| Check | Finding | Red band | Verdict | Evidence |
|---|---|---|---|---|
| Regulator inspection divergence vs reported numbers | Not proven. Official SEC domain searches for litigation releases, administrative proceedings, accounting-fraud and directed-forensic-audit terms returned normal NXRT filings, but the SEC enforcement-search endpoints were inaccessible in this run. A search-result absence is not a clean sweep. | any regulator-found divergence | Insufficient Data — coverage-limited | [Web: SEC domain searches for NexPoint Residential Trust, 2026-11-30, coverage-limited] |
| Lender- or regulator-directed forensic audit | Not proven. Same coverage limit. | any (RF-ACC-005) | Insufficient Data — coverage-limited | [Web: SEC domain searches for NexPoint Residential Trust, 2026-11-30, coverage-limited] |

## 11. Leverage & Advances Hygiene (A14-01, A14-02) — debt stack from balance-sheet-survival/01 where present

Net debt means debt less cash. The strict basis uses only cash equivalents; it does not net restricted cash or investments.

| Test | Raw value (basis labeled per §15) | Green band | Red band | Trend | Verdict | Evidence |
|---|---:|---|---|---|---|---|
| A14-01 — net debt / EBITDA (governance lens) | 12.90x strict = $1,575.350 net debt / $122.099 LTM standard EBITDA. CIQ sidecar's broad vendor read is $1,570.8m net debt and $122.6m EBITDA; it reconciles within rounding but is not substituted for the strict ratio. | net cash or <0.5x | >3x | Strict leverage rose from 11.04x FY2023 to 11.20x FY2024, 12.43x FY2025 and 12.90x latest. | Red — the ratio exceeds the red band; this is a financing risk, not by itself evidence of accounting manipulation. | [balance-sheet-survival/01_capital-structure-and-leverage.md, §§4–6; CIQ facts: net_debt_m, ltm_ebitda_m] |
| A14-02 — loans & advances % of total assets | Waterford related-party note receivable: $14.7 / $1,860.177 total assets = 0.79%. | <2%, ordinary-course | >5%, rising, or never repaid | New in 2026; principal repayments of $7.4m were reported in the 9M period. | Amber — below 2%, but related-party and new; monitor repayment and terms. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Note 9, p.18; Statements of Cash Flows p.5] |

## 12. Forensics Read

The required manipulation batteries cannot be run because both audited annual filings are missing; this is a refusal to make a clean accounting-forensics call, not evidence of misconduct. The supported interim evidence is mixed: receivables and DSO improved, but LTM CFO/EBITDA is only 60.67%, and current cash flow includes $16.078m of derivative-settlement receipts. The single Red item is strict net debt/EBITDA of 12.90x, which is a balance-sheet risk rather than a manipulation pattern. Cash authenticity remains not proven because the filing does not separate cash/deposit interest and the annual auditor confirmation basis is absent.

## Sweep Log

| Database | Query | Date | Results | Attributed? (identifier used) | Coverage note |
|---|---|---|---:|---|---|
| SEC Litigation Releases / Administrative Proceedings / EDGAR full-text | “NexPoint Residential Trust”; accounting-fraud; directed-forensic-audit | 2026-11-30 | No enforcement item returned; ordinary filings returned | NXRT CIK 0001620393 / File No. 001-36663 | Coverage-limited: direct SEC enforcement-search endpoints inaccessible; absence is not a clean sweep. |

## Universal Findings Table

| Finding ID | Section | Question / Test | Standardized Verdict | Raw Value | Unit | Current Period | Prior Period | Trend | Peer Benchmark | Peer Verdict | Score | Max Score | Penalty | Confidence 1–5 | Materiality | Evidence | As-of Date | Analyst Interpretation | Red Flag Triggered? | Red Flag ID | Follow-up Required |
|---|---|---|---|---:|---|---|---|---|---|---|---:|---:|---:|---:|---|---|---|---|---|---|---|
| 11-001 | 6 | A8-01 — CFO/PAT | Insufficient Data | N/M; CFO 68.294 vs GAAP loss 26.958 | USD m | 9M 2026 | 9M 2025 | N/M | No peer set | Not assessed | 0 | 3 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, pp.2, 5] | 2026-09-30 | GAAP loss makes ratio non-meaningful. | No | — | Obtain FY2024–FY2025 audited CFO/PAT. |
| 11-002 | 7 | A8-02 — working-capital days creep | Green | DSO 15.54 | days | FY2025 vendor | FY2024 vendor | Improving | No peer set | Not assessed | 0 | 3 | 0 | 3 | Low | [earnings/06_earnings-quality.md, §3] | 2025-12-31 | DSO declined; interim AR also declined. | No | — | Confirm against FY2025 10-K. |
| 11-003 | 7 | A8-03 — receivables aged >6 months | Insufficient Data | No ageing ladder | — | Sep-2026 | Dec-2025 | Not assessable | No peer set | Not assessed | 1 | 3 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, p.1] | 2026-09-30 | $0 related-party AR does not establish ageing quality. | No | — | Obtain receivable ageing/allowance disclosure. |
| 11-004 | 7 | A8-04 — expense capitalization | Amber | Rehab capex 5.977 vs 4.207 | USD m | 9M 2026 | 9M 2025 | Rising | No peer set | Not assessed | 1 | 3 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, pp.38–39] | 2026-09-30 | Classification mix is undisclosed; no red conclusion. | No | — | Split capitalized from expensed value-add spending. |
| 11-005 | 8 | A8-05 — exceptionals / other income | Amber | Other income 8.363; PBT loss 26.958 | USD m | 9M 2026 | 9M 2025 | Not assessable | No peer set | Not assessed | 1 | 2 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, p.2; Note 9 p.18] | 2026-09-30 | Loss denominator prevents a clean PBT ratio. | No | — | Obtain audited three-year other-income detail. |
| 11-006 | 7 | A8-06 — goodwill / impairment | Insufficient Data | No interim goodwill line; annual test absent | — | Sep-2026 | Dec-2025 | Not assessable | No peer set | Not assessed | 1 | 3 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, p.1] | 2026-09-30 | Interim balance alone cannot establish impairment history. | No | — | Obtain FY2025 10-K goodwill note. |
| 11-007 | 9 | A8-07 — policy / estimate / year-end changes | Insufficient Data | No change identified in Q3 filing | — | Q3 2026 | FY2025 | Not assessable | No peer set | Not assessed | 1 | 2 | 0 | 3 | Medium | [Q3 2026 Form 10-Q, Note 2; MD&A pp.40–41] | 2026-11-04 | Annual comparison missing. | No | — | Compare FY2024 and FY2025 policies. |
| 11-008 | 8 | A8-08 — depreciation consistency | Green | D&A 71.415 vs 72.192; net real estate 1,772.220 vs 1,813.894 | USD m | 9M 2026 | 9M 2025 / Dec-2025 assets | Stable | No peer set | Not assessed | 0 | 2 | 0 | 4 | Low | [Q3 2026 Form 10-Q, pp.1–2] | 2026-09-30 | No large unexplained drop. | No | — | Confirm annual useful-life disclosures. |
| 11-009 | 8 | A8-09 — provisioning adequacy | Insufficient Data | Bad-debt provision 1.184 vs 1.118 | USD m | 9M 2026 | 9M 2025 | Slightly higher | No peer set | Not assessed | 1 | 2 | 0 | 3 | Low | [Q3 2026 Form 10-Q, p.5] | 2026-09-30 | One interim charge does not establish coverage adequacy. | No | — | Obtain annual reserve roll-forward. |
| 11-010 | 8 | A8-10 — effective tax rate | Not Applicable | REIT taxation; no significant TRS tax | — | 9M 2026 | 9M 2025 | Structural | No peer set | Not assessed | 0 | 1 | 0 | 5 | Low | [Q3 2026 Form 10-Q, p.39] | 2026-09-30 | The conventional statutory-ETR screen is not informative here. | No | — | Monitor REIT-status compliance. |
| 11-011 | 6 | A8-11 — cash EPS / accounting EPS | Insufficient Data | GAAP diluted EPS $(1.05); cash EPS absent | USD/share | 9M 2026 | 9M 2025 | N/M | No peer set | Not assessed | 1 | 3 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, p.2] | 2026-09-30 | Loss makes ratio non-meaningful. | No | — | Obtain annual cash-EPS bridge. |
| 11-012 | 6 | A8-12 — CFO/EBITDA conversion | Amber | 60.67% | % | LTM Sep-2026 | FY2025 67.30% | Lower | No peer set | Not assessed | 2 | 3 | 0 | 3 | Medium | [earnings/06_earnings-quality.md, §§1–2] | 2026-09-30 | Below green but not sustained red. | No | — | Explain CFO/EBITDA bridge and hedge settlements. |
| 11-013 | 9 | A8-13 — consolidation perimeter | Insufficient Data | OP, OP GP and TRS disclosed; no annual comparison | — | Q3 2026 | FY2025 | Not assessable | No peer set | Not assessed | 1 | 2 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, Note 1] | 2026-11-04 | No basis to call perimeter stable. | No | — | Obtain FY2024/FY2025 subsidiary lists. |
| 11-014 | 2 | A8-14 — Beneish M-score | Insufficient Data | Not computable | — | FY2025 | FY2024 | Not assessable | Model thresholds | Not assessed | 0 | 8 | 0 | 5 | High | [management-governance/00_governance-data-triage.md, §3] | 2026-11-30 | Audited annual inputs absent. | No | — | Obtain FY2024 and FY2025 10-Ks. |
| 11-015 | 5 | A8-15 — revenue quality | Amber | 9M revenue +1.8%; current collections proxy 194.484 | USD m | 9M 2026 | 9M 2025 | Partial support | No peer set | Not assessed | 1 | 4 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, pp.1–2] | 2026-09-30 | Cash taxes and contract assets missing. | No | — | Obtain cash-tax and contract-asset detail. |
| 11-016 | 9 | A8-16 — segment/geography shifts | Insufficient Data | One reportable segment; no annual comparison | — | Q3 2026 | FY2025 | Not assessable | No peer set | Not assessed | 1 | 2 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, Note 11] | 2026-11-04 | Single period cannot test a disclosure shift. | No | — | Obtain FY2024/FY2025 segment notes. |
| 11-017 | 3 | A8-17 — Dechow F-score / accruals | Insufficient Data | Not computable | — | FY2025 | FY2024 | Not assessable | Model thresholds | Not assessed | 0 | 8 | 0 | 5 | High | [management-governance/00_governance-data-triage.md, §3] | 2026-11-30 | Required audited balance-sheet dates absent. | No | — | Obtain FY2023–FY2025 audited balance sheets. |
| 11-018 | 3 | A8-18 — issuance in flagged year | Insufficient Data | 185,343 LTIP shares; no ATM shares; battery unavailable | shares | 9M 2026 | 9M 2025 | N/A | No peer set | Not assessed | 0 | 1 | 0 | 4 | Medium | [Q3 2026 Form 10-Q, Note 6] | 2026-09-30 | Cannot test flagged-year condition. | No | — | Re-test after annual battery. |
| 11-019 | 4 | A8-19 — cash authenticity | Insufficient Data | Cash 15.803; restricted cash 38.845; yield uncomputable | USD m | Sep-2026 | Dec-2025 | Not assessable | US 1-year Treasury unavailable for uncomputable test | Not assessed | 0 | 5 | 0 | 4 | High | [Q3 2026 Form 10-Q, p.1; Note 9 p.18] | 2026-09-30 | Cash-interest scope and auditor confirmations absent. | No | — | Obtain annual audit confirmation basis and cash-interest note. |
| 11-020 | 10 | A8-20 — regulator-found divergence | Insufficient Data | SEC enforcement sweep coverage-limited | — | 2026-11-30 | — | Not assessable | None | Not assessed | 1 | 3 | 0 | 2 | High | [Web: SEC searches, 2026-11-30, coverage-limited] | 2026-11-30 | No clean conclusion from inaccessible endpoints. | No | — | Re-run SEC enforcement/AAER search. |
| 11-021 | 11 | A14-01 — net debt / EBITDA | Red | 12.90x strict | x | LTM Sep-2026 | FY2025 12.43x | Deteriorating | Module red band >3x | Worse | 15 | 15 | 0 | 5 | High | [balance-sheet-survival/01_capital-structure-and-leverage.md, §§4–6] | 2026-09-30 | High leverage; not itself a manipulation finding. | No | — | Reconcile deleveraging plan and refinancing capacity. |
| 11-022 | 11 | A14-02 — loans & advances / assets | Amber | 0.79% = 14.7 / 1,860.177 | % | Sep-2026 | Dec-2025: no Waterford note | Rising | Module green <2% ordinary course | In line numerically | 1 | 3 | 0 | 5 | Medium | [Q3 2026 Form 10-Q, p.1; Note 9 p.18] | 2026-09-30 | Below red threshold but related-party and new. | No | — | Monitor collection, extension and related-party terms. |

## Accounting-Forensics Risk Score (INVERTED — higher = WORSE)

| Component | Score | Max Score | Evidence |
|---|---:|---:|---|
| Accrual battery — Beneish + Dechow (A8-01, A8-11, A8-12, A8-14, A8-17, A8-18) | Insufficient Data | 25 | Both audited annual filings are absent; only interim CFO/EBITDA is available. |
| Cash authenticity (A8-19) | Insufficient Data | 15 | No scope-matched cash-interest line and no auditor confirmation basis. |
| Revenue quality (A8-15) | 3 | 15 | Interim receivables declined; cash-tax and contract-asset checks missing. |
| Balance-sheet hygiene — WC creep, receivables ageing, capitalization, goodwill, consolidation (A8-02, A8-03, A8-04, A8-06, A8-13) | 5 | 20 | DSO improved, but age, classification, impairment and perimeter tests are incomplete. |
| P&L quality & policy stability (A8-05, A8-07, A8-08, A8-09, A8-10, A8-16, A8-20) | 3 | 10 | No material depreciation anomaly; several annual tests and SEC sweep coverage are incomplete. |
| Leverage & advances hygiene (A14-01, A14-02) | 15 | 15 | Strict net debt/EBITDA is 12.90x, above the >3x red band; related-party note is 0.79% of assets. |
| Total | Insufficient Data — not scaled | 100 | Assessable components total 26 of 60 points; required 40-point battery and cash-authenticity blocks are unavailable. |

Score-cap rule: no accounting-forensics risk floor is triggered from this report. Neither a battery Red with at least three manipulator-zone components nor a cash-authenticity Red can be determined.

## Source Log

| Source ID | Source Type | Filename / Filing | Period | Page / Section | Date | Confidence 1–5 | Used For |
|---|---|---|---|---|---|---:|---|
| S1 | SEC quarterly filing | NexPoint Residential Trust, Inc. Form 10-Q | Q3 / 9M 2026 | Consolidated statements pp.1–5; Notes 1, 2, 6, 9, 11; MD&A pp.22, 38–41 | 2026-11-04 | 5 | Interim financials, cash flow, related-party note, policy and segment checks |
| S2 | Cross-module earnings baseline | earnings/06_earnings-quality.md | FY2021–FY2025 / LTM Sep-2026 | §§1–3, 6 | 2026-11-30 | 3 | Consumed CFO/EBITDA, DSO and conversion trend |
| S3 | Cross-module debt stack | balance-sheet-survival/01_capital-structure-and-leverage.md | Sep-2026 / LTM | §§4–6 | 2026-11-30 | 5 | Strict net debt and leverage trend |
| S4 | Deterministic vendor-read sidecar | ciq_facts.json | LTM Sep-2026 | ltm_ocf_m, ltm_ebitda_m, net_debt_m | 2026-11-30 | 3 | Reconciled vendor CFO, EBITDA and broad net debt |
| S5 | Extraction-control metadata | manifest.json and corpus.txt | Frozen generation | numeric_reading_check | 2026-11-30 | 5 | Warning/annotation protocol |
| S6 | Official regulator lookup | SEC domain searches | Current sweep | Litigation / administrative / AAER query terms | 2026-11-30 | 2 | A8-20 coverage-limited sweep |
| S7 | Cross-module triage | management-governance/00_governance-data-triage.md | Frozen generation inventory | §§1–3, 5A | 2026-11-30 | 5 | Sector gate and absence of audited annual filings |

## Machine-Readable Findings

```json
[
  {"finding_id":"11-001","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"6","question":"A8-01 — CFO/PAT","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"9M 2026","prior_period":"9M 2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":0,"max_score":3,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, pp.2, 5]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"GAAP loss makes CFO/PAT non-meaningful.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain FY2024–FY2025 audited CFO/PAT."},
  {"finding_id":"11-002","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"7","question":"A8-02 — working-capital days creep","standardized_verdict":"Green","raw_value":15.54,"unit":"DSO days","current_period":"FY2025 vendor","prior_period":"FY2024 vendor","trend":"Improving","peer_benchmark":"","peer_verdict":"Not assessed","score":0,"max_score":3,"penalty":0,"confidence_1_to_5":3,"materiality":"Low","evidence":"[earnings/06_earnings-quality.md, §3]","source_id":"S2","source_type":"Cross-module earnings baseline","source_date":"2026-11-30","as_of_date":"2025-12-31","analyst_interpretation":"DSO declined; confirm in 10-K.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Confirm against FY2025 10-K."},
  {"finding_id":"11-003","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"7","question":"A8-03 — receivables aged >6 months","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"Sep-2026","prior_period":"Dec-2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":3,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, p.1]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"No ageing ladder.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain ageing/allowance disclosure."},
  {"finding_id":"11-004","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"7","question":"A8-04 — expense capitalization","standardized_verdict":"Amber","raw_value":5.977,"unit":"USD m rehab expenditure","current_period":"9M 2026","prior_period":"9M 2025","trend":"Rising","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":3,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, pp.38–39]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"Spend increased but capitalization mix is not stated.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Split capitalized from expensed value-add spending."},
  {"finding_id":"11-005","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"8","question":"A8-05 — exceptionals / other income","standardized_verdict":"Amber","raw_value":8.363,"unit":"USD m other income","current_period":"9M 2026","prior_period":"9M 2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":2,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, p.2; Note 9 p.18]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"Loss denominator prevents a clean PBT ratio.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain audited three-year other-income detail."},
  {"finding_id":"11-006","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"7","question":"A8-06 — goodwill / impairment","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"Sep-2026","prior_period":"Dec-2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":3,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, p.1]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"Annual impairment history absent.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain FY2025 10-K goodwill note."},
  {"finding_id":"11-007","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"9","question":"A8-07 — policy / estimate / year-end changes","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"Q3 2026","prior_period":"FY2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":2,"penalty":0,"confidence_1_to_5":3,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, Note 2; MD&A pp.40–41]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-11-04","analyst_interpretation":"No interim change found; annual comparison missing.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Compare annual accounting policies."},
  {"finding_id":"11-008","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"8","question":"A8-08 — depreciation consistency","standardized_verdict":"Green","raw_value":71.415,"unit":"USD m D&A","current_period":"9M 2026","prior_period":"9M 2025","trend":"Stable","peer_benchmark":"","peer_verdict":"Not assessed","score":0,"max_score":2,"penalty":0,"confidence_1_to_5":4,"materiality":"Low","evidence":"[Q3 2026 Form 10-Q, pp.1–2]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"No large unexplained decline.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Confirm annual useful-life disclosures."},
  {"finding_id":"11-009","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"8","question":"A8-09 — provisioning adequacy","standardized_verdict":"Insufficient Data","raw_value":1.184,"unit":"USD m bad-debt provision","current_period":"9M 2026","prior_period":"9M 2025","trend":"Slightly higher","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":2,"penalty":0,"confidence_1_to_5":3,"materiality":"Low","evidence":"[Q3 2026 Form 10-Q, p.5]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"No annual reserve roll-forward.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain annual reserve roll-forward."},
  {"finding_id":"11-010","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"8","question":"A8-10 — effective tax rate","standardized_verdict":"Not Applicable","raw_value":null,"unit":"","current_period":"9M 2026","prior_period":"9M 2025","trend":"Structural","peer_benchmark":"","peer_verdict":"Not assessed","score":0,"max_score":1,"penalty":0,"confidence_1_to_5":5,"materiality":"Low","evidence":"[Q3 2026 Form 10-Q, p.39]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"REIT tax treatment makes statutory ETR non-diagnostic.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Monitor REIT-status compliance."},
  {"finding_id":"11-011","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"6","question":"A8-11 — cash EPS / accounting EPS","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"9M 2026","prior_period":"9M 2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":3,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, p.2]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"GAAP loss and no cash-EPS disclosure.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain annual cash-EPS bridge."},
  {"finding_id":"11-012","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"6","question":"A8-12 — CFO/EBITDA conversion","standardized_verdict":"Amber","raw_value":60.67,"unit":"percent","current_period":"LTM Sep-2026","prior_period":"FY2025","trend":"Lower","peer_benchmark":"","peer_verdict":"Not assessed","score":2,"max_score":3,"penalty":0,"confidence_1_to_5":3,"materiality":"Medium","evidence":"[earnings/06_earnings-quality.md, §§1–2]","source_id":"S2","source_type":"Cross-module earnings baseline","source_date":"2026-11-30","as_of_date":"2026-09-30","analyst_interpretation":"Below green, not sustained red.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Explain conversion and hedge settlements."},
  {"finding_id":"11-013","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"9","question":"A8-13 — consolidation perimeter","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"Q3 2026","prior_period":"FY2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":2,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, Note 1]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-11-04","analyst_interpretation":"No annual perimeter comparison.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain FY2024/FY2025 subsidiary lists."},
  {"finding_id":"11-014","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"2","question":"A8-14 — Beneish M-score","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"FY2025","prior_period":"FY2024","trend":"Not assessable","peer_benchmark":"Model thresholds","peer_verdict":"Not assessed","score":0,"max_score":8,"penalty":0,"confidence_1_to_5":5,"materiality":"High","evidence":"[management-governance/00_governance-data-triage.md, §3]","source_id":"S7","source_type":"Cross-module triage","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"Audited annual inputs absent.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain FY2024 and FY2025 10-Ks."},
  {"finding_id":"11-015","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"5","question":"A8-15 — revenue quality","standardized_verdict":"Amber","raw_value":194.484,"unit":"USD m collections proxy","current_period":"9M 2026","prior_period":"9M 2025","trend":"Partial support","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":4,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, pp.1–2]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"AR fell, but tax and contract-asset checks missing.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain cash-tax and contract-asset detail."},
  {"finding_id":"11-016","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"9","question":"A8-16 — segment/geography shifts","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"Q3 2026","prior_period":"FY2025","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":2,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, Note 11]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-11-04","analyst_interpretation":"No annual disclosure comparison.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain segment notes."},
  {"finding_id":"11-017","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"3","question":"A8-17 — Dechow F-score / accruals","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"FY2025","prior_period":"FY2024","trend":"Not assessable","peer_benchmark":"Model thresholds","peer_verdict":"Not assessed","score":0,"max_score":8,"penalty":0,"confidence_1_to_5":5,"materiality":"High","evidence":"[management-governance/00_governance-data-triage.md, §3]","source_id":"S7","source_type":"Cross-module triage","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"Required audited dates absent.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain FY2023–FY2025 audited balance sheets."},
  {"finding_id":"11-018","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"3","question":"A8-18 — issuance in flagged year","standardized_verdict":"Insufficient Data","raw_value":185343,"unit":"LTIP shares","current_period":"9M 2026","prior_period":"9M 2025","trend":"N/A","peer_benchmark":"","peer_verdict":"Not assessed","score":0,"max_score":1,"penalty":0,"confidence_1_to_5":4,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, Note 6]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"Flagged-year condition cannot be tested.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Re-test after annual battery."},
  {"finding_id":"11-019","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"4","question":"A8-19 — cash authenticity","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"Sep-2026","prior_period":"Dec-2025","trend":"Not assessable","peer_benchmark":"US 1-year Treasury test unavailable","peer_verdict":"Not assessed","score":0,"max_score":5,"penalty":0,"confidence_1_to_5":4,"materiality":"High","evidence":"[Q3 2026 Form 10-Q, p.1; Note 9 p.18]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"Cash interest and audit confirmation basis absent.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Obtain cash-interest note and audit report."},
  {"finding_id":"11-020","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"10","question":"A8-20 — regulator-found divergence","standardized_verdict":"Insufficient Data","raw_value":null,"unit":"","current_period":"2026-11-30","prior_period":"","trend":"Not assessable","peer_benchmark":"","peer_verdict":"Not assessed","score":1,"max_score":3,"penalty":0,"confidence_1_to_5":2,"materiality":"High","evidence":"[Web: SEC searches, 2026-11-30, coverage-limited]","source_id":"S6","source_type":"Official regulator lookup","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"Endpoint access failed; no clean claim.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Re-run SEC enforcement/AAER search."},
  {"finding_id":"11-021","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"11","question":"A14-01 — net debt / EBITDA","standardized_verdict":"Red","raw_value":12.9,"unit":"x strict","current_period":"LTM Sep-2026","prior_period":"FY2025","trend":"Deteriorating","peer_benchmark":"Module red band >3x","peer_verdict":"Worse","score":15,"max_score":15,"penalty":0,"confidence_1_to_5":5,"materiality":"High","evidence":"[balance-sheet-survival/01_capital-structure-and-leverage.md, §§4–6]","source_id":"S3","source_type":"Cross-module debt stack","source_date":"2026-11-30","as_of_date":"2026-09-30","analyst_interpretation":"High leverage, not itself a manipulation finding.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Reconcile deleveraging and refinancing capacity."},
  {"finding_id":"11-022","ticker":"NXRT","date":"2026-11-30","agent":"accounting-forensics","section":"11","question":"A14-02 — loans & advances / assets","standardized_verdict":"Amber","raw_value":0.79,"unit":"percent","current_period":"Sep-2026","prior_period":"Dec-2025","trend":"Rising","peer_benchmark":"Green <2% ordinary course","peer_verdict":"In line numerically","score":1,"max_score":3,"penalty":0,"confidence_1_to_5":5,"materiality":"Medium","evidence":"[Q3 2026 Form 10-Q, p.1; Note 9 p.18]","source_id":"S1","source_type":"SEC quarterly filing","source_date":"2026-11-04","as_of_date":"2026-09-30","analyst_interpretation":"Below threshold but new and related-party.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Monitor repayment and related-party terms."}
]
```

### forensics_battery.json

```json
{
  "computable": false,
  "sector_excluded": false,
  "m_score": null,
  "m_components": {
    "DSRI": null,
    "GMI": null,
    "AQI": null,
    "SGI": null,
    "DEPI": null,
    "SGAI": null,
    "LVGI": null,
    "TATA": null
  },
  "components_in_zone": 0,
  "f_score": null,
  "rsst_pct_avg_assets": null,
  "soft_assets_pct": null,
  "d_rec_pct": null,
  "d_inv_pct": null,
  "issuance_flagged_year": false,
  "implied_cash_yield_pct": null,
  "risk_free_rate_pct": null,
  "risk_free_source": "",
  "red_flag_ids": []
}
```
