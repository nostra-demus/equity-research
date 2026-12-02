# Margin Drivers — NXRT

All amounts are USD and follow U.S. GAAP unless stated otherwise. The latest comparable period is Q3 2026 versus Q3 2025. The Q3 2026 Form 10-Q and the relevant Capital IQ workbook sheets have generation-manifest `numeric_reading_check` warnings of `[]`; the check covers only repeated monetary-separator patterns and is not semantic verification. The corpus has no labelled extractor annotation. This removes no data-quality cap, but it is not proof that every extracted number is correct. [Generation manifest, Q3 2026 Form 10-Q and CIQ Financials workbook `Income Statement` / `Segments` sheets]

## 1. Segment Decomposition Status

Sector overlay applied: **REIT / real estate** — margin analysis uses same-store net operating income (NOI), occupancy, effective rent, property operating costs and below-NOI interest expense. Depreciation and amortization (D&A) is not treated as a property-economic margin cost.

NXRT is one reportable operating segment. The business-model segment map shows `REIT - Residential` as 100% of FY2025 revenue ($252m of $252m; Capital IQ sidecar `segments_revenue`, status `present`) and the Q3 2026 10-Q identifies one operating and reportable segment. There is no disclosed market-level or resident-service P&L, so this report uses the company’s 35-property, 12,980-unit same-store pool for the cleanest comparable margin read and does not guess at city or property margins. [CIQ Financials → Segments (Revenues, latest annual column), tier-5 vendor export; Q3 2026 Form 10-Q, Note 11; MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–29]

## 2. Cost Stack

The primary stack is Q3 same-store property costs, not generic COGS. Ratios are calculated against same-store revenue, $62.016m in Q3 2026 and $62.437m in Q3 2025; they are inference from the reported amounts.

| Cost Line | % of Revenue or Amount | Direction | Evidence | Margin Risk |
|---|---:|---|---|---|
| Property operating expenses | $15.003m / 24.2%, from $13.352m / 21.4%; +12.4% YoY | Headwind | Repairs, maintenance and contract services rose $0.6m; bulk-internet contract costs $0.5m; utilities $0.4m. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29] | High — the largest reported property-cost increase, worth 266bp of the same-store NOI-margin decline on the current-quarter revenue basis. |
| Real estate taxes and insurance | $8.100m / 13.1%, from $7.325m / 11.7%; +10.6% YoY | Headwind in Q3; partly non-run-rate | The $0.775m increase was primarily property tax. Management says the year-ago quarter included a $0.854m Nashville tax refund that does not recur; it also reports insurance down 11.8% on the April renewal. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4] | Mid — the Q3 comparison is distorted by the prior refund, so it is not a normal run-rate tax increase. |
| Property management fees | $1.765m / 2.8%, from $1.785m / 2.9%; -1.1% YoY | Neutral | The same-store fee fell $0.020m; BH’s fee is approximately 3% of monthly gross income and BH manages all properties. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 28; Note 8 — Fees and Reimbursements to BH, pp. 16–17] | Low — this line modestly offsets the cost rise but does not control the result. |
| Property general and administrative expense | $1.562m / 2.5%, from $1.301m / 2.1%; +20.1% YoY | Headwind | Locator fees and eviction costs each increased about $0.1m. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29] | Mid — it added 42bp of NOI-margin pressure on the current-quarter revenue basis. |
| Same-store operating expenses, total | $26.430m / 42.6%, from $23.763m / 38.1%; +11.2% YoY | Headwind | The reported Q3 same-store expense increase was $2.667m. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, p. 28] | High — costs grew while same-store revenue fell 0.7%. |
| Interest expense — below NOI | $18.076m / 28.0% of total revenue, from $15.459m / 24.6%; +16.9% YoY | Headwind to FFO/AFFO, not NOI | Interest expense rose $2.617m. The company also says swaps on about $717.5m at about 1.14% reset or ran off; only $192.5m then fixed about 13% of floating-rate mortgage debt. [Q3 2026 Form 10-Q, Statements of Operations, p. 2; Q3 2026 earnings-call transcript, prepared remarks, p. 5] | High below NOI — it cannot be read as a property-cost change, but it compresses funds available after property operations. |
| D&A — below NOI | $23.231m, from $23.783m; -2.3% YoY | Neutral for property economics | The reported charge fell $0.552m. [Q3 2026 Form 10-Q, Statements of Operations, p. 2] | Not a primary NOI risk: property maintenance and capital needs, not GAAP D&A, are the economic costs for this REIT. |

