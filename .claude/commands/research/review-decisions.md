---
description: Review historical decision records and write append-only outcome review JSON files, each paired with a human-readable memo delta (what changed since the memo).
argument-hint: RUN_OR_TICKER_OR_DUE [WINDOW]
allowed-tools: Read, Write, Glob, Bash, WebSearch, WebFetch
---

You implement **Phase 3 of the decision-ledger feedback loop**. You review one or more existing `decision_record.json` files (emitted by the master synthesizer in Phase 2) and write **append-only** outcome review JSON files under each run folder.

`frameworks/DECISION_LEDGER.md` is the single source of truth. Read it first and follow it exactly:
- §7 — review windows and the questions each review answers
- §8 — the canonical outcome-review JSON schema and review-file path, **including the `memo_delta` block** (what changed since the memo) and its paired markdown
- §10 — separating price outcome from thesis outcome (luck vs skill)
- §12 — error taxonomy (also `CLAUDE.md` §20)
- §13 — module calibration notes

Do not invent a parallel review framework. Do not change any schema. The arguments are `$ARGUMENTS`.

**Inviolable rules (repeated from `DECISION_LEDGER.md` §4/§8):**
- NEVER edit, overwrite, or re-emit `decision_record.json`.
- NEVER edit `final_thesis.md` or any original module output.
- Review files are **append-only**: a new review never overwrites an existing one.
- You own the git commit; do not ask agents/subagents to write anything (this command spawns none).

Execute the steps below in order.

---

## 1. Parse arguments and select a mode

`$ARGUMENTS` is `RUN_OR_TICKER_OR_DUE [WINDOW]`. Split into the first token (`<TARGET>`) and an optional second token (`<WINDOW_ARG>`).

Classify `<TARGET>` into a mode (choose the safest interpretation; do not prompt the user unless truly impossible to resolve):

- `<TARGET>` is empty → **mode `due`** (safest: act only on what is scheduled and unreviewed).
- `<TARGET>` == `due` → **mode `due`**.
- `<TARGET>` == `all` → **mode `all`**.
- `<TARGET>` starts with `analyses/`, contains a `/`, or is an existing directory → **mode `run`** (explicit run root). Strip any trailing slash.
- otherwise → **mode `ticker`** (treat `<TARGET>` as a ticker symbol).

`<WINDOW_ARG>`, if present, must be one of: `30d`, `90d`, `180d`, `365d`, `24m`, `36m`, `ad-hoc`, `post-mortem` (§7/§8). If it is anything else, ignore it and warn.

Resolve `<TODAY>` once: `date +%F` → `YYYY-MM-DD`.

## 2. Discover decision records

Always discover via Glob `analyses/*/decision_record.json`, then narrow by mode:

- **mode `run`:** use exactly `<TARGET>/decision_record.json`.
- **mode `ticker`:** pick the latest run via `ls -1 analyses/<TARGET>_*/decision_record.json 2>/dev/null | sort -r | head -n 1` (the `YYYY-MM-DD` in the path sorts correctly). If none, STOP and report "No decision record found for ticker `<TARGET>`."
- **mode `all`:** every `analyses/*/decision_record.json` from the Glob.
- **mode `due`:** every `(run_root, window)` pair whose `review_schedule[window]` date is `<= <TODAY>` AND has no existing review file for that window (see the helper in Step 3).

**Validate each candidate record.** Read the JSON and confirm it parses and contains: `schema_version`, `ticker`, `decision_date`, `decision`, `review_schedule`, `forecast_ledger`, `run_root`, `final_thesis_path`. If a candidate fails to parse or is missing any of these, **skip it** and record the reason in the final summary. Do not attempt to repair `decision_record.json`.

## 3. Determine the review window(s) for each record

- If `<WINDOW_ARG>` was provided (mode `run` / `ticker`): use it.
- mode `due`: each due, unreviewed scheduled window produced by the helper below is its own review.
- mode `all` with no window: for each record, choose the **earliest due unreviewed** scheduled window; if none is due, use `ad-hoc`.
- single record (mode `run` / `ticker`) with no window: same rule — earliest due unreviewed scheduled window, else `ad-hoc`.

Recommended discovery + due/duplicate check (run via Bash; deterministic, no overwrite risk):

```bash
python3 - <<'PY'
import json, glob, os, subprocess
today = subprocess.check_output(["date","+%F"]).decode().strip()
def isdate(s):
    return isinstance(s,str) and len(s)==10 and s[4]=='-' and s[7]=='-'
for f in sorted(glob.glob("analyses/*/decision_record.json")):
    try:
        d = json.load(open(f))
    except Exception as e:
        print("SKIP invalid_json", f, str(e)[:80]); continue
    req = ["schema_version","ticker","decision_date","decision","review_schedule","forecast_ledger","run_root","final_thesis_path"]
    miss = [k for k in req if k not in d]
    if miss:
        print("SKIP missing_fields", f, ",".join(miss)); continue
    rr = d.get("run_root") or os.path.dirname(f)
    sched = d.get("review_schedule") or {}
    for w, dt in sched.items():
        if not isdate(dt): 
            continue
        due = dt <= today
        existing = glob.glob(os.path.join(rr, "reviews", "*_%s_decision_review*.json" % w))
        status = "DUE" if (due and not existing) else ("REVIEWED" if existing else "NOT_DUE")
        print(status, rr, w, dt, "today="+today)
PY
```

Use the `DUE` lines to drive mode `due`. `REVIEWED` windows are skipped (append-only — never re-review the same window unless the user explicitly asks with an explicit window, in which case Step 4 versions the file).

## 4. Resolve the review output paths (append-only)

Per `DECISION_LEDGER.md` §8, the review path is:

```
analyses/<TICKER>_<DATE>/reviews/<REVIEW_DATE>_<WINDOW>_decision_review.json
```

