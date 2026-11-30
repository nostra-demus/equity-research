# Earnings Red Flags — NXRT

## 1. Upstream Evidence Map

All eight required earnings outputs and all five requested business-model outputs are available. The red-flag scan uses the frozen Q3 2026 10-Q, the verbatim Q3 call, and the source-bound Capital IQ extracts. The generation manifest's relevant checks have literal `warnings: []`; their scope is only `repeated monetary separator patterns`, not semantic verification. The corpus has no labelled extractor-warning annotation. Therefore, no amount has an unresolved warning token, source/extract reference, or LF-line/column span to carry forward; the clean limited check is not proof that every number is accurate. [Frozen-generation manifest, 2026-11-30, `numeric_reading_check`; frozen-generation corpus, 2026-11-30, source labels]

### Bullish Evidence

| Source Agent | Claim | Evidence | Confidence |
|---|---|---|---|
| 02_revenue-drivers | Leased occupancy could support a later improvement if it converts to financial occupancy without deeper concessions. | Management reported 94.6% leased, versus 92.9% reported physical occupancy; its Q4 assumption remained only 92.8% average financial occupancy with concessions at 1.9% of gross potential rent. The first is a leading indicator, not a reported recovery. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, prepared remarks pp. 6–7] | Medium |
| 03_margin-drivers | Some property expense may fade after deliberately pulled-forward operating work. | Management said turns, readiness, marketing, and amenity work could keep expenses elevated for one or two quarters; that is guidance, not an achieved saving. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, prepared remarks p. 4] | Medium |
| 04_guidance-consensus | The formal FY2026 GAAP-EPS consensus loss is within management's range. | Vendor GAAP EPS is $(1.69) versus management guidance of $(1.72)–$(1.63) per diluted share. This is like-for-like, unlike the FFO comparison. [Capital IQ Estimates Report, FY2026 Consensus sheet; NXRT Q3 2026 earnings-call transcript, 2026-11-03, p. 6] | High |
| 06_earnings-quality | Cash from operations remains positive and receivables do not indicate a collection build. | TTM CFO was $74.386m; FY2023–FY2025 receivable days fell from 20.86 to 15.54. [Capital IQ Financials, LTM Sep-30-2026 Cash Flow sheet; Capital IQ Financials, FY2023–FY2025 Income Statement and Balance Sheet sheets] | Medium |

### Bearish Evidence

| Source Agent | Claim | Evidence | Confidence |
|---|---|---|---|
| 02_revenue-drivers | The latest realised apartment-demand indicators are deteriorating. | Q3 same-store occupancy was 92.9%, down 70bp year on year; effective monthly rent was $1,487, down 0.7%; September new-lease trade-outs were −6.0%; concessions rose 74% to $0.634m. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, prepared remarks pp. 6–7] | High |
| 03_margin-drivers | Same-store property economics weakened sharply. | Same-store NOI margin fell 469bp to 57.5%; property operating expense rose $1.651m, explaining 266bp of that decline. [NXRT Form 10-Q, Q3 2026, MD&A same-store NOI pp. 27–29] | High |
| 04_guidance-consensus | Estimates are moving down, not up. | Last-month FY2026 revision breadth was 0 upward/4 downward for revenue and 0 upward/2 downward for GAAP EPS; the sidecar mechanically confirms both reads. [Capital IQ Estimates Report, FY2026 Revisions sheet; ciq_facts.json, `revenue_revisions` and `eps_revisions`] | High |
| 06_earnings-quality | Reported earnings are helped by a voluntary adviser-fee waiver and non-GAAP adjustments. | The adviser waived $16.5m in 9M 2026 and is not contractually required to waive fees on New Assets; AFFO also adds back recurring equity compensation. [NXRT Form 10-Q, Q3 2026, MD&A advisory fees pp. 23–25; FFO/Core FFO/AFFO reconciliation pp. 31–32] | High |
| 07_earnings-sensitivity | Rates remain a material post-NOI risk. | A 25bp SOFR rise would add about $3.490m annual interest expense before the relevant caps bind; management said this is about $0.14 per share after the KeyBank swap ends in 2027. [NXRT Form 10-Q, Q3 2026, Item 3 p. 42; NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 5–6] | High |

