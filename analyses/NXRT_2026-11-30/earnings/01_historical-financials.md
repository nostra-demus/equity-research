# Historical Financials — NXRT

NXRT is a U.S. GAAP, USD-reporting multifamily REIT with a 31 December fiscal year. Amounts below are USD millions except per-share data and percentages. The FY2021–FY2025 annual history is Tier-5 Capital IQ data because the audited FY2025 Form 10-K is not in this frozen pool; Q3 2026 figures are cross-checked to the primary 10-Q. [1][5]

## 1. Annual Financial Table (3–5 years)

**Reported USD millions except EPS.** “Gross profit” is the Capital IQ real-estate convention reconstructed as reported total revenue less property expense. “Capex” is cash paid for acquisition/additions to real-estate assets, not only recurring maintenance capex. Therefore, FCF is CFO less that full real-estate investment line and is not FFO or AFFO. Working capital is current assets less current liabilities, built from the vendor balance-sheet lines. [1][2][3]

| Metric | FY2021 | FY2022 | FY2023 | FY2024 | FY2025 | Trend |
|---|---:|---:|---:|---:|---:|---|
| Revenue [1] | 219.240 | 263.952 | 277.526 | 259.701 | 251.281 | Decelerating |
| Revenue YoY % [1] | N/A | 20.39% | 5.14% | (6.42%) | (3.24%) | Decelerating |
| Gross Profit [1] | 124.384 | 153.185 | 167.127 | 157.062 | 151.129 | Decelerating |
| Gross Margin % [1] | 56.73% | 58.04% | 60.22% | 60.48% | 60.14% | Stable |
| EBITDA [1] | 105.086 | 129.217 | 140.643 | 128.637 | 124.205 | Decelerating |
| EBITDA Margin % [1] | 47.93% | 48.95% | 50.68% | 49.53% | 49.43% | Decelerating |
| EBIT [1] | 18.208 | 31.569 | 45.457 | 30.875 | 28.453 | Decelerating |
| EBIT Margin % [1] | 8.31% | 11.96% | 16.38% | 11.89% | 11.32% | Decelerating |
| EPS (diluted) [1] | 0.89 | (0.36) | 1.69 | 0.04 | (1.26) | Volatile |
| CFO [2] | 73.268 | 79.096 | 96.581 | 73.573 | 83.589 | Volatile |
| Capex [2] | 333.300 | 202.900 | 71.400 | 37.300 | 115.900 | Volatile |
| FCF (CFO − Capex) [2] | (260.032) | (123.804) | 25.181 | 36.273 | (32.311) | Volatile |
| Working Capital [3] | 73.504 | 244.739 | 144.363 | 90.256 | 47.292 | Volatile |
| Net Debt — strict basis (vendor total-debt figure; composition unconfirmed against the filing debt note) [3] | 1,505.050 | 1,650.726 | 1,552.707 | 1,440.502 | 1,544.283 | Volatile |
| Net Debt / EBITDA — strict basis (vendor total-debt figure; composition unconfirmed against the filing debt note) [1][3] | 14.32x | 12.77x | 11.04x | 11.20x | 12.43x | Inflecting |

Calculation audit — executed against the cited frozen inputs:

```text
$ /usr/local/Cellar/python@3.12/3.12.14/Frameworks/Python.framework/Versions/3.12/bin/python3.12 -c 'r21,r22,r25=219.240,263.952,251.281; p25,e25=100.152,124.205; c25,k25=83.589,115.900; d25,x25=1557.987,13.704; q26=[62.1,63.5,64.609,64.5]; qe=[28.747,32.81,30.948,29.594]; print(f"FY22 revenue YoY={(r22/r21-1):.2%}; FY25 gross margin={(r25-p25)/r25:.2%}; FY25 EBITDA margin={e25/r25:.2%}; FY25 FCF={c25-k25:.3f}m; FY25 strict net debt={d25-x25:.3f}m; FY25 ND/EBITDA={(d25-x25)/e25:.2f}x; TTM revenue={sum(q26):.3f}m; TTM EBITDA={sum(qe):.3f}m")'
FY22 revenue YoY=20.39%; FY25 gross margin=60.14%; FY25 EBITDA margin=49.43%; FY25 FCF=-32.311m; FY25 strict net debt=1544.283m; FY25 ND/EBITDA=12.43x; TTM revenue=254.709m; TTM EBITDA=122.099m
```

