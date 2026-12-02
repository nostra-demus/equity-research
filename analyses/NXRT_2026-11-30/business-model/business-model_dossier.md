# business-model Module Dossier — NXRT

> Deterministic, lossless concatenation of every artifact in this module — the module synthesis and every specialist output, in order. Generated mechanically (no LLM rewriting), so nothing is omitted or paraphrased. This is the module's "see everything" tier; the module's decision lives in `99_*-synthesis.md` and the short read in `business-model_memo.md`.

- Generated: 2026-11-30T15:30:10Z
- Module folder: `business-model`
- Contents: 1 module synthesis + 13 specialist outputs = 14 files

## Table of Contents

- [business-model — module synthesis](#business-model-module-synthesis) — `99_business-model-synthesis.md`
- [business-model / 00_data-triage.md](#business-model-00-data-triage-md) — `00_data-triage.md`
- [business-model / 01_disqualifier-scan.md](#business-model-01-disqualifier-scan-md) — `01_disqualifier-scan.md`
- [business-model / 02_business-identity.md](#business-model-02-business-identity-md) — `02_business-identity.md`
- [business-model / 03_segment-map.md](#business-model-03-segment-map-md) — `03_segment-map.md`
- [business-model / 04_unit-economics.md](#business-model-04-unit-economics-md) — `04_unit-economics.md`
- [business-model / 05_customer-geography.md](#business-model-05-customer-geography-md) — `05_customer-geography.md`
- [business-model / 06_value-chain.md](#business-model-06-value-chain-md) — `06_value-chain.md`
- [business-model / 07_business-quality.md](#business-model-07-business-quality-md) — `07_business-quality.md`
- [business-model / 08_competitive-map.md](#business-model-08-competitive-map-md) — `08_competitive-map.md`
- [business-model / 09_moat.md](#business-model-09-moat-md) — `09_moat.md`
- [business-model / 10_external-dependency.md](#business-model-10-external-dependency-md) — `10_external-dependency.md`
- [business-model / 11_capital-allocation-governance.md](#business-model-11-capital-allocation-governance-md) — `11_capital-allocation-governance.md`
- [business-model / 12_red-flags-sweep.md](#business-model-12-red-flags-sweep-md) — `12_red-flags-sweep.md`


---

## business-model — module synthesis

_Source: `99_business-model-synthesis.md`_

# Business Model Reality Check — NXRT (Synthesis)

## Abstract

NexPoint Residential Trust is an externally managed U.S. REIT owning 36 multifamily properties and 13,305 apartments in the Southeast and Southwest. It makes money from short apartment leases; its sole residential-real-estate segment produces all reported revenue. Recurring monthly rent across 13,305 units is the clearest positive, though leases generally last one year or less. Q3 same-store NOI fell 8.2% as expenses rose 11.2%, rent fell 0.7%, and occupancy dropped 70 basis points. No automatic disqualifier triggered, but missing annual-audit evidence leaves the scan incomplete. This is a cyclical business worth deeper work only with a strong timing edge. [Q3 2026 Form 10-Q, Notes 1 and 11, pp. 21–31; Q3 2026 earnings call, pp. 4–7]

## 1. First-Pass Verdict

### Automatic Disqualifier Check

| # | Disqualifier | Triggered (Y/N) | Source |
|---|---|---|---|
| 1 | Auditor qualification or going-concern note (last 3 years) | N — not proven; FY23–FY25 auditor reports are absent | [Q3 2026 Form 10-Q, Note 2, p. 7] |
| 2 | >50% promoter / insider shares pledged | N — not assessable; ownership and pledge evidence is absent | [Q3 2026 Form 10-Q, Credit Facility] |
| 3 | Related-party transactions >25% of revenue or expenses | N — nine-month upper-bound income ratio 2.18%; expense ratio 17.63% | [Q3 2026 Form 10-Q, Statements of Operations p. 2; Notes 8–9, pp. 16–19] |
| 4 | Auditor changed twice in last 3 years without disclosed reason | N — not proven; three-year auditor history is absent | [Q3 2026 Form 10-Q, Note 2, p. 7] |
| 5 | Material restatement (>5% of revenue or net income) in last 2 years | N — not assessable; FY24–FY25 annual restatement evidence is absent | [Q3 2026 Form 10-Q, Note 2, p. 7; Item 4, p. 43] |
| 6 | Active regulatory enforcement action on financial reporting | N | [Q3 2026 Form 10-Q, Item 4, p. 43; Item 1, p. 44; MD&A, p. 21] |
| 7 | >40% of revenue from single customer with no long-term contract | N — not assessable; largest-customer share is not disclosed | [Q3 2026 Form 10-Q, MD&A—Components of Our Revenues, p. 21; CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export] |
| 8 | Negative operating cash flow in 3 of last 4 years (excl. growth-stage) | N — cash from operations was positive in all four FY22–FY25 years | [Capital IQ Financials—Cash Flow, “Cash from Ops.”, FY22–FY25 — vendor workbook] |

The related-party build is $4.200m of conservative income ($0.700m Waterford interest + $3.500m fibre income) divided by $192.621m of revenue = 2.18%; the fibre income comes from residents, so including it deliberately overstates related-party sales. Expenses are $30.088m ($5.401m adviser fees + $5.423m BH management fees + $14.464m payroll-and-benefit reimbursements + $0.900m other BH reimbursements + $3.900m NLMF fibre expense) divided by $170.684m of total expenses = 17.63%. The four cash-from-operations figures are $79.096m, $96.581m, $73.573m and $83.589m for FY22–FY25. [Q3 2026 Form 10-Q, Statements of Operations p. 2; Notes 8–9, pp. 16–19; Capital IQ Financials—Cash Flow, FY22–FY25 — vendor workbook]

No hard verdict lock applies. This is not a complete clean scan: rows 1, 2, 4, 5, and 7 remain unproven because the audited annual filings, ownership evidence, and customer-concentration disclosure are missing.

### Verdict

- **Verdict:** Cyclical business — worth deeper work only with a strong timing edge
- Disqualifier triggered: N — none on available evidence; several tests remain not assessable
- Business clarity /100: **85**
- Business quality /100: **43**
- Moat /100: **25**
- External dependency risk /100 *(higher = worse)*: **67**
- Capital allocation & governance /100: **44**
- Data quality /100: **56**
- Overall usefulness /100: **55**
- Business type (one line): Externally managed, value-add U.S. multifamily REIT; one residential-real-estate reportable segment.
- Biggest business-model risk (one line): Short leases can reset downward in supply-heavy local markets while $1.575bn of strict carrying-basis net debt ($1.591bn debt less $15.8m cash) and mainly floating-rate borrowing keep costs exposed to SOFR and refinancing. [Q3 2026 Form 10-Q, Balance Sheet and Note 4, pp. 1, 9–11; pp. 21–22, 36–42; Q3 2026 earnings call, prepared remarks, pp. 6–7]

**Score basis:** Business clarity is high because one reportable segment and a simple rent/occupancy model are directly disclosed. Business quality, moat, external dependency and capital allocation are carried from their owning specialists; the moat score is the strongest candidate's 25/100 location-advantage score, not an aggregate. Data quality and overall usefulness stay in the mixed band because the FY2025 10-K, LTV, WALE, matched renovation cohorts and a valid cost of capital are missing. [Q3 2026 Form 10-Q, Notes 1 and 11; Data Triage—NXRT, §3; Moat—NXRT, §2]

**Rejector-filter caps:** None applied. Filter 1 did not find proven fraud or stakeholder defrauding; Filter 4 did not trip because acquisition-pattern severity was 15, below the 70 trigger; Filter 5 did not trip because the industry rate-of-change score was 78, above the ≤40 trigger. [Disqualifier Scan—NXRT, §§2–4; Capital Allocation & Governance—NXRT, §§1, 4; Business Quality—NXRT, §1]

**Capital-structure transaction cap:** Not applied. No upstream report identifies a transaction meeting the cap; common shares rose only 0.73% in the nine months and no properties were acquired or sold. [Q3 2026 Form 10-Q, Notes 3 and 6, pp. 8, 13–14]

### Module Disconfirmation

- **Strongest bear point:** Q3 same-store NOI fell 8.2% as revenue fell 0.7% and operating expenses rose 11.2%; September new-lease trade-outs were negative 6.0% and concessions rose 74%. [Q3 2026 Form 10-Q, pp. 27–31; Q3 2026 earnings call, prepared remarks, pp. 4, 6–7]
- **Strongest bull point:** The longer vendor history does not show simple structural decay: gross margin rose from 56.7% to 59.1%, EBIT margin from 8.3% to 10.8%, and EBITDA margin from 47.9% to 48.1% from FY2021 to LTM September 2026; operating cash flow was positive in all four FY22–FY25 years. [Capital IQ Financials—Income Statement, Ratios and Cash Flow, FY2021–LTM Sep. 2026 — vendor workbook]
- **Single killer risk:** Weak rents and occupancy coinciding with higher rates or refinancing costs. A 100bp SOFR rise would add about $13.960m of annual interest expense before the relevant caps and management response, while swaps fixed only 13% of the $1.5bn floating mortgage balance. [Q3 2026 Form 10-Q, Item 3, p. 42; Note 5, pp. 10–12]
- **Disconfirming evidence already visible:** The improving longer-run gross and EBIT margins contradict a claim of proven multi-year erosion; they do not overturn the cyclical verdict because the verdict rests on current property-level rent, occupancy, expense and rate sensitivity, not a claim that the business is permanently shrinking.

## 2. Specialist Roll-Up

| Specialist | Verdict Line | Biggest Finding |
|---|---|---|
| data-triage | **Partial.** | A current Q3 2026 10-Q and transcript are present, but the FY2025 Form 10-K filed February 26, 2026 is absent, so annual-only and audit-history claims remain unproven. [Q3 2026 Form 10-Q, Note 2] |
| disqualifier-scan | **No disqualifier triggered; no hard verdict lock from available evidence.** | Related-party ratios are below the 25% lock and cash from operations was positive in all four tested years, but five tests remain not assessable. [Q3 2026 Form 10-Q, pp. 2, 7, 16–19; Capital IQ Financials—Cash Flow, FY22–FY25] |
| business-identity | **Externally managed, value-add multifamily REIT.** | Rent, occupancy, concessions and property costs drive NOI; interest and hedging then drive FFO/AFFO. [Q3 2026 Form 10-Q, Note 1, pp. 33–40; Q3 2026 earnings call, pp. 4–7] |
| segment-map | **Effectively a single-segment business.** | The sole residential REIT segment produced 100% of FY2025 vendor-reported revenue and profit before tax. [Q3 2026 Form 10-Q, Note 11; Capital IQ Financials—Segments, FY2025 — vendor workbook] |
| unit-economics | **Unit economics: Unclear.** | Q3 same-store NOI per available unit fell 8.2%, and no matched renovation/acquisition cohort proves value after capital cost; management's stated Midtown cap rate does not reconcile to its disclosed figures. [Q3 2026 Form 10-Q, pp. 27–29; Q3 2026 earnings call, p. 5] |
| customer-geography | **Geographically concentrated; customer concentration not assessable.** | All FY2025 vendor-reported revenue was U.S.-based, focused on selected Southeastern and Southwestern markets, while tenant leases generally last one year or less. [Capital IQ Financials—Segments, FY2025 — vendor workbook; Q3 2026 Form 10-Q, pp. 21–22] |
| value-chain | **Economic control: Mixed.** | Utility reimbursements give partial cost recovery, but price cuts and higher concessions were needed to regain occupancy; BH manages every property. [Q3 2026 Form 10-Q, Note 8, pp. 16–17, p. 41; Q3 2026 earnings call, p. 7] |
| business-quality | **43/100 — Mixed/Average.** | High property capital needs, weak current pricing, competition and cyclicality outweigh the mature industry's low disruption risk. [Q3 2026 Form 10-Q, pp. 21–41; Q3 2026 earnings call, pp. 4–7] |
| competitive-map | **Losing on the latest local occupancy proxy; market-share change is not disclosed.** | Q3 occupancy was 92.9%, 140bp below management's cited submarket level, but this is an operating proxy, not a share series. [Q3 2026 earnings call, pp. 6–7] |
| moat | **No moat proven; trajectory not assessable.** | The strongest candidate, local value-add execution, is not yet supported by peer-defensible economics or return on capital above a sourced cost of capital. [Q3 2026 earnings call, p. 5; Capital IQ Financials—Ratios, FY2021–LTM Sep. 2026 — vendor workbook] |
| external-dependency | **Mostly externally driven.** | Local apartment supply/demand and rate exposure dominate; a 100bp SOFR rise adds about $13.960m of annual interest expense before relevant caps and management response. [Q3 2026 Form 10-Q, Item 3, p. 42] |
| capital-allocation-governance | **Governance red flags.** | External management, $1.575bn strict net debt ($1.591bn debt less $15.8m cash), related-party fees, and the $22.1m Waterford loan purchase constrain confidence despite voluntary adviser-fee waivers. [Q3 2026 Form 10-Q, Balance Sheet and Notes 4, 8 and 9, pp. 1, 9–18] |
| red-flags-sweep | **Sponsor/CEO litigation and key-person overhang; not an NXRT legal liability.** | The pending Bankruptcy Trust Lawsuit may distract the people controlling the Adviser, but the filing says it does not concern NXRT's business or assets and is not expected to materially affect NXRT. [Q3 2026 Form 10-Q, MD&A—Overview, p. 21] |

## 3. Reconciliation

- **Current weakness versus longer-run margins:** Q3 same-store NOI fell 8.2%, occupancy fell 70bp and effective rent fell 0.7%, while FY2021-to-LTM gross margin rose 240bp, EBIT margin rose 253bp and EBITDA margin rose 8bp. The synthesis therefore does not call proven multi-year moat erosion. It calls a cyclical business whose current property economics are weak; the better longer-run group margin series does not remove the disclosed rent, expense and rate sensitivity. [Q3 2026 Form 10-Q, pp. 27–31; Capital IQ Financials—Income Statement and Ratios, FY2021–LTM Sep. 2026 — vendor workbook]
- **Occupancy:** The Q3 call reports 92.9% and the 10-Q about 92.8%. This is a rounding or timing difference. Use 92.9% only with the call's 94.3% submarket comparison and do not treat either figure as market share. [Q3 2026 earnings call, pp. 4, 6–7; Q3 2026 Form 10-Q, MD&A—Overview]
- **Segment revenue:** The deterministic sidecar's authoritative workbook read is $252m for FY2025, while the extracted sheet displays $251.538m. The figures reconcile by rounding; use $252m when restating the sidecar and $251.538m only when citing the underlying sheet's precision. [CIQ facts sidecar, `segments_revenue`; Capital IQ Financials—Segments, FY2025 — vendor workbook]
- **Return on capital:** CIQ reports 1.0% FY2025 ROIC; the specialist's transparent standard-basis cross-check is 1.5%. The workbook does not disclose its formula, so retain 1.0% as the authoritative read of the vendor workbook, show 1.5% only as a labelled cross-check, and do not claim an economic moat because group cost of capital is unavailable. [CIQ facts sidecar, `multi_year_trajectory`; Capital IQ Financials—Income Statement and Balance Sheet, FY2024–FY2025 — vendor workbook]
- **Debt basis:** The filing's $1.623bn gross principal ($1.589bn floating + $33.8m fixed), CIQ's $1.5912bn total debt, $1.575bn strict carrying-basis net debt ($1.591bn debt less $15.8m cash), and CIQ's $1.5708bn broad-basis net debt ($1.5912bn debt less $15.8m cash and $4.597m of trading securities, subject to rounding) are different bases, not interchangeable figures. This synthesis uses strict net debt for balance-sheet wording and labels the CIQ 12.81x ratio as broad-basis. [Q3 2026 Form 10-Q, Note 4 and Balance Sheet, pp. 1, 9–11; CIQ facts sidecar, `total_debt_m`, `net_debt_m`, `net_debt_ebitda_x`]
- **Value-add claim:** Management's $2.15m year-three Midtown NOI divided by its stated $152,600 all-in basis for 228 units is about 6.2%, not the stated north-of-7% stabilized cap rate. The disclosed basis does not reconcile the gap; the 7% claim remains not proven and is excluded. [Q3 2026 earnings call, prepared remarks, p. 5]
- **Peer margins:** NXRT's Q3 total NOI/revenue was 57.7% ($36.556m ÷ $63.413m), directionally below the named peers' reported 60.3%–63.1%, but company definitions and scope differ and peer ROIC is absent. No matched-basis peer margin or capital-efficiency ranking is made. [Q3 2026 Form 10-Q, pp. 27–29; dated MAA, IRT and CPT Q3 2026 company releases cited in Competitive Map—NXRT, §2 — unverified]

## 4. Note To The Final Synthesizer

- **Strongest business-model positive:** Rent is paid monthly across 13,305 apartments, giving a broad recurring revenue base; cash from operations was positive in each FY22–FY25 year. The short leases make that revenue recurring but not locked in. [Q3 2026 Form 10-Q, pp. 21–22; Capital IQ Financials—Cash Flow, FY22–FY25 — vendor workbook]
- **Strongest business-model negative:** Current property economics are moving the wrong way: Q3 same-store NOI fell 8.2% as operating expenses rose 11.2%, while effective rent and occupancy also fell. [Q3 2026 Form 10-Q, pp. 27–31]
- **Most important segment:** The sole residential REIT segment; it accounts for all reported revenue and profit before tax, so there is no separate business to offset apartment-market weakness. [Q3 2026 Form 10-Q, Note 11; Capital IQ Financials—Segments, FY2025 — vendor workbook]
- **Cleanest unit-economics read:** Same-store NOI was $2,746 per available unit in Q3 ($35.649m ÷ 12,980), down 8.2% from $2,991 ($38.819m ÷ 12,980), but this is not proof that an acquisition or renovation creates value after capital cost. A matched renovation cohort is not disclosed. [Q3 2026 Form 10-Q, pp. 27–29]
- **Peer position:** A matched-basis margin or ROIC ranking is not available. NXRT's Q3 NOI margin is directionally below reported MAA, IRT and CPT NOI margins, but definitions differ; its vendor-reported ROIC is low at 1.0%, and no comparable peer ROIC or valid group cost of capital is supplied. [Q3 2026 Form 10-Q, pp. 27–29; Capital IQ Financials—Ratios, LTM Sep. 2026 — vendor workbook; Competitive Map—NXRT, §2]
- **Main external dependency:** Local apartment supply and demand set occupancy, concessions and rent, while SOFR and credit markets set much of financing cost; hedges reduce but do not remove the exposure. [Q3 2026 Form 10-Q, Item 3, p. 42; Q3 2026 earnings call, pp. 6–7]
- **Most important capital-allocation/governance signal:** The external Adviser controls major decisions while the filing records related-party fees, banking links and an affiliated $22.1m Waterford loan purchase. The $16.5m fee waiver lowers current cost but is voluntary. [Q3 2026 Form 10-Q, Note 9, pp. 17–18]
- **Residual red flag that must travel:** Sponsor/CEO litigation adds governance and key-person distraction around the Adviser, but it is not evidence of an NXRT liability, fraud or financial-reporting enforcement; the filing says the case does not involve NXRT's business or assets. [Q3 2026 Form 10-Q, MD&A—Overview, p. 21]
- **Automatic disqualifier:** None triggered on available evidence. Do not convert this into a clean pass: audit opinions, auditor history, restatements, ownership pledges and largest-customer share remain unproven.
- **Rejector filters:** Crooks/integrity did not trip; the sponsor litigation is an unproven governance overhang, not fraud. Serial acquirer did not trip. Fast-changing industry did not trip. No rejector-filter score cap applies.
- **Biggest missing data point:** The FY2025 Form 10-K, identified in the Q3 filing as filed February 26, 2026. It is needed for audited annual evidence, auditor history, restatement review, annual risk factors and omitted footnotes. [Q3 2026 Form 10-Q, Note 2]
- **Data-reading integrity:** Every one of the 30 exact source/sheet checks has literal `warnings: []`; the scope is `repeated monetary separator patterns only; not semantic verification`, and coordinates are `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled extractor-warning annotation. No material amount is warning-affected, but an empty limited-scope check is not proof of accuracy. [Frozen-generation manifest and corpus, 2026-11-30]
- **Deeper-work decision:** Worth deeper work only as a cyclical, rate-sensitive REIT, not as a proven compounder. The answer would improve with sustained same-store NOI recovery, occupancy and rent holding against local supply, a matched renovation-return bridge, and return on capital shown above a sourced cost of capital; it would move toward low-quality if rents and occupancy stay weak while expenses, related-party exposure or financing costs rise.

## 5. Simple Summary

- NXRT is an externally managed apartment REIT with 36 properties and 13,305 units. [Q3 2026 Form 10-Q, Note 1; MD&A—Overview]
- It makes money from rent and resident fees; leases generally last one year or less. [Q3 2026 Form 10-Q, pp. 21–22]
- The only reported segment is U.S. residential real estate, so apartment conditions drive the whole company. [Q3 2026 Form 10-Q, Note 11; Capital IQ Financials—Segments, FY2025 — vendor workbook]
- New-unit value creation is not proven because renovation and acquisition costs are not matched to later rent and NOI. [Q3 2026 Form 10-Q, pp. 27–29, 40; Q3 2026 earnings call, p. 5]
- No moat is proven against larger named peers MAA, IRT and CPT. [CIQ Competitors export (NXRT), retrieved 2026-11-30 — vendor export; Moat—NXRT, §5]
- Local apartment supply, occupancy, concessions, SOFR and refinancing terms matter most. [Q3 2026 Form 10-Q, Item 3, p. 42; Q3 2026 earnings call, pp. 6–7]
- Capital allocation is constrained by high debt, external management and material related-party dealings; no serial-acquirer pattern is shown. [Q3 2026 Form 10-Q, Notes 3, 4, 8 and 9, pp. 8–18]
- It deserves deeper work only with a timing edge and the missing FY2025 Form 10-K; no automatic disqualifier triggered, but several tests remain unproven. [Q3 2026 Form 10-Q, Note 2; Disqualifier Scan—NXRT, §§2–4]



---

## business-model / 00_data-triage.md

_Source: `00_data-triage.md`_

# Data Triage — NXRT

## 1. File Inventory

| Filename | Type | Period Covered | Last Modified | Notes |
|---|---|---|---|---|
| `NexPoint Residential Trust Inc NYSE NXRT Board Members.rtf` | Capital IQ data export | As-of date not stated in extract | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Competitors.rtf` | Capital IQ data export | As-of date not stated in extract | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Key Stats` | Capital IQ data export — workbook tab | FY2021–FY2025 and LTM to Sep-30-2026 | 2026-11-30 19:53 IST* | 94×9; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Income Statement` | Capital IQ data export — workbook tab | FY2021–FY2025 and LTM to Sep-30-2026 | 2026-11-30 19:53 IST* | 98×7; extraction `ok`; sheet numeric check has no warnings. [CIQ Financials — Income Statement, metadata] |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Balance Sheet` | Capital IQ data export — workbook tab | Historical annual periods through Dec-31-2025; latest reported Sep-30-2026 | 2026-11-30 19:53 IST* | 81×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Cash Flow` | Capital IQ data export — workbook tab | Historical annual periods through Dec-31-2025; latest reported Sep-30-2026 | 2026-11-30 19:53 IST* | 72×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Multiples` | Capital IQ data export — workbook tab | Historical periods and current trading multiples | 2026-11-30 19:53 IST* | 91×9; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Historical Capitalization` | Capital IQ data export — workbook tab | Historical periods through the latest reported period | 2026-11-30 19:53 IST* | 42×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Capital Structure Summary` | Capital IQ data export — workbook tab | Historical periods through the latest reported period | 2026-11-30 19:53 IST* | 85×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Capital Structure Details` | Capital IQ data export — workbook tab | Historical periods through the latest reported period | 2026-11-30 19:53 IST* | 93×10; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Ratios` | Capital IQ data export — workbook tab | Historical annual periods through Dec-31-2025; LTM to Sep-30-2026 where reported | 2026-11-30 19:53 IST* | 160×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Supplemental` | Capital IQ data export — workbook tab | Latest reported and historical periods | 2026-11-30 19:53 IST* | 30×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Industry Specific` | Capital IQ data export — workbook tab | Latest reported and historical periods | 2026-11-30 19:53 IST* | 113×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Pension OPEB` | Capital IQ data export — workbook tab | Latest reported and historical periods | 2026-11-30 19:53 IST* | 15×6; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `Segments` | Capital IQ data export — workbook tab | FY2021–FY2025; latest annual segment disclosure Dec-31-2025 | 2026-11-30 19:53 IST* | 90×7; extraction `ok`; sheet numeric check has no warnings. [CIQ Financials — Segments, latest annual column] |
| `NexPoint Residential Trust Inc NYSE NXRT Products.rtf` | Capital IQ data export | As-of date not stated in extract | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Professionals.rtf` | Capital IQ data export | As-of date not stated in extract | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. |
| `NexPoint Residential Trust Inc NYSE NXRT Suppliers.rtf` | Business-relationship export (Capital IQ Suppliers) | Recently disclosed suppliers only, within the last two years | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. The relationship graph holds 6 disclosed relationship rows, 6 genuine outside parties, and 1 listed outside party; scope is current subsidiaries and recently disclosed relationships only, not the full supplier base. [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export] |
| `NexPoint Residential Trust, Inc., Q2 2026 Earnings Call, Aug 04, 2026.pdf` | Earnings transcript | FQ2 2026; call held Aug-04-2026 | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. [Q2 2026 earnings call transcript, title page] |
| `NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf` | Earnings transcript | FQ3 2026; call held Nov-03-2026 | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. [Q3 2026 earnings call transcript, title page] |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Consensus` | Capital IQ data export — workbook tab | FY2026 current estimates; forecasts through FY2031 | 2026-11-30 19:53 IST* | 500×55; extraction `ok`; sheet numeric check has no warnings. The sheet states FY2026 ends Dec-31-2026. [CIQ Estimates — Consensus, metadata] |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Recent Changes` | Capital IQ data export — workbook tab | Recent estimate changes; reporting periods shown within tab | 2026-11-30 19:53 IST* | 265×10; extraction `ok`; sheet numeric check has no warnings. |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Guidance` | Capital IQ data export — workbook tab | FY2026 guidance and estimates | 2026-11-30 19:53 IST* | 201×53; extraction `ok`; sheet numeric check has no warnings. |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Multiples` | Capital IQ data export — workbook tab | Current and historical trading multiples | 2026-11-30 19:53 IST* | 24×7; extraction `ok`; sheet numeric check has no warnings. |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Surprise` | Capital IQ data export — workbook tab | FY2021–FY2025 annual surprise history | 2026-11-30 19:53 IST* | 216×46; extraction `ok`; sheet numeric check has no warnings. [CIQ Estimates — Surprise, annual history] |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Trends` | Capital IQ data export — workbook tab | Historical periods and FY2026–FY2031 estimate trends | 2026-11-30 19:53 IST* | 310×20; extraction `ok`; sheet numeric check has no warnings. |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Revisions` | Capital IQ data export — workbook tab | Last-month FY2026 revisions and other periods shown within tab | 2026-11-30 19:53 IST* | 485×16; extraction `ok`; sheet numeric check has no warnings. |
| `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026) (1).pdf` | Quarterly filing — duplicate copy | Quarter ended Sep-30-2026 | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. Duplicate of the other Q3 2026 10-Q extract; it does not add independent evidence. [Q3 2026 Form 10-Q, cover page] |
| `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` | Quarterly filing | Quarter ended Sep-30-2026; filed Nov-04-2026 | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. [Q3 2026 Form 10-Q, cover page] |
| `NexPoint_Residential_Trust_Inc_-_Form_8-A12B(Aug-18-2025).pdf` | Other SEC filing — securities registration | Registration event; period not applicable | 2026-11-30 19:53 IST* | Extraction `ok`; source-level numeric check has no warnings. [Form 8-A, cover page] |

*All frozen raw files carry the same snapshot mtime. It is a sync/snapshot timestamp, not a source-vintage test; periods above come from the document or extracted workbook metadata. The manifest records 12 raw inputs, all with `status: ok`, including 13 Financials tabs and 7 Estimates tabs. No external documents are present. Each relevant source/sheet `numeric_reading_check` has an empty warning list, and the corpus has no labelled warning annotation. The check only covers repeated monetary-separator patterns, so this is not proof of numerical accuracy; no affected material amount needs an original-source check at triage.*

## 2. Most Recent Sources

| Source Type | Filename | Period | Age (months) |
|---|---|---|---|
| Annual filing | Not in frozen pool | — | — |
| Quarterly filing | `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` | Quarter ended Sep-30-2026 | 2.0 |
| Earnings transcript | `NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf` | FQ3 2026; Nov-03-2026 call | <1.0 |
| Investor deck | Not in frozen pool | — | — |
| Data export | `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` (13 tabs) | FY2021–FY2025 and LTM to Sep-30-2026 | 2.0 |

## 2A. Filing Regime

| Item | Detected Value | Evidence |
|---|---|---|
| Primary listing country | United States | NXRT common stock is listed on the New York Stock Exchange. [Q3 2026 Form 10-Q, cover page] |
| Filing regime (US SEC / India SEBI-LODR / UK / Other) | US SEC | Form 10-Q quarterly report under the Securities Exchange Act of 1934. [Q3 2026 Form 10-Q, cover page] |
| Reporting standard (US GAAP / IFRS / Ind AS) | US GAAP | The filing refers to U.S. generally accepted accounting principles; the CIQ estimates metadata also labels the consolidated accounts US GAAP. [Q3 2026 Form 10-Q, Note 2; CIQ Estimates — Consensus, metadata] |
| Reporting currency + fiscal-year end | USD; December 31 | The estimates export states `NYSE:NXRT (USD)` and current fiscal year end Dec-31-2026; the quarterly filing compares Sep-30-2026 with Dec-31-2025. [CIQ Estimates — Consensus, metadata; Q3 2026 Form 10-Q, consolidated balance sheets] |
| Document language(s) | English | All available SEC filing and transcript extracts are in English. [Q3 2026 Form 10-Q, cover page; Q3 2026 earnings call transcript, title page] |

## 3. Sufficiency Verdict

- **Verdict:** Partial
- **Reason:** The frozen pool has a current Q3 2026 10-Q and a Q3 2026 earnings transcript, but no audited annual filing from the last 18 months; therefore it fails the annual-plus-recent-source rule. The Q3 10-Q itself identifies the FY2025 Form 10-K, filed Feb-26-2026, but that document is not in this evidence snapshot. [Q3 2026 Form 10-Q, Note 2]
- **Critical missing items:**
  - FY2025 Form 10-K / audited annual report, filed Feb-26-2026 according to the Q3 2026 10-Q. Until supplied in a new frozen generation, annual-report-only claims, audited year-over-year comparisons, and omitted footnote disclosures are not proven from available data.



---

## business-model / 01_disqualifier-scan.md

_Source: `01_disqualifier-scan.md`_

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



---

## business-model / 02_business-identity.md

_Source: `02_business-identity.md`_

# Business Identity — NXRT

## 1. What The Company Actually Does

NexPoint Residential Trust (NXRT) is an externally managed U.S. real estate investment trust (REIT) that owns and operates apartment properties through its operating partnership, with a stated focus on value-add multifamily investments in the Southeastern and Southwestern United States. [Q3 2026 Form 10-Q, Note 1 — Organization and Description of Business] Its customers are households renting apartments: they pay for housing, with Q3 ending occupancy of 92.9% and average effective monthly rent of $1,487 per unit. [Q3 2026 earnings call, prepared remarks, p. 4] The stated operating approach is to acquire, own, and operate multifamily properties with a value-add component, using renovations and targeted property work to increase property cash flow and value; NexPoint Real Estate Advisors, L.P. makes substantially all investment decisions and provides asset management. [Q3 2026 Form 10-Q, Note 1 — Organization and Description of Business] Residents also pay for some amenity services, principally bulk fiber internet, while Las Vegas includes equivalent charges within all-in rent. [Q3 2026 earnings call, prepared remarks, p. 5] The company reports in U.S. dollars and prepares its financial statements under U.S. GAAP. [Q3 2026 Form 10-Q, Consolidated Financial Statements; Critical Accounting Policies, p. 39]

## 2. How The Company Makes Money

**Apartment rental and property revenue:**

`Rental income = available apartment units × occupied-unit rate × average effective monthly rent × months + resident-paid amenity and other property fees`

This is an inference, not a reported company formula: the 10-Q reports units, occupancy and average effective monthly rent by property, while the Q3 call identifies rental income as the revenue line and describes tenant-paid fiber/amenity fees. [Q3 2026 Form 10-Q, MD&A — Real Estate Investments Statistics, p. 35; Q3 2026 Form 10-Q, Condensed Consolidated Statements of Operations; Q3 2026 earnings call, prepared remarks, pp. 4–5] Volume is principally available units and occupancy; price is effective rent, lease renewals/new leases, concessions, and applicable amenity charges. [Q3 2026 earnings call, prepared remarks, pp. 4, 6–7] Inference, not from filings: property margin, measured through net operating income (NOI, property revenue less property operating costs), moves with those revenue drivers and with real estate taxes, repairs, marketing, utilities and amenity-service costs; interest expense then affects FFO and AFFO rather than property NOI. [Q3 2026 earnings call, prepared remarks, pp. 4–5]

## 3. Business Type Classification

Externally managed, value-add multifamily REIT: a U.S. apartment landlord whose cash flow depends mainly on leased-unit occupancy and rents in Southeastern and Southwestern markets. [Q3 2026 Form 10-Q, Note 1 — Organization and Description of Business]

## 3a. Sector Overlay & Required-KPI Checklist

Applicable overlay: **REIT / real estate**.

| Required KPI | Status in frozen pool | Evidence / read |
|---|---|---|
| FFO and AFFO per share | Present | Q3 FFO was $0.46 per diluted share and AFFO was $0.63 per diluted share. [Q3 2026 Form 10-Q, MD&A — Non-GAAP Financial Measures, p. 33] |
| Occupancy | Present | Q3 ending occupancy was 92.9%; the 10-Q also provides property-level occupancy. [Q3 2026 earnings call, prepared remarks, p. 4; Q3 2026 Form 10-Q, MD&A — Real Estate Investments Statistics, p. 35] |
| Capitalization rate | Present | Management used a 5.5%–6.0% cap-rate range for its estimated portfolio NAV. This is a management valuation input, not an observed market transaction rate. [Q3 2026 earnings call, prepared remarks, p. 6] |
| NOI and same-store NOI growth | Present | Q3 same-store revenue fell 0.7%, expenses rose 11.2%, and same-store NOI fell 8.2%; total NOI was $36.6 million. [Q3 2026 earnings call, prepared remarks, p. 4] |
| WALE / lease-expiry schedule | Absent | The 10-Q says most lease terms are one year or less, but it does not provide a weighted average lease expiry (WALE) or an expiry schedule. [Q3 2026 Form 10-Q, MD&A — Inflation, p. 40] |
| Loan-to-value (LTV) | Absent | No LTV is reported in the supplied 10-Q or the supplied Capital IQ financial extracts; no proxy is substituted. [Q3 2026 Form 10-Q, Liquidity and Capital Resources; CIQ Financials workbook, Capital Structure Summary and Details — reviewed] |
| Dividend coverage from AFFO | Present | Q3 AFFO coverage was reported as 1.19x; the filing defines coverage as per-share FFO/AFFO divided by declared dividends per share. [Q3 2026 Form 10-Q, MD&A — Non-GAAP Financial Measures, p. 33] |

The absent WALE/lease-expiry and LTV inputs are data gaps, so the REIT KPI read is incomplete; the needed source check is the missing FY2025 Form 10-K and its property/debt disclosures. The Q3 10-Q identifies that annual report as filed on February 26, 2026, but it is not in this frozen pool; an investor deck is also absent, so neither is relied on here. [Q3 2026 Form 10-Q, Note 2 — Summary of Significant Accounting Policies; frozen-pool inventory]

Sector red flags are development overreach, rising LTV, declining occupancy or same-store NOI, and distributions not covered by AFFO. The sector valuation norm is NAV (property value less net debt) and/or a dividend-discount model on FFO/AFFO, rather than an EBITDA-DCF. [frameworks/SECTOR_OVERLAYS.md, REIT / real estate row]

## 4. What Drives Variance

Inference, based on the reported operating measures: revenue moves mainly with occupancy and effective rent. Q3 ending occupancy was 92.9% and average effective rent was $1,487, after price cuts and higher concessions drove September new-lease trade-outs to negative 6.0%. [Q3 2026 earnings call, prepared remarks, pp. 4, 6] Property NOI varies with the same revenue factors and with taxes, repairs, marketing, utilities, and amenity-service costs; in Q3, same-store revenue fell 0.7%, expenses rose 11.2%, and same-store NOI fell 8.2%. [Q3 2026 earnings call, prepared remarks, p. 4] After property NOI, FFO also varies with interest expense and hedging: Q3 interest expense was $18.1 million and only about 13% of floating-rate mortgage debt was fixed by swaps at the time of the call. [Q3 2026 earnings call, prepared remarks, p. 5]



---

## business-model / 03_segment-map.md

_Source: `03_segment-map.md`_

# Segment Map — NXRT

## 1. Segment Table

| Segment | What It Does | Revenue Share | Profit Share | Margin Quality | Capital Intensity | Cyclicality | Main Risk |
|---|---|---:|---:|---|---|---|---|
| NXRT / REIT — Residential | Owns and operates value-add multifamily properties, primarily in the Southeastern and Southwestern United States. [Q3 2026 Form 10-Q, Note 1 (Organization and Description of Business)] | 100% ($252m FY2025; the CIQ Segments sheet displays $251.538m and the deterministic sidecar rounds it to $252m, so there is no material reading difference). [CIQ Financials → Segments (Revenues, Dec-31-2025 latest annual column) — vendor workbook] | 100% of the sole reportable segment; the same vendor sheet shows FY2025 operating profit before tax of $27.932m, equal to the total. [Q3 2026 Form 10-Q, Note 11 (Segment Reporting); CIQ Financials → Segments (Operating Profit Before Tax, Dec-31-2025)] | Mid — positive but variable. Operating profit before tax was 11.1% of revenue in FY2025 ($27.932m / $251.538m), versus 17.5%, 40.8%, and 32.2% in FY2022–FY2024; this is an inference from the vendor series, not a company-reported segment EBIT margin. [CIQ Financials → Segments (Revenues and Operating Profit Before Tax, FY2022–FY2025) — vendor workbook] | High — the single segment is property ownership: total assets were $1.860bn at Sep-30-2026, and the company expects recurring repairs and maintenance plus capital outlays per apartment unit. [Q3 2026 Form 10-Q, Consolidated Balance Sheets; Item 2 MD&A, Capital Expenditures and Value-Add Program] | Mid — leases are generally one year or less, so rents and occupancy reset against local supply and demand; this is not a separate reported segment. [Q3 2026 Form 10-Q, Item 2 MD&A, Components of Our Revenues and Expenses] | Local supply, occupancy and concessions can pressure rents while property-level costs and interest expense rise. Q3 same-store NOI fell 8.2% year on year. [Q3 2026 Form 10-Q, Item 2 MD&A, Net Operating Income for Q3 Same Store and Non-Same Store Properties] |

## 2. Dominant Segment

NXRT is effectively a single-segment business: management identifies NXRT itself as both the one operating segment and the one reportable segment, with profitability assessed on consolidated net income and assets measured as consolidated total assets. [Q3 2026 Form 10-Q, Note 11 (Segment Reporting)] The FY2025 vendor segment read attributes all revenue to REIT — Residential, $252m of $252m; the company does not report its resident-services, property markets, same-store pool, or non-same-store pool as separate financial segments. [CIQ Financials → Segments (Revenues, Dec-31-2025 latest annual column) — vendor workbook; Q3 2026 Form 10-Q, Item 2 MD&A, Net Operating Income for Q3 Same Store and Non-Same Store Properties]

## 3. Segment Disclosure Quality

Available evidence indicates a stable single-segment definition: the CIQ vendor history shows only REIT — Residential from FY2020 through FY2025, and the Q3 2026 filing still reports one segment. [CIQ Financials → Segments, FY2020–FY2025 — vendor workbook; Q3 2026 Form 10-Q, Note 11 (Segment Reporting)] There is no reported Other or Corporate segment; however, disclosure is limited for economic analysis because management uses consolidated net income rather than a property, market, or same-store profit split. The frozen pool lacks the FY2025 audited 10-K and an investor deck, so changes in the audited annual segment note over the last three years are not proven from available data. [Q3 2026 Form 10-Q, Note 2 (Summary of Significant Accounting Policies)] The Q3 call likewise discusses one 36-property portfolio, rather than separate reportable businesses. [Q3 2026 earnings call transcript, prepared remarks] The relevant Q3 10-Q source and CIQ Financials.xls/Segments sheet each have manifest `numeric_reading_check` `warnings: []`; their scope is `repeated monetary separator patterns only; not semantic verification` and their coordinates are `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled warning annotation. These empty checks do not prove numerical accuracy, but no material segment amount is currently subject to a warning-driven source recheck. [Generation manifest, Q3 2026 Form 10-Q source and CIQ Financials.xls/Segments sheet]

## 4. Citations

- The primary source for the single-reportable-segment conclusion is the unaudited Q3 2026 Form 10-Q, Note 11. It identifies NXRT as the sole operating and reportable segment, names net income as the profitability measure, and defines segment assets as total consolidated assets.

- The FY2025 revenue share is a Tier-5 Capital IQ workbook read because the audited FY2025 10-K is not in the frozen pool: `CIQ Financials → Segments (Revenues, latest annual column)` reports `REIT - Residential 252 (100%) of Total 252` in the deterministic facts sidecar. The underlying sheet's $251.538m presentation reconciles by rounding.

- The latest filing supplies the business, capital-intensity, and operating-context evidence: [Q3 2026 Form 10-Q, Note 1; Note 11; Item 2 MD&A, Components of Our Revenues and Expenses; Capital Expenditures and Value-Add Program; Net Operating Income for Q3 Same Store and Non-Same Store Properties].



---

## business-model / 04_unit-economics.md

_Source: `04_unit-economics.md`_

# Unit Economics — NXRT

## 1. Natural Unit

The natural economic unit for REIT — Residential is an occupied apartment unit under a resident lease. NXRT's single residential segment had 36 multifamily properties and 13,305 apartment units at September 30, 2026; the comparable same-store pool used below has 35 properties and 12,980 units. NXRT reports in U.S. dollars under U.S. GAAP. [Q3 2026 Form 10-Q, Item 2 MD&A, Overview and Net Operating Income for Q3 Same Store Properties, pp.21, 27–29; Note 2 (Summary of Significant Accounting Policies)]

Secondary economic units are a property acquisition and a value-add renovation package; neither replaces the occupied-apartment unit as the recurring revenue unit.

## 2. Unit Economics Table

| Unit Economic | Value | Period | Direction vs Prior Year (Improving / Stable / Deteriorating / Unknown) | Evidence |
|---|---|---|---|---|
| Revenue per unit | $1,487 weighted-average monthly effective rent per occupied apartment unit. This is rent after tenant concessions over the lease term, not total revenue per available unit. | Sep. 30, 2026 Q3 same-store pool | Deteriorating: $1,497 at Sep. 30, 2025, a 0.7% fall; occupancy also fell 70 bps to 92.9%. | [Q3 2026 Form 10-Q, Item 2 MD&A, Q3 Same Store Results, p.29; Real Estate Investments Statistics, pp.35–39] |
| Gross margin per unit | Not disclosed. The REIT does not report gross profit or cost of goods sold per apartment. | Not applicable | Unknown | [Q3 2026 Form 10-Q, Item 2 MD&A, Components of Our Revenues and Expenses, p.22] |
| Contribution margin per unit (after variable costs) | Not disclosed. The closest property-level proxy is same-store NOI of $35.649m ÷ 12,980 units = $2,746 per available apartment unit in Q3; NOI is not a contribution margin because it includes costs such as real-estate taxes and management fees and excludes interest, depreciation and corporate costs. | Q3 2026 | Deteriorating: $2,991 per same-store unit in Q3 2025 ($38.819m ÷ 12,980), down 8.2%. | [Q3 2026 Form 10-Q, Item 2 MD&A, Net Operating Income for Q3 Same Store Properties, pp.27–29; Non-GAAP Measurements, p.26] |
| Cost to acquire / build the unit | Portfolio-wide acquisition or build cost per unit is not disclosed. The company states a value-add underwriting premise of $4,000–$10,000 per unit in the first 36 months of ownership; it also budgets $575–$725 of annual repairs and maintenance plus $250–$350 of non-recurring capex/replacement reserves per unit. These are renovation and upkeep inputs, not an actual matched acquisition/build cost. For the separate October Midtown Crossing acquisition, management stated an all-in cash basis of about $152,600 per unit, including $1.9m of capex funding. | Q3 2026 / October 2026 acquisition | Unknown: no like-for-like prior portfolio acquisition or renovation-cost cohort is disclosed. | [Q3 2026 Form 10-Q, Item 2 MD&A, Capital Expenditures and Value-Add Program, p.40; Q3 2026 earnings call, prepared remarks, 2026-11-03, p.5] |
| Payback period or unit lifetime | Not disclosed. Resident leases generally run for one year or less, but that is a contract term, not the economic life or payback of an apartment or renovation. Management's seven-year Midtown hold and 2.1x multiple are forward underwriting, not a disclosed payback calculation. | Q3 2026 / October 2026 acquisition | Unknown | [Q3 2026 Form 10-Q, Item 2 MD&A, Components of Our Revenues and Expenses, p.22; Q3 2026 earnings call, prepared remarks, 2026-11-03, p.5] |

## 3. Value Creation Read

**Unit economics: Unclear:** Same-store Q3 NOI fell 8.2% year on year as effective rent fell 0.7%, occupancy fell 70 bps, and same-store operating expenses rose 11.2%; this proves positive current property cash generation, not whether each acquired or renovated apartment creates value after its capital cost. [Q3 2026 Form 10-Q, Item 2 MD&A, Net Operating Income for Q3 Same Store Properties and Q3 Same Store Results, pp.27–29]

The needed test — matched upgrade or acquisition cost against the resulting incremental rent, occupancy, property expense and post-upgrade NOI — is not disclosed; management's $42.54 average monthly premium and 21.1% return for Q3 value-add work do not supply its return formula, capital cost, or a matched resident/renovation cohort. [Q3 2026 earnings call, prepared remarks, 2026-11-03, p.5]

Management's Midtown figures also do not prove value creation: $2.15m of year-three NOI ÷ ($152,600 all-in basis × 228 units) = about 6.2%, versus its stated north-of-7% stabilized cap rate, and the disclosed basis does not reconcile the difference. [Q3 2026 earnings call, prepared remarks, 2026-11-03, p.5]

Accordingly, the 7% figure is **not proven from available data** and is excluded from this read; the single most valuable missing disclosure is a matched value-add cohort bridge showing cash spent per renovated unit and the resulting incremental rent, occupancy, property expenses and NOI through payback.

## 4. Sensitivity

Effective rent and occupancy are the first-order inputs: a 20% move in the September 2026 effective rent of $1,487 is $297 per occupied unit per month, or $3,569 annualized. That is a zero-mitigation bound, not a forecast; the filing does not disclose how costs, concessions, marketing or resident retention would respond. In the actual Q3 comparison, the $3.170m same-store NOI decline is rebuilt by $2.667m higher operating expenses (84%), $0.421m lower revenue (13%), and $0.082m lower miscellaneous income (3%): expenses were the larger driver in the reported period even though rent and occupancy remain the key revenue levers. [Q3 2026 Form 10-Q, Item 2 MD&A, Net Operating Income for Q3 Same Store Properties, pp.27–29] The frozen-generation manifest records `warnings: []` for `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` → `NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt` and for the Q3 earnings-call extract; its literal scope is `repeated monetary separator patterns only; not semantic verification`, with LF-line/Unicode-column coordinates. The corpus has no labelled extractor warning. These empty checks are not proof of numerical accuracy, but no material amount used here is subject to an unresolved reading warning. [Generation manifest, relevant 10-Q and Q3 2026 earnings-call source entries]



---

## business-model / 05_customer-geography.md

_Source: `05_customer-geography.md`_

# Customer And Geography Map — NXRT

## 1. Customer Map

| Customer Type | Importance (% of revenue if disclosed) | Long-term Contract? (Y/N/Not disclosed) | Evidence | Risk |
|---|---|---|---|---|
| Multifamily apartment tenants, including utility reimbursements and tenant fees | Primarily rental revenue; exact revenue share not disclosed. The portfolio had 36 properties and 13,305 units at September 30, 2026. | N — leases typically average one year or less. | [Q3 2026 Form 10-Q (US GAAP, USD), Item 2 — Overview and Components of Our Revenues and Expenses] | Rent, occupancy and ancillary-fee income can reset or fall quickly at lease renewal; the filing reports 92.8% occupancy at September 30, 2026. |
| Named individual, corporate, or top-three customers | Not disclosed; no customer name or revenue share is disclosed in the admitted 10-Q. | Not disclosed | [Q3 2026 Form 10-Q, Item 2 — Overview and Components of Our Revenues and Expenses]; [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export: supplier-only view, recently disclosed relationships only, no customer rows] | The one-customer and top-three-customer tests cannot establish low customer concentration from the available evidence; the FY25 10-K is referenced by the 10-Q but is not in the admitted raw pool. |

## 2. Geography Map

| Geography | % of Revenue | Trend (Growing / Stable / Declining / Unknown) | Evidence | Risk |
|---|---:|---|---|---|
| United States | 100.0% (FY25: $251.538m, shown as $252m in the facts sidecar) | Declining — FY24 $259.873m to FY25 $251.538m, down 3.2%. | [CIQ Financials→Segments, Geographic Segment → Revenues, FY25 — vendor export; `ciq_facts.json` geographic, status: present, source ref: CIQ Financials→Segments (Geographic Segment → Revenues, latest annual column); sidecar $252m reconciles to workbook $251.538m by rounding] | All reported revenue is domestic; no non-U.S. market offsets a U.S. housing or labour-market downturn. |
| Southeastern and Southwestern United States | Not disclosed | Unknown | [Q3 2026 Form 10-Q, Cautionary Statement Regarding Forward-Looking Statements; Item 2 — Overview] | The filing says its multifamily properties are concentrated in certain markets in these regions, making it more exposed to adverse local developments; it does not disclose revenue by state or metropolitan market. |

## 3. Concentration Flags

| Concentration Flag | Triggered (Y/N) | Evidence |
|---|---|---|
| One customer >20% of revenue | N — not proven from available data, not evidence of absence | [Q3 2026 Form 10-Q, Item 2 — Overview and Components of Our Revenues and Expenses] contains no named customer or customer-revenue share; the relationship graph is a supplier-only, recently disclosed view and therefore cannot test the full customer base. |
| Top 3 customers >40% of revenue | N — not proven from available data, not evidence of absence | [Q3 2026 Form 10-Q, Item 2 — Overview and Components of Our Revenues and Expenses] provides no top-three customer disclosure; FY25 10-K customer-concentration disclosure needs to be checked in the original filing before treating this as a clean pass. |
| One geography >50% of revenue | Y | [CIQ Financials→Segments, Geographic Segment → Revenues, FY25 — vendor export; `ciq_facts.json` geographic, status: present] reports United States $252m, 100% of total revenue. |
| One customer or geography >30% with no long-term contract disclosed | Y — geography; tenant income is also short-term | United States is 100% of FY25 revenue [CIQ Financials→Segments, Geographic Segment → Revenues, FY25 — vendor export; `ciq_facts.json` geographic, status: present]; multifamily leases typically average one year or less [Q3 2026 Form 10-Q, Item 2 — Components of Our Revenues and Expenses]. |

## 4. Read

NXRT is concentrated on geography: all FY25 reported revenue was U.S.-based, and the company says its properties cluster in selected Southeastern and Southwestern markets; it does not disclose the revenue weight of each state or metropolitan area. [CIQ Financials→Segments, Geographic Segment → Revenues, FY25 — vendor export; Q3 2026 Form 10-Q, Cautionary Statement Regarding Forward-Looking Statements]

The customer side is a residential-tenant base rather than a disclosed named-customer book, but individual and top-three customer shares are not proven from the available data; tenant leases average one year or less, so income resets frequently rather than being secured by long contracts. [Q3 2026 Form 10-Q, Item 2 — Components of Our Revenues and Expenses]

The single biggest dependency is rental demand, occupancy and pricing in its Southeastern and Southwestern U.S. apartment markets. [Q3 2026 Form 10-Q, Item 2 — Overview; Cautionary Statement Regarding Forward-Looking Statements]



---

## business-model / 06_value-chain.md

_Source: `06_value-chain.md`_

# Value Chain Position — NXRT

## 1. Stages Occupied

| Value Chain Stage | Company Role (1 sentence) | Bargaining Power vs Upstream | Bargaining Power vs Downstream | Evidence |
|---|---|---|---|---|
| Service provider | NXRT owns and operates 36 multifamily properties and supplies the day-to-day apartment living service through its operating partnership and property manager. | Weak | Mid | BH manages every property, charges a fee of about 3% of monthly gross income, and is reimbursed for some operating costs; the filing does not disclose alternative-manager terms. Leases can reset in a year or less, but Q3 price reductions and concessions were needed to protect occupancy. [Q3 2026 Form 10-Q, Note 8 — Fees and Reimbursements to BH, pp. 16–17; MD&A — Inflation, p. 41; Q3 2026 earnings call, prepared remarks, p. 7] |
| End-customer-facing brand | NXRT leases apartments and sells tenant amenities directly to resident households, earning rent, utility reimbursements, and other tenant fees. | Mid | Mid | The majority of leases are for one year or less and reset to market if renewed; a majority also have utility-reimbursement protection provisions. That repricing ability is real, but it did not prevent a 6.0% negative September new-lease trade-out after concessions were raised. [Q3 2026 Form 10-Q, MD&A — Components of Revenues and Expenses, p. 22; MD&A — Inflation, p. 41; Q3 2026 earnings call, prepared remarks, p. 7] |

## 2. Input Cost Pass-Through

| Axis | What it asks | Verdict | Evidence |
|---|---|---|---|
| **Contractual pass-through** | Is there an escalator, indexed-pricing, or cost-plus clause that moves price automatically? | **Partial — utilities only, with revenue share not disclosed.** The filing says a majority of leases contain protection provisions for utility reimbursement billings and reset to market at renewal. It does not disclose a general inflation escalator, a cost-plus clause, or the percentage of revenue covered. | [Q3 2026 Form 10-Q, MD&A — Inflation, p. 41] |
| **Realised recovery** | Of a given input-cost increase, how much did the company actually recover through price, mix, hedging, re-sourcing, or a cost programme? | **Not computable from the pool.** The company does not disclose a gross pre-mitigation operating-cost shock and a matched margin effect. Its nine-month results show bulk-internet contract costs up $1.5 million and internet income up $1.3 million, but each line includes only stated drivers rather than a matched, fully allocated price/cost bridge; a recovery percentage would be false precision. | [Q3 2026 Form 10-Q, MD&A — Results of Operations for the nine months ended September 30, 2026] |

NXRT has partial contractual protection, not a disclosed general cost escalator. Utility reimbursements are customer price recovery. For the bulk-fiber programme, management described a typical resident charge of $60–$65 per month and reported $0.4 million of Q3 operating profit from resident amenity services; that is programme profitability, not a measured recovery rate on a disclosed pre-mitigation cost increase. [Q3 2026 earnings call, Q&A, p. 9] Interest-rate swaps and caps are cost absorption rather than renter pass-through: swaps effectively fixed 13% of $1.5 billion of floating-rate mortgage debt, while caps covered $1.5 billion at an 8.01% weighted-average SOFR cap. [Q3 2026 Form 10-Q, MD&A — Debt, Derivatives and Hedging Activity, pp. 36–37] The Q3 tenant response shows the limit: management cut prices and increased concessions to regain occupancy, so the speed and amount of recovery from non-utility costs vary with local rental-market conditions. [Q3 2026 earnings call, prepared remarks, p. 7]

**Supplier / input concentration (quantify).** BH manages all NXRT properties, making it a single property-management service dependency. BH is described as an independently owned third party, although BH Equity is affiliated with a noncontrolling OP limited partner; the filing says there is no common ownership with the Adviser. In Q3, NXRT incurred $1.797 million of property-management fees, $5.118 million of payroll-and-benefit reimbursements, and $0.355 million of other reimbursements to BH and its affiliates. These are separately disclosed fee and reimbursement categories, not a share of total purchases or COGS. [Q3 2026 Form 10-Q, Note 8 — Fees and Reimbursements to BH, pp. 16–17] The largest supplier and top-three shares of purchases/COGS, whether BH is sole-source under its contracts, and the ability to replace it are **not proven from available data**. Fiber internet expense was $3.9 million for the nine months, but the filing does not identify supplier concentration or exclusivity. [Q3 2026 Form 10-Q, MD&A — Advisory Agreement and NLMF Holdco, p. 39]

## 2A. Named Counterparties

Scope of the graph: “Recently disclosed suppliers only (within the last two years)” and “Include Suppliers for:Current subsidiaries”; it is not NXRT’s complete supplier or creditor base. [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export]

| Counterparty | Listing | What it supplies / buys | Which group entity | Who disclosed it | Why it matters here |
|---|---|---|---|---|---|
| Federal Home Loan Mortgage Corporation | OTCPK:FMCC | Creditor; multifamily financing link, not an operating trade relationship | NexPoint Residential Trust, Inc. | CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; NXRT group source reference: 2026 Form 10-K | It is the highest-strength graph link, but the export gives no loan balance or share of financing. |
| BH Management Services, LLC | *unlisted* | Property-management vendor | NexPoint Residential Trust, Inc. | CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; NXRT group source reference: 2026 Form 10-K | The filing independently says BH manages all properties; the export does not state the contract term, switching cost, or relationship size. [Q3 2026 Form 10-Q, Note 8 — Fees and Reimbursements to BH, pp. 16–17] |
| JPMorgan Chase Bank, N.A. | *unlisted* | Creditor; financing link | NexPoint Residential Trust Operating Partnership, L.P. | CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; `disclosed_by` blank; source reference: NXRT 2025 Form 8-K | Financing counterparty only; the export does not quantify exposure. |
| Raymond James Bank | *unlisted* | Creditor; financing link | NexPoint Residential Trust Operating Partnership, L.P. | CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; `disclosed_by` blank; source reference: NXRT 2025 Form 8-K | Financing counterparty only; the export does not quantify exposure. |
| Royal Bank of Canada | *unlisted* | Creditor; financing link | NexPoint Residential Trust Operating Partnership, L.P. | CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; `disclosed_by` blank; source reference: NXRT 2025 Form 8-K | Financing counterparty only; the export does not quantify exposure. |
| Synovus Bank (Acquired) | *unlisted* | Creditor; financing link | NexPoint Residential Trust Operating Partnership, L.P. | CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; `disclosed_by` blank; source reference: NXRT 2025 Form 8-K | Financing counterparty only; the export does not quantify exposure. |

**Concentration of disclosure.** The graph names six outside parties, only one of them listed, across one exchange (OTCPK); it identifies zero intragroup and zero likely-group relationship rows. [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export]

**Where the spend clusters.** The only multi-name industry cluster is three Regional Bank creditors (Raymond James Bank, Royal Bank of Canada, and Synovus Bank). This shows a cluster of recently disclosed financing counterparties, not disclosed operating-input spend. [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export]

**The honest limit.** The export proves named relationships exist, but gives no share of either party’s revenue, costs, debt, or purchases. It should not be read as a full supplier base or a dependency percentage. [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export]

## 3. Customer Pricing Power

NXRT cannot presently raise prices without a volume response. From June through August, it held asking rents and set 1%–3% minimum renewal increases on a significant part of the portfolio; ending occupancy then fell from 93.6% in June to 92.5% in August. In September it cut prices and added concessions: new-lease trade-outs moved from negative 3.3% in July to negative 6.0% in September, Q3 concessions were $634,000 (up 74% year on year), and ending occupancy recovered to 92.9%. Positive renewals outside Las Vegas and higher October retention show some resident pricing capacity, but the reported sequence is evidence that local supply currently sets the practical ceiling. [Q3 2026 earnings call, prepared remarks, p. 7]

## 4. Economic Control Verdict

**Mixed.** Inference, based on the disclosures: short leases and utility reimbursement provisions let NXRT reset prices and recover part of a defined utility cost, rather than being locked into multi-year fixed tenant prices. But the Q3 response — price cuts and higher concessions to regain occupancy — and the all-property reliance on BH for management do not show that it dictates the economic terms on either side in the current market. [Q3 2026 Form 10-Q, MD&A — Inflation, p. 41; Note 8 — Fees and Reimbursements to BH, pp. 16–17; Q3 2026 earnings call, prepared remarks, p. 7]

## 5. The Single Biggest Bargaining Risk

**Resident leases in a supply-heavy local market:** if residents continue to require concessions and lower new-lease pricing, NXRT’s short lease cycle will reset rent downward while property-management, maintenance, utility, tax, and financing costs do not automatically fall with it. [Q3 2026 earnings call, prepared remarks, p. 7; Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 23]



---

## business-model / 07_business-quality.md

_Source: `07_business-quality.md`_

# Business Quality — NXRT

## 1. Quality Factor Table

| Quality Factor | Score /100 | Evidence | Comment |
|---|---:|---|---|
| Pricing power *(higher = better)* | 40 | [Q3 2026 Form 10-Q, pp. 28–30 (same-store results)]; [Q3 2026 earnings call, prepared remarks, pp. 6–7] | Same-store rental income fell 1.4% year on year in Q3, while management cut prices and raised concessions to restore occupancy; September new-lease trade-outs were -6.0% and Q3 concessions rose 74% to $0.634m. Residents need housing, but current supply gives them alternatives. |
| Repeat / recurring revenue *(higher = better)* | 58 | [Q3 2026 Form 10-Q, pp. 21–22 (Overview; Components of Revenues and Expenses)] | Rent is paid monthly across 36 properties and 13,305 units, but multifamily leases are typically one year or less. Under the REIT lens, income is recurring but has only short lease visibility, not WALE-like contracted visibility. |
| Customer stickiness *(higher = better)* | 45 | [Q3 2026 Form 10-Q, pp. 21–22]; [Q3 2026 earnings call, prepared remarks, pp. 6–7] | The tenant base is diffuse rather than dependent on named customers, but it can reset every year. October retention improved to 57.5% from 54.9% in September after lower renewal increases; price and concessions therefore appear important to retention. |
| Margin stability *(higher = better)* | 50 | [CIQ Financials → Income Statement, FY2021–LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `margin_trend`, status: present, source ref: CIQ Financials→Income Statement]; [Q3 2026 Form 10-Q, pp. 26–31 (NOI and same-store NOI)] | The CIQ sidecar’s present read shows EBITDA margin of 48%, 49%, 51%, 49%, 49%, and 48% from FY2021 through LTM Sep. 2026, while absolute EBITDA moved $105m, $129m, $141m, $129m, $124m, and $123m. That fairly narrow vendor series is offset by current property economics: Q3 same-store NOI fell 8.2%, as same-store revenue fell 0.7% and expenses rose 11.2%. |
| Capital intensity *(low intensity = high score)* | 25 | [Q3 2026 Form 10-Q, Consolidated Balance Sheets; pp. 34–36 (Liquidity and Capital Resources; Capital Expenditures and Value-Add Program)] | This is asset-heavy by design: total assets were $1.860bn at September 30, 2026, and maintenance alone is expected at $575–$725 per unit annually, plus $250–$350 per unit of non-recurring capital expenditure or reserves. The value-add model initially underwrites $4,000–$10,000 per unit over 36 months; LTV is not disclosed in the supplied evidence, so the leverage component of the REIT overlay is not proven. |
| Competitive intensity *(low intensity = high score)* | 35 | [Q3 2026 Form 10-Q, Cautionary Statement Regarding Forward-Looking Statements, p. ii]; [Q3 2026 earnings call, prepared remarks, pp. 6–7] | The company identifies competition as a constraint on leasing and rent growth. At quarter-end, its 92.9% occupancy was 140bp below the 94.3% cited submarket level, while lease-up assets were discounting; management said the average discount on stabilized units was 11.1% in September. |
| Industry rate-of-change / disruption risk *(low rate-of-change = high score)* | 78 | [Q3 2026 Form 10-Q, pp. 21–22 (Overview; Components of Revenues and Expenses)] | Inference, not from filings: apartment rental is a mature physical-service market; the supplied evidence identifies local supply, occupancy, rents, costs and financing as the moving parts, not a technology shift that makes the service obsolete. This is a stable-industry score, not a claim of low competition. |
| Regulatory dependence *(low dependence = high score)* | 52 | [Q3 2026 Form 10-Q, p. 21 (REIT qualification); p. 39 (REIT Tax Election and Income Taxes); Cautionary Statement, p. ii] | Qualification requires distribution of at least 90% of REIT taxable income, while property operations also face housing, accessibility, environmental, building and safety rules. These requirements constrain capital retention and add compliance risk, although the filing reports no current tax examination. |
| Commodity dependence *(low dependence = high score)* | 72 | [Q3 2026 Form 10-Q, pp. 22, 29–31, 41 (expenses; same-store results; Inflation)] | Rental income is not set by a traded commodity. Utilities, repairs and maintenance still matter: Q3 utilities expense rose $0.4m year on year, though most leases contain utility-reimbursement provisions. |
| Cyclicality *(low cyclicality = high score)* | 38 | [Q3 2026 Form 10-Q, pp. 21, 28–31 (Overview; same-store results)]; [Q3 2026 earnings call, prepared remarks, pp. 4–7] | Results move with Sunbelt housing supply, local employment, rents, occupancy, property costs and interest rates. Q3 same-store NOI fell 8.2%; management reduced 2026 same-store NOI guidance to a -4.3% midpoint and said it was working through elevated supply and a high-rate environment. |
| Disclosure quality *(higher = better)* | 60 | [Q3 2026 Form 10-Q, pp. 26–35 (NOI reconciliations, FFO/AFFO and property statistics)]; [Q3 2026 earnings call, prepared remarks, pp. 4–7] | The 10-Q gives property-level rent and occupancy, same-store bridges, and reconciliations for FFO and AFFO; it also explains the limits of non-GAAP NOI. The evidence set lacks the FY2025 10-K and does not disclose LTV or a WALE/lease-expiry schedule, leaving two required REIT inputs unproven. |

## 2. Aggregate Quality Score

**43/100 — Mixed/Average.** Sector overlay applied: REIT / real estate — recurring revenue uses short lease visibility, margin stability uses same-store NOI, and capital intensity and cyclicality use asset-heaviness and apartment-cycle lenses; LTV is not proven from the supplied evidence. I weight capital intensity 18%, pricing power, competitive intensity and cyclicality 15% each, margin stability 10%, recurring revenue 8%, customer stickiness 7%, regulatory dependence 4%, industry rate-of-change and commodity dependence 3% each, and disclosure quality 2%; the high property-capital need and weak current pricing/cycle measures therefore dominate the score. The stable industry and low direct commodity exposure soften, but do not cancel, those constraints.

## 3. Strongest Factor & Weakest Factor

| | Factor | Score | Why |
|---|---|---:|---|
| Strongest | Industry rate-of-change / disruption risk | 78 | The supplied evidence describes a mature apartment-rental service; the immediate risks are supply, cost and financing cycles rather than product obsolescence. [Q3 2026 Form 10-Q, pp. 21–22] |
| Weakest | Capital intensity | 25 | The portfolio requires a large fixed asset base plus recurring maintenance and renovation spending, while the supplied evidence cannot establish LTV. [Q3 2026 Form 10-Q, pp. 34–36] |

## 4. Read

NXRT is an asset-heavy, locally competitive multifamily REIT, not a durable compounder insulated from the property cycle. Its operating margin is not at a cyclical peak: the CIQ vendor series places LTM EBITDA margin at 48%, below FY2023’s 51%, and the more decision-useful current read is Q3 same-store NOI down 8.2%; the margin history therefore does not overturn the low cyclicality score. [CIQ Financials → Income Statement, FY2021–LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `margin_trend`, status: present]; [Q3 2026 Form 10-Q, pp. 26–31] Over the next 24 months, a buyer should watch same-store NOI, with occupancy, effective rent, concessions and property expenses shown separately, because this is where the pricing, competition and cycle risks meet. [Q3 2026 Form 10-Q, pp. 28–31; Q3 2026 earnings call, prepared remarks, pp. 4–7]



---

## business-model / 08_competitive-map.md

_Source: `08_competitive-map.md`_

# Competitive Map — NXRT

## 1. Dominant Segment

NXRT is a single-segment, value-add U.S. multifamily REIT. Its 36-property portfolio had 13,305 apartment units in the Southeastern and Southwestern United States at September 30, 2026. [Q3 2026 Form 10-Q, Item 2 MD&A — Overview; Q3 2026 Form 10-Q, Note 11]

## 2. Named Competitors

The NXRT Capital IQ export names five recently disclosed apartment-REIT competitors: Camden, Equity Residential, Essex, IRT and MAA. The selected three below are the closest available anchors for NXRT's Sunbelt/non-gateway, value-add apartment strategy—an inference from the disclosed strategies and regions, not a company ranking. The export is a Tier-5 vendor view, not a filing, and its scope is only recently disclosed competitors, not the complete set of local rivals. [CIQ Competitors export (NXRT), retrieved 2026-11-30, Recently Disclosed Competitors — vendor export]

### Competitor A — Mid-America Apartment Communities, Inc. (MAA)

- **Ticker / listing:** NYSE: MAA.
- **Where they compete:** MAA owns, manages, acquires, develops and redevelops apartments in the Southeast, Southwest and Mid-Atlantic. In Q3 it completed or progressed projects in Phoenix, Tampa, Denver and Nashville—markets or regions that overlap NXRT's Sunbelt focus. [Web: MAA Q3 2026 earnings release (SEC Exhibit 99.1), 2026-10-28, company description and operating update — unverified; Q3 2026 Form 10-Q, Item 2 MD&A — Overview]
- **Scale:** LTM revenue was $2.225 billion at September 30, 2026, versus NXRT's 13,305-unit portfolio; MAA had ownership interests in 105,136 units across 16 states, including development. The unit comparison shows that MAA is a larger regional rival, not a close-size peer. [CIQ Competitors export (NXRT), retrieved 2026-11-30, MAA row — vendor export; Web: MAA Q3 2026 earnings release (SEC Exhibit 99.1), 2026-10-28, company description — unverified; Q3 2026 Form 10-Q, Item 2 MD&A — Overview]
- **Profitability / return on capital:** Q3 total net operating income (NOI—property revenue less property costs before corporate costs, interest and depreciation) was $337.862 million on $560.130 million of rental and other property revenue, or 60.3% by calculation ($337.862m / $560.130m). Core FFO was $2.10 per diluted share. MAA did not report a comparable ROIC or ROE in this release, so none is inferred from a single quarter. [Web: MAA Q3 2026 earnings release (SEC Exhibit 99.1), 2026-10-28, Financial Highlights and NOI reconciliation — unverified]
- **Source named in:** CIQ's recently disclosed competitors export, whose row gives `NexPoint Residential Trust, Inc. (NYSE:NXRT) - Form Doc` as the source. [CIQ Competitors export (NXRT), retrieved 2026-11-30, MAA row — vendor export]
- **One-line read:** *Inference, based on the disclosed portfolios:* a much larger Sunbelt apartment owner with overlapping Phoenix, Tampa, Denver and Nashville activity; it competes for residents, acquisitions and renovation opportunities, though the record does not quantify overlap property by property.

### Competitor B — Independence Realty Trust, Inc. (IRT)

- **Ticker / listing:** NYSE: IRT.
- **Where they compete:** IRT owns and operates multifamily communities in non-gateway U.S. markets, a close strategic description to NXRT's large-city and suburban Southeastern/Southwestern value-add focus. It also completed 1,770 value-add renovations year to date. Specific common metros are not disclosed in the sources reviewed. [CIQ Competitors export (NXRT), retrieved 2026-11-30, IRT row — vendor export; Web: IRT Q3 2026 financial results, 2026-11-02, Third Quarter Summary — company release, unverified; Q3 2026 Form 10-Q, Item 2 MD&A — Overview]
- **Scale:** LTM revenue was $671.760 million at September 30, 2026, about 2.6 times NXRT's $255 million LTM revenue in the CIQ series. [CIQ Competitors export (NXRT), retrieved 2026-11-30, IRT row — vendor export; CIQ Financials deterministic facts sidecar, `multi_year_trajectory`, source: CIQ Financials→Income Statement + Ratios (multi-year columns)]
- **Profitability / return on capital:** IRT reported Q3 NOI of $107.617 million and a reported NOI margin of 62.6%; its company-defined CFFO (core funds from operations) was $0.29 per share. No comparable ROIC or ROE was reported in the selected Q3 release, so none is inferred. [Web: IRT Q3 2026 financial results, 2026-11-02, Schedule I — company release, unverified]
- **Source named in:** CIQ's recently disclosed competitors export, whose row gives `NexPoint Residential Trust, Inc. (NYSE:NXRT) - Form Doc` as the source. [CIQ Competitors export (NXRT), retrieved 2026-11-30, IRT row — vendor export]
- **One-line read:** *Inference, based on the disclosed strategies:* the closest named public strategic comparator is a non-gateway apartment REIT also using value-add work, but the supplied record does not prove property-level market overlap.

### Competitor C — Camden Property Trust (CPT)

- **Ticker / listing:** NYSE: CPT.
- **Where they compete:** Camden owns, manages, develops, redevelops and acquires U.S. multifamily communities. This makes it a named competitor for residents and acquisitions in NXRT's apartment category; the supplied record does not identify the exact overlapping metros. [CIQ Competitors export (NXRT), retrieved 2026-11-30, CPT row — vendor export; Web: Camden Q3 2026 operating results, 2026-11-05, About Camden — company release, unverified]
- **Scale:** LTM revenue was $1.573 billion at September 30, 2026. Camden had 56,995 operating apartment homes at quarter end, roughly 4.3 times NXRT's 13,305 units. [CIQ Competitors export (NXRT), retrieved 2026-11-30, CPT row — vendor export; Web: Camden Q3 2026 operating results, 2026-11-05, FFO table / property data — company release, unverified; Q3 2026 Form 10-Q, Item 2 MD&A — Overview]
- **Profitability / return on capital:** Q3 NOI was $240.272 million on $381.061 million of property revenue, or 63.1% by calculation ($240.272m / $381.061m); Core FFO was $1.71 per diluted share. Camden did not disclose a comparable ROIC or ROE in the selected release, so none is inferred. [Web: Camden Q3 2026 operating results, 2026-11-05, Operating Results and NOI reconciliation — company release, unverified]
- **Source named in:** CIQ's recently disclosed competitors export, whose row gives `NexPoint Residential Trust, Inc. (NYSE:NXRT) - Form Doc` as the source. [CIQ Competitors export (NXRT), retrieved 2026-11-30, CPT row — vendor export]
- **One-line read:** *Inference, based on the category match:* a larger U.S. apartment owner in the named peer set; the evidence establishes category competition but not a measured NXRT-versus-Camden local-market share split.

The three reported NOI margins use each company's own NOI definition and have differing scope; they are peer anchors, not proof that one business earns more than another. The LTM revenue figures and Q3 operating margins also use different periods and are not combined into a return-on-capital ranking.

## 3. Competitive Position

**Position vs peers: Losing on the latest local occupancy proxy; market-share change is not disclosed.** *Inference, not from a reported share series:* at Q3 end, management reported 92.9% occupancy against RealPage's 94.3% for NXRT's submarkets, a 140-basis-point gap; it cut price and raised concessions to regain occupancy, with September new-lease trade-outs at negative 6.0% and Q3 concessions up 74% year on year. [Q3 2026 earnings call, prepared remarks, pp. 6–7] The 10-Q reports approximately 92.8% portfolio occupancy, 10 basis points below the call's 92.9% figure; this rounding or timing difference does not remove the reported 140-basis-point call comparison, but it means neither figure should be presented as a precise share statistic. [Q3 2026 Form 10-Q, Item 2 MD&A — Overview] Same-store revenue fell 0.7% and same-store NOI fell 8.2% year on year in Q3, which supports a weak current leasing position but does not itself measure share. [Q3 2026 earnings call, prepared remarks, p. 4]

## 4. Competitive Shape

**Market structure: not assessable from the supplied evidence.** NXRT's relevant market is local apartment leasing and acquisitions, while the CIQ export identifies five recently disclosed public apartment-REIT competitors but provides neither local unit shares nor a top-N share or HHI concentration measure. The named peers range from IRT's $671.760 million of LTM revenue to MAA's $2.225 billion, while NXRT has 13,305 units; this supports the presence of larger named rivals, not a defensible fragmented, consolidated or oligopoly classification. [CIQ Competitors export (NXRT), retrieved 2026-11-30, Recently Disclosed Competitors — vendor export; Q3 2026 Form 10-Q, Item 2 MD&A — Overview]

## 5. Caveat

The specific `Form Doc` that the CIQ competitor rows identify is not in the frozen NXRT pool, so the company filing cannot be inspected here to validate the peer-selection mechanism. The highest-value next evidence is a property- or metro-level competitive set with unit shares and rent/occupancy data; it would establish whether NXRT's 140-basis-point occupancy shortfall is local share loss or a portfolio-specific operating issue. Peer operating metrics above come from dated official company/SEC web releases outside the frozen pool and are labelled unverified; they do not substitute for NXRT filings.

For the frozen sources used here, the generation manifest's `numeric_reading_check` gives `warnings: []` for the Q3 2026 Form 10-Q extract, the Q3 2026 earnings-call extract and the CIQ Competitors export extract. Its literal scope is `repeated monetary separator patterns only; not semantic verification`, with coordinates defined as `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`; the corpus has no labelled extractor annotation for these extracts. Thus no amount in this report is warning-flagged, but the empty limited-scope check is not independent verification. [Generation manifest, Q3 2026 Form 10-Q / Q3 2026 earnings call / CIQ Competitors export `numeric_reading_check`]



---

## business-model / 09_moat.md

_Source: `09_moat.md`_

# Moat — NXRT

## 1. Named Competitors

- **Mid-America Apartment Communities, Inc. (NYSE: MAA):** A much larger owner, manager, developer and redeveloper of apartments in the Southeast, Southwest and Mid-Atlantic; it had interests in 105,136 units across 16 states at September 30, 2026. [CIQ Competitors export (NXRT), retrieved 2026-11-30, MAA row — vendor export; Competitive Map — NXRT, §2]
- **Independence Realty Trust, Inc. (NYSE: IRT):** A non-gateway U.S. multifamily REIT with a value-add strategy; its $671.760m LTM revenue was about 2.6 times NXRT's $255m. [CIQ Competitors export (NXRT), retrieved 2026-11-30, IRT row — vendor export; Competitive Map — NXRT, §2]
- **Camden Property Trust (NYSE: CPT):** A larger U.S. multifamily owner, manager, developer and redeveloper; it had 56,995 operating apartment homes at Q3 end, about 4.3 times NXRT's 13,305 units. [CIQ Competitors export (NXRT), retrieved 2026-11-30, CPT row — vendor export; Q3 2026 Form 10-Q, Item 2 MD&A — Overview; Competitive Map — NXRT, §2]

These are the three selected named anchors inherited from `08_competitive-map.md`. The CIQ list covers recently disclosed competitors only; it is not a complete local competitive set. [CIQ Competitors export (NXRT), retrieved 2026-11-30, Recently Disclosed Competitors — vendor export]

## 2. Moat Sources

| Possible Moat | Present? (Y/N) | Evidence | Strength /100 |
|---|---|---|---:|
| Brand | N | No brand premium, customer-preference measure or rent premium versus comparable apartments is disclosed. Instead, Q3 same-store effective rent fell from $1,497 to $1,487 and occupancy fell from 93.6% to 92.9% year on year. [Q3 2026 Form 10-Q, pp. 28–31] | 20 |
| Cost advantage | N | Q3 same-store revenue fell 0.7% while same-store operating expenses rose 11.2%; the filing does not show a lower cost base than MAA, IRT or CPT. [Q3 2026 Form 10-Q, pp. 28–29] | 15 |
| Distribution | N | NXRT leases apartments directly from 36 properties. The evidence does not establish a distribution network that competitors cannot replicate. [Q3 2026 Form 10-Q, Item 2 MD&A — Overview] | 10 |
| Scale | N | NXRT's 13,305 units are smaller than MAA's 105,136 and CPT's 56,995; IRT's LTM revenue is about 2.6 times NXRT's. Scale therefore belongs to the named rivals, not NXRT. [CIQ Competitors export (NXRT), retrieved 2026-11-30, MAA / IRT / CPT rows — vendor export; Q3 2026 Form 10-Q, Item 2 MD&A — Overview] | 10 |
| Technology / IP | N | The filing and call describe operating initiatives, including resident amenity services, but provide no evidence of proprietary technology, patents or IP that prevents named rivals from competing. [Q3 2026 Form 10-Q, pp. 28–31; Q3 2026 earnings call, prepared remarks, pp. 4–5] | 10 |
| Licenses / regulation | N | REIT tax status requires compliance and distributions of at least 90% of REIT taxable income; it is a tax regime, not an exclusive operating licence. [Q3 2026 Form 10-Q, pp. 21, 39] | 5 |
| Network effects | N | Apartment demand is property-by-property. No tenant, supplier or data network that becomes more valuable as NXRT grows is proven from available data. [Q3 2026 Form 10-Q, Item 2 MD&A — Overview] | 0 |
| Switching costs | N | Apartment leases typically run for one year or less and reset to market if renewed. The short contract window limits tenant lock-in. [Q3 2026 Form 10-Q, p. 41] | 20 |
| Natural resource access | N | NXRT owns and operates multifamily properties; no scarce resource right or access advantage is disclosed. [Q3 2026 Form 10-Q, Item 2 MD&A — Overview] | 0 |
| Location advantage | N | The strategy targets Southeastern and Southwestern large-city and suburban submarkets, but the named peers operate in the same broad regions and the evidence lacks property-level market shares or a rent premium attributable to NXRT locations. [Q3 2026 Form 10-Q, pp. 21–22; CIQ Competitors export (NXRT), retrieved 2026-11-30, MAA / IRT / CPT rows — vendor export] | 25 |

*No clear moat proven from available data.* The only plausible candidate is local value-add execution, but it is not a moat until it produces repeatable, peer-defensible economics rather than a management plan. NXRT reported 708 completed value-add initiatives in Q3 at a 21.1% management-reported project return; this is a project metric, not evidence of a group-level competitive advantage. [Q3 2026 earnings call, prepared remarks, p. 5]

## 3. Competitive Economics

| Company / Competitor | Gross Margin | EBIT Margin | Return on capital (ROIC, or ROE for financials) | Period | Source |
|---|---:|---:|---:|---|---|
| NXRT | 59.1% | 10.8% | 1.0% ROIC (CIQ reported) | LTM Sep. 2026 | [CIQ Financials → Income Statement and Ratios, LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `margin_trend` and `multi_year_trajectory`, status: present, source refs: CIQ Financials→Income Statement; CIQ Financials→Income Statement + Ratios] |
| Mid-America Apartment Communities (MAA) | Not disclosed; Q3 NOI margin 60.3% is not a gross-margin equivalent | Not disclosed | Not disclosed | Q3 2026 | [Web: MAA Q3 2026 earnings release (SEC Exhibit 99.1), 2026-10-28, Financial Highlights and NOI reconciliation — unverified; Competitive Map — NXRT, §2] |
| Independence Realty Trust (IRT) | Not disclosed; reported NOI margin 62.6% is not a gross-margin equivalent | Not disclosed | Not disclosed | Q3 2026 | [Web: IRT Q3 2026 financial results, 2026-11-02, Schedule I — company release, unverified; Competitive Map — NXRT, §2] |
| Camden Property Trust (CPT) | Not disclosed; Q3 NOI margin 63.1% is not a gross-margin equivalent | Not disclosed | Not disclosed | Q3 2026 | [Web: Camden Q3 2026 operating results, 2026-11-05, Operating Results and NOI reconciliation — unverified; Competitive Map — NXRT, §2] |

For a REIT, NOI is property revenue less property operating costs before corporate costs, interest and depreciation. It is useful for property operations but not interchangeable with GAAP gross margin or EBIT; each peer's NOI definition and scope differ. [Q3 2026 Form 10-Q, pp. 25–27; Competitive Map — NXRT, §2]

NXRT's 1.0% reported ROIC is a through-cycle series, not a peak-year read: CIQ reports 0.6%, 0.9%, 1.3%, 1.0%, 1.0% and 1.0% from FY2021 through LTM September 2026, averaging 1.0%. The latest period is below FY2023's 1.3%, while current same-store NOI fell 8.2% in Q3; it should not be treated as a cycle peak. [CIQ Financials → Ratios, FY2021–LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `multi_year_trajectory`, status: present, source ref: CIQ Financials→Income Statement + Ratios; Q3 2026 Form 10-Q, pp. 28–31]

**ROIC reconciliation and tax basis.** NXRT does not disclose a management ROIC/ROCE. As a transparent standard-basis cross-check, FY2025 ROIC is **1.5%**: NOPAT of $28.453m ÷ average strict invested capital of $1,845.325m. NOPAT uses a **0% normalized structural tax rate**, with no one-off item stripped: the filing says the REIT must distribute at least 90% of REIT taxable income and had no significant taxable-REIT-subsidiary taxes for the nine months ended September 2026. The capital build is FY2024 $1,850.870m = $1,463.650m debt + $410.368m common equity − $23.148m cash; FY2025 $1,839.779m = $1,557.987m + $295.496m − $13.704m; average $1,845.325m. [CIQ Financials → Income Statement and Balance Sheet, FY2024–FY2025 — vendor workbook; Q3 2026 Form 10-Q, pp. 21, 39]

This transparent 1.5% check is 59bp above CIQ's FY2025 reported 1.0% ROIC; the workbook does not disclose its formula, so the gap cannot be fully reconciled from available data. The CIQ figure remains the authoritative read of that workbook and is not silently replaced. Both readings are low in absolute terms, but neither can be compared with an evidenced group WACC.

**The economic moat test (required).** Return on capital **not assessable against cost of capital**: **1.0% reported through-cycle ROIC** (1.5% FY2025 transparent standard-basis cross-check) vs **cost of capital not determinable from available data** — the frozen record has no group WACC or cost of equity and lacks the beta, risk-free-rate and equity-risk-premium inputs for a CAPM estimate. The 4.75% adjusted weighted-average borrowing rate disclosed on the Q3 call is a debt-cost observation, not WACC. [Q3 2026 earnings call, prepared remarks, p. 5]

## 4. Where The Company Sits

**Relative to peers — Insufficient data to compare against named peers.** NXRT's Q3 total NOI/revenue was 57.7% ($36.556m ÷ $63.413m), below the three reported peer NOI margins of 60.3%, 62.6% and 63.1%, but the measures have different company-defined scope and the named peers do not disclose comparable ROIC in the supplied profiles. This is a directional property-margin observation, not a capital-efficiency ranking. [Q3 2026 Form 10-Q, pp. 27–29; Competitive Map — NXRT, §2]

**Absolute (the economic moat test) — Not assessable.** NXRT's return on capital cannot be shown above, at or below its cost of capital because the available evidence provides a 1.0% reported ROIC (and a 1.5% FY2025 standard-basis check), but no valid group WACC or cost-of-equity read.

## 5. Moat Verdict

**No moat proven.** NXRT's apartment portfolio and value-add work give it operating assets, but the record does not show an advantage that makes it hard for MAA, IRT or CPT to take its profits. The strongest candidate—local value-add execution—must over the next five years produce sustained same-store NOI, occupancy and realized rent that hold up against local supply, together with a return on capital demonstrably above a properly sourced group cost of capital.

**Moat trajectory — not assessable (mixed evidence; direction not established).** The record is not one-way: gross margin rose 240bp, EBIT margin rose 253bp and the reported ROIC rose 40bp from FY2021 to LTM September 2026, while EBITDA margin was roughly flat. Those longer-run improvements conflict with current property indicators: cash conversion fell 9.1 percentage points, Q3 occupancy fell 70bp year on year to 92.9% and effective rent fell 0.7% to $1,487. [CIQ Financials → Income Statement, Ratios and Cash Flow, FY2021–LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `margin_trend` and `multi_year_trajectory`, status: present, source refs: CIQ Financials→Income Statement; CIQ Financials→Income Statement + Ratios; Q3 2026 Form 10-Q, pp. 28–31] With no valid cost-of-capital series and no 3–5 year market-share series, calling either widening or erosion would overstate the evidence.

| Metric (same 3–5 year window) | Start | Latest | Direction | Supports / contradicts the stated trajectory |
|---|---:|---:|---|---|
| Gross margin | 56.7% (FY2021) | 59.1% (LTM Sep. 2026) | +240bp | Contradicts a simple erosion call; supports improvement. [CIQ Financials → Ratios, FY2021–LTM Sep. 2026 — vendor workbook] |
| EBITDA margin | 47.9% (FY2021) | 48.1% (LTM Sep. 2026) | +8bp | Supports stability, not a clear widening. [CIQ Financials → Income Statement and Ratios, FY2021–LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `margin_trend`, status: present, source ref: CIQ Financials→Income Statement] |
| EBIT or operating margin | 8.3% (FY2021) | 10.8% (LTM Sep. 2026) | +253bp | Contradicts a simple erosion call; supports improvement. [CIQ Financials → Ratios, FY2021–LTM Sep. 2026 — vendor workbook] |
| Return on capital (ROIC / ROCE) vs cost of capital | 0.6% ROIC (FY2021); WACC not disclosed | 1.0% ROIC (LTM Sep. 2026); WACC not disclosed | +40bp ROIC; spread not assessable | Does not establish the economic moat trajectory because the cost-of-capital leg is missing. [CIQ Financials → Ratios, FY2021–LTM Sep. 2026 — vendor workbook; `ciq_facts.json` `multi_year_trajectory`, status: present, source ref: CIQ Financials→Income Statement + Ratios] |
| Market share (or the closest disclosed volume/position proxy) | 93.6% same-store occupancy (Q3 2025) | 92.9% (Q3 2026); 94.3% cited submarket occupancy | -70bp; 140bp below cited submarket | Supports current competitive pressure, but is not a market-share series. [Q3 2026 Form 10-Q, pp. 28–31; Q3 2026 earnings call, prepared remarks, pp. 6–7] |
| Cash conversion (CFO ÷ EBITDA) | 69.7% (FY2021: $73.268m ÷ $105.086m) | 60.7% (LTM Sep. 2026: $74.386m ÷ $122.615m) | -9.1pp | Supports deterioration in cash conversion. [CIQ Financials → Cash Flow and Income Statement, FY2021–LTM Sep. 2026 — vendor workbook] |
| Pricing / realised price or mix | $1,497 effective monthly rent (Q3 2025) | $1,487 (Q3 2026); September new-lease trade-outs -6.0% | -0.7% year on year; no 3–5 year series | Supports current pricing pressure, but the long history is not disclosed. [Q3 2026 Form 10-Q, pp. 28–31; Q3 2026 earnings call, prepared remarks, pp. 6–7] |

The gross-margin, EBITDA-margin and EBIT-margin rows improve or hold steady, and the ROIC level is higher than FY2021; these contradict the weaker cash conversion and current rent/occupancy rows. The current weak rows matter for property economics, but they do not prove multi-year moat erosion while the longer-run profitability panel points the other way. The single next data point that could establish a direction is the FY2026 same-store NOI release with like-for-like occupancy, effective rent, concessions and property expenses; its publication date is not proven from the frozen evidence set.

Evidence-integrity note: the generation manifest's `numeric_reading_check` for the Q3 2026 Form 10-Q, Q3 2026 earnings-call, and CIQ Financials Income Statement, Ratios and Cash Flow extracts reports `warnings: []`. Its literal scope is `repeated monetary separator patterns only; not semantic verification`, with coordinates defined as `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`; the corpus has no labelled extractor annotation for these extracts. No quoted amount is warning-flagged, but the limited empty check is not independent verification. [Generation manifest, cited extracts' `numeric_reading_check`]



---

## business-model / 10_external-dependency.md

_Source: `10_external-dependency.md`_

# External Dependency Check — NXRT

## 1. Dependency Table

Scope note: NXRT is a US GAAP, USD-reporting US multifamily REIT. The current 10-Q says there were no material changes to the risk factors in its FY25 10-K, but that annual filing is not in the frozen evidence set. This report therefore relies on the Q3 2026 filing and the Q3 call; it does not assume unreviewed annual-risk-factor detail. [Q3 2026 Form 10-Q, Item 1A, p. 44]

| External Variable | Dependency Level (Low / Mid / High) | Why It Matters | Evidence |
|---|---|---|---|
| Commodity / utility prices | Low | Utilities are an operating cost: they rose $0.5m year on year in Q3 2026. The company says most leases contain utility-reimbursement provisions and usually reset within one year, which provides partial mitigation rather than a contractual guarantee of full recovery. | [Q3 2026 Form 10-Q, MD&A—Results of Operations, p. 23; Q3 2026 Form 10-Q, MD&A—Inflation, p. 41] |
| Interest rates / credit availability | High | This is the primary filed market risk. At September 30, total indebtedness was $1.6bn at a 4.89% weighted-average rate and was floating-rate debt. Swaps fixed $192.5m, or 13% of the $1.5bn floating mortgage balance, at a 2.68% weighted average; caps cover $1.5bn at an 8.01% weighted-average SOFR cap. Caps limit the extreme rate tail but do not remove current-rate or refinancing exposure. The filing's rounded $1.6bn debt agrees with the CIQ workbook's $1,591.2m total debt. | [Q3 2026 Form 10-Q, Item 3, p. 42; Q3 2026 Form 10-Q, MD&A—Debt, Derivatives and Hedging Activity, pp. 36–37; CIQ Financials→Balance Sheet “Total Debt” [46295.0]—$1,591.2m, tier-5 vendor export] |
| Government policy / tax rules | Mid | REIT qualification and local property-tax assessments affect cash available for distributions and operating cost. The company says it must distribute at least 90% of REIT taxable income to retain REIT treatment. In Q3, real-estate taxes and insurance were $8.2m, up $0.9m year on year, principally from a $0.8m property-tax increase. The filing also identifies possible tariffs and Federal Home Loan Mortgage Corporation reforms as risks, but supplies no company-specific sensitivity. | [Q3 2026 Form 10-Q, MD&A—Overview, p. 21; Q3 2026 Form 10-Q, MD&A—Results of Operations, p. 23; Q3 2026 Form 10-Q, Cautionary Statement, p. ii] |
| Regulation | Mid | The filing identifies potentially high costs from accessibility, environmental, building, health-and-safety, and Fair Housing Act compliance. No dollar sensitivity is disclosed, so the financial size of a regulatory change is not proven from available data. | [Q3 2026 Form 10-Q, Cautionary Statement, p. ii] |
| Weather / catastrophe and insurance pricing | Mid | The portfolio is concentrated in the Southeastern and Southwestern US; the filing identifies geographic concentration and insufficient insurance as risks. Storms, floods, fires, and water damage can cause lost rent or casualty cost. NXRT had funded its $2.0m allocation of the adviser-level 2026 self-insurance aggregate by September 30; no material claim had been submitted against it in the reported period. This limits neither an uninsured loss nor future insurance-price changes. | [Q3 2026 Form 10-Q, Cautionary Statement, p. ii; Q3 2026 Form 10-Q, Note 10—Self-Insurance Program, pp. 19–20] |
| Consumer / local apartment cycle and new supply | High | Rental income comes from leases generally averaging one year or less, so changes in tenant demand, market rent, vacancy, concessions, and new apartment supply feed through quickly. Q3 rental income rose $0.5m, as a $1.0m market-rent increase was partly offset by $0.7m more vacancy loss. On the call, management reported 92.9% occupancy (down 70bp), average effective rent down 0.7%, and Q3 concessions of $0.634m (up 74%); it also cited local deliveries, absorption, and concessions data. Management can change pricing, concessions, marketing, and property spending, but it cannot control local supply or household demand. | [Q3 2026 Form 10-Q, MD&A—Results of Operations, p. 23; Q3 2026 earnings call, prepared remarks, pp. 4, 6–7] |

No separate FX, freight/logistics, geopolitics, or industrial-cycle row is included: the supplied current filing identifies a US multifamily portfolio and does not provide evidence that those variables are material direct drivers. The CIQ geographic workbook likewise reports 100% of FY25 revenue in the United States, but that vendor observation is not needed for the conclusion. [Q3 2026 Form 10-Q, MD&A—Overview, p. 21; CIQ Financials→Segments “Geographic Segment → Revenues”, FY25, tier-5 vendor export]

## 1A. Named Policy & Subsidy Register — current status as of 2026-11-30

| Programme (local name + English) | Status as of 2026-11-30 | Terms in the reference period | Terms NOW (or successor programme) | Change, quantified | Stated end date? | Source + date |
|---|---|---|---|---|---|---|
| US REIT federal-tax regime (Internal Revenue Code §§856–860) | **Status not established from available sources** | The Q3 filing says NXRT elected REIT treatment and must distribute at least 90% of REIT taxable income; it also describes tax consequences if it does not qualify. | Not proven from available sources beyond the November 4 filing; this report retains the filing's last-known terms and does not assume a later legal change. | No change quantified in the supplied evidence. | No end date disclosed. | [Q3 2026 Form 10-Q, MD&A—Overview, p. 21; filed 2026-11-04] |

No subsidy, tariff, mandate, price cap, replacement scheme, or other named support programme is used as a driver in this report. The filing mentions tariffs and possible Federal Home Loan Mortgage Corporation reforms only as risks without terms or a quantified company exposure. [Q3 2026 Form 10-Q, Cautionary Statement, p. ii]

## 2. Sensitivity, If Disclosed

| External Variable | Disclosed sensitivity / mitigation | Limitation | Evidence |
|---|---|---|---|
| SOFR / interest rates | Before the relevant caps, a 25bp / 50bp / 75bp / 100bp SOFR increase would raise annual interest expense by about $3.490m / $6.980m / $10.470m / $13.960m. | This is the company's static sensitivity, not a forecast. The filing says actual expense may differ if liability positions or strategy change. | [Q3 2026 Form 10-Q, Item 3, p. 42] |
| SOFR / interest rates | $1.5bn of interest-rate caps carry an 8.01% weighted-average SOFR cap; $192.5m of swaps fixes 13% of the $1.5bn floating mortgage balance at a 2.68% weighted-average fixed rate. | The caps are protection above their strike, not a fixed borrowing cost. The majority of mortgage debt remains floating below the cap and refinancing terms remain market-dependent. | [Q3 2026 Form 10-Q, Item 3, p. 42; Q3 2026 Form 10-Q, Note 5—Derivative Financial Instruments, pp. 10–12] |

## 3. Classification

**Mostly externally driven.** NXRT can choose pricing, concessions, property spending, asset sales, and some hedging, but its short leases expose revenue to local multifamily supply and demand while its large floating-rate debt exposes earnings and financing flexibility to SOFR and credit-market conditions. The mitigation instruments reduce, but do not remove, those dependencies. [Q3 2026 Form 10-Q, Item 3, p. 42; Q3 2026 earnings call, prepared remarks, pp. 6–7]

## 4. External Dependency Risk Score

**67 / 100 — INVERTED: higher = worse.** This falls in the “mostly externally driven, limited management levers” band. The score is driven by the filed interest-rate sensitivity and the demonstrated sensitivity of occupancy, concessions, and effective rent to local market conditions; it is moderated by rate caps, a small swap book, short lease resets, utility reimbursements, and management operating levers. [Q3 2026 Form 10-Q, Item 3, p. 42; Q3 2026 Form 10-Q, MD&A—Inflation, p. 41; Q3 2026 earnings call, prepared remarks, pp. 4, 6–7]

## 5. The Single Biggest Lever

**Interest rates:** if SOFR rose 20% from its 3.75% September 30 level, that is a 75bp increase (3.75% × 20% = 0.75 percentage point); the filed pre-cap sensitivity is about **$10.470m** of additional annual interest expense, subject to the stated caps and any management response. This is a mechanical sensitivity, not a forecast. [Q3 2026 Form 10-Q, Note 4—Mortgage Debt, p. 10; Q3 2026 Form 10-Q, Item 3, p. 42]



---

## business-model / 11_capital-allocation-governance.md

_Source: `11_capital-allocation-governance.md`_

# Capital Allocation & Governance — NXRT

## 1. Signal Table

Severity is INVERTED — higher score = worse.

| Signal | Observation | Evidence | Severity /100 *(higher = worse)* |
|---|---|---:|---:|
| Acquisition pattern (frequency, size, integration outcomes; serial-acquirer + opportunity cost — Filter 4) | No properties were acquired or sold in the nine months to September 30, 2026 or 2025, so the supplied interim period does not show a serial-acquirer pattern. | [Form 10-Q, Q3 2026, Note 3 (Real Estate Investments), p.8] | 15 |
| Net share count trajectory (buybacks minus issuance, dilution) | Common shares rose by 185,343, or 0.73%, to 25,549,813 during the nine months through LTIP vesting while the company made no share repurchases in 2026. | [Form 10-Q, Q3 2026, Note 6 (Stockholders' Equity), pp.13–14; Item 2, p.44] | 25 |
| Dividend policy & coverage | Nine-month dividends were $1.59 per share and $41.8m cash paid, against $68.3m cash from operations (CFO, cash generated by operations) and $28.2m additions to real estate investments, leaving a $1.6m shortfall on the simple CFO-minus-additions measure while company-defined AFFO dividend coverage was 1.37x. | [Form 10-Q, Q3 2026, Statements of Cash Flows, p.5; MD&A non-GAAP measures, p.33] | 40 |
| Capex intensity vs depreciation (growth vs maintenance) | Reported capital expenditure (capex, spending on properties) of $28.2m was 39% of $71.4m depreciation and amortization for the nine months, but the filing does not split growth capex from maintenance capex or show the return on that spend. | [Form 10-Q, Q3 2026, Statements of Cash Flows, p.5] | 35 |
| Debt level and trajectory (absolute + vs EBITDA) | The detailed filing reports $1.623bn gross principal ($1.589bn floating and $33.8m fixed), while strict carrying-basis net debt is $1.575bn ($1.591bn debt less $15.8m cash) and CIQ's broad-basis $1.571bn / 12.81x net-debt-to-LTM-EBITDA read also nets $4.597m of trading securities, so debt remains high despite the basis reconciliation. | [Form 10-Q, Q3 2026, Note 4 (Debt), pp.9–11; Form 10-Q, Q3 2026, Balance Sheet, p.1; Capital IQ Financials→Balance Sheet and Income Statement, Sep. 30, 2026 column — vendor export] | 80 |
| Related-party transactions | Nine-month related-party/affiliate exposure includes $5.4m paid adviser fees after $16.5m waivers on $21.9m incurred, BH-related fees and reimbursements of $21.452m ($5.423m + $0.663m + $0.002m + $14.464m + $0.900m, which are incurred/reimbursed items rather than one cash-flow measure), and a $22.1m related-party Waterford loan purchase that stood at $14.7m at September 30. | [Form 10-Q, Q3 2026, Note 8 (Fees and Reimbursements to BH), p.16; Note 9 (Related Party Transactions), pp.17–18] | 80 |
| Insider / promoter ownership and changes | The filing identifies a director and officer as the beneficial owner of the adviser parent's interests and as having NexBank interests, but the supplied pool does not quantify NXRT common-share ownership or changes by insiders. | [Form 10-Q, Q3 2026, Note 9 (Other Related Party Transactions), p.18; Form 10-Q, Q3 2026, Signatures, p.47] | 60 |
| Promoter share pledging *(if applicable, e.g. Indian listings)* | Not applicable because NXRT is a U.S.-listed REIT and the supplied U.S. filing does not use an Indian promoter-pledging framework. | [Form 10-Q, Q3 2026, Cover Page, p.i] | 0 |
| Auditor history (changes, qualifications, key audit matters) | The supplied Form 10-Q is unaudited and gives no annual auditor opinion, auditor-change history, or key-audit-matter disclosure, although management concluded disclosure controls were effective at September 30. | [Form 10-Q, Q3 2026, Financial Statements index, p.i; Item 4 (Controls and Procedures), p.43] | 40 |
| Restatements / accounting policy changes | No restatement is described in the supplied interim filing, but the omitted FY2025 annual-report notes are needed to test annual accounting-policy changes and restatement history. | [Form 10-Q, Q3 2026, Note 2 (Summary of Significant Accounting Policies), p.7] | 35 |
| Off-balance-sheet items | Management states that it had no off-balance-sheet arrangements reasonably likely to affect financial condition or results at September 30, 2026 or December 31, 2025. | [Form 10-Q, Q3 2026, MD&A, Off-Balance Sheet Arrangements] | 10 |
| Working capital trend (receivable days, inventory days, cash conversion) | Accounts receivable fell from $9.1m at December 31, 2025 to $7.2m at September 30, 2026, but five-year receivable days, inventory days, and cash conversion are not proven from the supplied evidence and are not directly comparable to a conventional inventory business. | [Form 10-Q, Q3 2026, Balance Sheet, p.1; Capital IQ Financials→Cash Flow, LTM Sep. 30, 2026 — vendor export] | 30 |
| Senior management turnover (CEO, CFO, board chair in last 3 years) | The CIQ people export lists the CEO/Chairman and CIO in their roles since 2015, but lists the CFO and chief accounting officer as beginning in January 2025 and does not establish the reasons for, or full history of, those changes. | [Capital IQ Professionals export (NXRT), retrieved 2026-11-30 — vendor export] | 30 |

## 2. Classification

**Governance red flags.** This is not a finding of fraud, an audit qualification, or an off-balance-sheet liability: none is established by the supplied sources. It is a governance concern because the externally managed structure puts investment selection, debt management, property-management oversight, and asset-sale decisions with the Adviser, while the filing also discloses material related-party fees, banking links, a related-party loan purchase, and a director/officer with interests on both sides of important relationships. The adviser fee waiver improves current cash cost but is voluntary and can cease for New Assets. [Form 10-Q, Q3 2026, Note 1, p.7; Note 9, pp.17–18]

The CIQ supplier graph provides limited contrary context: it shows 0 intragroup rows out of 6 recently disclosed supplier relationships, but its stated scope is only current subsidiaries and recently disclosed suppliers, so it neither measures all related-party spend nor offsets the filing's direct related-party disclosures. [CIQ Suppliers export (NXRT), retrieved 2026-11-30 — vendor export; scope: recently disclosed suppliers/current subsidiaries]

Data-gap triage: auditor history/qualification, restatement history, board independence and pay, beneficial common-share ownership, and the reasons for senior departures are **not proven from available data**. The required source check is the FY2025 Form 10-K with auditor report and notes, the 2026 DEF 14A, and applicable Forms 3/4/13D/13G. The frozen manifest records `warnings: []` for the used source/sheet `numeric_reading_check` entries; its literal scope is repeated monetary-separator patterns only, so this is not proof of numeric accuracy and no warned amount requires original-source rereading.

## 3. Most Material Signal

The most material signal is the related-party decision architecture, especially the June 2026 Waterford loan purchase from NexBank Capital. NXRT bought the $22.1m loan from an affiliated party on an “as is, where is, with all faults” basis; $14.7m remained on its balance sheet at September 30, alongside $5.4m of paid adviser fees after $16.5m of voluntary fee waivers. The loan includes limited repurchase protection for uncured breaches of representations and warranties, which reduces but does not remove the conflict. A further related-party credit purchase, a rise in adviser charges without matching independently evidenced benefit, or the end of waivers would worsen the classification. [Form 10-Q, Q3 2026, Note 9, pp.17–18]

## 4. Capital Allocation Score /100

**44/100 (higher = better).** This is the inverse of a weighted 56/100 severity: related-party transactions (25% weight), debt (20%), insider/control exposure (10%), and dividend coverage (10%) drive most of the deduction; the remaining 35% covers acquisition pattern, shares, capex, auditor/history, restatements, off-balance-sheet items, working capital, and management turnover. The serial-acquirer cap is not applied because the acquisition-pattern severity is 15, below the 70 trigger. The score does not treat missing annual-audit, proxy, or ownership evidence as proof of a clean governance record.



---

## business-model / 12_red-flags-sweep.md

_Source: `12_red-flags-sweep.md`_

# Red Flags Sweep — NXRT

## 1. Already Covered Upstream

| Upstream Agent | Flag Already Surfaced |
|---|---|
| disqualifier-scan | No hard disqualifier from the admitted evidence; annual audit opinions, restatement history, ownership/pledges, and customer concentration remain not proven. |
| segment-map | One residential-REIT segment; high property capital needs and limited market-level profit disclosure. |
| customer-geography | All reported revenue is U.S.-based, with exposure to selected Southeastern and Southwestern markets and leases generally of one year or less. |
| business-quality | Current pricing pressure, elevated local competition/supply, capital intensity, and cyclical same-store NOI. |
| external-dependency | Floating-rate debt, SOFR/refinancing exposure, local apartment supply and demand, regulation, and catastrophe/insurance exposure. |
| capital-allocation-governance | Externally managed structure; related-party fees and loan purchase; high debt; voluntary adviser-fee waivers; incomplete audit, ownership, and pay evidence. |

## 2. New Red Flags

| Red Flag | Why It Matters | Evidence | Severity /100 *(higher = worse)* |
|---|---|---|---:|
| Sponsor/CEO litigation and key-person overhang — not an NXRT legal liability | NXRT is externally managed by an Adviser wholly owned by its Sponsor. The Sponsor and Chairman/President/CEO James Dondero are defendants in the Bankruptcy Trust Lawsuit; its stay was lifted effective July 15, 2026 and dismissal motions remain pending. This can add a governance and key-person distraction to the already-identified affiliate decision architecture. It is **not** evidence of an NXRT liability, fraud, or enforcement action: the filing says the claims do not concern NXRT’s business or assets and that NXRT does not expect a material effect. The separate UBS action against Mr. Dondero was resolved in his favour on September 23, 2026. | [Q3 2026 Form 10-Q, MD&A—Overview, p.21] | 45 |

Data-reading and coverage triage: the generation manifest records `warnings: []` for every source and workbook-sheet `numeric_reading_check`, including the Q3 2026 Form 10-Q source. Its literal scope is `repeated monetary separator patterns only; not semantic verification`; therefore, the absence of a warning is not proof of accuracy. No labelled corpus extractor annotation or warning applies to the item above, so there is no warning token, LF-line/column span, or affected amount to carry forward. The FY2025 Form 10-K is not in the admitted pool, while the 10-Q says its Item 1A risk factors had no material change. Historical risk-factor detail, annual audit evidence, and annual litigation-note coverage are consequently not proven from available data; the required source check is the FY2025 Form 10-K. [Generation manifest, Q3 2026 Form 10-Q source and workbook sheets; Q3 2026 Form 10-Q, Item 1A, p.44]

The remaining residual checks did not identify another material flag: management reports no legal proceeding reasonably likely to have a material adverse effect, no government-agency proceeding contemplated, no senior-security default, and no real-estate impairment in the reported three- or nine-month periods. These are current interim disclosures, not proof that such risks never existed. [Q3 2026 Form 10-Q, Item 1, p.44; Item 3, p.44; Note 2—Impairment, p.7]

## 3. Most Severe New Flag

The sponsor/CEO litigation overhang is the most severe new item at 45/100. Its relevance is the potential distraction and conflict risk around the people who control the external Adviser, not a known claim against NXRT: the filing expressly says the pending Bankruptcy Trust Lawsuit does not involve NXRT’s business or assets and is not expected to materially affect it. The synthesizer should treat this as an incremental governance/key-person constraint, without double-counting the related-party-fee and Waterford-loan concerns already covered upstream. [Q3 2026 Form 10-Q, MD&A—Overview, p.21]

## 4. Cross-Cutting Patterns

The pending sponsor litigation sits alongside, rather than proves, the upstream external-management and related-party concerns. Together they increase the importance of independently checking the FY2025 10-K, proxy, ownership filings, and future disclosure of the case; they do not establish an NXRT legal liability or accounting problem from the supplied evidence.
