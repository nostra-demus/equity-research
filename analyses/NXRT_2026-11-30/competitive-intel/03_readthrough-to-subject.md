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