## 3. NOI Margin → Operating Margin → FFO Read

| Margin / earnings rung | Latest | Prior Year | Change bps | Main Reason | Evidence |
|---|---:|---:|---:|---|---|
| Same-store NOI margin | 57.5% ($35.649m / $62.016m) | 62.2% ($38.819m / $62.437m) | (469) | Same-store expenses rose $2.667m while revenue fell $0.421m; the detailed bridge is in Sections 7–7a. | [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–29] |
| GAAP operating margin | 9.9% ($6.363m / $64.468m) | 11.8% ($7.419m / $62.829m) | (194) | Property-cost pressure was partly offset by non-same-store revenue, but this line also includes D&A, which is not a property-economic cost. | [Q3 2026 Form 10-Q, Statements of Operations, p. 2] |
| Core FFO per diluted share — not a margin | $0.52 | $0.70 | (26%) | Lower property NOI and higher interest expense fed through below the property level. | [Q3 2026 earnings-call transcript, prepared remarks, pp. 3–5] |

NXRT has partial utility-cost recovery, not a disclosed general cost escalator: most leases are one year or less, reset to market at renewal, and a majority include utility-reimbursement provisions. **Pass-through lag:** the filing does not quantify a utility-billing lag; general rent repricing occurs at renewal, within a year or less for most leases, rather than instantly. The filing also does not disclose a matched gross utility-cost shock and margin outcome, so realised recovery is **not proven from available data**. Q3 rental income fell $0.873m, attributed to $0.5m more vacancy loss and $0.3m more concessions, while other income rose $0.452m, largely from $0.4m more internet income. This shows why non-utility pricing cannot be assumed to offset costs quickly. [Q3 2026 Form 10-Q, MD&A — Inflation, p. 41; MD&A — Q3 Same Store Results, p. 29]

## 4. Margin Walk — Which Margin Level Matters Most?

Same-store NOI margin matters most: it captures the recurring cash yield from a like-for-like property pool before financing and non-economic D&A. The Q3 2026 margin compression is real at both the NOI and GAAP operating levels, but the NOI margin is the cleaner operating signal. Interest expense remains a separate, material FFO/AFFO risk: it rose 16.9% year on year and must not be blended into property NOI. [Q3 2026 Form 10-Q, Statements of Operations, p. 2; MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–29]

**Cycle position: late down-leg, closer to trough than peak, but a trough is not proven.** Occupancy was 92.9%, down 70bp year on year; average effective rent was down 0.7%; and same-store revenue, NOI, and core FFO were lower. The Q3 8.2% NOI decline contains a non-recurring prior-year tax refund, so it is not a normalised run rate. Management’s Q4 outlook of about -3.3% same-store NOI is guidance, not a reported recovery. [Q3 2026 earnings-call transcript, prepared remarks, pp. 3–5]

## 5. Margin Driver Table (consolidated)

