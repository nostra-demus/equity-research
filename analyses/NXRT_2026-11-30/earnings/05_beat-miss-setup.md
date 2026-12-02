# Beat / Miss Setup — NXRT

## 1. Next Reporting Period Context

NXRT’s next filing is its FY2026 annual results and Form 10-K for the 12 months ending 31 December 2026; Capital IQ lists an estimated earnings-release date of 23 February 2027, while the frozen pool does not state the 10-K filing date. The basis-restated GAAP-EPS bar from `04_guidance-consensus` is: **$(1.05) nine-month actual + $(0.63) FQ4 consensus = about $(1.68), reconciling to the FY consensus loss of $(1.69) within $0.01 rounding** (annual basis). [Capital IQ Estimates Report, `Trends` sheet, FY/FQ4 2026; Q3 2026 Form 10-Q, pp. 31–33]

The economically important hurdle is less clear: management guides FY2026 Core FFO (its company-defined recurring REIT cash-earnings measure) to $2.17–$2.27 per share, but the vendor’s $2.27 FY2026 / $0.41 FQ4 “Adjusted FFO” is not definitionally bridged to Core FFO. The exact-generation checks show literal `warnings: []` for the Q3 2026 Form 10-Q and Q3 call, while the manifest supplies no `numeric_reading_check` for the CIQ Estimates workbook; the corpus contains no labelled extractor annotation. The check covers only repeated monetary-separator patterns, so no warning is not proof of accuracy. [Q3 2026 earnings call, p. 6; Q3 2026 Form 10-Q, pp. 31–33; frozen-generation `manifest.json`, Q3 10-Q/Q3-call source entries; frozen-generation `corpus.txt`]

## 2. Beat Scenarios

Likelihood labels below are judgment from the cited Q3 evidence and Q4 management assumptions, not empirical probabilities.

| Scenario | Driver | What Would Need To Happen | Likelihood (High / Mid / Low) | Evidence |
|---|---|---|---|---|
| Leasing conversion contains the revenue shortfall | Occupancy, effective rent and concessions | The 94.6% leased rate would need to convert into financial occupancy better than the 92.8% Q4 assumption, without deeper concessions or another fall in new-lease pricing. This could improve same-store revenue and NOI (net operating income, property income after property-level expenses and before financing). | Mid — judgment; leased occupancy is a leading indicator, but Q3 realised occupancy was only 92.9% and September trade-outs were negative. | [Q3 2026 earnings call, prepared remarks, pp. 6–7] |
| Pulled-forward property spend abates faster than planned | Repairs, marketing, resident-acquisition and amenity spending | Turnover, unit-readiness, marketing and repair costs would need to fall enough in Q4 to improve on the roughly -3.3% same-store-NOI guidance, while internet/amenity income continues to offset its related costs. | Low — judgment; management explicitly expects expenses to stay elevated in the final 2026 months. | [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings call, prepared remarks, pp. 4–5, 7] |
| Interest cost lands at or below revised plan | Floating-rate debt and swap roll-off | Q4 interest expense would need to stay within the $71.8m FY guide, with the expected $0.6m Q4 swap settlement and no adverse rate or debt-balance surprise. This would help Core FFO and GAAP EPS, though it does not create a verified Core-FFO consensus beat. | Mid — judgment; Q3 interest expense was $18.1m, but the lower planned Q4 swap settlement is disclosed. | [Q3 2026 earnings call, prepared remarks, p. 5] |

## 3. Miss Scenarios

Likelihood labels below are judgment from the cited Q3 evidence and Q4 management assumptions, not empirical probabilities.

