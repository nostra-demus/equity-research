#!/usr/bin/env python3
"""Checks AS (forecast-ledger overdue), AW (kill-criteria overdue) and BR (forecast-resolution
reversal): CLAUDE.md §19 — "a forecast that cannot be checked later is not a forecast" and "the engine
must be able to learn from being wrong" — §8, which holds a kill criterion to the same discipline ("a
required test the thesis must survive," not a closing caveat), and §3/§20, which forbid a later review
silently reversing an earlier confirmed/falsified verdict (a changed verdict is an error to CLASSIFY and
own, never to erase). Check BS holds the review's one-word `thesis_status` to the same §3 rule: an
`on-track`/`confirmed` status must name, on the row, why each forecast the review itself marks `falsified`
does not overturn it.

Side-effect-free, importable, doctrine logic — extracted from `scripts/eval.py` so the SAME
detection functions can run in more than one place, the same closure already done for the §10
scenario-integrity detectors (`scripts/scenario_integrity_checks.py`):

1. **Retrospective** — `scripts/eval.py` imports these to grade already-committed runs (checks AS
   and AW), as it always has.
2. **Live** — `.claude/commands/research/track.md`'s aggregator imports these directly (no
   duplicated date-parsing logic) so the calls-tracker dashboard and `GET /api/calls` (see the
   byte-identical TypeScript port in `ui/server/src/outputs.ts`) surface overdue forecasts and
   kill criteria without anyone having to remember to run `/research:eval` first (PR #435's
   "suggested next improvement").

`eval.py` cannot be imported directly for this: it runs its whole suite and calls `sys.exit()` at
module scope with no `if __name__ == "__main__":` guard, so importing it executes the CLI. This
module has no such side effect — importing it only defines functions.

Each `eval_*` function is pure: given the ledger/criteria list and `today` (an injected ISO date,
never read from the clock internally), it returns `None` when the input is absent/malformed/
inapplicable, or a list of overdue description strings (empty = nothing due).
"""
import re
import os
import glob
import json
import datetime

def isdate(s):
    try:
        datetime.date.fromisoformat(s)
        return True
    except Exception:
        return False

_MONTHS = {m: i + 1 for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}

def due_date_from_text(text):
    """The date a window CLOSES, read out of free text (the ledger's own convention, e.g. 'Q2 2026
    earnings July 31, 2026' / 'FY2026 results release (~March 2027)'). ISO date, 'Month DD, YYYY',
    bare 'Month YYYY' (closes on the 28th, the only day every month has), or an approximate
    'early/mid/late YYYY' (read at its latest plausible close). None if undateable."""
    tw = str(text or "")
    # A RANGE ('2026-11-01 to 2026-11-30') closes on its SECOND date. Reading the first one calls the
    # forecast due on the day its window opens — a false "overdue" for the whole length of the window.
    m = re.search(r"\d{4}-\d{2}-\d{2}\s*(?:to|through|thru|until|till|[-–—/])\s*(\d{4}-\d{2}-\d{2})", tw, re.I)
    if m and isdate(m.group(1)):
        return m.group(1)
    m = re.search(r"(\d{4})-(\d{2})-(\d{2})", tw)
    if m and isdate(m.group(0)):
        return m.group(0)
    m = re.search(r"([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})", tw)
    if m and m.group(1)[:3].lower() in _MONTHS:
        cand = f"{m.group(3)}-{_MONTHS[m.group(1)[:3].lower()]:02d}-{int(m.group(2)):02d}"
        # validate the constructed date: 'Feb 30, 2026' matches the regex but is not a real
        # calendar date — an unvalidated invalid date must not be returned as a due date.
        if isdate(cand):
            return cand
    m = re.search(r"([A-Za-z]{3,9})\s+(\d{4})", tw)
    if m and m.group(1)[:3].lower() in _MONTHS:
        return f"{m.group(2)}-{_MONTHS[m.group(1)[:3].lower()]:02d}-28"
    # The ledger's approximate form ('~mid-2026', 'By mid-2028', 'late 2027'). An approximate window is
    # read at its LATEST plausible close — early = end of April, mid = end of August, late/end = year end —
    # so a forecast is never called overdue while the phrase could still be running, but is no longer
    # dropped as undated once the whole span has passed.
    m = re.search(r"\b(early|mid|late|end)(?:[-\s]+of)?[-\s]+(\d{4})\b", tw, re.I)
    if m:
        return f"{m.group(2)}-{ {'early': '04-30', 'mid': '08-31', 'late': '12-31', 'end': '12-31'}[m.group(1).lower()]}"
    return None

