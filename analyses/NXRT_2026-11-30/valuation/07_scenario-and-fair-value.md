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
