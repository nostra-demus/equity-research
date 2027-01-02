#!/usr/bin/env python3
"""Checks AS (forecast-ledger overdue), AW (kill-criteria overdue), BR (forecast-resolution
reversal) and BT / BV / BZ (what a new review must settle, compare and explain; see their own blocks below): CLAUDE.md §19 — "a forecast that cannot be checked later is not a forecast" and "the engine
must be able to learn from being wrong" — §8, which holds a kill criterion to the same discipline ("a
required test the thesis must survive," not a closing caveat), and §3/§20, which forbid a later review
silently reversing an earlier confirmed/falsified verdict (a changed verdict is an error to CLASSIFY and
own, never to erase).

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
#
# A silent reversal stays OWED until some review owns it. Filed reviews are append-only, so the review that
# flipped the verdict cannot be edited: a LATER review closes the finding by recording the standing verdict
# with a `supersedes_prior_resolution` whose `prior_status` is the opposite (overturned) verdict and whose
# `reason` is real. Without that path a surfaced reversal could never be cleared — a permanent alarm, which
# trains the reader to ignore the list.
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

def _br_owns_standing_verdict(row, status):
    """True iff the row explains why `status` stands over the OPPOSITE verdict — stricter than
    `_br_acknowledged`, because it settles an EARLIER review's silence: `prior_status` must name the
    overturned verdict, so an unrelated or copied-forward block never closes a finding."""
    return (_br_acknowledged(row)
            and _review_norm(row["supersedes_prior_resolution"].get("prior_status")) in _BR_DIRECTIONAL
            and _review_norm(row["supersedes_prior_resolution"].get("prior_status")) != status)

def eval_br_forecast_resolution_reversal(forecast_ledger, reviews):
    """Check BR. Returns None (ledger/reviews absent or malformed → inapplicable) or a list of findings,
    one per directional reversal (confirmed→falsified or falsified→confirmed) across a run's STANDING
    outcome reviews. Pure — no clock, no I/O. Each finding:

        {ledger_index, from_status, from_date, to_status, to_date, acknowledged, description}

    `acknowledged` is True when the reversing review row owns the flip via `supersedes_prior_resolution`
    (an auditable, documented self-correction — the engine openly changing its mind, which is the DESIRED
    behaviour, not a defect), or when a LATER standing review owns the standing verdict (see
    `_br_owns_standing_verdict`). An unacknowledged reversal is a silent contradiction a human must adjudicate.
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
    revs = [r for r in reviews if isinstance(r, dict)]
    # Collapse same-date/same-window correction versions to the highest _vN (the standing review).
    revs.sort(key=lambda r: (str(r.get("review_date") or ""), _review_version(r.get("_basename")),
                             str(r.get("_basename") or "")))
    standing = {}
    for r in revs:
        standing[(str(r.get("review_date") or ""), _review_norm(r.get("review_window")))] = r
    srevs = sorted(standing.values(),
                   key=lambda r: (str(r.get("review_date") or ""), _review_version(r.get("_basename")),
                                  str(r.get("_basename") or "")))
    last_dir = {}  # ledger index -> (directional status, review_date) most recently recorded
    findings = []

    def _describe(f, how):
        i = f["ledger_index"]
        pred = str((fl[i].get("prediction") if isinstance(fl[i], dict) else "") or "")[:110]
        f["description"] = (f"forecast_ledger[{i}] resolution reversed — the {f['from_date'] or 'undated'} review "
                            f"recorded '{f['from_status']}', the {f['to_date'] or 'undated'} review recorded "
                            f"'{f['to_status']}'{how}: {pred}")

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
            if _br_owns_standing_verdict(row, st):
                for f in findings:
                    if f["ledger_index"] == i and not f["acknowledged"]:
                        f["acknowledged"] = True
                        _describe(f, f" (acknowledged by the {date or 'undated'} review via supersedes_prior_resolution)")
            prev = last_dir.get(i)
            if prev and prev[0] != st:
                ack = _br_acknowledged(row)
                f = {"ledger_index": i, "from_status": prev[0], "from_date": prev[1] or None,
                     "to_status": st, "to_date": date or None, "acknowledged": ack}
                _describe(f, " (acknowledged via supersedes_prior_resolution)" if ack
                          else "; the later review overwrites the earlier verdict with no "
                               "supersedes_prior_resolution — a silent contradiction, adjudicate (§3/§20)")
                findings.append(f)
            last_dir[i] = (st, date)
    return findings

