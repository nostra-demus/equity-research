# Catalyst Data Triage — NXRT

## 0. Jurisdiction & Reporting Regime

| Item | Detected Value | Evidence |
|---|---|---|
| Listing jurisdiction (US SEC / India SEBI-LODR / UK / Other) | US SEC; NXRT common stock trades on NYSE in the United States. | [Q3 2026 Form 10-Q, cover page] |
| Reporting standard (US GAAP / IFRS / Ind AS) | US GAAP. | [Q3 2026 Form 10-Q, Consolidated Financial Statements, pp. 1–5] |
| Reporting currency (and fiscal year-end) | USD; calendar year ending 31 December. | [Q3 2026 Form 10-Q, Consolidated Financial Statements, pp. 1–5; Capital IQ Estimates Report, Recent Changes sheet] |
| Document language(s) | English in every supplied filing, transcript, and vendor extract. | [Frozen-generation manifest, source inventory] |

## Language is not a data gap (CLAUDE.md §27)

All supplied documents are in English. No document is treated as missing or lower quality because of language. The frozen pool contains no `data/NXRT/external/` documents, so there is no external-data inventory and external evidence does not affect this triage verdict.

**Extraction-reading control.** The non-workbook source entries and every workbook sheet in the exact frozen-generation manifest carry `numeric_reading_check` with the literal token `warnings: []`; the workbook wrappers themselves have no separate source-level check. The check's stated scope is `repeated monetary separator patterns only; not semantic verification`, with coordinates defined as `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen `corpus.txt` contains no labelled extractor-warning annotation. Therefore no warning token, source/extract reference, or LF-line/column span applies to carry forward, and no material scheduled-event amount is withheld for a warning-driven source check. The empty, limited check is not proof of accuracy. [Frozen-generation `manifest.json`, source/sheet `numeric_reading_check`; frozen-generation `corpus.txt`]

## 1. Scheduled-Event Inventory

| Category | Present? (Y/N) | What / When | Source |
|---|---|---|---|
| Next results / guidance date | Y | Capital IQ estimates an FY2026 earnings-release date of **23 February 2027**. This is a vendor calendar date, not an issuer-announced Form 10-K filing date. Management says it will give FY2027 guidance with the Q4/FY2026 results. | [Capital IQ Estimates Report, Recent Changes sheet, FY2026 Earnings Release Date — vendor estimate; Q3 2026 earnings call, prepared remarks, p. 6] |
| Debt maturity / refinancing date | Y | No scheduled principal is due within 12 months of 30 September 2026. The first disclosed maturity is the **$79.145m** credit facility on **30 June 2028**; its one-year extension is conditional and not assumed. This is outside the next-12-month calendar. | [Q3 2026 Form 10-Q, Note 4—Credit Facility and Schedule of Debt Maturities, pp. 10–11] |
| AGM / EGM / record date | N | No 2027 proxy, annual/special-meeting notice, or dividend record-date notice is in the frozen pool. Not proven from available data. | [Frozen-generation manifest, source inventory; Management-Governance Data Triage, current-run source inventory] |
| Scheduled regulatory / legal decision | N | The filing states that management is unaware of a legal proceeding reasonably likely to have a material adverse effect and of such contemplated government proceedings; it provides no scheduled hearing or decision. The supplied evidence does not include an independent regulator/court-calendar sweep. | [Q3 2026 Form 10-Q, Item 1—Legal Proceedings, p. 44; Regulatory, Legal & Compliance, current run, §§A9–A14] |
| Policy / government decision date | N | The filing identifies tax, tariff and housing-finance-policy risks, but the admitted evidence gives no dated policy decision or quantified company-specific policy event. | [Q3 2026 Form 10-Q, Cautionary Statement, p. ii; External Dependency Check, §§1–1A] |
| Operational event (launch / commissioning / contract) | Y | Management is working to pair the **2 October 2026** Midtown Crossing acquisition with one or two property dispositions under FY2026 disposition guidance of $0m–$200m. No future sale is signed or dated, so the remaining event is a soft window ending 31 December 2026, not a proven dated catalyst. | [Q3 2026 earnings call, prepared remarks, pp. 5–7] |
| Capital-return event (dividend / buyback) | Y | A **$0.53/share** Q4 dividend is payable **31 December 2026**. The Board says it will decide whether to reset the dividend by its first 2027 meeting, but supplies no meeting date. Separately, a $150m repurchase authorization expires **26 October 2028**; it authorizes purchases but does not schedule them. | [Q3 2026 Form 10-Q, Note 12—Subsequent Events, p. 20; Q3 2026 earnings call, prepared remarks, pp. 6–7; Q3 2026 Form 10-Q, Item 2—Repurchase of Shares, p. 44] |
| Market-structure event (index review / lock-up) | N | No dated index review, lock-up expiry, share-class change, or other market-structure event is disclosed in the frozen evidence. | [Frozen-generation manifest, source inventory; Q3 2026 Form 10-Q, cover page and Item 2, p. 44] |

## 2. Upstream Modules Available

| Module | Output present? (Y/N) | Catalyst it can feed |
|---|---|---|
| earnings | Y | FY2026 results are estimated for 23 February 2027; the result should test the $2.17–$2.27 Core-FFO and negative 5.1% to negative 3.6% same-store-NOI guidance ranges, while the vendor Adjusted-FFO line is not a proven Core-FFO comparison. [Earnings / 04_guidance-consensus.md, §§1A–3; Earnings / 05_beat-miss-setup.md, §§1–4] |
| balance-sheet-survival | Y | The first principal maturity is 30 June 2028, not the next 12 months; the future facility extension/replacement remains a financing event, with no committed replacement disclosed. [Balance-Sheet-Survival / 02_maturity-wall-and-refinancing.md, §§1, 4–5] |
| management-governance | Y | The Board's dividend-reset decision is due by its first 2027 meeting, but no actual meeting or proxy date is supplied; the governance module also identifies the absence of the annual proxy package. [Management-Governance / 01_management-and-track-record.md, §§3–5; Management-Governance / 05_board-and-shareholder-rights.md] |
| valuation | Y | The estimated FY2026 release can test whether management supplies a matched amenity/value-add capital, incremental-NOI and payback bridge; no separate strategic re-rating event is currently evidenced. [Valuation / 08_strategic-rerating.md, §§5–6] |
| business-model | Y | It supplies rate, apartment-supply, and policy sensitivities, but no dated policy or regulatory decision. [Business-Model / 10_external-dependency.md, §§1–3] |

## 3. Triage Verdict

**Partial.** The calendar has one confirmed dated capital-return event (the 31 December 2026 dividend) and a vendor-estimated FY2026 results date of 23 February 2027. The potentially material dividend-reset decision, dispositions, and 2027 guidance are tied to soft windows, while the first debt maturity is outside the next 12 months and no AGM, regulatory, policy, or market-structure date is supplied. The catalyst calendar can carry a small number of dated events, but much of the substantive read will remain conditional rather than date-proven.