| Scenario | Driver | What Would Need To Happen | Likelihood (High / Mid / Low) | Evidence |
|---|---|---|---|---|
| Concessions buy occupancy but do not restore rent economics | Occupancy, new-lease pricing and concessions | Financial occupancy could remain below the 92.8% Q4 assumption, or improve only through further concessions and negative new-lease trade-outs. Either outcome would pressure same-store revenue and NOI. | High — judgment; September new-lease trade-outs were -6.0%, Q3 concessions rose 74% year on year, and management still assumes concessions equal to 1.9% of gross potential rent for Q4. | [Q3 2026 earnings call, prepared remarks, pp. 6–7] |
| Cost pressure persists beyond management’s intended window | Property operating expense | Repairs, maintenance, contract services, utilities and marketing could remain high rather than normalise after the planned work, extending the Q3 same-store-NOI margin decline. | Mid — judgment; Q3 property operating expense rose $1.651m year on year, or about 266bp of same-store NOI margin, and management says expense remains elevated through year-end. | [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 28–29; Q3 2026 earnings call, prepared remarks, pp. 4, 7] |
| Floating-rate and hedge-reset pressure outweighs operating progress | Interest expense after NOI | Interest expense could exceed the revised plan if rates or debt balances move adversely. This would reduce Core FFO even if property results stabilise. | Mid — judgment; only $192.5m of roughly $1.5bn floating mortgage debt was fixed by swaps after the $717.5m lower-rate swaps reset or ran off. | [Q3 2026 earnings call, prepared remarks, pp. 5–6; Q3 2026 Form 10-Q, Item 3, p. 42] |
| An in-line FY2026 print is followed by a weaker 2027 outlook or distribution reset | Guidance and dividend coverage | Management could report within its FY range but indicate that supply, concessions, rates or property expenses delay recovery, or reset the dividend after Q4 Core FFO is expected to be about $0.35 versus the declared $0.53 dividend. | Mid — judgment; management says the Board will decide whether to reset the dividend and expects Q4 Core FFO to fall short of that dividend. | [Q3 2026 earnings call, prepared remarks, pp. 5–6] |

## 4. What Magnitude Matters?

| Metric | Consensus / Bar | Material Beat Threshold | Material Miss Threshold | Why |
|---|---:|---:|---:|---|
| Revenue | FY2026 $254.970m; standalone FQ4 $63.974m, both vendor estimates | Not proven | Not proven | The vendor’s annual and quarterly revenue rows do not reconcile: Q1–Q3 actual revenue of $192.609m plus FY consensus implies Q4 revenue of $62.361m, $1.613m below the standalone-Q4 estimate. This unresolved vendor-series difference means neither number is a defensible surprise hurdle. [Capital IQ Estimates Report, `Consensus` sheet, annual Revenue row and fiscal-quarter Revenue row] |
| EBITDA | FY2026 $119.394m; standalone FQ4 $28.394m, both vendor estimates | Not proven | Not proven | The annual and quarterly vendor series also differ: Q1–Q3 actual EBITDA of $93.352m implies Q4 EBITDA of $26.042m from the annual estimate, versus $28.394m in the standalone-quarter row. The source does not explain the $2.352m difference. [Capital IQ Estimates Report, `Consensus` sheet, annual EBITDA row and fiscal-quarter EBITDA row] |
| GAAP EPS | **FY2026 $(1.69)**; restated check: $(1.05) 9M actual + $(0.63) FQ4 consensus = about $(1.68) | Better than $(1.63), the high end of management’s FY loss range | Worse than $(1.72), the low end of management’s FY loss range | Management’s range is the only verified material band around the annual, like-for-like GAAP-EPS consensus; it is not a Core-FFO hurdle. [Q3 2026 earnings call, p. 6; Capital IQ Estimates Report, `Trends` sheet] |
| Guidance | FY Core FFO $2.17–$2.27/share; same-store NOI -5.1% to -3.6%, with Q4 NOI about -3.3% implied | Not proven for 2027 | Not proven for 2027 | A result within FY2026 guidance can still disappoint if 2027 recovery timing, expenses, rates or the dividend outlook weakens. Vendor Adjusted FFO cannot be compared with Core FFO without a definition bridge. [Q3 2026 earnings call, p. 6; Q3 2026 Form 10-Q, pp. 31–33; Capital IQ Estimates Report, `Trends` sheet] |

The exact generation’s deterministic CIQ facts sidecar independently records last-month FY2026 revisions of **0 upward / 4 downward** for revenue and **0 upward / 2 downward** for GAAP EPS, matching the workbook read. This confirms downward estimate breadth, but not a workable Core-FFO or revenue surprise threshold. [`ciq_facts.json`, `revenue_revisions` and `eps_revisions`, source refs CIQ Estimates→Revisions]

## 5. In-Line Print But Bad Guidance Risk

