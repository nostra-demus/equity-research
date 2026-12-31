# Catalyst Module — Operating Rules

This file defines the operating rules specific to the **catalyst module** of the equity research system.

The repo root `CLAUDE.md` contains cross-cutting rules — git policy, global investing standards (especially **§17 Catalyst Discipline** and **§24 Avoid Big Risks**) — that apply to all modules.

Every subagent in this module reads BOTH the repo root `CLAUDE.md` AND this `MODULE_RULES.md` first, then runs its own task.

---

## Scope

This module answers one question:

> "What events, dated or windowed, could move this stock over the next ~12 months — and is the timing proven or vague?"

It is the dedicated, bottom-up implementation of `CLAUDE.md` **§17 Catalyst Discipline**. It runs **last** (after business-model, earnings, balance-sheet-survival, management-governance, and valuation) so it can aggregate catalysts from every module's evidence, not just earnings.

This module DOES:
- build a dated 12-month catalyst calendar across all catalyst categories
- for each catalyst, state the date/window, why it matters, the evidence it exists, the bullish trigger, the bearish trigger, and whether the timing is proven or vague
- score catalyst strength, timing visibility, and (inverted) catalyst risk

This module does NOT:
- value the company, assign scenario probabilities, compute risk/reward, or issue a rating — the **master synthesizer** owns that
- forecast the earnings number itself (that is the earnings module) — it times the *event*, not the print
- re-run any upstream module — it consumes their outputs

**Boundary with the master synthesizer (read this twice).** This module produces the catalyst calendar and the timing read. The master synthesizer's "Catalyst Calendar" section (§7) is instructed to DEFER to this module's synthesis when it is present — so make the calendar, the triggers, and the proven-vs-vague timing explicit and self-contained.

---

## Core Principles

1. **No date or window, no catalyst.** A catalyst without a date or a bounded window is not a catalyst — it is a hope. Record it as "undated / thematic," never as a dated catalyst. Banned: "catalyst soon," "in the coming quarters," "eventually."
2. **Evidence the catalyst exists.** Every catalyst cites the filing, schedule, transcript, or disclosure that proves the event is real and on the calendar. A catalyst nobody has scheduled is an inference, label it.
3. **Both triggers, always.** Every catalyst states BOTH the bullish trigger (what outcome helps) AND the bearish trigger (what outcome hurts). A one-sided catalyst is incomplete.
4. **Proven vs vague timing.** Separate catalysts with a hard date (results date, AGM date, maturity date, scheduled regulatory decision) from those with only a soft window. The score rewards proven timing and penalizes vague timing.
5. **Read catalysts through §24.** A hyped catalyst is not automatically bullish. A serial acquirer's next deal (§24 Filter 4) and a turnaround "inflection" without a delivered record (§24 Filter 2) are not conviction-lifting catalysts — flag them and do not let the calendar override the rejector filters. A fast-changing-industry product launch (§24 Filter 5) is a lower-confidence catalyst.
6. **Be blunt.** If there is no proven catalyst, say "No proven catalyst yet" (consistent with `CLAUDE.md` §17 and §7 variant-perception honesty). Do not manufacture one.
7. **A trigger with a number must be a real test (`CLAUDE.md` §17).** Say what it is measured against: the same period a year earlier, on the same basis the company will file. If part of the period has already reported, work out what the rest has to do. Then say what the trigger would have done on the last two reported periods. A trigger that today's numbers already pass, or that can be passed while the series is still falling year on year, is thrown out. The master synthesizer applies the same test to every threshold it publishes (its Hard Gate 11), and it needs these workings from here.
8. **Know how the crowd is placed.** A dated event moves a crowded stock more. Short interest, days to cover and the move options are pricing are facts about the event, not a view on the company. Report them when they can be sourced, and say so plainly when they cannot.

---

## Catalyst Category Checklist (scan every category; skip those that do not apply)

- **Earnings / guidance** — next results date, guidance updates, pre-announcements (from earnings module)
- **Capital allocation** — dividend change, buyback authorization/completion, special dividend, capital-return policy
- **M&A / structure** — acquisition, divestiture, spin-off, demerger, restructuring (read through §24 Filter 4)
- **Refinancing / balance sheet** — debt maturity, refinancing, rating review/action, covenant test (from balance-sheet-survival)
- **Regulatory / legal** — scheduled regulator decision, approval (e.g. USFDA), antitrust clearance, litigation milestone, license renewal
- **Policy / government** — tariff, subsidy, price control, election/budget decision (from external-dependency)
- **Operational** — product launch, capacity addition, project commissioning, major contract award/renewal
- **Governance** — AGM/EGM votes, board/CEO change, promoter action, activist involvement (from management-governance)
- **Market-structure** — index inclusion/exclusion, lock-up expiry, large share-count event, ADR/listing change
- **Cycle inflection** — commodity/rate/demand turn where a dated or near-dated signal exists (from external-dependency)

---

## Source Hierarchy (most → least trusted)

