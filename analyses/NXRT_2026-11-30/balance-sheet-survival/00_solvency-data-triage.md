# Solvency Data Triage — NXRT

## 1. File Inventory

Frozen evidence binding was used exclusively. The exact-generation manifest records every listed source as status “ok”; there are no failed, fallback-text, missing-dependency, or Drive-pointer sources. Both Q3 2026 Form 10-Q PDFs are byte-identical duplicates but are inventoried separately. No external/ documents exist in the frozen raw snapshot or manifest, so no external evidence was used.

Each relevant source or workbook sheet has a version-1 numeric_reading_check with zero warnings, and the corpus has no labelled extractor-warning annotation. This check covers only repeated monetary-separator patterns; an empty warning list is not evidence that all numbers are accurate. There are therefore no unresolved reading-warning tokens, source/extract references, or LF-line/column spans to carry forward.

| Filename | Type | Period Covered | Last Modified | Solvency Relevance |
|---|---|---|---|---|
| NexPoint Residential Trust Inc NYSE NXRT Board Members.rtf | Capital IQ board export | Current; no as-of date stated inside export | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Competitors.rtf | Capital IQ competitors export | Recently disclosed relationships; latest underlying LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls (parent) | Capital IQ multi-tab financial workbook; 13 sheets | FY2020–FY2025 plus Q3/LTM Sep. 30, 2026 where shown | 2026-11-30 19:53 IST (snapshot metadata, not period) | High |
| Financials.xls — Key Stats (1/13; 94×9) | CIQ financial/statistics tab | FY2022–FY2028; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Income Statement (2/13; 98×7) | CIQ income-statement tab | FY2021–FY2025; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Balance Sheet (3/13; 81×7) | CIQ balance-sheet tab | Dec. 31, 2021–2025; Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Cash Flow (4/13; 72×7) | CIQ cash-flow tab | FY2021–FY2025; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Multiples (5/13; 91×9) | CIQ trading-multiples tab | Q2 2025–Nov. 25, 2026 | 2026-11-30 19:53 IST (parent) | Low |
| Financials.xls — Historical Capitalization (6/13; 42×7) | CIQ capitalization tab | Q2 2025–Q3 2026; pricing through Nov. 4, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Capital Structure Summary (7/13; 85×7) | CIQ debt/capital-structure tab | FY2024, FY2025, and Q3 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Capital Structure Details (8/13; 93×10) | CIQ fixed-income/debt-detail tab | FY2025, as reported | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Ratios (9/13; 160×7) | CIQ ratios tab | FY2021–FY2025; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Supplemental (10/13; 30×7) | CIQ supplemental-financial-data tab | FY2020–FY2025 | 2026-11-30 19:53 IST (parent) | Low |
| Financials.xls — Industry Specific (11/13; 113×7) | CIQ REIT/FFO data tab | FY2020–FY2025 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Pension OPEB (12/13; 15×6) | CIQ pension/OPEB tab | No data available | 2026-11-30 19:53 IST (parent) | High — disclosed data gap |
| Financials.xls — Segments (13/13; 90×7) | CIQ segments tab | FY2020–FY2025 | 2026-11-30 19:53 IST (parent) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Products.rtf | Capital IQ products export | References FY2025/FY2026 Form 10-Ks, but no filing is supplied | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Professionals.rtf | Capital IQ officers/professionals export | Current; no as-of date stated inside export | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Suppliers.rtf | Capital IQ suppliers/creditor export | Recently disclosed relationships within two years | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| NexPoint Residential Trust, Inc., Q2 2026 Earnings Call, Aug 04, 2026.pdf | Earnings-call transcript | Q2 2026; Aug. 4, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf | Earnings-call transcript | Q3 2026; Nov. 3, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls (parent) | Capital IQ multi-tab estimates workbook; 7 sheets | FY2026–FY2035 estimates/revisions where shown | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| EstimatesReport.xls — Consensus (1/7; 500×55) | CIQ consensus tab | FY2026–FY2031; FY2026 release dated Feb. 23, 2027 | 2026-11-30 19:53 IST (parent) | Medium |
| EstimatesReport.xls — Recent Changes (2/7; 265×10) | CIQ estimate-revisions tab | Through Nov. 18, 2026 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Guidance (3/7; 201×53) | CIQ guidance tab | Current FY2026; latest item Nov. 3, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| EstimatesReport.xls — Multiples (4/7; 24×7) | CIQ forward-multiples tab | FY2026–FY2031 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Surprise (5/7; 216×46) | CIQ surprise-history tab | FY2015–FY2025 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Trends (6/7; 310×20) | CIQ estimates-trends tab | FY2026–FY2035 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Revisions (7/7; 485×16) | CIQ estimates-revisions tab | Current FY2026–FY2031, one- to 12-month windows | 2026-11-30 19:53 IST (parent) | Low |
| NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026) (1).pdf | SEC quarterly filing; duplicate | Quarter ended Sep. 30, 2026; filed Nov. 4, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | High |
| NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf | SEC quarterly filing | Quarter ended Sep. 30, 2026; filed Nov. 4, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | High |
| NexPoint_Residential_Trust_Inc_-_Form_8-A12B(Aug-18-2025).pdf | SEC security-registration filing | Aug. 18, 2025 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |

