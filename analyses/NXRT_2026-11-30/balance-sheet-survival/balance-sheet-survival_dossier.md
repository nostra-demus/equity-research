# balance-sheet-survival Module Dossier — NXRT

> Deterministic, lossless concatenation of every artifact in this module — the module synthesis and every specialist output, in order. Generated mechanically (no LLM rewriting), so nothing is omitted or paraphrased. This is the module's "see everything" tier; the module's decision lives in `99_*-synthesis.md` and the short read in `balance-sheet-survival_memo.md`.

- Generated: 2026-11-30T18:05:26Z
- Module folder: `balance-sheet-survival`
- Contents: 1 module synthesis + 7 specialist outputs = 8 files

## Table of Contents

- [balance-sheet-survival — module synthesis](#balance-sheet-survival-module-synthesis) — `99_balance-sheet-survival-synthesis.md`
- [balance-sheet-survival / 00_solvency-data-triage.md](#balance-sheet-survival-00-solvency-data-triage-md) — `00_solvency-data-triage.md`
- [balance-sheet-survival / 01_capital-structure-and-leverage.md](#balance-sheet-survival-01-capital-structure-and-leverage-md) — `01_capital-structure-and-leverage.md`
- [balance-sheet-survival / 02_maturity-wall-and-refinancing.md](#balance-sheet-survival-02-maturity-wall-and-refinancing-md) — `02_maturity-wall-and-refinancing.md`
- [balance-sheet-survival / 03_liquidity-runway.md](#balance-sheet-survival-03-liquidity-runway-md) — `03_liquidity-runway.md`
- [balance-sheet-survival / 04_coverage-and-covenants.md](#balance-sheet-survival-04-coverage-and-covenants-md) — `04_coverage-and-covenants.md`
- [balance-sheet-survival / 05_off-balance-sheet-and-contingencies.md](#balance-sheet-survival-05-off-balance-sheet-and-contingencies-md) — `05_off-balance-sheet-and-contingencies.md`
- [balance-sheet-survival / 06_downside-stress-test.md](#balance-sheet-survival-06-downside-stress-test-md) — `06_downside-stress-test.md`


---

## balance-sheet-survival — module synthesis

_Source: `99_balance-sheet-survival-synthesis.md`_

# Balance-Sheet-Survival Module — NXRT (Synthesis)

## Abstract

NXRT’s leverage is very high and worsening: strict net leverage—debt after cash divided by EBITDA, an operating-earnings measure—rose from 11.04x in FY2023 to 12.90x at September 2026; the conservative October pro forma is 13.12x before acquired-property EBITDA. No principal is due within 12 months, but $79.145m matures in June 2028 and 90.56% of debt in 2031, leaving refinancing exposed. Reported-basis liquidity covers 15.5–16.0 months of partial gross obligations, but covenant headroom (distance to breach) is unmeasurable and most liquidity is facility availability. The zero-operating-inflow bound breaks at a 0% EBITDA decline; at −30% to −40%, interest cover falls to 1.28x–1.10x. Verdict: **Stretched**. [Q3 2026 Form 10-Q, Note 4 and Note 12; Capital IQ Financials, LTM Sep. 2026]

## 1. Solvency Verdict

- **Verdict:** **Stretched**
- **Net leverage (net debt / EBITDA):** **12.90x reported** = $1,575.350m strict net debt (carrying debt less cash only) / $122.099m standard TTM Capital IQ EBITDA; **12.55x** on $125.558m normalised FY2021–FY2025 EBITDA. The partial October pro forma is **13.12x** = $1,608.350m strict net debt / $122.615m LTM EBITDA, with no EBITDA credit for the acquired property because it was not disclosed. [Q3 2026 Form 10-Q, Consolidated Balance Sheets and Note 12; Capital IQ Estimates, actual quarterly EBITDA; Capital IQ Financials, Income Statement, FY2021–FY2025 and LTM Sep. 2026]
- **Liquidity runway:** **15.5–16.0 months, conditional and incomplete**, on the 30 September partial gross-obligations basis. In-hand cash plus trading securities cover about 2.3 months; the rest depends on the revolver. The October draw reduces pro-forma committed liquidity from $139.255m to $106.255m. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, Note 4 and Note 12; Capital IQ Financials, Balance Sheet and Cash Flow, Sep./LTM Sep. 2026]
- **Cash-finance-cost bridge:** Reported FCF (free cash flow, cash from operations less total capital spending) was **$(37.997)m** = $74.386m cash from operations (CFO) − $112.383m real-estate additions. The source-bound sidecar's $74.4m `ltm_ocf_m` reconciles by rounding; its $72.7m levered-FCF fact is a different vendor measure and is not substituted. Cash-interest classification inside or outside CFO is unresolved, so reported FCF is not labelled cash after interest. The runway instead uses a **gross-obligations** bound and counts $79.743m LTM cash interest once as a cash use; reported FCF is not also subtracted. The October-draw stress overlay raises that one-time cash-interest use to $81.776m. [Q3 2026 Form 10-Q, Statements of Cash Flows, p. 5; Capital IQ Financials, Cash Flow, LTM Sep. 2026; frozen `ciq_facts.json`, `ltm_ocf_m` and `levered_fcf_m`, status `present`; Q3 2026 Form 10-Q, Note 12]
- **Maturity wall (% within 24 months):** **4.88%** = $79.145m / $1,622.674m contractual principal; **0.00%** is due within 12 months, while **90.56%** = $1,469.425m falls due in 2031. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, pp. 8–10]
- **Tightest covenant + headroom:** **Not assessable.** The filing names maximum leverage, minimum fixed-charge coverage, tangible-net-worth, debt-yield, cash-reserve and payout tests, but gives no thresholds, tested values, covenant EBITDA definition, springing trigger or cure rights. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10]
- **Stress break point (EBITDA decline that breaks it):** **0% on the partial pro-forma zero-operating-inflow gross-obligations bound**, which is short by $(0.039)–$(3.365)m before any EBITDA haircut. This is a bound, not a cash-flow forecast. The actual covenant break point is not assessable. At −40% EBITDA plus a 200-basis-point (2-percentage-point) rate shock, interest cover falls to 0.77x and the bound shows a $(28.619)–$(31.945)m deficit. [Q3 2026 Form 10-Q, Note 4, Note 12 and Item 3; Capital IQ Financials, LTM Sep. 2026]
- **Solvency strength /100:** **28** — leverage is above 12x and rising, while LTM EBITDA/interest is below 2x. [Capital IQ Financials, FY2023–LTM Sep. 2026]
- **Liquidity runway /100:** **35** — reported runway is 15.5–16.0 months, but most of it is another facility draw and the pro-forma bound is already slightly short. [Q3 2026 Form 10-Q, Note 4 and Note 12; Liquidity Runway, §§3–5]
- **Refinancing risk /100 (higher = worse; inverted):** **76** — the 12-month wall is zero, but the 2028 facility is not self-funded on the reported-FCF basis and 90.56% of debt is concentrated in 2031. [Q3 2026 Form 10-Q, Note 4; Capital IQ Financials, Cash Flow, LTM Sep. 2026]
- **Covenant headroom /100:** **Not assessable**
- **Downside resilience /100:** **18** — the selected bound fails before an EBITDA decline, and the −40% plus 200bp case has 0.77x interest cover. [Downside Stress Test, §§2–4]
- **Data quality /100:** **65** — recent debt, maturity, cash-flow and availability data are present, but covenant terms, leases, pension/OPEB and several contingencies are incomplete. [Solvency Data Triage, §§3–6]
- **Overall usefulness /100:** **72** — the leverage, wall, availability and stress outputs are usable, but covenant failure cannot be tested; the score is capped at 75. [Balance-Sheet-Survival `MODULE_RULES.md`, Score Cap Rules]
- **Biggest solvency risk:** Survival depends on continued access to a covenant-conditioned facility whose thresholds and cash-reserve requirement are undisclosed; after the known October draw, the zero-operating-inflow gross-obligations bound is already short by $(0.039)–$(3.365)m. [Q3 2026 Form 10-Q, Note 4 and Note 12; Downside Stress Test, §§2–4]

## 1A. Module Disconfirmation

- **Strongest bear point:** Partial pro-forma strict net leverage is 13.12x, EBITDA/interest is only 1.83x, and the gross-obligations bound has a small deficit before any EBITDA decline. [Q3 2026 Form 10-Q, Note 12; Capital IQ Financials, Income Statement and Cash Flow, LTM Sep. 2026]
- **Strongest bull point:** No principal matures within 12 months, only 4.88% matures within 24 months, and the filing reported $118.855m of facility availability before the October draw. [Q3 2026 Form 10-Q, Note 4—Credit Facility and Schedule of Debt Maturities, p. 10]
- **Single killer risk:** Loss of facility availability through an undisclosed cash-reserve, leverage or fixed-charge test would remove the main liquidity source; only $20.400m of cash and trading securities was on hand at quarter-end. [Q3 2026 Form 10-Q, Consolidated Balance Sheets and Note 4; Capital IQ Financials, Balance Sheet, Sep. 2026]
- **Disconfirming evidence already visible:** Management reported facility compliance at 30 September 2026 and there is no 12-month principal wall. That argues against calling a current default proven, but it does not establish headroom or remove the 2028/2031 refinancing exposure. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

## 2. Specialist Roll-Up

| Specialist | Verdict Line | Biggest Finding |
|---|---|---|
| solvency-data-triage | **Partial**; covenant headroom is not assessable and overall usefulness is capped at 75. | The Q3 filing supplies debt, maturities, cash flow, availability and hedges, but not numerical covenant terms or covenant EBITDA. [Q3 2026 Form 10-Q, Note 4; Solvency Data Triage, §§3–6] |
| capital-structure-and-leverage | **Very high and worsening leverage.** | Reported strict net debt is $1,575.350m and net debt/standard EBITDA rose from 11.04x in FY2023 to 12.90x at September 2026. [Q3 2026 Form 10-Q, Consolidated Balance Sheets; Capital IQ Financials, FY2023–LTM Sep. 2026] |
| maturity-wall-and-refinancing | **Exposed — depends on open markets.** | Nothing is due within 12 months, but the $79.145m facility is due in June 2028 and $1,469.425m, or 90.56% of debt, matures in 2031. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10] |
| liquidity-runway | **15.5–16.0 months of conditional, incomplete runway.** | Only $20.400m of the $139.255m quarter-end liquidity was cash/trading securities; $118.855m was facility availability conditioned on continued compliance. [Q3 2026 Form 10-Q, Consolidated Balance Sheets and Note 4; Capital IQ Financials, Balance Sheet, Sep. 2026] |
| coverage-and-covenants | **Weak coverage; covenant headroom not assessable.** | LTM EBITDA/interest is 1.88x, EBIT/interest is 0.42x and (EBITDA − all reported real-estate additions)/interest is 0.16x; actual covenant thresholds are absent. [Capital IQ Financials, Income Statement and Cash Flow, LTM Sep. 2026; Q3 2026 Form 10-Q, Note 4] |
| off-balance-sheet-and-contingencies | **Quantified items are small, but the maximum is incomplete.** | At least $4.000m is quantified as a $2.000m letter of credit plus a $2.000m funded self-insurance allocation; construction orders, NLMF funding, leases and pension/OPEB are not fully sized. [Q3 2026 Form 10-Q, Note 4 and Note 10; Capital IQ Financials, Pension/OPEB] |
| downside-stress-test | **The structure is not independently self-funding on the selected bound.** | The partial pro-forma gross-obligations bound breaks at 0% EBITDA decline; at −40% plus 200bp, interest cover is 0.77x and the deficit is $(28.619)–$(31.945)m. [Q3 2026 Form 10-Q, Note 12 and Item 3; Capital IQ Financials, LTM Sep. 2026] |

## 3. Reconciliation

- **EBITDA basis:** Capital structure uses $122.099m, the sum of four actual quarterly Capital IQ EBITDA readings. Coverage and stress use the source-bound LTM workbook value of $122.615m, which reconciles to the deterministic sidecar's $122.6m after rounding. The $0.516m, or 0.4%, gap is retained as a vendor-definition difference; the two numbers are not blended. Headline reported leverage stays on `01`'s $122.099m basis, while stress stays on `06`'s $122.615m basis. [Capital IQ Estimates, actual quarterly EBITDA; Capital IQ Financials, Income Statement, LTM Sep. 2026; frozen `ciq_facts.json`, `ltm_ebitda_m`, status `present`]
- **CIQ balance-sheet facts:** The sidecar's status-`present` $1,591.2m `total_debt_m` reconciles to the filing's $1,591.153m carrying debt after rounding. Its $1,570.8m `net_debt_m` reconciles to the $1,570.753m **broad** figure that also nets $4.597m of trading securities. It does not replace the $1,575.350m **strict** filing basis used in the headline. [Frozen `ciq_facts.json`, `total_debt_m` and `net_debt_m`, source refs to Capital IQ Financials→Balance Sheet; Q3 2026 Form 10-Q, Consolidated Balance Sheets]
- **Debt and maturity basis:** The FY2025 Capital IQ detail reports $1,591m principal, $122m due in 2028 and about 5.6 years of weighted-average maturity (WAM), the debt-weighted time until repayment. The later Q3 2026 filing reports $1,622.674m contractual principal, $112.962m due in 2028 and 4.88 years WAM. The filing is newer and primary, so its schedule wins; the unresolved $9.0m 2028-bucket difference is not averaged away. [Capital IQ Financials, Capital Structure Details, FY2025; Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]
- **Reported versus post-quarter position:** Liquidity `03` measures 30 September and gives $139.255m and 15.5–16.0 months. Stress `06` incorporates the known $33.0m October facility draw and $32.0m acquisition, reducing facility availability and raising strict net debt; the synthesis uses the September measure for the reported runway and the October partial pro forma for the survival break point. It gives no acquired-property EBITDA credit because none was disclosed. [Q3 2026 Form 10-Q, Note 12—Subsequent Events, p. 20]
- **Liquidity failure versus current distress:** The stress specialist's 0% break is a zero-operating-inflow gross-obligations bound selected because reported FCF is negative and its classifications are unresolved. It is not a forecast of zero rent or zero CFO. It proves dependence on operating cash, spending control and facility access, but not a current cash default; that distinction supports **Stretched**, not a proven **Distress risk**, while covenant headroom remains unknown. [Capital IQ Financials, Cash Flow, LTM Sep. 2026; Liquidity Runway, §§2–5; Downside Stress Test, §§1–4]
- **Numeric-reading control:** Every relevant filing and workbook source/sheet in the exact-generation manifest has the literal token `warnings: []`, with scope `repeated monetary separator patterns only; not semantic verification`; the corpus contains no labelled extractor annotation. There is therefore no warning token, source/extract reference or LF-line/Unicode-column span to carry forward. The empty, limited check is not proof of numeric accuracy. [Frozen generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen generation `corpus.txt`]

## 3A. Fragility Map (what breaks first)

| Fragility Driver | Indicator | Current Status | Why It Matters |
|---|---|---|---|
| Maturity concentration | % due within 24m | 4.88% = $79.145m; 90.56% = $1,469.425m is due in 2031. [Q3 2026 Form 10-Q, Note 4] | The near wall is limited, but the 2031 wall is highly concentrated and must be refinanced or repaid. |
| Availability liquidity | usable liquidity vs uses | $139.255m at quarter-end; $106.255m partial pro forma after the October draw. Only $20.400m was cash/trading securities; the rest is facility availability. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, Note 4 and Note 12; Capital IQ Financials, Balance Sheet] | The main cushion adds debt and depends on continued covenant compliance and an undisclosed cash-reserve test. |
| Covenant illusion risk | covenant EBITDA vs reported | Contractual thresholds, tested values, covenant EBITDA and addback limits are not disclosed. [Q3 2026 Form 10-Q, Note 4] | Management's compliance statement cannot establish distance to breach. |
| Floating-rate sensitivity | floating % net of hedges | 97.96% of partial pro-forma principal is legally floating; $192.5m is swapped and $1.5bn has SOFR caps at an 8.01% weighted-average strike. [Q3 2026 Form 10-Q, Note 5 and Item 3] | A 200bp shock adds $28.580m in the stress bound before management action. |
| Structural subordination | HoldCo debt vs upstreaming | $1,543.529m of mortgages sits at property subsidiaries; the OP facility is guaranteed by NXRT. Property-to-OP upstream limits are not disclosed. [Q3 2026 Form 10-Q, Note 4] | Property lenders have first claims on collateral, while cash movement to service OP obligations is not fully mapped. |
| Contingent accelerants | CoC puts / cross-default | $2.0m letter of credit; construction orders and NLMF funding are unquantified; full cross-default/change-of-control terms are not disclosed. [Q3 2026 Form 10-Q, Note 4 and Note 10] | Undisclosed triggers or reserves could cut facility availability faster than the headline liquidity suggests. |

## 4. Score Cap Application

| Cap Trigger | Applied? (Y/N) | Affected Score | Final Cap |
|---|---|---|---|
| No debt maturity schedule | N — filing schedule is available | Solvency strength | max 70 not applied |
| No covenant disclosure | Y — categories and compliance are disclosed, but numerical terms and covenant EBITDA are absent | Covenant headroom; Overall usefulness | Not assessable; usefulness max 75 |
| No cash flow statement | N — nine-month filing and LTM vendor cash flow are available | Liquidity runway | max 50 not applied |
| Only annual data (no interim) | N — Q3 2026 Form 10-Q is available | Solvency strength | max 75 not applied |
| No EBITDA base (stress not run) | N — source-bound LTM EBITDA is available and stress ran | Downside resilience; Overall usefulness | Not assessable / max 70 not applied |
| Off-balance-sheet exposures undisclosed for a known levered name | Y — lease, pension/OPEB, construction-order and NLMF maximums are not fully sized | Solvency strength | max 75 |
| Revolver exists but availability unknown | N — filed availability is disclosed | Liquidity runway | max 60 not applied |
| Covenant headroom relies on assumed covenant-EBITDA addbacks | N — actual headroom is withheld, not built on assumed addbacks | Covenant headroom | max 60 not applied |
| HoldCo has material debt but upstreaming constraints unclear | N — no standalone HoldCo debt is disclosed; property/OP structure is flagged separately | Solvency strength | max 70 not applied |

The active numerical caps do not change the selected 28 solvency-strength score or 72 overall-usefulness score; they prevent stronger conclusions and leave covenant headroom unscored. [Balance-Sheet-Survival `MODULE_RULES.md`, Score Cap Rules; Solvency Data Triage, §§5–6; Off-Balance-Sheet & Contingencies, §5]

## 5. Survival Summary

NXRT has $1,622.674m of reported contractual principal and $1,575.350m of strict net debt; reported strict net leverage rose from 11.04x in FY2023 to 12.90x at September 2026, while the partial October pro forma reaches 13.12x without acquired-property EBITDA credit. [Q3 2026 Form 10-Q, Note 4 and Note 12; Capital IQ Financials, FY2023–LTM Sep. 2026] On the backward-looking reported-FCF basis, the $79.145m June 2028 maturity is not self-funded by $15.803m cash plus $(37.997)m LTM FCF; the larger $1,469.425m 2031 wall leaves the structure dependent on refinancing, retained cash or evidenced asset sales. [Q3 2026 Form 10-Q, Consolidated Balance Sheets and Note 4; Capital IQ Financials, Cash Flow, LTM Sep. 2026] Quarter-end partial runway is 15.5–16.0 months, but only about 2.3 months comes from cash/securities and the tightest covenant is not assessable. [Q3 2026 Form 10-Q, Note 4; Capital IQ Financials, Balance Sheet] The October pro-forma zero-operating-inflow bound breaks at 0% EBITDA decline; this is a conservative bound, not a forecast of zero operating cash. At a 30–40% EBITDA decline, interest cover falls to 1.28x–1.10x, so a normal recession is not independently survivable on this evidence without continued facility access, operating cash beyond the bound, spending/distribution cuts or an asset sale; at −40% plus 200bp, cover falls to 0.77x and the bound shows a $(28.619)–$(31.945)m deficit. [Downside Stress Test, §§2–4]

## 6. What Would Change The Solvency Verdict?

| Current Verdict | What Would Strengthen It | What Would Weaken It | Data Needed |
|---|---|---|---|
| Stretched | Executed terms showing wide covenant and cash-reserve headroom; extension or replacement of the June 2028 facility; sustained positive CFO-minus-total-capex FCF; and lower strict net leverage than the current 12.90x reported / 13.12x partial pro-forma levels. | A fall in drawable availability, a thin actual covenant cushion, weaker cash conversion, failure to extend or replace the 2028 facility, or a rate shock approaching the +200bp case. | **Single highest-value request:** current executed Credit Facility agreement or latest amendment, including numerical thresholds, tested definitions, reserves, springing terms and cure rights. |

## 6A. Survival Playbook (non-speculative levers)

- **Facility extension:** The $200m facility has a one-year extension option, but it is conditional and is not treated as secured refinancing. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10]
- **Asset sales:** Management discussed broker opinions and possible property sales, but no signed sale, authorised proceeds or timing is disclosed; no proceeds are credited. [Q3 2026 earnings-call transcript, Q&A, pp. 10–11]
- **Buybacks:** A $150m repurchase authorisation is discretionary and no buyback is committed in the runway, so avoiding repurchases preserves cash; this is not a debt-repayment plan. [Q3 2026 earnings-call transcript, Q&A, pp. 11–12]
- **Capex cuts:** The evidence gives maintenance/replacement and value-add categories but does not establish how much can be cut without harming the properties; no saving is credited. [Q3 2026 Form 10-Q, MD&A—Capital Expenditures and Value-Add Program, pp. 38–39]
- **Covenant amendment:** No amendment history or lender-waiver evidence was identified in the supplied specialist outputs; none is credited. [Solvency Data Triage, complete inventory; Q3 2026 Form 10-Q, Note 4—Credit Facility]

## 7. Note To The Final Synthesizer

- Reported gross contractual principal is $1,622.674m and strict net debt is $1,575.350m; reported strict net leverage is 12.90x and has worsened from 11.04x in FY2023. The partial October pro forma is 13.12x without acquired-property EBITDA credit. [Q3 2026 Form 10-Q, Note 4 and Note 12; Capital IQ Financials, FY2023–LTM Sep. 2026]
- No principal is due within 12 months; $79.145m, or 4.88%, is due within 24 months, and $1,469.425m, or 90.56%, is concentrated in 2031. No committed replacement financing is disclosed. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]
- Reported-basis runway is 15.5–16.0 months, but $118.855m of $139.255m quarter-end liquidity was facility availability. After the known October draw, partial pro-forma liquidity is $106.255m, including $85.855m of facility availability. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, Note 4 and Note 12; Capital IQ Financials, Balance Sheet]
- Carry the cash-finance-cost qualifier: reported FCF is $(37.997)m = $74.386m CFO − $112.383m total real-estate additions; cash-interest classification is unresolved. The selected gross-obligations bound counts cash interest once as a use and does not subtract FCF. Do not relabel reported FCF as cash after interest or deduct interest a second time. [Q3 2026 Form 10-Q, Statements of Cash Flows; Capital IQ Financials, Cash Flow, LTM Sep. 2026]
- The tightest covenant and its headroom are **Not assessable**. The filing gives categories and asserted compliance, not thresholds, tested actuals, covenant EBITDA, springing triggers or cure rights. [Q3 2026 Form 10-Q, Note 4—Credit Facility]
- The largest quantified contingent build is **at least $4.000m = $2.000m letter of credit + $2.000m funded self-insurance allocation**. Rehabilitation purchase orders, NLMF funding of up to 10% of undisclosed project costs, leases and pension/OPEB are not fully sized. The specialist output contains no standalone `RF-OBS-001` tag. [Q3 2026 Form 10-Q, Note 4 and Note 10; Capital IQ Financials, Pension/OPEB; Off-Balance-Sheet & Contingencies, complete output]
- The stress structure first fails the partial pro-forma zero-operating-inflow gross-obligations bound at 0% EBITDA decline; actual covenant failure remains not assessable. At −40% EBITDA plus 200bp, interest cover is 0.77x and the bound shows a $(28.619)–$(31.945)m deficit. [Downside Stress Test, §§2–4]
- Active partial-data caps: covenant headroom is Not assessable; overall usefulness is capped at 75; incomplete off-balance-sheet sizing caps solvency strength at 75. The final scores are already below those numerical caps.
- The single highest-value missing source is the current executed Credit Facility agreement or latest amendment with numerical covenant terms and definitions.
- **Explicit handoff:** The master synthesizer's “Balance Sheet and Survival Test” section should defer to this synthesis. Use these stress break points in the downside scenario and risk register; the master, not this module, assigns probabilities.