def _as_due_date(entry):
    """forecast_ledger's own due date: prefers an explicit resolve/due field, then the explicit
    `window_end`, else free-text time_window."""
    for k in ("resolves_on", "due_date", "resolve_by"):
        v = entry.get(k)
        if isdate(v):
            return v
    # `window_end` is the ledger's own machine-readable close ('2026-11-30' or '2026-11-30T23:59:59Z').
    # It outranks the free text: the window is open until it ends, whatever date the text mentions first.
    we = entry.get("window_end")
    if isinstance(we, str) and isdate(we[:10]):
        return we[:10]
    return due_date_from_text(entry.get("time_window"))

AS_RESOLVED = ("confirmed", "falsified", "expired", "resolved", "closed", "superseded", "void", "withdrawn")

# ---- review linkage (the learning loop's read-back) -------------------------------------------------
# decision_record.json is immutable after publication (frameworks/DECISION_LEDGER.md), so its
# forecast_ledger[].status stays `open` forever. The RESOLUTION of a forecast lives in the append-only
# outcome reviews (`reviews/*_decision_review*.json`, `forecast_results[]`, written by
# /research:review-decisions). A ledger-only AS can therefore never clear: on 2026-11-12 it reported 44
# "unresolved" forecasts of which 12 had already been confirmed/falsified/expired by a filed review —
# false alarms that bury the genuinely unchecked ones in the cockpit's "needs attention" list.
#
# The link is deliberately CONSERVATIVE (§24 — prefer omission to a mis-attributed resolution): a review
# row resolves ledger entry i only through (a) an explicit 1-based `forecast_index`, (b) a deliberate
# 'forecast #N' / 'prediction #N' token, or (c) prediction text identical (trimmed, case-folded) to
# exactly ONE ledger row. No positional guess (forecast_results is routinely a re-ordered subset) and no
# fuzzy text match. After those existing routes, one terminal ASCII full stop may differ only when
# the sentence key is unique across EVERY ledger row. The pure fallback below is also reused by
# scripts/calibrate.py; caller normalization and reference precedence remain reader-specific. This
# module stays dependency-free (commit-run.sh's prewrite workspace copies just eval.py +
# data_need_contract.py + this file).
#
# The LATEST review that mentions an entry speaks for it (a later review supersedes an earlier read,
# as in calibrate). If that latest read is unresolved but an EARLIER review had resolved it, the entry
# stays flagged and the description names the contradiction — a resolution silently walked back is a
# learning-loop defect a human must adjudicate (§3: do not average away contradictions), not a clear.

def _review_norm(s):
    return " ".join(s.split()).lower() if isinstance(s, str) else ""

def forecast_sentence_key(normalized_prediction):
    """Fallback key for an already caller-normalized prediction. Remove only one terminal ASCII
    full stop; never trim again, normalize other punctuation, or accept a punctuation-only claim."""
    if not isinstance(normalized_prediction, str):
        return ""
    sentence = normalized_prediction.removesuffix(".")
    return sentence if sentence and any(ch.isalnum() for ch in sentence) else ""


def unique_forecast_sentence_targets(normalized_predictions):
    """Map each unique sentence key to its original ledger index. Include EVERY original row;
    callers must not pre-filter rows by probability, status, or scoring eligibility."""
    counts, targets = {}, {}
    for i, prediction in enumerate(normalized_predictions):
        key = forecast_sentence_key(prediction)
        if key:
            counts[key] = counts.get(key, 0) + 1
            targets[key] = i
    return {key: i for key, i in targets.items() if counts[key] == 1}


_REF_RE = re.compile(r"(?:forecast|prediction|fc)\s*#\s*(\d+)|^#\s*(\d+)$")

def _review_version(name):
    m = re.search(r"_v(\d+)\.json$", str(name or ""), re.I)
    return int(m.group(1)) if m else 1

