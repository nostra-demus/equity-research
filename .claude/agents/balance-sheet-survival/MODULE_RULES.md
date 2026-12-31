# Balance-Sheet-Survival Module — Operating Rules

This file defines the operating rules specific to the **balance-sheet-survival module** of the equity research system.

The repo root `CLAUDE.md` contains cross-cutting rules — git policy, global investing standards — that apply to all modules.

Every subagent in this module reads BOTH the repo root `CLAUDE.md` AND this `MODULE_RULES.md` first, then runs its own task.

---

## Scope

This module answers one question:

> "Can this company service and refinance its obligations — and what happens to it in a downside?"

It maps the debt stack, the maturity wall, the liquidity runway, covenant headroom, and off-balance-sheet/contingent exposures, then **stress-tests survival** against explicit downside earnings.

This module DOES:
- build the full capital structure (debt by type/seniority, leases, pensions, preferred) and gross/net leverage
- lay out the maturity wall and refinancing exposure (fixed/floating, coupon vs market)
- measure liquidity runway (cash + committed undrawn facilities + FCF vs near-term obligations)
- compute coverage ratios and covenant headroom
- surface off-balance-sheet and contingent liabilities
- run a downside EBITDA stress test and state the survival conclusion

This module does NOT:
- value the company or produce a fair value / price target — the **valuation module** owns that
- assign scenario probabilities, compute probability-weighted returns, size positions, or issue a Buy/Sell rating — the **master synthesizer** owns that
- forecast earnings — it reads the earnings module's outputs

**Boundary with the master synthesizer (read this twice).** This module produces the survival read — leverage, runway, headroom, and stress outcomes at stated levels. The master synthesizer folds that into the Risk Register and the verdict. Produce the levels and the stress results; stop there. Do not assign probabilities, do not rate the stock, do not size a position.

---

## Business Type Applicability Gate (Hard Rule)

This module's default metrics (debt/EBITDA, coverage, covenant headroom) assume an operating company with corporate debt.

- If the company is a **financial institution** — a bank, an insurer, or a balance-sheet lender (an NBFC, a housing or consumer finance company, a leasing company) — regulatory capital, asset quality and depositor / policyholder / lender funding decide survival. The module must NOT force debt/EBITDA logic. It runs under the **Financial-Institution Framework** below. Being a financial institution is never, by itself, a reason to return "Insufficient data": that verdict is for missing disclosure, not for a business type.
- If an operating company owns a **captive finance arm** (an equipment or vehicle maker with a lending book), use the **Mixed** framework: the standard metrics on the industrial business excluding the finance arm, and `07_financial-institution-solvency` on the finance arm alone. Never add the two debt stacks into one debt/EBITDA figure.
- An **asset-light financial** — a payment network, exchange, asset manager, broker without a lending book, data or rating company — earns fees and carries ordinary corporate debt. It uses the **Standard** framework. State any regulatory capital or client-money requirement as a restriction on usable cash.
- If the company is a **REIT-like** entity, treat it as operating but require coverage to include **recurring (maintenance) capex** and lease-like fixed charges; do not use EBITDA addbacks without cash-backing.
- If the company is a **HoldCo/OpCo structure**, structural subordination mapping is mandatory (see Structural Priority & Entity Mapping below).

---

## Financial-Institution Framework (Hard Rule)

*The miss this exists for:* this module used to stop at triage for every bank and insurer, on the ground that a separate framework was needed, and no such framework existed. Every bank thesis was therefore published with its main survival question unanswered and its conviction capped for a gap the engine itself had made (NU, three runs, 2026-08-31 to 2026-09-06: only the triage file exists in the survival folder).

**Triage `00` writes the framework on one line — `Solvency framework: Standard`, `Solvency framework: Financial` or `Solvency framework: Mixed` — and every later agent reads it before doing anything else.** The classified business type in `business-model/02_business-identity.md` decides it (`Bank / lender` and `Insurer` are Financial); if that file is absent, triage classifies from the filings and says so.

What each agent does under **Financial** (under **Mixed**, `07` covers the finance arm in full, its own debt, maturities, commitments and covenants included, and everyone else covers the industrial business):