The relationship sidecar is a tier-5 vendor graph, not a filing. It identifies named creditor relationships but is explicitly limited to recently disclosed supplier relationships; it does not establish the complete lender group or debt terms. The graph records no likely-group counterparty rows. [Capital IQ Suppliers export, recently disclosed relationships only; relationships.json scope notes]

## 2. Most Recent Sources

| Source Type | Filename | Period / As-of | Age (months) |
|---|---|---|---|
| Annual filing (debt + contingency notes) | Not in frozen pool; Q3 2026 Form 10-Q only refers to the FY2025 Form 10-K | FY ended Dec. 31, 2025; filing absent | 11 |
| Quarterly filing | NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf | Q3 2026 ended Sep. 30, 2026 | 2 |
| Debt / capital-structure export | Financials.xls — Capital Structure Summary | Q3 2026 / Sep. 30, 2026 | 2 |
| Fixed-income / maturities export | Financials.xls — Capital Structure Details; Q3 2026 Form 10-Q Note 4 provides the newer primary maturity schedule | FY2025 vendor detail; Sep. 30, 2026 filing schedule | 11; 2 |
| Cash flow statement | Q3 2026 Form 10-Q — Consolidated Statements of Cash Flows | Nine months ended Sep. 30, 2026 | 2 |
| Covenant / credit-agreement disclosure | Q3 2026 Form 10-Q — Note 4, Credit Facility | Sep. 30, 2026; covenant types and asserted compliance only | 2 |
| Credit rating report | Not in frozen pool | Not assessable | N/A |

The quarterly filing says the audited FY2025 financial statements and notes were filed on Feb. 26, 2026, but it also says some footnotes are omitted from the 10-Q. That reference does not make the absent 10-K available evidence. [Q3 2026 Form 10-Q, Note 2]

## 3. Solvency Usability Check

| Requirement | Available? (Y/N) | Source | Why It Matters |
|---|---|---|---|
| Balance sheet (recent) | Y | [Q3 2026 Form 10-Q, Consolidated Balance Sheets] | Debt, cash, and equity base |
| Debt note (amounts by type) | Y | [Q3 2026 Form 10-Q, Note 4 (Debt)] | The debt stack and seniority |
| Maturity schedule | Y | [Q3 2026 Form 10-Q, Note 4, Schedule of Debt Maturities] | The maturity wall and refinancing exposure |
| Cash flow statement | Y | [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows] | CFO/FCF for runway and coverage |
| Committed / undrawn facility detail | Y | [Q3 2026 Form 10-Q, Note 4, Credit Facility] | True liquidity beyond cash |
| Interest expense detail | Y | [Q3 2026 Form 10-Q, Statements of Operations and Cash Flows] | Coverage ratios |
| Covenant disclosure | N | [Q3 2026 Form 10-Q, Note 4, Credit Facility] lists covenant categories and says the company was compliant, but not the numerical thresholds, tested amounts, or covenant EBITDA definition | Headroom to a breach |
| Lease detail (operating/finance) | N | [Q3 2026 Form 10-Q, Note 2] says certain annual footnotes are omitted; no lease-obligation note is supplied | Debt-like obligations |
| Pension / OPEB funded status | N | [CIQ Financials → Pension/OPEB, “No Data Available”] | Off-balance-sheet obligation |
| Commitments & contingencies note | Y | [Q3 2026 Form 10-Q, Note 10 (Commitments and Contingencies)] | Guarantees, LCs, litigation, tax claims |
| Credit ratings | N | No rating-agency report in frozen pool | Refinancing access and cost |
| EBITDA base (for stress test) | Y | CIQ facts sidecar: $122.6m LTM EBITDA; [CIQ Financials → Income Statement “EBITDA” (LTM 12 months Sep. 30, 2026)] | Required for the survival stress test |
| Business type (operating / bank / insurer / REIT / HoldCo-OpCo) | Y — REIT-like | [Q3 2026 Form 10-Q, Note 1 (Organization and Description of Business)] | Selects the correct framework; recurring maintenance capex and fixed charges must be included |
| Revolver terms + availability / borrowing base | Y | [Q3 2026 Form 10-Q, Note 4, Credit Facility] gives commitment, drawn balance, letters of credit, availability, term, and security; no borrowing-base limitation is disclosed | Determines usable liquidity and springing covenants |
| Covenant EBITDA definition (addbacks / caps) | N | No executed credit agreement, compliance certificate, or covenant calculation is in the pool | Prevents “fake headroom” |
| HoldCo / OpCo structure disclosure | Y | [Q3 2026 Form 10-Q, Note 1] | The OP is identified as the operating partnership; standalone HoldCo debt is not disclosed in the supplied evidence |
| Hedging / swaps disclosure | Y | [Q3 2026 Form 10-Q, Note 5 (Derivative Financial Instruments and Hedging Activities)] | Floating-rate exposure net of hedges |
| Change-of-control / cross-default / rating triggers | N | [Q3 2026 Form 10-Q, Note 4] describes some default consequences but not complete facility terms | Hidden accelerants to distress |

