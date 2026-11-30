# Red Flags Sweep — NXRT

## 1. Already Covered Upstream

| Upstream Agent | Flag Already Surfaced |
|---|---|
| disqualifier-scan | No hard disqualifier from the admitted evidence; annual audit opinions, restatement history, ownership/pledges, and customer concentration remain not proven. |
| segment-map | One residential-REIT segment; high property capital needs and limited market-level profit disclosure. |
| customer-geography | All reported revenue is U.S.-based, with exposure to selected Southeastern and Southwestern markets and leases generally of one year or less. |
| business-quality | Current pricing pressure, elevated local competition/supply, capital intensity, and cyclical same-store NOI. |
| external-dependency | Floating-rate debt, SOFR/refinancing exposure, local apartment supply and demand, regulation, and catastrophe/insurance exposure. |
| capital-allocation-governance | Externally managed structure; related-party fees and loan purchase; high debt; voluntary adviser-fee waivers; incomplete audit, ownership, and pay evidence. |

## 2. New Red Flags

| Red Flag | Why It Matters | Evidence | Severity /100 *(higher = worse)* |
|---|---|---|---:|
| Sponsor/CEO litigation and key-person overhang — not an NXRT legal liability | NXRT is externally managed by an Adviser wholly owned by its Sponsor. The Sponsor and Chairman/President/CEO James Dondero are defendants in the Bankruptcy Trust Lawsuit; its stay was lifted effective July 15, 2026 and dismissal motions remain pending. This can add a governance and key-person distraction to the already-identified affiliate decision architecture. It is **not** evidence of an NXRT liability, fraud, or enforcement action: the filing says the claims do not concern NXRT’s business or assets and that NXRT does not expect a material effect. The separate UBS action against Mr. Dondero was resolved in his favour on September 23, 2026. | [Q3 2026 Form 10-Q, MD&A—Overview, p.21] | 45 |

Data-reading and coverage triage: the generation manifest records `warnings: []` for every source and workbook-sheet `numeric_reading_check`, including the Q3 2026 Form 10-Q source. Its literal scope is `repeated monetary separator patterns only; not semantic verification`; therefore, the absence of a warning is not proof of accuracy. No labelled corpus extractor annotation or warning applies to the item above, so there is no warning token, LF-line/column span, or affected amount to carry forward. The FY2025 Form 10-K is not in the admitted pool, while the 10-Q says its Item 1A risk factors had no material change. Historical risk-factor detail, annual audit evidence, and annual litigation-note coverage are consequently not proven from available data; the required source check is the FY2025 Form 10-K. [Generation manifest, Q3 2026 Form 10-Q source and workbook sheets; Q3 2026 Form 10-Q, Item 1A, p.44]

The remaining residual checks did not identify another material flag: management reports no legal proceeding reasonably likely to have a material adverse effect, no government-agency proceeding contemplated, no senior-security default, and no real-estate impairment in the reported three- or nine-month periods. These are current interim disclosures, not proof that such risks never existed. [Q3 2026 Form 10-Q, Item 1, p.44; Item 3, p.44; Note 2—Impairment, p.7]

## 3. Most Severe New Flag

The sponsor/CEO litigation overhang is the most severe new item at 45/100. Its relevance is the potential distraction and conflict risk around the people who control the external Adviser, not a known claim against NXRT: the filing expressly says the pending Bankruptcy Trust Lawsuit does not involve NXRT’s business or assets and is not expected to materially affect it. The synthesizer should treat this as an incremental governance/key-person constraint, without double-counting the related-party-fee and Waterford-loan concerns already covered upstream. [Q3 2026 Form 10-Q, MD&A—Overview, p.21]

## 4. Cross-Cutting Patterns

The pending sponsor litigation sits alongside, rather than proves, the upstream external-management and related-party concerns. Together they increase the importance of independently checking the FY2025 10-K, proxy, ownership filings, and future disclosure of the case; they do not establish an NXRT legal liability or accounting problem from the supplied evidence.
