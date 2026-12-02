# Capital Structure & Leverage — NXRT

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts below are USD millions and reflect the latest supplied filing, Form 10-Q for the quarter ended 30 September 2026, unless stated otherwise. The relevant frozen-generation `numeric_reading_check` entries for the Q3 2026 Form 10-Q and the Financials workbook sheets have literal `warnings: []`; their stated scope is `repeated monetary separator patterns only; not semantic verification`, with LF-line/Unicode-column coordinates only if a warning exists. The corpus has no labelled extractor annotation for these sources. Thus there is no warning token, extract reference, or line/column span to carry forward; this limited empty check is not evidence that every number is accurate. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q and Financials workbook source/sheet `numeric_reading_check`]

## 1. Debt Stack

| Instrument | Amount | Entity (HoldCo/OpCo) | Secured? | Seniority | Collateral | Maturity | Rate (fixed/floating) | Source |
|---|---:|---|---|---|---|---|---|---|
| Fixed-rate mortgage — Residences at West Place | $33.817 | Operating-property subsidiary | Yes — mortgage; CIQ classifies it senior secured | Senior (CIQ) | Property-level mortgage collateral; the filing does not itemise it | 1 Oct 2028 | 4.24%, fixed | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–9; Capital IQ Financials workbook, Capital Structure Details, FY2025]
| Floating-rate mortgage portfolio, excluding Sedona | $1,469.425 | Operating-property subsidiaries | Yes — mortgage; CIQ classifies these loans senior secured | Senior (CIQ) | Property-level mortgage collateral; not individually itemised in the filing | Oct/Dec 2031 | 4.84% at 30 Sep 2026; 30-day average SOFR plus margin | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–9; Capital IQ Financials workbook, Capital Structure Details, FY2025]
| Floating-rate mortgage — Sedona at Lone Mountain | $40.287 | Operating-property subsidiary | Yes — mortgage; CIQ's FY2025 detail predates this January 2026 loan | Not disclosed in the Q3 filing; mortgage debt is non-recourse | Property-level mortgage collateral; not otherwise itemised | 1 Feb 2033 | 4.98% at 30 Sep 2026; 30-day average SOFR plus 1.23% | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–9; MD&A—Debt, Derivatives and Hedging Activity, p. 36]
| Credit facility (drawn revolver) | $79.145 | NexPoint Residential Trust Operating Partnership, L.P. (OP); guaranteed by NXRT | Yes | Senior (CIQ) | Security interest in equity-offering and other capital-event proceeds, plus equity pledges of OP subsidiaries owning mortgaged properties | 30 Jun 2028; one-year extension option subject to conditions | 6.16% at 30 Sep 2026; Term SOFR plus margin | [Q3 2026 Form 10-Q, Note 4—Debt, p. 10]
| Finance / capital leases | Not separately disclosed | Not disclosed | Not disclosed | Not disclosed | Not disclosed | Not disclosed | Not disclosed | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; no separately identified finance-lease line or note in the supplied filing]
| **Total gross debt — contractual principal** | **$1,622.674** | Mortgaged subsidiaries plus OP facility | **All principal is senior secured in CIQ; mortgages are non-recourse** | **Senior where disclosed** | **Mixed: property mortgages plus facility collateral described above** | **$112.962 in 2028; $1,509.712 thereafter** | **$1,588.857 floating (97.9%); $33.817 fixed (2.1%); company-reported weighted average 4.89%** | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10; Item 3, p. 42; Capital IQ Financials workbook, Capital Structure Summary, 3M Sep-2026]

The contractual-principal total ties as $1,543.529 of mortgages plus $79.145 of revolver principal. The balance-sheet carrying debt is lower, at $1,591.153: $1,513.336 mortgage carrying amount plus $77.817 facility carrying amount. The $31.521 difference is reconstructible as $31.733 of deferred financing costs ($30.405 mortgages + $1.328 facility), partly offset by a $0.212 favourable fair-value adjustment on the fixed mortgage; it is a measurement adjustment, not a separate debt instrument. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4—Debt, pp. 9–10]

The $1.589bn floating-principal exposure includes the revolver. Interest-rate caps apply to $1.5bn of floating mortgage debt at an 8.01% weighted-average SOFR cap, while swaps fix $192.5m at a 2.676% weighted-average rate. These are hedges, not debt reduction. [Q3 2026 Form 10-Q, Item 3, p. 42; Note 5—Derivative Financial Instruments, pp. 10–12]

## 2. Other Debt-Like Obligations

| Obligation | Amount | Treatment | Source |
|---|---:|---|---|
| Operating leases (US GAAP) | Not disclosed | The supplied Q3 filing has neither a separately identified operating-lease liability nor a lease note. This is not proof the balance is zero; it is not added to gross debt. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; supplied filing search]
| Pension / OPEB underfunding | Not proven from available data | Capital IQ's Pension/OPEB sheet says `No Data Available`; the supplied Q3 filing does not disclose a separate pension/OPEB obligation. It is not assumed to be zero. | [Capital IQ Financials workbook, Pension/OPEB sheet, latest export; Q3 2026 Form 10-Q]
| Preferred equity | $0.000 disclosed | The balance sheet shows no issued preferred stock. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1]

