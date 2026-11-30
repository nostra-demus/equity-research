# Valuation Data Triage — NXRT

## 1. File Inventory

All 12 raw sources and all 20 workbook tabs are listed below. The `2026-11-30 19:53 IST` timestamps are snapshot/sync timestamps, not evidence dates; the Period Covered column uses dates printed inside each source. The immutable-generation manifest reports 0 extraction failures. Every source and sheet has `numeric_reading_check` version 1 with `warnings: []`; that limited repeated-separator check is not proof that every number is accurate. No unresolved reading-warning amount needs an original-source check. [Extraction manifest, generation `ac2391da955c69f45294be9cc8a7ca3cc48cc748cb1fcc19a21e9ba8c153bffd`, source/sheet `numeric_reading_check`]

| Filename | Type | Period Covered | Last Modified | Valuation Relevance |
|---|---|---|---|---|
| NexPoint Residential Trust Inc NYSE NXRT Board Members.rtf (195,265 B) | Capital IQ people / board export | Current roster; no reporting period stated | 2026-11-30 19:53 IST (snapshot) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Competitors.rtf (88,918 B) | Capital IQ named-competitor export | Recently disclosed competitors within two years; no valuation data | 2026-11-30 19:53 IST (snapshot) | Medium — peer names only |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Key Stats (232,458 B; 94×9) | Capital IQ financials / current capitalization | FY2022–FY2025, LTM Sep-2026, FY2026E–FY2028E | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Income Statement (232,458 B; 98×7) | Capital IQ income statement | FY2021–FY2025, LTM Sep-2026, forward estimates | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Balance Sheet (232,458 B; 81×7) | Capital IQ balance sheet | FY2021–FY2025 and Sep-2026 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Cash Flow (232,458 B; 72×7) | Capital IQ cash flow | FY2021–FY2025 and LTM Sep-2026 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Multiples (232,458 B; 91×9) | Capital IQ own-trading-multiple history | Quarterly Jun-2025–Sep-2026 plus current column dated 2026-11-25 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Historical Capitalization (232,458 B; 42×7) | Capital IQ historical capitalization / price | Historical fiscal dates through Sep-2026 | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Capital Structure Summary (232,458 B; 85×7) | Capital IQ debt, cash and leverage | FY2024–FY2025 and Q3 Sep-2026 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Capital Structure Details (232,458 B; 93×10) | Capital IQ debt detail / maturity data | Latest as-reported debt schedule, Q3 Sep-2026 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Ratios (232,458 B; 160×7) | Capital IQ financial-ratio history | Historical years through LTM Sep-2026 | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Supplemental (232,458 B; 30×7) | Capital IQ supplemental financial data | Historical years through LTM Sep-2026 | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Industry Specific (232,458 B; 113×7) | Capital IQ REIT FFO/AFFO, NOI and property data | FY2020–FY2025 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Pension OPEB (232,458 B; 15×6) | Capital IQ pension/OPEB data | Historical data; no current valuation anchor | 2026-11-30 19:53 IST (snapshot) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Segments (232,458 B; 90×7) | Capital IQ business/geographic segments | FY2020–FY2025; one residential-REIT segment | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint Residential Trust Inc NYSE NXRT Products.rtf (74,125 B) | Capital IQ product/business-description export | Undated export; source labels refer to filed reports | 2026-11-30 19:53 IST (snapshot) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Professionals.rtf (155,983 B) | Capital IQ management-professionals export | Current roster; no reporting period stated | 2026-11-30 19:53 IST (snapshot) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Suppliers.rtf (97,432 B) | Capital IQ supplier/creditor relationship export | Recently disclosed relationships within two years | 2026-11-30 19:53 IST (snapshot) | Low |
| NexPoint Residential Trust, Inc., Q2 2026 Earnings Call, Aug 04, 2026.pdf (325,069 B) | Earnings-call transcript | Q2 2026; call held 2026-08-04 | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf (327,647 B) | Earnings-call transcript | Q3 2026; call held 2026-11-03 | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Consensus (5,827,565 B; 500×55) | Capital IQ consensus estimates | Current FY ending Dec-2026; historical/forward FFO, AFFO, DPS and NAV/share through FY2031 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Recent Changes (5,827,565 B; 265×10) | Capital IQ estimate-change history | Current FY2026 revision history | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Guidance (5,827,565 B; 201×53) | Capital IQ guidance / estimate export | FY2026 current fiscal year and historical guidance | 2026-11-30 19:53 IST (snapshot) | High |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Multiples (5,827,565 B; 24×7) | Capital IQ forward multiples | NTM and FY2026–FY2031 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Surprise (5,827,565 B; 216×46) | Capital IQ estimate-surprise history | Historical quarterly and annual surprise series | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Trends (5,827,565 B; 310×20) | Capital IQ consensus-trend history | Historical and forward estimate trends | 2026-11-30 19:53 IST (snapshot) | Medium |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Revisions (5,827,565 B; 485×16) | Capital IQ revision breadth | Current FY2026 and forward revision history | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026) (1).pdf (703,810 B) | Q3 2026 Form 10-Q — duplicate raw copy | Quarter ended 2026-09-30; filed 2026-11-04 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf (703,810 B) | Q3 2026 Form 10-Q | Quarter ended 2026-09-30; filed 2026-11-04 | 2026-11-30 19:53 IST (snapshot) | High |
| NexPoint_Residential_Trust_Inc_-_Form_8-A12B(Aug-18-2025).pdf (63,153 B) | Form 8-A securities-registration filing | Filed 2025-08-18 | 2026-11-30 19:53 IST (snapshot) | Low |