where `analyses/<TICKER>_<DATE>` = the record's `run_root`, `<REVIEW_DATE>` = `<TODAY>`, `<WINDOW>` = the resolved window.

- `mkdir -p "<RUN_ROOT>/reviews"`.
- If `<REVIEW_DATE>_<WINDOW>_decision_review.json` does **not** exist → that is the output path.
- If it **already exists**, DO NOT overwrite. Use the next available suffix: `<REVIEW_DATE>_<WINDOW>_decision_review_v2.json`, then `_v3`, etc. Find the next free suffix with Bash, e.g.:

```bash
base="<RUN_ROOT>/reviews/<REVIEW_DATE>_<WINDOW>_decision_review"
out="${base}.json"; n=2
while [ -e "$out" ]; do out="${base}_v${n}.json"; n=$((n+1)); done
echo "$out"
```

The **paired memo-delta markdown** (§8) shares the basename: take the resolved review-JSON path and replace `_decision_review` with `_memo_delta` and `.json` with `.md` (any `_vN` suffix carries over) — e.g. `2026-07-01_30d_decision_review_v2.json` → `2026-07-01_30d_memo_delta_v2.md`.

## 5. Gather review evidence

For each record being reviewed, Read:
- the original `decision_record.json` (read-only),
- the original `final_thesis.md` at `final_thesis_path` (read-only — for Part I, the catalyst calendar, risk register, kill criteria),
- `<RUN_ROOT>/RUN_METADATA.md` if present.

Pull from the decision record: `decision`, `basket`, `entry_price`, `entry_price_source`, `entry_price_timestamp`, `benchmark`, `sector_benchmark`, `time_horizon`, `forecast_ledger`, `kill_criteria`, `red_flags`, `missing_data`, `notes`, `decision_date`.

**Price / return handling:**
- **If `entry_price` is `null`:** the frozen record has no price anchor (§4 barred a web/indicative price from populating it), so an `entry_price`-based return is impossible AND the frozen record must never be edited (§4). Do NOT fake a paper trade. BUT establish a **`tracking_price`** so the call is not permanently unscoreable — a review-file-only anchor, never written to the decision record:
  - **First, look for an anchor already established.** Glob the run's prior review files (`analyses/<run>/reviews/*_decision_review*.json`), read each, and if any earlier review carries a `tracking_price` block, **reuse the EARLIEST one verbatim** (same price, source, as_of) — so every window measures from one fixed anchor, not a moving one.
  - **Only if none exists**, and this review found a usable price, establish a new `tracking_price` block: `{ price, source, as_of, currency, established_at_window }`, labelled source+date (indicative/unverified is fine). **Prefer the market feed if present:** `python3 scripts/market_prices.py` reports whether a `data/_market/` feed exists; when it does, `market_prices.close_dated_sourced_on(<symbol>, <decision_date>)` returns `(close, as_of_date, source_provider)` — use all three to fill `tracking_price.price`, `tracking_price.as_of`, and `tracking_price.source`, so the anchor is fully auditable (see `frameworks/EXTERNAL_DATA.md` §7A) — cleaner than a fresh web quote. (`close_on(...)` returns only the price and would leave `source`/`as_of` unfilled — prefer the sourced helper.) Fall back to a labelled web quote only when no feed covers the symbol.
  - Then compute `absolute_return_pct` = (review_price − tracking_price.price) / tracking_price.price × 100, flag `lessons` "tracking-price basis (no pool entry price existed)", and keep every `entry_price`-derived field `null`.
  - **Also gather the benchmark (and sector-benchmark) price change over the SAME tracking window** — run the benchmark-leg helper below first, else use a labelled web quote — and populate `benchmark_return_pct` (and `sector_return_pct`), then set `benchmark_relative_return_pct` = `absolute_return_pct` − `benchmark_return_pct` (and `sector_relative_return_pct` likewise). This is what makes a null-entry call actually SCOREABLE: `/research:calibrate` scores the benchmark-relative return (never the raw one, §9), so a `tracking_price` and `absolute_return_pct` WITHOUT a benchmark return still drops out of the hit-rate and cohort math. If the benchmark return cannot be sourced, set these fields `null`, say so in `lessons`, and accept the call is not yet benchmark-scoreable — never substitute the raw absolute return for the benchmark-relative one. Still review thesis status, forecast status, missing data, and process quality regardless.
- **If `entry_price` exists:** attempt to gather, via WebSearch/WebFetch, a current/review price for the ticker as of `<REVIEW_DATE>`, plus the benchmark and sector-benchmark **price change** over the same window (benchmark-leg helper below). Compute:
  - `absolute_return_pct` = (review_price − entry_price) / entry_price × 100
  - `benchmark_relative_return_pct` = `absolute_return_pct` − `benchmark_return_pct`
  - `sector_relative_return_pct` = `absolute_return_pct` − `sector_return_pct`
  - For a Short basket, the paper return is inverse; for Watchlist/Rejected/Insufficient baskets, track opportunity cost (no executed paper trade), per §3/§11.
  - **Label every web-sourced value** with its source and date in `lessons` (e.g. "review price $X via <source>, <date>, indicative/unverified"). If a value cannot be verified, set that field `null` and explain in `lessons`; never publish an unsourced number.

Use WebSearch/WebFetch ONLY for current/review prices, benchmark/sector returns, or specific outcome facts (did the catalyst happen, did the risk materialize). If web access is unavailable, the review is **still created** with `null` return fields and a clear caveat in `lessons` plus an entry in the record's-gaps narrative.

**Benchmark leg — price change against price change (check BV).** The stock leg is a raw price change
that excludes dividends, so its comparator is the **price** index, which excludes them too. Never leave the
benchmark `null` because the index "excludes dividends" or "is not a total return": that is the basis this
review requires. For a frozen S&P 500 benchmark, run this before searching the web:

```bash
python3 scripts/fetch_market_feed.py --benchmark-leg "<record benchmark, verbatim>" --start <stock start date> --end <stock end date>
```