## 8. Simple Summary

- NXRT has $1,622.674m of reported principal debt and $1,575.350m of strict net debt. Reported net debt/EBITDA is 12.90x; the partial October pro forma is 13.12x. [Q3 2026 Form 10-Q, Note 4 and Note 12; Capital IQ Financials, LTM Sep. 2026]
- Nothing matures within 12 months. $79.145m is due in June 2028, and $1,469.425m is concentrated in 2031. Replacement financing is not committed. [Q3 2026 Form 10-Q, Note 4]
- Reported-basis runway is 15.5–16.0 months, but only about 2.3 months is backed by cash and trading securities; most of the cushion is another facility draw. [Q3 2026 Form 10-Q, Note 4; Capital IQ Financials, Balance Sheet]
- Covenant headroom is not assessable. The filing says NXRT complied but does not show the thresholds, tested values or covenant EBITDA. [Q3 2026 Form 10-Q, Note 4]
- Quantified contingencies are at least $4.000m, built from a $2.000m letter of credit and $2.000m funded insurance allocation; several other items remain unquantified. [Q3 2026 Form 10-Q, Note 4 and Note 10]
- The zero-operating-inflow bound breaks before any EBITDA decline. At −30%, −40% and −60% EBITDA, interest cover falls to 1.28x, 1.10x and 0.73x; at −40% plus 200bp, it is 0.77x. [Downside Stress Test, §§2–4]
- No current credit-rating report is in the pool. The key gap is the executed facility agreement or latest amendment. [Solvency Data Triage, §§2–6]
- This module is useful for the master synthesizer, but its overall-usefulness score is capped at 75 because actual covenant headroom cannot be measured. [Balance-Sheet-Survival `MODULE_RULES.md`, Score Cap Rules]