def _sentence_indexes(forecast_ledger):
    """Shared ledger→review matching indexes (DRY): the row count plus the exact-text and unique-sentence
    maps that `_forecast_row_target` resolves a review row against. Used by `review_forecast_links` (check
    AS) and `eval_br_forecast_resolution_reversal` (check BR) so both join a review to a ledger entry by
    the one conservative rule. Non-list input yields empty maps (n=0)."""
    fl = forecast_ledger if isinstance(forecast_ledger, list) else []
    n = len(fl)
    normalized_predictions = [
        _review_norm(e.get("prediction")) if isinstance(e, dict) else "" for e in fl]
    counts = {}
    for k in normalized_predictions:
        if k:
            counts[k] = counts.get(k, 0) + 1
    by_sentence = unique_forecast_sentence_targets(normalized_predictions)
    by_text = {k: i for i, k in enumerate(normalized_predictions) if k and counts[k] == 1}
    return n, by_text, by_sentence


def _forecast_row_target(row, n, by_text, by_sentence):
    """The 0-based ledger index a single `forecast_results` row resolves to, or None. The conservative
    join documented above: explicit 1-based `forecast_index`, then identical unique prediction text, then
    a deliberate `forecast #N` token, then the unique-sentence-key fallback. No positional guess."""
    if not isinstance(row, dict):
        return None
    idx = row.get("forecast_index")
    # integral float accepted for parity with the TS port (JSON `2.0` is the number 2 in JS)
    if isinstance(idx, float) and idx.is_integer():
        idx = int(idx)
    if isinstance(idx, int) and not isinstance(idx, bool) and 1 <= idx <= n:
        return idx - 1
    k = _review_norm(row.get("prediction"))
    if k in by_text:
        return by_text[k]
    m = _REF_RE.search(k)
    if m:
        j = int(m.group(1) or m.group(2))
        if 1 <= j <= n:
            return j - 1
    return by_sentence.get(forecast_sentence_key(k))


def review_forecast_links(forecast_ledger, reviews):
    """{ledger index: {"status", "review_date", "earlier_resolution": (status, date) | None}} for every
    ledger entry some review row deliberately refers to. `reviews` is a list of parsed review dicts; an
    optional `_basename` key orders same-day append-only corrections (`_v2`). Pure; never raises on
    malformed input (a malformed row is simply unlinked).

    `earlier_resolution` carries ONLY a resolved→UNRESOLVED walk-back (a settled forecast re-opened or
    downgraded to `not assessable`): the moment the latest status is itself resolved it is cleared, so a
    resolved→resolved *reversal* (confirmed↔falsified) is invisible here by design — that one is check
    BR's job (`eval_br_forecast_resolution_reversal`), which this function must not change."""
    if not isinstance(forecast_ledger, list) or not isinstance(reviews, list):
        return {}
    n, by_text, by_sentence = _sentence_indexes(forecast_ledger)

    def _target(row):
        return _forecast_row_target(row, n, by_text, by_sentence)

    revs = [r for r in reviews if isinstance(r, dict)]
    revs.sort(key=lambda r: (str(r.get("review_date") or ""), _review_version(r.get("_basename")),
                             str(r.get("_basename") or "")))
    out = {}
    for r in revs:
        date = str(r.get("review_date") or "")
        rows = r.get("forecast_results")
        if not isinstance(rows, list):
            continue
        for row in rows:
            if not isinstance(row, dict):
                continue
            i = _target(row)
            if i is None:
                continue
            st = _review_norm(row.get("status")) or "unset"
            prev = out.get(i)
            earlier = prev["earlier_resolution"] if prev else None
            if prev and prev["status"] in AS_RESOLVED:
                earlier = (prev["status"], prev["review_date"])
            if st in AS_RESOLVED:
                earlier = None
            out[i] = {"status": st, "review_date": date, "earlier_resolution": earlier}
    return out

def load_run_reviews(run_root):
    """Parsed `reviews/*_decision_review*.json` dicts for one run folder, each tagged with its
    `_basename` (orders same-day `_vN` corrections). Unreadable / non-object files are skipped — a
    malformed file is not a completed review. Reads only; never writes."""
    out = []
    for f in sorted(glob.glob(os.path.join(str(run_root or ""), "reviews", "*_decision_review*.json"))):
        try:
            with open(f, encoding="utf-8") as fh:
                j = json.load(fh)
        except Exception:
            continue
        if isinstance(j, dict):
            out.append(dict(j, _basename=os.path.basename(f)))
    return out

