# Earnings Data Triage — NXRT

## 0. Jurisdiction & Reporting Regime

| Item | Detected Value | Evidence |
|---|---|---|
| Primary listing country | United States | [NXRT Form 10-Q, Q3 2026, cover] |
| Exchange | NYSE (common stock: NXRT); the cover also lists NYSE Texas, Inc. | [NXRT Form 10-Q, Q3 2026, cover] |
| Filing regime (US SEC / India SEBI-LODR / UK / Other) | US SEC — Form 10-Q interim reporting | [NXRT Form 10-Q, Q3 2026, cover and Item 1 index] |
| Reporting standard (US GAAP / IFRS / Ind AS) | U.S. GAAP | [NXRT Form 10-Q, Q3 2026, Note 1 (Basis of Presentation)] |
| Reporting currency | USD | [NXRT Form 10-Q, Q3 2026, Consolidated Balance Sheets (dollars in thousands); Capital IQ Financials, Key Stats tab] |
| Fiscal-year end | 31 December | [Capital IQ Estimates Report, Consensus tab, header; NXRT Form 10-Q, Q3 2026, Note 1 reference to the year ended 31 December 2025] |
| Document language(s) | English | [NXRT Form 10-Q, Q3 2026, cover; Capital IQ Financials and Estimates exports, headers] |

NXRT is a U.S. domestic filer. Downstream work should use the 10-Q/10-K/SEC-equivalent source map, not an India or other-jurisdiction template.

## 1. File Inventory

The frozen generation contains 12 raw sources, including two workbooks with 20 separately extracted tabs; all 30 extracts have status `ok` and the manifest reports zero failures. Every source/tab has a `numeric_reading_check` v1 with zero warnings. That check covers only repeated monetary-separator patterns, so zero warnings is not proof of numerical accuracy; there are no unresolved reading warnings to carry forward. There is no `data/NXRT/external/` directory and no manifest source marked external. `*` denotes the identical frozen-copy mtime for every raw file, not the document's reporting date.

