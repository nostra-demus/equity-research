# Sum-of-the-Parts — NXRT

NXRT reports under U.S. GAAP in USD and is a multifamily REIT. It has one operating and one reportable segment, so a breakup would not add an independent valuation method. This report therefore follows the required collapse path: one forward P/FFO (price to funds from operations) sanity check, not a gross-enterprise-value SOTP. [Q3 2026 Form 10-Q, Note 11 (Segment Reporting); Valuation Module Rules, Business-Type Method Map]

## 1. Segment Inventory

| Segment | Revenue | EBIT (or EBITDA) | Margin | % of Total EBIT | Source |
|---|---:|---:|---:|---:|---|
| REIT — Residential / NXRT | $251.538m FY2025 | $27.932m FY2025 operating profit before tax (the vendor segment-profit measure; not company-reported segment EBIT) | 11.1% = $27.932m / $251.538m | 100.0% of reported segment operating profit before tax | [Capital IQ Financials export, Segments — Revenue and Operating Profit Before Tax, Dec-31-2025] |

The reporting currency is USD. The percentage denominator is reportable-segment operating profit before tax, not total EBIT after a separate corporate-cost line: management identifies NXRT as the sole reportable segment, evaluates it on consolidated net income, and reports segment assets as total consolidated assets. Thus, there is no second reportable business or disclosed unallocated/corporate segment to value separately. [Q3 2026 Form 10-Q, Note 11 (Segment Reporting)]

**Effectively single-segment — SOTP collapses to the consolidated read.** The FY2025 revenue is a Capital IQ vendor read because the FY2025 audited 10-K is outside the frozen pool; the deterministic facts sidecar independently reports the same item rounded to $252m (`segments_revenue`, status `present`, source `CIQ Financials→Segments (Revenues, latest annual column)`). [Capital IQ Financials export, Segments — Dec-31-2025; `ciq_facts.json`, `segments_revenue`]

The relevant Q3 2026 Form 10-Q source and the Financials workbook's Segments sheet have manifest `numeric_reading_check` version 1 with literal `warnings: []`. Its scope is `repeated monetary separator patterns only; not semantic verification`, and coordinates would be `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has no labelled extractor annotation for either extract. There is therefore no warning token, source/extract reference, or LF-line/column span to carry forward; the empty limited-scope check is not proof of numerical accuracy. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q source and CIQ Financials.xls/Segments sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extractor annotations]

## 2. Segment Multiples & Comparables

| Segment | Metric Used | Multiple Applied | Named Comparable | Comparable's Multiple | Source |
|---|---|---:|---|---:|---|
| REIT — Residential / NXRT | FY2026 management Core FFO per diluted share, $2.22 midpoint of $2.17–$2.27 (forward) | 9.5x P/FFO — sanity check only | Independence Realty Trust (NYSE: IRT) — the closest named comparator because it is a non-gateway, value-add multifamily REIT; local property overlap is not proven | 13.1x P/FFO public-screen read; the screen calls the sector field “Fwd FFO,” but its precise period/definition is unconfirmed | [Q3 2026 earnings call, 3 Nov 2026, p.6; Business-model Competitive Map, §2; Web: Hoya Capital, 2026-11-27, unverified] |

P/FFO is the appropriate equity-level REIT measure: Core FFO starts with GAAP net loss and adds or removes defined items, chiefly property depreciation and named non-recurring items. It is not an enterprise-value multiple. NXRT's stated forward Core FFO midpoint is used instead of the vendor's $2.27 Adjusted FFO/share because the supplied evidence does not bridge the vendor definition to the company's Core FFO definition. [Q3 2026 Form 10-Q, pp.31–33; Q3 2026 earnings call, 3 Nov 2026, p.6; Earnings Guidance & Consensus, §§2–3]

The 9.5x is an inference, not a filed or observed NXRT multiple. It is the documented risk-adjusted P/FFO anchor below IRT's 13.1x and the three-peer 13.8x median; the reduction is for leverage, floating-rate/refinancing exposure, FFO durability, small scale and no proven moat, not for a lower current NOI margin already reflected in the FFO denominator. The FY2026/Core-FFO versus public-screen/Fwd-FFO basis match is a reasonable but unproven inference, so this remains a sanity check rather than a method feeding `07`. [Valuation Relative Valuation — Peers, §§2, 4–5; Q3 2026 Form 10-Q, Note 4 (Debt) and pp.31–33; Web: Hoya Capital, 2026-11-27, unverified]