def eval_as_forecast_overdue(forecast_ledger, today, reviews=None):
    """Check AS. Returns None (undateable / empty ledger) or a list of overdue descriptions (empty =
    none due). Pure — `today` is injected so the result is deterministic and callers need no clock.
    `reviews` (optional list of parsed review dicts) lets a filed outcome review settle an entry —
    see the review-linkage block above. Omitted → ledger-only behaviour, unchanged."""
    if forecast_ledger is not None and not isinstance(forecast_ledger, list):
        return None
    fl = forecast_ledger or []
    if not fl or not isdate(today):
        return None
    links = review_forecast_links(fl, reviews) if reviews else {}
    out = []
    for i, e in enumerate(fl):
        if not isinstance(e, dict):
            continue
        status = str(e.get("status") or e.get("outcome") or "").strip().lower()
        # EXACT membership, not substring — see scripts/eval.py's AS check for why a substring test
        # (e.g. 'unresolved' contains 'resolved') would silently settle a still-open forecast.
        if status in AS_RESOLVED:
            continue
        link = links.get(i)
        if link and link["status"] in AS_RESOLVED:
            continue  # resolved by a filed outcome review
        due = _as_due_date(e)
        if not due or due >= today:
            continue
        pred = str(e.get("prediction") or "")[:110]
        desc = f"forecast_ledger[{i}] came due {due} and is still unresolved (status {status or 'unset'}): {pred}"
        if link:
            desc += f" [last reviewed {link['review_date'] or 'undated'}: {link['status']}"
            if link["earlier_resolution"]:
                es, ed = link["earlier_resolution"]
                desc += (f"; CONTRADICTION — the {ed or 'undated'} review recorded '{es}', "
                         f"walked back by the later review; adjudicate")
            desc += "]"
        item = {"due_date": due, "description": desc}
        if link:
            item["last_review"] = {"date": link["review_date"] or None, "status": link["status"]}
            if link["earlier_resolution"]:
                item["contradicted_resolution"] = {"status": link["earlier_resolution"][0],
                                                   "date": link["earlier_resolution"][1] or None}
        out.append(item)
    return out

# ---- check BR: forecast resolution reversal (the learning loop's honesty test) ----------------------
# A forecast's DIRECTIONAL verdict can reverse between outcome reviews — one review calls it `confirmed`,
# a later review calls it `falsified` (or vice-versa). Both endpoints are "resolved", so check AS (which
# only re-flags a forecast whose LATEST read is unresolved) never sees it, and the calibrator scores the
# LATEST review (scripts/calibrate.py `latest_review`). The net effect: a later review can silently rewrite
# a recorded MISS into a HIT — removing a 0 from the Brier sample and flattering the scoreboard — with no
# trace. This is the exact failure §19 exists to prevent ("the engine must be able to learn from being
# wrong"): a forecast the engine quietly un-fails is a forecast it never learns from. §3 forbids averaging
# away contradictions; §20 says a changed verdict is an error to CLASSIFY, not to erase. A review is
# ALLOWED to reverse a prior verdict — new evidence genuinely flips calls — but it must OWN the reversal:
# the reversing forecast_results row carries `supersedes_prior_resolution` naming the earlier read and why
# it changed (a §20 error class). Acknowledged → a documented correction (good). Unacknowledged → a silent
# contradiction a human must adjudicate. Only confirmed↔falsified count; expired/void/withdrawn/superseded
# are administrative closes, not an opposite factual verdict, and are out of scope (no false positives).
_BR_DIRECTIONAL = ("confirmed", "falsified")

def _br_acknowledged(row):
    """True iff a reversing `forecast_results` row documents its reversal: a `supersedes_prior_resolution`
    object carrying a non-empty free-text `reason` (why the earlier verdict changed). Presence + a real
    reason only — the human (and /research:verify-evidence) judge whether the reason is sound; the machine
    only insists the reversal is OWNED rather than silent."""
    if not isinstance(row, dict):
        return False
    sup = row.get("supersedes_prior_resolution")
    if not isinstance(sup, dict):
        return False
    reason = sup.get("reason")
    return isinstance(reason, str) and any(ch.isalnum() for ch in reason)

