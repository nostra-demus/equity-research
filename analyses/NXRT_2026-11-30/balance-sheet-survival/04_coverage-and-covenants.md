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
