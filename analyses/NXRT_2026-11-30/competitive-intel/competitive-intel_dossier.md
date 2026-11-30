# competitive-intel Module Dossier — NXRT

> Deterministic, lossless concatenation of every artifact in this module — the module synthesis and every specialist output, in order. Generated mechanically (no LLM rewriting), so nothing is omitted or paraphrased. This is the module's "see everything" tier; the module's decision lives in `99_*-synthesis.md` and the short read in `competitive-intel_memo.md`.

- Generated: 2026-11-30T17:26:12Z
- Module folder: `competitive-intel`
- Contents: 1 module synthesis + 5 specialist outputs = 6 files

## Table of Contents

- [competitive-intel — module synthesis](#competitive-intel-module-synthesis) — `99_competitive-intel-synthesis.md`
- [competitive-intel / 00_competitive-intel-triage.md](#competitive-intel-00-competitive-intel-triage-md) — `00_competitive-intel-triage.md`
- [competitive-intel / 01_peer-claim-extraction.md](#competitive-intel-01-peer-claim-extraction-md) — `01_peer-claim-extraction.md`
- [competitive-intel / 02_dimension-matrix.md](#competitive-intel-02-dimension-matrix-md) — `02_dimension-matrix.md`
- [competitive-intel / 03_readthrough-to-subject.md](#competitive-intel-03-readthrough-to-subject-md) — `03_readthrough-to-subject.md`
- [competitive-intel / 04_narrative-triangulation.md](#competitive-intel-04-narrative-triangulation-md) — `04_narrative-triangulation.md`


---

## competitive-intel — module synthesis

_Source: `99_competitive-intel-synthesis.md`_

# Competitive-Intel Module — NXRT (Synthesis)

## Abstract

The frozen evidence holds an anchored five-company peer set but no competitor calls or permitted broker transcript-proxies, so it does not contain a real reporting-peer benchmark. [Competitive-Intel Data Triage — NXRT, §§1–5] The net read-through for NXRT’s FY2026 annual print is Not assessable, with no weight or direction-confidence band to assign. NXRT’s own demand, pricing, cost, margin, and guidance narrative is Not testable against peers rather than corroborated or contradicted. Reporting peers speak to none of NXRT’s sole U.S. residential multifamily segment, leaving the full business uncovered. [Segment Map — NXRT, §§1–2] Verdict: this module supplies a decision-useful coverage warning, but no peer evidence that should move the master beat/miss or candor view.

## 1. Verdict Block

- **Net read-through direction:** **Not assessable** — the subject has a sourced FY2026 annual GAAP-EPS bar, but the frozen corpus contains no already-reported peer call from which to infer a direction. Operational direction is also **Not assessable**. [Peer Read-Through — NXRT, §§1–4; Guidance & Consensus — NXRT, §§3, 7]
- **Read-through weight:** **Not assessable** — zero eligible peers means there is no read to weight. [Peer Read-Through — NXRT, §§0–4]
- **Read-through direction confidence:** **Not assessable** — no §10 probability band is assigned because no direction exists. [Peer Read-Through — NXRT, §§2–4]
- **Narrative triangulation verdict:** **Not testable** — no peer statement can corroborate or contradict NXRT’s narrative. [Narrative Triangulation — NXRT vs Peers, §§1–5]
- **Peer-coverage of subject /100:** **0/100** — no eligible peer speaks to any part of the sole reportable segment. [Competitive-Intel Data Triage — NXRT, §2; Segment Map — NXRT, §§1–2]
- **Benchmark data-sufficiency /100:** **0/100** — the no-usable-call floor binds. [Competitive-Intel Data Triage — NXRT, §§3–5]
- **Dispersion:** **Not assessable** — zero eligible peer companies. [Peer Dimension Matrix — NXRT, §§1–2]
- **Single most important peer signal:** None; the decision-relevant fact is the absence of any admissible peer management signal in the frozen corpus. [Peer Read-Through — NXRT, §§1–4]
- **Biggest contradiction or corroboration of the subject’s narrative:** None testable; the missing calls are a coverage gap, not adverse evidence about NXRT or a named peer. [Narrative Triangulation — NXRT vs Peers, §§2–5]

## 1B. Score Builds (reproducible — CLAUDE.md §12)

Neither score is inverted; higher means broader coverage or better benchmark sufficiency.

### Peer-coverage of subject /100

- **Subject exposure denominator:** The deterministic CIQ sidecar reports `[12 months Dec-31-2025] REIT - Residential 252 (100%) of Total 252` with `status: present` and `source_ref: CIQ Financials→Segments (Revenues, latest annual column)`. The Q3 filing independently identifies NXRT as one operating and reportable segment. [Capital IQ Financials workbook, Segments sheet, FY2025 revenue; Q3 2026 Form 10-Q, Note 11; Segment Map — NXRT, §§1–2]
- **Read-through-eligible, scope-overlapping peer companies:** 0. The five named candidates—MAA, IRT, CPT, EQR, and ESS—have no admissible call in this generation. [Competitive-Intel Data Triage — NXRT, §1; Competitive Map — NXRT, §2]
- **Covered segments/geographies and weights:** None = **0%**.
- **Uncovered exposure:** REIT — Residential / U.S. residential multifamily = **100%**.
- **Build:** `round(covered_exposure_pct) = round(0%) = 0/100`.

### Benchmark data-sufficiency /100

| Component | Build | Points |
|---|---|---:|
| Reporting-peer breadth | N = 0 distinct eligible companies | 0/40 |
| Exposure coverage | `round(0% × 0.30)` | 0/30 |
| Source quality | No eligible verbatim transcript and no broker transcript-proxy | 0/20 |
| Peer-set provenance | Peer set inherited from `business-model/08_competitive-map.md` | 10/10 |
| **Pre-floor sum** | `0 + 0 + 0 + 10` | **10/100** |
| **No-usable-call floor** | The pool holds neither a usable call nor a permitted broker paraphrase, so the whole score is floored to 0 | **0/100** |

The provenance points show that the candidate peer list was independently established; they do not create a benchmark when none of those peers has an admitted call. [Competitive-Intel Data Triage — NXRT, §§1, 3–5]

**Frozen-evidence reading check:** All 30 extract owners with a check—10 source extracts and 20 workbook sheets—carry literal `warnings: []`. The check’s literal scope is `repeated monetary separator patterns only; not semantic verification`, and its coordinates are `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The generation corpus contains no `EXTRACTOR ANNOTATION [` label. Therefore there is no warning token, source/extract reference, or LF-line/column span to carry forward, and no material amount in this synthesis is warning-affected; an empty limited-scope check is not independent proof of numerical accuracy. [Generation manifest, generation `ac2391da955c69f45294be9cc8a7ca3cc48cc748cb1fcc19a21e9ba8c153bffd`, all source/sheet `numeric_reading_check` entries; generation corpus, labelled extractor annotations]

## 1A. Module Disconfirmation (CLAUDE.md §8)

- **Strongest bear read-through:** Not assessable — no eligible peer supplied a demand, rent, occupancy, expense, NOI, or guidance signal. [Peer Dimension Matrix — NXRT, §§1–2]
- **Strongest bull read-through:** Not assessable for the same reason. [Peer Dimension Matrix — NXRT, §§1–2]
- **Single killer contradiction:** None material; the narrative is Not testable, not corroborated. [Narrative Triangulation — NXRT vs Peers, §§2–5]
- **Disconfirming evidence already visible:** None from peer calls because no peer call is admitted. NXRT’s own reported operating deterioration remains subject evidence and must not be relabelled as peer corroboration. [Narrative Triangulation — NXRT vs Peers, §4]
- **What data would change this conclusion:** No subject line-item confirm/falsify boundary exists to carry up: specialist `03` explicitly produced no peer-derived row or boundary. First admit a named peer’s comparable-period call with its native period, calendar window, reporting basis, geography, and product scope; only then can a boundary be set against NXRT’s FY2026 annual actual and FY2025 annual comparable on the same basis. [Peer Read-Through — NXRT, §§2, 5–6]
- **What would force a downgrade / rejection:** The module already contributes no direction. Reject any claimed peer contribution while calls remain absent; if a future call covers a mismatched window or non-overlapping scope, withdraw that signal rather than let it speak for NXRT’s annual U.S. multifamily result. [Competitive-Intelligence Module Rules, G1–G3 and Timing Rule; Peer Read-Through — NXRT, §5]

## 2. Specialist Roll-Up

| Specialist | Verdict Line | Biggest Finding |
|---|---|---|
| competitive-intel-triage | **Insufficient.** | The exact frozen corpus has zero usable peer calls or broker transcript-proxies; reporting-peer coverage is 0% of NXRT’s sole segment. [Competitive-Intel Data Triage — NXRT, §§1–5] |
| peer-claim-extraction | **Insufficient — no usable competitor call in the pool.** | The generation has 12 source rows, zero `external: true` rows, and no peer management claim that is proven from this corpus. [Peer Claim Extraction — NXRT, Verdict and Extraction Notes] |
| peer-dimension-matrix | **Empty matrix; consensus and dispersion Not assessable.** | No matched-window, scope-overlapping cohort exists, so every fixed dimension is Not assessable. [Peer Dimension Matrix — NXRT, §§1–3] |
| peer-readthrough-to-subject | **Not assessable — no already-reported peer with overlapping scope.** | The sourced annual bar cannot be informed by peer evidence; no direction, weight, probability band, or line-item falsifier can be assigned. [Peer Read-Through — NXRT, §§2–6] |
| peer-narrative-triangulation | **Not testable.** | No peer contradiction or corroboration exists; absence of peer evidence is a corpus-coverage gap, not a candor finding. [Narrative Triangulation — NXRT vs Peers, §§2–5] |

## 3. Reconciliation

No material disagreements. Triage found zero eligible calls; extraction therefore produced no peer claims; the matrix had no cohort or dispersion; read-through had no direction; and triangulation had no peer cross-check. NXRT’s own Q3 operating deterioration appears in `04`, but it does not conflict with the empty peer read: it remains evidence about NXRT, not peer evidence and not a peer-derived forecast. [Competitive-Intel Data Triage — NXRT, §5; Peer Dimension Matrix — NXRT, §3; Narrative Triangulation — NXRT vs Peers, §§1, 4]

**Five-guardrail and claim-fidelity pass:** G1 has no peer calendar window to align; G2 leaves the read-through as absent rather than hardening an unsupported inference into a fact about NXRT; G3 records 0% scope coverage; G4 makes no cross-peer absolute or FX comparison; and G5 carries no analyst assertion because there is no call or broker paraphrase. The absence of evidence remains qualified as a corpus-coverage gap at every layer. [Competitive-Intel Data Triage — NXRT, §§1–5; Peer Claim Extraction — NXRT, Analyst Assertions Stripped and Extraction Notes]

## 4. Score Cap Application

| Cap Trigger | Applied? (Y/N) | Affected | Final Cap |
|---|---|---|---|
| No peer transcripts | Y | read-through | **Not assessable** |
| Only one peer | N — zero peers | weight | Not applicable; overall weight is **Not assessable** |
| No peer reported the window | Y | current read-through | **Not assessable** |
| Exposure uncovered (by coverage band) | Y — 0% covered | net weight | **Low ceiling** under the `<30%` band; no weight is assigned because no read-through exists |
| Peer set self-selected | N | net weight | No cap; the peer set came from `competitive-map` |
| Broker-paraphrase only | N — no broker proxy | tone | Not applicable; tone is **Not assessable** under the no-call cap |

The binding outcome is **Not assessable** for direction, weight, direction confidence, current-window read-through, dispersion, and triangulation. The deterministic Low exposure ceiling does not convert an absent read into a Low-weight read. [Competitive-Intel Data Triage — NXRT, §4; Competitive-Intelligence Module Rules, Score Caps]

## 5. Note To The Final Synthesizer

- Do not move the beat/miss or scenario view from this module: net direction is **Not assessable**, weight is **Not assessable**, and direction confidence is **Not assessable**. There is no peer signal to carry. [Peer Read-Through — NXRT, §§2–4]
- No peer-derived line-item falsifier or downgrade boundary exists. Do not invent one. A comparable-period peer call must first establish a matched signal before it can be tested against NXRT’s FY2026 annual actual and FY2025 annual comparable. [Peer Read-Through — NXRT, §5]
- NXRT’s narrative is **Not testable** against peers. Route no peer-based contradiction into §8 or the governance/candor read; missing peer calls are not adverse evidence about management. [Narrative Triangulation — NXRT vs Peers, §§4–5]
- The coverage gap is the entire business: reporting peers cannot speak to 100% of NXRT’s sole U.S. residential multifamily segment in this frozen generation. [Competitive-Intel Data Triage — NXRT, §2; Segment Map — NXRT, §§1–2]
- The no-call and no-comparable-window caps bind the module to Not assessable. The 0% coverage band would cap any otherwise valid weight at Low, but no valid read exists to cap. [Competitive-Intel Data Triage — NXRT, §4]

## 6. Simple Summary

- **Are there real peer calls to benchmark against?** No. The frozen NXRT corpus has no competitor call or permitted broker transcript-proxy. [Competitive-Intel Data Triage — NXRT, §1]
- **What do the already-reported peers imply for the next print?** Nothing assessable; there are no admitted already-reported peers, so no direction, weight, or probability band is assigned. [Peer Read-Through — NXRT, §§1–4]
- **Does NXRT’s story hold up against peers?** Not testable. No corroboration or contradiction can be proved. [Narrative Triangulation — NXRT vs Peers, §5]
- **What is the benchmark blind to?** All of NXRT’s sole U.S. residential multifamily segment. [Segment Map — NXRT, §§1–2; Competitive-Intel Data Triage — NXRT, §2]
- **Is this useful to the master beat/miss setup?** Only as a warning not to claim a peer read-through; it supplies no positive or negative earnings signal. [Peer Read-Through — NXRT, §4]
- **What evidence would make it useful?** Route comparable-period calls for MAA, IRT, CPT, EQR, or ESS into `data/NXRT/external/**` before a future frozen generation. [Competitive-Intel Data Triage — NXRT, §5]



---

## competitive-intel / 00_competitive-intel-triage.md

_Source: `00_competitive-intel-triage.md`_

# Competitive-Intel Data Triage — NXRT

## 0. Subject's Next Filing (the read-through target)

*"NXRT files next: FY2026 annual results / Form 10-K, annual (12-month) basis, covering ~1 January–31 December 2026; the Capital IQ Estimates workbook gives an estimated earnings-release date of 23 February 2027, while a Form 10-K filing date is not stated in the frozen evidence."* The current filing is a Q3 2026 Form 10-Q for the quarter ended 30 September 2026, so it is not a Q4 standalone 10-Q precedent. [Capital IQ Estimates Report, Consensus sheet, FY2026 estimated earnings-release date; NXRT Q3 2026 Form 10-Q, cover; Guidance & Consensus — NXRT, §1A]

The exact frozen-generation manifest was reviewed before this triage. Its `numeric_reading_check` has `warnings: []` for every source and workbook sheet, including the Q3 2026 Form 10-Q, the Capital IQ Competitors export, and the Estimates Report `Consensus` sheet; the corpus has no labelled extractor annotations. The check's literal scope is `repeated monetary separator patterns only; not semantic verification`, so the absence of a warning is not independent verification. No amount used in this triage is warning-affected, and no original-source recheck is currently required. [Generation manifest, generation `ac2391da955c69f45294be9cc8a7ca3cc48cc748cb1fcc19a21e9ba8c153bffd`, source/sheet `numeric_reading_check`; generation corpus, labelled extractor annotations]

## 1. Peer Transcript Inventory & Reporting Calendar

The frozen subject snapshot contains no `external/**` source and no manifest row marked `external`; consequently, it contains no auditable competitor transcript or permitted broker transcript-proxy. There are no peer-calendar rows and no Timing-Rule states to assign. [Generation manifest, source inventory; Earnings Data Triage — NXRT, §1]

| Peer | Ticker / venue | Std / currency / FY-end | Language | Most-recent call (native label) | Normalised window | Interim basis | Timing vs subject window | Scope overlap | Source (path) |
|---|---|---|---|---|---|---|---|---|---|
| No competitor call present in the frozen subject corpus | — | — | — | — | — | — | Not assessable — no call to date-gate | Not assessable | No `data/NXRT/external/**` document in the generation manifest |

No-transcript coverage gaps: Mid-America Apartment Communities (NYSE: MAA), Independence Realty Trust (NYSE: IRT), Camden Property Trust (NYSE: CPT), Equity Residential (NYSE: EQR), and Essex Property Trust (NYSE: ESS) are the upstream named public peer set, but none has a call in this frozen NXRT snapshot. No private competitor was named in the upstream peer map. [Competitive Map — NXRT, §2]

## 2. Coverage of the Subject's Exposure

Reporting peers cover **0%** of NXRT's reported revenue and segment exposure: NXRT is a single U.S. residential multifamily REIT segment, which represents 100% of FY2025 revenue in the available segment read. With no eligible peer transcript, the entire U.S. value-add multifamily portfolio is uncovered for a current-window peer read-through. The named public peer set establishes potential category overlap, not reporting-peer coverage. [Segment Map — NXRT, §§1–2; Competitive Map — NXRT, §2]

## 3. Usability Check

| Requirement | Available? (Y/N) | Detail |
|---|---|---|
| ≥1 usable competitor call (verbatim transcript OR permitted broker paraphrase, G5) | N | No external document or peer transcript is in the exact frozen subject corpus. [Generation manifest, source inventory] |
| ≥2 distinct peer companies with verbatim transcripts (dispersion possible) | N | Zero distinct reporting peers; dispersion is Not assessable. [Generation manifest, source inventory] |
| ≥1 peer reported the comparable window (read-through possible) | N | No peer call can be matched to the FY2026 annual window. |
| Peer set anchored by competitive-map | Y | The upstream map names MAA, IRT, CPT, EQR, and ESS from the CIQ recently disclosed competitors view. [Competitive Map — NXRT, §2] |
| Subject's next-filing basis known | Y | FY2026 annual / Form 10-K, 12-month basis; the supplied estimated release date is 23 February 2027. [Capital IQ Estimates Report, Consensus sheet; Guidance & Consensus — NXRT, §1A] |
| Subject segment-map available (for scope-matching) | Y | NXRT has one residential REIT segment. [Segment Map — NXRT, §§1–2] |

## 4. Caps That Will Bind

| Trigger | Applies? (Y/N) | Cap |
|---|---|---|
| No usable call at all — no verbatim transcript AND no permitted broker paraphrase (G5) | Y | Insufficient — read-through/triangulation Not assessable. (A broker-paraphrase-only pool is Partial, NOT this row — consistent with the sufficiency rule.) |
| Only one peer transcript | N | Not applicable: zero peer transcripts. |
| No peer reported the comparable window | Y | Current-window read-through Not assessable. |
| Dominant subject exposure uncovered by any peer | Y | The full 100% residential REIT exposure is uncovered; its read-through is Not assessable and no net read-through weight can be assigned. [Segment Map — NXRT, §§1–2] |
| Peer set self-selected (no competitive-map) | N | The upstream competitive map anchors the peer set. [Competitive Map — NXRT, §2] |
| Broker-paraphrase only (no verbatim) | N | No broker paraphrase is present. |

## 5. Sufficiency Verdict

- **Verdict:** Insufficient
- **Reason:** The peer set is anchored, but the exact frozen NXRT evidence corpus contains zero usable competitor calls or permitted broker paraphrases, so no peer can be window-matched to NXRT's FY2026 annual results.
- **Coverage of subject:** 0% of the single residential REIT segment has a reporting-peer vantage; the uncovered exposure is the entire U.S. value-add multifamily portfolio.
- **Active caps:**
  - Read-through and narrative triangulation are Not assessable.
  - Dispersion is Not assessable.
  - The FY2026 current-window read-through is Not assessable.
  - No net peer-read-through weight can be assigned because the reporting-peer coverage is 0%.
- **Critical gaps:**
  - No competitor transcript or permitted broker paraphrase was routed into `data/NXRT/external/**` before the frozen generation.
  - The named public peers MAA, IRT, CPT, EQR, and ESS have no transcript in this subject snapshot; they would need to be placed in NXRT's external area for a future auditable benchmark.
  - The estimated earnings-release date is available, but the exact Form 10-K filing date is not stated in the frozen evidence; this does not change the known annual reporting basis.



---

## competitive-intel / 01_peer-claim-extraction.md

_Source: `01_peer-claim-extraction.md`_

# Peer Claim Extraction — NXRT

**Verdict: Insufficient — no usable competitor call in the pool.** The exact frozen NXRT generation has 12 source rows, zero `external: true` rows, and no `data/NXRT/external/**` document. It therefore contains neither a verbatim peer earnings-call transcript nor a permitted broker call-summary proxy. Peer operating figures, management commentary, timing and risks are not proven from this corpus. [Generation manifest, generation `ac2391da955c69f45294be9cc8a7ca3cc48cc748cb1fcc19a21e9ba8c153bffd`, source inventory]

## Peer Set

- Mid-America Apartment Communities, Inc. (NYSE: MAA) — native call label: not available in the frozen NXRT corpus; normalised window: not assessable; interim basis: not assessable; timing state: coverage gap, not a Timing-Rule state, because no usable call exists. [Competitive-Intel Data Triage — NXRT, §1]
- Independence Realty Trust, Inc. (NYSE: IRT) — native call label: not available in the frozen NXRT corpus; normalised window: not assessable; interim basis: not assessable; timing state: coverage gap, not a Timing-Rule state, because no usable call exists. [Competitive-Intel Data Triage — NXRT, §1]
- Camden Property Trust (NYSE: CPT) — native call label: not available in the frozen NXRT corpus; normalised window: not assessable; interim basis: not assessable; timing state: coverage gap, not a Timing-Rule state, because no usable call exists. [Competitive-Intel Data Triage — NXRT, §1]
- Equity Residential (NYSE: EQR) — native call label: not available in the frozen NXRT corpus; normalised window: not assessable; interim basis: not assessable; timing state: coverage gap, not a Timing-Rule state, because no usable call exists. [Competitive-Intel Data Triage — NXRT, §1]
- Essex Property Trust, Inc. (NYSE: ESS) — native call label: not available in the frozen NXRT corpus; normalised window: not assessable; interim basis: not assessable; timing state: coverage gap, not a Timing-Rule state, because no usable call exists. [Competitive-Intel Data Triage — NXRT, §1]

The peer set comes from the upstream competitive map's CIQ recently disclosed competitors view. It is not evidence that any peer's current call is in this run's corpus. [Competitive Map — NXRT, §2]

## Per-Peer Claim Blocks

### Mid-America Apartment Communities, Inc. — no usable call in the frozen corpus (window not assessable, basis not assessable)

- Language: not assessable — no call. Currency: not assessable — no call. Timing vs subject window: coverage gap — no call to date-gate.

| Dimension | What management said (tight quote / paraphrase) | Scope (geo / segment / tier) | Number (currency, period) | Citation |
|---|---|---|---|---|
| Demand | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Pricing / ASP | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Volume / units | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Input costs | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Margin trajectory | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Channel / inventory | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capacity / capex | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Market-share claim | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Guidance direction | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capital return | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Biggest risk named | Not addressed — no usable MAA call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |

### Independence Realty Trust, Inc. — no usable call in the frozen corpus (window not assessable, basis not assessable)

- Language: not assessable — no call. Currency: not assessable — no call. Timing vs subject window: coverage gap — no call to date-gate.

| Dimension | What management said (tight quote / paraphrase) | Scope (geo / segment / tier) | Number (currency, period) | Citation |
|---|---|---|---|---|
| Demand | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Pricing / ASP | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Volume / units | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Input costs | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Margin trajectory | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Channel / inventory | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capacity / capex | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Market-share claim | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Guidance direction | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capital return | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Biggest risk named | Not addressed — no usable IRT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |

### Camden Property Trust — no usable call in the frozen corpus (window not assessable, basis not assessable)

- Language: not assessable — no call. Currency: not assessable — no call. Timing vs subject window: coverage gap — no call to date-gate.

| Dimension | What management said (tight quote / paraphrase) | Scope (geo / segment / tier) | Number (currency, period) | Citation |
|---|---|---|---|---|
| Demand | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Pricing / ASP | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Volume / units | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Input costs | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Margin trajectory | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Channel / inventory | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capacity / capex | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Market-share claim | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Guidance direction | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capital return | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Biggest risk named | Not addressed — no usable CPT call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |

### Equity Residential — no usable call in the frozen corpus (window not assessable, basis not assessable)

- Language: not assessable — no call. Currency: not assessable — no call. Timing vs subject window: coverage gap — no call to date-gate.

| Dimension | What management said (tight quote / paraphrase) | Scope (geo / segment / tier) | Number (currency, period) | Citation |
|---|---|---|---|---|
| Demand | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Pricing / ASP | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Volume / units | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Input costs | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Margin trajectory | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Channel / inventory | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capacity / capex | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Market-share claim | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Guidance direction | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capital return | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Biggest risk named | Not addressed — no usable EQR call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |

### Essex Property Trust, Inc. — no usable call in the frozen corpus (window not assessable, basis not assessable)

- Language: not assessable — no call. Currency: not assessable — no call. Timing vs subject window: coverage gap — no call to date-gate.

| Dimension | What management said (tight quote / paraphrase) | Scope (geo / segment / tier) | Number (currency, period) | Citation |
|---|---|---|---|---|
| Demand | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Pricing / ASP | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Volume / units | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Input costs | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Margin trajectory | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Channel / inventory | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capacity / capex | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Market-share claim | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Guidance direction | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Capital return | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |
| Biggest risk named | Not addressed — no usable ESS call or permitted broker paraphrase in the frozen NXRT corpus. | Not assessable | Not proven from available data | [Generation manifest, source inventory] |

## Analyst Assertions Stripped (G5)

None. The exact frozen corpus contains no peer transcript or broker call-summary proxy, so there are no analyst questions or assertions to exclude. [Generation manifest, source inventory]

## Extraction Notes

- No peer transcript or peer-results release exists under the injected `data/NXRT/external/**` capability. Therefore no peer-reported figure can be anchored to a release and no management commentary can be extracted. The current-window read-through, narrative triangulation and peer dispersion are Not assessable; reporting-peer coverage is 0% of NXRT's single U.S. residential REIT segment. [Competitive-Intel Data Triage — NXRT, §§1–5; Segment Map — NXRT, §§1–2]
- The absence is a coverage gap, not an extraction failure: the manifest has zero failed source rows. No non-English peer transcript requires translation because no peer transcript is admitted. [Generation manifest, source inventory]
- The manifest's `numeric_reading_check` reports literal `warnings: []` for every admitted source and workbook sheet. Its literal scope is `repeated monetary separator patterns only; not semantic verification`; its coordinates, if warnings had existed, would be `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The generation corpus contains no labelled extractor annotation. No amount in this report is warning-affected; absence of a warning is not independent verification. [Generation manifest, source/sheet `numeric_reading_check`; generation corpus, labelled extractor annotations]
- `relationships.json` is a Tier-5 vendor relationship graph for recently disclosed suppliers and creditors only, not a peer-call source. Its scope notes say `Recently disclosed suppliers only (within the last two years)` and `Include Suppliers for:Current subsidiaries`; it provides no peer transcript or management claim for this task. [Generation `relationships.json`, scope notes]
- Required future evidence: route each named peer's verbatim earnings call, or a permitted broker call-summary proxy, into NXRT's `external/` area before the next frozen generation. A sibling-pool call would not be auditable evidence in this run. [Competitive-Intel Data Triage — NXRT, §5; Competitive-Intelligence Module Rules, “Where the peer transcripts come from”]



---

## competitive-intel / 02_dimension-matrix.md

_Source: `02_dimension-matrix.md`_

# Peer Dimension Matrix — NXRT

## 1. The Matrix (peer × dimension)

**Empty matrix — zero eligible peers.** The exact frozen NXRT corpus contains no competitor earnings-call transcript and no permitted broker call-summary proxy. Accordingly, there is no eligible peer column or claim cell to show; the named public apartment-REIT set is a coverage gap, not an evidence-bearing peer cohort. [Competitive-Intel Data Triage — NXRT, §§1, 5; Peer Claim Extraction — NXRT, Verdict and Peer Set]

Every fixed benchmark dimension is **Not assessable** because the eligible-peer count is zero: Demand; Pricing / ASP; Volume / units; Input costs; Margin trajectory; Channel / inventory; Capacity / capex; Market-share claim; Guidance direction; Capital return; and Biggest risk named. No peer management signal, numerical figure, calendar window, scope tag, quote, or management-named risk is proven from this frozen corpus. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks and Extraction Notes]

## 2. Consensus & Dispersion (per dimension)

No matched window/scope cohort exists. A candidate peer named in the competitive map cannot form a cohort without an admissible call in `data/NXRT/external/**`; hence no consensus is inferred by pooling named companies or by using their unsupported current-period information.

- **Demand:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Pricing / ASP:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Volume / units:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Input costs:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Margin trajectory:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Channel / inventory:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Capacity / capex:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Market-share claim:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Guidance direction:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Capital return:** Consensus — Not assessable: zero peers in every window/scope cohort. Outlier — Not assessable. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks]
- **Biggest risk named:** Not assessable: zero peers supplied an admissible management-named risk. No disconfirming peer signal can be carried to the read-through or disconfirmation register. [Peer Claim Extraction — NXRT, Per-Peer Claim Blocks and Extraction Notes]

## 3. Alignment & Scope Notes

- **G1 — calendar alignment:** No peer call has a native period, interim basis, or normalised calendar window in the frozen corpus. NXRT's next filing is FY2026 annual / Form 10-K, covering roughly 1 January–31 December 2026; no peer statement can be aligned to it. [Competitive-Intel Data Triage — NXRT, §§0–1]
- **G3 — scope coverage:** Reporting-peer coverage is **0%** of NXRT's exposure. NXRT is a single U.S. residential multifamily REIT segment, representing 100% of FY2025 revenue in the available segment read, so the whole portfolio is uncovered rather than merely a sub-segment. [Competitive-Intel Data Triage — NXRT, §2; Segment Map — NXRT, §§1–2]
- **Named but non-reporting candidates:** MAA, IRT, CPT, EQR and ESS are the upstream named public peer set, but none has an auditable call in this generation. They are not peer columns and are not counted in a consensus or dispersion result. [Competitive-Intel Data Triage — NXRT, §1; Competitive Map — NXRT, §2]
- **Resulting cap:** Current-window read-through, narrative triangulation, and dispersion are Not assessable; no net read-through weight can be assigned. This is a corpus-coverage limitation, not an adverse finding about any named peer or NXRT. [Competitive-Intel Data Triage — NXRT, §§4–5]
- **Needed evidence:** Route each named peer's verbatim earnings call, or a permitted broker call-summary proxy, into NXRT's `external/` area before a future frozen generation; a sibling-pool call is not auditable evidence for this run. [Competitive-Intel Data Triage — NXRT, §5; Competitive-Intelligence Module Rules, “Where the peer transcripts come from”]
- **Frozen-evidence reading checks:** The manifest's `numeric_reading_check` gives literal `warnings: []` for all admitted sources and workbook sheets. Its literal scope is `repeated monetary separator patterns only; not semantic verification`; coordinates, if warnings existed, would be `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. The corpus has no labelled extractor annotation. Therefore there is no warning token, source/extract reference, or LF-line/Unicode-column span to carry forward, and no matrix amount is warning-affected. The limited check's absence of warnings is not independent numerical verification. [Generation manifest, source/sheet `numeric_reading_check`; generation corpus, labelled extractor annotations]



---

## competitive-intel / 03_readthrough-to-subject.md

_Source: `03_readthrough-to-subject.md`_

# Peer Read-Through — NXRT

## 0. Peer Set & Reporting Calendar

*"NXRT files next: FY2026 annual results / Form 10-K, annual (12-month) basis, covering ~1 January–31 December 2026."* Capital IQ gives an estimated earnings-release date of 23 February 2027; the frozen evidence does not state the Form 10-K filing date. [Guidance & Consensus — NXRT, §1A]

| Peer | Ticker / venue | Std / currency | Most-recent call (native label) | Normalised window | Interim basis | Timing vs subject window | Scope overlap with subject | Source |
|---|---|---|---|---|---|---|---|---|
| Mid-America Apartment Communities | NYSE: MAA | Not assessable — no call | Not available in frozen corpus | Not assessable | Not assessable | Coverage gap — no auditable call; not a Timing-Rule state | Not assessable from a call | [Competitive-Intel Data Triage — NXRT, §1] |
| Independence Realty Trust | NYSE: IRT | Not assessable — no call | Not available in frozen corpus | Not assessable | Not assessable | Coverage gap — no auditable call; not a Timing-Rule state | Not assessable from a call | [Competitive-Intel Data Triage — NXRT, §1] |
| Camden Property Trust | NYSE: CPT | Not assessable — no call | Not available in frozen corpus | Not assessable | Not assessable | Coverage gap — no auditable call; not a Timing-Rule state | Not assessable from a call | [Competitive-Intel Data Triage — NXRT, §1] |
| Equity Residential | NYSE: EQR | Not assessable — no call | Not available in frozen corpus | Not assessable | Not assessable | Coverage gap — no auditable call; not a Timing-Rule state | Not assessable from a call | [Competitive-Intel Data Triage — NXRT, §1] |
| Essex Property Trust | NYSE: ESS | Not assessable — no call | Not available in frozen corpus | Not assessable | Not assessable | Coverage gap — no auditable call; not a Timing-Rule state | Not assessable from a call | [Competitive-Intel Data Triage — NXRT, §1] |

There are no read-through-eligible peers and no context-only peers. The five named companies are coverage gaps because the exact frozen subject corpus contains neither a verbatim competitor call nor a permitted broker call-summary proxy. [Generation manifest, source inventory; Competitive Map — NXRT, §2]

**Coverage of the subject's exposure:** reporting peers span **0%** of NXRT's exposure. NXRT's sole reportable segment is U.S. residential multifamily and represents 100% of the available FY2025 revenue read; the entire segment is therefore uncovered. A current-window read-through is not assessable. [Segment Map — NXRT, §§1–2; Competitive-Intel Data Triage — NXRT, §2]

## 1. Peer Management Signals (already-reported peers only)

No management-signal rows are available. The frozen generation has 12 source rows and zero `external: true` rows; there is no document under `data/NXRT/external/**` from which to establish peer management commentary, a reported figure, a calendar window, or a management-named risk. [Generation manifest, source inventory; Peer Dimension Matrix — NXRT, §§1–2]

There are no scope-mismatched signals to set aside. The limitation is absence of admissible calls, not a comparison of mismatched scopes.

## 2. Read-Through to NXRT

*Every row below is inference from peer read-through — NOT a filing fact about NXRT (§6 Level 1, Guardrail G2).*

No rows can be drawn. With zero already-reported peer calls, there is no peer evidence, transmission mechanism, directional confidence, read-through weight, or peer-derived testable confirm/falsify boundary. Assigning any of these would be unsupported inference. [Peer Claim Extraction — NXRT, Verdict; Peer Dimension Matrix — NXRT, §§1–3]

## 3. Cross-Sectional Dispersion

**Not assessable — fewer than two already-reported peers.** The eligible-peer count is zero, so no dimension has a peer consensus, named outlier, quote, or number. [Peer Dimension Matrix — NXRT, §2]

## 4. Net Read-Through Verdict

**Not assessable — no already-reported peer with overlapping scope.** Earnings work records a formal annual GAAP-EPS bar, but it cannot be informed by peer evidence in this generation; its Core-FFO comparison is separately not proven because the vendor's Adjusted-FFO definition is not bridged to NXRT's Core FFO. [Guidance & Consensus — NXRT, §§3, 7; Beat / Miss Setup — NXRT, §§1, 4]

The most important absent input is a competitor's comparable-period management call; there is no peer operational signal to weigh. Routing one or more named peers' calls into `data/NXRT/external/**` before a new frozen generation would permit date-gating and scope matching; it could establish or overturn an operational direction, but no such direction is supportable now. [Competitive-Intel Data Triage — NXRT, §§1, 5]

This is inference feeding the beat/miss setup and the candor cross-check — it does not set a rating (G2).

## 5. What Would Change This

There is no material peer read-through to restate or score against NXRT's annual print. A properly admitted, comparable-period peer call would first need a stated native period, calendar window, interim basis, geography and product scope. Only then could a peer-derived condition be tested against NXRT's FY2026 annual line item and FY2025 annual comparable on the same annual basis. [Competitive-Intelligence Module Rules, G1–G3 and Timing Rule]

## 6. Data Gaps & Caps

- **No usable call:** MAA, IRT, CPT, EQR and ESS have no verbatim transcript or permitted broker paraphrase in this frozen subject corpus. The module's no-usable-call cap binds: current-window read-through and dispersion are not assessable. [Competitive-Intel Data Triage — NXRT, §§1, 4–5]
- **No reporting-peer coverage:** no peer covers the FY2026 annual window, and 100% of NXRT's single residential-REIT exposure lacks a reporting-peer vantage. No net read-through weight can be assigned. [Competitive-Intel Data Triage — NXRT, §§2, 4]
- **Required next evidence:** route a named peer's verbatim call, or a permitted broker call-summary proxy, into `data/NXRT/external/**` before the next frozen generation. A call held only in a sibling peer pool is not auditable evidence for this run. [Competitive-Intel Data Triage — NXRT, §5; Competitive-Intelligence Module Rules, “Where the peer transcripts come from”]
- **Extractor checks:** the exact generation manifest's source and workbook-sheet `numeric_reading_check` entries have literal `warnings: []`; the corpus has no labelled extractor annotation. The check's literal scope is `repeated monetary separator patterns only; not semantic verification`, and its coordinates, if a warning existed, would be `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. Thus there is no warning token, source/extract reference, or LF-line/column span to carry forward, and no amount used here is warning-affected. Absence of a warning is not independent numerical verification. [Generation manifest, all 12 source rows / all workbook sheets, `numeric_reading_check`; generation corpus, labelled extractor annotations]



---

## competitive-intel / 04_narrative-triangulation.md

_Source: `04_narrative-triangulation.md`_

# Narrative Triangulation — NXRT vs Peers

The cross-examination is **Not testable** in this frozen generation. The required peer matrix is empty: the subject snapshot contains no `data/NXRT/external/**` document, no verbatim competitor call, and no permitted broker call-summary proxy. Thus, no peer statement can be matched to NXRT's Q3 2026 operating period or FY2026 outlook. The named peer set is a coverage gap, not evidence about a peer. [Competitive-Intel Data Triage — NXRT, §§1–5; Peer Dimension Matrix — NXRT, §§1–3]

**Frozen-evidence check.** The manifest records the literal `warnings: []` for the Q3 2026 Form 10-Q and Q3 2026 earnings-call source rows; the corpus has no labelled extractor annotation. The check covers only `repeated monetary separator patterns only; not semantic verification`; its defined coordinates, if a warning existed, would be `literal LF lines and Unicode columns, 1-based; start inclusive, end exclusive`. No amount below is warning-affected and no warning-driven source recheck is outstanding, but an empty limited-scope check is not independent numerical verification. [Generation manifest, generation `ac2391da955c69f45294be9cc8a7ca3cc48cc748cb1fcc19a21e9ba8c153bffd`, Q3 2026 Form 10-Q and Q3 earnings-call source rows, `numeric_reading_check`; generation corpus, labelled extractor annotations]

**Triage:** Every peer-sourced input is missing rather than warning-affected. The needed source check for a future run is to route each named peer's verbatim call, or a permitted broker call-summary proxy, into `data/NXRT/external/**` before the frozen generation; until then peer demand, pricing, cost, margin, share, and guidance claims are not proven from available data. [Competitive-Intel Data Triage — NXRT, §5]

## 1. Subject Claim vs Peer Picture (per dimension)

| Dimension | NXRT says | Peer picture (from `02`, same scope/window) | Agree / Contradict / Untestable | Note |
|---|---|---|---|---|
| Demand | Q3 same-store occupancy ended at 92.9%, down 70bp year on year. Management said the same-store portfolio was subsequently 94.6% leased and cited Q3 submarket absorption of 3,650 units against 3,234 deliveries; this is a forward indicator and market-data context, not a reported recovery. [NXRT Q3 2026 earnings call, prepared remarks, pp. 6–7; NXRT Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 28] | Not assessable: zero eligible peer claims. [Peer Dimension Matrix — NXRT, §§1–2] | Untestable | G1/G3 cannot be applied: the peer count is zero, so no shared geographic or calendar window exists. |
| Pricing / ASP | Same-store effective monthly rent was $1,487, down 0.7% year on year. September new-lease trade-outs were -6.0%, while Q3 concessions were $0.634m, up 74% year on year. [NXRT Q3 2026 earnings call, prepared remarks, pp. 6–7; NXRT Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, p. 28] | Not assessable: zero eligible peer pricing claims. [Peer Dimension Matrix — NXRT, §§1–2] | Untestable | The evidence establishes NXRT's own Q3 direction only; it does not establish the direction for named rivals or the wider market. |
| Market-share claim | NXRT does not disclose resident, unit, or revenue market share. Management cited 92.9% occupancy versus RealPage's 94.3% in its submarkets, a 140bp gap, but occupancy is not market share. [NXRT Q3 2026 earnings call, prepared remarks, p. 7] | Not assessable: no peer share claim or market-share bridge. [Peer Dimension Matrix — NXRT, §§1–2] | Untestable | The simultaneous-share-gain test cannot be run. There is neither an exhaustive market bridge nor any peer gain claim to test. |
| Margin trajectory | Q3 same-store NOI was $35.649m versus $38.819m, down 8.2%; its calculated same-store NOI margin was 57.5% versus 62.2% (-469bp). Core FFO was $0.52 per diluted share versus $0.70. [NXRT Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–29; NXRT Q3 2026 earnings call, prepared remarks, pp. 3–5] | Not assessable: zero eligible peer margin claims. [Peer Dimension Matrix — NXRT, §§1–2] | Untestable | No peer definition of NOI, property mix, or matched period is admitted to the corpus. |
| Input costs | Same-store expenses rose 11.2%, or $2.667m, while same-store revenue fell 0.7%. Management said repairs, utilities, real-estate taxes, and pulled-forward turnover/readiness work were important inputs; the tax comparison includes a stated prior-year refund and is not a normalised cost run rate. [NXRT Q3 2026 Form 10-Q, MD&A — Net Operating Income for Q3 Same Store and Non-Same Store Properties, pp. 27–29; NXRT Q3 2026 earnings call, prepared remarks, pp. 3–5] | Not assessable: zero eligible peer cost claims. [Peer Dimension Matrix — NXRT, §§1–2] | Untestable | A peer cost comparison would need the same property scope and reporting window. |
| Guidance direction | Management reduced FY2026 Core FFO guidance to $2.17–$2.27 per diluted share (midpoint $2.22) and guided same-store NOI to -5.1% to -3.6% (midpoint -4.3%). Q4 guidance assumes average financial occupancy of 92.8% and concessions of 1.9% of gross potential rent. [NXRT Q3 2026 earnings call, prepared remarks, pp. 5–7] | Not assessable: zero eligible peer guidance claims. [Peer Dimension Matrix — NXRT, §§1–2] | Untestable | No peer annual or quarterly guidance can be matched to NXRT's FY2026 annual reporting basis. |

## 2. Contradictions (named and sized — §3)

*A peer contradiction is a disconfirmation FLAG (§8), not a proven falsehood — it raises a question the subject's own disclosure must answer (G2).*

No contradiction is identified because there is no eligible peer fact, quote, number, scope tag, or reporting window against which NXRT's claims can be tested. Calling the named competitors' absence a contradiction, or treating published information outside this frozen corpus as a peer view, would breach the auditable-corpus rule. [Competitive-Intel Data Triage — NXRT, §§1, 5; Peer Claim Extraction — NXRT, Extraction Notes]

| # | Subject claim | Contradicting peer evidence | Gap / why incompatible | Severity (High/Med/Low) |
|---|---|---|---|---|
| — | None testable from the frozen corpus. | No admissible peer evidence. | No numerical incompatibility can be proved. | — |

## 3. Corroborations

None testable. No peer management statement is admitted to the frozen corpus, so no peer can corroborate — or raise confidence in — NXRT's claims on demand, pricing, costs, margins, market share, or guidance. [Peer Dimension Matrix — NXRT, §§1–2]

## 4. Routing (via the module synthesis → the master synthesizer)

- **Governance / candor read:** No peer-based candor input is routed. The absence of a peer transcript is a corpus-coverage gap, not adverse evidence about NXRT management or a named competitor. [Competitive-Intel Data Triage — NXRT, §§1, 5]
- **§8 disconfirmation:** No peer contradiction is routed as disconfirming evidence. The master synthesizer should retain NXRT's own reported operating deterioration as its own evidence, but it must not label it peer-corroborated or peer-contradicted. [NXRT Q3 2026 Form 10-Q, MD&A — Q3 Same Store Results, pp. 27–29; Peer Dimension Matrix — NXRT, §3]
- **Required evidence for a future route:** auditable peer calls or permitted broker transcript-proxies for MAA, IRT, CPT, EQR, and ESS, placed in NXRT's external area before freezing. [Competitive-Intel Data Triage — NXRT, §5]

## 5. Verdict

**Not testable.** The single most important finding is not a contradiction: the frozen NXRT corpus has zero eligible competitor transcripts or broker transcript-proxies, leaving 0% of NXRT's single residential-REIT exposure with a reporting-peer vantage. [Competitive-Intel Data Triage — NXRT, §§1–2, 5]