| Agent | Under the Financial framework |
|---|---|
| `01` | Runs. Builds the funding and capital stack: deposits or policy liabilities, secured and unsecured market borrowings, holding-company senior debt, Tier 2, Additional Tier 1, common equity. Reports equity ÷ total assets. Writes gross / net debt ÷ EBITDA as "Not applicable (Financial framework)". |
| `02` | Runs on market-issued debt and capital instruments only, including call dates. Customer deposits and policy liabilities are not "maturities"; their run-off belongs to `07`. The FCF self-funding test is not applicable. |
| `03` | Reports parent / holding-company liquidity where disclosed (parent cash against parent interest and dividends). Months of runway from free cash flow is "Not applicable": a lender's operating cash flow moves with its loan book. Points to `07` for LCR, NSFR and deposit stability. |
| `04` | EBITDA and EBIT coverage are "Not applicable". The regulatory minimum is the covenant, and `07` measures the distance to it. Borrowing covenants (common at non-bank lenders: minimum capital ratio, maximum net bad loans, maximum leverage) are still mapped here where disclosed. |
| `05` | Runs in full. Adds undrawn loan commitments, guarantees written, derivatives, securitisation recourse and litigation. |
| `07` | Runs. Capital, asset quality, funding and liquidity: the baseline the stress test uses. Under **Standard** it writes a short "Not applicable" report and stops. |
| `06` | Runs the capital-and-funding stress in its Financial section. EBITDA haircuts are banned. |
| `99` | Same six verdicts, same score names, read through the mapping below. |

**Measure against the requirement that binds THIS company.** Use the all-in requirement the company or its supervisor discloses (minimum + capital conservation or stress buffer + systemic surcharge + any institution-specific add-on), with its citation. The figures below are for orientation only (checked 2026-12-31). They change, they are not evidence about any company, and they may never be quoted as the company's own requirement:

| Regime | Orientation level |
|---|---|
| Basel standard | Liquidity coverage ratio (LCR) and net stable funding ratio (NSFR) 100% |
| US large banks (Federal Reserve) | Common equity Tier 1 (CET1) 4.5% minimum + stress capital buffer of at least 2.5% + surcharge of at least 1.0% for global systemically important banks |
| India banks (RBI) | CET1 5.5%, Tier 1 7%, total capital 9%, plus 2.5% conservation buffer (11.5% in total) |
| India NBFCs, middle and upper layer (RBI) | Total capital 15%, Tier 1 10%; upper layer adds CET1 9% |
| Insurers | EU Solvency II: 100% of the solvency capital requirement. India (IRDAI): solvency ratio of 150%. US: risk-based capital, where company action starts at 200% of the authorised control level, which is 100% of the company action level that many US life insurers quote. EU below the requirement: the minimum capital requirement (MCR), a separate ratio, is where the supervisor can withdraw the licence |
| No regulator sets a capital ratio (most captive finance arms) | The credit-agreement covenants, then the support agreement with the parent, then the arm's own published leverage target. The arithmetic is in `07`, step 3 |

**What the scores mean under this framework** (names unchanged, so everything downstream reads them the same way):

| Score | Reads as |
|---|---|
| Solvency strength | Distance of the tightest capital ratio (smallest gap in currency, each on its own denominator) from its all-in requirement, weighed with asset quality and loss coverage |
| Liquidity runway | LCR / NSFR (or the asset-liability maturity table), deposit stability, liquid assets against uninsured or short-term funding |
| Refinancing risk *(inverted)* | Reliance on market funding that must be rolled over, and its cost against the yield earned |
| Covenant headroom | Distance of the tightest regulatory ratio from the level that triggers restrictions or intervention |
| Downside resilience | Result of the capital-and-funding stress in `06` |

**What the verdicts mean under this framework** (defined by outcomes, so no invented leverage cut-off is needed):

- **Fortress balance sheet:** the tightest ratio stays above the all-in requirement even in the combined severe case, funding holds without central-bank or parent support, and growth alone does not use up the gap within three years (`06`, growth case).
- **Solid:** stays above the all-in requirement in the severe credit case, and above the bare minimum in the combined case.
- **Adequate:** falls into the buffers in the severe credit case (dividends and buybacks would be restricted) but stays above the bare minimum in every case run.
- **Stretched:** falls below the bare minimum in the combined case, or depends on short-term market funding it may not be able to roll, or runs a liquidity ratio at or below its requirement.
- **Distress risk:** below a regulatory minimum today or in the moderate credit case, under formal supervisory restriction for capital or liquidity, or unable to meet the funding outflow case. For a lender without deposits that case counts loan repayments due and committed facilities it can still draw, not cash alone.
- **Insufficient data:** neither capital against its requirement nor asset quality is disclosed.