1. Annual / quarterly filings and exchange announcements (scheduled events, maturity tables, AGM notices, results-date calendars)
2. Notes to accounts, debt notes, regulatory-timeline disclosures
3. Upstream module outputs in this run (`analyses/{TICKER}_{DATE}/<module>/`)
4. Earnings transcripts and investor presentations (management-flagged events)
5. Credit-rating calendars / regulator schedules
6. User notes
7. Web sources — only for a scheduled date not in the pool (e.g. an exchange results-date calendar, a regulator hearing date; never an exchange site `CLAUDE.md` §4 closes to programs). Label web-sourced dates as unverified, with the date pulled.
8. Your own inference — must be labeled *"Inference, not from filings."*

---

## Jurisdiction-Aware Sourcing (Hard Rule)

This module follows `CLAUDE.md` §27. US form names in this file and its agents (10-K, 10-Q, 8-K, DEF 14A, Form 4) are EXAMPLES, not requirements. Detect the listing jurisdiction from triage `00` and use the local equivalent. Never mark a non-US company's calendar data "missing" because a US form is absent when the local equivalent exists — that is a bad-extraction error (§20), not a real gap.

For India / SEBI-LODR companies, the catalyst-relevant equivalents are:
- **Scheduled-event / results dates:** board-meeting & financial-results intimations to NSE/BSE (LODR Reg 29/33), AGM/EGM notices, postal-ballot notices, record / ex / book-closure dates, dividend declarations.
- **Corporate actions & structure:** scheme-of-arrangement documents and NCLT court / hearing timelines, buyback / open-offer schedules.
- **Regulatory / legal:** SEBI and sector-regulator (RBI / IRDAI / USFDA-equivalent / MCA) actions, orders, and scheduled decisions.

State the reporting standard (US GAAP / IFRS / Ind AS) and the company's own currency on any catalyst tied to a number; any cross-currency figure carries its FX date and rate (§15).

## Language is not opacity (CLAUDE.md §27)

A related-party, compensation, covenant, ownership, or contingency note written in the company's home language is DISCLOSED, not opaque. Read and translate it, then judge the actual content; take every figure verbatim (§5/§15). Do NOT raise a red flag for "note only in Arabic / not in English", do NOT describe a foreign-language disclosure as "opaque" or "unverifiable", and do NOT cap the disclosure-quality / shareholder-friendliness / governance score for language — **a non-English filing is not a data gap.** Opacity means a fact is genuinely undisclosed or unobtainable, never a fact disclosed in another language. Flag only genuine translation ambiguity on a specific material term, and apply the conservative default (§4) to THAT residual uncertainty alone.

---

## Evidence Citation Format

Every "Evidence" cell uses `[Source, Period, Page or Section]`. Examples:
- `(US) FY24 10-K, Note 13 (Debt maturities)` / `(India) FY24 Annual Report (Ind AS), Note on borrowings`
- `AGM Notice, 2026-07-18` (US DEF 14A; India AGM Notice + Corporate Governance Report; local equivalent)
- `Q2 FY26 transcript, prepared remarks (capex commissioning)`
- `analyses/{TICKER}_{DATE}/balance-sheet-survival/02_maturity-wall-and-refinancing.md`
- `Web: exchange results-date calendar, 2026-06-03 (indicative, unverified)`

Do NOT write "company filings" alone. Do NOT cite a date with no source.

---

## Scoring Rules

All scores are out of 100, whole numbers, bands per `CLAUDE.md` §12.

| Score | Direction | What it measures |
|---|---|---|
| Catalyst strength /100 | higher = better | How material, dated, evidenced, and asymmetric the catalyst set is |
| Timing visibility /100 | higher = better | How much of the calendar has proven dates vs vague windows |
| Catalyst risk /100 | **higher = WORSE** (inverted) | Degree to which the dated near-term catalysts skew bearish / downside |
| Data quality /100 | higher = better | Completeness of forward-looking, scheduled-event data |
| Overall usefulness /100 | higher = better | How useful this module is for the master synthesizer |

**Inverted scores are flagged explicitly** in every table header that uses them. Be strict: a high catalyst-strength score requires dated, evidenced, asymmetric catalysts — a thematic story does not qualify.

---

## Catalyst Verdict Categories

The synthesis agent must pick exactly one:

- **Dated, evidenced near-term catalysts** — at least one material catalyst with a proven date inside ~6 months and clear two-sided triggers
- **Catalysts exist but timing vague** — real potential events, but the timing is a soft window, not a date
- **Long-dated / low-visibility catalysts** — the events are real but >12 months out or low-probability of a near-term resolution
- **No proven catalyst yet** — nothing dated and evidenced; the thesis cannot lean on timing (per `CLAUDE.md` §17, this caps conviction at the synthesizer)
- **Insufficient data** — cannot assess the forward calendar from available data

---

## Score Cap Rules