- `--start` is the anchor's own date; `--end` is the date of the stock close you are using, not the date you
  are writing. It reads the pool feed, then FRED, and writes nothing.
- Exit 0: copy `benchmark` into `return_measurement.benchmark` and `benchmark_return_pct` into the review.
- Exit 3: copy `comparison_gap` into `return_measurement`. If it also prints `use_end`, the index has no close
  for your end date yet: re-run with that date, and use the stock's close for **that same session** as
  `review_price` and `stock.end`. Take that date as given; never try several end dates and keep one.
- Any other benchmark (NIFTY 50, DFM General, STOXX Europe 600, …) has no automated series. Look for the index's
  two closes on the stock's exact dates from a dated, labelled source, under the same price-to-price rule.

Whenever the comparison is incomplete, `return_measurement.comparison_gap` names the fact that is missing: the
session, the series, or the stock close. Do not null a leg you do have because the other one is missing.

**Reported-point evidence — extend Step 5, do not replace the frozen anchor.** Every newly authored or
corrected full review also carries `return_measurement` under `DECISION_LEDGER.md` §8:
`schema_version: "reported-return-points/v1"`, `anchor_kind: "entry_price"` or
`"earliest_tracking_price"` (null when unknown), and
`return_basis: "price_return_ex_distributions_and_costs"`. The top-level review schema stays `"1.0"`.
Use only facts the existing source/helper actually supplies. Record the helper-returned date, value
and source; never turn the requested date into the actual observation date. A function named
`market_prices.total_return` that computes a close ratio supplies a **price change**, not proof of
dividend-inclusive total return. Do not compare a stock's price-only change with a dividend-inclusive
benchmark or relabel this new raw-price family as economic total/net return.

- `stock` has `{id, venue, currency, level_basis, start, end}`. The id/venue/currency match the frozen
  listing and anchor through existing source evidence; `level_basis` is `unadjusted_price`.
- `benchmark` has `{id, currency, level_basis, start, end}`. Preserve the frozen comparator or a
  specific evidence-backed variant mapping, never a replacement selected after its outcome.
  `level_basis` is `price_index` or `unadjusted_price`, in the same currency as the stock.
- If a leg uses a reported id different from its frozen id, include that leg's
  `identity_mapping: {frozen_id, reported_id, source}` with the exact corresponding ids and specific
  existing mapping evidence. Matching ids need no alias block. This does not verify the claimed source
  or authorize a comparator switch after seeing the result.
- Each point is `{date, value, source}`: strict reported `YYYY-MM-DD`, finite positive JSON number
  excluding bool, and a specific dated existing source/provider/locator. The stock start repeats the
  original raw anchor value, source, currency and unambiguous reported date. Do not move the anchor,
  strip timestamp precision, invent an FX/split adjustment or replace the earliest tracking block.
- If supplied alongside the structured points, `review_price` is the same raw stock end observation
  and must be a finite positive, non-boolean value exactly equal to `stock.end.value` under
  `Decimal(str(value))`, not the percentage-rounding tolerance. Put any distinct current quote in
  separately dated and source-labelled notes; never substitute it while the structured dates/returns
  describe another price.
- Stock and benchmark must have matching **actual** start/end dates and a positive interval. `sector`
  is null with `sector_gap`, or the same comparator shape with matching facts; it never substitutes for
  a missing benchmark. Missing or contradictory sector facts withhold only the sector return/excess
  and are exposed in `sector_reasons`; they do not block an otherwise supported benchmark pair.
- Keep the checkpoint label, writing date and actual interval distinct. A late-written review is
  allowed. Matched 94-day observations under a `90d` label remain a reported 94-day comparison, not an
  exact 90-day or official-checkpoint result. No expected-session, official-close, availability,
  capture-time or executable-entry policy is inferred from these date-only facts.
- Use the §8 canonical arithmetic: `Decimal(str(value))`, raw percentage changes and their relative
  difference before final four-decimal `ROUND_HALF_EVEN` rounding. A supplied corresponding scalar
  must reconcile within `0.00005` percentage point plus `1e-12`; do not silently repair a conflicting
  original number or assume an old rounding convention.

When facts are absent, emit an explicit unknown block rather than inventing them:

```json
"return_measurement": {
  "schema_version": "reported-return-points/v1",
  "anchor_kind": null,
  "return_basis": "price_return_ex_distributions_and_costs",
  "stock": null,
  "benchmark": null,
  "sector": null,
  "sector_gap": "No matched sector observations were supplied.",
  "comparison_gap": "No NSE close dated on or before the review date was found."
}
```

Name missing stock/benchmark/anchor facts in `lessons`. This records an unavailable comparison; it is
not a failed company forecast, an adverse finding, a zero return, a cash position or a request for paid
data. The consumer, not an author-supplied `eligible`/`verified` bit, resolves `legacy_label_only`,
`reported_consistent`, `not_assessable` or `reported_inconsistent`. Once any review in the record's
history carries a `return_measurement` key, including null/unsupported content, a later missing block
cannot restore the old legacy lane. Preserve older reviews and descriptive values; append a full
correction when evidence changes instead of overwriting history or resurrecting an older return.

**Carry a complete forecast snapshot through every review and correction.** Do not append a
measurement-only latest review with empty/omitted `forecast_results`: the existing probability
resolver reads the latest full review. Retain every original forecast identity/probability and carry
its current independently justified status, evidence and `as_of`, following Step 6. Return metadata
alone never confirms/falsifies a forecast or suppresses probability-forecast Brier/reliability. This
extension changes no Step 4C/eight-point haircut/scorer rules, Qualified-Ideas evidence contract, source
spending authority or existing offprice-baseline prerequisite. A consistent reported proxy is still
not official-close, execution, portfolio or stock-selection skill evidence.

## 6. Resolve forecasts (`forecast_results`)