No `data/NXRT/external/` documents are in the frozen pool. The relationship graph is a valid empty supplier/customer graph, with the scope limited to recently disclosed suppliers; it does not supply valuation peer multiples. [Capital IQ relationship graph, generation `ac2391da955c69f45294be9cc8a7ca3cc48cc748cb1fcc19a21e9ba8c153bffd`, `scope_notes`]

## 1A. Jurisdiction & Reporting Regime

| Item | Detected Value | Evidence |
|---|---|---|
| Primary listing country / exchange | United States / NYSE (ticker NXRT; also registered on NYSE Texas) | [Q3 2026 Form 10-Q, cover] |
| Filing regime (US SEC / India SEBI-LODR / UK / Other) | US SEC | [Q3 2026 Form 10-Q, cover] |
| Reporting standard (US GAAP / IFRS / Ind AS) | US GAAP | [Q3 2026 Form 10-Q, Note 1 — Basis of Presentation; Capital IQ Estimates Consensus, header] |
| Reporting currency (and scale, e.g. INR crore) | USD; filing statements in thousands and Capital IQ workbooks in millions | [Q3 2026 Form 10-Q, financial-statements headings; Capital IQ Financials export, sheet headers] |
| Fiscal-year end | 31 December | [Capital IQ Estimates Consensus, Current Fiscal Year End: Dec-31-2026; Q3 2026 Form 10-Q, comparative year ended Dec-31-2025] |
| Document language(s) | English | [Q3 2026 Form 10-Q, cover and text; all workbook/extract headers] |

Business type for downstream method selection is **REIT / real estate**: NXRT is a REIT focused on value-add multifamily investments and reports one operating and reportable segment. Use NAV and/or a dividend-discount approach with P/FFO and P/AFFO, not an operating-company EV/EBITDA or FCFF-DCF headline method. [Q3 2026 Form 10-Q, Note 1 and Note 11 (Segment Reporting); Valuation Module Rules, Business-Type Method Map]

## 2. Most Recent Sources

| Source Type | Filename | Period / As-of | Age (months) |
|---|---|---|---|
| Annual filing | Not in admitted pool | FY2025 Form 10-K is referenced by the Q3 2026 10-Q but is not supplied | Not assessable |
| Quarterly filing | NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf | Q3 2026 ended 2026-09-30; filed 2026-11-04 | 2.0 |
| Capital structure / balance sheet | Form 10-Q; Capital IQ Financials.xls — Balance Sheet and Capital Structure Summary | Sep-2026; filed 2026-11-04 | 2.0 |
| Consensus / estimate export | NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls — Consensus | FY2026 current fiscal year; workbook as-of date not printed | Not assessable |
| Multiples export | NexPoint Residential Trust Inc NYSE NXRT Financials.xls — Multiples | Current column dated 2026-11-25 | 0.2 |
| Peer / comps export | NexPoint Residential Trust Inc NYSE NXRT Competitors.rtf | Recently disclosed peers only; no peer valuation data | Not usable for relative valuation |
| Current price (IBKR / Capital IQ) | Capital IQ Financials.xls — Key Stats; EstimatesReport.xls — Consensus | USD 15.53, labelled current/latest price; as-of date not printed | Not assessable |
| Cash flow statement | Form 10-Q; Capital IQ Financials.xls — Cash Flow | Nine months ended / LTM Sep-2026 | 2.0 |
| Segment data | Form 10-Q; Capital IQ Financials.xls — Segments | Q3 2026 filing identifies one reportable segment; financial series through FY2025 | 2.0 / 11.0 |

