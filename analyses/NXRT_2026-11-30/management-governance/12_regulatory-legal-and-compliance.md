# Regulatory, Legal & Compliance — NXRT

**As of:** 2026-11-30  
**Scope:** NexPoint Residential Trust, Inc. (`NXRT`), a U.S. SEC registrant whose common stock is listed on the New York Stock Exchange and NYSE Texas. [Q3 2026 Form 10-Q, cover]

## Evidence Boundary, Triage & Extraction Check

This review is **coverage-limited**. The admitted frozen evidence contains the Q3 2026 Form 10-Q, vendor exports, and cross-module work, but no dated captures from SEC enforcement, SEC Litigation Releases/Administrative Proceedings/SALI, DOJ, CourtListener or state courts, NYSE/NYSE Texas compliance-fine pages, rating agencies, sanctions/debarment lists, environmental or consumer regulators, company-history pages, or public-news searches. No live lookup was used. Accordingly, a filing statement is not treated as an independent regulator/court/exchange result.

The generation manifest has 30 source/sheet `numeric_reading_check` records, all with the literal token `warnings: []`. For the Q3 2026 Form 10-Q, the source is `NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt`; its check is version 1 and its stated scope is `repeated monetary separator patterns only; not semantic verification`. The corpus contains no labelled extractor warning or annotation for that source. Therefore there is **no warning token, source/extract reference, or canonical LF-line/Unicode-column span to carry forward**. This limited empty check is not proof that every number or legal assertion is accurate. [Frozen generation manifest, source `NexPoint_Residential_Trust_Inc_-_Form_10-Q-Nov-04-2026.txt`, `numeric_reading_check`; frozen corpus, reviewed 2026-11-30]

| Affected input | Status in admitted evidence | Needed source check |
|---|---|---|
| A9-01/A9-02 company enforcement and active investigations | Not proven; regulator and court databases were not supplied | Dated, identifier-anchored SEC enforcement/Litigation Releases/administrative-proceeding searches, DOJ and primary federal/state-court docket results |
| A9-06 exchange fines and A7-01 timeliness | Not proven for either listing line | NYSE and NYSE Texas quarterly compliance/fine files for Q4 2024–Q3 2026; SEC filing-history and 8-K event timestamps for 12 quarters |
| A9-05 rating conduct | Not proven | Each rating agency’s 24-month action page, including non-cooperation and withdrawal notices |
| A14-03 lender quality | Incomplete lender roster; facility lender and selected vendor-graph creditors only | Full debt note/credit agreement and debt-agent/lender roster, plus rating rationales where applicable |
| A9-03/A9-11 whistleblower mechanism and response record | No policy, ombudsperson, complaint statistics, or allegation search supplied | FY2025 10-K/2026 DEF 14A policy disclosure and dated adverse-media/whistleblower search |
| A9-07/A9-08/A9-09 | No insider-trading, sanctions/AML, or environmental/consumer primary screens supplied | SEC/NYSE insider-enforcement, OFAC/UN/World Bank, EPA/state/consumer-regulator searches |
| A9-10 litigation reconciliation | Filing baseline available; independent court register unavailable | Primary docket/court search followed by a case-by-case comparison to the 10-Q and FY2025 10-K |
| Former-name/predecessor coverage | Not proven; no company-history, Maryland registry, or prior-name record supplied | Dated company-history capture and Maryland registry/EDGAR former-name confirmation, then a separate sweep under each confirmed name |

The hard enforcement disqualifier is owned by `business-model/01_disqualifier-scan`. That scan reports **no hard disqualifier triggered from admitted evidence**, while retaining several annual-filing and ownership checks as not proven. This report does not re-decide that lock. [business-model/01_disqualifier-scan.md, §§1–3]

## 1. Regulator & Enforcement Register (A9-01, A9-02)

| Matter | Authority | Type (enforcement / consent order / settlement / investigation / forensic audit) | Status & posture (verbatim) | Amount / exposure | % of net worth | Materiality | Disclosed in filings? | Verdict vs band | Source |
|---|---|---|---|---:|---:|---|---|---|---|
| No independently sourced regulator or court matter is in the frozen pool | SEC, DOJ, courts, NYSE/NYSE Texas, other regulators | Database sweep not run | Not proven from available data; no primary search result is supplied | Not proven | Not calculated | Not assessable | N/A | **Insufficient Data** — the Green band requires a logged five-year sweep | [Frozen-pool inventory, reviewed 2026-11-30; 00_governance-data-triage.md, §§3, 5B]
| Bankruptcy Trust Lawsuit: litigation trustee/HMIT against persons and entities including NXRT’s Sponsor and James Dondero | U.S. Bankruptcy Court for the Northern District of Texas, per issuer disclosure; underlying docket not supplied | Civil litigation; not a company enforcement action | The stay was lifted effective 2026-07-15 and defendants’ dismissal motions were pending. The filing says the lawsuit does not include claims relating to NXRT’s business, assets, or operations. | No NXRT exposure quantified; not proven | Not calculated | Governance-context matter; company materiality not proven | Yes — MD&A describes it | **Amber context only**; keep with `07` person record, not A9-01/A9-02 direct company enforcement | [Q3 2026 Form 10-Q, MD&A, pp.20–21; 07_people-integrity-dossiers.md, §§1–2.1]
| UBS Lawsuit against Mr. Dondero and others over judgments against Highland-managed entities | New York Supreme Court, per issuer disclosure; underlying docket not supplied | Civil litigation; not a company enforcement action | The filing says the trial court entered judgment for Mr. Dondero on 2026-09-23, disposing of UBS’s claims against him; it says the suit contains no claims related to NXRT’s business or assets. | $1.3bn was the amount of judgments UBS sought to collect against Highland-managed entities; it is **not presented as NXRT exposure** | Not calculated | Governance-context matter; company materiality not proven | Yes — MD&A describes it | **Amber context only**; person-level handoff to `07`, not a company enforcement finding | [Q3 2026 Form 10-Q, MD&A, p.21; 07_people-integrity-dossiers.md, §2.1]