| Driver | Impact on Margins | Direction (Tailwind / Neutral / Headwind / Unknown) | Magnitude (High / Mid / Low) | Evidence |
|---|---|---|---|---|
| Occupancy, vacancy and concessions | Lower rent and weaker cost absorption compress same-store NOI. Q3 rental income fell $0.873m, of which vacancy loss was $0.5m and one-time concessions $0.3m. | Headwind | High | [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29] |
| Repairs, maintenance, contract services and resident-acquisition spend | Raises property operating expense before any occupancy benefit arrives. | Headwind | High | Property operating expenses increased $1.651m; the filing identifies $0.6m more repairs, maintenance and contract services. Management also says it pulled forward turns, readiness and amenity work. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4] |
| Property tax comparison | Direct cost increase, but the year-on-year Q3 comparison includes a non-recurring prior-year refund. | Headwind in Q3 | Mid | Real estate taxes and insurance rose $0.775m, primarily from tax; management identifies a $0.854m prior-year Nashville tax-refund swing. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4] |
| Bulk fiber / resident amenity services | Adds contract cost and income. The disclosed filing lines do not permit a full realised-recovery calculation. | Neutral to modest tailwind | Low | Q3 other income rose $0.452m, principally $0.4m from internet income; property operating costs include $0.5m more bulk-internet contract cost. Management says the full amenity programme was a net NOI contributor, but that is call commentary rather than a filed recovery bridge. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4] |
| Utilities | Direct property cost pressure, partly cushioned by utility-reimbursement provisions. | Headwind | Mid | Q3 utilities expense increased $0.4m; the filing says a majority of leases include utility-reimbursement provisions but gives no recovery rate. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; MD&A — Inflation, p. 41] |
| Interest-rate hedge roll-off | Affects FFO/AFFO after NOI, not same-store NOI. | Headwind | High | Q3 interest expense rose $2.617m; management attributes the higher run rate to swap resets/runoff. [Q3 2026 Form 10-Q, Statements of Operations, p. 2; Q3 2026 earnings-call transcript, prepared remarks, p. 5] |

## 6. Margin Drivers By Segment (if applicable)

Not applicable. NXRT has one reportable segment, Residential REIT, and management does not disclose market-level or property-level P&L. The same-store pool is the disclosed like-for-like operating subset; it is not a separate segment. [Q3 2026 Form 10-Q, Note 11; MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–29]

## 7. Margin Bridge — Latest Period

This is a bridge in **same-store NOI margin**, not a bridge in FFO. The reported NOI dollar decline of $3.170m reconciles to $0.421m less same-store revenue, $2.667m more same-store operating expenses, and $0.082m less miscellaneous income. Price, occupancy, vacancy and concessions are not separately disclosed on an NOI-margin basis, so their reported net revenue effect is kept together.

| Component | Margin Impact (bps) | Evidence |
|---|---:|---|
| Revenue / operating leverage — vacancy and concessions net of other income | (26) | Same-store revenue fell $0.421m. The filing attributes the rental-income decline to vacancy loss and concessions, while internet income partly offset it. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29] |
| Property operating expenses — repairs, bulk internet and utilities | (266) | Same-store property operating expenses rose $1.651m. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, p. 28] |
| Real estate taxes and insurance | (125) | The same-store line rose $0.775m, primarily property tax. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29] |
| Property management fees | +3 | The fee line fell $0.020m. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, p. 28] |
| Property general and administrative expense | (42) | The line rose $0.261m, principally locator fees and eviction costs. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29] |
| Other — miscellaneous income | (13) | Same-store miscellaneous income fell from $0.145m to $0.063m. [Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, p. 28] |
| **Total same-store NOI-margin change** | **(469)** | 57.5% in Q3 2026 versus 62.2% in Q3 2025, calculated from reported same-store NOI and revenue. |

## 7a. Bridge Attribution and Residual (MODULE_RULES "Driver Attribution" / §15)

All calculations use Q3 same-store dollars. The cost ratios are not applied across segments or periods; each incremental cost is divided by the current Q3 same-store revenue base of $62.016m. They are inference from the filed amounts, not company-disclosed sensitivities.

