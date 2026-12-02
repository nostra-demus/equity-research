# Revenue Drivers — NXRT

NXRT is a U.S. GAAP, USD-reporting multifamily REIT with a 31 December fiscal year. Unless stated otherwise, amounts are USD millions and the latest reported operating period is Q3 2026 ended 30 September 2026.

## 1. Segment Decomposition Status

Single-segment business (>85% from one segment) — consolidated analysis. NXRT identifies one operating and reportable segment. The business-model segment map records all FY2025 revenue in Residential REIT; the deterministic CIQ sidecar confirms `segments_revenue` as present at “REIT - Residential 252 (100%) of Total 252.” This vendor read is consistent with the primary Q3 2026 filing’s one-segment disclosure, but the filing is the source for the segment conclusion. [Q3 2026 Form 10-Q, Note 11 — Segment Reporting; CIQ Financials → Segments, Revenues, FY2025 — Tier-5 vendor workbook; `ciq_facts.json`, `segments_revenue`]

The REIT overlay is partly complete. Occupancy, same-store NOI, FFO/AFFO and dividend coverage are available; Q3 same-store occupancy was 92.9%, same-store NOI fell 8.2% year on year, and AFFO coverage was 1.19x. The supplied evidence does not disclose weighted-average lease expiry (WALE) or loan-to-value (LTV) on a matched basis. The next source check is the missing FY2025 Form 10-K’s property and debt disclosures; do not substitute an unmatched proxy. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–28; MD&A — FFO, Core FFO and AFFO, p. 33; Q3 2026 Form 10-Q, MD&A — Inflation, p. 40; frozen-pool inventory]

