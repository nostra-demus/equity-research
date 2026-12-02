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