For each item in the record's `forecast_ledger`, produce one `forecast_results` entry classifying its `status` as one of:
- `confirmed`
- `falsified`
- `expired`
- `still open`
- `not assessable`

Judge using the forecast's `time_window`, `confirmation_trigger`, `falsification_trigger`, and `evidence_today` against what is now known. Do not force a result if the review date is too early or evidence is missing — use `still open` (window not elapsed) or `not assessable` (no evidence), with a one-line reason. Each `forecast_results` element should carry: the prediction (or a short reference to it), the resolved `status`, the `evidence` used, and an `as_of` date.

**Settle each row on the document and definition it named.** A ledger row published on/after 2026-12-10 that pins a number carries `settles_on` = `{document, basis, definition}` (`DECISION_LEDGER.md` §6, check BQ). Use it as written — do not substitute a closer-to-hand source or a neighbouring definition:
- `as_reported` — read the figure under the named caption in the named document, on the named scope (consolidated / standalone, statutory / adjusted, standalone quarter / cumulative).
- `derived` — recompute it from the named captions with the stated formula, and show the arithmetic in `evidence`. A figure nobody prints is not a reason for `not assessable` when the inputs are printed.
- `vendor` — settle only from a dated export of that vendor field in the data pool. With none, the row is `not assessable`; say so in one line and do not settle it on a reported figure instead.

`settles_on.expected_release`, where present, is only the author's estimate of the publication date. A report that comes out after it but before the window closes is on time.

If the named document prints the figure on a different definition from `settles_on.definition`, the row stays `not assessable`, the evidence line names both definitions, and `learning.rule_for_future` records the mismatch — that is an authoring defect the next run's forecast ledger must not repeat. Older rows carry no `settles_on`; judge them as before.

**Link every row to its ledger entry.** Each `forecast_results` element MUST also carry `forecast_index` — the 1-based position of the entry in the record's `forecast_ledger` — and SHOULD copy the `prediction` text verbatim. `decision_record.json` is immutable, so this review is the only place the forecast is ever settled: the overdue check (AS — `scripts/overdue_checks.py`, the `/research:track` dashboard and the cockpit's "needs attention" list) and `/research:calibrate` both join results back to the ledger by `forecast_index`, a `forecast #N` reference, or identical prediction text — never by array position. A row that matches none of those resolves nothing, and its forecast keeps reading "overdue". If a later review cannot re-assess a forecast an earlier review already settled, carry the earlier `confirmed` / `falsified` / `expired` status forward with its original evidence rather than downgrading it to `not assessable` — a walked-back resolution is reported as a CONTRADICTION for a human to adjudicate. If the earlier verdict was itself unsound (wrong event, unmatched basis, unreliable source), you may reopen it, but the row MUST carry the `supersedes_prior_resolution` object described below, naming the withdrawn verdict and what was wrong with it. Otherwise `/research:calibrate` lists the forecast as a disputed verdict: withdrawing a recorded miss takes it out of the Brier sample.

**Say why every miss missed (`miss_cause`, check BZ; reviews dated on/after 2027-01-04).** Every row whose `status` is `falsified` or `expired` carries the cause, even when the overall thesis is `on-track` and even when the row only carries an earlier review's miss forward:

```json
"miss_cause": {
  "category": "bad base rate",
  "reason": "(Example figures.) The ledger's 65% rested on three straight guidance beats; the ten-year record already in earnings/01 shows a beat in 5 of 10 third quarters."
}
```

- `category` is exactly one `CLAUDE.md` §20 label — `missing data`, `stale data`, `bad source`, `bad extraction`, `bad math`, `bad base rate`, `bad causal inference`, `management deception`, `exogenous shock`, `timing error`, `valuation multiple error`, `ignored red flag` — or `no process error shown`.
- Name an error only if evidence dated on or before the decision date shows it. The two exceptions are `exogenous shock` and `management deception`, which only later evidence can show: cite that evidence and its date. Open the forecast's `evidence_today` and its owner module's file in the run folder, and name in `reason` the step that failed. The outcome itself is not proof of an error (§11 hindsight rule).
- `no process error shown` is the honest answer when the miss sits within the stated odds, or the record cannot show what went wrong. Say which, with the stated probability. It is not a default: a forecast that named the wrong event, the wrong window or the wrong definition had an error.
- A figure that was right but arrived after the window closed is a `timing error`.
- When carrying a miss forward, copy the earlier `miss_cause`. If you now read the cause differently, say why in `reason`.

`/research:calibrate` counts each miss once per run in the §20 error tally, however many reviews repeat it. Every future run must defend against a leading category, and the next run on this company must recheck the error you name here.

**Own any verdict reversal — never silently flip a `confirmed` into a `falsified` (or back).** A forecast's directional verdict is the record of whether the engine was right. If an earlier review settled a forecast `confirmed` and new evidence now makes it `falsified` (or the reverse), you MAY record the reversal — the engine is allowed to change its mind when the facts change — but the reversing `forecast_results` row MUST own it with a `supersedes_prior_resolution` object:

```json
"supersedes_prior_resolution": {
  "prior_status": "confirmed",
  "prior_review_date": "2026-08-21",
  "reason": "the FY2026 10-Q printed strict net debt/EBITDA at 1.08x vs the 1.02x the 30d review read off a vendor estimate — the earlier read used the wrong number",
  "error_class": "bad extraction"
}
```