### Missing Evidence

| What Is Missing | Which Agent Flagged It | Impact On Setup |
|---|---|---|
| FY2025 audited Form 10-K | 00, 06; business-model 12 and 99 | Annual audit opinion, restatement/policy history, annual risk factors, and annual-only footnotes are not proven from available data. This is a confidence limitation, not evidence of a problem. |
| Date-stamped definition bridge between Capital IQ “Adjusted FFO” and company Core FFO | 04, 05 | The recurring REIT earnings hurdle cannot be tested; a Core-FFO beat or miss is not proven. |
| Reconciliation of Capital IQ FY2026 and standalone-Q4 revenue and EBITDA rows | 05 | A defensible revenue or EBITDA surprise threshold cannot be calculated. |
| Maintenance versus value-add versus acquisition capex split | 06 | Negative CFO-minus-total-capex FCF cannot be converted into a conclusion on recurring property cash generation. |

### Contradictions Between Agents

*No material contradictions identified between upstream agents.* The apparent tension between stabilising consolidated revenue and deteriorating apartment demand is reconciled by scope: Q3 total revenue rose 2.61%, but other income rose $1.138m while same-store rent, occupancy, and concessions worsened. [NXRT Form 10-Q, Q3 2026, Statements of Operations p. 2; MD&A results of operations and same-store NOI pp. 22, 27–29]

## 2. Red-Flag Scan — Category By Category

### 2.1 Data Completeness

| Red Flag | Status (Triggered / Not Triggered / Unclear / Unavailable) | Severity (Critical / High / Medium / Low) | Probability (High / Medium / Low / Unknown) | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Audited FY2025 10-K is absent from the frozen pool | Triggered | Medium | High | The Q3 10-Q identifies the FY2025 10-K as filed on 2026-02-26, but the inventory contains no such filing. [00_earnings-data-triage output, §§1–2] | Annual audit, policy, and risk-history claims remain not proven; current-quarter analysis can still rely on the Q3 10-Q. |
| Numeric-reading warning affecting an earnings input | Not Triggered | Low | Low | Relevant manifest checks state literal `warnings: []`, have no warning span, and the corpus has no labelled extractor-warning annotation; scope is only repeated monetary-separator patterns. [Frozen-generation manifest, 2026-11-30, relevant Q3 10-Q/call and CIQ sheet entries; frozen-generation corpus, 2026-11-30] | No warning-driven calculation is withheld. This does not validate the underlying numbers. |

### 2.2 Historical Trend

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Consolidated revenue stabilisation masks weaker property economics | Triggered | High | High | Q3 revenue rose 2.61%, but same-store NOI fell 8.2%, Core FFO/share fell from $0.70 to $0.52, and Q3 same-store occupancy and effective rent fell year on year. [NXRT Form 10-Q, Q3 2026, Statements of Operations p. 2 and MD&A pp. 27–29; NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 3–7] | A headline-revenue recovery claim would be misleading; current evidence supports stabilisation in reported revenue, not an earnings recovery. |

### 2.3 Revenue

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Occupancy defence is being bought with lower pricing and higher concessions | Triggered | High | High | Same-store occupancy ended at 92.9%, down 70bp year on year; effective rent fell 0.7%; September new-lease trade-outs were −6.0%; Q3 concessions rose 74%. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, prepared remarks pp. 6–7] | Financial occupancy can improve without a rent or NOI recovery; this is the clearest operating miss path. |
| Reported revenue growth is materially supported by other income, while Midtown Crossing is acquisition-led future revenue | Triggered | Medium | High | Other income rose $1.138m in Q3, versus total revenue growth of $1.639m. Midtown Crossing was acquired on 2 October, after the Q3 reporting period. [NXRT Form 10-Q, Q3 2026, Statements of Operations p. 2; MD&A results of operations p. 22; NXRT Q3 2026 earnings-call transcript, 2026-11-03, p. 5] | Consolidated growth is not a clean read on same-store apartment demand and should not be described as organic recovery. |

