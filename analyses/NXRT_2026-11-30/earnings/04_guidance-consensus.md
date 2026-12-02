# Guidance & Consensus — NXRT

## 1. Consensus Data Metadata

| Field | Value |
|---|---|
| Source | Capital IQ Estimates export: `data/NXRT/NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls`, Consensus, Trends, Revisions, and Surprise sheets |
| Data as of date | Not stated in the workbook. The immutable evidence snapshot is dated 2026-11-30; the report therefore cannot prove an intraday or post-Q3 timestamp. |
| Fiscal year basis | Calendar FY2026 ending 31 Dec 2026; estimated FY2026 earnings-release date is 23 Feb 2027. [Capital IQ Estimates export, Consensus and Trends sheets] |
| Analyst count | FY2026: GAAP EPS 3/4, revenue 6/6, EBITDA 3/4, FFO/share 5/6, and Adjusted FFO/share 5/5. [Capital IQ Estimates export, Consensus sheet] |
| Currency | USD; consolidated US GAAP. [Capital IQ Estimates export, Consensus sheet] |
| Calendarization issue? | N — the company and export both use a 31 December fiscal year. [Capital IQ Estimates export, Consensus sheet] |

Extractor status: the manifest records `warnings: []` for the Q3 transcript under `numeric_reading_check`; the check is limited to `repeated monetary separator patterns only; not semantic verification`. The manifest has no `numeric_reading_check` object for the Estimates Report `.xls` source, and its corpus sheet headers carry no labelled warning annotation. This is not proof that the figures are correct; it only means no supplied warning currently requires a source recheck. [Generation manifest, Q3 2026 earnings-call source; `data/NXRT/NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` corpus extracts]

## 1A. Reporting-Basis Reconciliation

| Field | Value |
|---|---|
| Next period the company will actually FILE | FY2026 annual results / Form 10-K for the 12 months ending 31 Dec 2026. The accompanying earnings release will normally isolate Q4, but Q4 is not a standalone Form 10-Q. |
| Expected filing date + source for that date | Capital IQ gives an **earnings-release** date of 23 Feb 2027; a Form 10-K filing date is not stated in the frozen pool. [Capital IQ Estimates export, Consensus sheet] |
| What that filing contains | Annual (12 months). The latest filing is a Q3 Form 10-Q that presents both three- and nine-month periods; it is not a precedent for a Q4 10-Q. [Q3 2026 Form 10-Q, cover and financial-statement headings] |
| Vendor estimate as pulled | FQ4 2026 GAAP EPS $(0.63), FY2026 GAAP EPS $(1.69); FQ4 2026 Adjusted FFO/share $0.41, FY2026 Adjusted FFO/share $2.27. [Capital IQ Estimates export, Trends sheet] |
| Already-reported stub inside that period | Nine months to 30 Sep 2026: GAAP diluted loss per share $(1.05) and Core FFO/share $1.87. [Q3 2026 Form 10-Q, pp. 31–33] |
| Consensus restated onto the filing basis — arithmetic | **GAAP EPS:** $(1.05) nine-month actual + $(0.63) FQ4 consensus = about $(1.68), reconciling to the FY consensus loss of $(1.69) within $0.01 rounding. **FFO:** do not restate or compare: management guides **Core FFO**, whereas the vendor row says **Adjusted FFO** and the export gives no definition or bridge. |
| Basis-restated bar vs same period a year earlier | The FQ4 GAAP EPS consensus loss of $(0.63) compares with actual Q4 2025 GAAP EPS of $(0.41): a $(0.22) larger loss, about 54% deeper. [Capital IQ Estimates export, Trends and Surprise sheets] |

Sanity check: this is an annual filing, so a half-year-style bar-to-stub ratio is not applicable. The GAAP-EPS arithmetic above ties the standalone FQ4 estimate to the annual estimate. A Core-FFO bar is **not proven** until the provider reconciles its Adjusted FFO definition to NXRT's Core FFO definition. The Form 10-Q defines FFO, Core FFO, and AFFO as different non-GAAP measures, with different adjustments. [Q3 2026 Form 10-Q, pp. 31–33]

## 2. Management Guidance