The Capital IQ facts sidecar marks `current_price` as `missing` because no CIQ comps export was supplied. The direct, source-bound read above is therefore used: both Key Stats and the Consensus sheet show USD 15.53. The price is pool-verified but its source does not state an as-of date, so it cannot be tested for staleness. [Capital IQ Financials export, Key Stats — Current Capitalization; Capital IQ Estimates export, Consensus — Market Summary; `ciq_facts.json`, `current_price`]

## 3. Valuation Usability Check

| Requirement | Available? (Y/N) | Source | Why It Matters |
|---|---|---|---|
| Current price | Y | USD 15.53; [Capital IQ Financials export, Key Stats — Current Capitalization; Capital IQ Estimates export, Consensus — Market Summary] | Pool-verified anchor for market capitalization and price-relative reads; as-of date is not stated. |
| Diluted share count | Y | 25,549,813 shares outstanding on 2026-11-04; diluted weighted-average shares are also disclosed. [Q3 2026 Form 10-Q, cover; Statements of Operations] | Needed for market capitalization and per-share fair value. |
| Dilution data (options/RSUs/convertibles) | Y | Restricted-stock-unit grants, vesting and 979,707 RSUs outstanding at 2026-09-30; diluted-EPS treatment described. [Q3 2026 Form 10-Q, Note 6 — Share Repurchase Program, Long-Term Incentive Plan and ATM Offering; Note 7 — Earnings (Loss) Per Share] | Lets the next agent make a fully diluted-share reconciliation rather than assume basic shares. |
| Business type track (Operating / Financial / REIT / Commodity / Holding co.) | Y — REIT | [Q3 2026 Form 10-Q, Note 1 and Note 11; Valuation Module Rules, Business-Type Method Map] | Determines that NAV/DDM and P/FFO/P/AFFO are valid primary approaches. |
| Total debt, cash, minority/preferred | Y | Latest balance sheet and capital-structure data. [Q3 2026 Form 10-Q, Consolidated Balance Sheets; Capital IQ Financials export, Capital Structure Summary] | Needed for an EV bridge and a NAV/equity bridge; use the filing to set the canonical strict basis. |
| Income statement (LTM or FY) | Y | LTM income statement to Sep-2026 and Q3 2026 operations. [Capital IQ Financials export, Income Statement; Q3 2026 Form 10-Q, Statements of Operations] | Provides the reported earnings base and FFO reconciliation context. |
| Cash flow statement | Y | LTM cash flow to Sep-2026 and nine-month filed statement. [Capital IQ Financials export, Cash Flow; Q3 2026 Form 10-Q, Statements of Cash Flows] | Supports cash, dividend and capital-spending context; it is not the REIT headline intrinsic method. |
| Forward estimates (consensus) | Y | Consensus FFO/share, adjusted FFO/share, DPS, revenue and EBITDA through FY2031. [Capital IQ Estimates export, Consensus — FY2026 current fiscal year] | Provides the forward FFO/AFFO and dividend base for P/FFO/P/AFFO and DDM. |
| Historical multiple data | Y, limited | Six quarterly closes before the 2026-11-25 current column. [Capital IQ Financials export, Multiples] | Allows a limited own-history cross-check, but fewer than eight observations is low confidence. |
| Peer / comps data | N — names only | Competitors export identifies multifamily-REIT names but includes no peer price, FFO/AFFO, NAV or multiple series. [Capital IQ Competitors export, Recently Disclosed Competitors] | Prevents a sourced peer-relative valuation and matching SOTP comparables. |
| Segment-level revenue & EBIT | Y — one segment | NXRT is the sole reportable segment; annual segment financials are supplied. [Q3 2026 Form 10-Q, Note 11; Capital IQ Financials export, Segments] | Establishes that SOTP is not a meaningful independent method, rather than a missing disclosure. |
| Dividend / buyback data | Y | Q4 2026 dividend declaration and repurchase authorization; forward DPS consensus is available. [Q3 2026 Form 10-Q, Dividends Declared and Share Repurchase Authorization; Capital IQ Estimates export, Consensus] | Supports a dividend-discount and shareholder-yield read. |