| Filename | Type | Period Covered | Last Modified | Earnings Relevance |
|---|---|---|---|---|
| `NexPoint Residential Trust Inc NYSE NXRT Board Members.rtf` (195,265 B) | Capital IQ board-data export | No reporting period or as-of stated | 2026-11-30 19:53 IST* | Low |
| `NexPoint Residential Trust Inc NYSE NXRT Competitors.rtf` (88,918 B) | Capital IQ competitors export | No reporting period or as-of stated | 2026-11-30 19:53 IST* | Low |
| `NexPoint Residential Trust Inc NYSE NXRT Financials.xls` (232,458 B) — `Key Stats` (94×9) | Capital IQ Financials workbook tab | FY2022–FY2025, LTM to 2026-09-30, and FY2026–FY2028 estimates | 2026-11-30 19:53 IST* | High |
| `Financials.xls` — `Income Statement` (98×7) | Capital IQ Financials workbook tab | FY2021–FY2025 and LTM to 2026-09-30 | 2026-11-30 19:53 IST* | High |
| `Financials.xls` — `Balance Sheet` (81×7) | Capital IQ Financials workbook tab | 2021-12-31 through 2026-09-30 | 2026-11-30 19:53 IST* | High |
| `Financials.xls` — `Cash Flow` (72×7) | Capital IQ Financials workbook tab | FY2021–FY2025 and LTM to 2026-09-30 | 2026-11-30 19:53 IST* | High |
| `Financials.xls` — `Multiples` (91×9) | Capital IQ Financials workbook tab | Quarterly 2025-06-30 through 2026-11-25 | 2026-11-30 19:53 IST* | Medium |
| `Financials.xls` — `Historical Capitalization` (42×7) | Capital IQ Financials workbook tab | Balance-sheet dates 2025-06-30 through 2026-09-30; pricing dates through 2026-11-04 | 2026-11-30 19:53 IST* | Medium |
| `Financials.xls` — `Capital Structure Summary` (85×7) | Capital IQ Financials workbook tab | FY2024, FY2025, and three months ended 2026-09-30 | 2026-11-30 19:53 IST* | Medium |
| `Financials.xls` — `Capital Structure Details` (93×10) | Capital IQ Financials workbook tab | FY2025 capital structure as reported | 2026-11-30 19:53 IST* | Medium |
| `Financials.xls` — `Ratios` (160×7) | Capital IQ Financials workbook tab | FY2021–FY2025 and LTM to 2026-09-30 | 2026-11-30 19:53 IST* | Medium |
| `Financials.xls` — `Supplemental` (30×7) | Capital IQ Financials workbook tab | FY2020–FY2025 | 2026-11-30 19:53 IST* | Medium |
| `Financials.xls` — `Industry Specific` (113×7) | Capital IQ Financials workbook tab | FY2020–FY2025 | 2026-11-30 19:53 IST* | High |
| `Financials.xls` — `Pension OPEB` (15×6) | Capital IQ Financials workbook tab | No data available | 2026-11-30 19:53 IST* | Low |
| `Financials.xls` — `Segments` (90×7) | Capital IQ Financials workbook tab | FY2020–FY2025 | 2026-11-30 19:53 IST* | High |
| `NexPoint Residential Trust Inc NYSE NXRT Products.rtf` (74,125 B) | Capital IQ products export | No reporting period or as-of stated | 2026-11-30 19:53 IST* | Low |
| `NexPoint Residential Trust Inc NYSE NXRT Professionals.rtf` (155,983 B) | Capital IQ professionals export | No reporting period or as-of stated | 2026-11-30 19:53 IST* | Low |
| `NexPoint Residential Trust Inc NYSE NXRT Suppliers.rtf` (97,432 B) | Capital IQ suppliers/creditors export | Recently disclosed relationships only; no single period stated | 2026-11-30 19:53 IST* | Medium |
| `NexPoint Residential Trust, Inc., Q2 2026 Earnings Call, Aug 04, 2026.pdf` (325,069 B) | Verbatim transcript (S&P Global Market Intelligence; presentation and Q&A) | Q2 2026, quarter ended 2026-06-30; call 2026-08-04 | 2026-11-30 19:53 IST* | High |
| `NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf` (327,647 B) | Verbatim transcript (S&P Global Market Intelligence; presentation and Q&A) | Q3 2026, quarter ended 2026-09-30; call 2026-11-03 | 2026-11-30 19:53 IST* | High |
| `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` (5,827,565 B) — `Consensus` (500×55) | Capital IQ Estimates workbook tab | FY2026 and quarterly series through Q3 2026 actuals / forward Q4 2026 onward | 2026-11-30 19:53 IST* | High |
| `EstimatesReport.xls` — `Recent Changes` (265×10) | Capital IQ Estimates workbook tab | Dated changes through 2026-11-18 | 2026-11-30 19:53 IST* | High |
| `EstimatesReport.xls` — `Guidance` (201×53) | Capital IQ Estimates workbook tab | Historical guidance through FY2026; latest dated item 2026-11-03 | 2026-11-30 19:53 IST* | High |
| `EstimatesReport.xls` — `Multiples` (24×7) | Capital IQ Estimates workbook tab | FY2026–FY2031 estimates; no export as-of displayed | 2026-11-30 19:53 IST* | Medium |
| `EstimatesReport.xls` — `Surprise` (216×46) | Capital IQ Estimates workbook tab | Historical annual and quarterly series through Q3 2026 | 2026-11-30 19:53 IST* | High |
| `EstimatesReport.xls` — `Trends` (310×20) | Capital IQ Estimates workbook tab | Current and historical estimate snapshots for FY2026 onward | 2026-11-30 19:53 IST* | High |
| `EstimatesReport.xls` — `Revisions` (485×16) | Capital IQ Estimates workbook tab | One-, two-, and three-month revision windows for FY2026 onward | 2026-11-30 19:53 IST* | High |
| `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026) (1).pdf` (703,810 B) | US SEC quarterly filing — duplicate of the next source (same extracted-content hash) | Q3 2026, quarter ended 2026-09-30; filed 2026-11-04 | 2026-11-30 19:53 IST* | High |
| `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` (703,810 B) | US SEC quarterly filing | Q3 2026, quarter ended 2026-09-30; filed 2026-11-04 | 2026-11-30 19:53 IST* | High |
| `NexPoint_Residential_Trust_Inc_-_Form_8-A12B(Aug-18-2025).pdf` (63,153 B) | US SEC registration filing | 2025-08-18 | 2026-11-30 19:53 IST* | Low |

## 2. Most Recent Sources