The Q3 2026 Form 10-Q’s Item 1 says management is not aware of a legal proceeding reasonably likely to have a material adverse effect on NXRT’s operations or financial condition, or any such proceeding contemplated by government agencies. That is a company disclosure, not independent confirmation of no enforcement or investigation. [Q3 2026 Form 10-Q, Item 1, p.44]

## 1A. Predecessor / Lineage Sweep Register (structured handoff — `99` reads this table)

`07`’s `entity_network.json` contains no subject marked `former_name_of_listco`, `predecessor_entity`, or `pending-12-reconciliation`; every listed subject has `lineage_relation: none`. This does **not** establish that NXRT has no former name or predecessor: `07` could not run the company-site, registry, trademark, address, or historic-directorship discovery routes, and its Section 3B records lineage as Insufficient Data. [07_people-integrity-dossiers.md, §0A, §3B and `entity_network.json`]

| Subject | Origin (`07`-deferred `pending-12-reconciliation` / `12`-resolved ambiguous `lineage_relation`) | Classification (`former_name_of_listco` / `predecessor_entity` / `predecessor_entity`-absorbed) | Axes swept (courts / regulator / sanctions / adverse-media — name which ran) | Coverage (full / coverage-limited — name what’s missing and why) | Hit found? | Status (resolved-clean / resolved-hit / still-pending) |
|---|---|---|---|---|---|---|
| No named former name or predecessor surfaced in the frozen record | `12`-resolved ambiguous lineage discovery: no D-1/D-2/D-3 evidence and no named candidate to classify | Not assessable | None: no company-history, Maryland registry/previous-name, court, regulator, sanctions, or adverse-media capture was supplied | **Coverage-limited** — name discovery itself did not run; this is not a clean lineage result | Not assessable | **Still-pending** |

## 2. Compliance Hygiene (A9-06, A7-01)

### Exchange-fine register — 8 quarters, all exchanges

The listing cover names **both** the New York Stock Exchange and NYSE Texas. Neither exchange’s quarterly compliance/fine material was admitted. Each cell below is an evidence gap, not a nil-fine finding. [Q3 2026 Form 10-Q, cover; 00_governance-data-triage.md, §5A]

| Quarter | Exchange | Fine / non-compliance item | Amount | Reason | Source |
|---|---|---|---:|---|---|
| Q4 2024 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q1 2025 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q2 2025 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q3 2025 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q4 2025 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q1 2026 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q2 2026 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |
| Q3 2026 | NYSE; NYSE Texas | Not assessable — both exchanges’ quarterly files absent | — | No primary exchange register supplied | [Frozen-pool inventory, reviewed 2026-11-30] |

### Filing timeliness — 12 quarters

| Signal | Raw value | Green band | Verdict | Source |
|---|---|---|---|---|
| Results filed on time (12 quarters) | The Q3 2026 Form 10-Q was filed 2026-11-04 for the quarter ended 2026-09-30. The filing also has the issuer’s checkmark that it filed required reports during the preceding 12 months. A 12-quarter filing-history/deadline test is not supplied. | 12/12 on time | **Insufficient Data** — do not infer a 12-quarter record from an issuer checkmark | [Q3 2026 Form 10-Q, cover; Frozen-pool inventory, reviewed 2026-11-30] |
| Material-event clock | No 8-K event stream or event timestamp register is supplied. | No chronic lateness | **Insufficient Data** | [00_governance-data-triage.md, §§2–3] |
| Exchange clarification requests / nudges | No NYSE or NYSE Texas correspondence register is supplied. | None | **Insufficient Data** | [Frozen-pool inventory, reviewed 2026-11-30] |
| Rumour verification | No applicable event/response record is supplied. | Met where mandated | **Insufficient Data** | [Frozen-pool inventory, reviewed 2026-11-30] |

No standalone timeliness red-flag line is emitted: no delayed result, chronic late disclosure, late-filing fine, or repeated exchange request is established from the admitted evidence. Its absence is not a clearance.

## 3. Rating Conduct & Quality of Lenders (A9-05, A14-03)