## 3. Cash & Liquid Assets

| Item | Amount | Restricted? | Source |
|---|---:|---|---|
| Cash & equivalents | $15.803 | No restriction disclosed for this caption | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1]
| Liquid short-term investments — trading asset securities | $4.597 | No restriction disclosed in the vendor workbook; used only in the labelled broad net-debt view | [Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026]
| Restricted cash (flag) | $38.845 | Yes — excluded from both strict and broad net debt. The filing specifically identifies about $0.2m as a captive-insurance reserve; the rest of the restriction composition is not established here. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 3—NexPoint Captive, p. 8]

The $118.855m of currently available revolver capacity is committed borrowing capacity, not cash or a liquid investment; it is therefore not netted against debt in this report. [Q3 2026 Form 10-Q, Note 4—Debt, p. 10]

## 4. Gross & Net Debt

| Metric | Value | Source |
|---|---:|---|
| Contractual-principal gross debt (debt-stack total) | $1,622.674 = $1,543.529 mortgages + $79.145 revolver | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10]
| Gross debt — carrying amount used for the §15 net-debt calculation | $1,591.153 = $1,513.336 mortgages + $77.817 credit facility | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4—Debt, pp. 9–10]
| − Cash & equivalents | $(15.803) | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1]
| **Net debt (strict, §15; canonical downstream basis)** | **$1,575.350 = $1,591.153 − $15.803** | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1]
| − Liquid short-term investments — trading securities | $(4.597) | [Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026]
| **Net debt (broad, incl. trading securities)** | **$1,570.753 = $1,591.153 − $15.803 − $4.597** | [Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026]

The deterministic CIQ sidecar reports `net_debt_m` as present at $1,570.8m, sourced to the Capital IQ Balance Sheet `Net Debt` field. That reconciles to the broad basis above within rounding ($1,570.753m) because it nets the $4.597m trading-security balance. It is not substituted for the $1,575.350m strict basis, which is the downstream canonical figure. [Frozen `ciq_facts.json`, `net_debt_m`, status `present`; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026]

## 5. Leverage Ratios

EBITDA means earnings before interest, tax, depreciation and amortisation — a measure of operating earnings before financing costs, not cash flow. GAAP financial statements do not present EBITDA and no company-adjusted EBITDA is disclosed in the frozen pool. The “reported EBITDA” column therefore uses $122.099m of actual-quarter TTM Capital IQ standard EBITDA (Q4 2025 through Q3 2026), not a management-reported or management-adjusted measure. The sidecar's authoritative workbook read is $122.6m (`ltm_ebitda_m`, status `present`; underlying Income Statement LTM value $122.615m), a $0.516m difference from the actual-quarter sum; both are vendor readings and are not blended. [Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows, Q4 2025–Q3 2026; Capital IQ Financials workbook, Income Statement sheet, LTM Sep-2026; Frozen `ciq_facts.json`, `ltm_ebitda_m`]

| Ratio | On Reported EBITDA | On Adjusted EBITDA | Source |
|---|---:|---:|---|
| Gross carrying debt / EBITDA | 13.03x = $1,591.153 / $122.099 | Not assessable — adjusted EBITDA not disclosed | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows]
| Contractual-principal gross debt / EBITDA | 13.29x = $1,622.674 / $122.099 | Not assessable — adjusted EBITDA not disclosed | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10; Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows]
| Net debt / EBITDA — strict, canonical §15 basis | 12.90x = $1,575.350 / $122.099 | Not assessable — adjusted EBITDA not disclosed | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows]
| Net debt / EBITDA — broad, includes trading securities | 12.86x = $1,570.753 / $122.099 | Not assessable — adjusted EBITDA not disclosed | [Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026; Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows]
| Debt / capital | 87.43% = $1,591.153 / $1,820.018 carrying debt + common equity + redeemable OP noncontrolling interest | n/a | [Capital IQ Financials workbook, Capital Structure Summary sheet, 3M Sep-2026]
| Debt / equity | 6.95x = $1,591.153 / $228.865 total equity, including $4.724 redeemable OP noncontrolling interest | n/a | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1]
| Net debt / normalised EBITDA — strict, cyclical cross-check | 12.55x = $1,575.350 / $125.558 | Not assessable — adjusted EBITDA not disclosed | [Capital IQ Financials workbook, Income Statement sheet, FY2021–FY2025 EBITDA]

NXRT is cyclical under the business-model read, so latest EBITDA is not treated as a sufficient cycle anchor. The $125.558m normalised amount is the simple FY2021–FY2025 annual Capital IQ EBITDA mean: ($105.086m + $129.217m + $140.643m + $128.637m + $124.205m) / 5. Latest $122.099m is below that mean and below the FY2023 $140.643m high, while Q3 same-store NOI fell 8.2%; the normalised ratio is included as a cross-check, not as a forecast. [Capital IQ Financials workbook, Income Statement sheet, FY2021–FY2025; Q3 2026 Form 10-Q, MD&A—same-store results, pp. 28–31; Business Quality, Section 1]