### 2.4 Margins

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Same-store NOI margin compressed sharply; property operating costs explain most of the decline | Triggered | High | High | NOI margin fell from 62.2% to 57.5% (−469bp). Property operating expense rose $1.651m, or −266bp on the current-quarter same-store revenue basis, about 57% of the observed decline. [NXRT Form 10-Q, Q3 2026, MD&A same-store NOI pp. 27–29; 03_margin-drivers output, §7a] | Margin recovery depends on operating costs normalising without sacrificing occupancy; that is not yet demonstrated. |

### 2.5 Guidance / Consensus

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Guidance and consensus revisions are downward | Triggered | High | High | Management guided FY2026 Core FFO to $2.17–$2.27/share, midpoint $2.22, and same-store NOI to −5.1% to −3.6%. FY2026 revenue, EBITDA, GAAP EPS, and vendor Adjusted FFO estimates all fell over one month; breadth was negative. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, p. 6; Capital IQ Estimates Report, Trends and Revisions sheets] | The market bar has been lowered, but the operating outlook has also worsened; lower estimates are not evidence of an easy beat. |
| Core-FFO consensus hurdle is not comparable with Capital IQ “Adjusted FFO” | Triggered | High | High | The company separately defines FFO, Core FFO, and AFFO; the vendor only labels its measure “Adjusted FFO” and supplies no exclusions or bridge. [NXRT Form 10-Q, Q3 2026, FFO/Core FFO/AFFO discussion pp. 31–33; Capital IQ Estimates Report, Trends sheet] | Do not call the Core-FFO bar beatable, tight, or missed. The needed source check is a date-stamped definition bridge and matched diluted-share basis. |
| Scale and timing of the guidance cut are not fully clear from the call transcript | Unclear | Medium | Medium | The transcript calls the new $2.22 Core-FFO midpoint “from $2.45,” later describes the $2.17–$2.27 range as “down from $2.25,” and then gives a bridge from $2.45 to $2.22. The current range is clear; the exact sequence of prior guide reductions is not. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, prepared remarks p. 3 and p. 6] | Use the current range, but do not quantify the reduction without the preceding formal guidance release. |

### 2.6 Beat / Miss Setup

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| A favourable Q4 outcome needs several conditions at once, while the miss case needs only continued current conditions | Triggered | High | High | A favourable outcome requires leased occupancy to convert without more concessions, pulled-forward costs to fade, and interest to meet plan. Continued negative trade-outs, concessions, or elevated costs each independently impair NOI. [05_beat-miss-setup output, §§2–3; NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 4–7] | The setup is asymmetric: an in-line result or beat needs more than one operational improvement, whereas a miss can follow from persistence. |
| Revenue and EBITDA surprise thresholds are not defensible | Unclear | High | High | FY2026 revenue consensus of $254.970m less Q1–Q3 actual revenue of $192.609m implies $62.361m Q4 revenue, versus the standalone-Q4 estimate of $63.974m. FY2026 EBITDA of $119.394m less $93.352m Q1–Q3 implies $26.042m, versus $28.394m standalone. The vendor gives no reconciliation. [Capital IQ Estimates Report, FY2026 and Fiscal Quarters Consensus rows; 05_beat-miss-setup output, §4] | A quantitative revenue or EBITDA beat/miss call must remain withheld until the vendor reconciles its annual and quarterly series. |

### 2.7 Earnings Quality / Accounting

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Reported earnings benefit from a discretionary adviser-fee waiver | Triggered | High | High | The adviser voluntarily waived about $16.5m in 9M 2026, permanently for those periods, but is not contractually obligated to waive fees on New Assets and may cease at its discretion. [NXRT Form 10-Q, Q3 2026, MD&A advisory and administrative fees pp. 23–25] | Current earnings are partly dependent on an affiliate decision. This is not evidence of misconduct, but it limits the durability of current cost assumptions. |
| Cash conversion and total-investment FCF are weak, but recurring FCF is not measurable | Triggered | Medium | Medium | TTM CFO/EBITDA was 60.67%; CFO minus total real-estate additions was −$37.997m. The additions line does not split upkeep, value-add work, or acquisitions; 9M 2026 CFO also includes $16.078m of derivative-settlement cash. [06_earnings-quality output, §§1–2; NXRT Form 10-Q, Q3 2026, Statements of Cash Flows p. 5] | Do not treat FFO/AFFO as fully cash-backed recurring earnings; do not infer that recurring property FCF is necessarily negative either. |