| Agency | Instrument | Current rating & outlook | 24-month action history (dates, notches) | “Issuer not cooperating”? | Withdrawal (requested by whom; debt outstanding?) | Verdict vs band | Source |
|---|---|---|---|---|---|---|---|
| No rating-agency rationale or action history admitted | Not assessable | Not assessable | Not assessable | Not assessable | Not assessable | **Insufficient Data** — no company-requested withdrawal or non-cooperation tag can be tested | [00_governance-data-triage.md, §3; Frozen-pool inventory, reviewed 2026-11-30] |

| Lender | Facility / role | Tier (top-tier / mid / obscure) | Entered or exited in the period | Cost signal (rate vs peers, where disclosed) | Source |
|---|---|---|---|---|---|
| JPMorgan Chase Bank, N.A. and lenders from time to time | $200m OP revolving credit facility; $79.1m principal outstanding and $118.9m available at 2026-09-30 | Tier not scored; the full lender roster is not supplied | Facility entered 2025-07-11; no lender entry/exit register supplied | Term SOFR plus 1.50%–2.25% depending on leverage, or stated alternatives; no peer-cost comparison supplied | [Q3 2026 Form 10-Q, Note 4—Debt, p.10; MD&A, pp.36–37] |
| Newmark | $40.3m Sedona at Lone Mountain mortgage counterparty per issuer disclosure | Tier not scored | Mortgage entered 2026-01-30; no subsequent lender-status record supplied | 30-day average SOFR + 1.23%; no peer-cost comparison supplied | [Q3 2026 Form 10-Q, MD&A, p.36] |
| Federal Home Loan Mortgage Corporation, JPMorgan Chase Bank, Raymond James Bank, Royal Bank of Canada, Synovus Bank (Acquired) | Vendor graph labels these creditors in recently disclosed financing relationships | Tier not scored; graph is not the full debt stack or a credit assessment | Current/exit status not assessable from the graph | No facility-specific rate supplied | [Capital IQ Suppliers/Customers relationship graph, generated 2026-11-30 — vendor export; frozen `relationships.json`, scope notes]
| Mortgage creditors for the remaining property debt | $1.5bn aggregate third-party mortgage debt; individual lender roster not itemised in the supplied 10-Q | Not assessable | Not assessable | Weighted average 4.83% (4.68% adjusted for swaps) on aggregate mortgage debt; no lender-level comparison | [Q3 2026 Form 10-Q, MD&A, p.36]

The evidence does not show a non-cooperation tag, abrupt rating action, company-requested rating withdrawal, or lender flight. It also cannot test those red bands. **A14-03 is Insufficient Data**, not Green: JPM and the vendor graph do not establish the full lender roster or the quality of all creditors. The relationship graph covers only recently disclosed suppliers/creditors and expressly does not provide the full counterparty base. [Frozen `relationships.json`, `scope_notes`; balance-sheet-survival/01_capital-structure-and-leverage.md, §§1, 6]

## 4. Whistleblower Machinery & Messenger Response (A9-03, A9-11)

| Signal | Detail | Source |
|---|---|---|
| Vigil mechanism / whistleblower policy exists | Not proven. No policy document or proxy disclosure is admitted; absence from the supplied 10-Q is not proof that no mechanism exists. | [Frozen-pool inventory, reviewed 2026-11-30; 00_governance-data-triage.md, §3] |
| Ombudsperson / independent channel | Not proven from available data. | [Frozen-pool inventory, reviewed 2026-11-30] |
| Complaint statistics disclosed (received / resolved / pending) | Not proven from available data. | [Frozen-pool inventory, reviewed 2026-11-30] |
| Fraud-alleging complaints and their outcomes | Not proven from available data. The CEO/CFO made Sarbanes-Oxley certifications and management reported effective disclosure controls, but neither establishes whistleblower policy operation or outcomes. | [Q3 2026 Form 10-Q, Item 4, p.43; Exhibits 31.1–31.2] |

### Messenger-response record — every published allegation

| Allegation (who, when, what) | Company response (verbatim posture) | Independent review? (firm, scope, findings published?) | Litigation against the messenger? | Verdict vs band | Source |
|---|---|---|---|---|---|
| No dated whistleblower/short-seller/investigative-media search was admitted | Not assessable | Not assessable | Not assessable | **Insufficient Data** — this is not a genuine “nothing to respond to” finding | [Frozen-pool inventory, reviewed 2026-11-30] |
| Bankruptcy Trust Lawsuit against Sponsor and Mr. Dondero is disclosed civil litigation, not evidence of a published whistleblower or short-seller allegation against NXRT | NXRT says it does not expect the matter to materially affect its business, operations, or financial condition; Sponsor and Mr. Dondero believe it has no merit and defendants intend to defend it | No independent review record supplied | No filing evidence that NXRT sued a messenger | **Not applicable to A9-11’s messenger test on the available record**; retain as a person/governance matter | [Q3 2026 Form 10-Q, MD&A, p.21; 07_people-integrity-dossiers.md, §2.1] |

No attack-the-messenger red flag is established: the frozen evidence does not show such a response.

## 5. Insider-Trading Conduct (A9-07)