## 6. Leverage Trend

| Metric | FY2023 | FY2024 | FY2025 | Latest: 30 Sep 2026 / TTM | Direction |
|---|---:|---:|---:|---:|---|
| Net debt — strict carrying-debt §15 basis | $1,552.707 | $1,440.502 | $1,544.283 | $1,575.350 | Rising since FY2024 |
| Net debt / standard EBITDA | 11.04x | 11.20x | 12.43x | 12.90x | Rising since FY2023 |

Strict net debt rose $134.848m from FY2024 to 30 September 2026. The arithmetic is $127.503m more carrying debt ($1,591.153m less $1,463.650m) plus a $7.345m fall in cash ($15.803m versus $23.148m); net leverage rose 1.70x because the debt increase coincided with lower standard EBITDA ($122.099m versus $128.637m). [Capital IQ Financials workbook, Balance Sheet and Income Statement sheets, FY2023–FY2025 and 30 Sep 2026; Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1]

The filed events consistent with the rise are a $90.0m initial revolver draw in December 2025, a $33.0m February 2026 repayment, a $22.1m June 2026 draw, and a $40.287m January 2026 Sedona mortgage. The filing does not provide a complete FY2024-to-Q3 2026 debt-flow bridge, so these events are not presented as a full causal attribution. [Q3 2026 Form 10-Q, Note 4—Debt, p. 10; MD&A—Debt, Derivatives and Hedging Activity, p. 36]

## 6A. HoldCo / OpCo & Structural Subordination (if applicable)

| Item | Evidence | Why It Matters |
|---|---|---|
| Where debt sits | Mortgage principal of $1,543.529m is at operating-property subsidiaries and is non-recourse. The $79.145m facility was entered into through the OP and is guaranteed by NXRT. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10] | Property lenders have property-level claims; the OP facility has recourse to the stated company guarantee and collateral. This is a different creditor claim from a simple unsecured parent note. |
| Upstreaming constraints | Dividend or other cash-upstream restrictions from property subsidiaries to the OP/NXRT are not disclosed in the data pool. The limited relationship graph names the OP as the anchor and JPM as a third-party creditor, but covers recently disclosed relationships only. [Frozen `relationships.json`, scope notes and JPM creditor edge — tier-5 vendor export; Q3 2026 Form 10-Q, Note 4—Debt, p. 10] | The ability to service parent/OP obligations from property cash flows is therefore not assessable from the supplied evidence. |
| Material restricted / trapped cash | Restricted cash is $38.845m and is excluded from canonical net debt; about $0.2m is specifically a captive-insurance reserve. Whether the balance is otherwise available for debt service is not disclosed. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 3—NexPoint Captive, p. 8] | Treating this cash as freely deployable would understate net debt and could overstate debt-service flexibility. |

Cross-default, change-of-control puts, and rating-linked pricing steps are not disclosed in the data pool. The mortgage agreements have customary payment, covenant, other-security-instrument, and insolvency default provisions; the credit facility has customary covenants and default remedies, but the supplied filing does not state the requested detailed trigger terms. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10]

## 7. Leverage Anchor Summary (canonical numbers for downstream agents)

- **Gross debt:** $1,622.674m contractual principal = $1,543.529m mortgages + $79.145m revolver. The related balance-sheet carrying debt is $1,591.153m after disclosed financing-cost and fair-value adjustments; use the latter only where a carrying-basis calculation is explicitly stated. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10]
- **Canonical net debt:** **$1,575.350m, strict §15 basis** = $1,591.153m carrying debt − $15.803m cash and equivalents. This is the one net-debt figure downstream agents should use. The **broad** figure is $1,570.753m after additionally netting $4.597m trading securities; it must retain the `broad` label. Restricted cash of $38.845m is not netted. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026]
- **Cash and liquid investments:** $15.803m cash and equivalents; $4.597m trading securities; $38.845m restricted cash excluded from net debt. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep 2026]
- **EBITDA base:** $122.099m standard TTM Capital IQ EBITDA from actual quarters, not company-reported GAAP EBITDA and not management-adjusted EBITDA. No adjusted EBITDA is disclosed. The cyclical cross-check is $125.558m, the FY2021–FY2025 annual vendor average; latest EBITDA is below this average, not a peak. [Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows; Capital IQ Financials workbook, Income Statement sheet, FY2021–FY2025]
- **Net debt / EBITDA:** **12.90x** on the canonical strict basis and $122.099m standard TTM EBITDA; **12.55x** on the same strict basis and the $125.558m normalised cross-check. Net debt / adjusted EBITDA is **Not assessable** because adjusted EBITDA is not disclosed. [Calculations from the cited debt, cash, and EBITDA inputs]
- **Reporting currency:** USD; US GAAP.

The anchor retains two caveats: the supplied evidence lacks the FY2025 10-K and does not separately disclose lease liabilities, pension/OPEB balances, or property-to-OP cash-upstream restrictions. These are data gaps, not zero balances or adverse findings.
