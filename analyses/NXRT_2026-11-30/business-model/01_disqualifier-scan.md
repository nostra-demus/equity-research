# Disqualifier Scan — NXRT

## 1. Disqualifier Check

| # | Disqualifier | Triggered (Y/N) | Evidence |
|---|---|---|---|
| 1 | Auditor qualification or going-concern note (last 3 years) | N | **Not disclosed in available data.** The pool has an unaudited Q3 2026 10-Q; it directs readers to audited FY25 financial statements in the FY25 10-K, but that annual filing is absent. Therefore, the three-year audit-opinion test is not proven. Needed source check: FY23–FY25 10-K independent auditor reports. [Q3 2026 Form 10-Q, Note 2, p.7] |
| 2 | >50% promoter / insider shares pledged | N | **Not disclosed in available data.** No control-group holding and pledge disclosure is present. The 10-Q describes an equity pledge of OP property-owning subsidiaries under the credit facility; that is company collateral, not a pledge of promoter or insider shares, and does not meet this test. Needed source check: Form 4, Schedule 13D/13G, or an issuer pledge disclosure. [Q3 2026 Form 10-Q, “Credit Facility”] |
| 3 | Related-party transactions >25% of revenue or expenses | N | On the same US GAAP, USD nine-month basis, conservative related-party-note income is $4.200m ÷ $192.621m revenue = **2.18%**: $0.700m Waterford interest plus $3.500m fibre income (the latter is income from residents, so this overstates sales to a related party). Related-party/affiliate expenses are $30.088m ÷ $170.684m total expenses = **17.63%**: $5.401m adviser fees recognized + $5.423m BH property-management fees + $14.464m BH payroll-and-benefits reimbursements + $0.900m other BH reimbursements + $3.900m NLMF fibre expense. The $16.5m adviser-fee waiver is permanent and is not a recognized expense; capitalized BH construction/design fees are excluded from the expense base. Neither ratio exceeds 25%. [Q3 2026 Form 10-Q, Statements of Operations p.2; Note 8, pp.16–17; Note 9, pp.17–19] |
| 4 | Auditor changed twice in last 3 years without disclosed reason | N | **Not disclosed in available data.** The needed three-year auditor history and auditor-change disclosures are absent with the FY23–FY25 annual filings. Needed source check: FY23–FY25 10-K auditor reports and any Form 8-K Item 4.01 filings. [Q3 2026 Form 10-Q, Note 2, p.7] |
| 5 | Material restatement (>5% of revenue or net income) in last 2 years | N | **Not disclosed in available data.** The available Q3 2026 10-Q does not supply FY24–FY25 restatement amounts or the audited annual statements required to calculate the revenue- or net-income-based test. Needed source check: FY24–FY25 10-K restatement/revision notes and audited statements. [Q3 2026 Form 10-Q, Note 2, p.7; Item 4, p.43] |
| 6 | Active regulatory enforcement action on financial reporting | N | Management reports no legal proceeding reasonably likely to have a material adverse effect and none contemplated by government agencies; management also concluded disclosure controls effective with no material ICFR change in Q3. The 10-Q separately describes litigation involving the Sponsor/President but says the cited suits do not concern NXRT’s business or assets; this is not an active regulatory financial-reporting enforcement action. Route that litigation to management-governance, not this hard lock. [Q3 2026 Form 10-Q, Item 4, p.43; Item 1, p.44; MD&A, p.21] |
| 7 | >40% of revenue from single customer with no long-term contract | N | **Not disclosed in available data.** NXRT says its earnings are primarily multifamily rental income and leases typically average one year or less, but it does not disclose the largest tenant/customer’s revenue share. The relationships graph is a recently disclosed **supplier-only** view with zero customer rows; it cannot prove the absence of customer concentration. Needed source check: FY25 10-K customer/tenant concentration disclosure. [Q3 2026 Form 10-Q, MD&A “Components of Our Revenues,” p.21; CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export] |
| 8 | Negative operating cash flow in 3 of last 4 years (excl. growth-stage) | N | Cash from operations was positive in each of FY22–FY25: $79.096m, $96.581m, $73.573m, and $83.589m; **0 of 4** years were negative. The sidecar’s authoritative LTM read is $74.4m, from `CIQ Financials→Cash Flow 'Cash from Ops.' [LTM 12 months Sep-30-2026]`, which rounds the workbook’s $74.386m and is not needed for the four-fiscal-year count. [Capital IQ Financials — Cash Flow workbook, “Cash from Ops.”, FY22–FY25; CIQ facts sidecar, ltm_ocf_m] |

The generation manifest’s numeric-reading checks for the Q3 2026 10-Q and the Capital IQ Financials—Cash Flow sheet show literal `warnings: []`. Their stated scope is only `repeated monetary separator patterns only; not semantic verification`; the absence of a warning is not proof of accuracy. No labelled corpus extractor annotation or warning affects the amounts used above. [Generation manifest, Q3 2026 Form 10-Q; Capital IQ Financials, Cash Flow sheet]

## 2. Triggered Disqualifiers — Detail

No disqualifier triggered.

## 3. Verdict-Lock Signal

- **Any disqualifier triggered:** N
- **If Y, names:** None
- **Action:** No hard verdict lock from the available evidence. The FY23–FY25 annual audit opinions and auditor history, ownership-pledge disclosures, FY24–FY25 restatement evidence, and customer-concentration disclosure remain not proven; obtain those source checks before treating this scan as complete.

## 4. Near-Miss Signals

| # | Disqualifier | Computed ratio | Near-miss band | In band? (Y/N) |
|---|---|---:|---|---|
| 2 | Pledged shares | Not assessable — control-group holdings and pledges not disclosed | ≥40% – ≤50% | N — not assessable |
| 3 | Related-party transactions | Sales upper bound 2.18%; expenses 17.63% | ≥20% – ≤25% | N |
| 5 | Restatement | Not assessable — FY24–FY25 restatement amount and audited bases absent | ≥4% – ≤5% | N — not assessable |
| 7 | Customer concentration | Not assessable — largest customer revenue not disclosed | ≥32% – ≤40% | N — not assessable |
| 8 | Negative OCF years (of last 4) | 0 of 4 | exactly 2 | N |

- **Near-misses in band:** 0 of 5 (only #3 and #8 are assessable; #2, #5, and #7 are not disclosed)
- **Compounding signal:** None — fewer than 2 near-misses