| Person / entity | Violation type (insider trading / trading window) | Regulator or exchange action | Date | Handed to 07? | Source |
|---|---|---|---|---|---|
| No company-level SEC/NYSE insider-trading or trading-window order supplied | Not assessable | Not assessable | — | No named company-level action to hand over; `07` separately records its person-sweep coverage limit | [Frozen-pool inventory, reviewed 2026-11-30; 07_people-integrity-dossiers.md, §5] |

No insider-trading conduct red flag is established because no violation is established; A9-07 remains **Insufficient Data** rather than Green.

## 6. Sanctions, Export-Control & AML Exposure (A9-08)

| Exposure | Geography / counterparty | Licensed / controls in place? | Enforcement status | Verdict vs band | Source |
|---|---|---|---|---|---|
| OFAC/UN/World Bank/debarment and AML screen not supplied | Not assessable | Not assessable | Not assessable | **Insufficient Data** — no screened result is present | [Frozen-pool inventory, reviewed 2026-11-30; 07_people-integrity-dossiers.md, §5] |

## 7. ESG, Environmental & Consumer Penalties (A9-09)

| Penalty / order | Authority | Amount | Repeat offender? | Current status | Source |
|---|---|---:|---|---|---|
| No independent environmental, housing, consumer, or product-regulator register was admitted | Not assessable | — | Not assessable | Not assessable | [Frozen-pool inventory, reviewed 2026-11-30] |
| Management says it was not aware of environmental liabilities at 2026-09-30 | Company self-disclosure, not a regulator order | — | Not assessable | Filing representation only | [Q3 2026 Form 10-Q, Note 10—Commitments and Contingencies, p.19] |

## 8. Litigation-Register Reconciliation (A9-10)

| Material case found in the sweep | Forum | Where found (database, date) | Exposure (hand amount to 10) | In the filings’ legal/contingency disclosures? | If absent — finding | Source |
|---|---|---|---:|---|---|---|
| Bankruptcy Trust Lawsuit against Sponsor/Mr. Dondero; no claim relating to NXRT business, assets, or operations is reported | Bankruptcy Court, per issuer disclosure | Filing baseline only; no primary docket capture supplied | Not proven as NXRT exposure; no amount sent to `10` | Yes — disclosed in MD&A | No omission established; materiality to NXRT cannot be adjudicated without primary docket/pleadings | [Q3 2026 Form 10-Q, MD&A, pp.20–21] |
| UBS Lawsuit against Mr. Dondero and others; filing says claims against him were disposed of | New York Supreme Court, per issuer disclosure | Filing baseline only; no primary docket capture supplied | $1.3bn relates to judgments against Highland-managed entities, **not a stated NXRT exposure**; no amount sent to `10` | Yes — disclosed in MD&A | No omission established; not a company case on the supplied record | [Q3 2026 Form 10-Q, MD&A, p.21] |
| Any additional court/tribunal case | Not assessable | Independent court sweep did not run | Not proven | Not assessable | A9-10 cannot be cleared. An undisclosed-material-litigation red flag cannot be concluded without a material public-court hit and filing comparison. | [Frozen-pool inventory, reviewed 2026-11-30] |

The filing’s Item 1 and Note 10 give a disclosed-company baseline—no proceeding management believes reasonably likely to have a material adverse effect and no material litigation involving NXRT or its properties/subsidiaries—but this is not the two-sided court-register reconciliation the A9-10 Green band requires. [Q3 2026 Form 10-Q, Item 1, p.44; Note 10, p.19]

## 9. Read

**Conclusion: hygiene lapses, watch** — but the issue is a coverage failure, not a proven company compliance lapse. NXRT’s own filing discloses the Highland-related civil litigation involving its Sponsor and CEO and says the claims do not concern NXRT’s business or assets; it also says the CEO’s separate UBS claims were disposed of in his favor. [Q3 2026 Form 10-Q, MD&A, pp.20–21] The independent public-record test of that self-portrait did not run, so the compliance machinery is **not assessable** and no clean-record conclusion is available. The single most decision-relevant fact is the still-pending Bankruptcy Trust Lawsuit involving the Sponsor and CEO; it is neither a direct company enforcement action nor proven wrongdoing, and its docket/status needs a primary-source check. [Q3 2026 Form 10-Q, MD&A, pp.20–21; 07_people-integrity-dossiers.md, §§1–2.1]

## Sweep Log