**Reading-check status.** The exact-generation manifest gives the Q3 2026 Form 10-Q, Q3 2026 earnings-call transcript, and the relevant CIQ Financials/Estimates sheets `numeric_reading_check` version 1 with literal `warnings: []`. Its stated scope is `repeated monetary separator patterns only; not semantic verification`; coordinates, if warnings existed, would be `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled extractor annotation for these sources. There is therefore no warning token or LF-line/column span to carry forward, but the empty check is not proof that every number is correct. [Frozen generation `manifest.json`, relevant source and sheet entries; frozen generation `corpus.txt`]

## 2. Revenue Driver Tree

| Business Type | Revenue Formula |
|---|---|
| REIT / apartment landlord | Available apartment units × occupied-unit rate × average effective monthly rent × months + resident-paid amenity and other property fees + interest and other income |

Company-specific formula: **consolidated revenue = multifamily rental income, principally units × occupancy × effective rent, plus tenant utility/amenity/other fees and other income.** This is an inference from the disclosed components, not a company-reported algebraic formula. Rental income is primarily from multifamily properties; leases are generally one year or less, while other income includes tenant fees, internet income and interest on the Waterford Loan. [Q3 2026 Form 10-Q, MD&A — Components of Our Revenues and Expenses, p. 21]

The short lease duration makes occupancy, market rent and concessions the core recurring drivers. FFO and AFFO are REIT cash-flow measures after property operations; they are required REIT KPIs but not revenue lines. Management’s 5.5%–6.0% cap-rate range is a valuation input, not a revenue driver. [Q3 2026 Form 10-Q, MD&A — Components of Our Revenues and Expenses, p. 21; Q3 2026 Form 10-Q, MD&A — FFO, Core FFO and AFFO, pp. 31–33; Q3 2026 earnings call, prepared remarks, p. 6]

## 3. Market / Share / Price / Mix Split

| Driver Bucket | Current Direction | Evidence | Importance /100 |
|---|---|---|---:|
| End-market demand | Deteriorating in realised Q3 operations; possible Q4 stabilisation is not yet reported | Q3 same-store occupancy was 92.9%, down 70bp year on year; management described September price cuts and higher concessions after turnover weakened. Its third-party market data showed 3,650 units absorbed against 3,234 deliveries in Q3, but also roughly twice the normal number of national units in lease-up. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 28; Q3 2026 earnings call, prepared remarks, pp. 6–7] | 95 |
| Company market share | Unknown | NXRT does not disclose resident, unit or revenue market share. Its 92.9% physical occupancy was below the 94.3% submarket figure cited from RealPage, but occupancy is not market share and cannot separate company execution from market demand. [Q3 2026 earnings call, prepared remarks, p. 7] | 35 |
| Price / realisation | Deteriorating | Same-store effective monthly rent was $1,487, down 0.7% year on year. September new-lease trade-outs were −6.0%, and Q3 concessions were $0.634m, up 74% year on year. The consolidated filing nevertheless attributes a $1.0m Q3 rental-income uplift to market rent before a $0.7m vacancy-loss offset. [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22; Q3 2026 earnings call, prepared remarks, pp. 4, 6–7] | 95 |
| Product / customer / geography mix | Mixed; contribution to consolidated growth not proven | Existing non-same-store properties generated $1.397m of Q3 property-pool revenue, but that property-pool subtotal is not the same scope as $64.468m consolidated revenue. The filing does not disclose a property-market revenue mix that can be bridged to consolidated growth. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–28; Consolidated Statements of Operations, p. 2] | 40 |
| FX translation | Not relevant from available data | The portfolio is concentrated in the U.S. Southeast and Southwest; no foreign-currency revenue driver is disclosed. [Q3 2026 Form 10-Q, Note 1 — Organization and Description of Business] | 0 |
| M&A / divestitures | Acquisition-led increase after the reporting date; not organic demand | There were no real-estate acquisitions in the nine months to 30 September 2026. Management reported acquiring 228-unit Midtown Crossing on 2 October 2026; it may add revenue after Q3, but it is not a Q3 organic-demand result. [Q3 2026 Form 10-Q, Note 3 — Real Estate Investments; Q3 2026 earnings call, prepared remarks, p. 5] | 35 |

**Cycle position — trough / late downcycle, not a normalised run-rate.** Realised Q3 same-store rent and occupancy were both lower year on year, while vacancy and concessions reduced rental income. The call reports that deliveries have fallen from the 2024 peak and absorption exceeded Q3 deliveries, but the remaining lease-up stock and concessioning mean that recovery is not yet demonstrated in reported revenue. This agrees with the external-dependency read that local multifamily supply and demand are a high dependency. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 28; Q3 2026 earnings call, prepared remarks, pp. 6–7; `analyses/NXRT_2026-11-30/business-model/10_external-dependency.md`, Consumer / local apartment cycle and new supply]

## 4. Revenue Driver Table (consolidated)

| Driver | Current Level | Direction (Improving / Stable / Deteriorating / Unknown) | Magnitude (High / Mid / Low) | Evidence |
|---|---|---|---|---|
| Occupancy / vacancy loss | Same-store occupancy 92.9%, down 70bp year on year; the filing attributes $0.7m of Q3 rental-income pressure to higher vacancy loss | Deteriorating | High | [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22; MD&A — Q3 Same Store Results, p. 28] |
| Effective rent, new-lease pricing and concessions | Same-store effective monthly rent $1,487, down 0.7%; September new-lease trade-outs −6.0%; Q3 concessions $0.634m, +74% year on year | Deteriorating | High | [Q3 2026 earnings call, prepared remarks, pp. 4, 6–7] |
| Market rent | $1.0m of Q3 consolidated rental-income improvement before vacancy loss; this is not enough to offset current effective-rent pressure | Mixed | High | [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22] |
| Local supply and renter demand | Management reported Q3 submarket absorption of 3,650 units versus 3,234 deliveries; it also reported about 1.2m U.S. units in lease-up, about twice normal | Mixed | High | [Q3 2026 earnings call, prepared remarks, p. 7] |
| Resident amenity / internet income | Consolidated other income rose $1.138m to $3.068m; the filing identifies $0.4m more internet income and $0.5m more interest income. Management said the amenity-services platform produced about $0.4m of Q3 operating profit, but that is call commentary rather than a filed revenue split. | Improving | Low | [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; MD&A — Results of Operations, p. 22; Q3 2026 earnings call, prepared remarks, pp. 4–5, Q&A p. 9] |
| Property base / acquisitions | Existing non-same-store property-pool revenue was $1.397m in Q3. Midtown Crossing, a 228-unit asset, was acquired after quarter-end on 2 October. | Improving, acquisition-led | Mid | [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–28; Q3 2026 earnings call, prepared remarks, p. 5] |

Management’s 94.6% leased figure is a favourable leading indicator, but it is not a reported physical-occupancy result and does not overturn the 92.9% Q3 realised occupancy or the 0.7% effective-rent decline. The same call assumes average Q4 financial occupancy of 92.8% and concessions of 1.9% of gross potential rent; that is guidance, not evidence of recovery. [Q3 2026 earnings call, prepared remarks, pp. 6–7]

## 5. Revenue Drivers By Segment (if applicable)

Not applicable beyond the consolidated table: NXRT has one reportable residential-REIT segment. Same-store and non-same-store pools are property-comparison sets, not reportable segments; the filing does not disclose a market-level revenue P&L that permits a reliable segment bridge. [Q3 2026 Form 10-Q, Note 11 — Segment Reporting; MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–28]

## 6. Revenue Growth Decomposition

The primary filing reports Q3 2026 revenue of $64.468m versus $62.829m in Q3 2025: **+$1.639m, or +2.61%**. The upstream vendor series shows $64.500m and 2.66% growth; the $0.032m difference is a rounded vendor presentation, so this bridge uses the primary filing rather than blending the two sources. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter rows — Tier-5 vendor workbook]

| Component | Contribution to Growth (pp) | Evidence |
|---|---:|---|
| Volume — vacancy loss | (1.11) | The filing says higher vacancy loss offset $0.7m of market-rent growth. $0.700m ÷ $62.829m prior-year consolidated revenue = −1.11pp. [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22] |
| Price — market rent | 1.59 | The filing attributes $1.0m of Q3 rental-income improvement to market rent. $1.000m ÷ $62.829m = +1.59pp. [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22] |
| Mix | Not separately disclosed | Property-pool same-store/non-same-store data have a different scope from consolidated revenue; a mix contribution is not proven. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–28; Consolidated Statements of Operations, p. 2] |
| FX | Not applicable | No foreign-currency revenue is disclosed. [Q3 2026 Form 10-Q, Note 1 — Organization and Description of Business] |
| Acquisitions / divestitures | Not separately disclosed | No bridge is supplied from property-pool non-same-store revenue to consolidated revenue; no pp contribution is assigned. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–28] |
| Other income | 1.81 | Other income was $3.068m ($64.468m total revenue less $61.400m rental income) versus $1.930m ($62.829m less $60.899m), a $1.138m increase. $1.138m ÷ $62.829m = +1.81pp. The filing identifies $0.4m more internet income and $0.5m more interest income, but does not allocate the entire increase. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; MD&A — Results of Operations, p. 22] |
| Other — unallocated rental-income residual | 0.32 | Derived residual: reported rental-income increase $0.501m less disclosed approximate net market-rent/vacancy effect ($1.0m − $0.7m) = $0.201m; $0.201m ÷ $62.829m = +0.32pp. It is not an established economic driver. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; MD&A — Results of Operations, p. 22] |
| **Total revenue growth** | **2.61** | **$1.639m ÷ $62.829m = +2.61%.** [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2] |

## 6a. Decomposition Attribution and Residual (MODULE_RULES "Driver Attribution" / §15)

Volume — vacancy loss: **−$0.700m ÷ $62.829m Q3 2025 consolidated revenue = −1.11pp**. The numerator and denominator are both the filing’s consolidated Q3 revenue bridge; the basis matches. [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22; Consolidated Statements of Operations, p. 2]

Price — market rent: **+$1.000m ÷ $62.829m Q3 2025 consolidated revenue = +1.59pp**. The basis matches. The source calls the dollar drivers approximate, so this is not a precision claim beyond the shown rounding. [Q3 2026 Form 10-Q, MD&A — Results of Operations, p. 22; Consolidated Statements of Operations, p. 2]

Other income: **($3.068m − $1.930m) ÷ $62.829m = +1.81pp**. This is derived directly from reported revenue lines on the same consolidated-quarter basis; no volume or price ratio is applied. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2]

Unallocated rental-income residual: **[($61.400m − $60.899m) − ($1.000m − $0.700m)] ÷ $62.829m = +0.32pp**. The basis matches, but the residual is not assigned to mix, acquisitions or another driver because management did not disclose it; the approximate stated drivers and rounding prevent that conclusion. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; MD&A — Results of Operations, p. 22]

Reconciliation: **+1.59pp − 1.11pp + 1.81pp = +2.29pp explained; +0.32pp residual; total +2.61pp.** The largest disclosed net component is other income, not a demonstrated improvement in recurring apartment demand. Market rent and vacancy together net only about +0.48pp before the unallocated rental residual.

RF-EARN-001: revenue decomposition reconciled — explained 2.29pp, residual 0.32pp, total 2.61pp

## 7. The Single Biggest Revenue Driver

**Occupied rental revenue — occupancy combined with effective rent and concessions — is the single biggest forward driver, and its latest reported direction is deteriorating.** Rental income was $61.400m, or 95.2% of Q3 consolidated revenue ($61.400m ÷ $64.468m); Q3 same-store occupancy fell 70bp and effective rent fell 0.7% year on year, while management used lower pricing and concessions to regain occupancy. **Forward sensitivity hypothesis, not proof of realised historical contribution:** holding available units and ancillary income constant, a 10% move in rental income would move Q3 consolidated revenue by about $6.140m, or 9.53% ($6.140m ÷ $64.468m). This is a one-for-one revenue bound, not a forecast and not a claim that occupancy itself will move 10%. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 28; Q3 2026 earnings call, prepared remarks, pp. 6–7]

Actual contribution evidence — market rent: **disclosed**; the Q3 filing attributes approximately +$1.0m of rental-income movement to market rent on the same consolidated-quarter bridge. Actual contribution evidence — vacancy loss: **disclosed**; the same bridge attributes approximately −$0.7m to vacancy loss. Actual contribution evidence — other income: **disclosed**; reported other income increased $1.138m, with $0.4m internet and $0.5m interest identified but the remaining amount not allocated. Actual contribution evidence — unallocated rental residual: **derived**; +$0.201m on the matched Q3 bridge, but its economic cause is unknown. Therefore, the evidence does **not** establish that occupied rental revenue was the largest net contributor to Q3’s reported consolidated growth; other income was larger at +1.81pp. It establishes occupied rental revenue as the main forward sensitivity because rental income is 95.2% of total revenue and short leases reset quickly. [Q3 2026 Form 10-Q, Consolidated Statements of Operations, p. 2; MD&A — Results of Operations, p. 22]

The recovery case needs a later filing to prove it: management reported 94.6% leased and improving conversion, but its Q4 average-financial-occupancy assumption is only 92.8%, with 1.9% concessions as a share of gross potential rent. Until a reported quarter shows better occupancy and effective rent without heavier concessions, the current revenue direction remains deterioration rather than recovery. [Q3 2026 earnings call, prepared remarks, pp. 6–7]