## 4. Cross-Module Availability

| Cross-Module Output | Available? (Y/N) |
|---|---|
| business-model/03_segment-map.md | Y |
| business-model/08_competitive-map.md | Y |
| business-model/07_business-quality.md | Y |
| business-model/09_moat.md | Y |
| business-model/10_external-dependency.md | Y |
| earnings/01_historical-financials.md | Y |
| earnings/04_guidance-consensus.md | Y |
| earnings/03_margin-drivers.md | Y |
| earnings/07_earnings-sensitivity.md | Y |
| earnings/06_earnings-quality.md | Y |

## 5. Partial-Data Flags

| Missing Data | Applies? (Y/N) | Affected Agents | Cap Applied |
|---|---|---|---|
| No current price | N | 01, 05, 07, 99 | No cap. Price is pool-verified, though its as-of date is not stated. |
| No consensus / forward estimates | N | 02, 03, 04, 05 | No cap. |
| No peer data | Y — no valuation-comps dataset | 03, 06 | Overall usefulness max 70. Named competitors do not substitute for peer financial/multiple data. |
| No segment-level data | N | 06 | No missing-data cap. The company has one disclosed segment, so SOTP collapses to the consolidated read. |
| No balance sheet / capital structure | N | 01, 04, 06 | No cap. |
| No cash flow statement | N | 04 | No cap. |

Additional non-cap limitation: the FY2025 audited Form 10-K is absent from the admitted pool. The Q3 2026 10-Q and source-bound Capital IQ workbook provide a usable current base, but the later valuation agents should not imply that the annual filing was reviewed.

## 6A. Method Readiness Matrix

| Method | Ready? (Y/N) | Blocking Missing Inputs | Notes |
|---|---|---|---|
| Own-history multiples | Y, limited | No full 3–5-year P/FFO/P/AFFO series in one export | Forward FFO/AFFO, current price, historical capitalization and six quarter-end multiple observations are available. Use as a low-confidence REIT P/FFO/P/AFFO cross-check, not EV/EBITDA as the headline method. |
| Peer relative valuation | N | Peer FFO/AFFO, NAV, prices and comparable multiples | The pool names peers but does not provide their valuation inputs. |
| Intrinsic DCF (Operating FCFF) | N / not valid as headline | Not applicable to a REIT under the Business-Type Method Map | Use DDM or NAV instead; real-estate depreciation makes an operating FCFF-DCF unsuitable as the primary method. |
| Reverse DCF | N / not applicable | Depends on an operating FCFF DCF | A REIT-specific market-implied FFO/NAV sensitivity may be considered later, but it is not the module's standard operating reverse-DCF. |
| SOTP | N / not applicable | Multiple reportable segments and segment comparables | NXRT reports a single NXRT operating and reportable segment. |

Two valid REIT approaches can run: (1) forward P/FFO/P/AFFO using the company's own available history and (2) DDM using disclosed/consensus dividends and forward FFO/AFFO. A Capital IQ consensus NAV/share is also available as a vendor cross-check, but the pool lacks property-level fair values and cap-rate assumptions to rebuild NAV independently. [Capital IQ Estimates export, Consensus — FFO / Share, Adjusted FFO / Share, DPS and NAV/Share]

## 6. Sufficiency Verdict

- **Verdict:** Sufficient
- **Reason:** The pool contains a current SEC filing with income statement, balance sheet and cash flow data; debt/cash and share/dilution inputs; a pool-verified USD 15.53 price; and forward FFO/AFFO/dividend estimates, allowing at least a forward P/FFO/P/AFFO and a DDM valuation.
- **Methods that can run:** REIT forward P/FFO/P/AFFO own-history valuation; dividend-discount model; vendor-consensus NAV/share as a labelled cross-check only.
- **Active partial-data caps:** No valuation peer-comps data — overall usefulness maximum 70. The limited six-observation historical-multiple set should be labelled low confidence; no hard cap is specified for that short history.