| Database | Query | Date | Results | Attributed? (identifier used) | Coverage note |
|---|---|---|---:|---|---|
| Issuer legal-proceedings disclosure | Q3 2026 Form 10-Q Item 1 / Note 10 / MD&A litigation | 2026-11-30 | 2 disclosed non-NXRT civil matters; general Item 1 statement | Filing describes Sponsor/CEO names; company identity from SEC file no. 001-36663 and EIN 47-1881359 | Completed filing-baseline read only; not an independent public-record sweep |
| SEC enforcement / Litigation Releases / Administrative Proceedings / SALI | `NexPoint Residential Trust, Inc.`; former-name variants unavailable | 2026-11-30 | 0 | No SEC identifier/search capture supplied | **Not run — coverage-limited**; frozen evidence contains a 10-Q, not an enforcement search |
| SEC EDGAR material-event history | NXRT Form 8-K / filing-history review | 2026-11-30 | 0 | SEC file no. 001-36663 from filing | **Not run — coverage-limited**; only an 8-A and Q3 10-Q are supplied |
| Federal/state court dockets and CourtListener | `NexPoint Residential Trust, Inc.`; former-name variants unavailable | 2026-11-30 | 0 | No primary docket capture supplied | **Not run — coverage-limited**; issuer-described matters are not independently verified |
| DOJ | `NexPoint Residential Trust, Inc.`; former-name variants unavailable | 2026-11-30 | 0 | No DOJ capture supplied | **Not run — coverage-limited** |
| NYSE listing-compliance/fine register | NXRT, Q4 2024–Q3 2026 | 2026-11-30 | 0 | NXRT identified on 10-Q cover | **Not run — coverage-limited**; eight-quarter files absent |
| NYSE Texas listing-compliance/fine register | NXRT, Q4 2024–Q3 2026 | 2026-11-30 | 0 | NXRT identified on 10-Q cover | **Not run — coverage-limited**; eight-quarter files absent |
| Rating-agency action histories | NXRT and material debt | 2026-11-30 | 0 | No agency capture or issuer rating identifier supplied | **Not run — coverage-limited** |
| OFAC / UN / World Bank sanctions-debarment screens | NXRT and confirmed former-name variants | 2026-11-30 | 0 | NXRT name available; no list searches supplied | **Not run — coverage-limited** |
| EPA/state environmental and consumer-regulator registers | NXRT and properties | 2026-11-30 | 0 | No regulator capture supplied | **Not run — coverage-limited** |
| Company-history / Maryland registry prior-name field (D-1/D-2/D-3) | NXRT; former-name variants not established | 2026-11-30 | 0 | SEC file no. 001-36663; Maryland incorporation disclosed | **Not run — coverage-limited**; no company site or registry snapshot, so no current/former-name sweep can be closed |
| Adverse-media / whistleblower / short-seller battery | NXRT and confirmed former-name variants | 2026-11-30 | 0 | No dated search capture supplied | **Not run — coverage-limited** |
| Capital IQ creditor relationship graph | Supplier export relationship graph | 2026-11-30 | 5 creditor nodes | Vendor node IDs, not legal identifiers | Completed as tier-5 context only; limited to recently disclosed supplier/creditor relationships, not the complete lender roster |

## Universal Findings Table