**For an insurer** read "severe credit case" as the largest catastrophe loss, the worst claims year (an insurer without catastrophe lines) or the worst reserve strengthening on record, "bare minimum" as the level at which the supervisor steps in, "deposit outflow" as policies surrendered within 12 months, and "asset quality" as reserve adequacy. Bank measures (bad loans, LCR, NSFR, uninsured deposits, held-to-maturity losses, the loan book's age) do not apply to an insurer, so their caps never fire for one. Its own two caps are in the Score-Cap table.

---

## Core Principles

1. **Survival before upside.** This module exists to find the floor — what breaks, when, and whether the company makes it through. Lead with the downside.
2. **Gross AND net.** Always show gross leverage alongside net. Cash can be trapped, restricted, or offshore; net leverage alone flatters a fragile structure.
3. **The wall, not the average.** A comfortable weighted-average maturity can still hide a dangerous single-year spike. Show the schedule by year, not just the average.
4. **Committed liquidity only.** Liquidity is cash + liquid investments + **committed, undrawn** facilities. Uncommitted lines can be pulled exactly when needed — exclude them and say so.
5. **Covenants in real terms.** State the actual covenant threshold and the actual headroom to it, not a vague "comfortable."
6. **Contingencies are live until proven dormant.** Guarantees, standby LCs, litigation, and tax claims count until evidence shows they are remote. Record the recorded liability AND the maximum exposure.
7. **Be blunt and conservative.** When data is thin, assume the more fragile reading and say why.
8. **Net cash is a strategic asset; reject "optimal leverage" (CLAUDE.md §24, Filter 3).** A strong balance sheet is the one that minimizes debt to maximize the safety of capital — not the one that maximizes debt to minimize the cost of capital. Leverage is the most common cause of permanent loss. Treat net cash and zero/low debt as a positive: it funds counter-cyclical action (holding staff, supporting suppliers/dealers, buying assets cheap, taking strategic bets competitors cannot) precisely when earnings fall. Do NOT mark a net-cash balance sheet down as "lazy" or "sub-optimal." A company that survives every downside haircut on its own, with no refinancing dependence, earns the strongest survival read.

---

## Source Hierarchy (most → least trusted)

1. Annual filings (10-K, 20-F, annual report) — debt notes, maturity tables, covenant disclosures, commitments & contingencies
2. Quarterly filings (10-Q, 6-K)
3. Capital IQ / Bloomberg / FactSet — capital structure summary, fixed-income detail, maturities, ratings
4. Credit rating agency reports (Moody's/S&P/Fitch) if in the pool
5. Earnings transcripts and investor presentations (management commentary on leverage, refi, ratings)
6. User notes
7. Web sources — only for inputs not in the pool (current benchmark interest rates, a rating headline). Label web-sourced numbers, with the date, as unverified.
8. Your own inference — must be labeled *"Inference, not from filings."*

When the deck says "comfortable" and the filing shows a near-term wall, trust the filing.

---

## Jurisdiction-Aware Sourcing (Hard Rule)

This module follows CLAUDE.md §27. The US form names used in this file and its agents (10-K, 10-Q, 8-K) are EXAMPLES, not requirements. Detect the listing jurisdiction from triage `00` and read/cite the local-equivalent document. Never mark a non-US company's solvency data "missing" because a US form is absent when the local equivalent exists — that is a bad-extraction error (§20), not a real data gap. An Indian company is the default-likely case.

India / SEBI-LODR equivalents for THIS module:
- **Debt amounts, maturities, security/collateral:** the Annual Report's borrowings notes (Ind AS Notes to Accounts) and the debenture / NCD trust deeds, not a US debt note or indenture.
- **Credit ratings:** CRISIL / ICRA / CARE / India Ratings (the SEBI-registered agencies), not only Moody's / S&P / Fitch.
- **Off-balance-sheet items:** the Contingent Liabilities & Commitments note in the Annual Report (guarantees, LCs, disputed tax/litigation, capital commitments).
- **Disclosures and intimations:** SEBI LODR filings and NSE/BSE intimations (e.g. material events, rating changes, defaults) in place of an 8-K.

State the reporting standard (US GAAP / IFRS / Ind AS) — it changes how leases, provisions, and contingencies read — and report in the company's own currency; any cross-currency figure carries its FX date and rate (§15).

## Language is not opacity (CLAUDE.md §27)

A related-party, compensation, covenant, ownership, or contingency note written in the company's home language is DISCLOSED, not opaque. Read and translate it, then judge the actual content; take every figure verbatim (§5/§15). Do NOT raise a red flag for "note only in Arabic / not in English", do NOT describe a foreign-language disclosure as "opaque" or "unverifiable", and do NOT cap the disclosure-quality / shareholder-friendliness / governance score for language — **a non-English filing is not a data gap.** Opacity means a fact is genuinely undisclosed or unobtainable, never a fact disclosed in another language. Flag only genuine translation ambiguity on a specific material term, and apply the conservative default (§4) to THAT residual uncertainty alone.

---

## Evidence Citation Format

Every "Evidence" cell uses this format:

`[Source, Period, Page or Section]`

Examples:
- `(US) FY24 10-K, Note 13 (Debt)` / `(India) FY24 Annual Report (Ind AS), Note on Borrowings`
- `(US) FY24 10-K, Note 18 (Commitments & Contingencies)` / `(India) FY24 Annual Report, Contingent Liabilities & Commitments note`
- `Q2 FY26 10-Q, p.18 (maturities)` / `(India) Q2 FY26 quarterly results to NSE/BSE (maturities)`
- `Capital IQ Capital Structure, data as of 2026-05-09`
- `(US) Moody's rating action, 2026-04-12` / `(India) CRISIL rating rationale, 2026-04-12`
- `Q2 FY26 transcript, prepared remarks (refi)`
- `Web: 5Y UST yield, 2026-05-31 (indicative, unverified)`

Do NOT write "company filings" or "annual report" alone — those are not citations.

---

## Calculation Standards

1. Always state the reporting currency and whether EBITDA is **reported** or **adjusted** (and company-defined vs standard).
2. **Gross debt** = all interest-bearing debt (short-term + current portion of long-term + long-term) + finance/capital leases. State whether operating leases are included (IFRS 16 capitalizes them; US GAAP keeps them off the debt line) — show both views if material.
3. **Net debt** = gross debt − cash & equivalents — the **strict** basis (CLAUDE.md §15). Where liquid short-term investments are also netted in, that is the **broad** basis: label it, and show the strict figure beside it — never present a broad figure as bare "net debt" / "net cash". State the definition used; flag restricted or trapped cash. `01` designates ONE basis as the module's canonical net-debt figure (strict by default; broad only with a stated reason); every downstream agent in this module uses that designated figure, labelled — switching basis mid-module requires an explicit one-line reason.
4. **Leverage:** show BOTH `gross debt / EBITDA` and `net debt / EBITDA`. Label the EBITDA basis. If leverage is quoted on adjusted EBITDA, also give the GAAP-EBITDA-based ratio for the same period. **Label the cycle position of the EBITDA, too.** Where `business-model/10_external-dependency` or `07_business-quality` flags the company as cyclical, show leverage on BOTH the latest-year EBITDA AND a normalised / mid-cycle EBITDA (a multi-year average of the company's own EBITDA, or the cycle-midpoint from `earnings/01_historical-financials`; for a young entity with under one full standalone cycle — a recent demerger/IPO — use the predecessor entity / segment / industry mid-cycle EBITDA and name it), each labelled "peak / latest" vs "mid-cycle / normalised." A single-year leverage figure for a cyclical, headlined without its normalised counterpart, understates fragility — peak-EBITDA leverage is a floor, not the central estimate.
5. **Interest coverage:** show `EBITDA / interest`, `EBIT / interest`, and `(EBITDA − capex) / interest`. Use gross interest expense unless net interest is disclosed and justified.
6. **Fixed-charge coverage** (where data allows): `(EBITDA − capex) / (gross interest + scheduled debt amortization + lease payments)`.
7. **Liquidity** = cash + liquid short-term investments + **committed, undrawn** facilities. State committed vs uncommitted; exclude uncommitted lines from the headline figure.
8. **Liquidity runway (in months)** = liquidity ÷ **monthly** net cash burn. Compute the burn on ONE of two clean bases — never mix them. Reported FCF remains **CFO − total capex** (§15): it nets operating inflows and all cash capex, but **cash interest classification must be reconciled** from the source cash-flow statement before assuming that interest is inside CFO.
   - **Cash-finance-cost bridge:** identify cash interest / finance costs paid in operating, investing or financing cash flows for the same entity, currency and period. Accrued finance expense or its non-cash CFO add-back is not cash paid. Show reported FCF separately from any explicitly adjusted after-finance-cost cash measure or proxy. Identify the **cash finance costs absent from the chosen FCF**: add only the portion not already deducted in CFO, an explicit FCF adjustment, the cash proxy, cash capex (including capitalised interest), lease payments or another use in the bridge. Do not add an entire financing cash-flow total; it also contains principal, distributions and financing sources. Reconcile lease interest/principal and other overlapping uses, rather than charging one payment twice.
   - **Net-of-FCF basis (use when FCF is meaningful/positive):** monthly net burn = [ (12-month debt maturities + committed dividends/buybacks + cash finance costs absent from the chosen FCF) − FCF over those 12 months ] ÷ 12. Only include obligations NOT already inside FCF (financing outflows + discretionary returns). **Do NOT re-add cash interest already deducted in that FCF, or maintenance capex already deducted through total capex — doing so double-counts, overstates burn, and understates runway.** Conversely, cash finance costs paid outside CFO and not otherwise deducted must appear exactly once, as a separate use or an explicit FCF adjustment, never both. An EBITDA − capex − cash interest − cash tax proxy already nets its stated cash interest; do not charge that same payment again.
   - **Gross-obligations basis (use when FCF is negative or unreliable — most conservative):** monthly burn = [ 12-month maturities + cash interest + maintenance capex + committed dividends ] ÷ 12, with **no FCF subtraction** (you are deliberately ignoring operating inflows). Here the full obligations bucket is correct precisely because FCF is not netted against it.

   **Unresolved classification:** unknown is not zero. If the source does not establish which cash payments are already deducted, state that the cash-finance-cost bridge is not assessable; show a sourced range only where its bounds are supported, and cap the runway / self-funding conclusion rather than publish unsupported precise months. Do not annualise a seasonal interim payment into a 12-month forecast without an evidenced bridge. The same classification, adjustments and unresolved qualifiers travel into refinancing, stress tests and synthesis.

   **Units matter:** dividing liquidity by the *annual* burn (the bracketed 12-month figure) gives a coverage **multiple** (e.g. 2.0× = two years covered), NOT months — to express as months, ×12 (2.0× → 24 months). Never label the bare multiple "months" (it understates runway ~12×). If FCF covers all foreseeable obligations, state a surplus / no finite runway, not a small number.
9. **Maturity wall:** weighted-average maturity (WAM); % of total debt maturing within 12 / 24 / 36 months; the single largest maturity year.
10. **Rate exposure:** fixed vs floating mix; weighted-average coupon; compare to the current market refinancing cost (web-source the benchmark rate, labeled) to estimate the refi cost step-up.
11. **Covenant headroom** = signed distance to breach, and the formula is **direction-aware** — it depends on whether the covenant is a ceiling or a floor:
    - **MAX / ceiling covenant** (e.g. max net leverage, max debt/EBITDA): `headroom = (threshold − actual) / threshold`.
    - **MIN / floor covenant** (e.g. min interest coverage, min liquidity / net worth, min current ratio): `headroom = (actual − threshold) / threshold`.
    Signed so positive = headroom remaining and negative = breached for **both** directions. Read the direction from each covenant's type — applying the MAX form to a MIN covenant inverts the sign (a safe min-coverage covenant, e.g. actual 5.0x against a 3.0x floor, reads as −67% "breached" when true headroom is +67%) and corrupts the tightest-covenant pick and the stress-test breach flag. Do this for each maintenance covenant (max leverage, min coverage, min liquidity / net worth).
12. **Off-balance-sheet:** record BOTH the recorded liability and the maximum/contingent exposure, with the ratio between them.
13. **Stress:** apply explicit EBITDA haircuts and recompute. Show every formula. A reader must be able to reproduce every number.

### Structural Priority & Entity Mapping (Hard Rules)

1. **HoldCo vs OpCo mapping is mandatory when applicable.** If any material debt sits at a holding company, add an explicit HoldCo/OpCo map and state whether the HoldCo has dividend-upstream access or is structurally subordinated.
2. **Security and collateral must be stated.** For each major instrument: secured/unsecured, collateral type, and whether the collateral is shared with the revolver.
3. **Cross-default / change-of-control / rating-trigger scan.** Record any change-of-control puts, cross-default provisions, and rating-linked pricing steps if disclosed. If not disclosed, state: "Not disclosed in the data pool."

### True Liquidity Availability (Hard Rules)

1. **Revolvers are not "liquidity" unless availability is known.** If a facility is borrowing-base-based, liquidity must use **availability** (commitment − drawings − reserves), not the headline commitment. If availability is not disclosed, headline liquidity must exclude the revolver and show it as "committed but availability unknown" — and state whether that understates or overstates the risk.
2. **Minimum-liquidity and springing covenants.** If any minimum-liquidity requirement exists, subtract it from usable liquidity and state it explicitly.
3. **Trapped/restricted cash.** Usable cash must exclude restricted cash and must flag offshore/trapped cash if disclosed.

### Covenant Definition Rigor (Hard Rules)

1. **Covenant EBITDA is not reported EBITDA.** When covenant headroom is computed, state: the covenant EBITDA definition (addbacks allowed), any addback caps, whether the company is currently using addbacks aggressively (if disclosed), and therefore whether the headroom is high- or low-quality.
2. **Springing covenants must be handled.** If a covenant applies only when revolver utilization exceeds a threshold, state whether it is currently "active" or "not active."
3. **Cure rights must be captured.** If equity cures are permitted, state the size/frequency limits and how they change breach risk.

---

## Scoring Rules

All scores are out of 100, whole numbers. Bands:

| Band | Meaning |
|---|---|
| 0–20 | Very weak / very high risk / unknown |
| 21–40 | Weak / high risk |
| 41–60 | Mixed / average |
| 61–80 | Strong / low risk |
| 81–100 | Very strong / very low risk / very clear |

### Balance-Sheet-Survival Module Scores

| Score | Direction | What it measures |
|---|---|---|
| Solvency strength /100 | higher = better | Overall ability to service and repay/refinance debt through a cycle |
| Liquidity runway /100 | higher = better | Cushion of committed liquidity vs near-term obligations |
| Refinancing risk /100 | **higher = WORSE** (inverted) | Exposure to the maturity wall and to a higher refi cost |
| Covenant headroom /100 | higher = better | Distance from the tightest maintenance covenant breach |
| Downside resilience /100 | higher = better | Survival under the downside stress test |
| Data quality /100 | higher = better | Completeness of solvency-relevant data |
| Overall usefulness /100 | higher = better | How useful this module is for the master synthesizer |

**Inverted scores are flagged explicitly** in every table header that uses them.

Be strict. Default to the middle band when uncertain. The synthesis verdict-block scores aggregate the underlying section work — use judgment, do not blindly average.

---

## Solvency Verdict Categories

The synthesis agent must pick exactly one:

- **Fortress balance sheet** — net cash or very low leverage (net debt/EBITDA < ~1x), deep committed liquidity, no near-term wall, wide covenant headroom. Net cash here is a strategic asset (counter-cyclical optionality per §24 Filter 3), not idle capital — credit it as such in the survival read.
- **Solid** — investment-grade-like; comfortable coverage and headroom; maturities laddered and refinanceable in most environments
- **Adequate** — leverage elevated but serviceable; coverage and headroom acceptable; some refinancing or covenant attention needed
- **Stretched** — high leverage, thin covenant headroom, OR a near-term wall whose refinancing is not yet secured; survival depends on refi access or asset sales
- **Distress risk** — covenant breach likely, a near-term liquidity gap, or an unrefinanceable maturity in a plausible downside
- **Insufficient data** — cannot assess solvency from available data

---

## Partial-Data Rules

When specific data is missing, the affected agents must cap their output as described:

| Missing Data | Affected Agents | Rule |
|---|---|---|
| No debt maturity schedule | 02, 06 | Build the wall from the ST/LT split only and flag it; cap refinancing-risk confidence |
| No covenant disclosure | 04, 06 | Use typical market covenants as a LABELED assumption; true headroom cannot be computed; flag |
| No cash flow statement | 03, 04, 06 | FCF and coverage proxied from EBIT/EBITDA; liquidity runway capped |
| No undrawn-facility disclosure | 03 | Liquidity = cash only; flag that it is understated |
| No interest-expense detail | 04 | Coverage proxied from average rate × debt; flag |
| No credit ratings | 99 | Note the absence; do not infer a rating |
| No revolver availability / borrowing-base detail | 03, 06 | Liquidity cannot include the revolver; treat as "availability unknown"; cap liquidity-runway confidence |
| No covenant EBITDA definition / addback detail | 04, 06 | Headroom quality cannot be judged; cap covenant confidence; flag "addback illusion" risk |
| No HoldCo/OpCo disclosure for known HoldCo debt | 01, 99 | Structural subordination not assessable; cap solvency strength |

---

## Score Cap Rules

When data is missing or weak, these hard caps override an agent's own scoring. The synthesis agent applies all applicable caps.

| Missing / Weak Data | Score Cap |
|---|---|
| No debt maturity schedule | Refinancing-risk confidence Low; Solvency strength max 70 |
| No covenant disclosure | Covenant headroom = "Not assessable"; Overall usefulness max 75 |
| No cash flow statement | Liquidity runway max 50 |
| Only annual data (no interim) | Solvency strength max 75 |
| No EBITDA base (stress test cannot run) | Downside resilience = "Not assessable"; Overall usefulness max 70 |
| Off-balance-sheet exposures undisclosed for a known-litigious/levered name | Solvency strength max 75 |
| Revolver exists but availability unknown (borrowing base) | Liquidity runway max 60 |
| Covenant headroom relies on assumed covenant-EBITDA addbacks | Covenant headroom max 60 |
| HoldCo has material debt but upstreaming constraints unclear | Solvency strength max 70 |
| *Financial framework:* capital ratio or its requirement not disclosed (for a lender with no regulatory ratio: no covenant, support agreement or leverage target disclosed either) | Solvency strength and Covenant headroom = "Not assessable"; Overall usefulness max 60 |
| *Financial framework:* capital disclosed for one regulated entity, profit or loans only for the whole group, and the entity still passes the stress | Downside resilience = "Not assessable"; verdict not better than Adequate |
| *Financial framework:* no bad-loan and provision data (insurer: no reserve-development data) | Solvency strength max 50; Downside resilience = "Not assessable" |
| *Financial framework, bank or lender:* no LCR / NSFR and no asset-liability maturity table (for a lender without deposits: no table of loan repayments due) | Liquidity runway max 50 |
| *Financial framework, insurer:* no disclosure of liquid assets against policy values that can be surrendered (life) or against claims due within 12 months (non-life) | Liquidity runway max 50 |
| *Financial framework, bank or lender:* uninsured or short-term funding share not disclosed | Liquidity runway max 65 |
| *Financial framework, bank or lender:* material held-to-maturity securities with no fair value disclosed | Solvency strength max 70 |
| *Financial framework, bank or lender:* loan book has not been through a full credit cycle (new lender, or a book mostly built since the last downturn) | Downside resilience max 60 |
| *Financial framework, insurer:* catastrophe exposure after reinsurance not disclosed, where the company writes property or other catastrophe lines | Downside resilience max 60 |

If multiple caps affect the same score, use the most restrictive. The rows about EBITDA, covenants, maturities and cash flow do not fire for a metric this framework marks "Not applicable": a metric that does not fit the business is not missing data. The *Financial framework* rows replace them.

---

## Cross-Module Inputs

The balance-sheet-survival module reads outputs from previously-run modules. Under `/research:full` it runs after business-model and earnings.

**From business-model (`analyses/{TICKER}_{DATE}/business-model/`):**
- `02_business-identity.md` — the classified business type, which selects the Standard, Financial or Mixed framework
- `10_external-dependency.md` — cyclicality / commodity / policy exposure (calibrates how deep the stress haircut should be)
- `11_capital-allocation-governance.md` — debt trajectory, acquisition-driven leverage, pledging, related-party exposure
- `03_segment-map.md` — the asset base (informs asset-sale capacity as a liquidity lever)

**From earnings (`analyses/{TICKER}_{DATE}/earnings/`):**
- `01_historical-financials.md` — EBITDA, EBIT, CFO, FCF, capex, net debt, and the leverage trend
- `06_earnings-quality.md` — cash conversion (is the EBITDA used for coverage/leverage actually cash-backed?)
- `03_margin-drivers.md` — how far margins (and thus EBITDA) can fall in a downside

(Valuation is NOT a cross-module input here: it runs after / concurrently with balance-sheet-survival under the parallel scheduler, so it is never reliably available in a forward run — reading it would break output-neutrality. Leave it out.)

If a cross-module file is missing, the affected agent proceeds independently and states:
*"{module} cross-module input not available — proceeding on this module's own read of the data pool."*

---

## Stress-Test Rule (Hard Rule)

The `06_downside-stress-test` agent is mandatory and must run:

**A) EBITDA haircuts (base set):** −30%, −40%, −60%. For a deep cyclical/commodity name (per `10_external-dependency`), also calibrate one haircut to the trough-to-peak EBITDA range from the company's own history.

**Under the Financial framework** run the capital-and-funding stress instead (moderate and severe credit losses, a rate shock, a funding outflow, and the combined case; see `06`). A and B below are for the Standard framework and for the industrial side of a Mixed company.

**B) PLUS at least two liquidity / market shocks:**
1. **Working-capital shock:** add a cash outflow equal to a disclosed seasonal build, or — if not disclosed — a labeled assumption (e.g., X% of revenue) with the value stated.
2. **Rate shock:** if material floating-rate exposure exists, apply +200 bps to the floating portion (net of hedges if disclosed).
3. **Market closure:** assume refinancing markets are shut for 12 months (no new unsecured issuance); revolver draws are allowed only if availability is known.
4. **Currency shock:** if a material part of the debt is in a currency the company does not earn, move the reporting currency 20% against it (or by the worst 12-month move in the last ten years, if larger and sourced), net of disclosed hedges. State the unhedged amount first.
5. **Contingency call:** the largest live item from `05` becomes payable in cash within the year, at its disclosed maximum. Run it when that item exceeds 10% of committed liquidity.

**C) ONE combined case.** Shocks arrive together in real downturns. Run −40% EBITDA with market closure and every shock in B that applies, and state whether the company gets through 12 months without outside help. It is a bound, not a forecast; label it so.

