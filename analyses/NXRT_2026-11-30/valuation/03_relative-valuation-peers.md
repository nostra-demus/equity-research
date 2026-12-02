# Relative Valuation — Peers — NXRT

NXRT is a U.S. GAAP, USD-denominated multifamily REIT. The valid relative lens is price-to-funds-from-operations (P/FFO), not EV/EBITDA or P/E: real-estate depreciation makes those operating-company measures unsuitable as the headline for a REIT. The decision line is NXRT common stock on the NYSE at $15.53; the pool verifies the price but does not print its quote date. [Valuation 01 Price & Capital Structure, §§1 and 7; Valuation Module Rules, Business-Type Method Map]

## 1. Peer Set

| Peer | Ticker | Why Comparable | Source of Inclusion |
|---|---|---|---|
| Mid-America Apartment Communities | NYSE: MAA | Large owner/operator/developer of apartments across the Southeast and Southwest, overlapping NXRT's broad Sunbelt focus. It is much larger, so it is a quality-and-scale anchor rather than a size match. | [Business-model Competitive Map, §2; CIQ Competitors export, retrieved 2026-11-30 — vendor export] |
| Independence Realty Trust | NYSE: IRT | Non-gateway, value-add multifamily REIT. This is the closest named strategic comparator, though property-level market overlap is not proven. | [Business-model Competitive Map, §2; CIQ Competitors export, retrieved 2026-11-30 — vendor export] |
| Camden Property Trust | NYSE: CPT | Named U.S. multifamily owner/operator; a broader apartment-category comparator with substantially greater scale. | [Business-model Competitive Map, §2; CIQ Competitors export, retrieved 2026-11-30 — vendor export] |

The set comes from `business-model/08_competitive-map.md`, not from a complete public-comps screen. No private peer is included because the frozen evidence does not name one with a comparable public valuation. The Capital IQ competitor extract covers recently disclosed competitors only and contains no peer prices, FFO, NAV or multiples; public web data therefore fills this gap and is unverified. [Valuation Data Triage, §§3, 5 and 6A]

## 2. Peer Multiples & Operating Stats

P/FFO is the main measure: it relates the equity price to funds from operations, a REIT cash-earnings proxy that adds back property depreciation. The public screen labels the measure only as `P/FFO`; its dashboard calls the sector statistic “Fwd FFO.” The selected peers' levels are broadly consistent with their FY2026 Core FFO guidance, but the screen does not publish a full definition. Treat its period and Core-FFO mapping as an inference, not a confirmed vendor definition.

| Company | P/FFO | P/NAV | FY2026 Core FFO / Share | Latest operating statistic | Net Debt / EBITDA | Dividend Yield | Data As-of |
|---|---:|---:|---:|---|---:|---:|---|
| NXRT | 6.8x | 0.43x* | $2.17–$2.27; $2.22 midpoint | Q3 same-store NOI margin 57.5%, down 469bp YoY | 12.85x strict | 13.65%** | P/FFO/yield: Web, Hoya Capital, 2026-11-27, unverified; operating and leverage: Q3 2026 filing/call |
| MAA | 13.8x | Not available | $8.43–$8.55; $8.49 midpoint | Q3 NOI margin 60.3% | Not comparable from current sourced data | 5.20% | P/FFO/yield: Web, Hoya Capital, 2026-11-27, unverified; Core FFO: Web, MAA FY2026 guidance filed with SEC, 2026-10-28, unverified |
| IRT | 13.1x | Not available | $1.13–$1.15; $1.14 midpoint | Q3 same-store NOI growth +1.6%; reported NOI margin 62.6% | 6.2x, company adjusted-EBITDA definition | 4.54% | P/FFO/yield: Web, Hoya Capital, 2026-11-27, unverified; company metrics: Web, IRT Q3 2026 results / call, 2026-11-02/03, unverified |
| CPT | 14.7x | Not available | $6.73–$6.77; $6.75 midpoint | Q3 reported NOI margin 63.1% | Not comparable from current sourced data | 4.27% | P/FFO/yield: Web, Hoya Capital, 2026-11-27, unverified; Core FFO: Web, CPT Q3 2026 results, 2026-11-05, unverified |
| **Peer median** | **13.8x** | **Not assessable** | **$6.75 is not a meaningful cross-company median** | **62.6% NOI margin is directional only** | **Not assessable** | **4.54%** | Calculated from the three public screen rows; operating measures have different company-defined scope |