def eval_br_forecast_resolution_reversal(forecast_ledger, reviews):
    """Check BR. Returns None (ledger/reviews absent or malformed → inapplicable) or a list of findings,
    one per directional reversal (confirmed→falsified or falsified→confirmed) across a run's STANDING
    outcome reviews. Pure — no clock, no I/O. Each finding:

        {ledger_index, from_status, from_date, to_status, to_date, acknowledged, description}

    `acknowledged` is True when the reversing review row owns the flip via `supersedes_prior_resolution`
    (an auditable, documented self-correction — the engine openly changing its mind, which is the DESIRED
    behaviour, not a defect). An unacknowledged reversal is a silent contradiction a human must adjudicate.
    ADVISORY by construction, exactly like checks AS/AW (the §19 overdue family): outcome reviews are the
    data stream (`frameworks/DECISION_LEDGER.md` §25 — committed straight to `main`, never behind the code
    CI gate), so BR surfaces the reversal for adjudication; it never turns a code PR red for a review-data
    defect. The forward fix is the authoring rule in /research:review-decisions.

    `reviews` is a list of parsed review dicts (each optionally carrying `_basename` to order same-day
    `_vN` corrections). Same conservative ledger join as check AS. Among same (review_date, review_window)
    only the highest `_vN` correction stands — a `_v2` that corrects a `_v1` is the append-only correction
    mechanism, not an unacknowledged reversal."""
    if forecast_ledger is not None and not isinstance(forecast_ledger, list):
        return None
    if not isinstance(reviews, list):
        return None
    fl = forecast_ledger or []
    n, by_text, by_sentence = _sentence_indexes(fl)
    # Collapse same-date/same-window correction versions to the highest _vN (the standing review).
    srevs = _standing_reviews(reviews)
    last_dir = {}  # ledger index -> (directional status, review_date) most recently recorded
    findings = []
    for r in srevs:
        date = str(r.get("review_date") or "")
        rows = r.get("forecast_results")
        if not isinstance(rows, list):
            continue
        for row in rows:
            i = _forecast_row_target(row, n, by_text, by_sentence)
            if i is None:
                continue
            st = _review_norm(row.get("status"))
            if st not in _BR_DIRECTIONAL:
                continue
            prev = last_dir.get(i)
            if prev and prev[0] != st:
                ack = _br_acknowledged(row)
                pred = str((fl[i].get("prediction") if isinstance(fl[i], dict) else "") or "")[:110]
                desc = (f"forecast_ledger[{i}] resolution reversed — the {prev[1] or 'undated'} review "
                        f"recorded '{prev[0]}', the {date or 'undated'} review recorded '{st}'")
                desc += (" (acknowledged via supersedes_prior_resolution)" if ack
                         else "; the later review overwrites the earlier verdict with no "
                              "supersedes_prior_resolution — a silent contradiction, adjudicate (§3/§20)")
                desc += f": {pred}"
                findings.append({"ledger_index": i, "from_status": prev[0], "from_date": prev[1] or None,
                                 "to_status": st, "to_date": date or None, "acknowledged": ack,
                                 "description": desc})
            last_dir[i] = (st, date)
    return findings

def _standing_reviews(reviews):
    """The STANDING reviews, oldest first: among same (review_date, review_window) only the highest
    `_vN` correction survives (the append-only correction mechanism). Shared by checks BR and BS."""
    revs = [r for r in reviews if isinstance(r, dict)]
    key = lambda r: (str(r.get("review_date") or ""), _review_version(r.get("_basename")),
                     str(r.get("_basename") or ""))
    standing = {}
    for r in sorted(revs, key=key):
        standing[(str(r.get("review_date") or ""), _review_norm(r.get("review_window")))] = r
    return sorted(standing.values(), key=key)