The FY2025 strict net-debt build is $1,557.987m total debt less $13.704m cash and equivalents. It intentionally does not net restricted cash or marketable securities. The vendor's separate $1,530.833m figure is a broad basis because it nets cash plus short-term investments; it is not used as “strict” net debt. [3][7]

## 2. TTM Snapshot

The latest TTM is the four actual quarters from Q4 2025 through Q3 2026. CFO, capex, and FCF are reconstructed as FY2025 less 9M 2025 plus 9M 2026 because the supplied filing contains only the two nine-month cash-flow statements. Prior-TTM cash-flow data are not proven from the frozen pool. [2][4][5]

| Metric | Latest TTM | Prior TTM | Change | Evidence |
|---|---:|---:|---:|---|
| Revenue | 254.709 | 252.994 | 0.68% | [4][5] |
| EBITDA | 122.099 | 126.983 | (3.85%) | [4] |
| EBIT | 27.124 | 30.402 | (10.78%) | [4][5] |
| EPS diluted | (1.47) | (1.92) | Loss narrowed by 0.45 | [4][5] |
| CFO | 74.386 | N/A | Not proven | [2][5] |
| Capex | 112.383 | N/A | Not proven | [2][5] |
| FCF | (37.997) | N/A | Not proven | [2][5] |
| Net debt at latest period-end — strict basis | 1,575.350 | N/A | Not comparable | [5] |

Net debt is a point-in-time balance-sheet metric, not a TTM flow metric. The latest strict figure is $1,591.153m of mortgages payable plus credit facility, less $15.803m cash and equivalents; the Q3 10-Q confirms the debt components. This gives 12.90x on the $122.099m actual-quarter TTM EBITDA. The deterministic sidecar's `net_debt_m` is present at $1,570.8m and `ltm_ebitda_m` at $122.6m, but its net-debt source explicitly uses a vendor broad basis that may net short-term/liquid investments; it is therefore not substituted for the strict calculation. [4][5][7]

The vendor income-statement LTM total revenue ($255.072m) is $0.364m above its as-reported revenue line ($254.708m), while the four quarterly actuals total $254.709m. This is a vendor reclassification/definition difference, not a filing-versus-vendor conflict; this report uses the lower as-reported/quarterly-reconciled amount and does not blend the series. [1][4][7]

## 3. Latest Quarterly Trend Table (up to 8 quarters)

**USD millions except EPS and margins.** The series uses Capital IQ's actual fiscal-quarter rows, not annual amounts divided by four. Q3 2026 revenue of $64.5m and diluted EPS of $(0.45) round to the primary 10-Q's $64.468m and $(0.45), respectively. [4][5]

| Metric | Q4 2024 | Q1 2025 | Q2 2025 | Q3 2025 | Q4 2025 | Q1 2026 | Q2 2026 | Q3 2026 | QoQ Trend | YoY vs Same Q |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Revenue [4] | 63.800 | 63.216 | 63.149 | 62.829 | 62.100 | 63.500 | 64.609 | 64.500 | (0.17%) | 2.66% |
| Gross Margin % [4] | 61.05% | 59.73% | 60.23% | 61.79% | 59.78% | 59.27% | 57.16% | 55.27% | (189)bp | (652)bp |
| EBITDA [4] | 32.046 | 31.773 | 31.962 | 31.202 | 28.747 | 32.810 | 30.948 | 29.594 | (4.38%) | (5.15%) |
| EBITDA Margin % [4] | 50.23% | 50.26% | 50.61% | 49.66% | 46.29% | 51.67% | 47.90% | 45.88% | (202)bp | (378)bp |
| EPS (diluted, GAAP) [4][5] | (1.06) | (0.27) | (0.28) | (0.31) | (0.41) | (0.27) | (0.34) | (0.45) | Loss widened by 0.11 | Loss widened by 0.14 |