| Source Type | Filename | Period | Age (months) |
|---|---|---|---|
| Annual filing | Not in the frozen pool. The Q3 10-Q says the 2025 Form 10-K was filed on 2026-02-26, but that primary document is unavailable here. | FY2025 (unavailable primary filing) | Not available |
| Quarterly filing | `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` | Q3 2026 ended 2026-09-30; filed 2026-11-04. Includes the balance sheet, income statement, and cash-flow statement. [NXRT Form 10-Q, Q3 2026, cover; Item 1, pp. 1–5] | 2.0 from period end |
| Earnings transcript | `NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf` | Verbatim Q3 2026 call, including management presentation and analyst Q&A. [NXRT Q3 2026 Earnings Call transcript, 2026-11-03, pp. 2–3, 9+] | 0.9 from call date |
| Investor deck | Not present | Not available | Not available |
| Consensus / estimate export | `NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `Consensus`, `Recent Changes`, and `Revisions` tabs | FY2026 and forward estimates; dated revisions through 2026-11-18. The workbook does not state one export-wide as-of date. [Capital IQ Estimates Report, Recent Changes tab, 2026-11-18] | At least as current as 0.4 |
| Cash flow data | `NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` | Nine months ended 2026-09-30. [NXRT Form 10-Q, Q3 2026, Consolidated Unaudited Statements of Cash Flows, p. 5] | 2.0 from period end |
| Guidance data | `NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf`; `EstimatesReport.xls` — `Guidance` tab | FY2026 update on 2026-11-03; transcript is the verbatim call source and the Capital IQ tab is supplementary vendor coverage. [NXRT Q3 2026 Earnings Call transcript, 2026-11-03, presentation; Capital IQ Estimates Report, Guidance tab, latest dated item 2026-11-03] | 0.9 from call date |

The missing raw 2025 Form 10-K does not make the earnings pool insufficient: the Capital IQ Financials workbook supplies full-year FY2025 income-statement, balance-sheet, and cash-flow data, so it is the available Tier-5 equivalent full-year financial source. It does not substitute for a filing where a downstream claim requires the audited filing itself. [Capital IQ Financials, Income Statement / Balance Sheet / Cash Flow tabs, FY2025; NXRT Form 10-Q, Q3 2026, Note 1]

## 3. Earnings Usability Check

| Requirement | Available? (Y/N) | Source | Why It Matters |
|---|---|---|---|
| Income statement | Y | Latest Q3 10-Q and Capital IQ Financials `Income Statement` tab. [NXRT Form 10-Q, Q3 2026, Statements of Operations, p. 2] | Needed for revenue, margin, EPS |
| Balance sheet | Y | Latest Q3 10-Q and Capital IQ Financials `Balance Sheet` tab. [NXRT Form 10-Q, Q3 2026, Consolidated Balance Sheets, p. 1] | Needed for working capital and leverage |
| Cash flow statement | Y | Latest Q3 10-Q and Capital IQ Financials `Cash Flow` tab. [NXRT Form 10-Q, Q3 2026, Statements of Cash Flows, p. 5] | Needed for CFO, FCF, earnings quality |
| Latest quarter | Y | Q3 2026 Form 10-Q, quarter ended 2026-09-30. [NXRT Form 10-Q, Q3 2026, cover] | Needed for trend and setup |
| Last 8 quarters | Y | Capital IQ Estimates `Consensus` tab provides a quarterly series through Q3 2026, including more than eight historical quarters. [Capital IQ Estimates Report, Consensus tab, Fiscal Quarters section] | Needed for seasonality and inflection |
| Consensus estimates | Y | Capital IQ Estimates `Consensus` tab. [Capital IQ Estimates Report, Consensus tab, header] | Needed for market bar |
| Estimate revisions | Y | Capital IQ Estimates `Recent Changes`, `Trends`, and `Revisions` tabs, with dated changes through 2026-11-18. [Capital IQ Estimates Report, Recent Changes / Revisions tabs] | Needed for revision momentum |
| Earnings transcript | Y | Verbatim Q2 and Q3 call transcripts, each with presentation and Q&A; no proxy classification applies. [NXRT Q2 2026 Earnings Call transcript, 2026-08-04, contents; NXRT Q3 2026 Earnings Call transcript, 2026-11-03, contents] | Needed for management tone and driver detail |
| Segment P&L | Y | Capital IQ Financials `Segments` tab supplies the FY2020–FY2025 segment series and identifies one residential REIT segment. [Capital IQ Financials, Segments tab] | Needed for mix shift |
| Current price | N | The Capital IQ Financials `Key Stats` tab has an undated current-price field, while `ciq_facts.json` marks `current_price` missing because no dated comps export is in the pool. A date-stamped current price is therefore not proven. [Capital IQ Financials, Key Stats tab, Current Capitalization; ciq_facts.json, `current_price`] | Needed only for master-level stock reaction context |

## 4. Cross-Module Availability

| Business-Model Output | Available? (Y/N) |
|---|---|
| 03_segment-map.md | Y |
| 06_value-chain.md | Y |
| 10_external-dependency.md | Y |

Available at `analyses/NXRT_2026-11-30/business-model/`.

## 5. Partial-Data Flags

| Missing Data | Applies? (Y/N) | Affected Agents | Cap Applied |
|---|---|---|---|
| No consensus / estimate data | N | 04, 05, 99 | None |
| No quarterly data | N | 01, 02, 03, 06 | None |
| No VERBATIM transcript, sell-side proxy present | N | 02, 03, 04 | None — the Q2 and Q3 sources are verbatim transcripts, not sell-side proxies. |
| No transcript AND no sell-side proxy | N | 02, 03, 04 | None |
| No segment-level P&L | N | 02, 03, 99 | None — available annual vendor segment series; business is reported as one residential REIT segment. |
| No cash flow statement | N | 06, 99 | None |
| No current price | Y | 99 | Do not discuss stock-reaction precision; use an earnings-only verdict. The undated vendor price field does not meet the date-stamped price requirement. |

## 6. Sufficiency Verdict

- **Verdict:** Sufficient
- **Reason:** The frozen pool has equivalent FY2025 full-year financial statements, a current Q3 2026 Form 10-Q with income statement, balance sheet, and cash flow, two verbatim earnings-call transcripts, and current consensus/revision data; the raw audited 2025 Form 10-K is absent, so filing-specific claims must not be made from the vendor workbook.
- **Data limitation carried forward:** The date-stamped current price is not proven. This activates the Module Rules cap for agent 99 only: no precise stock-reaction discussion.