| Finding ID | Section | Question / Test | Standardized Verdict | Raw Value | Unit | Current Period | Prior Period | Trend | Peer Benchmark | Peer Verdict | Score | Max Score | Penalty | Confidence 1–5 | Materiality | Evidence | As-of Date | Analyst Interpretation | Red Flag Triggered? | Red Flag ID | Follow-up Required |
|---|---|---|---|---:|---|---|---|---|---|---|---:|---:|---:|---:|---|---|---|---|---|---|---|
| 12-001 | A9 | A9-01 — securities-regulator actions vs COMPANY | Insufficient Data | 0 | primary enforcement searches supplied | 2026-11-30 | — | Not enough history | — | N/A | 8 | 20 | 8 | 1 | High | Sweep log: SEC enforcement/SALI not run | 2026-11-30 | No company enforcement is established, but the 5-year regulator sweep did not run. | No |  | SEC enforcement, litigation-release, administrative and SALI results |
| 12-002 | A9 | A9-02 — active investigations & forensic audits | Insufficient Data | 0 | primary court/regulator searches supplied | 2026-11-30 | — | Not enough history | — | N/A | 8 | 20 | 8 | 1 | High | Q3 2026 Form 10-Q, Item 1 p.44; sweep log | 2026-11-30 | Management representation is not an independent investigation screen. | No |  | DOJ, SEC, court and regulator checks |
| 12-003 | A9 | A9-03 — whistleblower/vigil mechanism & outcomes | Insufficient Data | 0 | policy/complaint-statistic disclosures supplied | 2026-11-30 | — | Not enough history | — | N/A | 5 | 10 | 5 | 1 | Medium | Frozen-pool inventory; Q3 2026 Form 10-Q Item 4 p.43 | 2026-11-30 | Disclosure-control certification does not evidence an ombudsperson, complaint volumes, or outcomes. | No |  | FY2025 10-K/2026 DEF 14A policy and statistics |
| 12-004 | A9 | A9-05 — rating actions | Insufficient Data | 0 | agency action histories supplied | 2026-11-30 | — | Not enough history | — | N/A | 3 | 10 | 3 | 1 | High | Frozen-pool inventory; sweep log | 2026-11-30 | No rating action, non-cooperation, or withdrawal conclusion is possible. | No |  | Agency action pages for 24 months |
| 12-005 | A9 | A9-06 — exchange fines & listing-compliance register | Insufficient Data | 0 | NYSE/NYSE Texas quarter-exchange files supplied | Q4 2024–Q3 2026 | — | Not enough history | — | N/A | 6 | 15 | 6 | 1 | Medium | Q3 2026 Form 10-Q, cover; sweep log | 2026-11-30 | Both listing venues are known, but neither eight-quarter compliance record is supplied. | No |  | NYSE and NYSE Texas quarterly fine files |
| 12-006 | A9 | A9-07 — insider trading/trading-window violations | Insufficient Data | 0 | SEC/NYSE company-order searches supplied | 2026-11-30 | — | Not enough history | — | N/A | 2 | 5 | 2 | 1 | High | Frozen-pool inventory; 07 §5 | 2026-11-30 | No violation is established; no primary action screen ran. | No |  | SEC and exchange order searches |
| 12-007 | A9 | A9-08 — sanctions/export-control/AML exposure | Insufficient Data | 0 | sanctions/debarment searches supplied | 2026-11-30 | — | Not enough history | — | N/A | 2 | 5 | 2 | 1 | Critical | Frozen-pool inventory; sweep log | 2026-11-30 | No sanctions screen is in the admitted evidence. | No |  | OFAC, UN and World Bank primary lists |
| 12-008 | A9 | A9-09 — ESG/environmental/consumer penalties | Insufficient Data | 0 | regulator-register searches supplied | 2026-11-30 | — | Not enough history | — | N/A | 2 | 5 | 2 | 1 | Medium | Q3 2026 Form 10-Q Note 10 p.19; sweep log | 2026-11-30 | Management’s environmental-liability statement is not an environmental/consumer-regulator sweep. | No |  | EPA/state and consumer-regulator searches |
| 12-009 | A9 | A9-10 — litigation-register reconciliation | Not Applicable | 0 | independently swept material cases | 2026-11-30 | — | Not enough history | — | N/A | 7 | 20 | 7 | 2 | High | Q3 2026 Form 10-Q, Item 1 p.44 and MD&A pp.20–21; sweep log | 2026-11-30 | Not Applicable (no data): disclosed non-NXRT Sponsor/CEO matters are reconciled to the filing, but no two-sided court register exists. | No |  | Court dockets and FY2025 10-K |
| 12-010 | A9 | A9-11 — response to whistleblowers & short-sellers | Insufficient Data | 0 | published-allegation searches supplied | 2026-11-30 | — | Not enough history | — | N/A | 5 | 10 | 5 | 1 | Medium | Frozen-pool inventory; sweep log | 2026-11-30 | No allegation search means the response record is not testable. | No |  | Dated adverse-media and company-response record |
| 12-011 | A7 | A7-01 — disclosure timeliness & completeness | Insufficient Data | 1 | current Form 10-Q filing; 12-quarter record absent | 2026-11-04 filing | — | Not enough history | — | N/A | 6 | 15 | 6 | 2 | Medium | Q3 2026 Form 10-Q, cover; sweep log | 2026-11-30 | A current filing and issuer checkmark do not prove 12 consecutive timely periods or event-clock compliance. | No |  | SEC filing history, 8-K timing, exchange correspondence |
| 12-012 | A14 | A14-03 — quality of lenders / bankers | Insufficient Data | 1 | disclosed revolving-facility lender; incomplete total roster | 2026-09-30 | — | Not enough history | — | N/A | 6 | 15 | 6 | 2 | High | Q3 2026 Form 10-Q, Note 4 p.10; frozen relationships graph | 2026-11-30 | The disclosed JPM facility and vendor creditor rows cannot establish the quality or continuity of all mortgage creditors. | No |  | Full lender roster, debt agreements and rating rationales |

## Legal & Regulatory Risk Score (INVERTED — higher = WORSE)

This is a **coverage floor**, not an assertion of 40 points of established company misconduct. The full regulator/court/exchange/rating/sanctions sweep did not run, so the MODULE_RULES minimum of 40 applies and confidence is capped at 70.

| Component | Score | Max Score | Evidence |
|---|---:|---:|---|
| Enforcement history (A9-01, A9-07, A9-08, A9-09) | 12 | 20 | Unknown-risk allocation: the primary enforcement, insider-action, sanctions and ESG/consumer screens are absent. |
| Active investigations & forensic audits (A9-02) | 8 | 20 | Unknown-risk allocation: Item 1 is management disclosure; court/regulator verification absent. |
| Compliance hygiene — exchange fines & filing timeliness (A9-06, A7-01) | 6 | 15 | Both exchanges’ eight-quarter fine files and a 12-quarter timeliness/event record are absent. |
| Rating conduct (A9-05; incl. A14-03 lender quality) | 3 | 15 | Rating-action history and full lender roster are absent. |
| Whistleblower & messenger-response record (A9-03, A9-11) | 5 | 10 | Policy, complaint statistics, allegation sweep and response record are absent. |
| Undisclosed-matter reconciliation (A9-10) | 6 | 20 | Filing baseline read; no independent court register to reconcile. |
| **Total** | **40** | **100** | **INVERTED — higher = worse. Floor required by coverage-limited legal-database sweep; no company-specific Red flag is asserted.** |

## Source Log