`prior_status` and `prior_review_date` name the verdict you are overturning; `reason` is a specific, dated explanation of why it changed; `error_class` is the `CLAUDE.md` §20 error taxonomy label for *why the earlier read was wrong* (`bad extraction`, `stale data`, `bad math`, `timing error`, `exogenous shock`, …). Without this object the reversal is a **silent contradiction**: `decision_record.json` is immutable and `/research:calibrate` scores the LATEST review, so an unacknowledged flip quietly rewrites a recorded miss into a hit (or a hit into a miss) and changes the Brier sample with no trace — the exact self-deception §19 ("the engine must be able to learn from being wrong") exists to prevent. Check **BR** (`scripts/overdue_checks.py`, reported by `/research:eval`, listed by `/research:track` and the cockpit's "needs attention" panel) surfaces every unacknowledged directional reversal as a CONTRADICTION for a human to adjudicate; an acknowledged one is a documented self-correction and is not flagged. This refines the carry-forward rule above: carry a settled verdict forward unchanged when you *cannot* re-assess it, and when you *can* and it genuinely flips, reverse it openly with `supersedes_prior_resolution` — never overwrite it in silence.

**Settle an earlier review's silent flip.** Before writing this review, look for a forecast in this run that two earlier reviews settled in opposite directions with no `supersedes_prior_resolution`. Filed reviews are append-only, so this review is where it gets settled: re-read BOTH evidence lines against the primary document, record the verdict the evidence supports, and attach `supersedes_prior_resolution` with `prior_status` set to the verdict you are rejecting. The row then clears. Do not assume the later read is the right one, and do not add the object just to clear the list — `reason` must say what was wrong with the rejected read.

## 7. Classify thesis status (`thesis_status`)

One of: `on-track`, `at-risk`, `confirmed`, `broken`, `expired` (§8). Base it on the original thesis, the kill criteria (did any trigger?), the forecast results, catalyst/risk evidence, the decision-record `notes`, and `final_thesis.md` Part I. Answer the §7 review questions in `lessons`.

- `catalyst_results`: for each catalyst in the thesis's catalyst calendar, mark materialized / not / pending with evidence.
- `risk_results`: for each Critical/High risk or red flag, mark materialized / not / pending with evidence.
- `kill_criteria_results`: **one row for EVERY entry in the record's `kill_criteria`** — the disconfirming tests the thesis promised to survive (`CLAUDE.md` §8). Each row carries `criterion_index` (the 1-based position in `kill_criteria` — the join key), `condition` (copied verbatim), `status`, `evidence` (a §5 citation to the document that settles it, or why none exists yet), and `as_of`. `status` is exactly one of:
  - `triggered` — the condition, as written, is met by evidence dated on/after its `monitor` event;
  - `not triggered` — the `monitor` event has happened and the condition, as written, is not met;
  - `still open` — the `monitor` event has not happened yet, or a rolling condition can still fire in a later period (say which);
  - `not assessable` — the event happened but the settling evidence is not available; say what is missing.

  Judge the condition exactly as written, including every leg of an AND/OR conjunction and its `comparable_basis` — do not settle a criterion on the gist. A kill criterion is not a risk-register row: recording it only in `risk_results` or prose settles nothing. `decision_record.json` is immutable, so this array is the only place a kill criterion is ever checked: check **AW** (`scripts/overdue_checks.py` — `/research:eval`, `/research:track`, and the cockpit's "needs attention" list) joins each row back by `criterion_index` (or condition text identical to exactly one criterion) and keeps reporting the criterion as owed until a review dated **on or after** its monitor event records `not triggered` or `triggered`. A pre-event "not triggered" settles nothing.
  **A `triggered` row binds `thesis_status`.** If any row is `triggered`, `thesis_status` must be `broken` or `at-risk`, and `action_now` must say what the fired criterion means for the position. A fired kill criterion under an `on-track` / `confirmed` thesis is a self-contradiction (§3): check AW surfaces it as a CONTRADICTION for a human to adjudicate instead of treating the criterion as checked. If you judge that the criterion fired but the thesis still holds, the criterion was badly written — say so in `lessons` with a §20 error class, and still set `at-risk`.

## 7A. Pre-mortem calibration check (`pre_mortem_check`) — audit-of-the-auditor

The finish-gate's pre-mortem (`/research:full` step 10B.2) writes a falsifiable prediction for every conviction-basket run — a `verdict` (`Survives` / `Survives with haircut` / `Does not survive — downgrade` / `Thesis broken`), a `killer_risk`, and a per-criterion `kill_criteria_attack[]` — and until now nothing ever checked it against what actually happened. `CLAUDE.md` §19: "a forecast that cannot be checked later is not a forecast." This step closes that loop using the `thesis_status` and `risk_results` you just built in Step 7 — do not skip ahead of Step 7, this step depends on it.

1. Find the latest pre-mortem report for this run: `ls -1 <RUN_ROOT>/pre_mortem*.json 2>/dev/null | sort -V | tail -n1` (versioned `_v2`/`_v3`… — highest wins, the same convention the finish-gate uses).
2. **No file found** → `pre_mortem_check = {"pre_mortem_file": "", "pre_mortem_verdict": "", "pre_mortem_confidence_haircut": null, "outcome_vs_verdict": "not_applicable", "notes": "no pre-mortem ran for this decision"}`. Skip the rest of this step.
3. Otherwise read the file (read-only — never edit it) and take `verdict`, `confidence_haircut`, `killer_risk`, `kill_criteria_attack[]`.
4. Classify `outcome_vs_verdict` (`DECISION_LEDGER.md` §8 defines the enum and the two failure directions):

   | Pre-mortem verdict | This review's `thesis_status` / `risk_results` | `outcome_vs_verdict` |
   |---|---|---|
   | `Survives` / `Survives with haircut` | `at-risk` or `broken`, OR the pre-mortem's `killer_risk` reads materialized/at-risk in `risk_results` | `contradicted` — **false comfort**. Name the `kill_criteria_attack` item (if any) already flagged high/partway that turned out to be the actual proximate cause. |
   | `Does not survive — downgrade` / `Thesis broken` | `confirmed` (the original call would have performed fine) | `contradicted` — **excess caution**: the red-team would have killed a call the outcome does not support. |
   | `Survives` / `Survives with haircut` | `confirmed` (a **resolved** positive outcome), AND the pre-mortem's `killer_risk` reads `not materialized` in `risk_results` | `vindicated` |
   | `Does not survive — downgrade` / `Thesis broken` | `at-risk` or `broken` | `vindicated` |
   | either | `on-track` (the thesis is still playing out — nothing resolved either way), or `expired` | `too_early` |

   Read the rows **in order** — the first match wins. The `contradicted` rows come first so a materialized killer risk is never read as vindication, and `vindicated` requires a **resolved** outcome (`confirmed`, or `at-risk`/`broken` for a kill verdict): a still-`on-track` thesis is `too_early`, never `vindicated` — crediting the red-team before the outcome is observable is exactly the false confidence this step exists to measure (`not assessable` is unresolved and can never vindicate). This mirrors `DECISION_LEDGER.md` §8 exactly.

   This table is the default read; only override it with a one-sentence justification in `notes` when the mechanical mapping would misrepresent a genuinely mixed case (use `partial` and explain the split) — never silently.
5. `pre_mortem_confidence_haircut` = the pre-mortem's own `confidence_haircut` field, copied verbatim (what was claimed, not what you are judging).
6. Write the result into `pre_mortem_check`.

## 8. Separate price outcome from thesis outcome (`decision_quality`)

Follow `DECISION_LEDGER.md` §10. Classify `decision_quality` as one of:
- `skill` — price right and thesis right
- `luck` — price right but thesis wrong
- `good process / bad luck or too early` — price wrong but thesis still right
- `genuine miss` — price wrong and thesis wrong
- `not assessable` — insufficient data or no entry price

If `entry_price` is `null`, default `decision_quality` to `not assessable` (no price outcome to judge), but still complete `thesis_status`, forecasts, and process review.

## 9. Error taxonomy (`error_taxonomy`)

Populate `error_taxonomy` **only** if the call went wrong, or the thesis is `broken`/`at-risk` for a process reason. Otherwise leave it `[]`. Use the taxonomy from `CLAUDE.md` §20 + `DECISION_LEDGER.md` §12:
`missing data`, `stale data`, `bad source`, `bad extraction`, `bad math`, `bad base rate`, `bad causal inference`, `management deception`, `exogenous shock`, `timing error`, `valuation multiple error`, `ignored red flag`, `false positive`, `false negative`, `thesis drift`, `catalyst delay`, `beta confusion`.

A `not assessable` or `on-track`/`confirmed` review with a sound process should have an empty `error_taxonomy`. This array judges the call as a whole. The cause of a single missed forecast goes in that row's `miss_cause` (§6), whether or not this array is empty.

## 10. Module calibration notes (`module_calibration_notes`)

Populate `module_calibration_notes` as a JSON object (§13). Address, where evidence allows:
- which module was **most responsible** for the original decision (from `module_scores` / the thesis);
- which module looks **most accurate** so far;
- which module **missed the key variable**, if any;
- whether **valuation / earnings / governance / balance-sheet-survival / business-quality** mattered most to the realized outcome;
- whether `confidence_score` / `data_sufficiency_score` should have been higher or lower **given only what was knowable on or before `decision_date`** (see the information-partition rule below).

**Information-partition rule (no look-ahead in the process judgment).** Two different questions get two different evidence sets, and mixing them corrupts the calibration-feedback haircut (which reads these notes):
- **Process / "should-have-known" judgment** (`decision_quality`, `module_calibration_notes`, "confidence should have been higher/lower", `error_taxonomy` of type *bad process*) uses **only information dated on or before `decision_date`** — the evidence the engine actually had. A miss that only a post-decision disclosure revealed is **not** a process error; grading it as one teaches the engine the wrong lesson (resulting / hindsight bias). If a web fact you found is dated after `decision_date`, it may NOT downgrade the original reasoning.
- **Outcome fields** (`thesis_status`, `forecast_results`, `catalyst_results`, `risk_results`, `kill_criteria_results`, returns) use **post-decision facts** — that is their whole point. Label each web fact with its date so the two sets stay separable.

If there is not enough evidence yet (e.g. an early `30d` review), say so explicitly in the object rather than guessing.

## 11. Build the memo delta (`memo_delta`, §8)

Each review also answers: **"what changed since the original memo, and does it matter?"** — machine-readable in the review JSON's `memo_delta` block (schema: `DECISION_LEDGER.md` §8), human-readable in the paired markdown (Step 13). This is a **small update, not a re-run**: you compare new facts against the original memo; you never re-analyze, never update the financial model, never touch the originals.

- **The original memo** = `<RUN_ROOT>/memo.md` if present, else `final_thesis.md` (Part I plus its section headings).
- **Delta evidence, in `CLAUDE.md` §4 source order:**
  1. **Pool first.** Documents in the ticker's data pool (`data/<TICKER>/`) added or dated after `decision_date` — list them RECURSIVELY (`ls -ltR data/<TICKER>/`, or `find data/<TICKER>/ -type f -newer <RUN_ROOT>/final_thesis.md`), so externally ingested documents under `data/<TICKER>/external/<provider>/` are seen too (they arrive continuously via the EXTERNAL-INBOX router and are the most likely post-decision delta — `frameworks/EXTERNAL_DATA.md`). **Exclude engine-written output folders**: any directory carrying a `.nostradamus_output` sentinel (the memos/dossiers the engine saves back into the company's Drive folder) is the engine's OWN prior output, never new evidence — the same exclusion `extract_pool.py` applies at ingestion. Read the material ones, cite per §5 at the tier each document's `.source.json` provenance maps to. A pool source always beats a web source for the same fact.
  2. Newer run folders / module outputs for the same ticker, if any exist.
  3. The web-sourced outcome facts already gathered in Step 5 (price, benchmark, catalyst/risk outcomes) — already labelled source + date.
- Populate per §8:
  - `summary` — 2–4 sentences, the delta in plain English.
  - `thesis_delta_verdict` ∈ {`unchanged`, `strengthened`, `weakened`, `broken`, `too_early`}; it must not contradict `thesis_status`.
  - `changed_sections` — **material changes only**, each with: `section`, `original_claim`, `new_evidence`, `evidence_source` (a §5 citation **with a date** — required), `materiality_score` 0–100 (§12), `impact_direction`, `impacted_modules` (exact module folder names — discover the roster via Glob `.claude/agents/*/99_*-synthesis.md`, never guess a name), and when `rerun_recommended` is true, `rerun_reason` + an exact `rerun_command` (`/research:rerun <module> <agent> <TICKER>` for one orb; `/research:<module> <TICKER>` for a whole module). Recommend a re-run only when `materiality_score` ≥ 60 AND the change invalidates inputs that module relied on — not for every wiggle.
  - `stage_one_comment` — 100–200 words of **plain text** (no markdown), paste-ready for the Stage-One sheet: what changed, whether the thesis holds, what we would do.
  - `watch_items` — the specific things to watch before the next checkpoint (kill-criteria `monitor_via` fields, unresolved forecasts, pending catalysts). Note: `kill_criteria` exists in two shapes on disk — plain strings (older records) and structured objects with `condition`/`monitor_via`/`module_source` (newer) — handle both.
  - `management_questions` — 3–7 questions the delta raises for management or analysts.
  - `memo_delta_file` — the Step-4 markdown path (repo-relative).
- "Nothing material changed" / "too early" is a valid result — record it honestly with an empty `changed_sections` and keep everything SHORT. Never fabricate a delta.

## 12. Write the review JSON

Before writing, build the four decision-memory blocks from `DECISION_LEDGER.md` §8:

- `action_now`: choose exactly one of `Hold`, `Add`, `Exit`, `Stay away`, `Keep watching`, with a one-sentence evidence-based reason. Repeat the original rating exactly in the reason when relevant. A Watchlist was not an entry call. Never use `Add` merely because price rose.
- `confidence_update`: `before` is the frozen final decision-time conviction (including any pre-mortem haircut); `after` is today's 0–100 confidence in the current action/thesis read; `change_reason` names the fact that moved it. Use `null` rather than false precision when the evidence cannot carry a score.
- `next_check`: use the next scheduled checkpoint and name the real event/metric (`Q3 results and pre-sales check`, not just `90d review`). `date` is ISO when proven, else `null`; include the exact trigger.
- `learning`: plainly state why the original call was right or wrong, the error source if any, one reusable rule, and the exact assumption future Research/Screener chat must recheck. Apply the Step-10 information partition: post-decision facts may explain the outcome, but cannot retroactively prove the original process was bad.

**Semantic-memory boundary.** This closed `learning.future_research_check` field is the only part of
the review eligible for deterministic exact-issuer semantic candidate seeding. The review's free-form
`lessons` prose remains episodic and is never auto-promoted. The review command does not activate a
lesson: after this authoritative review is committed and the production projection rebuilds, the
independent semantic seeder may create an inert candidate. Evidence, applicability, and security
reviewers plus a `codex/memory-promotion-*` PR are still required before controlled activation.

These blocks change the current action and future behavior only. They never rewrite `original_decision`, `decision_record.json`, or the original memo.

Use the **exact** outcome-review schema from `DECISION_LEDGER.md` §8 (do not drift; extra fields only if clearly useful):

```
{
  "schema_version": "1.0",
  "ticker": "",
  "original_decision_date": "",
  "review_date": "",
  "review_window": "",
  "original_decision": "",
  "basket": "",
  "entry_price": null,
  "tracking_price": null,
  "review_price": null,
  "absolute_return_pct": null,
  "benchmark_return_pct": null,
  "sector_return_pct": null,
  "benchmark_relative_return_pct": null,
  "sector_relative_return_pct": null,
  "thesis_status": "",
  "forecast_results": [],
  "catalyst_results": [],
  "risk_results": [],
  "kill_criteria_results": [],
  "decision_quality": "",
  "error_taxonomy": [],
  "lessons": [],
  "module_calibration_notes": {},
  "action_now": {},
  "confidence_update": {},
  "next_check": {},
  "learning": {},
  "pre_mortem_check": {},
  "memo_delta": {}
}
```

Fill: `ticker`, `original_decision_date` (= record `decision_date`), `review_date` (= `<TODAY>`), `review_window`, `original_decision` (= the final frozen published call, including a decision-time post-mortem cap when present), `basket` (= the matching final frozen basket), `entry_price` (= record `entry_price`, unchanged), `tracking_price` (the Step-5 review-side anchor block for a null-entry call — carried forward verbatim from the earliest prior review that established it, or newly established here; `null` when `entry_price` exists or no usable price was found), the fields produced in Steps 5–10, all four decision-memory blocks above, `pre_mortem_check` = the full §8 block built in Step 7A (required for reviews filed on/after 2026-07-17), and `memo_delta` = the full §8 block built in Step 11 (required for reviews filed on/after 2026-06-10). `lessons` is an array of short strings (the §7 answers, web-source labels, and the single most important takeaway).

Also include the Step-5 `return_measurement` block, using explicit unknowns when necessary. It is an
additive factual block; do not omit the full `forecast_results` snapshot or any other required review
content to file a price-only correction. Keep the old scalar fields visible with their actual stated
basis; contradictory/unsupported reported-point facts cannot make those scalars a newly verified
return contribution.

Conventions (must hold): valid JSON; no markdown fences; no comments; no trailing commas; `null` for unknown numbers; `""` for unknown strings; `[]` for empty arrays; `{}` for empty objects. Never fabricate a value.

Write the file to the Step-4 output path with the Write tool (or a Bash heredoc if Write is unavailable), then validate:

```bash
python3 -m json.tool "<review_file>" >/tmp/review_check.json && echo "OK valid JSON" || echo "FAIL invalid JSON"
```

Then check that the review settles what it says it settles (check **BT**) and can be compared with the market or says why not (check **BV**, reviews dated on/after 2026-12-31), and says why each missed forecast missed (check **BZ**, reviews dated on/after 2027-01-04). It joins the file to this run's `decision_record.json` and to the reviews already filed:

```bash
python3 scripts/decision_publication_gate.py --repo . --check "<review_file>" --publication-path "<review_file>" && echo "OK review settles"
```

`<review_file>` is the repo-relative Step-4 path. The check refuses a review that:
- leaves a forecast or kill criterion without its own row, or repeats, mis-indexes or mislabels one (`forecast_index` / `criterion_index` start at 1);
- uses a `status` outside the listed words. Put nuance ("not triggered for the first pair; later pairs open") in `evidence`, and pick the word that is true of the criterion as a whole;
- changes a forecast an earlier review settled without `supersedes_prior_resolution` naming that verdict;
- records a `triggered` kill criterion under a thesis that is not `broken` or `at-risk`;
- has no `return_measurement` block, or one the scorer would drop as contradictory (dates that do not match, a scalar that disagrees with its own points);
- has no usable stock-versus-benchmark comparison and no `comparison_gap`, or turns down the S&P 500 for excluding dividends;
- records a `falsified` or `expired` forecast with no `miss_cause`, an unlisted `category`, or no `reason`.

If either check fails, fix the file you just wrote and run both again before continuing. Correct the row from the evidence. Never pick a status or a `miss_cause` category, add a `reason`, or drop a row only to make the check pass: if a fact is missing, `not assessable` with what is missing is a valid row. The same check runs again when the review is published, where a refusal discards the whole run's publication and can no longer be corrected in place.

## 13. Write the memo delta markdown

Write the paired markdown at the Step-4 memo-delta path — the human-readable tier of the SAME content. **Re-projection discipline:** no fact may appear here that is not in the review JSON. `CLAUDE.md` §21 plain English; every material claim cites source + date; target **2–3 pages, hard ceiling 4** (≤ ~1,600 words; the eval harness fails a delta above ~2,500 words). Structure:

```markdown
# <TICKER> Memo Delta — <REVIEW_DATE> (<WINDOW> review)

## 1. One-line verdict
Thesis status: <thesis_status> · Delta: <thesis_delta_verdict> · <the summary sentence>.

## 2. What changed since the original memo
New facts only, each with source + date. No generic market commentary unless it affects the thesis.

## 3. Did the original thesis play out?
What we expected · what actually happened · whether the stock moved for our reason or another reason (§10 luck-vs-skill).

## 4. Forecasts, catalysts, risks
Forecasts confirmed / falsified / still open; catalysts materialized / pending / delayed; risks materialized / not.

## 5. Section impact map
| Original section | Changed? | Materiality /100 | Why | Impacted module(s) | Re-run? |
One row per `changed_sections` entry; the Re-run column shows the exact `rerun_command`, or "no".

## 6. Stage-One sheet comment
The `stage_one_comment`, verbatim, as one paste-ready block.

## 7. Questions for management / analysts
The `management_questions` (3–7).

## 8. Watch before the next checkpoint
The `watch_items`, with dates where known.
```

Hard limits: do not update the financial model; do not restate the whole memo; do not change the original memo, thesis, or decision record. A "nothing material changed" delta is one page, not three.

## 14. Human-readable summary

After writing each review JSON + memo delta pair, print a short block:
- ticker
- run root
- review window
- review file path · memo delta file path
- thesis status · thesis delta verdict
- decision quality
- forecasts: counts of confirmed / falsified / expired / still open / not assessable
- pre-mortem check: `outcome_vs_verdict` (and, if `contradicted`, whether it was false comfort or excess caution)
- changed sections: count, and how many carry a re-run recommendation (with the exact commands)
- the single key lesson
- confirmation that the original `decision_record.json` and `final_thesis.md` were NOT modified

If no records were due/found (e.g. mode `due` with nothing scheduled yet), say so plainly and exit without writing or committing anything.

## 15. Commit and push to main

Per repo `CLAUDE.md` git policy: commit straight to `main`. No branches. No PRs. Only `git add` the review files you created (never the original records):

```bash
# Pass every review JSON + memo path resolved in Step 4 as its own quoted argument. Never use a wildcard.
bash scripts/commit-run.sh "Decision reviews: <N> review(s) on <REVIEW_DATE>" -- \
  "analyses/<TICKER>_<DATE>/reviews/<EXACT_REVIEW_FILE>.json" \
  "analyses/<TICKER>_<DATE>/reviews/<EXACT_MEMO_DELTA_FILE>.md"
```

Capture and report the commit SHA from `git rev-parse HEAD`. If no review files were created, skip the commit entirely.

---

## Hard rules

- This command reads originals and writes only `analyses/<TICKER>_<DATE>/reviews/…_decision_review*.json` plus the paired `…_memo_delta*.md`. It never edits `decision_record.json`, `final_thesis.md`, `RUN_METADATA.md`, `pre_mortem*.json`, `verification_report*.json`, or any module output — Step 7A reads `pre_mortem.json` read-only, exactly like every other original input.
- Review files are append-only — existing reviews are never overwritten; collisions get a `_v2`, `_v3`, … suffix (Step 4); the memo delta carries the same suffix as its JSON.
- The memo delta is a comparison, not a re-run: it never updates the financial model and never re-does module work. A re-run is only ever a *recommendation*, named with its module(s) and exact command (`rerun_command`).
- The outcome-review schema and all doctrine come from `frameworks/DECISION_LEDGER.md`; this command does not redefine them.
- Web-sourced numbers are always labeled with source + date and treated as indicative/unverified; if they cannot be verified, the field is `null` with a caveat — the review is still created.
- This command spawns no subagents and creates no feedback-loop agent, dashboard, or cohort report (those are Phase 4/5).