def forecast_reversals_open(forecast_ledger, reviews):
    """Check BR as "needs attention" rows — the UNACKNOWLEDGED reversals only, in the same row shape AS/AW
    return, for `/research:track` and its TypeScript port `forecastReversalsOpen` (ui/server/src/outputs.ts,
    GET /api/calls). `due_date` is the reversing review's date: the day the contradiction entered the record."""
    return [{"due_date": f["to_date"] or "", "description": f["description"],
             "last_review": {"date": f["to_date"], "status": f["to_status"]},
             "contradicted_resolution": {"status": f["from_status"], "date": f["from_date"]}}
            for f in eval_br_forecast_resolution_reversal(forecast_ledger, reviews) or []
            if not f["acknowledged"]]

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

# ---- AW × filed reviews: a kill criterion is settled in reviews/*_decision_review*.json -------------
# decision_record.json is immutable, so — exactly like a forecast — a kill criterion can only ever be
# CHECKED in an outcome review. Until this linkage existed AW never read the reviews at all: a criterion a
# review had explicitly tested still read "never checked" forever (NU_2026-09-01: the 2026-11-14 and
# 2026-12-09 reviews both recorded kill_criteria[1] `not triggered` against the Q3 print, and AW kept
# reporting it unchecked), while eval.py told the operator to "record it in risk_results" — a field AW
# never looked at. Reviews carry `kill_criteria_results[]` (frameworks/DECISION_LEDGER.md §8): one row per
# kill criterion, joined by its 1-based `criterion_index` or by condition text identical (whitespace-
# collapsed, case-folded) to exactly ONE criterion — never by array position.
#
# Settling is deliberately narrow, so the learning loop cannot be quieted by a premature or vague read:
#   * only `not triggered` or `triggered` settle — `not assessable`, `still open` or any other text keeps
#     the criterion owed (annotated with the last read);
#   * only a review dated ON/AFTER the criterion's monitor date settles it — a "not triggered" written
#     before the event it waits on is not a check of that event;
#   * a `triggered` read settles only when that same review calls the thesis `broken` or `at-risk`. A
#     fired kill criterion under an `on-track`/`confirmed` thesis is a self-contradiction (§3/§8: the
#     disconfirming test fired and the verdict ignored it), surfaced for a human to adjudicate.
# The latest standing review wins (same date/_vN ordering as check AS).
KC_SETTLED = ("not triggered", "triggered")
KC_TRIGGERED_ACTED = ("broken", "at-risk")

def review_kill_criteria_links(kill_criteria, reviews):
    """{criterion index: {"status", "review_date", "thesis_status"}} — the LATEST review row that
    deliberately refers to each kill criterion. Pure; malformed rows are simply unlinked."""
    if not isinstance(kill_criteria, list) or not isinstance(reviews, list):
        return {}
    n = len(kill_criteria)
    keys = [_review_norm(_kc_criterion_text(e)) for e in kill_criteria]
    counts = {}
    for k in keys:
        if k:
            counts[k] = counts.get(k, 0) + 1
    by_text = {k: i for i, k in enumerate(keys) if k and counts[k] == 1}
    revs = [r for r in reviews if isinstance(r, dict)]
    revs.sort(key=lambda r: (str(r.get("review_date") or ""), _review_version(r.get("_basename")),
                             str(r.get("_basename") or "")))
    out = {}
    for r in revs:
        rows = r.get("kill_criteria_results")
        if not isinstance(rows, list):
            continue
        for row in rows:
            if not isinstance(row, dict):
                continue
            idx = row.get("criterion_index")
            # integral float accepted for parity with the TS port (JSON `2.0` is the number 2 in JS)
            if isinstance(idx, float) and idx.is_integer():
                idx = int(idx)
            if isinstance(idx, int) and not isinstance(idx, bool) and 1 <= idx <= n:
                i = idx - 1
            else:
                i = by_text.get(_review_norm(_kc_criterion_text(row)))
            if i is None:
                continue
            out[i] = {"status": _review_norm(row.get("status")) or "unset",
                      "review_date": str(r.get("review_date") or ""),
                      "thesis_status": _review_norm(r.get("thesis_status"))}
    return out