The CIQ debt and cash workbook readings are tier-5 vendor references. Any downstream analysis that uses them must retain the CIQ source and basis and reconcile them to the Q3 filing rather than relabel them as filed numbers. The CIQ net-debt field is a vendor basis that may include liquid investments, so strict net debt must be rebuilt from the filing. [CIQ facts sidecar, net_debt_m source_ref; Q3 2026 Form 10-Q, Consolidated Balance Sheets]

## 4. Cross-Module Availability

| Cross-Module Output | Available? (Y/N) |
|---|---|
| business-model/10_external-dependency.md | Y |
| business-model/11_capital-allocation-governance.md | Y |
| business-model/03_segment-map.md | Y |
| earnings/01_historical-financials.md | Y |
| earnings/06_earnings-quality.md | Y |
| earnings/03_margin-drivers.md | Y |

## 4A. Jurisdiction & Reporting Regime

| Item | Detected Value | Evidence |
|---|---|---|
| Primary listing country | United States | [Q3 2026 Form 10-Q, cover page] |
| Exchange | NYSE Texas, Inc.; ticker NXRT | [Q3 2026 Form 10-Q, cover page] |
| Filing regime (US SEC / India SEBI-LODR / UK / Other) | US SEC | [Q3 2026 Form 10-Q, cover page] |
| Reporting standard (US GAAP / IFRS / Ind AS) | US GAAP | [Q3 2026 Form 10-Q, Note 2; CIQ Estimates Consensus, header] |
| Reporting currency (USD / INR / …) | USD | [Q3 2026 Form 10-Q, financial-statement headers] |
| Document language(s) | English | [Q3 2026 Form 10-Q; CIQ workbooks] |

## 5. Partial-Data Flags

| Missing Data | Applies? (Y/N) | Affected Agents | Cap Applied |
|---|---|---|---|
| No debt maturity schedule | N | 02, 06 | None — the Q3 2026 filing has a debt-maturity schedule |
| No covenant disclosure | Y — categories and asserted compliance are disclosed, but numerical thresholds, tested values, and covenant-EBITDA terms are absent | 04, 06 | Covenant headroom not assessable; overall usefulness max 75; covenant-headroom confidence is capped because addback quality cannot be tested |
| No cash flow statement | N | 03, 04, 06 | None — the nine-month cash-flow statement is present |
| No undrawn-facility disclosure | N | 03 | None — availability is disclosed in the Q3 2026 filing |
| No interest-expense detail | N | 04 | None — operating-statement and cash-interest disclosures are present |
| No EBITDA base | N | 06 | None — $122.6m LTM EBITDA is present in the CIQ facts sidecar and source workbook; it remains a tier-5 vendor reading pending filing reconciliation |

## 6. Sufficiency Verdict

- **Verdict:** Partial
- **Reason:** The Q3 2026 10-Q supplies the recent balance sheet, debt stack, maturity schedule, cash-flow statement, facility availability, interest detail, hedging, and contingencies, but it does not supply numerical covenant thresholds, actual tested values, or the covenant-EBITDA definition needed to measure headroom or test a covenant breach in stress.
- **Sections that can run:** capital structure; maturity wall; liquidity; coverage excluding numerical covenant headroom; contingencies; stress test with covenant-breach output withheld.
- **Active partial-data caps:**
  - Covenant headroom is Not assessable; overall module usefulness is capped at 75.
  - Covenant-EBITDA addbacks, caps, cure rights, springing-covenant mechanics, and complete change-of-control/cross-default terms are Not proven from available data.
- **Critical missing items:**
  - The current executed Credit Facility agreement/amendment or a matching compliance certificate with numerical covenant thresholds, actual tested amounts, covenant-EBITDA definition, addback caps, cure rights, and springing-covenant terms.
  - The FY2025 Form 10-K/annual filing, which the 10-Q says contains omitted footnotes; lease and pension/OPEB detail are consequently not proven from available data.
  - A current rating-agency report and complete debt-default/change-of-control terms are not in the pool.
- **Single highest-value missing document:** Current executed Credit Facility agreement or latest amendment.
