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