def eval_aw_kill_criteria_overdue(kill_criteria, today, reviews=None):
    """Check AW. Reuses eval_as_forecast_overdue's date-extraction against each kill_criteria
    entry's free-text `monitor` field (kill_criteria carries no structured due-date field of its
    own). Returns None (undateable / empty / malformed) or a list of overdue descriptions.
    `reviews` (optional list of parsed review dicts) lets a filed outcome review's
    `kill_criteria_results[]` settle a criterion — see the linkage block above. Omitted →
    criteria-only behaviour, unchanged."""
    if kill_criteria is not None and not isinstance(kill_criteria, list):
        return None
    kc = kill_criteria or []
    if not kc or not isdate(today):
        return None
    links = review_kill_criteria_links(kc, reviews) if reviews else {}
    out = []
    for i, e in enumerate(kc):
        crit = _kc_criterion_text(e)[:110] or "<empty criterion>"
        link = links.get(i)
        mon = _kc_monitor_text(e)
        due = due_date_from_text(mon) if mon else None
        passed = bool(due) and due < today
        # strict zero-padded YYYY-MM-DD only (parity with the TS port): lexical compares are date compares
        dated_review = (bool(link) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", link["review_date"]) is not None
                        and isdate(link["review_date"]))
        # A fired criterion under an intact thesis is a contradiction whatever the monitor says — it must
        # surface even when the monitor is undateable (an event-based trigger) or its date is still ahead.
        if dated_review and link["status"] == "triggered" and link["thesis_status"] not in KC_TRIGGERED_ACTED:
            desc = (f"kill_criteria[{i}] was recorded TRIGGERED by the {link['review_date']} review, but that "
                    f"review's thesis_status is '{link['thesis_status'] or 'unset'}' — a fired kill criterion "
                    f"under an intact thesis is a contradiction; adjudicate (§3/§8): {crit}")
            out.append({"due_date": due if passed else link["review_date"], "description": desc,
                        "last_review": {"date": link["review_date"], "status": link["status"]}})
            continue
        if not mon:
            continue  # no monitor text (e.g. a legacy plain-string entry) — undateable, never flagged
        if not passed:
            continue
        after = dated_review and link["review_date"] >= due
        if after and link["status"] == "not triggered":
            continue  # checked against its event by a filed review
        if after and link["status"] == "triggered":
            continue  # fired, and the review acted on it (the intact-thesis case returned above)
        if link:
            when = "" if after else " — before the monitor event"
            desc = (f"kill_criteria[{i}] monitor event ({due}) has passed and is not settled "
                    f"[last reviewed {link['review_date'] or 'undated'}{when}: {link['status']}]: {crit}")
        else:
            desc = f"kill_criteria[{i}] monitor event ({due}) has passed and was never checked: {crit}"
        item = {"due_date": due, "description": desc}
        if link:
            item["last_review"] = {"date": link["review_date"] or None, "status": link["status"]}
        out.append(item)
    return out

# ---- check BT: a new outcome review must actually settle what it claims to (creation-time contract) ---
# AS, AW, BR and calibrate's `disputed_verdicts` all DETECT a review that settled nothing or rewrote an
# earlier verdict — after it is filed, when append-only rules mean it can no longer be fixed. Until this
# check the only thing between a review and `main` was a JSON syntax test. BT runs at the point the author
# can still correct the file: `scripts/decision_publication_gate.py` applies it to every NEW
# `analyses/<RUN>/reviews/*_decision_review*.json`, both before the cockpit seals a publication and in
# commit-run.sh. It reuses the AS/AW joins and BR's ownership rule, so a review that passes is one those
# readers can read. It tests only what the review asserts about itself; whether a verdict is RIGHT stays
# with the reviewer and /research:verify-evidence.
BT_DATE = "2026-12-26"
BT_FORECAST_STATUS = ("confirmed", "falsified", "expired", "still open", "not assessable")
BT_FORECAST_SETTLED = ("confirmed", "falsified", "expired")
BT_KILL_STATUS = KC_SETTLED + ("still open", "not assessable")
BT_THESIS_STATUS = ("on-track", "at-risk", "confirmed", "broken", "expired")
# The one filename shape every reader accepts (the cockpit's PUBLISHED_DECISION_REVIEW_BASENAME_RE).
_BT_BASENAME = re.compile(r"(\d{4}-\d{2}-\d{2})_([A-Za-z0-9-]{1,20})_decision_review(?:_v\d+)?\.json")