### 2.8 Sensitivity / External Variables

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Floating-rate exposure remains material after swap roll-off | Triggered | High | Medium | Before the caps bind, each 25bp SOFR increase raises annual interest expense by about $3.490m; only $192.5m of roughly $1.5bn floating mortgage debt was fixed by swaps after $717.5m of lower-rate swaps reset or ran off. [NXRT Form 10-Q, Q3 2026, Item 3 p. 42; NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 5–6] | A rate move can reduce Core FFO even if property operations merely stabilise. The $0.14/share management translation applies after the KeyBank swap ends in 2027, not as a FY2026 forecast. |
| Operating downside variables are linked and the pricing sensitivity is not quantified | Triggered | Medium | High | Management cut price and added concessions to recover occupancy, while pulled-forward marketing, turns, and repairs lifted costs. The pool gives no clean marginal rent or concession elasticity. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 4, 6–7; 07_earnings-sensitivity output, §§5–6] | Do not add separate vacancy, rent, concession, and cost sensitivities; that would double count correlated downside. |

### 2.9 Source Conflicts

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| Capital IQ annual and standalone-quarter FY2026 revenue/EBITDA series do not reconcile | Triggered | High | High | The annual-minus-reported-nine-month calculations differ from the standalone-Q4 estimates by $1.613m for revenue and $2.352m for EBITDA, without a disclosed bridge. [Capital IQ Estimates Report, FY2026 and Fiscal Quarters Consensus rows; 05_beat-miss-setup output, §4] | The MODULE_RULES unresolved-conflict cap applies: Overall usefulness is capped at 65 until the competing vendor rows are reconciled. Do not average them. |
| Capital IQ FY2024 annual EBITDA and the sum of its FY2024 quarters disagree | Triggered | Medium | High | Annual EBITDA is $128.637m, while the vendor quarterly series totals $145.762m; the pool lacks FY2024 quarterly filings to resolve it. [01_historical-financials output, §3] | Historical quarterly margin seasonality is not a clean anchor. This does not override the current filing-backed Q3 operating read. |

### 2.10 Narrative / Framing

| Red Flag | Status | Severity | Probability | Evidence | Impact On Earnings Setup |
|---|---|---|---|---|---|
| No flags triggered in this category | Not Triggered | Low | Low | Upstream agents label the outcome “unclear” or current operations as deteriorating; none calls this an earnings-acceleration setup. [04_guidance-consensus output, §7; 05_beat-miss-setup output, §8] | The current framing is appropriately cautious. It must stay that way until reported occupancy, effective rent, concessions, and NOI improve. |

## 3. Red-Flag Summary Table