| Source ID | Source Type | Filename / Filing | Period | Page / Section | Date | Confidence 1–5 | Used For |
|---|---|---|---|---|---|---:|---|
| S1 | SEC filing | `data/NXRT/NexPoint_Residential_Trust_Inc_-_Form_10-Q(Nov-04-2026).pdf` | Q3 2026 | Cover; Note 4 pp.8–10; Note 10 p.19; MD&A pp.20–21, 36–37; Item 1 p.44; Item 4 p.43 | 2026-11-04 | 5 | Listings, filing baseline, litigation disclosure, credit facility, controls |
| S2 | Frozen extraction manifest/corpus | Frozen generation `manifest.json` and `corpus.txt` | Admitted generation | Q3 2026 Form 10-Q source `numeric_reading_check` | 2026-11-30 | 5 | Literal `warnings: []` token, limited check scope, no labelled warning/span |
| S3 | Vendor relationship graph | Frozen `relationships.json` / `data/NXRT/NexPoint Residential Trust Inc NYSE NXRT Suppliers.rtf` | Current export | Scope notes and creditor nodes | 2026-11-30 | 3 | Limited creditor context; full lender roster is not inferred |
| S4 | Governance data triage | `00_governance-data-triage.md` | Current run | §§2–5 | 2026-11-30 | 4 | Jurisdiction, exchange, missing-data/cap status |
| S5 | People/network specialist | `07_people-integrity-dossiers.md` | Current run | §0A, §2.1, §3B, §5 and `entity_network.json` | 2026-11-30 | 4 | Person/company boundary, litigation qualifier, lineage status, limited sweep |
| S6 | Business-model disqualifier scan | `business-model/01_disqualifier-scan.md` | Current run | §§1–3 | 2026-11-30 | 4 | Deferred hard-lock conclusion |
| S7 | Capital-structure specialist | `balance-sheet-survival/01_capital-structure-and-leverage.md` | Q3 2026 | §§1, 6 | 2026-11-30 | 4 | Debt-stack/lender-roster limitation |

## Machine-Readable Findings