---

## balance-sheet-survival / 00_solvency-data-triage.md

_Source: `00_solvency-data-triage.md`_

# Solvency Data Triage — NXRT

## 1. File Inventory

Frozen evidence binding was used exclusively. The exact-generation manifest records every listed source as status “ok”; there are no failed, fallback-text, missing-dependency, or Drive-pointer sources. Both Q3 2026 Form 10-Q PDFs are byte-identical duplicates but are inventoried separately. No external/ documents exist in the frozen raw snapshot or manifest, so no external evidence was used.

Each relevant source or workbook sheet has a version-1 numeric_reading_check with zero warnings, and the corpus has no labelled extractor-warning annotation. This check covers only repeated monetary-separator patterns; an empty warning list is not evidence that all numbers are accurate. There are therefore no unresolved reading-warning tokens, source/extract references, or LF-line/column spans to carry forward.

| Filename | Type | Period Covered | Last Modified | Solvency Relevance |
|---|---|---|---|---|
| NexPoint Residential Trust Inc NYSE NXRT Board Members.rtf | Capital IQ board export | Current; no as-of date stated inside export | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Competitors.rtf | Capital IQ competitors export | Recently disclosed relationships; latest underlying LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Financials.xls (parent) | Capital IQ multi-tab financial workbook; 13 sheets | FY2020–FY2025 plus Q3/LTM Sep. 30, 2026 where shown | 2026-11-30 19:53 IST (snapshot metadata, not period) | High |
| Financials.xls — Key Stats (1/13; 94×9) | CIQ financial/statistics tab | FY2022–FY2028; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Income Statement (2/13; 98×7) | CIQ income-statement tab | FY2021–FY2025; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Balance Sheet (3/13; 81×7) | CIQ balance-sheet tab | Dec. 31, 2021–2025; Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Cash Flow (4/13; 72×7) | CIQ cash-flow tab | FY2021–FY2025; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Multiples (5/13; 91×9) | CIQ trading-multiples tab | Q2 2025–Nov. 25, 2026 | 2026-11-30 19:53 IST (parent) | Low |
| Financials.xls — Historical Capitalization (6/13; 42×7) | CIQ capitalization tab | Q2 2025–Q3 2026; pricing through Nov. 4, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Capital Structure Summary (7/13; 85×7) | CIQ debt/capital-structure tab | FY2024, FY2025, and Q3 2026 | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Capital Structure Details (8/13; 93×10) | CIQ fixed-income/debt-detail tab | FY2025, as reported | 2026-11-30 19:53 IST (parent) | High |
| Financials.xls — Ratios (9/13; 160×7) | CIQ ratios tab | FY2021–FY2025; LTM Sep. 30, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Supplemental (10/13; 30×7) | CIQ supplemental-financial-data tab | FY2020–FY2025 | 2026-11-30 19:53 IST (parent) | Low |
| Financials.xls — Industry Specific (11/13; 113×7) | CIQ REIT/FFO data tab | FY2020–FY2025 | 2026-11-30 19:53 IST (parent) | Medium |
| Financials.xls — Pension OPEB (12/13; 15×6) | CIQ pension/OPEB tab | No data available | 2026-11-30 19:53 IST (parent) | High — disclosed data gap |
| Financials.xls — Segments (13/13; 90×7) | CIQ segments tab | FY2020–FY2025 | 2026-11-30 19:53 IST (parent) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Products.rtf | Capital IQ products export | References FY2025/FY2026 Form 10-Ks, but no filing is supplied | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Professionals.rtf | Capital IQ officers/professionals export | Current; no as-of date stated inside export | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |
| NexPoint Residential Trust Inc NYSE NXRT Suppliers.rtf | Capital IQ suppliers/creditor export | Recently disclosed relationships within two years | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| NexPoint Residential Trust, Inc., Q2 2026 Earnings Call, Aug 04, 2026.pdf | Earnings-call transcript | Q2 2026; Aug. 4, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| NexPoint Residential Trust, Inc., Q3 2026 Earnings Call, Nov 03, 2026.pdf | Earnings-call transcript | Q3 2026; Nov. 3, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls (parent) | Capital IQ multi-tab estimates workbook; 7 sheets | FY2026–FY2035 estimates/revisions where shown | 2026-11-30 19:53 IST (snapshot metadata, not period) | Medium |
| EstimatesReport.xls — Consensus (1/7; 500×55) | CIQ consensus tab | FY2026–FY2031; FY2026 release dated Feb. 23, 2027 | 2026-11-30 19:53 IST (parent) | Medium |
| EstimatesReport.xls — Recent Changes (2/7; 265×10) | CIQ estimate-revisions tab | Through Nov. 18, 2026 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Guidance (3/7; 201×53) | CIQ guidance tab | Current FY2026; latest item Nov. 3, 2026 | 2026-11-30 19:53 IST (parent) | Medium |
| EstimatesReport.xls — Multiples (4/7; 24×7) | CIQ forward-multiples tab | FY2026–FY2031 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Surprise (5/7; 216×46) | CIQ surprise-history tab | FY2015–FY2025 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Trends (6/7; 310×20) | CIQ estimates-trends tab | FY2026–FY2035 | 2026-11-30 19:53 IST (parent) | Low |
| EstimatesReport.xls — Revisions (7/7; 485×16) | CIQ estimates-revisions tab | Current FY2026–FY2031, one- to 12-month windows | 2026-11-30 19:53 IST (parent) | Low |
| NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026) (1).pdf | SEC quarterly filing; duplicate | Quarter ended Sep. 30, 2026; filed Nov. 4, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | High |
| NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf | SEC quarterly filing | Quarter ended Sep. 30, 2026; filed Nov. 4, 2026 | 2026-11-30 19:53 IST (snapshot metadata, not period) | High |
| NexPoint_Residential_Trust_Inc_-_Form_8-A12B(Aug-18-2025).pdf | SEC security-registration filing | Aug. 18, 2025 | 2026-11-30 19:53 IST (snapshot metadata, not period) | Low |

The relationship sidecar is a tier-5 vendor graph, not a filing. It identifies named creditor relationships but is explicitly limited to recently disclosed supplier relationships; it does not establish the complete lender group or debt terms. The graph records no likely-group counterparty rows. [Capital IQ Suppliers export, recently disclosed relationships only; relationships.json scope notes]

## 2. Most Recent Sources

| Source Type | Filename | Period / As-of | Age (months) |
|---|---|---|---|
| Annual filing (debt + contingency notes) | Not in frozen pool; Q3 2026 Form 10-Q only refers to the FY2025 Form 10-K | FY ended Dec. 31, 2025; filing absent | 11 |
| Quarterly filing | NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf | Q3 2026 ended Sep. 30, 2026 | 2 |
| Debt / capital-structure export | Financials.xls — Capital Structure Summary | Q3 2026 / Sep. 30, 2026 | 2 |
| Fixed-income / maturities export | Financials.xls — Capital Structure Details; Q3 2026 Form 10-Q Note 4 provides the newer primary maturity schedule | FY2025 vendor detail; Sep. 30, 2026 filing schedule | 11; 2 |
| Cash flow statement | Q3 2026 Form 10-Q — Consolidated Statements of Cash Flows | Nine months ended Sep. 30, 2026 | 2 |
| Covenant / credit-agreement disclosure | Q3 2026 Form 10-Q — Note 4, Credit Facility | Sep. 30, 2026; covenant types and asserted compliance only | 2 |
| Credit rating report | Not in frozen pool | Not assessable | N/A |

The quarterly filing says the audited FY2025 financial statements and notes were filed on Feb. 26, 2026, but it also says some footnotes are omitted from the 10-Q. That reference does not make the absent 10-K available evidence. [Q3 2026 Form 10-Q, Note 2]

## 3. Solvency Usability Check

| Requirement | Available? (Y/N) | Source | Why It Matters |
|---|---|---|---|
| Balance sheet (recent) | Y | [Q3 2026 Form 10-Q, Consolidated Balance Sheets] | Debt, cash, and equity base |
| Debt note (amounts by type) | Y | [Q3 2026 Form 10-Q, Note 4 (Debt)] | The debt stack and seniority |
| Maturity schedule | Y | [Q3 2026 Form 10-Q, Note 4, Schedule of Debt Maturities] | The maturity wall and refinancing exposure |
| Cash flow statement | Y | [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows] | CFO/FCF for runway and coverage |
| Committed / undrawn facility detail | Y | [Q3 2026 Form 10-Q, Note 4, Credit Facility] | True liquidity beyond cash |
| Interest expense detail | Y | [Q3 2026 Form 10-Q, Statements of Operations and Cash Flows] | Coverage ratios |
| Covenant disclosure | N | [Q3 2026 Form 10-Q, Note 4, Credit Facility] lists covenant categories and says the company was compliant, but not the numerical thresholds, tested amounts, or covenant EBITDA definition | Headroom to a breach |
| Lease detail (operating/finance) | N | [Q3 2026 Form 10-Q, Note 2] says certain annual footnotes are omitted; no lease-obligation note is supplied | Debt-like obligations |
| Pension / OPEB funded status | N | [CIQ Financials → Pension/OPEB, “No Data Available”] | Off-balance-sheet obligation |
| Commitments & contingencies note | Y | [Q3 2026 Form 10-Q, Note 10 (Commitments and Contingencies)] | Guarantees, LCs, litigation, tax claims |
| Credit ratings | N | No rating-agency report in frozen pool | Refinancing access and cost |
| EBITDA base (for stress test) | Y | CIQ facts sidecar: $122.6m LTM EBITDA; [CIQ Financials → Income Statement “EBITDA” (LTM 12 months Sep. 30, 2026)] | Required for the survival stress test |
| Business type (operating / bank / insurer / REIT / HoldCo-OpCo) | Y — REIT-like | [Q3 2026 Form 10-Q, Note 1 (Organization and Description of Business)] | Selects the correct framework; recurring maintenance capex and fixed charges must be included |
| Revolver terms + availability / borrowing base | Y | [Q3 2026 Form 10-Q, Note 4, Credit Facility] gives commitment, drawn balance, letters of credit, availability, term, and security; no borrowing-base limitation is disclosed | Determines usable liquidity and springing covenants |
| Covenant EBITDA definition (addbacks / caps) | N | No executed credit agreement, compliance certificate, or covenant calculation is in the pool | Prevents “fake headroom” |
| HoldCo / OpCo structure disclosure | Y | [Q3 2026 Form 10-Q, Note 1] | The OP is identified as the operating partnership; standalone HoldCo debt is not disclosed in the supplied evidence |
| Hedging / swaps disclosure | Y | [Q3 2026 Form 10-Q, Note 5 (Derivative Financial Instruments and Hedging Activities)] | Floating-rate exposure net of hedges |
| Change-of-control / cross-default / rating triggers | N | [Q3 2026 Form 10-Q, Note 4] describes some default consequences but not complete facility terms | Hidden accelerants to distress |