| # | Category | Red Flag | Status | Severity | Probability | One-Line Impact |
|---:|---|---|---|---|---|---|
| 1 | Historical Trend | Revenue stabilisation masks weak same-store economics | Triggered | High | High | Do not infer earnings recovery from consolidated revenue. |
| 2 | Revenue | Occupancy defence requires pricing/concessions | Triggered | High | High | Higher occupancy may still produce weaker rent and NOI. |
| 3 | Margins | Same-store NOI margin fell 469bp | Triggered | High | High | Cost normalisation must occur without further demand sacrifice. |
| 4 | Guidance / Consensus | Guidance and estimate revisions are downward | Triggered | High | High | A lower bar does not offset a weaker operating outlook. |
| 5 | Guidance / Consensus | Core FFO and vendor Adjusted FFO are not comparable | Triggered | High | High | No valid recurring-earnings beat/miss conclusion. |
| 6 | Beat / Miss Setup | Beat needs several improvements; continuation produces a miss | Triggered | High | High | The case set is asymmetric against a favourable print. |
| 7 | Beat / Miss Setup | Revenue and EBITDA surprise thresholds cannot be established | Unclear | High | High | Quantitative surprise language must be withheld. |
| 8 | Earnings Quality / Accounting | Fee waiver is voluntary for future New Assets | Triggered | High | High | Current earnings may not represent a durable cost base. |
| 9 | Sensitivity / External Variables | Floating-rate exposure after swap roll-off | Triggered | High | Medium | Rates can lower Core FFO even with stable operations. |
| 10 | Source Conflicts | Capital IQ annual and Q4 forecast rows conflict | Triggered | High | High | Overall usefulness is capped at 65 until reconciled. |
| 11 | Data Completeness | FY2025 audited 10-K is missing | Triggered | Medium | High | Audit and annual-risk history remain unproven. |
| 12 | Revenue | Other income and acquisition timing inflate the apparent recovery read | Triggered | Medium | High | Consolidated growth is not a pure demand signal. |
| 13 | Guidance / Consensus | Prior guidance comparator is ambiguous in the transcript | Unclear | Medium | Medium | Use the current range; do not state a reduction amount. |
| 14 | Earnings Quality / Accounting | Weak total-investment FCF and non-recurring cash composition | Triggered | Medium | Medium | Cash backing of headline REIT measures is limited. |
| 15 | Sensitivity / External Variables | Rent, concessions, occupancy, and spend cannot be independently stressed | Triggered | Medium | High | Adding individual sensitivities would overstate downside precision. |
| 16 | Source Conflicts | FY2024 vendor annual/quarterly EBITDA mismatch | Triggered | Medium | High | Historical seasonal margin comparisons are limited. |

## 4. Red-Flag Score

| Metric | Value |
|---|---|
| Total flags triggered | 14 |
| Critical flags | 0 |
| High flags | 9 |
| Medium flags | 5 |
| Low flags | 0 |
| Unclear flags | 2 |
| Unavailable checks (data missing) | 0 |

## 5. Red-Flag Severity Verdict

**Material concerns**

The reported operating setup is deteriorating: occupancy, effective rent, concessions, same-store NOI, Core FFO, and estimate revisions all point the wrong way, even as consolidated revenue holds up. The single most dangerous red flag is the concession-led occupancy defence: it can make a leased-occupancy improvement look like recovery while rent economics and NOI remain weak. A reported quarter showing higher financial occupancy and effective rent, lower concessions, and normalising property costs would resolve it; guidance alone would not.

## 6. What The Synthesis Agent Should Know

- 14 flags are triggered: 9 High and 5 Medium; 2 further High/Medium items are Unclear. No Critical flag is proven.
- The single most dangerous risk is continued concession-led occupancy defence: Q3 occupancy was 92.9%, effective rent fell 0.7%, September trade-outs were −6.0%, and same-store NOI fell 8.2%. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 4, 6–7]
- The earnings verdict should remain **Mixed earnings setup** or **Earnings decelerating**, not accelerating: Q3 operations weakened and the recurring Core-FFO consensus hurdle is not proven comparable.
- Apply the MODULE_RULES **Overall usefulness max 65** while the FY2026 Capital IQ annual-versus-quarterly revenue and EBITDA conflict remains unreconciled. Do not apply the no-consensus max-30 cap: consensus exists, but the relevant metric definition and surprise thresholds are unproven.
- Do not quantify a Core-FFO beat/miss, a revenue/EBITDA surprise, or the size of the guidance cut until Capital IQ provides a definition/timestamp bridge and reconciles annual versus Q4 rows.
- The FY2025 Form 10-K remains the key missing primary source for annual audit, restatement, policy, and risk-factor checks; this is a confidence limitation, not an adverse filing finding.
- The setup is dirtier than a simple “lower estimates make the bar easy” narrative: the bar is lower because operations, margins, and the rate burden are under pressure.

## 7. Pre-Mortem — If The Earnings Setup Fails

If the earnings setup turns out to be wrong, the most likely failure mode is treating leased occupancy and fewer deliveries as proof of recovery before those leases convert into financial occupancy and effective rent without additional concessions. That would miss the current trade-off already visible in Q3: occupancy defence coincided with negative new-lease pricing, higher concessions, and an 8.2% same-store NOI decline. [NXRT Q3 2026 earnings-call transcript, 2026-11-03, pp. 4, 6–7; NXRT Form 10-Q, Q3 2026, MD&A same-store NOI pp. 27–29]