```json
[
  {"finding_id":"12-001","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-01 — securities-regulator actions vs COMPANY","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"primary enforcement searches supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":8,"max_score":20,"penalty":8,"confidence_1_to_5":1,"materiality":"High","evidence":"Sweep Log: SEC enforcement/SALI not run","source_id":"S2","source_type":"Frozen evidence inventory","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"No company enforcement is established, but no five-year primary sweep was supplied.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"SEC enforcement, litigation-release, administrative and SALI results"},
  {"finding_id":"12-002","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-02 — active investigations & forensic audits","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"primary court/regulator searches supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":8,"max_score":20,"penalty":8,"confidence_1_to_5":1,"materiality":"High","evidence":"Q3 2026 Form 10-Q, Item 1 p.44; Sweep Log","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"Management representation is not an independent investigation screen.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"DOJ, SEC, court and regulator checks"},
  {"finding_id":"12-003","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-03 — whistleblower/vigil mechanism & outcomes","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"policy/complaint-statistic disclosures supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":5,"max_score":10,"penalty":5,"confidence_1_to_5":1,"materiality":"Medium","evidence":"Frozen-pool inventory; Q3 2026 Form 10-Q Item 4 p.43","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"Disclosure-control certification does not prove whistleblower operation or outcomes.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"FY2025 10-K/2026 DEF 14A policy and statistics"},
  {"finding_id":"12-004","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-05 — rating actions","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"agency action histories supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":3,"max_score":10,"penalty":3,"confidence_1_to_5":1,"materiality":"High","evidence":"Frozen-pool inventory; Sweep Log","source_id":"S2","source_type":"Frozen evidence inventory","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"No rating action, non-cooperation, or withdrawal conclusion is possible.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Agency action pages for 24 months"},
  {"finding_id":"12-005","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-06 — exchange fines & listing-compliance register","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"NYSE/NYSE Texas quarter-exchange files supplied","current_period":"Q4 2024–Q3 2026","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":6,"max_score":15,"penalty":6,"confidence_1_to_5":1,"materiality":"Medium","evidence":"Q3 2026 Form 10-Q, cover; Sweep Log","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"Both listing venues are known, but their eight-quarter compliance records are absent.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"NYSE and NYSE Texas quarterly fine files"},
  {"finding_id":"12-006","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-07 — insider trading/trading-window violations","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"SEC/NYSE company-order searches supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":2,"max_score":5,"penalty":2,"confidence_1_to_5":1,"materiality":"High","evidence":"Frozen-pool inventory; 07 §5","source_id":"S5","source_type":"Module output","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"No violation is established and no primary action screen ran.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"SEC and exchange order searches"},
  {"finding_id":"12-007","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-08 — sanctions/export-control/AML exposure","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"sanctions/debarment searches supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":2,"max_score":5,"penalty":2,"confidence_1_to_5":1,"materiality":"Critical","evidence":"Frozen-pool inventory; Sweep Log","source_id":"S2","source_type":"Frozen evidence inventory","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"No sanctions screen is in the admitted evidence.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"OFAC, UN and World Bank primary lists"},
  {"finding_id":"12-008","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-09 — ESG/environmental/consumer penalties","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"regulator-register searches supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":2,"max_score":5,"penalty":2,"confidence_1_to_5":1,"materiality":"Medium","evidence":"Q3 2026 Form 10-Q Note 10 p.19; Sweep Log","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"Management’s environmental-liability statement is not a regulator sweep.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"EPA/state and consumer-regulator searches"},
  {"finding_id":"12-009","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-10 — litigation-register reconciliation","standardized_verdict":"Not Applicable","raw_value":0,"unit":"independently swept material cases","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":7,"max_score":20,"penalty":7,"confidence_1_to_5":2,"materiality":"High","evidence":"Q3 2026 Form 10-Q, Item 1 p.44 and MD&A pp.20–21; Sweep Log","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"Not Applicable (no data): known disclosed non-NXRT matters are reconciled only to issuer narrative; no court-register comparison exists.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Court dockets and FY2025 10-K"},
  {"finding_id":"12-010","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A9","question":"A9-11 — response to whistleblowers & short-sellers","standardized_verdict":"Insufficient Data","raw_value":0,"unit":"published-allegation searches supplied","current_period":"2026-11-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":5,"max_score":10,"penalty":5,"confidence_1_to_5":1,"materiality":"Medium","evidence":"Frozen-pool inventory; Sweep Log","source_id":"S2","source_type":"Frozen evidence inventory","source_date":"2026-11-30","as_of_date":"2026-11-30","analyst_interpretation":"No allegation search means the response record cannot be tested.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Dated adverse-media and company-response record"},
  {"finding_id":"12-011","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A7","question":"A7-01 — disclosure timeliness & completeness","standardized_verdict":"Insufficient Data","raw_value":1,"unit":"current Form 10-Q filing; 12-quarter record absent","current_period":"2026-11-04 filing","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":6,"max_score":15,"penalty":6,"confidence_1_to_5":2,"materiality":"Medium","evidence":"Q3 2026 Form 10-Q, cover; Sweep Log","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"A current filing and issuer checkmark do not prove 12 consecutive timely periods or event-clock compliance.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"SEC filing history, 8-K timing and exchange correspondence"},
  {"finding_id":"12-012","ticker":"NXRT","date":"2026-11-30","agent":"regulatory-legal-and-compliance","section":"A14","question":"A14-03 — quality of lenders / bankers","standardized_verdict":"Insufficient Data","raw_value":1,"unit":"disclosed revolving-facility lender; incomplete total roster","current_period":"2026-09-30","prior_period":"","trend":"Not enough history","peer_benchmark":"","peer_verdict":"N/A","score":6,"max_score":15,"penalty":6,"confidence_1_to_5":2,"materiality":"High","evidence":"Q3 2026 Form 10-Q, Note 4 p.10; frozen relationships graph","source_id":"S1","source_type":"SEC filing","source_date":"2026-11-04","as_of_date":"2026-11-30","analyst_interpretation":"The disclosed JPM facility and vendor creditor rows cannot establish quality or continuity of all creditors.","red_flag_triggered":false,"red_flag_id":"","follow_up_required":"Full lender roster, debt agreements and rating rationales"}
]
```

## Hard Self-Check

- [x] All owned checklist items appear in the Universal Findings Table: A9-01/02/03/05/06/07/08/09/10/11, A7-01 and A14-03.
- [x] No “clean” or “none found” company claim is made from an unrun sweep; the Sweep Log names every missing axis and the coverage cap/floor is applied.
- [x] The 07 lineage handoff was read in full for Section 0A, Discovery Register, Section 3B and `entity_network.json`. There are no named former names/predecessors or `pending-12-reconciliation` rows to re-sweep; absence is recorded as a still-pending discovery gap, not a clean result.
- [x] The predecessor/former-name distinction is preserved: no predecessor record is attributed to NXRT.
- [x] The A9-10 reconciliation is explicitly incomplete; disclosed Sponsor/CEO cases are not recast as undisclosed NXRT cases, and no amount is sent to `10` because no NXRT exposure is established.
- [x] Both NYSE and NYSE Texas are named in the exchange register; neither is treated as checked clean.
- [x] Rating non-cooperation/withdrawal and full lender-quality tests are recorded as unassessable, not clear.
- [x] A9-11 is Insufficient Data because no published-allegation search exists; no policy is substituted for a response record.
- [x] Person-level litigation is kept with `07`; company-level regulatory assessment stays here.
- [x] The business-model enforcement hard lock is deferred and reported verbatim as no triggered hard disqualifier from admitted evidence.
- [x] Legal & Regulatory Risk is marked **INVERTED — higher = worse** and set to the required 40 floor because the external sweep did not run.
- [x] No Red finding or red-flag ID is fabricated. No standalone timeliness red-flag line is emitted because no delay is established; any later proven A7-01 Red requires the prescribed standalone tag.
- [x] The extraction check carries the literal `warnings: []`; there is no warning span, no correction is guessed, and the check’s limited coverage is stated.