The CIQ debt and cash workbook readings are tier-5 vendor references. Any downstream analysis that uses them must retain the CIQ source and basis and reconcile them to the Q3 filing rather than relabel them as filed numbers. The CIQ net-debt field is a vendor basis that may include liquid investments, so strict net debt must be rebuilt from the filing. [CIQ facts sidecar, net_debt_m source_ref; Q3 2026 Form 10-Q, Consolidated Balance Sheets]

## 4. Cross-Module Availability

| Cross-Module Output | Available? (Y/N) |
|---|---|
| business-model/10_external-dependency.md | Y |
| business-model/11_capital-allocation-governance.md | Y |
| business-model/03_segment-map.md | Y |
| earnings/01_historical-financials.md | Y |
| earnings/06_earnings-quality.md | Y |
| earnings/03_margin-drivers.md | Y |

## 4A. Jurisdiction & Reporting Regime

| Item | Detected Value | Evidence |
|---|---|---|
| Primary listing country | United States | [Q3 2026 Form 10-Q, cover page] |
| Exchange | NYSE Texas, Inc.; ticker NXRT | [Q3 2026 Form 10-Q, cover page] |
| Filing regime (US SEC / India SEBI-LODR / UK / Other) | US SEC | [Q3 2026 Form 10-Q, cover page] |
| Reporting standard (US GAAP / IFRS / Ind AS) | US GAAP | [Q3 2026 Form 10-Q, Note 2; CIQ Estimates Consensus, header] |
| Reporting currency (USD / INR / …) | USD | [Q3 2026 Form 10-Q, financial-statement headers] |
| Document language(s) | English | [Q3 2026 Form 10-Q; CIQ workbooks] |

## 5. Partial-Data Flags

| Missing Data | Applies? (Y/N) | Affected Agents | Cap Applied |
|---|---|---|---|
| No debt maturity schedule | N | 02, 06 | None — the Q3 2026 filing has a debt-maturity schedule |
| No covenant disclosure | Y — categories and asserted compliance are disclosed, but numerical thresholds, tested values, and covenant-EBITDA terms are absent | 04, 06 | Covenant headroom not assessable; overall usefulness max 75; covenant-headroom confidence is capped because addback quality cannot be tested |
| No cash flow statement | N | 03, 04, 06 | None — the nine-month cash-flow statement is present |
| No undrawn-facility disclosure | N | 03 | None — availability is disclosed in the Q3 2026 filing |
| No interest-expense detail | N | 04 | None — operating-statement and cash-interest disclosures are present |
| No EBITDA base | N | 06 | None — $122.6m LTM EBITDA is present in the CIQ facts sidecar and source workbook; it remains a tier-5 vendor reading pending filing reconciliation |

## 6. Sufficiency Verdict

- **Verdict:** Partial
- **Reason:** The Q3 2026 10-Q supplies the recent balance sheet, debt stack, maturity schedule, cash-flow statement, facility availability, interest detail, hedging, and contingencies, but it does not supply numerical covenant thresholds, actual tested values, or the covenant-EBITDA definition needed to measure headroom or test a covenant breach in stress.
- **Sections that can run:** capital structure; maturity wall; liquidity; coverage excluding numerical covenant headroom; contingencies; stress test with covenant-breach output withheld.
- **Active partial-data caps:**
  - Covenant headroom is Not assessable; overall module usefulness is capped at 75.
  - Covenant-EBITDA addbacks, caps, cure rights, springing-covenant mechanics, and complete change-of-control/cross-default terms are Not proven from available data.
- **Critical missing items:**
  - The current executed Credit Facility agreement/amendment or a matching compliance certificate with numerical covenant thresholds, actual tested amounts, covenant-EBITDA definition, addback caps, cure rights, and springing-covenant terms.
  - The FY2025 Form 10-K/annual filing, which the 10-Q says contains omitted footnotes; lease and pension/OPEB detail are consequently not proven from available data.
  - A current rating-agency report and complete debt-default/change-of-control terms are not in the pool.
- **Single highest-value missing document:** Current executed Credit Facility agreement or latest amendment.



---

## balance-sheet-survival / 01_capital-structure-and-leverage.md

_Source: `01_capital-structure-and-leverage.md`_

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



---

## balance-sheet-survival / 02_maturity-wall-and-refinancing.md

_Source: `02_maturity-wall-and-refinancing.md`_

# Maturity Wall & Refinancing — NXRT

## 1. Maturity Schedule

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts are USD millions of **contractual principal** at 30 September 2026; they therefore differ from the $1,591.153m carrying-debt balance used for strict net debt in `01`. The filing's maturity schedule includes scheduled amortization as well as maturity payments. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

| Period | Amount Due | % of Total Debt | Instrument(s) | Source |
|---|---:|---:|---|---|
| Within 12 months (to 30 Sep 2027) | $0.000 | 0.00% | None scheduled | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]
| Year 2 (1 Oct 2027–30 Sep 2028) | $79.145 | 4.88% | Secured OP credit facility due 30 Jun 2028; a one-year extension is conditional, not assumed | [Q3 2026 Form 10-Q, Note 4—Credit Facility and Schedule of Debt Maturities, pp. 10–11]
| Year 3 (1 Oct 2028–30 Sep 2029) | $33.817 | 2.08% | Residences at West Place fixed-rate mortgage due 1 Oct 2028 | [Q3 2026 Form 10-Q, Note 4—Mortgage Debt and Schedule of Debt Maturities, pp. 8–10]
| Year 4 (1 Oct 2029–30 Sep 2030) | $0.000 | 0.00% | None scheduled | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]
| Year 5 (1 Oct 2030–30 Sep 2031) | $0.000 | 0.00% | None scheduled | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]
| Thereafter | $1,509.712 | 93.04% | $813.545 due 1 Oct 2031 + $655.880 due 1 Dec 2031 + $40.287 Sedona mortgage due 1 Feb 2033 | [Q3 2026 Form 10-Q, Note 4—Mortgage Debt and Schedule of Debt Maturities, pp. 8–10]
| **Total** | **$1,622.674** | **100.00%** | **$1,543.529 mortgages + $79.145 credit facility** | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

The source-bound CIQ sidecar reports its `debt_maturity_wall` fact as `present`: “dated debt 1,591 of 1,591 total principal by maturity — 2028 122; 2031 1,469; nearest 2028-06-30, WAM ~5.6y from 2025-12-31; 1,557 floating / 34 fixed,” sourced to `CIQ Financials→Capital Structure Details (latest as-reported block: Principal Due × Maturity × Floating Rate; leases carry no maturity)`. That workbook block is FY2025, whereas the Q3 2026 filing is later and primary. Its $1,591m total and $122m 2028 bucket materially differ from the current filing's $1,622.674m contractual total and $112.962m 2028 bucket; the $31.5m total gap is similar in size to the filing's financing-cost/fair-value carrying adjustment, but the $9.0m maturity-bucket gap is not reconciled from available data. The current filing is used for this schedule; the two bases are not blended. [Frozen `ciq_facts.json`, `debt_maturity_wall`, status `present`, source_ref as quoted; Capital IQ Financials workbook, Capital Structure Details, FY2025; Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

The frozen-generation Q3 2026 Form 10-Q source and the Capital IQ Capital Structure Details sheet each carry the literal `numeric_reading_check` token `warnings: []`; its scope is `repeated monetary separator patterns only; not semantic verification`. The corpus has no labelled extractor annotation for either source, so there is no warning token, extract reference, or LF-line/Unicode-column span to carry forward. This limited empty check is not proof that every amount is correct. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q and Capital Structure Details `numeric_reading_check`; frozen generation `corpus.txt`]

## 2. Maturity Profile Metrics

| Metric | Value |
|---|---:|
| Weighted-average maturity (years) | 4.88 years |
| % due within 12 months | 0.00% = $0.000 / $1,622.674 |
| % due within 24 months | 4.88% = $79.145 / $1,622.674 |
| % due within 36 months | 6.96% = $112.962 / $1,622.674 |
| Largest single maturity year (and amount) | 2031: $1,469.425 (90.56% of total) |

Weighted-average maturity (WAM) is the debt-weighted time until principal falls due: `[(79.145 × 1.75) + (33.817 × 2.00) + (813.545 × 5.00) + (655.880 × 5.17) + (40.287 × 6.34)] / 1,622.674 = 4.88 years`, measured from 30 September 2026 to the filed contractual dates. A 4.88-year average therefore hides a highly concentrated 2031 wall rather than a smooth annual ladder. [Q3 2026 Form 10-Q, Note 4—Mortgage Debt and Schedule of Debt Maturities, pp. 8–10]

## 3. Rate Exposure

| Metric | Value | Source |
|---|---:|---|
| Fixed-rate share | 2.08% = $33.817 / $1,622.674 contractual principal | [Q3 2026 Form 10-Q, Note 4—Mortgage Debt, pp. 8–9] |
| Floating-rate share | 97.92% = $1,588.857 / $1,622.674 contractual principal | [Q3 2026 Form 10-Q, Note 4—Debt; Item 3—Market Risk, pp. 8–10, 42] |
| Weighted-average coupon | 4.89% reported weighted-average rate on total indebtedness; this is a current all-in rate, not a fixed contractual coupon | [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42] |
| Current market refi rate (matching tenor) | 5.89%–6.29% indicative Freddie Mac Optigo conventional multifamily rate for 5–10-year fixed debt; 10-year UST 4.94% as of 27 Nov 2026 | [Web: Commercial.Mortgage, “Commercial mortgage rates today,” 2026-11-30, indicative/unverified; underlying public spread indication dated 2026-10-22] |
| Estimated refi cost step-up (bps) | +100 to +140bp; midpoint +120bp = 6.09% midpoint market proxy − 4.89% current rate | [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42; Web: Commercial.Mortgage, 2026-11-30, indicative/unverified] |

The legal fixed/floating split understates the protection only if derivatives are ignored: $192.5m of swaps effectively fixed part of the floating mortgage balance at a 2.68% weighted-average rate, while $1.5bn of mortgage debt has SOFR caps at an 8.01% weighted-average strike. Swaps do not reduce debt, and caps limit a severe rise rather than fix current cost. The filing says a 25bp SOFR increase before caps would add about $3.490m to annual interest expense after the then-existing swaps; the Q3 call says $717.5m of older swaps near 1.14% reset or rolled off in September, leaving the $192.5m balance. [Q3 2026 Form 10-Q, Note 5—Derivative Financial Instruments, pp. 10–12; Item 3—Market Risk, p. 42; Q3 2026 earnings-call transcript, prepared remarks, p. 4]

The 5.89%–6.29% range is a market proxy, not an NXRT term sheet. It assumes refinancing into agency-like, fixed-rate multifamily debt; actual proceeds, collateral requirements, rate and availability will depend on property values, NOI, leverage and lender appetite in 2028–31. The call's 4.75% adjusted rate at quarter-end uses a different derivative treatment from the filing's 4.89% total-debt rate, so the two are not averaged. [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42; Q3 2026 earnings-call transcript, prepared remarks, p. 4]

## 4. Refinancing Exposure

**Cash-finance-cost bridge.** Latest TTM reported FCF is **$(37.997)m = CFO $74.386m − total real-estate additions $112.383m**. This is a backward-looking cash measure, not a forecast, and its capex line does not separate maintenance, value-add spending and acquisitions. The deterministic CIQ sidecar's `ltm_ocf_m` fact is `present` at $74.4m, sourced to `CIQ Financials→Cash Flow 'Cash from Ops.' [LTM 12 months Sep-30-2026]`, which reconciles to the $74.386m calculation after rounding; its $72.7m levered-FCF fact is a different, after-interest vendor measure and is not substituted. The filing reports $59.258m of cash interest paid in 9M 2026, but does not separately identify that payment's cash-flow classification; with no cash-interest payment shown in investing or financing cash flows, reported FCF is left unadjusted rather than charging cash interest a second time. Cash finance costs absent from the selected FCF are therefore **not assessable**, and FCF is not used as proof of self-funding. [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p. 5; Capital IQ Financials workbook, Cash Flow sheet, LTM Sep-2026; Frozen `ciq_facts.json`, `ltm_ocf_m` and `levered_fcf_m`, status `present`; Earnings Quality, Section 1]