\* NXRT P/NAV is $15.53 / $35.86 consensus NAV per share = 0.43x, or a 56.7% discount to that analyst NAV. It is not a peer-median comparison: peer P/NAV inputs and the underlying property/cap-rate builds are unavailable. [Capital IQ Estimates export, Consensus — NAV/Share; Valuation 01 Price & Capital Structure, §1]

\** $0.53 declared for Q4 2026 annualised four times divided by $15.53. This is a forward-declared annualisation, not four declared dividends; the record date is 15 December 2026 and the ex-date is not in the pool. [Valuation 01 Price & Capital Structure, §6A]

The NOI margins are not interchangeable with gross margin or EBIT, and their company-defined property pools differ. They show direction only. NXRT's 12.85x strict net debt/standard-EBITDA ratio uses $1,575.350m strict net debt and the deterministic CIQ `ltm_ebitda_m` present read of $122.6m; it is much higher than Hoya's 4.5x apartment-sector figure, but ratio definitions are not confirmed as identical. [Valuation 01 Price & Capital Structure, §5; Frozen `ciq_facts.json`, `ltm_ebitda_m`: $122.6m, source ref `CIQ Financials→Income Statement 'EBITDA' [LTM 12 months Sep-30-2026]`; Web: Hoya Capital, 2026-11-27, unverified]

## 3. Premium / Discount to Peer Median

| Multiple / yield | Company | Peer Median | Premium / (Discount) |
|---|---:|---:|---:|
| P/FFO screen | 6.8x | 13.8x | **(50.7%) discount** = (6.8 − 13.8) / 13.8 |
| Dividend yield | 13.65% | 4.54% | **Higher yield = discount:** 9.11 percentage points above the median; the raw relative yield is +200.7%, but it is not used as a value multiple because NXRT's annualisation is only one declared quarter. |
| P/NAV | 0.43x | Not assessable | No selected-peer NAV/share data; do not infer a premium or discount. |

The P/FFO screen is basis-checked against NXRT's management guidance: $15.53 divided by the $2.22 FY2026 Core FFO midpoint is 7.0x, close to Hoya's 6.8x snapshot. This supports using management Core FFO, rather than the unbridged Capital IQ “Adjusted FFO” measure, in the value bridge. The 0.2x difference is timing and/or definition uncertainty, not evidence that the figures are interchangeable. [Valuation 01 Price & Capital Structure, §1; Earnings Guidance & Consensus, §§2–3; Web: Hoya Capital, 2026-11-27, unverified]

**Is the gap typical or unusual?** Not assessable for NXRT's own three-year relative gap: the frozen pool has no peer-multiple history. That is distinct from its own absolute trading history, which is outside this specialist's remit. [Valuation Data Triage, §6A]

## 4. Is the Gap Warranted?

**Conclusion: discount is too deep (relative upside), but confidence is low.** A material discount is warranted: NXRT has no proven moat, a 43/100 business-quality score, strict net debt / EBITDA of 12.85x, and current property pressure—Q3 same-store NOI margin fell 469bp, while Core FFO per diluted share fell 26% year on year to $0.52. [Business Quality, §2; Moat, §§2 and 5; Valuation 01 Price & Capital Structure, §5; Earnings Margin Drivers, §3]

The P/FFO denominator already captures current earnings weakness, so the peer-multiple haircut below is **not** for NXRT's lower NOI margin. It is a judgmental charge for debt/refinancing sensitivity, uncertain FFO durability, smaller scale and the absence of a proven moat—risks not mechanically contained in one year's Core FFO. At 9.5x, NXRT would still be below every selected peer's 13.1x–14.7x public-screen range, leaving the observed 6.8x price/FFO a further 2.7x below the warranted value judgment. [Business-model External Dependency Check, §§1 and 3; Business-model Moat, §§2–5; Web: Hoya Capital, 2026-11-27, unverified]

The contrary evidence matters: $1.5bn of mortgage debt was floating at September 30, with only $192.5m swapped fixed; the company identifies both local multifamily supply and interest rates as high dependencies. A 31.2% multiple haircut is therefore a judgment, not an empirical relation or a margin-ratio formula. [Business-model External Dependency Check, §§1–2]

## 5. Implied Value from Peer Multiples

Management's FY2026 Core FFO midpoint is $2.22 per diluted share. Applying the peer median directly gives $30.64; applying the warranted 9.5x P/FFO gives the base-case peer value of **$21.09 per share**. Both are FY2026 Core-FFO × P/FFO calculations, so the metric and multiple have the same forward-year basis. [Earnings Guidance & Consensus, §2; Web: Hoya Capital, 2026-11-27, unverified]