| Metric | Period | Guidance | Type (Point / Range / Qualitative) | Source |
|---|---|---|---|---|
| Revenue | FY2026 | No formal revenue guidance found in the primary call. | N/A | [Q3 2026 earnings call, 3 Nov 2026, pp. 4–14] |
| EBITDA / EBIT | FY2026 | No formal EBITDA or EBIT guidance found in the primary call. | N/A | [Q3 2026 earnings call, 3 Nov 2026, pp. 4–14] |
| GAAP earnings loss / diluted share | FY2026 | $(1.72) to $(1.63); midpoint $(1.675), rounded by management to $(1.68). | Range | [Q3 2026 earnings call, 3 Nov 2026, p. 6] |
| Core FFO / diluted share | FY2026 | $2.17 to $2.27; midpoint $2.22, reduced from the prior $2.25 midpoint. | Range | [Q3 2026 earnings call, 3 Nov 2026, p. 6] |
| Core FFO / share, implied | Q4 2026 | About $0.35; the full-year range less reported nine-month Core FFO of $1.87 implies $0.30–$0.40. | Implied range / point | [Q3 2026 earnings call, 3 Nov 2026, pp. 4, 6; Q3 2026 Form 10-Q, pp. 31–33] |
| Same-store NOI | FY2026 | $(5.1)% to $(3.6)%; midpoint $(4.35)%, rounded by management to $(4.3)%. | Range | [Q3 2026 earnings call, 3 Nov 2026, p. 6] |
| Interest expense | FY2026 | About $71.8m. | Point | [Q3 2026 earnings call, 3 Nov 2026, p. 5] |
| Acquisitions / dispositions | FY2026 | Acquisitions $32m–$200m (midpoint $160m); dispositions $0m–$200m (midpoint $100m). | Range | [Q3 2026 earnings call, 3 Nov 2026, p. 6] |

## 3. Guidance vs Consensus Table

| Metric | Period | Management Guidance | Street Consensus | Gap | Gap Direction |
|---|---|---|---|---:|---|
| Revenue | FY2026 | No formal guidance | $254.97m | N/A | Not assessable |
| EBITDA | FY2026 | No formal guidance | $119.39m | N/A | Not assessable |
| GAAP EPS | FY2026 | $(1.72)–$(1.63); midpoint $(1.675) | $(1.69) | $(0.01) vs midpoint | Street is $0.01 below the midpoint (a slightly larger loss), but within the guidance range |
| Core FFO vs vendor Adjusted FFO | FY2026 | Core FFO $2.17–$2.27; midpoint $2.22 | Adjusted FFO $2.27 | Not proven comparable | The vendor label and company measure are different; do not call this a $0.05 gap |
| Core FFO vs vendor Adjusted FFO | FQ4 2026 | Core FFO about $0.35, with $0.30–$0.40 implied by the annual range | Adjusted FFO $0.41 | Not proven comparable | The vendor value is $0.01 above the implied Core-FFO high end, but this is a directional cross-check, not a valid beat/miss hurdle |

GAAP EPS is the only formal like-for-like comparison here. The vendor's FY2026 GAAP EPS estimate of $(1.69) is inside management's $(1.72)–$(1.63) range and $0.01 below its midpoint. [Capital IQ Estimates export, Consensus sheet; Q3 2026 earnings call, p. 6]

The FFO read is deliberately withheld. NXRT reports FFO, Core FFO, and AFFO as distinct measures, while Capital IQ uses the unbridged label “Adjusted FFO.” The frozen evidence does not prove that the vendor item equals Core FFO or what exclusions it uses. [Q3 2026 Form 10-Q, pp. 31–33; Capital IQ Estimates export, Trends sheet]

## 4. Estimate Revision Momentum Table