### Refi Funding Plan (no speculation)

| Source of repayment for next-24m maturities | Amount | Evidence |
|---|---:|---|
| Cash on hand | $15.803 | Cash and equivalents at 30 Sep 2026; restricted cash is excluded. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1] |
| Forecast FCF (or recent run-rate, labeled) | $(37.997) recent TTM reported FCF; **not a forecast** | CFO $74.386 − total real-estate additions $112.383; negative reported FCF cannot fund the $79.145m June 2028 maturity. [Q3 2026 Form 10-Q, Statements of Cash Flows, p. 5; Capital IQ Financials workbook, Cash Flow sheet, LTM Sep-2026] |
| Revolver availability (only if availability known) | $118.855 available | Known available borrowing under the $200m credit facility, after $79.145m drawn and $2.0m L/C. It is committed capacity as of 30 Sep 2026, but the facility itself matures 30 Jun 2028 and cannot be treated as repayment of its own maturity without an extension or replacement. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Asset-sale proceeds (only if announced / authorized) | Unknown — no amount credited | Management discussed broker opinions and possible sales, but no signed sale, authorised proceeds or timing is disclosed. [Q3 2026 earnings-call transcript, Q&A, pp. 10–11] |
| New debt issuance (only if committed / announced) | Unknown — no committed issuance disclosed | The filing discloses only the existing facility and mortgages; no committed replacement financing is disclosed. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10] |

There is no scheduled principal due in the next 12 months, but $79.145m of the OP facility matures within 24 months on 30 June 2028. Cash plus the backward-looking TTM FCF is negative $22.194m ($15.803m − $37.997m), so the next-24-month maturity is not self-funded on this reported-FCF basis; the known $118.855m facility availability is not a solution unless the facility is extended or replaced because it matures on the same date. NXRT did open this $200m JPM facility in July 2025 and had $118.9m available at quarter-end, but a current rating-agency report or rating posture is not in the frozen pool. With 97.92% legal floating exposure, rate movements reprice nearly the entire principal base; the disclosed 25bp sensitivity is $3.490m a year before caps. **Conclusion: exposed — depends on open markets.** [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Item 3—Market Risk, p. 42; Frozen generation `manifest.json`, source inventory]

## 5. Refinancing Read

The first contractual maturity is the $79.145m facility on 30 June 2028, followed by $33.817m on 1 October 2028, but the central refinancing event is the $1,469.425m, 90.56%-of-debt 2031 mortgage concentration; a present-day agency-like fixed-rate proxy is 100–140bp above NXRT's 4.89% current all-in rate. [Q3 2026 Form 10-Q, Note 4—Debt and Item 3—Market Risk, pp. 8–10, 42; Web: Commercial.Mortgage, 2026-11-30, indicative/unverified]

The biggest refinancing risk is not a 2027 principal wall but the combination of negative reported TTM FCF, $15.803m cash, high legal floating exposure and a 2031 wall that will need secured-lending access, property-sale proceeds or substantial cash retention; no committed replacement financing or asset-sale proceeds are disclosed. [Q3 2026 Form 10-Q, Consolidated Balance Sheets and Statements of Cash Flows, pp. 1, 5; Note 4—Debt, pp. 8–10]

Under the stipulated 12-month market closure with no new unsecured issuance, NXRT survives the **narrow principal-maturity test** because $0 is scheduled to mature and $134.658m of cash plus known facility availability exceeds that amount; this assumes continued covenant compliance and that the $118.855m facility availability remains drawable, and it is not evidence that the company is self-funded for all operating, capex, interest and distribution needs. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4—Credit Facility and Schedule of Debt Maturities, p. 10]



---

## balance-sheet-survival / 03_liquidity-runway.md

_Source: `03_liquidity-runway.md`_

# Liquidity Runway — NXRT

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts below are USD millions and use the latest reported balance-sheet date, 30 September 2026, unless a trailing-12-month (LTM) cash-flow period is stated.

## 1. Liquidity Sources (committed only)

| Source | Amount | Usable? | Notes | Source |
|---|---:|---|---|---|
| Cash & equivalents | $15.803 | Y | No trapped or offshore restriction is disclosed. Restricted cash is excluded. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1] |
| Liquid short-term investments | $4.597 | Y | Trading securities; no restriction is disclosed in the vendor balance-sheet export. | [Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export] |
| Revolver / facilities (commitment) | $200.000 | N — not added separately | Committed JPM Credit Facility. The optional additional $200.000m requires lender consent and is excluded. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Revolver availability (if disclosed) | $118.855 | Y, subject to continuing compliance | This is the filed availability after $79.145m drawn and a $2.000m letter of credit; it is counted instead of the $200.000m commitment. The facility matures 30 Jun. 2028. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| **Total usable liquidity** | **$139.255** |  | **$15.803m + $4.597m + $118.855m.** Restricted cash of $38.845m is excluded. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export] |

The filing identifies a cash-reserve covenant category but does not disclose its minimum, whether it is currently binding, or any facility reserve. No unproven reserve is deducted from the $139.255m figure; this may overstate usable liquidity. It also describes about $5.5m of renovation value-add reserves, without establishing that these are restricted cash within the reported cash balance, so they are flagged rather than deducted. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39]

Data-control note: the frozen-generation manifest records the literal token `warnings: []` for the Q3 2026 Form 10-Q and the Capital IQ Financials workbook Balance Sheet and Cash Flow sheets. Its scope is `repeated monetary separator patterns only; not semantic verification`; coordinates, if warnings existed, would be literal LF lines and Unicode columns, 1-based, start-inclusive/end-exclusive. The corpus has no labelled extractor annotation for these sources, so there is no warning token, extract reference, or LF-line/column span to carry forward. This limited empty check is not proof of accuracy. [Frozen-generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen-generation `corpus.txt`]

## 2. Near-Term Uses (next 12 months)

| Use | Amount | Source |
|---|---:|---|
| Debt maturities (from 02) | $0.000 | No contractual principal is due through 30 Sep. 2027. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10] |
| Cash interest | $79.743 | LTM cash interest paid, a backward-looking 12-month measure. The filing reports $59.258m paid in the first nine months of 2026; that interim amount is not annualised. [Capital IQ Financials workbook, Cash Flow sheet, LTM Sep. 2026 — tier-5 vendor export; Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p. 5] |
| Cash finance costs absent from the chosen FCF (separate-use amount only) | Not assessable | The filing reports cash interest paid only as a supplemental disclosure; it does not identify the payment as inside CFO, investing, or financing cash flow. This is not treated as zero. It is not needed as a separate adjustment under the gross-obligations basis below. [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p. 5] |
| Maintenance capex | $10.977–$14.303 indicative annual maintenance/replacement range | Calculation: 13,305 portfolio units × ($575–$725 repairs and maintenance + $250–$350 non-recurring capex/lender replacement reserve per unit). Repairs are expensed and the filing does not establish the cash classification or a forward total; this is a management-guidance range, not a filed 12-month cash forecast. [Q3 2026 Form 10-Q, MD&A—Portfolio, p. 28; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39] |
| Committed dividends / buybacks | $13.541 minimum disclosed common dividend; $0 committed buybacks | The Board declared a Q4 dividend of $0.53 per share payable 31 Dec. 2026. The $13.541m is an inference: $0.53 × 25.549813m common shares at 30 Sep.; it excludes any amount not disclosed for OP noncontrolling interests. The $150m repurchase authorization discussed on the call is discretionary, not a committed cash use. | [Q3 2026 earnings-call transcript, prepared remarks, p. 6; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export; Q3 2026 earnings-call transcript, Q&A, pp. 11–12] |
| **Total near-term uses** | **$104.261–$107.587 partial gross-obligations build** | **$0.000m maturities + $79.743m LTM cash interest + $10.977–$14.303m maintenance/replacement range + $13.541m one declared common dividend.** It excludes no known cash use, but subsequent dividends, OP distributions, the exact maintenance cash split, and any undisclosed cash-reserve requirement are not proven. |

## 3. Runway

| Metric | Value |
|---|---:|
| Total committed liquidity | $139.255m |
| Annual FCF (or proxy) | **$(37.997)m reported FCF** = LTM CFO $74.386m − total real-estate additions $112.383m. |
| Reported FCF versus explicitly adjusted FCF / proxy; source period | Reported FCF is $(37.997)m for LTM Sep. 2026. No adjusted FCF/proxy is selected. The sidecar's status-`present` `ltm_ocf_m` of $74.4m reconciles to the $74.386m workbook read by rounding; its $72.711m levered-FCF figure is a different after-interest vendor measure and is not substituted. |
| Cash-finance-cost bridge: paid inside CFO / outside CFO / already deducted / unresolved | Paid: $59.258m in 9M 2026 and $79.743m LTM vendor read. Inside CFO: not separately disclosed. Outside CFO: not identified. Already deducted in reported FCF: not established. Unresolved: cash-interest classification and the cash treatment of capitalised interest/lease items. |
| Cash finance costs added once as a separate use | $79.743m LTM cash interest in the gross-obligations build; it is not also deducted from FCF. |
| Basis used (net-of-FCF / gross-obligations) | **Gross-obligations.** Reported FCF is negative and total real-estate additions do not separate maintenance, value-add spending, and acquisitions. |
| Annual net cash burn (on the stated basis — see step 4) | $104.261–$107.587m partial gross obligations. |
| Monthly net cash burn (annual burn ÷ 12) | $8.688–$8.966m. |
| **Liquidity runway (months) = liquidity ÷ monthly net cash burn** | **15.5–16.0 months, conditional and incomplete—not a fully proven 12-month liquidity conclusion.** |

Formula on the gross-obligations basis: `monthly burn = ($0.000m maturities + $79.743m cash interest + $10.977–$14.303m maintenance/replacement range + $13.541m declared common dividend) / 12 = $8.688–$8.966m`; `runway = $139.255m / monthly burn = 15.5–16.0 months`. Each cash interest and maintenance item appears once; reported FCF is not subtracted. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10; Capital IQ Financials workbook, Cash Flow sheet and Balance Sheet sheet, LTM/Sep. 2026 — tier-5 vendor export; Q3 2026 earnings-call transcript, prepared remarks, p. 6]

Reported FCF is a mechanical CFO-minus-total-capex measure, not proof of recurring property cash burn: the $112.383m real-estate-additions line has no maintenance/value-add/acquisition split. Still, its negative value and the unreconciled cash-finance-cost classification prevent a net-of-FCF self-funding conclusion. The relevant source checks are the executed facility/compliance certificate (cash-reserve requirement and availability mechanics) and a cash-capex schedule that separates maintenance, value-add, acquisitions, lease uses, and capitalised interest. [Capital IQ Financials workbook, Cash Flow sheet, LTM Sep. 2026 — tier-5 vendor export; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39]

### Seasonality / Peak Liquidity Need (Hard Check)

The Q3 call describes a seasonally heavy quarter of expense work, but neither it nor the filing quantifies a seasonal working-capital build or peak liquidity requirement. **Peak working-capital need not disclosed — runway may be overstated.** [Q3 2026 earnings-call transcript, prepared remarks, p. 4; Q3 2026 Form 10-Q, MD&A—Liquidity and Capital Resources, pp. 34–35]

## 4. Sources & Uses Bridge

Already-in-hand cash plus trading securities are only $20.400m, or 14.6% of the $139.255m headline liquidity, and cover roughly 2.3 months of the partial gross-obligations burn. The remaining $118.855m, or 85.4%, is a committed facility draw that adds debt and depends on continued compliance; it is not cash already held. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Capital IQ Financials workbook, Balance Sheet sheet, 30 Sep. 2026 — tier-5 vendor export]