The vendor's FY2024 quarterly EBITDA totals $145.762m, while its annual Income Statement sheet gives FY2024 EBITDA of $128.637m; quarterly EBIT likewise does not sum to the annual series. The frozen pool does not contain the FY2024 quarterly filings needed to resolve the difference. The quarterly table shows the source values transparently, but FY2024 quarterly EBITDA margins are not a like-for-like basis for the annual-margin trend. For the latest four quarters, the smaller gaps are $122.099m quarterly EBITDA versus $122.615m vendor LTM EBITDA and $27.124m quarterly EBIT versus $27.640m vendor LTM EBIT. [1][4]

## 4. Reported vs Adjusted Metrics

| Metric | Reported Value | Adjusted Value | Adjustment Amount | Adjustment Reason | Evidence |
|---|---:|---:|---:|---|---|
| EBITDA | N/A — GAAP statements do not present EBITDA; Capital IQ calculates $29.594m for Q3 | N/A — company adjusted EBITDA not disclosed | N/A | The vendor metric is not a company-reported or company-reconciled adjusted EBITDA measure. | [4][5] |
| EBIT | $6.363m GAAP operating income | N/A | N/A | No adjusted EBIT disclosed in the supplied 10-Q or transcript. | [5] |
| EPS | $(0.45) diluted GAAP loss per share | Core FFO $0.52/share; FFO $0.46/share; AFFO $0.63/share | N/A — no reconciliation is in the frozen pool | These are non-GAAP REIT measures, not a bridgeable adjusted-EPS definition. | [5][6] |

The Q3 call says that a fuller non-GAAP discussion is in an earnings release filed that day, but that release is not in the frozen evidence. The adjustment bridge is therefore not proven from available data. [6]

## 5. Quarterly Seasonality Table (last 3 fiscal years)

Revenue shares are calculated from each fiscal year's reported vendor quarter series; EBITDA margins are quarterly EBITDA divided by quarterly revenue. No quarter is consistently above 30% or below 20% of annual revenue. [4]

| Quarter | FY2023 Rev Share | FY2024 Rev Share | FY2025 Rev Share | Avg Rev Share | FY2023 EBITDA Margin | FY2024 EBITDA Margin | FY2025 EBITDA Margin |
|---|---:|---:|---:|---:|---:|---:|---:|
| Q1 [4] | 24.94% | 26.02% | 25.16% | 25.37% | 52.56% | 49.73% | 50.26% |
| Q2 [4] | 25.07% | 24.73% | 25.13% | 24.98% | 48.76% | 77.72%* | 50.61% |
| Q3 [4] | 25.16% | 24.68% | 25.00% | 24.95% | 48.92% | 47.10% | 49.66% |
| Q4 [4] | 24.83% | 24.57% | 24.71% | 24.70% | 52.20% | 50.23% | 46.29% |

*The FY2024 Q2 margin carries the unresolved annual-versus-quarterly vendor EBITDA difference described in Section 3. It is displayed because the report requires actual quarterly seasonality, but it must not be treated as a confirmed margin inflection. [1][4]

## 6. Key Trend Summary

Revenue growth decelerated from 20.39% in FY2022 to 5.14% in FY2023, then contracted 6.42% in FY2024 and 3.24% in FY2025; the latest actual-quarter TTM is only 0.68% higher year on year. [1][4] Margins are compressing in the latest data: annual EBITDA margin peaked at 50.68% in FY2023 before reaching 49.43% in FY2025, while Q3 2026 EBITDA margin was 45.88%, down 378bp year on year; the weaker quarterly margin agrees with the annual direction, although the FY2024 quarterly series itself is not reconciled. [1][4]

