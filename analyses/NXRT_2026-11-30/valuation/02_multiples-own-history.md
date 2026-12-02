# Multiples — Own History — NXRT

## 1. Current Multiples

NXRT is a U.S. GAAP, USD-reporting multifamily REIT. The decision line is **NXRT · NYSE · USD**. I use the `01_price-and-capital-structure` anchor verbatim: $15.53 price, $396.789m market capitalization, $1,976.863m EV, and 26.529520m fully diluted shares for any future per-share fair-value bridge. EV/EBITDA and P/E are not used as headline REIT methods; P/E is not meaningful because FY2026 GAAP EPS consensus is a $(1.69) loss. [Price & Capital Structure — NXRT, §7 Anchor Block; Capital IQ Estimates export, `Consensus` — FY2026 EPS]

The price is pool-verified but its quote date is not printed. The deterministic CIQ facts sidecar labels `current_price` as `missing` only because the pool lacks a CIQ comps export; its absence does not override the direct $15.53 read in the supplied Key Stats and Consensus sheets. [Frozen `ciq_facts.json`, `current_price`; Capital IQ Financials export, `Key Stats` — Current Capitalization; Capital IQ Estimates export, `Consensus` — Market Summary]

The relevant frozen-generation `numeric_reading_check` records literal `warnings: []` for the Financials `Multiples`, `Historical Capitalization`, and `Key Stats` sheets and the Estimates `Consensus` and `Multiples` sheets. Its scope is literally `repeated monetary separator patterns only; not semantic verification`; the corpus has no labelled extractor annotation for these extracts. There is therefore no warning token, source/extract reference, or canonical LF-line/column span to carry forward. This limited empty check is not proof that the inputs are accurate. [Frozen generation `manifest.json`, cited source/sheet `numeric_reading_check`; frozen `corpus.txt`]

| Multiple | Basis (LTM / NTM / FY) | Metric Value | Current Multiple | Source |
|---|---|---:|---:|---|
| P / FFO | FY2026 consensus mean; 5 of 6 estimates | $2.074 / share | 7.49x = $15.53 / $2.074 | [Capital IQ Estimates export, `Consensus` — FY2026 FFO / Share; `Key Stats` — Share Price] |
| P / vendor “Adjusted FFO” | FY2026 consensus mean; 5 of 5 estimates | $2.272 / share | 6.84x = $15.53 / $2.272 | [Capital IQ Estimates export, `Consensus` — FY2026 Adjusted FFO / Share; `Key Stats` — Share Price] |
| P / NAV | Current vendor-consensus NAV; 5 of 5 estimates | $34.02 / share | 0.46x = $15.53 / $34.02 | [Capital IQ Estimates export, `Consensus` — NAV / Share (Industry Specific)] |
| P / Book — supplemental, **basic vendor basis** | LTM Sep-2026 | $8.77 / basic share = $224.141m / 25.549813m | 1.77x | [Capital IQ Financials export, `Key Stats` — Current Capitalization and Valuation Multiples; Q3 2026 Form 10-Q, Consolidated Balance Sheets] |
| Dividend yield | Forward-declared Q4 2026 distribution, annualised | $2.12 / share = $0.53 × 4 | 13.65% = $2.12 / $15.53 | [Q3 2026 Form 10-Q, Dividends Declared, p.20; Price & Capital Structure — NXRT, §6A] |

“Adjusted FFO” is Capital IQ's label, not an established substitute for NXRT's Core FFO or management-defined AFFO; the supplied estimate export does not provide the needed definition bridge. The P/Adjusted-FFO row is therefore a labelled vendor cross-check, not a Core-FFO valuation input. The 13.65% yield annualises one declared $0.53 Q4 distribution; it is not a declaration of four future distributions. Its record date is 15 December 2026, which had not passed as of this report date. [Guidance & Consensus — NXRT, §§1A, 3; Q3 2026 Form 10-Q, Dividends Declared, p.20]

## 2. Historical Multiple Bands (3–5 years)

**Historical multiple bands unavailable — re-rating read limited to current level.** The frozen pool has no 3–5-year P/FFO, P/AFFO or P/NAV series. It does contain six quarterly price points from June 2025 through September 2026, so the table below is a directional short-history exhibit only, not a normal multiple band.

For P/LTM FFO and P/vendor-Adjusted-FFO, each historical observation is `Capital IQ filing-date price ÷ sum of the preceding four actual quarterly per-share observations`. The six price dates are 30 July 2025, 29 October 2025, 26 February 2026, 29 April 2026, 5 August 2026 and 4 November 2026; the current $15.53 is excluded from the historical set. The Financials history uses basic capitalization. The current LTM FFO and vendor-Adjusted-FFO numbers use the same four latest actual quarters, but are reconstructed from rounded vendor per-share data; they are shown to one decimal multiple only. [Capital IQ Financials export, `Historical Capitalization`; Capital IQ Estimates export, `Consensus` — Fiscal Quarters, FFO / Share and Adjusted FFO / Share]