Internal cash generation is not credited to this runway: LTM reported FCF is $(37.997)m, with the capex split and cash-interest classification unresolved. There is no principal maturity in the next 12 months, but covering the listed cash uses beyond roughly 2.3 months requires the currently available revolver; management's view that cash, operating cash flow, and potential financing will fund the next year is a stated expectation, not evidence that the listed uses are internally self-funded. [Q3 2026 Form 10-Q, MD&A—Liquidity and Capital Resources, pp. 34–35; Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]

## 5. Liquidity Read

**Verdict: 15.5–16.0 months of partial gross-obligations runway, with external facility access required after roughly 2.3 months of in-hand cash/securities.** The calculation does not rely on FCF, because reported LTM FCF is $(37.997)m and its cash-finance-cost and capex classifications are not reconciled.

The single biggest liquidity risk is that $118.855m of the $139.255m headline cushion is revolver availability while the cash-reserve covenant, numerical headroom, and springing terms are not disclosed. The headline months may also be overstated because the build includes only the declared Q4 common dividend and an indicative maintenance range, not uncommitted future distributions or a disclosed peak working-capital need. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Q3 2026 earnings-call transcript, prepared remarks, p. 6]



---

## balance-sheet-survival / 04_coverage-and-covenants.md

_Source: `04_coverage-and-covenants.md`_

# Coverage & Covenants — NXRT

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts are USD millions. This read uses the latest supplied period, LTM through 30 September 2026, where the vendor workbook supplies a matched LTM series; the primary Q3 2026 Form 10-Q is the source for facility terms and nine-month cross-checks. The authoritative CIQ sidecar read is LTM EBITDA of $122.6m (`ltm_ebitda_m`, status `present`); the raw workbook value is $122.615m. The $122.099m actual-quarter sum used by `01_capital-structure-and-leverage` is $0.516m (0.4%) lower, a vendor-definition/reclassification difference, not a number to blend. [Capital IQ Financials → Income Statement, LTM Sep. 30, 2026 — tier-5 vendor workbook; frozen `ciq_facts.json`, `ltm_ebitda_m`, status `present`; `analyses/NXRT_2026-11-30/balance-sheet-survival/01_capital-structure-and-leverage.md`, §5]

The frozen-generation `numeric_reading_check` for the Q3 2026 Form 10-Q and the Financials workbook’s Income Statement and Cash Flow sheets has literal `warnings: []`; its scope is only `repeated monetary separator patterns only; not semantic verification`. The corpus has no labelled extractor annotation. There is therefore no unresolved warning token, extract reference, or LF-line/Unicode-column span to carry forward; the limited empty check is not proof that every amount is correct. [Frozen-generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen-generation `corpus.txt`]

## 1. Coverage Ratios

| Ratio | Value | Source |
|---|---:|---|
| EBITDA / interest | 1.88x = $122.615m / $65.100m | [Capital IQ Financials → Income Statement, LTM Sep. 30, 2026 — tier-5 vendor workbook; `ciq_facts.json` `ltm_ebitda_m`, status `present`] |
| EBIT / interest | 0.42x = $27.640m / $65.100m | [Capital IQ Financials → Income Statement, LTM Sep. 30, 2026 — tier-5 vendor workbook] |
| (EBITDA − capex) / interest | 0.16x = ($122.615m − $112.383m) / $65.100m | [Capital IQ Financials → Income Statement and Cash Flow, LTM Sep. 30, 2026 — tier-5 vendor workbook; `analyses/NXRT_2026-11-30/earnings/01_historical-financials.md`, §2] |
| Fixed-charge coverage | Not assessable | The supplied evidence does not provide matched TTM lease payments or a scheduled-amortisation amount. Setting either to zero would overstate the ratio. [Q3 2026 Form 10-Q, Note 2, p. 7; Note 4, pp. 9–10] |

EBITDA is Capital IQ standard, LTM EBITDA, not management-adjusted EBITDA and not a GAAP line; the pool has no company-adjusted EBITDA. Interest is $65.100m of gross interest expense as incurred, not net interest. The Q3 filing cross-check reports $49.347m of interest expense in 9M 2026, including $5.051m of deferred-financing-cost amortisation, and $59.258m of cash interest paid in that nine-month period. [Capital IQ Financials → Income Statement, LTM Sep. 30, 2026 — tier-5 vendor workbook; Q3 2026 Form 10-Q, Statements of Operations, p. 2; Statements of Cash Flows, p. 5]

The capex numerator is the $112.383m LTM cash spending on real-estate additions, not a pure maintenance-capex number. It therefore includes investments whose maintenance/growth/value-add split is not disclosed. This is a conservative all-investment cash-burden measure, not a direct statement that maintenance spending alone leaves 0.16x coverage. For a REIT, that missing maintenance split also prevents a fully evidenced fixed-charge calculation. [Capital IQ Financials → Cash Flow, LTM Sep. 30, 2026 — tier-5 vendor workbook; Q3 2026 Form 10-Q, MD&A—Capital Expenditures and Value-Add Program, pp. 38–39]

Cash backing is weaker than the EBITDA numerator: LTM CFO was $74.386m, or 60.7% of $122.615m standard EBITDA, a $48.229m gap. CFO is not a replacement for EBITDA because it includes working-capital and cash-finance effects, but it is a relevant cash-conversion warning. The earnings-quality work also identifies $16.5m of voluntary adviser-fee waivers in 9M 2026 and negative total-investment FCF in the latest TTM; neither item is used as a covenant addback. [Capital IQ Financials → Cash Flow and Income Statement, LTM Sep. 30, 2026 — tier-5 vendor workbook; Q3 2026 Form 10-Q, MD&A—Results of Operations, pp. 23–25; `analyses/NXRT_2026-11-30/earnings/06_earnings-quality.md`, §§2, 9–10]

Calculation audit — executed against the cited frozen inputs:

```text
$ /usr/local/Cellar/python@3.12/3.12.14/Frameworks/Python.framework/Versions/3.12/bin/python3.12 -c 'ebitda=122.615; ebit=27.640; interest=65.100; capex=112.383; cfo=74.386; nd_ebitda=12.90; print(f"EBITDA/interest={ebitda/interest:.2f}x"); print(f"EBIT/interest={ebit/interest:.2f}x"); print(f"(EBITDA-capex)/interest={(ebitda-capex)/interest:.2f}x"); print(f"CFO/EBITDA={cfo/ebitda:.1%}; EBITDA-CFO=${ebitda-cfo:.3f}m"); print(f"generic max 4.0x headroom={(4.0-nd_ebitda)/4.0:.1%}; 4.5x headroom={(4.5-nd_ebitda)/4.5:.1%}"); print(f"generic min 2.0x headroom={(ebitda/interest-2.0)/2.0:.1%}; 3.0x headroom={(ebitda/interest-3.0)/3.0:.1%}")'
EBITDA/interest=1.88x
EBIT/interest=0.42x
(EBITDA-capex)/interest=0.16x
CFO/EBITDA=60.7%; EBITDA-CFO=$48.229m
generic max 4.0x headroom=-222.5%; 4.5x headroom=-186.7%
generic min 2.0x headroom=-5.8%; 3.0x headroom=-37.2%
```

## 2. Covenant Inventory

The Credit Facility specifies the covenant categories and states management believes it complied at 30 September 2026, but omits all thresholds, tested values, covenant definitions and compliance certificate. That supports neither a numerical cushion nor a contractual breach finding. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10]

| Covenant | Threshold | Current Actual | Headroom | Source |
|---|---|---:|---:|---|
| Max total leverage ratio | Not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Min fixed-charge coverage ratio | Not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Min tangible net worth | Not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Debt yield | Direction, threshold and tested value not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Cash reserve | Direction, threshold and tested value not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Springing covenant trigger (for example, revolver-utilisation threshold) | Not disclosed | Active status not proven | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Equity cure rights (Y/N, limits) | Not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Other — max payout ratio | Not disclosed | Not disclosed | Not assessable | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |

The facility has $79.145m of principal outstanding, $2.0m of letters of credit and $118.9m available for borrowing at 30 September 2026. It matures 30 June 2028, subject to a one-year extension option if conditions are met. Those facts establish current facility availability, not the covenant thresholds or the definitions used to test them. [Q3 2026 Form 10-Q, Note 4—Credit Facility, pp. 9–10]

### Covenant EBITDA Definition & Quality

| Item | Value / Description | Source |
|---|---|---|
| Covenant EBITDA definition summary | Not disclosed; no executed credit agreement, amendment, or compliance certificate is in the frozen pool. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; `analyses/NXRT_2026-11-30/balance-sheet-survival/00_solvency-data-triage.md`, §3] |
| Addbacks permitted (types) | Not disclosed. | Same as above |
| Addback caps / limits | Not disclosed. | Same as above |
| Is covenant EBITDA materially above reported EBITDA? | Unknown. $122.615m is Capital IQ standard LTM EBITDA, not covenant EBITDA; the comparison cannot be made. | [Capital IQ Financials → Income Statement, LTM Sep. 30, 2026 — tier-5 vendor workbook; frozen `ciq_facts.json`, `ltm_ebitda_m`, status `present`] |

Headroom quality is unknown: the missing covenant-EBITDA definition creates an addback-illusion risk, and the missing numerical terms mean covenant headroom is **Not assessable**. The applicable module cap is therefore active: overall usefulness is capped at 75, and no stress work should label a covenant as breached or unbreached on this evidence. [Balance-Sheet-Survival `MODULE_RULES.md`, Partial-Data and Score Cap Rules; `analyses/NXRT_2026-11-30/balance-sheet-survival/00_solvency-data-triage.md`, §§5–6]

For labelled context only, not as a substitute for NXRT’s agreement: applying the partial-data rule’s generic leveraged-borrower assumptions of a 4.0–4.5x maximum net-leverage ratio and a 2.0–3.0x minimum EBITDA/interest ratio to NXRT’s strict 12.90x net debt/standard EBITDA and 1.88x EBITDA/interest gives direction-correct indicative headroom of **−222.5% to −186.7%** for the assumed ceiling and **−5.8% to −37.2%** for the assumed floor. This is not an estimate of NXRT’s covenant status: the filed agreement calls its test a “total leverage ratio” and does not disclose its denominator, scope, addbacks, or threshold. [Balance-Sheet-Survival `MODULE_RULES.md`, Partial-Data Rules; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; `analyses/NXRT_2026-11-30/balance-sheet-survival/01_capital-structure-and-leverage.md`, §7]

## 3. Headroom & Breach Proximity

| Metric | Value |
|---|---:|
| Tightest covenant | Not assessable — no numerical thresholds or tested actuals are disclosed. |
| Headroom on tightest covenant (%) | Not assessable. |
| EBITDA decline that would breach it (approx.) | Not assessable. A generic 2.0x minimum EBITDA/interest check would already be 5.8% below its floor; that does not establish a facility breach. |
| Debt increase that would breach it (approx.) | Not assessable — the actual total-leverage definition and ceiling are not disclosed. |

The facility contains a maximum leverage ratio, a minimum fixed-charge coverage ratio, a minimum tangible-net-worth test, debt-yield and cash-reserve requirements, and a payout-ratio limit. Lower EBITDA could pressure the minimum-coverage and leverage tests, additional debt could pressure leverage and debt yield, and cash use could pressure the reserve; the filing does not permit a quantified breach point. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10]

## 4. Coverage / Covenant Read

LTM standard EBITDA covers gross interest expense only **1.88x**, while EBIT covers it **0.42x** and EBITDA after all reported real-estate additions covers it **0.16x**; the latter is conservative but mixes maintenance and value-add/growth spending. Cash backing is also incomplete, with CFO equal to 60.7% of EBITDA. [Capital IQ Financials → Income Statement and Cash Flow, LTM Sep. 30, 2026 — tier-5 vendor workbook]

Management asserts compliance with the Credit Facility at 30 September 2026, but the evidence does not disclose the tightest covenant, its headroom, its covenant EBITDA, a springing trigger or cure rights. The highest-value source check is the executed Credit Facility/amendment or latest compliance certificate; until it is available, covenant headroom and the EBITDA or debt move that would trip it are **Not assessable**. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10]



---

## balance-sheet-survival / 05_off-balance-sheet-and-contingencies.md

_Source: `05_off-balance-sheet-and-contingencies.md`_

# Off-Balance-Sheet & Contingencies — NXRT