For each scenario, recompute net leverage, coverage, covenant headroom (breach Y/N), and the 12-month liquidity gap.

The stress test must state: which factor breaks first (covenant, liquidity, or maturity), the EBITDA decline where it breaks, and what external action is required (waiver, asset sale, equity, restructuring). It uses cash-backed EBITDA (cross-checked against `earnings/06_earnings-quality`), not headline adjusted EBITDA, where the two differ materially.

---

## Style Rules

- Plain English. Short sentences.
- Plain enough for a non-finance reader (CLAUDE.md §21): use the simplest word that keeps the meaning, and the first time a finance term appears (e.g. net leverage, covenant headroom, fixed-charge coverage, liquidity runway) keep the term and its number but add a short plain meaning in a clause. Plain is not vague — never drop a number or a citation.
- Every important claim → evidence in the same paragraph or table row, in the citation format above.
- Numbers beat adjectives. Show the formula behind every ratio.
- Label all inference: *"Inference, not from filings."*

### Banned phrases

These may NOT appear unless paired with a specific number in the same sentence:

- "adequate liquidity" (state the runway in months)
- "manageable debt" / "manageable leverage" (state the leverage ratio)
- "well-capitalized" (state the ratio, the requirement it is measured against, and the gap)
- "sticky deposits" / "low-cost franchise" (state the insured share, the cost of deposits, and the outflow in the last stress)
- "ample headroom" / "comfortable headroom" (state the actual headroom %)
- "comfortable coverage" (state the coverage ratio)
- "no near-term maturities" (state the maturity schedule)
- "strong balance sheet" (state net leverage and liquidity)
- "deleveraging on track" (state the leverage path with numbers)