The frozen pool contains peer names but no peer valuation dataset. The comparable multiple is therefore web-sourced and unverified; it cannot create an independent SOTP method. The direct IRT-multiple sensitivity is $29.08 per share ($2.22 × 13.1x), but it is not a fair-value range because it removes the documented risk adjustment. [Valuation Data Triage, §§3 and 5; calculation from the cited metric and web multiple]

## 3. Segment Valuation

| Segment | Metric Value | Multiple | Segment EV |
|---|---:|---:|---:|
| REIT — Residential / NXRT | $2.22 FY2026 Core FFO per diluted share | 9.5x P/FFO | Not applicable — P/FFO values equity, not segment EV |
| **Gross enterprise value (sum)** |  |  | **Not applicable — single-segment collapse; no EV SOTP is produced** |

The dominant-segment sanity check is **$21.09 per share = $2.22 × 9.5x**. It is an equity-value cross-check only, not a standalone SOTP fair-value method for `07_scenario-and-fair-value`. [Q3 2026 earnings call, 3 Nov 2026, p.6; calculation from the applied multiple in §2]

## 4. Equity Bridge

| Step | Value |
|---|---:|
| Gross enterprise value | Not applicable — P/FFO is an equity metric |
| − Capitalized unallocated corporate costs | No incremental deduction — Core FFO begins with GAAP net loss, while corporate G&A remains an expense; no corporate bucket is asserted away |
| − Net debt | No incremental deduction — subtracting the $1,575.350m strict net debt again would mix an EV bridge with an equity P/FFO value and double-count debt. [Valuation Price & Capital Structure, §7] |
| − Minority / preferred | No incremental deduction — the per-share FFO reconciliation adjusts for OP noncontrolling interests; preferred equity is not issued |
| + Equity-method investments | No separate addition — no separate asset-value SOTP is calculated |
| − Conglomerate / holdco discount (if any) | $0 — not a holding company or multi-business breakup; the 9.5x risk adjustment is not a conglomerate discount |
| **= Equity value** | **$559.5m illustrative = $21.09 × 26.529520m fully diluted shares. [Valuation Price & Capital Structure, §7]** |
| ÷ Diluted shares | 26.529520m. [Valuation Price & Capital Structure, §7] |
| **= SOTP value per share** | **$21.09 sanity check; collapsed, not an independent SOTP fair value** |
| vs current price | **+$5.56 / +35.8% versus $15.53. [Valuation Price & Capital Structure, §1]** |

The corporate-cost treatment is explicit. NXRT reported $14.127m of corporate G&A for the first nine months of 2026, and Core FFO starts from net loss; it does not add back that expense. Core FFO also adjusts for OP noncontrolling interests, whose assumed unit conversion has no net per-share FFO effect under the filing's stated treatment. This makes an additional corporate-cost or OP-minority deduction inappropriate in this equity-multiple check. [Q3 2026 Form 10-Q, Statements of Operations and Comprehensive Loss; pp.31–33]

The $559.5m total is illustrative because the company does not supply the exact diluted-share denominator used in its forward Core FFO guidance. The primary result is per share; the report reuses the canonical 26.529520m fully diluted fair-value count. The $15.53 quote is pool-verified but its quote date is not printed, so the comparison carries a date-quality limitation. [Valuation Price & Capital Structure, §§1–2 and 7]

## 5. SOTP Read

There is no segment breakup: NXRT is one residential-REIT segment, so the relevant result is a forward P/FFO sanity check of **$21.09 per share** versus the pool price of **$15.53**. The residential portfolio carries all of the value by definition; no lower-value segment is being hidden by a consolidated multiple. The $21.09 figure relies on a web-sourced, risk-adjusted comparable multiple and is not an independent fair-value method.

Partial data: single-segment — SOTP collapsed. The pool has no peer-comps valuation dataset, so the web-sourced peer-multiple sanity check is low confidence and the valuation module's overall-usefulness maximum of 70 remains applicable. [Valuation Data Triage, §5; Valuation Relative Valuation — Peers, §7]