| Multiple | Basis (LTM / NTM / FY) | Observations (n, window) | Min | Mean | Median | Max | Current | Rank percentile | Range position |
|---|---|---|---:|---:|---:|---:|---:|---|---|
| P / LTM FFO | LTM actual FFO / share; calculated with historical filing-date prices | n=6, Jun-2025–Sep-2026 | 7.72x | 12.92x | 11.38x | 19.41x | 6.8x | Not assessable — n<8 | Not assessable — n<8 |
| P / LTM vendor “Adjusted FFO” | LTM actual vendor Adjusted FFO / share; not asserted comparable to Core FFO | n=6, Jun-2025–Sep-2026 | 6.00x | 8.62x | 9.04x | 10.28x | 5.3x | Not assessable — n<8 | Not assessable — n<8 |
| P / Book — supplemental, basic vendor basis | Period-end book value / basic share | n=6, Jun-2025–Sep-2026 | 2.01x | 2.29x | 2.30x | 2.61x | 1.77x | Not assessable — n<8 | Not assessable — n<8 |

The P/LTM-FFO observations are 19.41x, 17.46x, 11.50x, 11.26x, 10.15x and 7.72x; the current reconstruction is 6.84x. The vendor-Adjusted-FFO observations are 10.28x, 9.38x, 9.01x, 9.06x, 8.01x and 6.00x; the current reconstruction is 5.32x. The current P/Book row is internally comparable with the historical **basic** vendor series, but is not P/NAV and is not used to derive a fair value. [Capital IQ Financials export, `Historical Capitalization` and `Multiples`; Capital IQ Estimates export, `Consensus` — Fiscal Quarters]

The rank-percentile and range-position fields are intentionally withheld: six observations are fewer than the required approximate eight-observation floor. A current value below all six observations is a directional fact, not a 0th-percentile estimate.

**Admissibility:** these short-history bands are **not admissible as `07_scenario-and-fair-value` scenario anchors**. They cover only about 18 months and n=6, not a 3–5-year reference period. `07` should use an independently supported NAV or dividend-discount result, or a separately sourced forward P/FFO reference; it must not use the means or medians above as a bull, base, or bear multiple.

## 3. Re-Rating / De-Rating Read

On the same LTM FFO basis, the current reconstructed 6.84x is 47.04% below the six-observation mean and 39.88% below the median. The vendor-Adjusted-FFO read is 38.34% below its short-series mean and 41.14% below its median; basic P/Book is 22.61% below its mean. These are directional comparisons only, not percentile results or evidence that a return to those means is warranted. [Capital IQ Financials export, `Historical Capitalization` and `Multiples`; Capital IQ Estimates export, `Consensus` — Fiscal Quarters; calculations shown in §2]

The short series therefore shows a de-rating, but the operating record does not establish that the prior multiples remain warranted. Q3 2026 diluted FFO was $0.46 per share versus $0.63 a year earlier, while Core FFO and AFFO per diluted share were $0.52 and $0.63 versus $0.70 and $0.80. Same-store occupancy was 92.9% versus 93.6% and effective monthly rent was $1,487 versus $1,497. [Q3 2026 Form 10-Q, pp.28–33 — same-store results and FFO/Core FFO/AFFO reconciliation]

Inference, not from filings: the lower short-history multiples may reflect the documented fall in property earnings and the equity risk created by $1,575.350m strict net debt and a largely floating-rate debt structure, rather than a temporary gap that automatically closes. The filing's 25bp SOFR sensitivity is $3.490m of annual interest expense before applicable caps. [Price & Capital Structure — NXRT, §7 Anchor Block; Q3 2026 Form 10-Q, Item 3, p.42]

## 4. Implied Value from Reversion

No own-history implied-value table or base-case point is produced. Applying the six-observation means or medians to current FFO would create a precise-looking target from less than three years of history, when the current multiple is already below every observation and the underlying FFO and same-store measures have weakened. The reversion assumption — that the prior multiple remains warranted — is not proven from the available business-model and earnings evidence. [Q3 2026 Form 10-Q, pp.28–33; Business Quality — NXRT, §§1–4; Moat — NXRT, §5]

Accordingly, this method supplies neither a fair-value range nor a base-case point to `07`. Its only usable output is the short-series directional observation in §3.

## 5. Sector Cycle Reality Test

**Not assessable — no sector-level multiple history.** The frozen pool supplies named multifamily competitors but no sector index/ETF history, peer-group aggregate multiple history, or peer FFO/NAV valuation series over the relevant window. No cycle-distortion tag is emitted because a cycle-elevated/depressed condition is not evidenced from this pool. [Valuation Data Triage — NXRT, §§1, 3, 5]

## 6. Own-History Read

NXRT presently trades at 7.49x FY2026 consensus FFO, 0.46x vendor-consensus NAV and a 13.65% annualised forward-declared distribution yield, but the pool does not contain a 3–5-year history for those REIT measures. The reconstructed LTM P/FFO of about 6.8x is below all six available historical points, yet that observation is not a fair-value floor or a reversion target.

The biggest caveat is that the short series cannot separate a temporary valuation move from a warranted reset: Q3 FFO, Core FFO, AFFO, occupancy and effective rent were all lower year on year, and the balance sheet remains highly rate-sensitive. `07` should not weight an own-history mean or median from this report.