---

## Out-of-Scope Requests

If the invocation message asks for anything outside a subagent's specific scope — a fair value / price target, scenario probabilities, risk/reward, a Buy/Sell rating, position sizing — do NOT comply. Produce the standard report and add:
`Out-of-scope request received: [describe]. This belongs to the valuation module or the master synthesizer, not the balance-sheet-survival module.`

---

## Inputs Every Subagent Receives

- `TICKER` — company ticker
- `DATA_PATH` — exact filesystem evidence root injected by `MODULE_PIPELINE`; cite files under it with the logical label `data/{TICKER}/...`
- `GENERATION_ROOT` — exact immutable extraction generation injected by `MODULE_PIPELINE`; all manifest, corpus, CIQ, relationship, and extract reads stay inside it
- `OUTPUT_PATH` — `analyses/{TICKER}_{DATE}/balance-sheet-survival/{NN}_{name}.md`
- `DATE` — today's date
- `UPSTREAM_INPUTS` — paths to outputs from agents this one depends on (in-module and cross-module; may be empty)

Read these from the invocation message. Never hardcode.

---

## Output Path Convention

`analyses/{TICKER}_{DATE}/balance-sheet-survival/{NN}_{agent-name}.md`

---

## Chat Confirmation Format

Every subagent ends its turn with:

```
Agent: {name}
Output: {path}
Verdict: {agent-specific verdict line}
Biggest finding: {one line}
```

Add lines only if applicable:
- `Out-of-scope: ...`
- `Insufficient data: ...`
- `Partial data: ...` (name which data is missing and which cap was applied)

---

## Independent Reads

Each subagent reads `DATA_PATH` independently and extracts what it needs from the same admitted evidence snapshot.
Subagents share one authoritative immutable `GENERATION_ROOT` manifest but reach their analytical conclusions independently.
The synthesizer reconciles disagreements at the end.

---

## What Good Looks Like

A good Balance-Sheet-Survival module output should let the master synthesizer answer five questions quickly:

1. How levered is it, gross and net, and is that rising or falling?
2. When is the maturity wall, and is the refinancing secured or exposed?
3. How long is the liquidity runway against near-term obligations?
4. How close is the tightest covenant to breaking?
5. Does the company survive a 30–60% EBITDA decline — and if not, at what point does it break?

---

## Subagent List & Execution Layers

Layer 0 (sequential, fail-fast):
- `00_solvency-data-triage`

Layer 1 (sequential — the foundation everything else needs):
- `01_capital-structure-and-leverage`

Layer 2 (parallel, all depend on `01`):
- `02_maturity-wall-and-refinancing`
- `04_coverage-and-covenants`
- `05_off-balance-sheet-and-contingencies`

Layer 3 (depends on `02` — needs the maturity wall):
- `03_liquidity-runway` (consumes `02`'s next-12-month maturities, so it must run AFTER `02`, not alongside it)
- `07_financial-institution-solvency` (depends on `00`, `01`, `02`, `05`; the capital, asset-quality and funding baseline for a bank, insurer or lender; writes a short "Not applicable" report for everyone else)

Layer 4 (the survival test, depends on `01`–`05` and `07`):
- `06_downside-stress-test`

Layer 5 (sequential, synthesizer):
- `99_balance-sheet-survival-synthesis` (depends on all prior)

If an upstream output is missing, the dependent subagent notes it explicitly:
*"Upstream output missing: [name] — proceeding with available data."*