There is no material revenue seasonality: each quarter supplied roughly 24.6%–26.0% of annual revenue across FY2023–FY2025. [4] The clear financial inflection was the FY2023 peak followed by falling revenue, EBITDA, EBIT, and a return to GAAP losses; Q3 2026 showed revenue up 2.66% year on year but EBITDA down 5.15% and EPS loss widening to $(0.45), so the available data show revenue stabilisation rather than an earnings recovery. [1][4][5]

## 7. Citations

[1] Capital IQ Financials workbook, `Income Statement` sheet, USD, annual FY2021–FY2025 and LTM Sep-30-2026, extracted logically from `data/NXRT/NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `NexPoint-Residential-Trust-Inc-NYSE-NXRT-Financials__Income-Statement.txt` (Tier-5 vendor export). Revenue uses the sheet's `As Reported Total Revenue` row; EBITDA, EBIT, diluted EPS, and property expense are as labelled.

[2] Capital IQ Financials workbook, `Cash Flow` sheet, USD, annual FY2021–FY2025 and LTM Sep-30-2026, extracted logically from `data/NXRT/NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `NexPoint-Residential-Trust-Inc-NYSE-NXRT-Financials__Cash-Flow.txt` (Tier-5 vendor export). Capex is the `Acquisition of Real Estate Assets` line, stated as an absolute cash outflow.

[3] Capital IQ Financials workbook, `Balance Sheet` sheet, USD, Dec-31-2021 through Sep-30-2026, extracted logically from `data/NXRT/NexPoint Residential Trust Inc NYSE NXRT Financials.xls` — `NexPoint-Residential-Trust-Inc-NYSE-NXRT-Financials__Balance-Sheet.txt` (Tier-5 vendor export). Working capital = cash and equivalents + restricted cash + accounts receivable + other current assets + trading assets, less current debt (where shown), accounts payable, accrued expenses, and other current liabilities. Strict net debt = Total Debt − Cash and Equivalents; the debt composition is unconfirmed for the historical vendor series because the FY2025 debt note is absent.

[4] Capital IQ Estimates Report, `Consensus` sheet, `Fiscal Quarters` actual rows for Revenue, Gross Margin %, EBITDA, EBIT, and EPS (GAAP), Q1 2023–Q3 2026, USD, extracted logically from `data/NXRT/NexPointResidentialTrust,IncNYSENXRTEstimatesReport.xls` — `NexPointResidentialTrust-IncNYSENXRTEstimatesReport__Consensus.txt` (Tier-5 vendor export).

[5] NexPoint Residential Trust, Inc. Form 10-Q, Q3 2026, filed 2026-11-04, Consolidated Balance Sheets p.1; Statements of Operations and Comprehensive Loss p.2; Statements of Cash Flows p.5; MD&A cash-flow discussion and Capital Expenditures and Value-Add Program, logically `data/NXRT/NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` (Tier-2 quarterly filing).

[6] NexPoint Residential Trust, Inc. Q3 2026 earnings-call transcript, 2026-11-03, prepared remarks p.4 (verbatim transcript): Core FFO, FFO, AFFO, GAAP loss, and revenue (Tier-3 transcript).

[7] `ciq_facts.json`, deterministic source-bound workbook read: `net_debt_m` status `present`, value $1,570.8m, source ref “CIQ Financials→Balance Sheet 'Net Debt' [46295.0] — CIQ vendor basis (may net short-term/liquid investments; confirm vs the strict total-debt−cash basis, §15)”; `ltm_ebitda_m` status `present`, value $122.6m; `multi_year_trajectory` status `present`, which rounds LTM revenue to $255m. The sidecar confirms the workbook read but does not replace the stricter filing-backed calculation.

[8] Frozen-generation `manifest.json`, relevant Financials workbook sheets and Q3 2026 Form 10-Q source: `numeric_reading_check` version 1 has literal `warnings: []`, scope `repeated monetary separator patterns only; not semantic verification`, and coordinates `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled extractor annotation for these sources. Thus there is no warning token, source/extract span, or LF-line/column span to carry forward; the empty check is not proof of numerical accuracy.