# ── Check BS — the thesis status adjudicates its own falsified forecasts (§3) ─────────────────────────
# `thesis_status` is the one-word verdict every downstream reader consumes: /research:calibrate reads the
# LATEST review's status, the pre-mortem audit-of-the-auditor grades `confirmed` as vindication, and the
# research memory stores it as the episode outcome. Nothing tied that word to the review's OWN forecast
# results, so a review could record a forecast `falsified` and still call the thesis `on-track` or even
# `confirmed` without a word on why (committed: EMAAR_2026-07-10's 30d review — `confirmed` at 30 days
# with its one earnings forecast falsified and four of six still open; NHY_2026-07-19's 90d review —
# `on-track` with two of four resolved forecasts falsified). CLAUDE.md §3: "adjudicate the number that
# disagrees, by name", and `confirmed` is a claim about evidence strength. A falsified forecast does not
# have to change the status — a peripheral miss can leave the core thesis intact — but the review must
# SAY so on the row: `thesis_status_adjudication: {reason}`. Only the latest standing review is checked:
# it is the one the calibrator, the memory and the next reviewer read, and the only one a new review can fix
# (earlier reviews are append-only history). Advisory by construction, exactly like AS/AW/BR.
_BS_FAVOURABLE = ("on-track", "confirmed")

def _bs_adjudicated(row):
    adj = row.get("thesis_status_adjudication") if isinstance(row, dict) else None
    reason = adj.get("reason") if isinstance(adj, dict) else None
    return isinstance(reason, str) and any(ch.isalnum() for ch in reason)

def eval_bs_thesis_status_adjudication(reviews):
    """Check BS. Returns None (reviews absent/malformed → inapplicable) or a list of findings for the
    LATEST standing review: one per `forecast_results` row the review itself marks `falsified` while its
    `thesis_status` is `on-track` or `confirmed`. Pure — no clock, no I/O. Each finding:

        {review, review_date, thesis_status, prediction, acknowledged, description}

    `acknowledged` is True when the row carries `thesis_status_adjudication` with a non-empty `reason`
    (the review named the disagreeing forecast and said why it does not overturn the status — §3). Only
    unacknowledged findings are defects; a human judges whether a given reason is sound."""
    if not isinstance(reviews, list):
        return None
    srevs = _standing_reviews(reviews)
    if not srevs:
        return []
    r = srevs[-1]
    status = _review_norm(r.get("thesis_status"))
    rows = r.get("forecast_results")
    if status not in _BS_FAVOURABLE or not isinstance(rows, list):
        return []
    name = str(r.get("_basename") or r.get("review_date") or "latest review")
    findings = []
    for row in rows:
        if not isinstance(row, dict) or _review_norm(row.get("status")) != "falsified":
            continue
        ack = _bs_adjudicated(row)
        pred = str(row.get("prediction") or row.get("forecast") or "<unnamed forecast>")[:110]
        desc = f"{name}: thesis_status '{status}' while its own forecast_results marks '{pred}' falsified"
        desc += (" (adjudicated via thesis_status_adjudication)" if ack
                 else " with no thesis_status_adjudication — name why this miss does not overturn the "
                      "status, or change the status (§3 adjudicate the number that disagrees)")
        findings.append({"review": name, "review_date": r.get("review_date"), "thesis_status": status,
                         "prediction": pred, "acknowledged": ack, "description": desc})
    return findings

def _kc_monitor_text(entry):
    if isinstance(entry, dict):
        for f in ("monitor", "monitor_via"):
            v = entry.get(f)
            if isinstance(v, str) and v.strip():
                return v.strip()
    return ""

def _kc_criterion_text(entry):
    if isinstance(entry, str):
        return entry.strip()
    if isinstance(entry, dict):
        for f in ("criterion", "condition", "trigger", "what_invalidates", "kill_criterion", "description", "text"):
            v = entry.get(f)
            if isinstance(v, str) and v.strip():
                return v.strip()
    return ""

def eval_aw_kill_criteria_overdue(kill_criteria, today):
    """Check AW. Reuses eval_as_forecast_overdue's date-extraction against each kill_criteria
    entry's free-text `monitor` field (kill_criteria carries no structured due-date field of its
    own). Returns None (undateable / empty / malformed) or a list of overdue descriptions."""
    if kill_criteria is not None and not isinstance(kill_criteria, list):
        return None
    kc = kill_criteria or []
    if not kc or not isdate(today):
        return None
    out = []
    for i, e in enumerate(kc):
        mon = _kc_monitor_text(e)
        if not mon:
            continue  # no monitor text (e.g. a legacy plain-string entry) — undateable, never flagged
        due = due_date_from_text(mon)
        if not due or due >= today:
            continue
        crit = _kc_criterion_text(e)[:110] or "<empty criterion>"
        out.append({"due_date": due,
                    "description": f"kill_criteria[{i}] monitor event ({due}) has passed and was never checked: {crit}"})
    return out
