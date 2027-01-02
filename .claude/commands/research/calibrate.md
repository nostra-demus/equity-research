---
description: Compatibility wrapper around the deterministic decision-ledger scoreboard — global and provenance-aware provider/profile calibration, exact benchmark-adjusted hit rate, Brier + Murphy decomposition, Selected−Rejected spread, sequential e-value, and months-to-significance. Refuses every unsupported skill claim.
argument-hint: [SCOPE]
allowed-tools: Read, Bash
---

You are the **calibration engine** — the part of the system that makes it *learn*. The best forecasters are not the most accurate; they are the best **calibrated** and they **keep score** (Tetlock's superforecasters; Dalio's "pain + reflection = progress"). The math is owned by a deterministic script so the numbers are exact and reproducible every run — a scoreboard the user bets real money on must never be re-derived in prose (which drifts). Your job is to run it, commit its output, and read the result back in plain English. Argument: an optional `SCOPE` (`$ARGUMENTS`) — empty/`all`, or a ticker.

This implements `frameworks/DECISION_LEDGER.md` **Phase 4** (cohort reporting) and the **§2 North Star** (Selected − Rejected basket return), plus the §9/§10 calibration discipline. It is the consumer end of the loop that `decision_record.json` (Phase 2) and `review-decisions` (Phase 3) feed — and it is itself feeder to **Phase 6**: the `<TODAY>_calibration_summary.json` it writes is read back by the master synthesizer's Pre-Write Gate step 4C on every subsequent run (`frameworks/DECISION_LEDGER.md` §18). This slash command is only a human-facing compatibility wrapper around `scripts/calibrate.py`; the post-review, daily, and monthly jobs invoke that same deterministic core directly and consume no model quota. The script preserves the Phase-6 contract exactly — `verdict` starts with `"Pre-data"` below floor (the gate keys on that prefix), and `calibration_by_module` / `calibration_by_forecast_type` / `calibration_by_thesis_type` are keyed by the exact `owner_module` / `forecast_type` / `thesis_type` value, each `"insufficient (N=k[, tickers=t])"` below its own floor. `calibration_by_thesis_type` is multi-label — a decision record tagged with more than one `CLAUDE.md` §14 thesis type contributes to every slice it carries, not just one.

The dated calibration summary remains an authoritative aggregate input, not self-activating memory.
The semantic seeder may create an inert cross-company error-defense candidate only when structured
review observations cover at least five distinct issuers, matching the existing calibration floor.
Counts below five, free-form historical prose, provider comparisons below their independent floors,
and generated interpretations are never promoted. A qualifying candidate still requires independent
evidence, applicability, and security review and a promotion PR; semantic memory can require a current
defense or apply a reviewed negative policy, never create a confidence or rating lift.

Execute in order.

## 1. Run the deterministic scoreboard

Run the aggregator. If `SCOPE` is empty or `all`, run it bare; if `SCOPE` is a ticker, append `--scope <TICKER>`:

```
python3 scripts/calibrate.py --print
```

