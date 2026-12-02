# valuation Module Dossier — NXRT

> Deterministic, lossless concatenation of every artifact in this module — the module synthesis and every specialist output, in order. Generated mechanically (no LLM rewriting), so nothing is omitted or paraphrased. This is the module's "see everything" tier; the module's decision lives in `99_*-synthesis.md` and the short read in `valuation_memo.md`.

- Generated: 2026-11-30T20:20:40Z
- Module folder: `valuation`
- Contents: 1 module synthesis + 9 specialist outputs = 10 files

## Table of Contents

- [valuation — module synthesis](#valuation-module-synthesis) — `99_valuation-synthesis.md`
- [valuation / 00_valuation-data-triage.md](#valuation-00-valuation-data-triage-md) — `00_valuation-data-triage.md`
- [valuation / 01_price-and-capital-structure.md](#valuation-01-price-and-capital-structure-md) — `01_price-and-capital-structure.md`
- [valuation / 02_multiples-own-history.md](#valuation-02-multiples-own-history-md) — `02_multiples-own-history.md`
- [valuation / 03_relative-valuation-peers.md](#valuation-03-relative-valuation-peers-md) — `03_relative-valuation-peers.md`
- [valuation / 04_intrinsic-dcf.md](#valuation-04-intrinsic-dcf-md) — `04_intrinsic-dcf.md`
- [valuation / 05_reverse-dcf.md](#valuation-05-reverse-dcf-md) — `05_reverse-dcf.md`
- [valuation / 06_sum-of-the-parts.md](#valuation-06-sum-of-the-parts-md) — `06_sum-of-the-parts.md`
- [valuation / 07_scenario-and-fair-value.md](#valuation-07-scenario-and-fair-value-md) — `07_scenario-and-fair-value.md`
- [valuation / 08_strategic-rerating.md](#valuation-08-strategic-rerating-md) — `08_strategic-rerating.md`


---

## valuation — module synthesis

_Source: `99_valuation-synthesis.md`_

# Valuation Module — NXRT (Synthesis)

## Abstract

NXRT is fairly valued: the pool-verified $15.53 price, whose quote date is unconfirmed, sits 7.1% below the $16.72 base fair value, leaving only a small cushion. The $21.57 bull, $16.72 base, and $13.81 bear levels are driven mainly by the equity-direct dividend-discount model, which carries 60% weight, with the peer P/Core-FFO read as a low-confidence counterweight. The price assumes FY2027–FY2031 distributions 12.9% above the vendor-mean path, a fragile requirement under current rate and property pressure. Margin of safety is 7.14%, while downside to the $13.81 bear is 11.05%; a structural impaired-NAV floor is not assessable. Verdict: Fairly valued, with method disagreement limiting confidence. [Scenario & Fair Value — NXRT, §§1–6; Reverse DCF — What's Priced In — NXRT, §§2–5]

## 1. Valuation Verdict

- **Verdict:** **Fairly valued** — the $16.72 base is 7.69% above the $15.53 price, while price is 7.14% below base fair value. [Scenario & Fair Value — NXRT, §§2, 4]
- **Base-case fair value (point, per share):** **$16.72**. [Scenario & Fair Value — NXRT, §§2–3]
- **Current price:** **$15.53**, NXRT common stock on NYSE in USD; **price-state: pool-verified**, but the quote date is unconfirmed. [Price & Capital Structure — NXRT, §§1, 7]
- **Bull / Base / Bear fair-value levels (points):** **$21.57 / $16.72 / $13.81** per share, each on a 12-month horizon and expressed on FY2026 management Core FFO. [Scenario & Fair Value — NXRT, §3]
- **Cross-method dispersion (football field, low–high):** **$13.81–$21.09**, a **52.67%** high-to-low spread. [Scenario & Fair Value — NXRT, §§1–2]
- **Valuation attractiveness /100 (higher = cheaper): 48** — the 7.14% discount to base is small, the DDM is below price, and the warranted multiple remains constrained by financing and operating risk. [Scenario & Fair Value — NXRT, §§4–5]
- **Margin of safety /100 (higher = better): 46** — the measured cushion is 7.14%, but it rests on two low-confidence methods that disagree by 52.67%. [Scenario & Fair Value — NXRT, §§2, 4]
- **Valuation confidence /100: 55** — the full valid-method field exceeds 40%, so the hard cap binds. [Valuation Module Rules, Score Cap Rules; Scenario & Fair Value — NXRT, §2]
- **Downside risk /100 (higher = worse; inverted): 58** — the stated bear is 11.05% below price, but a property-level impaired-NAV floor cannot be built from the available evidence. [Scenario & Fair Value — NXRT, §§3–4]
- **Data quality /100: 65** — the current filing, price, capital structure and forward FFO/dividend data are usable, but the FY2025 10-K, pool peer multiples, a rebuildable NAV and a dated quote are absent. [Valuation Data Triage — NXRT, §§2–6]
- **Overall usefulness /100: 68** — the levels and market-implied read are usable, but the no-pool-peer-data cap limits the score to 70 and method disagreement prevents a stronger result. [Valuation Data Triage — NXRT, §5; Scenario & Fair Value — NXRT, §2]
- **Dominant valuation method:** The equity-direct dividend-discount model (DDM), which values distributions paid to shareholders, is the primary REIT method and carries 60% of the base point; its $13.81 result includes the source-bound FY2027–FY2031 payout cuts. [Intrinsic Dividend Discount Model — NXRT, §§2, 6–8; Scenario & Fair Value — NXRT, §1]
- **What's priced in:** At $15.53, the market requires FY2027–FY2031 distributions 12.9% above the DDM vendor-mean path, equivalent to a 3.02-percentage-point annual uplift, or a 9.01% cost of equity rather than 10.10%; this is achievable but fragile. [Reverse DCF — What's Priced In — NXRT, §§2–5]
- **Biggest valuation risk:** Neither the $34.02 vendor-consensus NAV nor a structural impaired-NAV floor can be rebuilt from property-level NOI, cap rates and fair values, so the most important REIT downside anchor remains unproven. [Intrinsic Dividend Discount Model — NXRT, §6; Scenario & Fair Value — NXRT, §3]

## 1A. Module Disconfirmation

- **Strongest bear point:** The DDM values NXRT at **$13.81**, 11.05% below price, while Q3 same-store NOI margin fell 469bp and Core FFO/share fell 26% year on year. [Intrinsic Dividend Discount Model — NXRT, §§6–8; Strategic Rerating — NXRT, §§2, 6]
- **Strongest bull point:** A still-discounted **9.5x** FY2026 Core-FFO multiple gives **$21.09**, 35.8% above price and below the selected peers' 13.1x–14.7x public-screen range. [Relative Valuation — Peers — NXRT, §§2, 4–5]
- **Single killer risk:** The fair-value read lacks a rebuildable property NAV and therefore cannot test permanent impairment from lower recurring NOI and higher property capitalization rates. [Scenario & Fair Value — NXRT, §3]
- **Disconfirming evidence already visible:** The $13.81 DDM contradicts the peer-based upside, while the DDM's FY2029–FY2031 dividend path has only one estimate contributor each; neither method independently confirms the $16.72 reconciliation point. [Intrinsic Dividend Discount Model — NXRT, §§2, 6–8; Scenario & Fair Value — NXRT, §2]

## 2. Specialist Roll-Up

| Specialist | Verdict Line | Biggest Finding |
|---|---|---|
| valuation-data-triage | **Sufficient**, with partial-data limits. | A pool-verified $15.53 price, forward FFO/dividend estimates and current capital structure support two REIT methods; no pool peer-comps valuation set applies the overall-usefulness cap of 70. [Valuation Data Triage — NXRT, §§3–6] |
| price-and-capital-structure | **Anchor established; no valuation judgment.** | The canonical anchors are $15.53 price, 26.529520m fully diluted fair-value shares, $1,575.350m strict net debt and $1,976.863m enterprise value; the price date is unconfirmed. [Price & Capital Structure — NXRT, §7] |
| multiples-own-history | **No own-history fair value produced.** | The six-observation, roughly 18-month history is inadmissible as a scenario anchor; current P/LTM FFO is about 6.8x but supplies no reversion value. [Multiples — Own History — NXRT, §§2–6] |
| relative-valuation-peers | **Discount too deep, but confidence low.** | A judgmental 9.5x on $2.22 FY2026 Core FFO gives $21.09; the selected-peer median is 13.8x, but the multiple data are web-sourced because the pool contains names only. [Relative Valuation — Peers — NXRT, §§4–7] |
| intrinsic-dcf | **Base DDM value $13.81/share; low confidence.** | The equity-direct model discounts a payout path falling from $2.12 in FY2026 to $1.06 from FY2029; terminal value is 58.74% and the sensitivity range is $12.21–$16.09. [Intrinsic Dividend Discount Model — NXRT, §§2, 5–8] |
| reverse-dcf | **Current expectations are fair but fragile.** | The price requires a 3.02pp annual uplift to the DDM payout path, or a 9.01% cost of equity instead of 10.10%; it does not require renewed historical payout growth. [Reverse DCF — What's Priced In — NXRT, §§2–5] |
| sum-of-the-parts | **Single-segment — SOTP collapses.** | The $21.09 output is the same 9.5x P/Core-FFO sanity check as the peer method, not an independent breakup value. [Sum-of-the-Parts — NXRT, §§1–5] |
| scenario-and-fair-value | **$21.57 bull / $16.72 base / $13.81 bear.** | The 60% DDM / 40% peer blend gives the $16.72 base, but the $13.81–$21.09 valid-method field spans 52.67%, forcing the 55 confidence cap. [Scenario & Fair Value — NXRT, §§1–6] |
| strategic-rerating | **Not applicable — no evidenced strategic pivot; Valuation Impact: Neutral.** | The amenity initiative lacks a capital-to-profit bridge, operating direction is negative, and no event, target multiple, horizon or probability basis can be defined. [Strategic Rerating — NXRT, §§1–6] |

## 3. Reconciliation

The full valid-method field is **$13.81–$21.09**, a **52.67%** spread, so the disagreement leads the conclusion and valuation confidence is capped at 55. The peer method gives $21.09 from $2.22 FY2026 Core FFO at 9.5x, while the DDM gives $13.81 by capitalizing a distribution path that falls to $1.06 from FY2029. The reconciled **$16.72** base is exactly 60% DDM plus 40% peer value. The DDM deserves more weight because it is a valid REIT equity-cash-flow method and incorporates the expected payout cuts; the peer result remains a low-confidence counterweight because its multiple is web-sourced and its 31.2% haircut is judgment. The $34.02 vendor NAV is excluded because property values, NOI and cap rates cannot be rebuilt. [Relative Valuation — Peers — NXRT, §§4–5; Intrinsic Dividend Discount Model — NXRT, §§2, 6–8; Scenario & Fair Value — NXRT, §§1–2]

Own history and SOTP do not add independent corroboration. The own-history specialist produced no fair value because its six observations are too short and explicitly inadmissible; SOTP repeats the peer P/Core-FFO calculation for NXRT's one segment. Reverse-DDM is an expectations test, not a third value-producing method. [Multiples — Own History — NXRT, §§2–4; Sum-of-the-Parts — NXRT, §§1–5; Reverse DCF — What's Priced In — NXRT, §5]

**Sector Cycle Reality Test roll-up:** `02` is **Not assessable — no sector-level multiple history**. `03` found the selected-peer P/FFO median changed only 0.4% from September 2023 to November 2026, below the roughly 25% trigger, and emitted no cycle-elevated or cycle-depressed tag. The same-direction compounding cap therefore does not fire; the absence of an own-history check remains visible rather than being treated as proof of a stable anchor. [Multiples — Own History — NXRT, §5; Relative Valuation — Peers — NXRT, §6]

**Strategic rerating roll-up:** Applicability is **Not applicable — no evidenced strategic pivot**. Execution is Unknown/Bear: the amenity platform produced about $0.4m of Q3 operating profit, but management also described its then-current NOI effect as net-neutral, while occupancy and effective rent fell year on year. Financial quality is Bear: the **$(3.170)m** same-store NOI change is fully built from **$(0.421)m** lower revenue, **$(2.667)m** higher operating expense and **$(0.082)m** lower miscellaneous income, leaving no residual, but none is attributable to a new business. Legacy/friction is Unknown/Bear because one reportable segment provides no new-versus-legacy profit or capital base and funding capacity is Stretched. Execution direction is not applicable as a pivot read; latest reported operations are negative. The exact **Valuation Impact is Neutral — no evidenced strategic pivot**. `Rerating Probability Score` is **Not assessable**: event not defined, target multiple absent, horizon not applicable and basis unavailable; it is not a scenario weight or authority to lift a cap. This is the first assessment, so there is no prior estimate to revise. Its evidence is fresh through the Q3 filing filed 4 November and the 3 November call, matching the latest current-run operating evidence. The next dated checkpoint is the estimated 23 February 2027 FY2026 release: the bullish test is a matched amenity capital, incremental-revenue, incremental-NOI and payback bridge; the bearish test is no bridge or higher spending without incremental NOI. The full-year Core-FFO guide is $2.17–$2.27, implying $0.30–$0.40 for Q4 after $1.87 in 9M, but no like-for-like Q4 2025 Core-FFO comparable is supplied, so guide delivery alone cannot prove a pivot. [Strategic Rerating — NXRT, §§1–6]

**Extraction-integrity roll-up:** Every relevant exact-generation source/sheet check carries the literal token `warnings: []`. Its literal scope is `repeated monetary separator patterns only; not semantic verification`, and its coordinates are `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has labelled extract boundaries but no labelled extractor-warning annotation. Therefore no warning token, source/extract reference or canonical line/column span exists to carry forward, and no material valuation amount is warning-affected; the empty limited check is not proof of numerical accuracy. [Frozen generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen generation `corpus.txt`, labelled extract boundaries]

## 4. Score Cap Application

| Cap Trigger | Applied? (Y/N) | Affected Score | Final Cap |
|---|---|---|---|
| No pool-verified price (price-state `indicative` or `none`) | N | MoS, downside-to-bear (Downside-risk score), observed up/down, attractiveness + confidence | No cap; $15.53 is pool-verified, though its quote date is unconfirmed. |
| No consensus / forward estimates | N | Valuation confidence | No cap; forward Core FFO and dividend estimates are available. |
| No peer data | Y | Overall usefulness | **max 70**; the pool supplies peer names but no peer valuation data, and the usable peer multiple is web-sourced. |
| Only one valuation method usable | N | Valuation confidence | No cap; peer P/Core-FFO and equity-direct DDM both produce values. |
| No cash flow AND DCF is only method | N | Valuation confidence | No cap; the cash-flow statement exists, and an operating FCFF DCF is not the valid REIT method. |
| SOTP not possible for multi-segment | N | Overall usefulness | No cap; NXRT is a disclosed single-segment REIT, so collapse is the correct method outcome. |
| Full high-to-low field of valid value-producing methods exceeds 40% | **Y** | Valuation confidence | **max 55**, applied; $13.81–$21.09 spans 52.67%. |
| Terminal value >75% of DCF EV | N | Valuation confidence | No cap; DDM terminal value is 58.74% of equity value. |
| Misaligned controlling owner (RF-OWN-004, §24 Filter 6) | N | Valuation attractiveness | No formal cap; the external adviser creates conflict, but management-governance says RF-OWN-004 did not fire. [Management-Governance Synthesis — NXRT, §4] |
| Sector Cycle Reality Test flags `02` and/or `03` cycle-elevated/depressed, unreconciled | N | Valuation confidence | No cap; `02` is not assessable and `03` emits no flag. |

The known-stale-price cap is not applied because the pool quote date is unconfirmed rather than known to be more than five trading days old. The missing date remains a data-quality limitation on every price-relative read. [Price & Capital Structure — NXRT, §§1, 7]

## 5. Fair-Value Summary

The 12-month levels are **$21.57 bull, $16.72 base and $13.81 bear**, with the base driven mainly by the 60%-weighted DDM and checked against the 40%-weighted peer P/Core-FFO value. At $15.53, the market requires distributions 12.9% above the vendor-mean DDM path, or a 9.01% equity return instead of 10.10%; that is possible, but current same-store earnings, rate exposure and sparse long-dated estimates make it fragile. The margin of safety is **7.14%**, meaning price is only modestly below the $16.72 base, while downside to bear is a separate **11.05%** loss to $13.81. The base's implied 7.53x FY2026 Core-FFO multiple sits above the roughly 7.0x price-to-guidance read but below the risk-adjusted 9.5x peer read. This is not proven value-trap status—RF-OWN-004 did not fire—but the absence of a moat, 12.85x–12.90x strict net leverage, weak same-store results and an asset-linked external adviser make apparent low multiples vulnerable to staying low. [Scenario & Fair Value — NXRT, §§2–5; Reverse DCF — What's Priced In — NXRT, §5; Management-Governance Synthesis — NXRT, §§1, 4]

## 6. What Would Change The Valuation Verdict?

| Current Verdict | What Would Make It Cheaper | What Would Make It More Expensive | Data Needed |
|---|---|---|---|
| Fairly valued — $15.53 versus $16.72 base | A lower price with fair-value levels unchanged, or reported evidence supporting the $2.27 FY2026 Core-FFO high end and a warranted 9.5x multiple: occupancy and effective rent improve on the same-year-quarter basis without deeper concessions, property costs ease, and funding terms remain open. | Distributions fall toward the $1.595 FY2027 and $1.060 FY2029–FY2031 DDM path, same-store NOI/Core FFO keep falling, the fee waiver ends, rates rise, or a property-NAV rebuild shows impairment; those outcomes move value toward or below $13.81. | **Single highest-value request:** a current property-level NAV schedule with recurring NOI, property cap rates/fair values, debt and diluted-share bridge, sufficient to rebuild both base NAV and an impaired-NAV downside floor. |

## 7. Note To The Final Synthesizer

- Use **$21.57 bull / $16.72 base / $13.81 bear** as the valuation levels; the base is a 60% DDM / 40% peer P/Core-FFO reconciliation, and the full method field is $13.81–$21.09. [Scenario & Fair Value — NXRT, §§1–3]
- At $15.53, price implies FY2027–FY2031 distributions 12.9% above the vendor-mean path, a 3.02pp annual uplift, or a 9.01% cost of equity rather than 10.10%; this is achievable but fragile, not a conservative expectation. [Reverse DCF — What's Priced In — NXRT, §§2–5]
- Strategic rerating is **Not applicable**: execution is Unknown/Bear, financial quality is Bear, and legacy/friction is Unknown/Bear; **Valuation Impact: Neutral — no evidenced strategic pivot**. The new-versus-legacy bridge is unavailable, while known same-store NOI fell $3.170m = $0.421m lower revenue + $2.667m higher expense + $0.082m lower miscellaneous income. Event and target are undefined, horizon is not applicable, and `Rerating Probability Score` is Not assessable with basis unavailable; do not substitute it for a scenario probability. This is the first assessment. At the estimated 23 February 2027 FY2026 release, require a matched initiative capital/incremental-NOI/payback bridge; absence of that bridge or more spending without NOI is bearish. [Strategic Rerating — NXRT, §§1–6]
- Margin of safety is **7.14%** to the $16.72 base; downside to bear is separately **11.05%** to **$13.81**. The structural impaired-NAV floor is not assessable and must remain a kill-criteria gap. [Scenario & Fair Value — NXRT, §§3–4]
- Apparent value is not yet proven durable: the base 7.53x Core-FFO multiple is restrained, but no moat, very high leverage, weak property results and external-adviser conflicts create value-trap risk. RF-OWN-004 did not fire, so no controlling-owner valuation cap is applied. [Scenario & Fair Value — NXRT, §5; Management-Governance Synthesis — NXRT, §§1, 4]
- Trust the equity-direct DDM most for this REIT, while treating its sparse FY2029–FY2031 dividend estimates as a major limitation. Discount the peer value because its multiple is web-sourced; exclude own-history and collapsed SOTP as non-independent. [Scenario & Fair Value — NXRT, §§1–2]
- Active caps: valuation confidence **55 maximum** from 52.67% method dispersion; overall usefulness **70 maximum** because no pool peer valuation dataset exists. No no-price, no-consensus, terminal-dominance, SOTP-for-multi-segment, owner or sector-cycle cap applies. [Valuation Data Triage — NXRT, §5; Scenario & Fair Value — NXRT, §2]
- Highest-value next data request: **one current property-level NAV schedule with recurring NOI, cap rates/fair values, debt and diluted-share bridge**, allowing a reproducible base NAV and impaired-NAV floor.
- **Explicit handoff:** the master synthesizer's “Valuation and Peer Mispricing” section should defer to this synthesis. These bull/base/bear fair-value **levels** are the inputs to the master's probability-weighted scenario model; the master assigns probabilities, not this module.

## 8. Simple Summary

- The $15.53 price is only 7.1% below the $16.72 base fair value, so the stock is fairly valued rather than widely discounted.
- Bull / base / bear values are **$21.57 / $16.72 / $13.81** per share. [Scenario & Fair Value — NXRT, §3]
- The market assumes payouts 12.9% above the DDM vendor-mean path, or a lower 9.01% equity return. [Reverse DCF — What's Priced In — NXRT, §§2–5]
- The measured downside is **11.05% to $13.81**; a deeper impaired-NAV floor is not assessable.
- The DDM matters most because NXRT is a REIT and distributions are the shareholder cash flow.
- Value-trap risk is material because leverage is above 12.8x, property results are weak, no moat is proven, and the external adviser has asset-linked incentives.
- A current price was available and pool-verified, but its quote date is unconfirmed.
- The module is useful for the master, but confidence is capped at 55 and overall usefulness is 68 because methods disagree and pool peer valuation data are missing.



---

## valuation / 00_valuation-data-triage.md

_Source: `00_valuation-data-triage.md`_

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



---

## valuation / 01_price-and-capital-structure.md

_Source: `01_price-and-capital-structure.md`_

# Price & Capital Structure — NXRT

NXRT is a U.S. GAAP multifamily REIT. Amounts below are USD millions except share counts, per-share figures, and percentages. This report establishes the price and capital-structure anchor only; it makes no valuation judgement.

## 1. Current Price

| Field | Value | Source | As-of Date |
|---|---|---|---|
| **Decision line** (ticker · venue · currency) | **NXRT · NYSE · USD** | [Q3 2026 Form 10-Q, cover; filed 2026-11-04] | N/A |
| Current price | **$15.53** | [Capital IQ Financials export, Key Stats — Current Capitalization; Capital IQ Estimates export, Consensus — Market Summary] | Quote date not printed |
| Currency | USD | [Q3 2026 Form 10-Q, cover; Capital IQ workbook headers] | N/A |
| Price basis (last close / intraday / indicative) | Latest Price / Last Close; pool-sourced, as-of date unconfirmed | [Capital IQ Estimates export, Consensus — Market Summary] | Export snapshot 2026-11-30; not the quote date |

The decision line is NXRT common stock on the NYSE. The filing also names NYSE Texas for the same common stock, but the pool supplies neither a distinct instrument nor a separate quote; this is a single listed line, not a cross-line or ADR comparison. [Q3 2026 Form 10-Q, cover]

| Listed line | Ticker · venue | Currency | Price | As-of | Premium / (discount) vs decision line, same-currency | Notes for a holder of this line |
|---|---|---|---:|---|---:|---|
| None | Single common-stock line | USD | — | — | — | Single listed line — no cross-line issue. NYSE Texas registration is for the same common stock; no venue-specific quote is supplied. |

The $15.53 price appears in two pool workbooks, but neither gives the underlying quote date. It is therefore labelled exactly **`pool-sourced, as-of date unconfirmed (export downloaded 2026-11-30)`**. Its age cannot be computed, so the known-stale-price cap does not apply; the unconfirmed date remains a data-quality caveat. The deterministic sidecar's `current_price` is `missing` only because a CIQ comps export was not supplied; it does not override the direct Key Stats and Consensus reads. [Frozen `ciq_facts.json`, `current_price`; Capital IQ Financials export, Key Stats — Current Capitalization; Capital IQ Estimates export, Consensus — Market Summary]

For the Financials workbook sheets used here and the Q3 2026 10-Q source, the generation manifest's `numeric_reading_check` has literal `warnings: []`; its stated scope is `repeated monetary separator patterns only; not semantic verification`. The corpus has no labelled extractor annotation for these sources. There is thus no warning token, source/extract reference, or canonical LF-line/column span to carry forward; an empty limited check is not proof that every number is accurate. [Frozen generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extractor annotations]

## 2. Share Count

| Field | Value | Source |
|---|---:|---|
| Basic shares outstanding (as-of) | 25.549813m (4 Nov 2026) | [Q3 2026 Form 10-Q, cover] |
| Diluted weighted-average shares (period) | 25.550m (Q3 2026); 25.489m (9M 2026) | [Q3 2026 Form 10-Q, Note 7 — Earnings (Loss) Per Share] |
| Options/RSUs count (if disclosed) | 0.979707m unvested RSUs at 30 Sep 2026; outstanding option count not separately disclosed | [Q3 2026 Form 10-Q, Note 6 — Long Term Incentive Plan] |
| Convertibles / potential shares (if disclosed) | No convertible amount disclosed. OP-unit conversion is not added to common shares because the filing says it has no net EPS effect; redeemable OP noncontrolling interest is shown separately in EV. | [Q3 2026 Form 10-Q, Note 7 — Earnings (Loss) Per Share; Consolidated Balance Sheets] |
| **Fully diluted shares (TSM + if-converted)** | **26.529520m = 25.549813m + 0.979707m RSUs** | [Q3 2026 Form 10-Q, cover; Note 6] |
| Share count used for market cap | **25.549813m** current shares outstanding | [Q3 2026 Form 10-Q, cover] |
| Share count used for per-share fair value | **26.529520m** fully diluted | Calculation from the cited current shares and unvested RSUs |

The fully diluted count assumes the unvested RSUs have zero exercise price, so the treasury-stock method adds all 0.979707m units. This is conservative but not an exact same-day count: common shares are dated 4 November and RSUs 30 September. The GAAP diluted weighted-average count does not add RSUs while NXRT reports a loss because they are anti-dilutive for EPS; it is not the appropriate fully diluted count for per-share fair value. No separate outstanding-option strike data or convertible terms are supplied, so no further dilution is assumed. [Q3 2026 Form 10-Q, Note 6; Note 7 — Earnings (Loss) Per Share]

## 3. Market Capitalization

`Market cap = 25.549813m current shares × $15.53 = $396.789m.`

This agrees, subject to rounding, with the $396.789m market capitalization in the pool's Capital IQ Key Stats export. [Capital IQ Financials export, Key Stats — Current Capitalization]

## 4. Enterprise Value Bridge

| Component | Amount | Source |
|---|---:|---|
| Market capitalization | $396.789 | Calculation in §3 from pool price and current shares |
| + Total debt (short + long term) | $1,591.153 | $1,513.336 mortgages payable, net + $77.817 credit facility, net; [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Note 4 — Debt, pp.9–10] |
| + Minority / non-controlling interest | $4.724 | Redeemable noncontrolling interests in the OP; [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| + Preferred equity | $0.000 | No preferred shares issued; [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| + Operating lease liabilities (if material, optional adjustment) | Not proven from available data — not added | No separately identified operating-lease liability or lease note in the supplied filing; [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| + Underfunded pension / other long-term obligations (if material) | Not proven from available data — not added | No separately disclosed pension/OPEB balance; [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Capital IQ Financials export, Pension OPEB] |
| − Cash & equivalents (+ ST investments) | $(15.803) | Cash and cash equivalents; [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| − Equity-method investments (if treated separately) | $0.000 — not netted | The $1.2m NLMF Holdco equity-method investment is small and operationally linked, not cash-like; [Q3 2026 Form 10-Q, Note 9 — Other Related Party Transactions] |
| **= Enterprise value (EV)** | **$1,976.863** | **$396.789 + $1,591.153 + $4.724 − $15.803** |

The canonical EV uses the **carrying-debt / strict-cash** basis so it remains matched to the filing-backed §15 strict net-debt calculation. The balance-sheet-survival anchor identifies $1,622.674m of contractual-principal debt ($1,543.529m mortgages + $79.145m revolver); it exceeds carrying debt by $31.521m because of disclosed deferred-financing costs partly offset by a fixed-mortgage fair-value adjustment. On a contractual-principal basis, EV would be $2,008.384m, which is shown as a basis sensitivity and is not mixed with the canonical strict net debt. [Balance-sheet-survival, Leverage Anchor Summary; Q3 2026 Form 10-Q, Note 4 — Debt, pp.9–10]

Cash quality is deliberately conservative. Restricted cash of $38.845m is excluded. Capital IQ records $4.597m of trading asset securities, but the supplied evidence does not establish it as operating cash or a short-dated cash equivalent, so it is not netted in canonical EV. If it were netted, EV would be $1,972.266m, exactly the Capital IQ vendor TEV: $396.789 + $1,591.153 + $4.724 − $20.400. That $4.597m difference is the broad-cash definition, not an unexplained disagreement. [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Capital IQ Financials export, Balance Sheet and Key Stats — Current Capitalization]

The filing-based carrying debt of $1,591.153m reconciles to the sidecar's authoritative CIQ workbook read of $1,591.2m (`total_debt_m`, status `present`) within rounding. The EV bridge does not add undisclosed lease or pension obligations as zero; they remain unproven from the supplied evidence. [Frozen `ciq_facts.json`, `total_debt_m`: “CIQ Financials→Balance Sheet 'Total Debt' [46295.0]”; Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1]

## 5. Net Debt & Leverage Snapshot

| Metric | Value | Source |
|---|---:|---|
| Total debt (canonical — §4 above) | $1,591.153 carrying amount | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Note 4 — Debt, pp.9–10] |
| Cash & equivalents | $15.803 | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1] |
| **Net debt (strict, §15: total debt − cash & equivalents)** | **$1,575.350 = $1,591.153 − $15.803** | Calculation from filing inputs; [Balance-sheet-survival, Leverage Anchor Summary] |
| − Liquid short-term investments (if netted) | $(4.597) trading asset securities — not used in strict basis | [Capital IQ Financials export, Balance Sheet — 30 Sep 2026] |
| **Net debt (broad, incl. investments — only if used)** | **$1,570.753 = $1,591.153 − $15.803 − $4.597** | Calculation from filing debt/cash and vendor trading securities |
| Net debt / latest EBITDA (standard vendor EBITDA, not GAAP or adjusted) | 12.85x strict = $1,575.350 / $122.615 | [Frozen `ciq_facts.json`, `ltm_ebitda_m`: $122.6m, “CIQ Financials→Income Statement 'EBITDA' [LTM 12 months Sep-30-2026]”] |

The strict $1,575.350m figure is the canonical downstream net debt. It reconciles to, but does not adopt, the sidecar's $1,570.8m `net_debt_m`: that sidecar value uses the broader CIQ net-debt definition, which nets short-term/liquid investments. [Frozen `ciq_facts.json`, `net_debt_m`: $1,570.8m, status `present`; Balance-sheet-survival, Leverage Anchor Summary]

For a cross-module check, the balance-sheet-survival report uses $122.099m of actual-quarter TTM standard Capital IQ EBITDA and therefore reports 12.90x strict net debt / EBITDA. The sidecar's source-bound LTM workbook read is $122.615m, $0.516m (0.4%) higher; this report preserves both bases rather than averaging them. The sidecar's own 12.81x `net_debt_ebitda_x` is broad net debt divided by its $122.6m LTM EBITDA, so it is not a strict-basis leverage ratio. [Balance-sheet-survival, Leverage Anchor Summary; Frozen `ciq_facts.json`, `ltm_ebitda_m` and `net_debt_ebitda_x`]

## 6. Per-Share Reference Values

| Metric | Per Share | Source |
|---|---:|---|
| Book value per share | $8.45 fully diluted = $224.141 / 26.529520m | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; §2 share-count calculation] |
| Tangible book value per share | $8.45 fully diluted = $224.141 / 26.529520m | No goodwill or other intangibles shown in the supplied latest balance-sheet export; [Capital IQ Financials export, Balance Sheet — 30 Sep 2026] |
| Net debt per share | $59.38 strict = $1,575.350 / 26.529520m | [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; §2 share-count calculation] |

The filed common-equity amount is $224.141m. Its basic-share book value is $8.77 ($224.141m / 25.549813m), matching the vendor export; the table uses the fully diluted count because it is the per-share fair-value basis. [Q3 2026 Form 10-Q, Consolidated Balance Sheets p.1; Capital IQ Financials export, Balance Sheet — 30 Sep 2026]

## 6A. Distribution Basis (only if a dividend / distribution yield is quoted anywhere in this run)

| Field | Value | Source |
|---|---|---|
| Yield basis (trailing / forward-declared / forward-estimated) | Forward-declared, annualised from the one declared quarterly dividend; not a declaration of four future dividends | [Q3 2026 Form 10-Q, Dividends Declared, p.20] |
| Amount per share and the period it covers | $0.53 per common share for Q4 2026 | [Q3 2026 Form 10-Q, Dividends Declared, p.20] |
| Ex-date and record date of the most recent distribution | Ex-date not disclosed in the frozen pool; record date 15 Dec 2026; payable 31 Dec 2026 | [Q3 2026 Form 10-Q, Dividends Declared, p.20] |
| Is the next distribution still available to a buyer today? (Y / N — if the record date has passed, N) | Y as of 30 Nov 2026 because the stated record date is in the future; buyer must still meet the exchange-set ex-date, which is not supplied | [Q3 2026 Form 10-Q, Dividends Declared, p.20] |
| Gross or net (withholding tax rate; depositary fee per share for an ADR/GDR) | Gross common-stock distribution; holder-specific tax is not estimated and no ADR/GDR depositary fee applies | [Q3 2026 Form 10-Q, cover; Dividends Declared, p.20] |
| Yield on the **decision line** at the decision-line price | 13.65% annualised = ($0.53 × 4) / $15.53 | Calculation from the declared Q4 dividend and §1 price |

## 7. Anchor Summary (canonical numbers for downstream agents)

NXRT reports under U.S. GAAP in USD. The current balance-sheet anchor is Q3 2026, ended 30 September 2026; the price comes from the frozen pool but its quote date is unconfirmed.

### Anchor Block (copy-forward)

- Decision line: **NXRT · NYSE · USD** — every downstream fair value, margin of safety, and yield is on this line. Single listed line.
- Other listed lines: **None.** NYSE Texas is named for the same common stock; no distinct instrument or separate pool price is supplied.
- Price: **$15.53** (as-of date not disclosed; Latest Price / Last Close; `pool-sourced, as-of date unconfirmed (export downloaded 2026-11-30)`).
- Price-state: **pool-verified** — the canonical tag `05`/`07`/`99` read.
- Currency: **USD**.
- Distribution basis: **forward-declared**, $0.53 for Q4 2026; record date 2026-12-15, still available to a buyer today: **Y**; gross, no ADR/GDR depositary fee. Annualised decision-line yield: 13.65%; not a four-quarter declaration.
- Shares (market cap): **25.549813m** current common shares (Q3 2026 Form 10-Q cover, 2026-11-04).
- Shares (per-share fair value): **26.529520m** = current shares + 0.979707m unvested RSUs (conservative cross-date construct; option strikes and convertible terms not separately supplied).
- Market cap: **$396.789m** = 25.549813m × $15.53.
- Net debt: **$1,575.350m strict basis** = $1,591.153m carrying debt − $15.803m cash and equivalents. This matches the balance-sheet-survival canonical figure. The vendor's $1,570.753m / rounded $1,570.8m figure is **broad**, after $4.597m trading securities, and is not substituted.
- EV: **$1,976.863m**, carrying-debt / strict-cash basis = $396.789m + $1,591.153m + $4.724m redeemable OP noncontrolling interest − $15.803m cash.
- Key caveats: price as-of date is unconfirmed; $38.845m restricted cash is excluded; $4.597m trading securities are excluded from the strict bridge; lease liabilities and pension/OPEB are not separately disclosed and are not assumed to be zero; the contractual-principal EV sensitivity is $2,008.384m; numeric-reading checks have no warnings but limited coverage.



---

## valuation / 02_multiples-own-history.md

_Source: `02_multiples-own-history.md`_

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



---

## valuation / 03_relative-valuation-peers.md

_Source: `03_relative-valuation-peers.md`_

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



---

## valuation / 04_intrinsic-dcf.md

_Source: `04_intrinsic-dcf.md`_

# Intrinsic Dividend Discount Model — NXRT

## 1. Business-Type Gate, Distribution Base & Evidence Integrity

NXRT is a U.S. GAAP, USD-reporting multifamily REIT with a 31 December year-end. The REIT / real-estate gate applies: an operating FCFF DCF and EV bridge would treat depreciation as an economic property cost and are not valid headline methods. This report therefore values equity directly with a dividend-discount model (DDM). It does not construct WACC, FCFF, or an EV-to-equity bridge. [Valuation Data Triage — NXRT, §§1A, 6A; Valuation Module Rules, Business-Type Method Map]

The distribution base is the declared Q4 2026 dividend of $0.53 per share, payable 31 December to holders of record on 15 December. At the 30 November task date it remains available to a buyer, although the pool does not state the exchange ex-date and the price quote date is unconfirmed. [Q3 2026 Form 10-Q, Dividends Declared, p.20; Price & Capital Structure — NXRT, §§1, 6A]

| Item | Value | Treatment in DDM | Source |
|---|---:|---|---|
| Q4 2026 declared distribution / share | $0.530 | Explicit cash flow at (t=1/12) year | [Q3 2026 Form 10-Q, Dividends Declared, p.20] |
| FY2026 distribution / share | $2.120 | Consistent with $1.59 declared in 9M plus the declared $0.53 Q4 payment; not re-forecast as a whole year | [Q3 2026 Form 10-Q, FFO/Core FFO/AFFO reconciliation, pp.31–33; Capital IQ Estimates export, Consensus — DPS, FY2026] |
| 9M 2026 Core FFO / diluted share | $1.87 | Coverage context only; not substituted for a dividend | [Q3 2026 Form 10-Q, FFO/Core FFO/AFFO reconciliation, pp.31–33] |
| FY2026 Core FFO guidance / diluted share | $2.17–$2.27; midpoint $2.22 | Coverage context only; the DDM discounts dividends | [Q3 2026 earnings call, prepared remarks, p.6; Earnings Guidance & Consensus — NXRT, §2] |
| FY2027 vendor Adjusted FFO / share | $1.590 | Definition differs from company Core FFO and is not used as an earnings forecast; it is only a caution on the $1.595 FY2027 DPS estimate | [Capital IQ Estimates export, Consensus — Adjusted FFO / Share, FY2027; Earnings Guidance & Consensus — NXRT, §§1, 3] |

The model uses distributions rather than FFO/AFFO because dividends are the actual shareholder cash flows. Its main limitation is that Capital IQ's “Adjusted FFO” has not been reconciled to NXRT's Core FFO or AFFO definitions. The FY2027 distribution estimate of $1.595 is 24.8% below FY2026's $2.120; the FY2029 estimate of $1.060 is a further 33.3% below FY2028's $1.590. Those cuts, not a continuing $2.12 distribution, are in the base case. [Capital IQ Estimates export, Consensus — DPS, FY2026–FY2031; Q3 2026 Form 10-Q, pp.31–33; Earnings Guidance & Consensus — NXRT, §§1, 3]

Evidence-integrity check: the frozen generation manifest reports literal `warnings: []` for both the Q3 2026 Form 10-Q extract (`NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt`) and the Capital IQ Estimates Report `Consensus` sheet (`NexPointResidentialTrust-IncNYSENXRTEstimatesReport__Consensus.txt`). The preserved scope is `repeated monetary separator patterns only; not semantic verification`; coordinate convention is `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus contains the labelled `===== EXTRACT: ... =====` boundaries but no extractor-warning annotation for either source. There is therefore no warning token, source/extract reference, or LF-line/column span to carry forward; the empty, limited check is not proof that the figures are correct. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q source and Estimates Report → Consensus sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extract boundaries]

## 2. Distribution Forecast Assumptions

| Assumption | Q4 2026 | FY2027 | FY2028 | FY2029 | FY2030 | FY2031 | Terminal | Source / Basis |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Distribution / share | $0.530 | $1.595 | $1.590 | $1.060 | $1.060 | $1.060 | — | Q4 declared by the Board; FY2027–FY2031 Capital IQ consensus mean. FY2027 has 4/4 estimates, FY2028 2/2, and FY2029–FY2031 1/1 each. [Q3 2026 Form 10-Q, Dividends Declared, p.20; Capital IQ Estimates export, Consensus — DPS] |
| Distribution growth | — | (24.8%) vs FY2026 | (0.3%) | (33.3%) | 0.0% | 0.0% | 1.5% | FY2027–FY2031 arithmetic from consensus DPS; terminal growth is an analyst assumption, not company-guided. |
| Cost of equity | 10.10% | 10.10% | 10.10% | 10.10% | 10.10% | 10.10% | 10.10% | CAPM assembly in §3. |

The FY2029–FY2031 estimates have only one contributor each, so they are not a broad consensus. The 1.5% terminal distribution growth is a conservative nominal USD analyst assumption. It carries no moat premium: the business-model work says no moat is proven and does not establish an improving moat trajectory. A declining/runoff terminal is not mandatory because the moat trajectory is *not assessable*, rather than eroding, and the industry rate-of-change / disruption score is 78, above the ≤40 runoff trigger. [Moat — NXRT, §§3, 5; Business Quality — NXRT, §1]

## 3. Cost of Equity (DDM Discount Rate — Not WACC)

DDM is equity-direct. The discount rate is the cost of equity, not WACC, and capital weights, a debt tax shield, and an EV bridge do not apply. The CAPM assembly is `k_e = risk-free rate + beta × equity-risk premium = 4.94% + 1.17 × 4.41% = 10.10%`.

| Component | Value | Source |
|---|---:|---|
| Risk-free rate | 4.94% | [Web: Aswath Damodaran, NYU Stern home page, 2026-11-01 — web-sourced, unverified] |
| Equity-risk premium | 4.41% | [Web: Aswath Damodaran, NYU Stern home page, 2026-11-01 — web-sourced, unverified] |
| Beta | 1.17 | [Web: Yahoo Finance, NXRT Statistics, accessed 2026-11-30 — indicative, unverified; 5-year monthly beta] |
| **Cost of equity (CAPM)** | **10.10%** | 4.94% + 1.17 × 4.41%; executed calculation in §4. |
| Pre-tax mortgage cost — comparator, not a DDM input | 4.68% adjusted weighted average | [Q3 2026 Form 10-Q, Note 4 — Debt, p.10] |
| Structural REIT tax rate — comparator, not a DDM input | 0% | NXRT says it has no significant taxable-REIT-subsidiary taxes; [Q3 2026 Form 10-Q, pp.21, 39; Moat — NXRT, §3] |
| WACC / capital weights | Not applicable | DDM values the common equity cash flow directly; [Valuation Module Rules, Business-Type Method Map] |

Low-side checks pass: `k_e − risk-free rate = 5.16 percentage points`, above the roughly 4-point floor; the 1.17 beta is above the 0.8 cyclical-business floor; and no country-risk premium is added because the portfolio and cash flows are U.S.-based and USD-denominated. The 10.10% equity cost also exceeds the 4.68% adjusted mortgage-cost comparator. [Capital IQ Financials export, Segments — United States 100% of FY2025 revenue; Q3 2026 Form 10-Q, Note 4, p.10]

## 3A. Cost-of-Capital Reality Test

| Reference | Rate | Source / Scope | Gap vs 10.10% model cost of equity |
|---|---:|---|---:|
| Model cost of equity (CAPM, §3) | 10.10% | Listed NXRT common equity, USD, post-tax equity return | — |
| Scope-matched group discount rate | **Group discount rate not disclosed** | The filing describes impairment cash-flow and capitalization-rate inputs but gives no group WACC, cost of equity, geography-matched impairment rate, lease borrowing rate, or pension rate that can anchor listed-equity cash flows. [Q3 2026 Form 10-Q, Impairment, p.7; Note 4 — Debt, pp.9–10] | Not assessable |
| Mortgage cost — comparator only | 4.68% adjusted rate | Mortgage debt, USD, pre-tax borrowing cost; it is not a group equity discount rate. [Q3 2026 Form 10-Q, Note 4 — Debt, p.10] | (5.42pp) |
| Price-implied cost of equity under this exact DDM path | 9.01% | Internal inversion of the §2 distribution path and 1.5% terminal growth at the pool price of $15.53; this is not an independent operating reverse-DCF. [Price & Capital Structure — NXRT, §7; executed calculation in §4] | (1.09pp) |
| Trailing FCF / earnings yield | Not assessable | GAAP earnings are a loss and FCFF is not a valid primary REIT cash-flow measure. Context only: the forward-declared $2.12 distribution annualised at $15.53 is 13.65%, but it is not a cost-of-equity estimate. [Price & Capital Structure — NXRT, §6A; Valuation Module Rules, Business-Type Method Map] | N/A |
| Peer / industry cost of equity | Not assessable | The admitted peer export names competitors but supplies no peer valuation or cost-of-capital data. [Valuation Data Triage — NXRT, §§3, 5] | N/A |

**Escalation branch:** No scope-matched company discount rate is disclosed, and the same-path price-implied equity cost is only 1.09pp below the model rate. The low-rate escalation trigger does not fire; no `RF-VAL-003` tag is applicable.

## 4. Dividend Forecast & Discounting

The declared Q4 payment is discounted separately at one month (`t=1/12`). FY2027–FY2031 distributions use the mid-year convention (`t = 0.5, 1.5, …, 4.5`), appropriate for quarterly distributions received through each fiscal year.

| Cash-flow period | Distribution / Share | Discount Factor | PV / Share |
|---|---:|---:|---:|
| Q4 2026 declared | $0.530 | 0.9920 | $0.526 |
| FY2027 | $1.595 | 0.9530 | $1.520 |
| FY2028 | $1.590 | 0.8656 | $1.376 |
| FY2029 | $1.060 | 0.7862 | $0.833 |
| FY2030 | $1.060 | 0.7141 | $0.757 |
| FY2031 | $1.060 | 0.6486 | $0.688 |
| **PV of explicit distributions** |  |  | **$5.700** |

The calculation was executed as follows. It deliberately does not show a WACC blend or EV-to-equity bridge because both are invalid for this REIT DDM.

```text
$ ruby --disable-gems - <<'RUBY'
rf = 0.0494; erp = 0.0441; beta = 1.17; ke = rf + beta * erp
declared_q4 = 0.53; q4_t = 1.0 / 12.0
dividends = [1.595, 1.590, 1.060, 1.060, 1.060]; g = 0.015
shares = 26.529520; price = 15.53
pv_q4 = declared_q4 / (1 + ke) ** q4_t
pv_divs = dividends.each_with_index.map { |d, i| d / (1 + ke) ** (i + 0.5) }.sum
tv = dividends[-1] * (1 + g) / (ke - g)
pv_tv = tv / (1 + ke) ** (dividends.length - 0.5); value = pv_q4 + pv_divs + pv_tv
puts format('rf=%.4f%%; erp=%.4f%%; beta=%.2f; cost_of_equity=%.4f%%', rf*100, erp*100, beta, ke*100)
puts format('Q4_2026_declared_dividend=%.4f; t=%.6f; discount_factor=%.6f; pv=%.4f', declared_q4, q4_t, 1/(1+ke)**q4_t, pv_q4)
puts 'FY2027_to_FY2031_midyear_factors=' + dividends.each_index.map { |i| format('%.6f', 1/(1+ke)**(i+0.5)) }.join(', ')
puts format('pv_FY2027_to_FY2031_dividends_per_share=%.4f; pv_all_explicit_dividends_per_share=%.4f', pv_divs, pv_q4+pv_divs)
puts format('terminal_value_at_FY2031_per_share=%.4f; pv_terminal_per_share=%.4f', tv, pv_tv)
puts format('equity_value_per_share=%.4f; equity_value_m=%.4f; terminal_pct=%.2f%%', value, value*shares, pv_tv/value*100)
puts format('vs_price=%.2f%%; margin_of_safety=%.2f%%', (value-price)/price*100, (value-price)/value*100)
puts 'sensitivity_per_share'
[0.020, 0.015, 0.010].each do |gg|
  row = [ke-0.01, ke, ke+0.01].map do |kk|
    pv = declared_q4/(1+kk)**q4_t + dividends.each_with_index.map { |d, i| d/(1+kk)**(i+0.5) }.sum
    tv2 = dividends[-1]*(1+gg)/(kk-gg)
    format('%.2f', pv + tv2/(1+kk)**(dividends.length-0.5))
  end
  puts format('g=%.1f%%: %s', gg*100, row.join(' | '))
end
lo = 0.0201; hi = 0.30
100.times do
  kk = (lo + hi) / 2
  pv = declared_q4/(1+kk)**q4_t + dividends.each_with_index.map { |d, i| d/(1+kk)**(i+0.5) }.sum
  tv2 = dividends[-1]*(1+g)/(kk-g); val = pv + tv2/(1+kk)**(dividends.length-0.5)
  val > price ? lo = kk : hi = kk
end
puts format('same_path_price_implied_cost_of_equity=%.4f%%', (lo+hi)/2*100)
RUBY
rf=4.9400%; erp=4.4100%; beta=1.17; cost_of_equity=10.0997%
Q4_2026_declared_dividend=0.5300; t=0.083333; discount_factor=0.992014; pv=0.5258
FY2027_to_FY2031_midyear_factors=0.953031, 0.865607, 0.786203, 0.714083, 0.648578
pv_FY2027_to_FY2031_dividends_per_share=5.1742; pv_all_explicit_dividends_per_share=5.7000
terminal_value_at_FY2031_per_share=12.5109; pv_terminal_per_share=8.1143
equity_value_per_share=13.8143; equity_value_m=366.4857; terminal_pct=58.74%
vs_price=-11.05%; margin_of_safety=-12.42%
sensitivity_per_share
g=2.0%: 16.09 | 14.36 | 13.00
g=1.5%: 15.37 | 13.81 | 12.58
g=1.0%: 14.73 | 13.33 | 12.21
same_path_price_implied_cost_of_equity=9.0072%
```

## 5. Terminal Value

- **Method and formula:** Gordon-growth DDM: `TV = D_(n+1) / (k_e − g) = D_n × (1 + g) / (k_e − g)`. Here `D_(2032) = $1.060 × 1.015` and `k_e − g = 10.10% − 1.50% = 8.60 percentage points`.
- **Undiscounted terminal value at FY2031:** $12.511 per share.
- **PV of terminal value:** $8.114 per share.
- **Terminal value as a share of equity value:** 58.74%. This is below the 75% terminal-dominance trigger, but the FY2029–FY2031 one-estimate distribution path still makes intrinsic confidence Low.
- **Terminal economics:** No moat premium is included. The 1.5% nominal terminal growth is a fade to slow long-run distribution growth, not a claim of persistent excess return. A structural-decline / runoff terminal is not the base case because neither required trigger is evidenced: moat trajectory is not assessable, not eroding; industry disruption risk is scored 78/100, not ≤40. [Moat — NXRT, §5; Business Quality — NXRT, §1]

## 6. DDM Output

| Step | Value |
|---|---:|
| PV of explicit distributions | $5.700 / share |
| + PV of terminal value | $8.114 / share |
| **= DDM equity value** | **$13.814 / share** |
| × Fully diluted shares | 26.529520m |
| **= Equity value** | **$366.486m** |
| EV bridge / net debt deduction | Not applicable — DDM cash distributions are equity cash flows after property operations, financing and the Board's distribution decision. |
| Current price | $15.53 / share, pool-sourced with quote date unconfirmed |
| **DDM value vs current price** | **(11.05%)** |
| **Margin of safety** `(base value − price) / base value` | **(12.42%) — negative; no cushion on this model** |

The per-share result uses 26.529520m fully diluted shares: 25.549813m current common shares plus 0.979707m unvested RSUs, the conservative fully diluted construct established by the price-and-capital-structure anchor. [Price & Capital Structure — NXRT, §§2, 7]

**NAV cross-check, not a second valid method:** Capital IQ reports mean NAV/share of $34.02 (median $35.86, 5/5 estimates). The pool does not provide property-level fair values, property-level NOI, cap rates, or an NAV bridge to reproduce it. It is therefore a vendor comparator, not an independent value used in this DDM; its $34.02 mean is 146.3% above the $13.81 DDM point, a disagreement that cannot be averaged away. [Capital IQ Estimates export, Consensus — Market Summary, NAV/Share; Valuation Data Triage — NXRT, §6A]

## 7. Sensitivity Grid (Per-Share DDM Value)

Cost of equity across columns; terminal distribution growth down rows. Every cell has `k_e − g` well above 0.5pp, so none is invalid.

| Terminal growth | Cost of Equity 9.10% | Cost of Equity 10.10% | Cost of Equity 11.10% |
|---|---:|---:|---:|
| 2.0% | $16.09 | $14.36 | $13.00 |
| **1.5%** | **$15.37** | **$13.81** | **$12.58** |
| 1.0% | $14.73 | $13.33 | $12.21 |

The grid is the sensitivity output of the executed calculation in §4 and includes the declared Q4 2026 payment.

## 8. Intrinsic Read

**Base DDM intrinsic value is $13.81 per NXRT share**, versus the pool price of $15.53, a 11.05% price premium to the model; the sensitivity grid spans $12.21–$16.09. The dominant assumption is not terminal growth — terminal value is 58.74% of the result — but whether the consensus distribution cuts to $1.595 in FY2027 and then $1.060 from FY2029 are the right cash-flow path. The unrebuildable $34.02 vendor NAV is far above this DDM and prevents high confidence; absent property-level appraisal and cap-rate evidence, this is a Low-confidence equity-cash-flow cross-check, not a final fair-value conclusion.



---

## valuation / 05_reverse-dcf.md

_Source: `05_reverse-dcf.md`_

# Reverse DCF — What's Priced In — NXRT

NXRT is a U.S. GAAP, USD-reporting multifamily REIT. Its equity is valued directly, so this report reverses `04`'s dividend-discount model (DDM), not an enterprise-value / FCFF model: free cash flow (FCF), enterprise value (EV), WACC, and EBIT-margin solves are not the relevant valuation basis for this issuer. [Valuation Data Triage — NXRT, §§1A, 6A; Valuation Module Rules, Business-Type Method Map]

## 1. Inputs

| Input | Value | Source |
|---|---:|---|
| Current price | $15.53 per NXRT common share; **price-state: pool-verified**, quote date unconfirmed | [Price & Capital Structure — NXRT, §§1, 7; Capital IQ Financials export, Key Stats — Current Capitalization; Capital IQ Estimates export, Consensus — Market Summary] |
| Enterprise value | $1,976.863m, carrying-debt / strict-cash basis; informational only, not the DDM solve | [Price & Capital Structure — NXRT, §§4, 7] |
| Equity cash-flow base | Q4 2026 declared distribution $0.530/share; FY2027–FY2031 DDM distributions $1.595, $1.590, $1.060, $1.060 and $1.060/share | [Q3 2026 Form 10-Q, Dividends Declared, p.20; Intrinsic Dividend Discount Model — NXRT, §2] |
| Discount rate used | **10.10% cost of equity**, not WACC: `4.94% risk-free rate + 1.17 beta × 4.41% ERP` | [Intrinsic Dividend Discount Model — NXRT, §3] |
| Terminal growth | 1.50% distribution growth | [Intrinsic Dividend Discount Model — NXRT, §§2, 5] |
| Forecast horizon | Q4 2026 at one month, then FY2027–FY2031 at mid-year dates; five fiscal years | [Intrinsic Dividend Discount Model — NXRT, §4] |

The upstream DDM inputs above are carried verbatim: the declared Q4 payment remains fixed, the annual FY2027–FY2031 distribution path is the same Capital IQ mean-DPS path, the terminal-growth assumption is unchanged, and the mid-year discounting convention is unchanged. This is therefore an inversion of `04`, not a new DDM. The price is usable but has an unconfirmed quote date; that prevents a staleness calculation rather than changing its `pool-verified` state. [Price & Capital Structure — NXRT, §§1, 7; Intrinsic Dividend Discount Model — NXRT, §§2–4]

Evidence-integrity check: each relevant source/sheet has literal `warnings: []` in `numeric_reading_check`; the preserved scope is `repeated monetary separator patterns only; not semantic verification`, and coordinate convention is `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has no labelled extractor-warning annotation for the Q3 2026 Form 10-Q or Capital IQ Estimates `Consensus` extract. No warning token, source/extract reference, or LF-line/column span applies; the empty limited check is not independent verification. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q source and Capital IQ Estimates Report → Consensus sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extractor annotations]

## 2. Implied Expectations

The primary solve changes one variable only: an annual distribution-growth spread `u` applied to the `04` distribution path, so `D_t = D_t(04) × (1 + u)^t` for FY2027–FY2031 (`t = 1…5`). Q4 2026's declared $0.530 payment, the 10.10% cost of equity, the 1.50% terminal growth rate, the five-year horizon, and the mid-year convention are held fixed. This preserves `04`'s cash-flow timing and all its other mechanics while solving the distribution-growth requirement; it is an inference, not a company forecast.

| What the Price Implies | Solved Value |
|---|---:|
| Implied annual distribution-growth spread versus `04`'s FY2027–FY2031 path | **+3.02 percentage points per year** |
| Implied FY2027–FY2031 distributions/share | **$1.643, $1.687, $1.159, $1.194, $1.230** |
| Equivalent FY2026–FY2031 distribution CAGR | **(10.32%)** versus **(12.94%)** on `04`'s base path |
| Same-path level solve, preserving every annual change in `04`'s path | **1.129×**, or **12.9%** higher FY2027–FY2031 distributions than `04` |
| Implied years of above-GDP growth | Not applicable: the price-implied path still cuts the annual distribution overall. |
| Implied FCF / EBIT margin | Not applicable: a REIT equity-direct DDM does not solve FCFF or EBIT margin. |

The growth-spread solve implies a 22.5% FY2027 distribution decline from the FY2026 $2.120 annualized declared amount, then 2.7% growth in FY2028, a 31.3% fall in FY2029, and 3.0% growth in each of FY2030–FY2031. Thus the price does not require a return to historic distribution growth; it requires a less severe cash-flow decline than the vendor mean path in `04`. [Q3 2026 Form 10-Q, Dividends Declared, p.20; Capital IQ Estimates export, Consensus — DPS, FY2026–FY2031]

The nonlinear root was executed, not hand-calculated:

```text
$ python3 - <<'PY'
price=15.53; ke=0.100997; term_g=0.015; q4=0.53
base=[1.595,1.590,1.060,1.060,1.060]
def pv(u):
    d=[x*(1+u)**(i+1) for i,x in enumerate(base)]
    explicit=q4/(1+ke)**(1/12)+sum(x/(1+ke)**(i+.5) for i,x in enumerate(d))
    terminal=d[-1]*(1+term_g)/(ke-term_g)/(1+ke)**4.5
    return explicit+terminal
lo,hi=-.5,.5
for _ in range(200):
    mid=(lo+hi)/2
    if (pv(lo)-price)*(pv(mid)-price)<=0: hi=mid
    else: lo=mid
u=(lo+hi)/2
print(u, pv(u))
PY
0.030202843... 15.530000
```

## 2A. Implied Discount Rate — the dual solve (always run this)

| Solve | Held fixed | Solved value |
|---|---|---:|
| Implied cost of equity at `04`'s base-case distribution path | `04`'s Q4 2026 and FY2027–FY2031 distributions, 1.50% terminal growth, five-year mid-year convention | **9.01%** |
| `04`'s model cost of equity (for comparison) | — | **10.10%** |
| Ratio (implied ÷ model) | — | **0.892×** |

The mirror root was also executed: holding the exact `04` path fixed, `k_e = 9.0072%` returns the $15.53 price, versus $13.8143/share at the 10.0997% model rate. The 1.09-percentage-point gap is below the ~1.5× escalation threshold, and `04`'s equity-risk-premium and beta floors passed; this cuts toward a moderately lower required equity return or moderately higher distributions, not evidence that the market requires an unprecedented cash-flow collapse. Carry-forward for `04`'s Cost-of-Capital Reality Test: market-implied cost of equity **9.01%**, 1.09pp below the model's 10.10%. [Intrinsic Dividend Discount Model — NXRT, §§3, 3A, 4]

```text
$ python3 - <<'PY'
# Exact `04` cash path; bisection root in k_e
price=15.53; q4=.53; g=.015; d=[1.595,1.590,1.060,1.060,1.060]
def pv(k):
    return q4/(1+k)**(1/12)+sum(x/(1+k)**(i+.5) for i,x in enumerate(d))+d[-1]*(1+g)/(k-g)/(1+k)**4.5
lo,hi=g+.0001,.30
for _ in range(200):
    mid=(lo+hi)/2
    if (pv(lo)-price)*(pv(mid)-price)<=0: hi=mid
    else: lo=mid
print((lo+hi)/2)
PY
0.09007197...
```

## 3. Implied vs Achievable

| Implied Requirement | Company History (same metric · level · period) | Base-rate basis | Earnings-Module Evidence | Achievable? |
|---|---|---|---|---|
| Distribution CAGR of **(10.32%)** from FY2026 to FY2031; equivalently a 3.02pp annual uplift to `04`'s forward DPS path | Consolidated common-share DPS rose from **$1.40375 in FY2021 to $2.060 in FY2025**, a **10.06% CAGR**; FY2026 is $2.120 from $1.590 paid in 9M plus the $0.530 declared Q4 payment. The price-implied path is therefore a sharp reversal from the historic cash-distribution trend. [Capital IQ Estimates export, Consensus — DPS, FY2021–FY2026; Q3 2026 Form 10-Q, FFO/Core FFO/AFFO reconciliation, pp.31–33; Dividends Declared, p.20] | **Matched:** DPS per common share, consolidated single-segment REIT, FY2021–FY2025 actual history; FY2026 declared distribution is context, not an historical actual. No segment re-aggregation is needed because the sole reportable segment is NXRT. [Q3 2026 Form 10-Q, Note 11 — Segment Reporting] | FY2026 Core FFO guidance is $2.17–$2.27/share against $2.120 FY2026 DPS. But 2027 has $0.14/share sensitivity to a 25bp SOFR move after the swap ends, and the disclosed FY2026 vacancy and controllable-cost guide components are $0.08 and $0.07/share; these components overlap and cannot be summed. [Q3 2026 earnings call, prepared remarks, pp.5–6; Earnings Sensitivity — NXRT, §2] | **Stretch** |

The market's implied cash-distribution expectation is **fair but fragile**, not conservative. The absolute path is far below the FY2021–FY2025 DPS growth base rate, but it is still 12.9% above the `04` vendor-mean distribution path; that difference matters because the current operating record shows lower occupancy, rent pressure, higher costs, and material rate sensitivity. No moat is proven, so there is no evidence of a durable advantage that would make the higher payout path dependable. [Capital IQ Estimates export, Consensus — DPS, FY2021–FY2031; Q3 2026 Form 10-Q, Dividends Declared, p.20; Earnings Sensitivity — NXRT, §§2–6; Moat — NXRT, §§2, 5]

Market-ceiling check: skipped. A revenue total-addressable-market test is not meaningful for a REIT valued through an equity-direct DDM; this report does not force an operating-company revenue-TAM test onto NXRT. [Valuation Module Rules, Business-Type Method Map; Reverse DCF role instructions, Market-ceiling sanity check]

## 4. Robustness

| Cost of Equity | Implied Annual Distribution-Growth Spread to Justify $15.53 |
|---|---:|
| 9.10% (model rate −1pp) | 0.27% |
| **10.10% (model rate)** | **3.02%** |
| 11.10% (model rate +1pp) | 5.58% |

The available cash-base band is Capital IQ's low / mean / high DPS rows: only FY2027 and FY2028 have more than one estimate; FY2029–FY2031 are each a single $1.060 estimate. It is a sparse vendor range, not a measured probability distribution. [Capital IQ Estimates export, Consensus — DPS, FY2027–FY2031]

| Distribution Base Used in the Same Solve | FY2027–FY2031 DPS / Share | Implied Annual Distribution-Growth Spread |
|---|---|---:|
| Low | $1.200, $1.060, $1.060, $1.060, $1.060 | 4.48% |
| **Base (mean, used by `04`)** | **$1.595, $1.590, $1.060, $1.060, $1.060** | **3.02%** |
| High | $2.120, $2.120, $1.060, $1.060, $1.060 | 1.34% |

At the primary growth root, terminal value is 60.63% of the $15.53 price, so terminal growth is also stressed:

| Terminal Distribution Growth | Implied Annual Distribution-Growth Spread |
|---|---:|
| 1.0% | 3.99% |
| **1.5%** | **3.02%** |
| 2.0% | 2.00% |

The executed robustness roots span 0.27%–5.58% for a ±1pp cost-of-equity change (5.32pp), 1.34%–4.48% across the supplied DPS band (3.14pp), and 2.00%–3.99% for terminal growth of 1.0%–2.0% (1.99pp). On these source-bound ranges the result is more sensitive to the discount rate than to the DPS band; that finding is limited because FY2029–FY2031 each have only one DPS estimate.

```text
$ python3 - <<'PY'
# Same bisection root as §2; vary only the named input
cost_of_equity: 9.0997% -> 0.266151%; 10.0997% -> 3.020284%; 11.0997% -> 5.581951%
DPS base: low -> 4.475443%; mean -> 3.020284%; high -> 1.338199%
terminal_g: 1.00% -> 3.985585%; 1.50% -> 3.020284%; 2.00% -> 2.000560%
PY
```

## 5. What's-Priced-In Read

At $15.53, the market is pricing a FY2026–FY2031 distribution CAGR of about **(10.3%)**, or a **3.0pp** annual cash-distribution uplift versus `04`'s vendor-mean payout path, for five fiscal years. That is **fair but fragile**: it is much weaker than the FY2021–FY2025 10.1% DPS growth history, yet it asks for more cash than the forward vendor path while NXRT has no proven moat and faces rate, vacancy, rent and property-cost pressure. If `04`'s base payout path holds, its DDM is $13.81/share; if the higher implied path holds, or the appropriate equity return is closer to 9.01%, the current price reconciles. [Intrinsic Dividend Discount Model — NXRT, §§4, 6; Capital IQ Estimates export, Consensus — DPS, FY2021–FY2031; Earnings Sensitivity — NXRT, §§2–6; Moat — NXRT, §5]



---

## valuation / 06_sum-of-the-parts.md

_Source: `06_sum-of-the-parts.md`_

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



---

## valuation / 07_scenario-and-fair-value.md

_Source: `07_scenario-and-fair-value.md`_

# Scenario & Fair Value — NXRT

## 1. Method Summary

NXRT is a U.S. GAAP, USD multifamily REIT. The decision line is NXRT common stock on the NYSE. The valuation uses REIT-appropriate equity methods: forward price/Core FFO (P/FFO) and an equity-direct dividend-discount model (DDM), rather than an EV/EBITDA or FCFF model. [Valuation Data Triage — NXRT, §§1A, 6A; Valuation Module Rules, Business-Type Method Map]

| Method | Fair / Implied Value (per share) | Confidence | Weight | Why This Weight |
|---|---:|---|---:|---|
| Own-history multiples (02) | No fair value produced | Low / excluded | 0% | The six-observation, c.18-month history is explicitly not admissible as a scenario anchor; it is directional only, not a 3–5-year P/FFO or P/NAV reference. [Multiples — Own History — NXRT, §§2–4] |
| Relative / peers (03) | $21.09 | Low | 40% | This is the usable forward P/Core-FFO read: FY2026 Core FFO of $2.22 × a 9.5x risk-adjusted P/FFO. It is given less than half weight because the admitted pool lacks a peer-comps valuation dataset and the selected-peer multiple is web-sourced. [Relative Valuation — Peers — NXRT, §§4–5, 7] |
| Intrinsic DDM (04) | $13.81 | Low | 60% | The DDM directly values shareholder distributions and is a primary REIT method. It receives the greater weight because it incorporates the source-bound FY2027–FY2031 distribution-cut path, but FY2029–FY2031 estimates have only one contributor and the result cannot be validated against a rebuilt property NAV. [Intrinsic Dividend Discount Model — NXRT, §§2, 5–6, 8] |
| Reverse-DCF / reverse-DDM (05) | $15.53 implied price, not a value | Cross-check | n/a | It says the price requires distributions 12.9% above the DDM vendor-mean path, or a 9.01% cost of equity rather than 10.10%; it does not create a second fair-value input. [Reverse DCF — NXRT, §§2–2A, 5] |
| Sum-of-the-parts (06) | $21.09 sanity check, not an independent value | Excluded | 0% | NXRT is one reportable segment, so SOTP collapses to the same risk-adjusted 9.5x P/Core-FFO calculation used in `03`; weighting it would count the peer lens twice. [Sum-of-the-Parts — NXRT, §§1–5] |

Weights sum to 100% across the two valid, value-producing REIT methods: relative P/Core-FFO and equity-direct DDM. Own-history is zero-weight because its producer disowned the short series as a fair-value anchor; SOTP is zero-weight because it is a single-segment, duplicate sanity check. Reverse-DDM is a market-expectations cross-check, not a weighted value.

The Sector Cycle Reality Test is not a positive corroboration point. `02` is **not assessable** because there is no sector-level multiple history, while `03`'s limited 2023-to-2026 selected-peer screen changes only 0.4%, below the roughly 25% cycle-distortion trigger. Neither report emits `RF-VAL-001` or `RF-VAL-002`; the two methods therefore do not share a documented cycle-elevated/depressed anchor. [Multiples — Own History — NXRT, §5; Relative Valuation — Peers — NXRT, §6]

The relevant frozen-generation source/sheet `numeric_reading_check` entries carry literal `warnings: []` for the Q3 2026 Form 10-Q, Capital IQ Estimates `Consensus`, and Capital IQ Financials `Key Stats` / `Multiples` extracts. Its literal scope is `repeated monetary separator patterns only; not semantic verification`, with coordinates defined as `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has no labelled extractor-warning annotation for these extracts. There is therefore no warning token, source/extract reference, or LF-line/column span to carry forward; the limited empty check is not proof of numerical accuracy. [Frozen generation `manifest.json`, named source/sheet `numeric_reading_check`; frozen `corpus.txt`, labelled extractor annotations]

## 2. Triangulation & Reconciliation

**Headline finding: the full valid-method football field is $13.81–$21.09 per share, a 52.67% high-to-low spread.** That exceeds the 40% gate, so valuation confidence is capped at 55/100 for the synthesis even though both methods are usable. The disagreement is not smoothed away: the peer lens values one year of Core FFO at 9.5x, while the DDM capitalizes an estimated distribution path that cuts from $2.12 in FY2026 to $1.06 from FY2029. [Relative Valuation — Peers — NXRT, §5; Intrinsic Dividend Discount Model — NXRT, §§2, 6; Valuation Module Rules, Score Cap Rules]

| Method | Value / Range | Confidence | Weight | Why this weight |
|---|---:|---|---:|---|
| Own-history multiples (02) | No value — excluded | Low | 0% | Short-history exhibit only; not an admissible scenario-multiple anchor. [Multiples — Own History — NXRT, §§2–4] |
| Relative P/Core-FFO (03) | $21.09 | Low | 40% | Risk-adjusted 9.5x on management FY2026 Core FFO midpoint. The peer data gap and web-sourced multiple limit reliance. [Relative Valuation — Peers — NXRT, §§4–5, 7] |
| Equity-direct DDM (04) | $13.81 | Low | 60% | Valid REIT equity-cash-flow method, but it is driven by sparse long-dated distribution estimates and has no rebuilt-NAV corroboration. [Intrinsic Dividend Discount Model — NXRT, §§2, 5–8] |
| Reverse-DDM (05) | $15.53 implied, not a value | Cross-check | n/a | Indicates the price requires a less severe distribution decline than the DDM mean path. [Reverse DCF — NXRT, §§2, 5] |
| SOTP (06) | $21.09 sanity check — excluded | Low | 0% | One-segment collapse and the same 9.5x P/Core-FFO input as `03`; not independent. [Sum-of-the-Parts — NXRT, §§2–5] |

The mechanically weighted base is **$16.72 per share**: 60% × $13.8143 DDM plus 40% × $21.09 relative value. I give the DDM modestly more influence because it includes the expected distribution reductions rather than assuming peer-like FFO durability, but it is not allowed to erase the peer result: its low $13.81 value is itself an evidence-based warning about the required cash-distribution path. The base is therefore a reconciliation point, not evidence that the methods agree. The direct vendor-NAV read of $34.02 is not included because neither property-level values nor cap-rate assumptions are available to rebuild it. [Intrinsic Dividend Discount Model — NXRT, §§2, 6, 8; Relative Valuation — Peers — NXRT, §5; Valuation Data Triage — NXRT, §6A]

The following Bash calculation produced the weighted level, field spread, case levels, and price-relative measures:

```text
$ awk 'BEGIN { price=15.53; peer=21.09; ddm=13.8143; base=0.40*peer+0.60*ddm; baseffo=2.22; bullffo=2.27; bullmult=9.50; bearffo=2.17; bearmult=ddm/bearffo; bull=bullffo*bullmult; bear=bearffo*bearmult; printf "weighted_base=$%.4f/share\\n",base; printf "base_implied_p_core_ffo=%.4fx (FY2026 Core FFO $%.2f/share)\\n",base/baseffo,baseffo; printf "football_field=$%.4f to $%.4f; spread=%.2f%%\\n",ddm,peer,100*(peer-ddm)/ddm; printf "bull=$%.4f = $%.2f * %.4fx\\n",bull,bullffo,bullmult; printf "bear=$%.4f = $%.2f * %.4fx\\n",bear,bearffo,bearmult; printf "implied_upside_to_base=%.2f%%\\n",100*(base-price)/price; printf "margin_of_safety=%.2f%%\\n",100*(base-price)/base; printf "downside_to_bear=%.2f%%\\n",100*(price-bear)/price; }'
weighted_base=$16.7246/share
base_implied_p_core_ffo=7.5336x (FY2026 Core FFO $2.22/share)
football_field=$13.8143 to $21.0900; spread=52.67%
bull=$21.5650 = $2.27 * 9.5000x
bear=$13.8143 = $2.17 * 6.3660x
implied_upside_to_base=7.69%
margin_of_safety=7.14%
downside_to_bear=11.05%
```

## 3. Bull / Base / Bear Fair-Value Levels

All three headline cases use the same measure and period: **FY2026 management Core FFO per diluted share**. The valuation horizon is 12 months from 30 November 2026; FY2026 is used because it is the only forward Core-FFO measure defined by management. FY2027 vendor “Adjusted FFO” is not substituted: the supplied record does not bridge that vendor measure to Core FFO. [Guidance & Consensus — NXRT, §§1A–3; Q3 2026 earnings call, prepared remarks, p.6]

| Case | Fair Value / Share (point) | Forward Metric (Core FFO / share) | Multiple | Horizon | What Must Be True (operating drivers) |
|---|---:|---:|---:|---|---|
| Bull | **$21.57** | $2.27 — FY2026 management high end | 9.50x P/Core FFO | 12 months | Management reaches the top of its Core-FFO range and the market accepts the 9.5x risk-adjusted peer lens. That requires the vacancy, controllable-cost and utility/tax guide drags to be contained; those disclosed components cannot be added together. The 9.5x source is `03`, not an inadmissible own-history band. [Q3 2026 earnings call, p.6; Earnings Sensitivity — NXRT, §§2, 5; Relative Valuation — Peers — §§4–5] |
| Base | **$16.72** | $2.22 — FY2026 management midpoint | 7.53x P/Core FFO, implied by the 60% DDM / 40% peer blend | 12 months | The FY2026 midpoint is met, while the market gives partial rather than full credit to the peer P/FFO result because of floating-rate exposure, weak same-store results and no proven moat. The 7.53x is a transparent reconciliation multiple, not an observed historical normal. [Q3 2026 earnings call, p.6; Relative Valuation — Peers — §§4–5; Intrinsic Dividend Discount Model — §§2, 6; Moat — NXRT, §5] |
| Bear | **$13.81** | $2.17 — FY2026 management low end | 6.37x P/Core FFO, **implied** by $13.8143 DDM ÷ $2.17 | 12 months | The lower guide is met and the market values the equity on `04`’s lower distribution path: FY2027 DPS $1.595 and FY2029–FY2031 DPS $1.060. This is an explicit cross-metric reconciliation: the value-producing model discounts dividends, while the stated 6.37x merely expresses its equity value on the same FY2026 Core-FFO basis as the other rows; it is not a separately observed P/FFO reference. [Q3 2026 earnings call, p.6; Intrinsic Dividend Discount Model — §§2, 4–6] |

The Bear is deliberately not labelled a fully evidenced through-cycle trough. NXRT is cyclically exposed to supply, occupancy, rent and rates, but the frozen record does not provide a prior-recession-year Core FFO/dividend trough together with a matching P/FFO or property-NAV basis. It therefore supports a lower-guidance/DDM downside level, not a claimed historical-cycle floor. The source check needed to upgrade it is an admitted prior-downturn annual filing or equivalent property-NAV evidence; no value is invented in its absence. [Business Quality — NXRT, §§1, 4; External Dependency — NXRT, §§1–3; Earnings Sensitivity — NXRT, §§2, 6]

**Structural / permanent-impairment check:** the trigger fires because the moat verdict is **“No moat proven,”** although the trajectory is **not assessable**, not confirmed eroding, and the business-quality disruption score is 78 rather than the ≤40 disruption threshold. The appropriate REIT reset would be an impaired NAV built from lower recurring NOI and a higher property capitalization rate. That calculation is **Not assessable from available data**: the pool has no property-level fair-value/NOI/cap-rate bridge, and the unrebuildable Capital IQ NAV/share is only a vendor comparator. Accordingly, no unsupported structural-reset amount is substituted for the 12-month Bear; this missing avoid-ruin floor and its source check must be carried to the master risk/kill-criteria layer. The weighted DDM already carries no moat premium and a 1.5% terminal distribution-growth assumption, but it does not create the required impaired-NAV bridge. [Moat — NXRT, §5; Business Quality — NXRT, §1; Intrinsic Dividend Discount Model — §§2, 5–6; Valuation Data Triage — NXRT, §6A]

## 4. Margin of Safety & Downside (two separate metrics)

The $15.53 price is pool-verified, though its underlying quote date is not printed. It unlocks the price-relative calculations, but their precision is limited by the unconfirmed as-of date; no fresher pool or indicative quote is supplied for a re-anchor. [Price & Capital Structure — NXRT, §§1, 7]

| Metric | Value |
|---|---:|
| Current price | $15.53 — pool-verified; quote date unconfirmed |
| Base-case fair value (point) | $16.72 |
| Bear-case fair value | $13.81 |
| Implied upside to base case = (base FV − price) / price | 7.69% |
| **Margin of safety** = (base FV − price) / base FV — the cushion | **7.14%** |
| **Downside to bear** = (price − bear FV) / price — *inverted: higher = worse* | **11.05%** |

Margin of safety and downside-to-bear are separate calculations. The 7.14% cushion only applies if the $16.72 base is correct; the 11.05% inverted downside uses the $13.81 bear value and does not measure the same risk.

## 5. Warranted-Multiple Check

The base’s implied 7.53x FY2026 P/Core-FFO is below the 9.5x risk-adjusted peer valuation and only modestly above the roughly 7.0x price-to-guidance read. That restraint is warranted by 12.85x strict net debt/LTM EBITDA, a largely floating-rate debt structure, Q3 same-store NOI down 8.2%, and no proven moat; the FFO denominator already captures current earnings weakness, while the multiple discount addresses durability and financing risk. [Price & Capital Structure — NXRT, §5; Relative Valuation — Peers — §§3–5; Q3 2026 Form 10-Q, Item 3, p.42; Moat — NXRT, §5]

Value-trap risk remains: the price is below the weighted base by 7.69%, but the DDM is below the price and the model field exceeds 40%. No management-governance ownership input was supplied to this specialist, so `RF-OWN-004` status is not assessed here; a re-rating is not assumed to be an entitlement.

## 6. Fair-Value Read

NXRT’s 12-month levels are **$21.57 bull, $16.72 base, and $13.81 bear** per NYSE-listed common share. At the $15.53 pool-verified price, the base case gives a **7.14% margin of safety** and the DDM-derived Bear gives **11.05% downside-to-bear (inverted)**; the quote date is unconfirmed. The answer is driven slightly more by the $13.81 DDM than by the $21.09 peer P/Core-FFO result, but their 52.67% spread caps confidence. The biggest swing factor is whether distributions follow the DDM’s cuts while rates, occupancy, concessions and property costs remain adverse, or whether management reaches its Core-FFO range and the market accepts the 9.5x peer-based multiple. [Intrinsic Dividend Discount Model — NXRT, §§2, 6, 8; Relative Valuation — Peers — §5; Earnings Sensitivity — NXRT, §§2, 5–6]



---

## valuation / 08_strategic-rerating.md

_Source: `08_strategic-rerating.md`_

# Strategic Rerating — NXRT

## 1. Pivot & observable event

**Issuer / line / as-of:** NexPoint Residential Trust, Inc. common stock, **NXRT · NYSE · USD**, assessed as of 30 November 2026. The $15.53 pool-verified price has no printed quote date. [Valuation Price & Capital Structure — NXRT, §§1, 7]

**Applicability: Not applicable — no evidenced strategic pivot.** The Q3 2026 filing describes NXRT's existing model as value-add multifamily investing in the Southeast and Southwest and describes a continuing externally managed advisory arrangement dated March 2015. It does not identify a newly adopted strategy, a pivot baseline, or dated before-and-after milestones. [Q3 2026 Form 10-Q, Note 1 (Organization and Description of Business), pp.6–7]

The current occupancy, pricing, expense, asset-sale, and buyback actions are a response to a weak apartment cycle, not evidence of a new business model. Management calls its current plan an effort to restore occupancy and reports an intended pair of Midtown Crossing with possible dispositions; neither has a disclosed segment P&L, return-on-capital bridge, or completed milestone. [Q3 2026 earnings call, prepared remarks, pp.6–8]

The fibre/resident-amenity rollout is the only plausible candidate for a new economics vector. Management reported about $0.4m of Q3 operating profit from the platform, but in the same Q&A described the rollout's then-current effect on NOI as net-neutral and gave no matched capital spend, cohort retention, incremental NOI, or payback disclosure. It is an operating initiative, not a testable company pivot. [Q3 2026 earnings call, Q&A, p.9]

**Multiple and event definition:** Current FY2026 consensus P/FFO is 7.49x ($15.53 / $2.074). No credible pivot-specific target multiple, denominator bridge, baseline date, or sustained-success condition is disclosed, so no future rerating event can be defined. The $21.57 bull, $16.72 base, and $13.81 bear values in `07` are valuation cases, not pivot milestones. [Multiples — Own History — NXRT, §1; Scenario & Fair Value — NXRT, §§3, 6]

## 2. Three-pillar evidence board

| Pillar | Metric / scope / period | Same-period prior year | Latest | Original milestone | Bull evidence | Bear evidence / gaps | Source | Winning side (Bull / Bear / Mixed / Unknown) |
|---|---|---:|---:|---|---|---|---|---|
| Strategic catalyst execution | Resident-amenity / fibre rollout; Q3 2026 | Not disclosed on a matched prior-period platform basis | Management stated about $0.4m Q3 operating profit; it also said the rollout was then net-neutral to NOI | Not disclosed — no dated pivot baseline or target | Revenue can arise in other revenue and amenity-fee lines | No matched invested capital, cohort, retention, incremental NOI, or payback; the same management answer describes net-neutral NOI during rollout | [Q3 2026 earnings call, Q&A, p.9] | Unknown |
| Strategic catalyst execution | Same-store occupancy and effective monthly rent; Q3 | 93.6%; $1,497 | 92.9%; $1,487 | Not applicable — operating recovery, not a pivot milestone | September occupancy recovered from August after pricing actions | Occupancy was 70bp lower and effective rent 0.7% lower year on year; management cut price and raised concessions | [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, pp.28–29; Q3 2026 earnings call, pp.6–7] | Bear |
| Margin profile & capital efficiency | Same-store NOI / margin; 35-property pool, Q3 | $38.819m / 62.2% | $35.649m / 57.5% | Not applicable — no new-business margin target | Management says some expense was brought forward to improve turns, readiness and amenities | NOI fell $3.170m and margin fell 469bp; property operating expense alone added 266bp of pressure | [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store Properties, pp.27–29; Earnings Margin Drivers — NXRT, §§7–8] | Bear |
| Margin profile & capital efficiency | Core FFO per diluted share; Q3 | $0.70 | $0.52 | Not applicable — no pivot earnings target | Management reports renewal and conversion indicators improving | Core FFO fell 26%; FY2026 midpoint guidance was reduced from $2.25 to $2.22 | [Q3 2026 earnings call, prepared remarks, pp.5–7] | Bear |
| Legacy risk & friction | Reportable-segment structure | One segment | One segment, Residential REIT | Not applicable — no legacy/new-business separation | A single segment avoids a hidden lower-value legacy division | It also prevents proof that a new initiative is replacing or improving legacy profits; segment ROIC and pivot contribution are not assessable | [Q3 2026 Form 10-Q, Note 11 (Segment Reporting); Segment Map — NXRT, §§1–3] | Unknown |
| Legacy risk & friction | Funding and survival capacity | Same-period comparison not used; Q3 2025 matched leverage not supplied | 12.90x strict net debt / EBITDA; balance-sheet verdict Stretched | Not applicable — no pivot funding plan | No principal due within 12 months | Conditional facility access, unmeasurable covenant headroom, and a zero-operating-inflow bound that is short before an EBITDA decline constrain any delayed investment payoff | [Balance-Sheet-Survival Synthesis — NXRT, §§1, 3, 5] | Bear |

**Pillar finding — execution:** The small amenity-platform profit is not enough to offset the direct contradiction that management describes the contemporaneous NOI effect as net-neutral. The primary operating series also weakened: occupancy and effective rent were both below the same quarter last year. [Q3 2026 earnings call, pp.6–7, 9]

**Pillar finding — financial quality:** The $3.170m same-store NOI decline is fully explained by $0.421m lower revenue, $2.667m higher operating expenses, and $0.082m lower miscellaneous income. That is a reported operating deterioration, not an unproven transition cost that can be excluded from a pivot model. [Earnings Margin Drivers — NXRT, §§7–7A]

**Pillar finding — legacy/friction:** NXRT has no separately disclosed legacy and new business. A claim that fibre or value-add work is changing group economics would require a matched new-business profit and capital base that the company does not disclose. The operating and strategic evidence therefore cannot overcome the survival module's Stretched verdict or the governance module's weak-stewardship verdict. [Balance-Sheet-Survival Synthesis — NXRT, §1; Management-Governance Synthesis — NXRT, §§1–1A]

## 3. Net economic value & priced-in test

**Economic bridge: incomplete.** The required pivot bridge cannot be built: new-business operating profit, legacy operating-profit change, and transition-cost allocation are each **Not proven from available data**. The known group same-store NOI change is instead:

`$35.649m latest NOI − $38.819m prior-year NOI = $(3.170)m`

`$(0.421)m lower revenue − $2.667m higher operating expense − $0.082m lower miscellaneous income = $(3.170)m.`

This arithmetic reconciles the group operating decline but does not attribute any portion to fibre, value-add work, or a strategic change. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store Properties, pp.27–29; Earnings Margin Drivers — NXRT, §§7–7A]

**Cash and funding burden:** Reported trailing FCF is **$(37.997)m = $74.386m CFO − $112.383m total real-estate additions**. This is not labelled cash after interest because cash-interest classification is unresolved. The survival read reports $1,575.350m strict net debt, 12.90x strict net debt / EBITDA, conditional 15.5–16.0 months of reported-basis runway, and no assessable covenant headroom. No funding runway is disclosed for a separate pivot. [Balance-Sheet-Survival Synthesis — NXRT, §§1, 5]

**What is priced in:** The reverse-DDM says $15.53 requires FY2027–FY2031 distributions 12.9% above its vendor-mean DDM path, or a 9.01% cost of equity rather than the DDM's 10.10%. That is a fragile distribution path, but it is not evidence that the market is pricing a strategic pivot. [Reverse DCF — NXRT, §§2–5]

**Multiple, sector, and mix effects:** NXRT is a single reportable residential-REIT segment, so SOTP collapses to the consolidated read; there is no segment mix rerating to separate. The valid-method field remains $13.81–$21.09 per share, a 52.67% spread that caps valuation confidence at 55. The short own-history series has only six observations and is inadmissible as a rerating anchor. [Sum-of-the-Parts — NXRT, §§1–5; Scenario & Fair Value — NXRT, §§1–2; Multiples — Own History — NXRT, §§2–5]

There is no proven variant perception yet. The possible amenity upside is management commentary without a capital-to-profit bridge, while the market can already observe weak property results, leverage, and the distribution path.

## 4. What changed

**First assessment / no comparable prior assessment available.** No prior completed strategic-rerating assessment for this exact NXRT · NYSE line was available in the permitted current-run inputs.

The new evidence in this assessment does not establish a pivot. It shows a continuing value-add strategy and a currently small amenity initiative alongside weaker reported property metrics. The conclusion is an abstention because the required event is absent, not a changed judgment about an earlier rerating probability. [Q3 2026 Form 10-Q, Note 1, pp.6–7; Q3 2026 earnings call, pp.5–9]

## 5. Next checkpoints & disconfirmation

| Window / evidence | Bullish test | Bearish test | Comparable and threshold discipline |
|---|---|---|---|
| FY2026 results, estimated earnings-release date 23 Feb 2027 | A disclosed, matched bridge for the amenity/value-add programme: capital deployed, incremental revenue, incremental NOI, and a repeatable return or payback, together with a named baseline | No such bridge, or higher spend without demonstrated incremental NOI and retention | The currently supplied FY2026 management guide is Core FFO $2.17–$2.27 and same-store NOI (5.1)% to (3.6)%; it is a full-year guide, not a pivot confirmation threshold. The Q4 implied Core FFO is $0.30–$0.40 after $1.87 reported for 9M 2026, but no like-for-like Q4 2025 **Core** FFO has been supplied. Do not call a guide result a year-on-year pivot success without that comparable. [Guidance & Consensus — NXRT, §§1A–3] |
| Next same-store quarterly disclosure; date not proven in the frozen evidence | Occupancy and effective rent improve year on year without greater concessions or cost escalation, while the company separately reports the amenity investment and NOI contribution | Occupancy, rent, or NOI continue to fall, or concessions/costs rise to support occupancy | Q3 2026's valid like-for-like baseline is 92.9% occupancy, $1,487 effective rent, and 57.5% NOI margin versus Q3 2025's 93.6%, $1,497, and 62.2%. A proposed future threshold must compare the matching quarter and same-store pool; no annual figure may substitute. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, pp.27–29] |
| Credit-facility documentation; no publication date proved | Executed numerical covenants show meaningful headroom and the company details a funded capital plan | Facility availability or headroom weakens, or the company cannot substantiate covenant terms | No numeric headroom trigger is set: the filing gives covenant categories and compliance but not thresholds, tested values, covenant EBITDA, springing triggers, or cures. The required source check is the executed facility agreement or latest amendment. [Balance-Sheet-Survival Synthesis — NXRT, §§1, 6] |

**Killer risk:** an externally managed, highly levered REIT continues to spend or acquire assets before it demonstrates property-level recovery and funding capacity. The survival module's partial pro-forma bound is already short under a zero-operating-inflow assumption, and governance identifies asset-linked adviser incentives plus $30.088m of disclosed related/affiliate expense in 9M 2026. The zero-inflow result is a bound, not a forecast. [Balance-Sheet-Survival Synthesis — NXRT, §§1, 3; Management-Governance Synthesis — NXRT, §§1, 1A]

**What would change this view:** a dated strategic decision that changes the business economics, a pre-change baseline, and at least two comparable reported periods showing incremental NOI/FFO, capital employed, and a funding plan that does not rely on unmeasured covenant capacity.

## 6. Assessment

- **Execution direction:** Not applicable as a strategic-pivot assessment. The latest reported operating direction is negative: Q3 same-store NOI margin declined 469bp and Core FFO per diluted share declined 26% year on year. [Earnings Margin Drivers — NXRT, §§3, 7; Q3 2026 earnings call, p.6]
- **Valuation Impact: Neutral — no evidenced strategic pivot.** This is not a statement that the stock cannot move or that the existing valuation cases are balanced. It means no company-specific strategic change has been shown to warrant a new multiple.
- **Data sufficiency:** **65/100 — useful but incomplete** for deciding that no pivot event is presently evidenced. The current filing and call cover operating actions, but no dated pivot baseline, new-business P&L, invested-capital base, cohort economics, or milestone disclosure exists. The annual 10-K is also absent from the frozen pool.
- **Confidence:** **70/100** in the abstention. The conclusion rests on a direct description of the continuing strategy, not an assumption that no initiative exists. Confidence is capped by the absence of annual historical disclosures and separately reported initiative economics.
- **Probability basis and complement:** Unavailable. A numeric probability and its complement would imply a defined future conjunction; no such event, target multiple, or operating-quality milestone exists.
- **Limits for valuation synthesis:** retain the $13.81–$21.09 valid-method spread and 55 valuation-confidence cap; retain the Stretched balance-sheet verdict and unassessable covenant headroom; retain weak governance (41.0/100; 24.6/100 confidence-adjusted) and the high related-party exposure flags. No strategic-rerating score lifts those caps. [Scenario & Fair Value — NXRT, §2; Balance-Sheet-Survival Synthesis — NXRT, §1; Management-Governance Synthesis — NXRT, §1]

**Extraction-integrity note:** Relevant frozen sources carry the literal `warnings: []` in `numeric_reading_check`; its literal scope is `repeated monetary separator patterns only; not semantic verification`, and its coordinates are `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled extractor annotation for these sources. Thus no warning token, source/extract reference, or LF-line/column span applies; the limited empty check is not independent verification. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q source; Capital IQ Financials `Key Stats` / `Multiples` and Estimates `Consensus` sheets `numeric_reading_check`; frozen `corpus.txt`]

Rerating Probability Score: Not assessable — no evidenced strategic pivot, target multiple, or testable event | Event: Not defined; the existing value-add model and unbridged amenity rollout do not meet the pivot test | Horizon: Not applicable | Basis: unavailable