| Multiple | Applied Peer Multiple | Implied EV or Equity | Implied Price/Share | vs Current Price |
|---|---:|---:|---:|---:|
| P/FFO — direct peer-median sensitivity | 13.8x | Equity $812.8m* | $30.64 = 13.8 × $2.22 | +97.3% |
| **P/FFO — warranted base case** | **9.5x** | **Equity $559.5m*** | **$21.09 = 9.5 × $2.22** | **+35.8%** |

\* Equity is the per-share value multiplied by the 26.529520m fully diluted anchor share count. The company presents Core FFO on its own diluted-share basis, whose exact denominator is not supplied, so the per-share calculation is primary and the equity total is illustrative. [Valuation 01 Price & Capital Structure, §§2 and 7]

**Base-case implied value:** **$21.09 per NXRT share** on 9.5x FY2026 Core FFO. **Dispersion:** only one valid peer multiple exists, so a cross-multiple range is **not assessable**. The $21.09–$30.64 interval is a disclosed quality-adjustment sensitivity within P/FFO, not independent-method dispersion. Peer P/NAV is missing; no P/NAV value is fabricated.

**Quality-adjustment ledger**

| Multiple adjusted | Peer median | Adjusted to | Gap already in the denominator? | What the extra adjustment pays for | How it was sized |
|---|---:|---:|---|---|---|
| P/FFO | 13.8x | 9.5x | **Yes — current Core FFO already reflects current property margins and interest cost.** | Durability and risk beyond one-year FFO: 12.85x strict net debt/EBITDA, substantial floating-rate exposure, no proven moat, and weak current NOI/occupancy. It does **not** pay for lower margin. | 31.2% judgmental reduction, 13.8x to 9.5x; not derived from any margin ratio. It keeps the warranted multiple below all selected peers (13.1x–14.7x). [Valuation 01 Price & Capital Structure, §5; Business-model Moat, §5; Business-model External Dependency Check, §§1–3] |

P/NAV is a useful REIT cross-check but cannot be used here as a peer-implied price. NXRT's 0.43x price-to-consensus-NAV is well below the Hoya apartment-sector 18.7% average discount to NAV, but the sector screen is not the selected peer set and the consensus NAV definitions are not available. This is context, not corroboration. [Capital IQ Estimates export, Consensus — NAV/Share; Web: Hoya Capital, 2026-11-27, unverified]

## 6. Sector Cycle Reality Test

The selected-peer P/FFO median was 13.75x in Nareit's 29 September 2023 REITWatch table (MAA 13.92x, IRT 12.24x, CPT 13.75x) and is 13.8x in the 27 November 2026 public screen: a 0.4% increase, far below the roughly 25% trigger. Definitions and providers differ, so this is only a directional cross-check, but it does **not** support a cycle-elevated or cycle-depressed flag. [Web: Nareit REITWatch, Sep-2023 PDF, Apartments table, unverified; Web: Hoya Capital, 2026-11-27, unverified]

## 7. Relative Read

NXRT's 6.8x P/FFO screen is 50.7% below the 13.8x median of its three named apartment-REIT peers. High leverage, floating-rate exposure, weak same-store property results and no proven moat justify a material part of that difference; a judgmental 9.5x multiple still implies **$21.09 per share**, with the unadjusted peer-parity sensitivity at $30.64. The P/FFO peer anchor does not appear cycle-inflated on the available 2023-to-2026 comparison, but this is a one-multiple, web-sourced result and cannot replace the separate NAV and dividend-discount work.

**Data-quality and reading-check note:** The frozen peer export names the peers but supplies no peer valuation data, so the Valuation Data Triage's **no peer-data cap applies: overall usefulness maximum 70**. For the relevant frozen sources—Capital IQ Financials `Key Stats`, Capital IQ Estimates `Consensus`, and the Capital IQ `Competitors` export—the exact generation-manifest `numeric_reading_check` records `warnings: []`; the check's literal scope is `repeated monetary separator patterns only; not semantic verification`, and its coordinates are `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has no labelled extractor annotation for those extracts. There is no warning token, source/extract reference, or LF-line/column span to carry forward; an empty limited-scope check is not proof of numerical accuracy. [Frozen generation `manifest.json`, named source/sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extractor annotations]

Partial data: no pool peer-comps valuation dataset; public-screen P/FFO is web-sourced and peer P/NAV is unavailable — overall usefulness maximum 70 applies.