```text
Revenue / operating leverage: hold Q3 2025 same-store operating cost at $23.763m and move revenue
from $62.437m to $62.016m [Q3 2026 Form 10-Q, MD&A — Same Store NOI, p. 28]
  = $23.763m × (1 / $62.437m − 1 / $62.016m) × 10,000 = -25.8bp
  → basis matches: Q3 same-store revenue and cost base. This is a denominator/operating-leverage
    calculation, not a price elasticity; vacancy and concession effects cannot be separated further.

Property operating expenses: +$1.651m / $62.016m current-Q3 same-store revenue × 10,000
  = -266.2bp [Q3 2026 Form 10-Q, MD&A — Same Store NOI, p. 28]
  → basis matches: Q3 same-store.

Real estate taxes and insurance: +$0.775m / $62.016m × 10,000
  = -125.0bp [Q3 2026 Form 10-Q, MD&A — Same Store NOI, p. 28]
  → basis matches: Q3 same-store.

Property management fees: -$0.020m / $62.016m × 10,000
  = +3.2bp [Q3 2026 Form 10-Q, MD&A — Same Store NOI, p. 28]
  → basis matches: Q3 same-store.

Property general and administrative expense: +$0.261m / $62.016m × 10,000
  = -42.1bp [Q3 2026 Form 10-Q, MD&A — Same Store NOI, p. 28]
  → basis matches: Q3 same-store.

Miscellaneous income: ($0.063m − $0.145m) / $62.016m × 10,000
  = -13.2bp [Q3 2026 Form 10-Q, MD&A — Same Store NOI, p. 28]
  → basis matches: Q3 same-store.
```

The unrounded components total -469.1bp against the -469.0bp reported-margin change; the 0.1bp difference is rounding. **-469bp reconciled, 0bp residual, -469bp total.**

RF-EARN-002: margin bridge reconciled — explained -469bps, residual 0bps, total -469bps

## 8. The Single Biggest Margin Driver

**Property operating expenses are the single biggest current NOI-margin driver.** Their $1.651m year-on-year increase translates to -266bp on the stated Q3 same-store revenue basis, or about 57% of the observed -469bp NOI-margin change; that clears the threshold for calling it the main driver. The filing identifies repairs/maintenance/contract services, bulk internet and utilities as the causes. The current direction is adverse, although management says some turnover, marketing and amenity work was deliberately pulled forward and should elevate expense for only one or two quarters; that timing is management guidance, not yet proven in a reported result. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4]

The major counterpoint is the property-tax comparison: its -125bp bridge contribution includes a stated, non-recurring prior-year refund. That does not overturn the cost-pressure verdict because the property-operating-expense contribution alone is 57% of the full margin decline. The observable disconfirmation is the next same-store disclosure showing repair/marketing expense normalising while occupancy, new-lease pricing and concessions improve; Q4 guidance for about -3.3% same-store NOI is not that evidence yet. [Q3 2026 earnings-call transcript, prepared remarks, pp. 4–5]

## 9. Investment Spend — Both Signs

The supplied history does not establish a comparable recurring-capex wave: its broad real-estate-investment cash-flow line also includes acquisitions and additions. This section is included because management says it pulled forward material **operating** spending in 2026; that is not the same thing as a proven capex surge.

| Reading | What it would show | Evidence here |
|---|---|---|
| Spend as a future COST | Repairs and resident-acquisition work lift near-term property operating expense. D&A is not the primary REIT economic measure and in fact fell $0.552m year on year in Q3; the near-term charge lands in property expense instead. | Q3 same-store property operating expense rose $1.651m. Management says it pulled forward turns, unit readiness, move-in gifts, exterior work and in-unit upgrades, and expects elevated expenses for one or two quarters. [Q3 2026 Form 10-Q, Statements of Operations, p. 2; MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4] |
| Spend as a DEMAND signal | Fiber and value-add work could attract residents, increase resident-service revenue and support occupancy. | Other income increased $0.452m in Q3, primarily $0.4m of internet income. Management says it chose the work to attract prospects. But ending occupancy was still 92.9%, down 70bp, and average effective rent was down 0.7%, so a demand payoff is not yet established. [Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 29; Q3 2026 earnings-call transcript, prepared remarks, p. 4] |

**Current read:** the cost sign is observable in Q3 and therefore carries more weight; the demand-benefit case is plausible but not proven. The one observable that would flip this read is reported same-store occupancy and effective rent improving while repairs/marketing expense returns toward normal and resident-service income remains above the added contract cost.