| Risk | Evidence | Why It Matters |
|---|---|---|
| In-line FY2026 GAAP EPS but a delayed recovery outlook | The Q3 result was below expectations and management lowered the FY Core-FFO midpoint to $2.22; Q3 occupancy was 92.9%, effective rent fell 0.7%, and management still expects Q4 concessions. | The annual result can meet the GAAP-EPS bar while a later return to positive rent and NOI growth is pushed out. [Q3 2026 earnings call, pp. 3–7] |
| Beat on revenue but weak same-store NOI | Midtown Crossing was acquired on 2 October, while Q3 consolidated revenue also benefited from other income; neither proves a same-store rent recovery. | Acquisition or ancillary-income contribution could lift reported revenue while occupancy, rent and property costs remain adverse. [Q3 2026 earnings call, pp. 4–5; Q3 2026 Form 10-Q, Statements of Operations, p. 2; MD&A — Q3 Same Store Results, pp. 27–29] |
| Beat GAAP EPS but miss operating quality | GAAP loss includes $23.2m of Q3 depreciation and amortisation, whereas Core FFO, FFO and AFFO are distinct non-GAAP measures. The vendor’s Adjusted FFO definition is unbridged. | A GAAP-EPS surprise alone cannot establish an operating beat; the key recurring measure lacks a like-for-like consensus comparison. [Q3 2026 earnings call, p. 3; Q3 2026 Form 10-Q, pp. 31–33; Capital IQ Estimates Report, `Trends` sheet] |
| In-line print followed by a dividend reset | Q4 Core FFO is implied at about $0.35, below the declared $0.53 dividend, and the Board will decide whether to reset it. | Distribution policy can change the market’s reading even if the annual print meets guidance. [Q3 2026 earnings call, pp. 5–6] |

## 6. Seasonality Read

Seasonality does not materially help the setup: Q4 represented 24.70% of annual revenue on average in FY2023–FY2025, the lowest of the four quarters but only 67bp below the Q1 high of 25.37%. It is therefore not a large seasonal revenue quarter, while the historical Q4 EBITDA margin was 46.29% in FY2025, below FY2025 Q1–Q3; the FY2024 quarterly-EBITDA series has an unresolved vendor annual-versus-quarterly difference, so it is not evidence of a repeatable Q4 margin pattern. [Capital IQ Estimates Report, `Consensus` sheet, actual fiscal-quarter rows; `01_historical-financials`, Section 5]

## 7. Historical Pattern

The latest four quarterly observations show two beats and two misses: misses in Q4 2025 and Q3 2026, and beats in Q1 and Q2 2026. This is a four-observation, mixed record, so it is judgment context rather than a measured beat probability; it should receive little weight compared with current occupancy, concessions, cost and rate evidence. [Capital IQ Estimates Report, `Surprise` sheet, Q4 2025–Q3 2026]

## 8. Setup Verdict

**Setup is unclear.** The single most important factor is whether the 94.6% leased portfolio converts to financial occupancy without further rent concessions; it is the clearest potential path to an operational improvement, but the latest realised figures still show 92.9% occupancy, -6.0% September new-lease trade-outs and 74% higher Q3 concessions. The biggest risk that could flip the result is continued supply-driven concessioning combined with higher property costs, while the Core-FFO consensus hurdle remains unproven because the vendor’s Adjusted FFO definition is not reconciled to company Core FFO. [Q3 2026 earnings call, pp. 6–7; Q3 2026 Form 10-Q, pp. 31–33; Capital IQ Estimates Report, `Trends` sheet]

## 9. Second-Quarter Look-Ahead

The quarter after the FY2026 result is Q1 2027, for which this frozen pool offers no filing-basis guidance or reconciled Core-FFO consensus bar. It could have a better cost comparison if the deliberately pulled-forward 2026 repairs, marketing and turnover work fades, and it will have a full-quarter contribution from Midtown Crossing; neither outcome proves a same-store demand recovery, which still depends on occupancy, effective rent and concessions. [Q3 2026 earnings call, pp. 4–5, 7]

## 10. Pre-Mortem

If this setup fails, the likely error would be treating leased occupancy and lower deliveries as evidence of a realised recovery before those signed leases convert into financial occupancy and effective rent without extra concessions. A second failure mode is using the vendor’s Adjusted FFO line as if it were Core FFO, despite the unresolved definition, share-count and timing check; the needed source check is a date-stamped consensus snapshot that defines Adjusted FFO and bridges it to NXRT Core FFO. [Q3 2026 earnings call, pp. 6–7; Q3 2026 Form 10-Q, pp. 31–33; `04_guidance-consensus`, Section 7]