def _bt_strict_date(s):
    return isinstance(s, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", s) is not None and isdate(s)

def _bt_rows(rows, field, index_field, ledger_texts, row_text, statuses, issues):
    """Shared row contract for `forecast_results` / `kill_criteria_results`: exactly one object per ledger
    entry, joined by its explicit 1-based index, with a known status and evidence. Returns {0-based: row}."""
    n = len(ledger_texts)
    if rows is None and not n:
        return {}
    if not isinstance(rows, list):
        issues.append(f"{field} must be an array with one row per entry in the decision record ({n})")
        return {}
    out = {}
    for pos, row in enumerate(rows):
        at = f"{field}[{pos}]"
        if not isinstance(row, dict):
            issues.append(f"{at} is not an object")
            continue
        idx = row.get(index_field)
        if isinstance(idx, float) and idx.is_integer():
            idx = int(idx)  # the same integral-float tolerance as the AS/AW joins
        if not isinstance(idx, int) or isinstance(idx, bool) or not 1 <= idx <= n:
            issues.append(f"{at} has {index_field}={idx!r}; it must be the entry's 1-based position (1..{n})")
            continue
        i = idx - 1
        if i in out:
            issues.append(f"{at} repeats {index_field} {idx}")
            continue
        out[i] = row
        text = _review_norm(row_text(row))
        other = [j for j, t in enumerate(ledger_texts) if t and t == text]
        if other and i not in other:
            issues.append(f"{at} has {index_field} {idx} but its text is entry {other[0] + 1}'s — "
                          f"it would settle the wrong entry")
        if _review_norm(row.get("status")) not in statuses:
            issues.append(f"{at} has status {row.get('status')!r}; use one of {', '.join(statuses)}")
        if not isinstance(row.get("evidence"), str) or not any(c.isalnum() for c in row["evidence"]):
            issues.append(f"{at} has no evidence")
    missing = [i + 1 for i in range(n) if i not in out]
    if missing:
        issues.append(f"{field} has no valid row for {index_field} {', '.join(map(str, missing))} — "
                      f"an entry left out stays unsettled")
    return out

def _bt_earlier_verdicts(forecast_ledger, reviews, basename, date, window):
    """{ledger index: (settled status, review_date)} still standing from the reviews filed BEFORE this one.
    An earlier `_vN` of this same review is what it corrects, not an earlier verdict. A verdict that a
    review openly withdrew (BR's ownership rule) no longer stands."""
    n, by_text, by_sentence = _sentence_indexes(forecast_ledger)
    order = lambda r: (str(r.get("review_date") or ""), _review_version(r.get("_basename")),
                       str(r.get("_basename") or ""))
    me = (date, _review_version(basename), basename)
    standing = {}
    for r in sorted((r for r in reviews if isinstance(r, dict)), key=order):
        key = (str(r.get("review_date") or ""), _review_norm(r.get("review_window")))
        if order(r) < me and key != (date, _review_norm(window)):
            standing[key] = r
    out = {}
    for r in sorted(standing.values(), key=order):
        rows = r.get("forecast_results")
        for row in rows if isinstance(rows, list) else []:
            i = _forecast_row_target(row, n, by_text, by_sentence)
            if i is None:
                continue
            st = _review_norm(row.get("status"))
            if st in BT_FORECAST_SETTLED:
                out[i] = (st, str(r.get("review_date") or ""))
            elif _br_acknowledged(row):
                out.pop(i, None)
    return out

def eval_bt_review_settlement(record, review, basename, earlier_reviews):
    """Check BT. Returns None when the review predates the contract (by its filename date), else a list of
    violations (empty = the review settles what it says it settles). Pure — no clock, no I/O.
    `earlier_reviews` is the run's filed reviews (`load_run_reviews`); this file, if present, is ignored."""
    m = _BT_BASENAME.fullmatch(basename)
    if m and _bt_strict_date(m.group(1)) and m.group(1) < BT_DATE:
        return None
    if not isinstance(review, dict):
        return ["the review is not a JSON object"]
    if not isinstance(record, dict):
        return ["the run's decision_record.json is not a JSON object"]
    issues = []
    date, window = review.get("review_date"), review.get("review_window")
    if not m or not _bt_strict_date(m.group(1)):
        issues.append(f"file name {basename!r} must be <YYYY-MM-DD>_<window>_decision_review[_vN].json")
    elif date != m.group(1) or window != m.group(2):
        issues.append(f"review_date/review_window {date!r}/{window!r} do not match the file name "
                      f"({m.group(1)}/{m.group(2)})")
    thesis = _review_norm(review.get("thesis_status"))
    if thesis not in BT_THESIS_STATUS:
        issues.append(f"thesis_status {review.get('thesis_status')!r} is not one of {', '.join(BT_THESIS_STATUS)}")

    ledger = record.get("forecast_ledger")
    ledger = ledger if isinstance(ledger, list) else []
    rows = _bt_rows(review.get("forecast_results"), "forecast_results", "forecast_index",
                    [_review_norm(e.get("prediction")) if isinstance(e, dict) else "" for e in ledger],
                    lambda r: r.get("prediction"), BT_FORECAST_STATUS, issues)
    earlier = _bt_earlier_verdicts(ledger, earlier_reviews or [], basename, str(date or ""), window)
    for i, row in sorted(rows.items()):
        as_of = row.get("as_of")
        if not _bt_strict_date(as_of) or (_bt_strict_date(date) and as_of > date):
            issues.append(f"forecast {i + 1} has as_of {as_of!r}; it must be a YYYY-MM-DD date on or before the review")
        st, prior = _review_norm(row.get("status")), earlier.get(i)
        if prior and st != prior[0] and not (
                _br_acknowledged(row)
                and _review_norm(row["supersedes_prior_resolution"].get("prior_status")) == prior[0]):
            issues.append(f"forecast {i + 1} was settled '{prior[0]}' by the {prior[1] or 'undated'} review and is now "
                          f"'{st}' — carry the earlier verdict forward, or add supersedes_prior_resolution with "
                          f"prior_status '{prior[0]}' and the reason that read was wrong")

    criteria = record.get("kill_criteria")
    criteria = criteria if isinstance(criteria, list) else []
    kills = _bt_rows(review.get("kill_criteria_results"), "kill_criteria_results", "criterion_index",
                     [_review_norm(_kc_criterion_text(e)) for e in criteria],
                     _kc_criterion_text, BT_KILL_STATUS, issues)
    fired = [i + 1 for i, r in sorted(kills.items()) if _review_norm(r.get("status")) == "triggered"]
    if fired and thesis not in KC_TRIGGERED_ACTED:
        issues.append(f"kill criterion {', '.join(map(str, fired))} is 'triggered' but thesis_status is "
                      f"'{thesis or 'unset'}' — a fired kill criterion means broken or at-risk")
    return issues

# ---- check BV: a new outcome review is comparable with the market, or says why not (creation-time) ---------
# The scorer reads only `return_measurement`, and withholds a review whose block is missing or contradicts
# itself, without telling the author. Over half of the filed reviews that priced a stock carry no benchmark
# return; several had looked at the right index and refused it for "excluding dividends", though the stock
# leg excludes them too. `calibrate.resolve_return_measurement` stays the single judge of consistency.
BV_DATE = "2026-12-31"
_BV_WRONG_BASIS = re.compile(r"total[\s-]*return|exclud\w*\s+(?:the\s+)?dividend", re.IGNORECASE)
_BV_INDEX = re.compile(r"\bs\s*&\s*p\b|\bindex\b|\bbenchmark", re.IGNORECASE)

def eval_bv_review_comparison(record, review, basename, other_reviews):
    """Check BV. Returns None when the review predates the contract, else a list of violations. No clock,
    no network. `other_reviews` is the run's filed reviews (`load_run_reviews`); this file is ignored there."""
    m = _BT_BASENAME.fullmatch(basename)
    if m and _bt_strict_date(m.group(1)) and m.group(1) < BV_DATE:
        return None
    if not isinstance(record, dict) or not isinstance(review, dict):
        return []  # check BT already refuses it
    # Imported here: calibrate imports this module.
    from calibrate import resolve_return_measurement
    from market_prices import comparator_series
    history = [dict(r, _version=_review_version(r.get("_basename"))) for r in other_reviews or []
               if isinstance(r, dict) and r.get("_basename") != basename]
    review = dict(review, _version=_review_version(basename))
    block = review.get("return_measurement")
    if not isinstance(block, dict):
        return ["return_measurement is missing — the scorer reads nothing else, so this review could never be "
                "compared with the market; add the block (DECISION_LEDGER.md §8), with comparison_gap if a fact is missing"]
    measurement = resolve_return_measurement(record, review, history + [review])
    state = measurement["state"]
    if state == "reported_consistent":
        return []
    reasons = " ".join(str(r) for r in measurement["reasons"])
    if state == "reported_inconsistent":
        return [f"return_measurement contradicts itself or the frozen record, so the scorer would drop it: {reasons} "
                f"Correct the fact, or set that leg to null and say why in comparison_gap"]
    gap = block.get("comparison_gap")
    if not isinstance(gap, str) or not any(c.isalnum() for c in gap):
        return [f"no market comparison is recorded and return_measurement.comparison_gap does not say why. Missing: {reasons}"]
    # Only a sentence that turns down the INDEX on basis, and only when its leg is absent. The same words about
    # the stock ("only a total-return adjusted stock series was available") name a real missing fact.
    if (not isinstance(block.get("benchmark"), dict) and comparator_series(record.get("benchmark"))
            and any(_BV_WRONG_BASIS.search(s) and _BV_INDEX.search(s) for s in re.split(r"[.;]\s", gap))):
        return ["comparison_gap turns down the S&P 500 over dividends or total return, but this contract compares "
                "price change with price change; run scripts/fetch_market_feed.py --benchmark-leg and use its leg, or "
                "name the fact that is really missing"]
    return []

# ---- check BZ: a missed forecast says why it missed (creation-time) -----------------------------------------
# CLAUDE.md §20 asks for the cause of every wrong call, and two readers act on it: the calibration gate (leading
# error categories) and same-company memory. At landing, 11 of the 14 distinct forecasts the filed reviews had
# settled as a miss sat in a run where no review named any cause, because `error_taxonomy` describes the whole
# call and stays empty while the thesis is on track. So the cause belongs to the missed row itself.
BZ_DATE = "2027-01-04"
BZ_MISSED = ("falsified", "expired")
MISS_ERRORS = ("missing data", "stale data", "bad source", "bad extraction", "bad math", "bad base rate",
               "bad causal inference", "management deception", "exogenous shock", "timing error",
               "valuation multiple error", "ignored red flag")  # CLAUDE.md §20, word for word
MISS_NO_ERROR = "no process error shown"  # a 60% forecast misses 4 times in 10; a forced label would be hindsight

def miss_cause(row):
    """The missed `forecast_results` row's cause — one of MISS_ERRORS or MISS_NO_ERROR — else None: the row is
    not a miss, or its cause is absent, unknown, or has no reason."""
    if not isinstance(row, dict) or _review_norm(row.get("status")) not in BZ_MISSED:
        return None
    cause = row.get("miss_cause")
    if not isinstance(cause, dict):
        return None
    category, reason = _review_norm(cause.get("category")), cause.get("reason")
    if category not in MISS_ERRORS + (MISS_NO_ERROR,) or not isinstance(reason, str) or not any(c.isalnum() for c in reason):
        return None
    return category

def eval_bz_miss_cause(review, basename):
    """Check BZ. Returns None when the review predates the contract, else a list of violations. Pure. It tests
    that a cause is stated, not that it is the right one."""
    m = _BT_BASENAME.fullmatch(basename)
    if m and _bt_strict_date(m.group(1)) and m.group(1) < BZ_DATE:
        return None
    rows = review.get("forecast_results") if isinstance(review, dict) else None
    return [f"forecast {row.get('forecast_index')} is '{_review_norm(row.get('status'))}' but its miss_cause is "
            f"{row.get('miss_cause')!r}; record {{category, reason}} with category one of {', '.join(MISS_ERRORS)}, or "
            f"'{MISS_NO_ERROR}', and a reason"
            for row in (rows if isinstance(rows, list) else [])  # a malformed row is check BT's to refuse
            if isinstance(row, dict) and _review_norm(row.get("status")) in BZ_MISSED and miss_cause(row) is None]