| Estimate | 90 Days Ago | 60 Days Ago | 30 Days Ago | Current | Direction |
|---|---:|---:|---:|---:|---|
| Revenue (FQ4 2026, $m) | 65.10 | 64.98 | 65.14 | 63.97 | Falling |
| GAAP EPS (FQ4 2026, $/share) | $(0.51) | $(0.52) | $(0.53) | $(0.63) | Falling — loss forecast widened |
| Revenue (FY2026, $m) | 256.40 | 256.21 | 256.73 | 254.97 | Falling |
| GAAP EPS (FY2026, $/share) | $(1.53) | $(1.53) | $(1.55) | $(1.69) | Falling — loss forecast widened |
| Adjusted FFO (FQ4 2026, $/share; vendor label) | 0.52 | 0.52 | 0.52 | 0.41 | Falling |
| Adjusted FFO (FY2026, $/share; vendor label) | 2.49 | 2.49 | 2.50 | 2.27 | Falling |

The current revenue, GAAP-EPS, and Adjusted-FFO estimates have all fallen versus one, two, and three months ago. The Adjusted-FFO line is evidence of estimate momentum only; it does not solve the Core-FFO definition gap. [Capital IQ Estimates export, Trends sheet]

## 5. Revision Breadth

| Metric | Up Revisions | Down Revisions | Net Revision Breadth | Period |
|---|---:|---:|---:|---|
| Revenue FY2026 | 0 | 4 | -4 | Last month |
| EBITDA FY2026 | 0 | 3 | -3 | Last month |
| GAAP EPS FY2026 | 0 | 2 | -2 | Last month |
| Adjusted FFO/share FY2026 (vendor label) | 0 | 4 | -4 | Last month |

The deterministic facts sidecar independently pins the FY2026 revenue breadth at 0 upward/4 downward and GAAP-EPS breadth at 0 upward/2 downward; those agree with the workbook read. [Capital IQ Estimates export, Revisions sheet; `ciq_facts.json`, `revenue_revisions` and `eps_revisions`]

## 6. Historical Beat / Miss Pattern

| Period | Revenue Beat/Miss | EPS Beat/Miss | Magnitude | Notes |
|---|---|---|---:|---|
| Q4 2025 | Miss | Miss | Revenue $(0.80)m; EPS $(0.05)/share | Actual revenue $62.10m versus $62.90m consensus; GAAP EPS $(0.41) versus $(0.36). |
| Q1 2026 | Beat | Beat | Revenue +$0.17m; EPS +$0.11/share | Actual revenue $63.50m versus $63.33m consensus; GAAP EPS $(0.27) versus $(0.38). |
| Q2 2026 | Beat | Beat | Revenue +$0.83m; EPS +$0.03/share | Actual revenue $64.61m versus $63.78m consensus; GAAP EPS $(0.34) versus $(0.37). |
| Q3 2026 | Miss | Miss | Revenue $(0.37)m; EPS $(0.04)/share | Actual revenue $64.50m versus $64.87m consensus; GAAP EPS $(0.45) versus $(0.41). |

This is a two-beat/two-miss four-quarter record, not a measured probability of the next result. [Capital IQ Estimates export, Surprise sheet; Q2 and Q3 2026 earnings-call transcript covers]

## 7. Bar Assessment

**Bar is unknown.** The formal GAAP-EPS bar is fair: FY2026 consensus of $(1.69) per share is inside management's $(1.72)–$(1.63) range and only $0.01 below its midpoint. Yet the relevant operating measure is Core FFO, and the current export’s $2.27 FY and $0.41 Q4 “Adjusted FFO” figures cannot be equated to Core FFO without an explicit bridge. [Q3 2026 earnings call, p. 6; Q3 2026 Form 10-Q, pp. 31–33; Capital IQ Estimates export, Trends sheet]

The directional setup has worsened: FY revenue fell $1.76m and FY GAAP EPS moved from a $(1.55) loss to a $(1.69) loss in one month; every recorded FY revenue, EBITDA, GAAP-EPS, and vendor Adjusted-FFO revision was downward. That does not authorize a Low/Fair/High Core-FFO bar because the metric mapping is unproven. [Capital IQ Estimates export, Trends and Revisions sheets]

Triage for `05_beat-miss-setup`: retain **Unclear** for the Core-FFO hurdle. Required source check: obtain a date-stamped consensus snapshot that defines Capital IQ “Adjusted FFO” and reconcile it to NXRT Core FFO, including exclusions and share-count basis. This is a metric-definition and timestamp gap, not an adverse company finding and not a numeric-extraction warning.