The script reads the **STANDING, corrected** ledger via `scripts/ledger_records.py` (drops superseded runs, applies append-only errata on read — `frameworks/DECISION_LEDGER.md` §4a) plus each run's review files. An **all-ledger** run writes the pair under `analyses/performance/` — `<TODAY>_calibration_summary.json` (machine) + `<TODAY>_decision_performance_summary.md` (human) — which is the file the Phase-6 synthesizer/eval glob reads. A **scoped** (single-ticker) run instead writes under `analyses/performance/scoped/` so a one-ticker snapshot can never become the as-of calibration summary that drives every other company's haircut. It prints the verdict. It is **read-only** on every decision/review record. It computes, each **withheld below its own floor** (CLAUDE.md §11 — a metric a tiny sample can't support is `null` / `"insufficient (N=k)"`, never estimated):

- **benchmark-adjusted directional hit rate** with an **exact Clopper-Pearson** 95% interval — a call "hits" only when it beats its OWN benchmark in the bet's direction, never on a raw return;
- **Brier + Murphy decomposition** (reliability / resolution / uncertainty) and a §10-band reliability read;
- **Selected − Rejected basket spread** (the §2 North Star — scoring the rejections roughly doubles the effective sample);
- an **anytime-valid sequential e-value** of the hit rate vs a coin flip (a monthly check carries no peeking penalty), plus the conservative **effective sample size** (distinct tickers, since forecasts inside one run are correlated) and **months-to-significance**;
- **forecast resolution coverage** (`forecast_resolution`, CLAUDE.md §11/§19) — over the SAME gated population as the Brier: how many ledger forecasts have *matured* (their own due date — `resolves_on` / `due_date` / `resolve_by`, else the `time_window` text, read by the same parser as eval check AS — is before today), how many of those are in the Brier sample, and every matured forecast that is NOT, bucketed `not_assessable` / `still_open` / `never_reviewed` / `settled_not_scored` and named row by row. It also prints `brier_bounds_if_unscored_matured_settled` — the Brier over scored + unscored-matured forecasts if every unscored one had settled the favourable way (`best`) or the unfavourable way (`worst`). Coverage below `coverage_floor` (70%) sets `below_floor`. A forecast that came due and was never settled is unknown, not neutral: whether a forecast becomes checkable depends on how it was written, so the dropped set is not a random sample. This block never changes `calibration`, the Phase-6 slices, the AG gate, or the Step 4C haircut;
- **disputed verdicts** (`disputed_verdicts`, CLAUDE.md §3/§19) — over the same gated population: every forecast an earlier review settled as a hit or miss whose latest read is the opposite (`reversed`) or unsettled (`walked_back`), where no review owns the change with `supersedes_prior_resolution`. The Brier reads only the latest review, so without this a recorded miss can become a hit, or leave the sample as "not assessable", unseen. `brier_if_earlier_verdicts_stand` re-scores the Brier on the earlier verdicts. `unlinked` names settled review rows that join to no ledger forecast, where a contradiction cannot be detected at all. It never picks a winner and never changes `calibration`, the Phase-6 slices, the AG gate, or the Step 4C haircut;
- the always-honest flat tallies — `error_taxonomy_distribution` (§20) and `pre_mortem_calibration` (§5 audit-of-the-auditor) — which are counts, not rates, and are populated at any N. `forecast_misses` lists every missed forecast once with its stated probability and the `miss_cause` its review gave (check BZ); a named §20 error also joins `error_taxonomy_distribution`, once per miss.
- `calibration_by_provider`, `calibration_by_execution_profile`, and a non-blended `provider_comparison`.
  Forecast/Brier rows follow the stamped terminal `decision_author`; directional and basket outcomes follow
  the whole-pipeline cohort (`claude`, `codex`, `mixed`, partial, or legacy/unknown). The same integrity gates,
  exact horizons, N floors, and five-distinct-ticker Brier floor apply independently to each slice. Missing
  historical provenance is never silently guessed. Mixed, configured-only, partial, and legacy rows remain
  visible but cannot enter the recorded Claude-versus-Codex comparison. No provider ranking or provider-specific
  confidence haircut is produced by this schema version.

**Truth-integrity gate (added 2026-07-30).** Every standing run carries a truth-integrity status resolved by `scripts/ledger_records.py` (`resolve_integrity_status` — reads the run's `verification_report*.json` verdict and any `/research:full` finish-gate PROVISIONAL banner, the same two signals the finish-gate itself checks). A run flagged **provisional** — verify-evidence found the citations/math/anchors not Clean/Minor, or the finish-gate stamped `final_thesis.md` PROVISIONAL for any reason — is **excluded from every skill-scoring number above** (Brier, hit rate, cohort returns, e-value, months-to-significance): the run is one the engine itself flagged as possibly wrong, and its realized outcome would tell the scoreboard nothing about whether the engine is calibrated. It still counts in `inventory` and the process metrics (never hidden, CLAUDE.md §11) and is named in the new `excluded_provisional` field. An **unaudited** run (verify-evidence never ran — most runs before 2026-07-24) is scored normally: absence of an audit is not evidence of a defect.

Do **not** compute or estimate any metric yourself, and do not "fill in" a value the script left `null` — the script owns the math and the small-N refusal.

**Return evidence has separate scopes (`reported-return-points/v1`, `DECISION_LEDGER.md` §8).** The
single existing return-resolution path classifies every record and retains its inventory/reasons:
`legacy_label_only` for wholly unadopted old scalar history, `reported_consistent` for internally
consistent supplied raw-price points, `not_assessable` for missing/ambiguous/unsupported facts after
adoption, or `reported_inconsistent` for explicit anchor/date/currency/basis/arithmetic contradictions.
After any `return_measurement` key appears in a record's history, a later stripped or unknown block
does not restore legacy fallback. Existing standing correction/version handling remains; a rejected
corrected value cannot resurrect its older version, and the original plus correction are not two
observations. None of these states is a company rating or an author-supplied source-verification flag.

The familiar top-level return numbers remain explicitly **legacy/as-reported price proxies**, not a
blended upgraded population. Consistent point-backed proxies appear separately in
`reported_return_groups`. Their group key includes nested version, price-return basis, stock-level
basis, currency, anchor kind and actual elapsed calendar days. Keep those groups separate from legacy
checkpoint-label matching and from each other: nominal `90d` and actual 94-day measurements are not
one newly verified horizon. Inventory `return_measurement` exposes state, reasons, lane, relative
price change, actual dates/duration and group; the summary's `return_measurement` exposes policy,
state counts and limitations. Report full coverage/unknown/contradiction denominators, including hard
or losing observations, rather than claiming improvement because records were excluded.

The declared basis is `price_return_ex_distributions_and_costs`, with unadjusted stock prices and a
compatible price-index/raw-price comparator. Matching supplied date/value/source facts and canonical
four-decimal arithmetic do not prove official closes, expected sessions, first availability, source
truth, normalized corporate actions, an executable entry or final checkpoint. Prices and a helper
called `total_return` do not establish dividends or costs. Never present this family as economic
total/net return, portfolio return, drawdown or compounding. No held official-close/calendar policy or
new provider/source campaign is activated.

Keep the existing conditional numerical hit/range/e-value diagnostics, effective-N and statistical
floors in their proper lane/group, but **neither the legacy nor this consistency-only reported family
may declare stock-selection skill**. A mathematical threshold, exposed separately as
`proxy_threshold_met`, is not `skill_declared=true` and is not proof of alpha. Interpret the existing
headline/anytime-valid arithmetic and matching-horizon language above subject to these source and
measurement limits; exact Clopper-Pearson arithmetic is not proof of an exact market exposure window.
Provider/profile reporting obeys the same partitions and cannot turn a proxy comparison into a model
superiority or confidence claim.

In provider return-floor metadata, `matched_horizon_required` remains a deprecated compatibility alias.
The precise `matched_review_label_required` key and `horizon_key_note` explain that legacy matching
means checkpoint labels only, not verified actual market windows. Reported keys describe the declared
proxy comparison group above; neither alias nor group metadata proves official/exact exposure dates.

Probability forecasts are a separate branch: matched original ledger probabilities and independently
resolved `forecast_results` statuses feed Brier/reliability and module/type slices. A forecast may
itself concern price returns, but numerical review-return fields do not automatically resolve it.
Return-only metadata must not erase its full forecast snapshot or quarantine its calibration slice.
Keep Step 4C, the eight-point haircut, scorer and AG mirrors unchanged. Return counts can affect the
global `Pre-data`/check narration, but cannot manufacture an actionable forecast slice or change a
numeric haircut while the forecast/error evidence stays fixed. This distinction is not permission to
invent an unresolved forecast status or a lesson from a price proxy.

## 2. Commit the output (DATA → main, per CLAUDE.md §25)

The performance summary is a derived, regenerable aggregate (not immutable), so it commits straight to `main` via the serialized helper. Pass **only the two exact paths the script just printed** as `WROTE …` (the dated JSON + MD for THIS run — under `analyses/performance/scoped/` for a scoped run) — never the whole `analyses/performance/` directory, so a concurrent or scoped in-flight output is never swept into this commit (§28 — `commit-run.sh` stages only the pathspecs it is handed). Use the scope in the message (defaulting to `all`):

```
bash scripts/commit-run.sh "Calibrate ledger: all — $(date +%Y-%m-%d)" -- <the two WROTE paths, e.g. analyses/performance/<TODAY>_calibration_summary.json analyses/performance/<TODAY>_decision_performance_summary.md>
```

Report the commit SHA.

Preserve the existing derived-output publisher contract: an all-scope same-day run regenerates the
same global base JSON/Markdown paths, with prior committed versions retained in Git history. Scoped
outputs stay under `scoped/` and outside the global Phase-6 reader glob. Do not introduce a competing
global `_v2` file or a new ledger to make these outputs immutable; decisions and reviews remain the
immutable inputs. This narration does not authorize executing the production-default publisher from
a local implementation/test task or bypassing the current protected workflow.

## 3. Report in plain English (§21)

Read the printed JSON and say:
- the **verdict** line and the **honesty statement** (when a real skill verdict becomes possible), verbatim in spirit;
- the counts — decisions, reviews, resolved forecasts, resolved directional calls — and the **effective** sample vs the raw one;
- every skill metric that IS above its floor (hit rate + its CI, Brier, Selected−Rejected spread, whether the e-value has crossed the skill threshold); for anything still below floor, say so and give the N vs the floor — never present a withheld metric as if it were measured;
- the Claude and Codex rows separately from `provider_comparison`, including each row's N/ticker floor state;
  explicitly refuse a blended provider hit rate or ranking until both recorded cohorts independently clear the
  applicable floor, and keep mixed/partial/configured/legacy cohorts named as exclusions;
- the leading `error_taxonomy_distribution` tag(s) if any count ≥ 2 (this is the one concrete "why the engine is wrong" read even in a Pre-data run — never gated by the floor; this is also now the exact threshold the Phase 6 gate uses — `frameworks/DECISION_LEDGER.md` §18 step 6 — to require the NEXT run to name a concrete defense against each leading category or admit it has none), and every `pre_mortem_calibration.false_comfort_cases` entry by ticker (the script lists them — a red-team that gave false comfort on a broken thesis is the costliest miss in that metric);
- if `forecast_misses.n > 0`, give the split — error named, no process error shown, cause not recorded — and name the misses with no recorded cause. Next action for those: `/research:review-decisions <TICKER> ad-hoc`. If most misses say `no process error shown`, compare their stated probabilities with how often they missed before accepting that reading;
- if `excluded_provisional.n > 0`, name every excluded run (ticker + verify-evidence verdict) and say plainly that the skill metrics above are computed WITHOUT them — do not let a reader assume the hit rate/Brier covers every standing call;
- whenever a Brier is quoted, quote its **resolution coverage with it** — `n_matured_scored` of `n_matured`, the bucket counts, and the `[best, worst]` bounds — never the Brier alone (CLAUDE.md §3: the qualifier travels with the number). If `below_floor` is true, say plainly that the Brier describes the forecasts the engine could check, not the engine. Then list the unscored matured forecasts by ticker as the next action: each one needs `/research:review-decisions` with the reported print in `data/<TICKER>/`, or an explicit `expired` status;
- if `disputed_verdicts.n_disputed > 0` or `n_unlinked_settled_rows > 0`, say so beside the Brier with `brier_if_earlier_verdicts_stand`, and name each row by ticker, run and forecast number. Next action: `/research:review-decisions <TICKER> ad-hoc`, re-reading both evidence lines. Do not present the earlier verdict as the right one;
- when the `hit_rate` is still withheld but `calibration` (Brier) IS computed, report the Brier — the `honesty_statement` already says so; do not repeat the flat "everything withheld" line, which is only true when both are below floor.
- the return-evidence lane/group, actual reported dates/duration/basis and missing/contradictory counts;
  identify legacy checkpoint-label comparisons explicitly, and keep any proxy threshold separate from a
  stock-selection skill declaration. A missing return comparison does not mean a failed company or
  unavailable probability-forecast calibration.

## Hard rules

- **The script owns the math and the small-N refusal.** An honest empty scoreboard is the correct output until the reviews resolve — never quote a Brier, a hit rate, or a basket spread the script left withheld (§11/§19).
- **Read-only on all decision/review records.** The command writes only the dated `analyses/performance/` pair (via the script) — a derived aggregate, not an immutable record.
- Grounded in `DECISION_LEDGER.md` §2/§9/§10/§11/§13/§18; spawns no subagents; creates no dashboard/export layer (that is Phase 5 / the tracker).