## 1. Off-Balance-Sheet / Debt-Like Obligations

NXRT reports under US GAAP and in USD. Amounts below are USD millions at 30 September 2026 unless stated otherwise. The Q3 2026 Form 10-Q source and Capital IQ Financials workbook Pension/OPEB sheet each have literal `warnings: []` in their `numeric_reading_check`; its scope is `repeated monetary separator patterns only; not semantic verification` and it specifies `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The frozen corpus has no labelled extractor annotation for these sources. There is therefore no warning token, source/extract reference, or LF-line/column span to carry forward; the limited empty check does not establish that every number is accurate. [Frozen-generation `manifest.json`, Q3 2026 Form 10-Q and Capital IQ Financials workbook Pension/OPEB sheet `numeric_reading_check`; frozen-generation `corpus.txt`]

| Item | Recognized Liability | Maximum / Gross Exposure | Already in 01's debt? | Source |
|---|---:|---:|---|---|
| Operating leases (if not capitalized) | Not separately disclosed. The balance sheet does not identify an operating-lease liability and the supplied interim filing contains no lease note; its $1.052m intangible lease asset is an acquired in-place tenant-lease asset, not a lessee liability. | Not proven from available data. | No | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; MD&A—Purchase Price Allocation, p. 40] |
| Pension / OPEB underfunding | Not separately disclosed in the supplied 10-Q. | Not proven from available data; the Capital IQ Pension/OPEB sheet states `No Data Available`. | No | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Capital IQ Financials workbook, Pension/OPEB sheet, latest annual export] |
| Securitization / factoring | None separately identified. | Management states that it had no off-balance-sheet arrangements reasonably likely to affect financial condition, liquidity, capital expenditure or results; that is the available disclosure, not proof of a zero balance for every possible arrangement. | No | [Q3 2026 Form 10-Q, MD&A—Off-Balance Sheet Arrangements, p. 40] |
| Rehabilitation construction purchase commitments | No separately identified liability. | Unquantified. On termination before completion, NXRT could have to satisfy outstanding or uncompleted purchase orders; management did not expect material schedule or budget deviations for current projects. | No | [Q3 2026 Form 10-Q, Note 10—Commitments and Contingencies, p. 19] |
| NLMF Holdco potential development funding (related party) | No liability separately stated; the $1.2m balance is an equity-method investment asset, not a liability. | No more than 10% of total project costs, but the project-cost denominator is not disclosed, so the dollar maximum is not assessable. | No | [Q3 2026 Form 10-Q, Note 10—Commitments and Contingencies, p. 19; Note 9—Related Party Transactions, pp. 17–18] |
| Adviser-level self-insurance aggregate allocation | No liability separately stated. NXRT had fully funded its allocation; $1.9m remained in prepaid and other assets, which is an asset awaiting use rather than a debt item. | $2.0m allocated to NXRT under the 2026 aggregate. This is already funded; no material claims had been submitted in the reported period. | No | [Q3 2026 Form 10-Q, Note 10—Self-Insurance Program, p. 19] |

The $2.0m self-insurance allocation is an economic loss exposure only to the extent the funded amount is used; it is not added to debt or treated as a new cash requirement. The annual filing that would normally contain the fuller lease and pension notes is not in the frozen evidence, so the missing balances are not assumed to be zero.

## 2. Guarantees & Letters of Credit

| Item | Recorded | Maximum Exposure | Beneficiary / Purpose | Source |
|---|---:|---:|---|---|
| Outstanding letter of credit (type not disclosed) | No separate liability or cash collateral balance is disclosed. | $2.0m outstanding. | Beneficiary and purpose are not disclosed; issued under the $200.0m JPM credit facility and reduces stated available borrowing capacity. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Company guarantee of OP credit facility | $77.817m facility carrying liability. | $79.145m principal, plus interest not separately quantified. | NXRT guarantees the OP facility for JPM and the lender group. This is already included in 01's debt stack and is excluded from the contingent-exposure total below. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Performance / surety bonds | Not separately disclosed. | Not proven from available data. | Not disclosed in the supplied filing. | [Q3 2026 Form 10-Q, Note 10—Commitments and Contingencies, pp. 19–20] |

If a credit-facility default occurred, lenders could require cash collateral for the outstanding letter of credit. That is a contingent use of cash, not a second debt balance alongside the $77.817m recorded facility liability. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10]

## 3. Litigation & Tax Contingencies

| Matter | Recorded Provision | Maximum / Claimed | Status (active / remote) | Source |
|---|---:|---:|---|---|
| Ordinary-course claims, lawsuits and legal proceedings | Not separately disclosed; the company refers to amounts provided or covered by insurance without quantifying any provision. | Not disclosed. | Management says it is not involved in material litigation and, to its knowledge, no material litigation is threatened; Item 1 says it is unaware of proceedings reasonably likely to have a material adverse effect. | [Q3 2026 Form 10-Q, Note 10—Commitments and Contingencies, p. 19; Item 1—Legal Proceedings, p. 44] |
| Highland Bankruptcy Trust / UBS litigation | None disclosed for NXRT. | Not an NXRT claimed exposure on the filing's description. The UBS lawsuit sought to collect $1.3bn from Mr. Dondero and others; the trial court entered judgment for him on the stated claims. | The Bankruptcy Trust action remains active against other named persons/entities, with dismissal motions pending, but the company says neither lawsuit includes claims relating to NXRT's business or assets. It is not included in NXRT's exposure total. | [Q3 2026 Form 10-Q, MD&A—Overview, p. 21] |
| Environmental liabilities | No provision separately disclosed. | Not disclosed. | The company was not aware of environmental liabilities at 30 September 2026, while cautioning that material liabilities could exist. This is not presented as a live quantified claim. | [Q3 2026 Form 10-Q, Note 10—Commitments and Contingencies, p. 19] |
| Uncertain tax positions | No material unrecognized tax benefit, tax expense, accrued interest or penalties. | Not disclosed; tax years 2022–2025 remain open. | No examinations were in progress or expected at the reporting date. | [Q3 2026 Form 10-Q, MD&A—REIT Tax Election and Income Taxes, pp. 39–40] |
| REIT-qualification tax consequence | No provision disclosed. | Unquantified; the filing says a failed REIT election could create a substantial corporate tax liability. | Conditional compliance risk, not a disclosed active examination or claim; management believes it qualifies as a REIT. | [Q3 2026 Form 10-Q, MD&A—REIT Tax Election and Income Taxes, p. 39] |

## 4. Contingent Exposure Summary

| Metric | Value |
|---|---:|
| Total recognized contingent liabilities | Not assessable. The filing does not separately identify a litigation, purchase-commitment, lease, pension/OPEB or tax-contingency provision; the $77.817m credit-facility liability is recorded debt already counted in 01. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4, p. 10; Note 10, p. 19] |
| Total maximum / gross exposure | **At least $4.000m quantified** = $2.000m outstanding letter of credit + $2.000m 2026 self-insurance aggregate allocation. This is not an all-in maximum: it excludes the double-counted $79.145m facility guarantee, unquantified construction purchase orders, NLMF funding of up to 10% of undisclosed project costs, and unproven lease and pension/OPEB balances. [Q3 2026 Form 10-Q, Note 4, p. 10; Note 10, p. 19] |
| Max exposure ÷ recognized | Not assessable because the recognized contingent-liability denominator is not separately disclosed. |
| Max exposure ÷ total equity | **At least 1.75%** = $4.000m ÷ $228.865m broader total-equity basis ($224.141m total stockholders' equity + $4.724m redeemable OP noncontrolling interests). The ratio is incomplete for the unquantified items named above. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1] |

## 5. Contingency Read

The largest quantified contingent items are the $2.0m letter of credit and the $2.0m self-insurance allocation, together at least 1.75% of the stated broader-equity basis; the insurance allocation is already funded and had no material claims, so these two items alone would not alter solvency if fully used. The more important unknown is the dollar size of rehabilitation purchase orders and the NLMF commitment, while management describes no material litigation or threatened material litigation. Partial data: the supplied interim filing does not size operating leases, pension/OPEB, construction orders or NLMF project costs; NXRT's $1.591bn gross carrying debt equals 13.03x standard TTM EBITDA in the upstream debt read, so the balance-sheet-survival synthesis should apply the MODULE_RULES cap of **Solvency strength /100 maximum 75** until the annual filing or equivalent notes resolve these exposures. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Capital IQ Estimates Report, Consensus sheet, actual fiscal-quarter EBITDA rows, Q4 2025–Q3 2026]



---

## balance-sheet-survival / 06_downside-stress-test.md

_Source: `06_downside-stress-test.md`_

# Downside Stress Test — NXRT

## 1. Base Case (today)

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts are USD millions. The stress base is **pro forma for the October 2026 subsequent events**, rather than the 30 September balance sheet alone: the OP drew $33.0m on its credit facility on 1 October and acquired Midtown Crossing for $32.0m on 2 October. The filing does not expressly link the draw to the purchase, disclose the acquired property's EBITDA, or disclose assumed target debt. The scenarios therefore give no EBITDA credit for the property and use $1,608.350m strict net debt: reported strict net debt of $1,575.350m plus the $33.0m draw, without crediting the unproved $1.0m residual or any closing-cost treatment. This is a conservative partial pro-forma, not a full property-level leverage calculation. [Q3 2026 Form 10-Q (data/NXRT/NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt), Note 4—Debt, pp. 9–10; Note 12—Subsequent Events, p. 20]

The acquired property's EBITDA is not disclosed. The denominator is thus the parent’s $122.615m LTM standard Capital IQ EBITDA; the true pro-forma denominator is `$122.615m + acquired-property EBITDA`, but has no sourced upper or lower range. The shown leverage is a no-EBITDA-credit survival bound, and target debt / cash-free-debt-free terms are not proven from available data. [Capital IQ Financials workbook, Income Statement, LTM Sep. 30, 2026; frozen `ciq_facts.json`, `ltm_ebitda_m`, status `present`; Q3 2026 Form 10-Q, Note 12, p. 20]

Data control: the exact generation manifest records the literal token `warnings: []` for the Q3 2026 Form 10-Q and the Capital IQ Financials workbook `Income Statement`, `Cash Flow`, `Balance Sheet`, and `Capital Structure Details` sheets. Its scope is `repeated monetary separator patterns only; not semantic verification`; a warning would carry literal LF-line/Unicode-column coordinates, but none exists here. The frozen corpus contains no labelled extractor annotation for these sources, so no warning token, extract reference, or line/column span needs to travel forward. The empty, limited check is not proof that the inputs are accurate. [Frozen generation `manifest.json`, relevant source/sheet `numeric_reading_check`; frozen generation `corpus.txt`]

| Input | Value | Source |
|---|---:|---|
| Base EBITDA (cash-backed) | $122.615 standard LTM EBITDA; cash backing is only $74.386m CFO / $122.615m EBITDA = 60.7%. No separate cash-backed EBITDA or management-adjusted EBITDA is disclosed, so no higher adjusted base is used. | [Capital IQ Financials workbook, Income Statement and Cash Flow, LTM Sep. 30, 2026; frozen `ciq_facts.json`, `ltm_ebitda_m` and `ltm_ocf_m`, status `present`] |
| Net debt | **$1,608.350 strict, partial pro forma** = $1,575.350 reported strict net debt + $33.000 post-quarter facility draw; the reported figure is $1,591.153 carrying debt − $15.803 cash. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 12, p. 20] |
| Net debt / EBITDA | **13.12x** = $1,608.350 / $122.615. This is not a full acquired-property pro-forma ratio because its EBITDA is undisclosed. | [Calculation from cited inputs] |
| EBITDA / interest | **1.83x** = $122.615 / $67.133; $67.133 = $65.100 LTM gross interest expense + $2.033 annualised at the filed 6.16% rate on the $33.0m October draw. | [Capital IQ Financials workbook, Income Statement, LTM Sep. 30, 2026; Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Note 12, p. 20] |
| Tightest covenant + threshold | **Not assessable.** The facility lists maximum total leverage, minimum fixed-charge coverage, tangible-net-worth, debt-yield, cash-reserve and payout-ratio tests, but not thresholds, tested values, covenant EBITDA, springing terms, or cure rights. | [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Next-12m obligations | **$106.294–$109.620 partial gross-obligations bound** = $0 maturities + $81.776 cash interest ($79.743 LTM + $2.033 draw overlay) + $10.977–$14.303 maintenance/replacement range + $13.541 declared Q4 dividend. | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10; Statements of Cash Flows, p. 5; MD&A—Capital Expenditures and Value-Add Program, pp. 38–39; Note 12, p. 20; Q3 2026 earnings-call transcript, prepared remarks, p. 6] |
| Committed liquidity | **$106.255 partial pro forma** = $15.803 cash + $4.597 trading securities + $85.855 facility availability. The last amount is $118.855 reported availability less the October $33.0m draw; no unproved $1.0m residual is credited. Any cash-reserve minimum is undisclosed and not deducted, so usable liquidity may be overstated. | [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4—Credit Facility, p. 10; Note 12, p. 20; Capital IQ Financials workbook, Balance Sheet, Sep. 30, 2026] |
| Floating-rate debt (gross) | **$1,621.857 contractual principal** = $1,588.857 reported floating principal + $33.000 October facility draw; 97.96% of $1,655.674m pro-forma contractual principal. | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 9–10; Note 12, p. 20] |
| Hedge coverage (if any) | $192.5m swaps at a 2.676% weighted-average fixed rate; $1.5bn mortgage caps at an 8.01% weighted-average SOFR strike. The new facility draw has no separately disclosed hedge. Caps limit a high-rate tail; they do not fix current interest expense. | [Q3 2026 Form 10-Q, Note 5—Derivative Financial Instruments, pp. 10–12; Item 3—Market Risk, p. 42] |
| Working-capital seasonality / peak build | **Not disclosed / not computable.** Management describes Q3 as expense-heavy but gives no seasonal working-capital build or peak-liquidity amount. | [Q3 2026 earnings-call transcript, prepared remarks, p. 4; Q3 2026 Form 10-Q, MD&A—Liquidity and Capital Resources, pp. 34–35] |

The liquidity calculation preserves `03`’s **gross-obligations** basis because reported FCF is negative and its cash-interest classification and maintenance/value-add/acquisition split are unresolved. Cash interest appears once in the uses; FCF is not subtracted. This is a zero-operating-inflow survival bound, not a cash-flow forecast. The historical EBITDA high-to-low decline in the available FY2021–FY2025 vendor series was 25.3% ($140.643m in FY2023 to $105.086m in FY2021), so the required −30% scenario is already deeper than that observed range; NXRT is cyclical but not a deep commodity business requiring an extra commodity-trough case. [Capital IQ Financials workbook, Income Statement, FY2021–FY2025; `analyses/NXRT_2026-11-30/earnings/06_earnings-quality.md`, §1; `analyses/NXRT_2026-11-30/business-model/10_external-dependency.md`, §§1–3]

## 2. Stress Scenarios

The rate scenario uses the company’s disclosed static sensitivity: eight 25bp steps × $3.490m = $27.920m, plus $0.660m on the new $33.0m variable facility draw (`$33.0m × 2%`), for $28.580m. It assumes the stated 3.75% SOFR rises by 200bp to 5.75%, below the 8.01% weighted-average mortgage-cap strike; it assumes no liability, hedge, or management-response change. [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42; Note 4—Credit Facility, p. 10; Note 5—Derivative Financial Instruments, pp. 10–12]

| Metric | Base | −30% EBITDA | −40% EBITDA | −60% EBITDA | −40% + WC shock | −40% + rates +200bp |
|---|---:|---:|---:|---:|---:|---:|
| EBITDA | $122.615 | $85.830 | $73.569 | $49.046 | Not computable — no disclosed WC build | $73.569 |
| Net debt / EBITDA | 13.12x | 18.74x | 21.86x | 32.79x | Not computable | 21.86x |
| EBITDA / interest | 1.83x | 1.28x | 1.10x | 0.73x | Not computable | 0.77x = $73.569 / $95.713 |
| Tightest covenant headroom | Actual: not assessable | Actual: not assessable | Actual: not assessable | Actual: not assessable | Not computable | Actual: not assessable |
| Covenant breach? (Y/N) | Actual: not assessable; generic proxy: Y | Actual: not assessable; generic proxy: Y | Actual: not assessable; generic proxy: Y | Actual: not assessable; generic proxy: Y | Not computable | Actual: not assessable; generic proxy: Y |
| 12-month liquidity gap *(negative = deficit; gross-obligations basis)* | $(0.039)–$(3.365) | $(0.039)–$(3.365) | $(0.039)–$(3.365) | $(0.039)–$(3.365) | Not computable | $(28.619)–$(31.945) |
| Survives without external action? (Y/N) | **N** — partial gross-bound deficit; relies on facility compliance/cash generation | **N** | **N** | **N** | Not assessable | **N** — material deficit |

The generic covenant proxy is a labelled partial-data check, not a finding about NXRT’s facility: on the pro-forma inputs, a 4.5x maximum net-leverage proxy has −191.5% signed headroom at base and a 2.0x minimum EBITDA/interest proxy has −8.7% signed headroom at base. The filing says management was compliant at 30 September 2026, which confirms these assumed tests do not replicate the undisclosed contractual definitions. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Balance-Sheet-Survival `MODULE_RULES.md`, Partial-Data Rules]

The working-capital-shock column is deliberately not calculated. No filing source measures a seasonal cash build or a peak liquidity need, and inventing a percentage of revenue would create a false-precision result. The market-closure test is applied in the survival read: no principal matures over the next 12 months, but the gross cash-use bound still needs the currently drawable facility. [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10; `analyses/NXRT_2026-11-30/balance-sheet-survival/03_liquidity-runway.md`, §3]

All scenarios assume zero management mitigation — this is a survival bound, not a forecast; the earnings module's realised-offset case (`earnings/07` §2) is the expected-outcome read. No `earnings/07` output was supplied to this run, so this report does not assert a realised-offset outcome.

Calculation audit — executed against the cited frozen inputs:

```text
$ python3.12 -c '
E=122.615; nd=1608.350; interest=65.100+33*0.0616; liquidity=15.803+4.597+(118.855-33); cash_interest=79.743+33*0.0616; maint=(10.977,14.303); dividend=13.541; rate_extra=8*3.490+33*0.02
print(f"inputs E={E:.3f}, nd={nd:.3f}, interest={interest:.3f}, liquidity={liquidity:.3f}, cash_interest={cash_interest:.3f}, rate_extra={rate_extra:.3f}")
print("case, EBITDA, ND/EBITDA, EBITDA/interest, liquidity_gap_low, liquidity_gap_high")
for label,h in (("base",0),("minus30",.30),("minus40",.40),("minus60",.60)):
    e=E*(1-h); low=liquidity-(cash_interest+maint[0]+dividend); high=liquidity-(cash_interest+maint[1]+dividend); print(f"{label},{e:.3f},{nd/e:.2f}x,{e/interest:.2f}x,{low:+.3f},{high:+.3f}")