| Missing / Weak Data | Score Cap |
|---|---|
| No scheduled-event data at all (no results date, no maturities, no AGM) | Timing visibility max 40; Overall usefulness max 60 |
| Catalysts are all undated / thematic | Catalyst strength max 50; verdict no better than "Catalysts exist but timing vague" |
| Upstream modules did not run (standalone, raw-data only) | Note the gap; Overall usefulness max 75 |
| A §24-flagged catalyst (serial M&A / unproven turnaround) is the main "bullish" catalyst | Do not let it lift Catalyst strength above 55; flag it |
| The main catalyst's trigger is a number with no like-for-like comparable, or it would have passed on both of the last two reported periods | Catalyst strength max 60 until the trigger is fixed |

If multiple caps affect the same score, use the most restrictive.

---

## Cross-Module Inputs

This module runs last under `/research:full` and reads every prior module. The orchestrator passes one `<Dep> cross-module path:` sentence per dependency. Parse the labels for the modules below; if any is absent, proceed on the data pool and say so.

- **earnings** — `05_beat-miss-setup`, `04_guidance-consensus`, `07_earnings-sensitivity` (next results, guidance dates, the variables that swing the print), `08_earnings-red-flags` (what could turn a good print into a bad day), `01_historical-financials` (the year-ago and last-two-period figures for the trigger test)
- **balance-sheet-survival** — `02_maturity-wall-and-refinancing`, `99` (refinancing events, distress timeline), `07_financial-institution-solvency` (for a bank, insurer or lender: regulator stress-test results and capital-return approvals)
- **management-governance** — `05_board-and-shareholder-rights`, `02_capital-allocation-scorecard`, `01` (AGM votes, capital returns, M&A, succession)
- **valuation** — `05_reverse-dcf`, `07_scenario-and-fair-value`, `08_strategic-rerating` (what's priced in; the re-rating trigger and its dated milestones)
- **business-model** — `10_external-dependency`, `11_capital-allocation-governance`, `13_industry-and-growth-runway` (policy/regulatory/commodity catalysts; capital-return events; new industry capacity with start dates)
- **competitive-intel** *(declared in `depends_on`, so it has finished before this module starts)* — `00_competitive-intel-triage`, `03_readthrough-to-subject` (when each peer reports against this company's date, and which read-through its own print would confirm). Read it only when a `Competitive-intel cross-module path:` sentence is given. A folder without a finished `99` is not an input: say it was unavailable and go on. Peers that report first are dated events for this stock.

If a cross-module file is missing, the affected agent proceeds independently and states:
*"{module} cross-module input not available — proceeding on this module's own read of the data pool."*

---

## Style Rules

- Plain English. Short sentences. Numbers and dates beat adjectives.
- Plain enough for a non-finance reader (CLAUDE.md §21): use the simplest word that keeps the meaning, and the first time a finance term appears (e.g. re-rate, the trigger and its window) keep the term and its number but add a short plain meaning in a clause. Plain is not vague — never drop a number or a date.
- Every catalyst → evidence in the same row, in the citation format above.
- Label all inference: *"Inference, not from filings."*

### Banned phrases

These may NOT appear unless paired with a specific date/window and evidence in the same sentence:

- "catalyst soon" / "near-term catalyst" (state the date or window)
- "in the coming quarters" / "eventually" / "in due course"
- "multiple catalysts ahead" (name them with dates)
- "re-rating opportunity" (state the trigger and the date)
- "inflection point" (state the evidence and the date)

---

## Out-of-Scope Requests

If the invocation asks for anything outside this module's scope — a fair value, scenario probabilities, risk/reward, a rating, position sizing — do NOT comply. Produce the standard report and add:
`Out-of-scope request received: [describe]. This belongs to the valuation module or the master synthesizer, not the catalyst module.`

---

## Inputs Every Subagent Receives

- `TICKER` — company ticker
- `DATA_PATH` — exact filesystem evidence root injected by `MODULE_PIPELINE`; cite files under it with the logical label `data/{TICKER}/...`
- `GENERATION_ROOT` — exact immutable extraction generation injected by `MODULE_PIPELINE`; all manifest, corpus, CIQ, relationship, and extract reads stay inside it
- `OUTPUT_PATH` — `analyses/{TICKER}_{DATE}/catalyst/{NN}_{name}.md`
- `DATE` — today's date
- `UPSTREAM_INPUTS` / cross-module context — paths passed in the invocation message (may be empty)

Read these from the invocation message. Never hardcode.

---

## Chat Confirmation Format

Every subagent ends its turn with:

```
Agent: {name}
Output: {path}
Verdict: {agent-specific verdict line}
Biggest finding: {one line}
```

Add lines only if applicable: `Out-of-scope: ...`, `Insufficient data: ...`, `Partial data: ...`.

---

## Subagent List & Execution Layers

Layer 0 (sequential, gate — does NOT fail-fast; "no proven catalyst" is a valid result):
- `00_catalyst-data-triage`

Layer 1 (the specialist):
- `01_catalyst-calendar`

Layer 2 (synthesizer):
- `99_catalyst-synthesis` (depends on all prior)

If an upstream output is missing, the dependent subagent notes it explicitly:
*"Upstream output missing: [name] — proceeding with available data."*