e=E*.60; shocked_interest=interest+rate_extra; low=liquidity-(cash_interest+rate_extra+maint[0]+dividend); high=liquidity-(cash_interest+rate_extra+maint[1]+dividend); print(f"minus40_rate200,{e:.3f},{nd/e:.2f}x,{e/shocked_interest:.2f}x,{low:+.3f},{high:+.3f}")
print(f"generic_max4_h={(1-nd/(4*E))*100:.1f}%; generic_max4_5_h={(1-nd/(4.5*E))*100:.1f}%; generic_min2_h={(1-(2*interest)/E)*100:.1f}%; generic_min3_h={(1-(3*interest)/E)*100:.1f}%; netlev6_h={(1-nd/(6*E))*100:.1f}%")
print(f"gross_liquidity_break=0.0% because gap_at_h0={liquidity-(cash_interest+maint[0]+dividend):+.3f} to {liquidity-(cash_interest+maint[1]+dividend):+.3f}")
print(f"unadopted_FCF_scaling_h={(liquidity-13.541-37.997)/74.386*100:.1f}%")
'
inputs E=122.615, nd=1608.350, interest=67.133, liquidity=106.255, cash_interest=81.776, rate_extra=28.580
case, EBITDA, ND/EBITDA, EBITDA/interest, liquidity_gap_low, liquidity_gap_high
base,122.615,13.12x,1.83x,-0.039,-3.365
minus30,85.830,18.74x,1.28x,-0.039,-3.365
minus40,73.569,21.86x,1.10x,-0.039,-3.365
minus60,49.046,32.79x,0.73x,-0.039,-3.365
minus40_rate200,73.569,21.86x,0.77x,-28.619,-31.945
generic_max4_h=-227.9%; generic_max4_5_h=-191.5%; generic_min2_h=-9.5%; generic_min3_h=-64.3%; netlev6_h=-118.6%
gross_liquidity_break=0.0% because gap_at_h0=-0.039 to -3.365
unadopted_FCF_scaling_h=73.6%
```

## 3. Break Points

| Break Point | EBITDA Decline That Triggers It |
|---|---:|
| Tightest actual covenant breaches | **Not assessable.** The contractual threshold, actual test, numerator, covenant EBITDA, springing trigger and cure rights are undisclosed. |
| Committed liquidity exhausted within 12 months | **Already at 0% decline on the pro-forma gross-obligations bound.** $106.255m liquidity − ($81.776m cash interest + $10.977–$14.303m maintenance/replacement + $13.541m declared dividend) = **$(0.039)–$(3.365)m**. |
| Net leverage exceeds 6x | **Already exceeded at base; h = −118.6%.** This 6x line is an illustrative refinancing-market gate, not an NXRT covenant. |

The executed direction-aware generic checks are shown only because the actual covenant is absent. For a MAX/ceiling 4.0x net-leverage proxy, `h = 1 − $1,608.350 / (4.0 × $122.615) = −227.9%`; for the 4.5x proxy, `h = −191.5%`. For a MIN/floor 2.0x EBITDA/interest proxy, `h = 1 − (2.0 × $67.133) / $122.615 = −9.5%`; for 3.0x, `h = −64.3%`. Each is already failed at today’s pro-forma inputs, but none establishes a breach because NXRT’s real definitions and thresholds are not disclosed. The 6x gate uses the same MAX solve: `h = 1 − $1,608.350 / (6.0 × $122.615) = −118.6%`. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Balance-Sheet-Survival `MODULE_RULES.md`, Covenant Definition Rigor]

No FCF-to-EBITDA scaling is used for the liquidity break point: `03` selected a gross-obligations method precisely because the available $37.997m reported FCF is negative, cash-interest classification is unresolved, and total real-estate additions do not split maintenance, value-add and acquisitions. For scale only, an unadopted legacy sensitivity would set `stressed FCF(h) ≈ −$37.997m − $74.386m × h`, using the observed 60.7% CFO/EBITDA conversion and holding additions fixed; applied to the pro-forma $106.255m liquidity and only the declared $13.541m dividend, it solves to about **73.6%**. That figure is not a published liquidity break point because it would substitute an unproven FCF scaling for the selected gross basis and omit unclassified cash-finance effects. [Capital IQ Financials workbook, Cash Flow and Income Statement, LTM Sep. 30, 2026; Q3 2026 Form 10-Q, Statements of Cash Flows, p. 5; `analyses/NXRT_2026-11-30/balance-sheet-survival/03_liquidity-runway.md`, §§2–3]

## 4. Survival Read

The structure first fails the 12-month gross-obligations bound at **0% EBITDA decline** after incorporating the known October draw and acquisition: the deficit is small at $(0.039)–$(3.365)m, but it excludes an undisclosed cash-reserve minimum, future undeclared distributions and any seasonal working-capital peak. A 30–40% EBITDA decline is not independently survivable on this evidence: EBITDA/interest falls to 1.28x–1.10x, actual covenant status remains not assessable, and preserving the facility’s $85.855m availability is necessary. With unsecured refinancing shut for 12 months, no contractual principal is due, but the market-closure test still fails the gross cash-use bound; management would need operating cash generation beyond this zero-inflow bound, lower spending/distributions, an asset sale, or continued facility access, while an equity raise or covenant waiver cannot be ruled in or out without the agreement and compliance certificate. At −40% EBITDA plus a 200bp rate move, the gross deficit widens to $(28.619)–$(31.945)m and interest coverage to 0.77x; that is the clearest external-action case. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10; Note 12, p. 20; Item 3—Market Risk, p. 42]
