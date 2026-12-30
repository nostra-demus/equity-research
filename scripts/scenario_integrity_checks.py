#!/usr/bin/env python3
"""§10 scenario-integrity detectors: the span check and the conjunction-disclosure check
(CLAUDE.md §10), plus the cross-module sign-check presence gate (synthesizer.md Step 3b /
HARD GATE 7), the §10 HARD GATE 13 probability-basis presence/form check, the HARD GATE 11
kill-criteria trigger-test schema-presence check, the §19 / DECISION_LEDGER §6 forecast-
resolvability check, and the §8 bear-case / bull-case sanity checks (checks BA, AM, AR, AO —
each moved here from `scripts/eval.py`, where it was defined but never imported into the live
gate; see each check's own comment block below for why).

Side-effect-free, importable, doctrine logic — extracted from `scripts/eval.py` (checks
AT/AU/AV) so the SAME detection functions can run in TWO places instead of one:

1. **Retrospective** — `scripts/eval.py` imports these to grade already-committed runs
   (checks AT/AU/AV), as it always has.
2. **Live, pre-publish** — `/research:full` Step 10B.1 (the deterministic finish-gate that
   also runs on every `/research:rerun`, per fix F-RRGATE) imports these to check a thesis
   BEFORE it ships, stamping `final_thesis.md` PROVISIONAL on a violation instead of relying
   on a human remembering to run `eval.py` afterward — the same closure already done for the
   §24 rejector-filter caps (`rating_caps.py`), the Headline Scorecard / red-flag severity
   reconciliation (`headline_checks.py`), and the valuation-summary sidecar
   (`valuation_summary_checks.py`).

CLAUDE.md §10 exists BECAUSE of a real miss: an AMZN 2026-07-10 scenario set (bull +3.6% /
base -11.9% / bear -38.7%) summed to 100% and reconciled perfectly, yet its best case sat
inside one ordinary week's move — no scenario in the set contained the good quarter that
actually happened, and the stock closed 15% up two days later, above the top of the entire
distribution. The same bull case required four independent conditions to hold
simultaneously (AWS ≥35% growth AND D&A absorbed on a lag AND advertising rebounding AND NA
units growing), with nothing on record justifying why they would move together. Checks AT
(span) and AV (conjunction) were written to catch exactly this shape of defect; check AU
catches the companion failure on that same run — the thesis headlined a margin story the
engine's OWN margin-drivers module contradicted, with no line anywhere recording that the
two disagreed.

Until this module existed, AT/AU/AV ran only inside `scripts/eval.py` — a post-hoc grading
pass a human has to remember to run. A run could print the live finish-gate's `GATE: PASS`
and commit straight to `main` (CLAUDE.md §25/§28: research DATA bypasses PR review) with an
unspanned scenario set, an undisclosed conjunction, or a silent sign contradiction, and only
fail the retrospective check later — if anyone ran it. Importing this module into the live
finish-gate closes that hole the same way it was already closed four times before.

Each `eval_*` function is pure: given the decision date and the relevant scenario/thesis
data, it returns:
  - `None`  — not applicable (pre-gate date, or the input isn't in the shape being checked)
  - `[]`    — applicable and satisfied (checked, no violation)
  - `[...]` — one or more violation strings (the check fired)

No caller may treat a violation as fatal — CLAUDE.md §13's "never averaged away, never
silently absorbed" principle means a violation is always surfaced (a FAIL row, or a
PROVISIONAL banner), never used to abort a run outright.
"""
import re
import math
import datetime

from overdue_checks import _as_due_date, due_date_from_text  # the ONE reader of when a forecast window closes


# ---- check AT: the scenario set must SPAN the outcomes, not merely sum to 100% ----------------------
# CLAUDE.md §10 (span check). Probabilities that add up are necessary and NOT sufficient: a set can be
# arithmetically perfect and contain no state of the world resembling what happens.
#
# The miss: AMZN 2026-07-10 shipped bull +3.6% / base -11.9% / bear -38.7%. Perfectly summed, perfectly
# reconciled. Its BEST case was inside one ordinary week's move of the price — so there was no case in
# the set in which the thing that actually happened (a good quarter) could occur. The stock closed 15%
# up two days after the run's own test date, above the top of the entire distribution.
#
# The rule this enforces is the cheap half of §10's span check: if the best case is within the noise a
# liquid stock makes in a normal week, the set is too narrow to carry an expected return. (The other
# half — the conjunction check — needs the per-case CONDITION text, which decision_record.json does not
# carry; it stays a §10 prose rule enforced by the synthesizer, not here. Saying so plainly beats a
# brittle keyword count on prose that lives in another file.)
#
# Returns are POSITION-SIGNED (synthesizer.md §6): a short's winning case is also a POSITIVE return, so
# max() is the best case for either direction and no basket handling is needed.
AT_DATE = "2026-08-01"
AT_MIN_BEST_PCT = 5.0  # an ordinary weekly move on a large liquid name — below this the set spans nothing

def eval_at_scenario_span(decision_date, scenarios):
    """Check AT. None = N/A (pre-gate / no usable scenarios); [] = spans; [violation] = too narrow or
    a present return_pct is not numeric/coercible."""
    if not (_isdate(decision_date) and decision_date >= AT_DATE):
        return None
    if not isinstance(scenarios, list) or len(scenarios) < 2:
        return None  # a single case is not a set — check A/T owns the structural complaint
    present = [s.get("return_pct") for s in scenarios if isinstance(s, dict) and s.get("return_pct") is not None]
    # [PR#427 review fix] the live scenario-math block (full.md) coerces return_pct via float(...), so a
    # JSON-string value like "3.6" reconciles cleanly there. This check used to require the value already
    # be int/float and silently DROP anything else — a numeric-string scenario set would fall under 2
    # usable returns and go N/A, skipping the span check entirely on data the reconciliation block itself
    # accepted. Coerce the same way; a value that is present but still not coercible is a data-integrity
    # failure in its own right, not a soft absence.
    bad = [v for v in present if _tonum(v) is None]
    if bad:
        return [f"scenario return_pct contains {len(bad)} non-numeric/non-coercible value(s) ({bad[:3]!r}) "
                f"— the §10 span check cannot be evaluated on a value the live scenario-math reconciliation "
                f"would itself fail to parse cleanly"]
    rets = [_tonum(v) for v in present]
    if len(rets) < 2:
        return None  # no usable returns → nothing to measure
    best = max(rets)
    if best < AT_MIN_BEST_PCT:
        return [f"scenario set does not SPAN: the BEST case returns only {best:+.1f}%, inside an ordinary "
                f"weekly move (<{AT_MIN_BEST_PCT}%). No case in the set contains a good outcome, so the "
                f"probability-weighted return is an average over a distribution that excludes one side of "
                f"reality (CLAUDE.md §10 span check). Widen the cases before computing the expected return."]
    return []


# ---- check AU: the thesis must record its sign check against the owning module ----------------------
# synthesizer.md Step 3b / HARD GATE 7. The synthesizer may override the module that owns its driver —
# it adjudicates (§22) — but only IN WRITING. The check that was missing is not the override, it is the
# silence: on AMZN 2026-07-10 the thesis headlined "D&A compresses AWS margins" while the engine's own
# margin-drivers file said that same margin was RECOVERING (Tailwind, High confidence). Neither agreed
# nor disagreed was ever written down, so nothing could notice.
#
# This asserts PRESENCE, not correctness — whether the override was justified is a judgment no test can
# make. The absence of the line is what let the inversion pass silently, and absence is checkable.
AU_DATE = "2026-08-01"

def eval_au_sign_check_recorded(decision_date, thesis_text):
    """Check AU. None = N/A (pre-gate / no thesis); [] = recorded; [violation] = missing."""
    if not (_isdate(decision_date) and decision_date >= AU_DATE):
        return None
    if not thesis_text:
        return None
    # \b before 'sign' so an unrelated word ending in -sign ('design check', 'redesign checklist') can't
    # satisfy a HARD gate; [\s\-_]* so natural spacing variation ('sign check' / 'sign-check' / 'sign_check'
    # / 'sign  check' / 'sign - check') all register; no trailing boundary, so 'sign-checked' / 'sign checks'
    # still match. This asserts the line was RECORDED, not that it is correct.
    if re.search(r"\bsign[\s\-_]*check", thesis_text, re.I):
        return []
    return ["the thesis records no SIGN CHECK against the module that owns its driver (synthesizer.md "
            "Step 3b / HARD GATE 7). State it even when the signs AGREE — one line naming the module, its "
            "factor label and its confidence. The absence of that line is what let a thesis contradict its "
            "own module in silence."]


# ---- check AV: the §10 conjunction check must actually be WRITTEN, not just spanned -------------------
# CLAUDE.md §10 conjunction check: "If a case requires N independent conditions to be true SIMULTANEOUSLY,
# its probability must be justified against that conjunction ... Either decompose the conjunction into
# separate cases ... or state why all N genuinely move together." Check AT (above) mechanized the SPAN
# half of §10 but its own comment explicitly punted on this half: "the conjunction check ... needs the
# per-case CONDITION text, which decision_record.json does not carry; it stays a §10 prose rule enforced
# by the synthesizer, not here." That blocker is gone: DECISION_LEDGER.md §5's 2026-08-03 structured
# scenario authority added `conditions[]` and `joint_probability_basis` to every scenario row, and
# synthesizer.md's Field-type rules already instruct every run (not only Ideas-eligible ones) to "Explain
# the conjunction when multiple independent conditions must hold." Nothing has verified that instruction
# was followed since the data existed to check it.
#
# Same restraint as check AU: this is a PRESENCE/SCHEMA-CONSISTENCY check, not a truth check — it cannot
# judge whether a cited conjunction basis is actually correct, only that one was written when the schema
# requires it (2+ simultaneous conditions), and that the field is not misused where the schema reserves
# `null` (fewer than 2 conditions). The miss this guards against: a multi-condition bull case (the AMZN
# §10 example — AWS growth AND D&A absorbed on a lag AND advertising rebounding AND NA units growing, all
# at once) assigned a probability with nothing on record justifying why all N conditions move together.
AV_DATE = "2026-08-03"  # DECISION_LEDGER.md §5 structured-scenario-authority rollout
AV_MIN_BASIS_LEN = 20   # mirrors the ≥20-char "non-trivial" bar DECISION_LEDGER.md §18 already uses for error_defense_evidence

def eval_av_conjunction_disclosure(decision_date, scenarios):
    """Check AV. None = N/A (pre-gate, or no scenario in the set uses the structured shape yet); [] =
    every scenario's conditions[] / joint_probability_basis pair is schema-consistent; [violation,...] =
    at least one scenario either carries an empty conditions[] list, omits a required conjunction basis,
    carries a stray one, or the set is only PARTIALLY structured (some rows carry conditions[], others
    omit it or supply a non-list value) — a partial set (or an empty conditions[] row) can hide the exact
    multi-condition row this gate exists to expose, so each is a violation in its own right rather than
    silently dropped from the comprehension."""
    if not (_isdate(decision_date) and decision_date >= AV_DATE):
        return None
    if not isinstance(scenarios, list) or len(scenarios) < 2:
        return None
    structured = [s for s in scenarios if isinstance(s, dict) and isinstance(s.get("conditions"), list)]
    if not structured:
        return None  # not the structured scenario shape yet (pre-rollout record) — nothing to check
    if len(structured) < len(scenarios):
        return [f"{len(scenarios) - len(structured)} of {len(scenarios)} scenario(s) omit a structured "
                f"conditions[] list (or supply a non-list value) while at least one other scenario in the "
                f"same set uses it — a partially structured scenario set can hide the exact multi-condition "
                f"conjunction this gate exists to expose; every scenario must carry conditions[] once the "
                f"set adopts the structured shape (DECISION_LEDGER.md §5)"]
    out = []
    for s in structured:
        label = str(s.get("label") or s.get("scenario_id") or "?")
        conds = s.get("conditions")
        jpb = s.get("joint_probability_basis")
        jpb_txt = jpb.strip() if isinstance(jpb, str) else ""
        if not conds:
            # [PR#427 review fix] conditions=[] is a list, so it passed the `structured` filter above, but
            # DECISION_LEDGER.md §5 requires "each scenario has at least one condition" once the structured
            # shape is adopted — an empty list satisfied neither the >=2 branch nor the elif below, so it
            # silently returned no violation, hiding whether any conjunction exists at all.
            out.append(f"scenario '{label}' carries an empty conditions[] list — DECISION_LEDGER.md §5 "
                       f"requires at least one condition per scenario once the structured shape is adopted; "
                       f"an empty list hides whether a conjunction exists at all")
        elif len(conds) >= 2:
            if len(jpb_txt) < AV_MIN_BASIS_LEN:
                out.append(f"scenario '{label}' has {len(conds)} conditions that must hold simultaneously "
                           f"but joint_probability_basis is "
                           f"{'empty' if not jpb_txt else 'too short to be a real explanation'} — CLAUDE.md "
                           f"§10 requires stating why all conditions genuinely move together, or "
                           f"decomposing the conjunction into separate cases")
        elif jpb_txt:
            out.append(f"scenario '{label}' has only {len(conds)} condition(s) but still carries a "
                       f"joint_probability_basis ('{jpb_txt[:60]}') — DECISION_LEDGER.md §5 reserves this "
                       f"field for scenarios with 2+ simultaneous conditions; a value here either misuses "
                       f"the field or hides an undisclosed second condition")
    return out


# ---- check AM: a Selected/conviction long must carry a genuine bear case (§8/§16) -------------------
# CLAUDE.md §8: "state ... the strongest bear case ... the disconfirming evidence already visible ...
# what would force a downgrade or outright rejection." A "bear" scenario that is itself a GAIN is not a
# bear case at all — it fails §8's disconfirmation test before any other evidence is even weighed.
#
# The named worked failure: EMAAR_2026-07-03 published a "Starter Position Only" conviction long whose
# bear-labelled scenario carried a price_target ABOVE entry_price (bear +63.9%, no capital loss) — a
# Selected thesis that had never been tested against a genuine loss scenario, undetected until a later
# manual `eval.py` run.
#
# check AM existed only inside `scripts/eval.py` since 2026-07-17 — a post-hoc grading pass a human has
# to remember to run — so it was never available to the LIVE finish-gate (`/research:full` Step 10B.1),
# unlike its siblings AT/AU/AV/BA/BC in this module. A run could ship a Selected long with an all-upside
# scenario set, print the live gate's `GATE: PASS`, and commit straight to `main` (CLAUDE.md §25/§28),
# undetected until a later manual `/research:eval` run — the exact same class of hole already closed here
# for AT/AU/AV/BA/BC, left open for the one remaining scenario-shape check that had it. Moving it here
# (eval.py now imports it from this module) closes that hole without changing its logic or its
# retrospective grading.
AM_DATE = "2026-07-17"

def eval_am_bear_case_sanity(decision_date, decision, scenarios, entry_price):
    """Check AM: a Selected/conviction long (Strong Buy / Buy / Starter Position Only) must carry a
    genuine bear case — the bear-labelled scenario's price_target BELOW entry_price (a real downside
    branch). A "bear" scenario that is itself a gain (the EMAAR_2026-07-03 defect: bear +63.9%, no
    capital loss) fails §8's strongest-bear-case test and §16. Returns None (pre-gate / not a Selected
    long / no usable bear price target) or a list of violations (empty = pass)."""
    if not (_isdate(decision_date) and decision_date >= AM_DATE):
        return None
    if decision not in {"Strong Buy", "Buy", "Starter Position Only"}:
        return None
    if not (isinstance(scenarios, list) and isinstance(entry_price, (int, float)) and not isinstance(entry_price, bool) and entry_price > 0):
        return None
    bear = next((s for s in scenarios if isinstance(s, dict) and "bear" in str(s.get("label", "")).lower()), None)
    if not bear or not isinstance(bear.get("price_target"), (int, float)) or isinstance(bear.get("price_target"), bool):
        return None  # no usable bear price target to test
    if bear["price_target"] >= entry_price:
        return [f"Selected/conviction long but the bear-case price target {bear['price_target']} is not below "
                f"entry_price {entry_price} — no genuine downside branch (§8 strongest-bear-case; §16)"]
    return []


# ---- check AR: a Short Candidate must carry a genuine bull case — the mirror of check AM ------------
# The short-side mirror of check AM. A "Short Candidate" decision must carry a genuine bull case — the
# bull-labelled scenario's price_target ABOVE entry_price (a real squeeze/upside branch that is a genuine
# LOSS to the short position). A "bull" scenario that is itself at or below entry (no loss to the short)
# fails §8's strongest-bull-case test applied to the short's own disconfirming direction — the exact
# mirror of the EMAAR_2026-07-03 bear-case defect check AM guards against on the long side. Without this,
# a Short Candidate could ship with an all-downside scenario set that never prices the risk of being
# wrong, silently violating §8's symmetric-disconfirmation requirement for the one decision type check AM
# does not cover.
#
# Same history as check AM above: defined only inside `scripts/eval.py` since 2026-07-25, never available
# to the live finish-gate. Moved here for the same reason.
AR_DATE = "2026-07-25"

def eval_ar_short_bull_case_sanity(decision_date, decision, scenarios, entry_price):
    """Check AR: the short-side mirror of check AM. Returns None (pre-gate / not a Short Candidate / no
    usable bull price target) or a list of violations (empty = pass)."""
    if not (_isdate(decision_date) and decision_date >= AR_DATE):
        return None
    if decision != "Short Candidate":
        return None
    if not (isinstance(scenarios, list) and isinstance(entry_price, (int, float)) and not isinstance(entry_price, bool) and entry_price > 0):
        return None
    bull = next((s for s in scenarios if isinstance(s, dict) and "bull" in str(s.get("label", "")).lower()), None)
    if not bull or not isinstance(bull.get("price_target"), (int, float)) or isinstance(bull.get("price_target"), bool):
        return None  # no usable bull price target to test
    if bull["price_target"] <= entry_price:
        return [f"Short Candidate but the bull-case price target {bull['price_target']} is not above "
                f"entry_price {entry_price} — no genuine upside/squeeze branch, i.e. no real loss to the "
                f"short (§8 strongest-bull-case; mirror of check AM)"]
    return []


# ---- check BA: every kill_criteria row must carry the HARD GATE 11 trigger-test fields ------------
# synthesizer.md HARD GATE 11 requires three things per Thesis Kill Criteria row before it can publish:
# (1) a like-for-like comparable — same period a year earlier, same reporting basis — (2) the implied
# stub arithmetic where part of the period has already reported, and (3) whether the trigger would have
# fired on the last two reported periods (the "capable of failing" test). The markdown table even has a
# dedicated "Measured against" column. But `decision_record.json`'s `kill_criteria[]` (DECISION_LEDGER.md
# §5) was always a flat array of strings/loose dicts — none of HARD GATE 11's three checks ever survived
# into the machine-readable record, so nothing this harness (or the finish-gate) can see confirms the
# sweep happened. The named worked failure this rule exists for: a "gross margin holding at or above
# 26.3%" trigger that was silently benchmarked against the PRIOR FULL YEAR instead of the correct
# year-ago HALF, which the trigger could clear while margin was still falling year on year — the
# opposite of what it claimed to test.
#
# This is the presence/shape half only, matching the AT precedent: whether a stated comparable_basis is
# GENUINELY like-for-like stays the authoring LLM's judgment call (verify-evidence Section B/C already
# audits period-basis mismatches on request); this check only stops a future run from silently omitting
# the two structured fields HARD GATE 11 says every row must carry.
#
# check BA existed in `scripts/eval.py` since 2026-08-22 and graded every committed run retrospectively
# — but, unlike AT/AU/AV/BC, it was defined directly inside eval.py rather than in this importable
# module, so it was never available to the LIVE finish-gate (`/research:full` Step 10B.1). A run could
# ship a kill_criteria[] row missing comparable_basis or fired_last_two_periods, print the live gate's
# `GATE: PASS`, and commit straight to `main` (CLAUDE.md §25/§28) — the exact same class of hole AT/AU/AV
# closed for the §10 scenario checks and BC closed for HARD GATE 13, left open here by an accident of
# which file the function happened to be written in. Moving it here (eval.py now imports it from this
# module, same as AT/AU/AV/BC) closes that hole without changing its logic or its retrospective grading.
BA_DATE = "2026-08-22"

def eval_ba_kill_criteria_trigger_test(decision_date, kill_criteria):
    """Core of check BA. Returns None (N/A — pre-gate, or no kill_criteria to test) or a list of
    violation strings (empty list = every row passes). Side-effect-free + module-level so the
    selftest drives every branch fixture-free."""
    if not (_isdate(decision_date) and decision_date >= BA_DATE):
        return None
    if not isinstance(kill_criteria, list) or not kill_criteria:
        return None  # T flags a non-list kill_criteria; an empty list has nothing to trigger-test
    issues = []
    for i, e in enumerate(kill_criteria):
        if not isinstance(e, dict):
            issues.append(f"kill_criteria[{i}] is a plain string — HARD GATE 11 requires comparable_basis "
                           f"and fired_last_two_periods fields, which only an object row can carry")
            continue
        cb = e.get("comparable_basis")
        fl = e.get("fired_last_two_periods")
        if not (isinstance(cb, str) and cb.strip()):
            issues.append(f"kill_criteria[{i}] missing comparable_basis — the like-for-like period/basis "
                           f"this trigger is measured against (HARD GATE 11 check 1)")
        if not isinstance(fl, bool):
            issues.append(f"kill_criteria[{i}] missing fired_last_two_periods (bool) — whether this trigger "
                           f"would have fired on the last two reported periods (HARD GATE 11 check 3)")
    return issues


# ---- check BC: every stated probability must declare its BASIS (empirical / base rate / judgment) ----
# CLAUDE.md §10 HARD GATE 13: "every probability states its basis — one of: empirical (with the sample
# size and the window it was measured over), a named reference class / base rate, or judgment. A
# probability computed from fewer than roughly eight observations ... is judgment informed by that
# sample ... Never present it as a measured frequency." synthesizer.md §8/§9 (the Scenario Model and
# Risk Register tables) already instruct every probability to carry this as `empirical (n=X over
# {window})` / `base rate: {class, source}` / `judgment` — but until now nothing checked the field was
# populated, or that a small-sample read was not mislabeled "empirical" to borrow the credibility of a
# measured frequency it does not have. This is the same "prose rule, no mechanization" gap check BA
# closed for HARD GATE 11's kill-criteria triggers (comparable_basis / fired_last_two_periods): a HARD
# GATE stated as mandatory in both CLAUDE.md and synthesizer.md, with zero schema field to carry it and
# zero check to verify it, until this one.
#
# Scope: `scenarios[]` and `forecast_ledger[]` are the two `decision_record.json` arrays that carry a
# structured `probability` field. §9 Risk Register has no JSON array of its own (it lives only in
# `final_thesis.md` prose), so it stays a prose-enforced rule here — the same restraint check AT/AV
# already take on the conjunction check's other half (a rule that needs data the schema does not carry
# stays a prose rule, documented plainly, rather than a brittle text-mining check).
#
# This is presence + FORM checking — does the field exist, and does it match one of the three permitted
# shapes with an internally consistent number — never a truth check of whether the classification is
# honest (whether the sample is really representative, or the named base rate genuinely applies).
BC_DATE = "2026-08-29"
BC_MIN_EMPIRICAL_N = 8  # CLAUDE.md §10: "fewer than roughly eight observations ... is judgment"

_BC_EMPIRICAL_RE = re.compile(r"\bempirical\b.*?\bn\s*=\s*(\d+)", re.I | re.S)
# The advertised empirical form is `empirical (n=X over {window})`: the window the sample was measured
# over is part of the contract (CLAUDE.md §10, "the sample size and the window it was measured over"),
# so an `empirical` claim that states n=X but no window is rejected, not accepted.
_BC_WINDOW_RE = re.compile(r"\bover\b\s+\S", re.I)
_BC_BASE_RATE_RE = re.compile(r"\bbase[\s\-]*rate\b\s*:?\s*(.*)", re.I)
_BC_JUDGMENT_RE = re.compile(r"\bjudge?ments?\b", re.I)  # "judgment"/"judgement" (US/UK), singular or plural


def _bc_classify(text):
    """Classify one probability_basis string per HARD GATE 13. Returns (ok: bool, reason: str|None) —
    ok=False means the string is missing, matches none of the three permitted forms, labels itself
    'empirical' from a sample smaller than BC_MIN_EMPIRICAL_N (which HARD GATE 13 requires be called
    judgment, never a measured frequency), or claims 'empirical' without stating its measurement
    window."""
    t = text.strip() if isinstance(text, str) else ""
    if not t:
        return False, "missing or empty probability_basis"
    m = _BC_EMPIRICAL_RE.search(t)
    if m:
        n = int(m.group(1))
        if n < BC_MIN_EMPIRICAL_N:
            return False, (f"probability_basis={t!r} labels itself 'empirical' from n={n} "
                            f"(<{BC_MIN_EMPIRICAL_N}) — CLAUDE.md §10 requires a sample this small be "
                            f"called judgment informed by that sample, never presented as a measured "
                            f"frequency")
        if not _BC_WINDOW_RE.search(t):
            return False, (f"probability_basis={t!r} labels itself 'empirical' (n={n}) but states no "
                            f"measurement window — HARD GATE 13 requires the form 'empirical (n=X over "
                            f"{{window}})', naming the window the sample was measured over")
        return True, None
    # Judgment is checked before base rate: a valid judgment string may mention 'base rate' (e.g.
    # "judgment — no base rate available"), and the base-rate branch below would otherwise reject it
    # for having too little text after "base rate".
    if _BC_JUDGMENT_RE.search(t):
        return True, None
    m = _BC_BASE_RATE_RE.search(t)
    if m:
        if len(m.group(1).strip()) < 5:
            return False, (f"probability_basis={t!r} names 'base rate' but no actual reference "
                            f"class/source follows it")
        return True, None
    return False, (f"probability_basis={t!r} does not match any of the three HARD GATE 13 forms — "
                    f"'empirical (n=X over {{window}})' / 'base rate: {{class, source}}' / 'judgment'")


def eval_bc_probability_basis_stated(decision_date, scenarios, forecast_ledger):
    """Check BC. None = N/A (pre-gate, or neither array carries a row with a probability); [] = every
    probability-bearing row states a valid basis; [violation,...] = at least one row is missing,
    malformed, or mislabels a small sample as empirical."""
    if not (_isdate(decision_date) and decision_date >= BC_DATE):
        return None
    out = []
    found = False
    if isinstance(scenarios, list):
        for s in scenarios:
            if not isinstance(s, dict) or s.get("probability") is None:
                continue
            found = True
            label = str(s.get("label") or s.get("scenario_id") or "?")
            ok, reason = _bc_classify(s.get("probability_basis"))
            if not ok:
                out.append(f"scenario '{label}': {reason}")
    if isinstance(forecast_ledger, list):
        for i, f in enumerate(forecast_ledger):
            if not isinstance(f, dict) or f.get("probability") is None:
                continue
            found = True
            fid = str(f.get("forecast_id") or f.get("prediction") or f"#{i}")[:60]
            ok, reason = _bc_classify(f.get("probability_basis"))
            if not ok:
                out.append(f"forecast_ledger {fid!r}: {reason}")
    if not found:
        return None
    return out


# ── Check AO (§19 / DECISION_LEDGER §6 forecast RESOLVABILITY) — a forecast the calibration loop can
# score. Moved here from `scripts/eval.py` (same closure already done for AT/AU/AV/AM/AR/BA/BC above):
# until this move, AO ran ONLY inside the retrospective harness, so a `forecast_ledger` entry with an
# unpinned "beats consensus" trigger, two identical confirmation/falsification triggers, or a ledger
# with zero near-term (<=90-day) proof point could ship live, print `GATE: PASS`, and commit straight
# to `main` (CLAUDE.md §25/§28) — undetected until a later manual `/research:eval` run. That silently
# starves the very calibration loop the AG check (calibration_gate_checks.py) already enforces live:
# AG makes sure a computed haircut reaches the scorer, but nothing upstream of it made sure the
# forecasts feeding that calibration were ever mechanically checkable in the first place (§19: "a
# forecast that cannot be checked later is not a forecast").
#
# The mechanically-verifiable subset of resolvability (the full semantic requirement — outcome-space
# exhaustiveness + a <=90-day quota — is enforced at AUTHORING time by the synthesizer prompt). Check T
# already requires the trigger/window FIELDS to be non-empty; AO requires them to be RESOLVABLE: a pinned
# numeric bar or a named settleable document (not a bare "beats consensus"), triggers that actually
# partition the outcome space (not identical text), and — at the record level — at least one near-term
# (<=90-day) proof point so the whole call is not un-checkable until years out.
AO_DATE = "2026-07-18"
_AO_NAMED_DOC = re.compile(r"\b(10-?k|10-?q|8-?k|20-?f|6-?k|annual report|"
                           r"(?:quarterly|annual|interim|half-?year|full-?year|year-?end|first-quarter|"
                           r"second-quarter|third-quarter|fourth-quarter|q[1-4]|h[12]|fy\s?\d{2,4})\s+"
                           r"(?:results?|report|filing|earnings|numbers)|"
                           r"filing|filed|transcript|nse|bse|sec|sebi|def ?14a|proxy|press release|"
                           # A regulatory DISCLOSURE settles exactly like the 'filing|filed' already above it
                           # ("no such disclosure by 2026-09-30" is checked the same way as "not filed by …"),
                           # and a COURT/tribunal DOCKET is a public primary record that outranks an 8-K under
                           # §4 — the list was SEC/India-filing-centric and simply had no vocabulary for either,
                           # so a securities-litigation or deal-closing forecast settled on the docket read as
                           # unresolvable. §27: name the local forum, not a US-only one.
                           r"disclos(?:e|ed|es|ure|ures|ing)|docket|court|tribunal|nclt|nclat|"
                           # NOT bare 'guidance' / 'rating' — an event noun with no numeric bar and no
                           # settlement source ('guidance improves', 'rating worsens') is calibration-dead.
                           # A legitimate use carries its own context that already matches here: a period-
                           # qualified 'guidance raised in the Q1 results', an 'investor day', or a named
                           # rating agency (crisil/icra/care) — those settle it; the bare noun does not.
                           r"crisil|icra|care|circular|prospectus|"
                           r"investor\s+(?:presentation|day|deck|update|briefing))\b", re.I)
_AO_CONSENSUS = re.compile(r"\b(consensus|estimate|estimates|expectation|expectations|street|analysts?)\b", re.I)
_AO_MONTHS = {"jan":1,"feb":2,"mar":3,"apr":4,"may":5,"jun":6,"jul":7,"aug":8,"sep":9,"oct":10,"nov":11,"dec":12}
_AO_MONTH_RE = re.compile(r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})\b", re.I)
_AO_ISO_RE = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
# Period / date TOKENS (a fiscal year, quarter, half, calendar date) — digits that only LABEL a period,
# not a pinned threshold. Stripped before asking "is there a real number here?", so 'FY27 EPS beats
# consensus' is correctly seen as pinning NO consensus value. Deliberately does NOT strip a bare
# four-digit number ('revenue above ₹2,026 cr', 'price > 2026'): a standalone 2026 is ambiguous, and
# wrongly reading a real threshold as a year would FALSELY fail a settleable ledger (a false-positive
# eval gate blocks valid PRs — worse than letting a weak year-only reference pass). Years are stripped
# only in an explicit date context (FY__, ISO date, Month YYYY).
_AO_PERIOD_TOKENS = re.compile(
    # `fy26`, and also the Indian fiscal-YEAR-RANGE spelling `FY26-27` / `FY2026-27` / `FY26/27` — the
    # optional second-year group strips the trailing `-27` that would otherwise survive and be misread as
    # a pinned number (CLAUDE.md §27 makes an Indian company the default case, where `FY26-27` is routine).
    # COMPACT quarter+fiscal-year with no boundary between them ('Q1FY27', 'Q1 FY27', 'H1FY2027') — the
    # standalone `\bq[1-4]\b` / `\bfy…` alternatives can't strip these ('Q1FY27' has no boundary either
    # side of the join), so a bare 'Q1FY27 EPS beats consensus' would keep '27' and read as a pinned
    # number. Matched FIRST so the whole compact label is consumed.
    r"\b(?:q[1-4]|[1-4]q|h[12])\s?fy\s?\d{2,4}(?:\s?[-/]\s?\d{2,4})?\b|"
    r"\bfy\s?\d{2,4}(?:\s?[-/]\s?\d{2,4})?\b|\bq[1-4]\b|\b[1-4]q\b|\bh[12]\b|\b\d{4}-\d{2}-\d{2}\b|"
    r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\b", re.I)

def _ao_pins_a_number(text):
    """True if `text` carries a numeric threshold that is NOT merely a period/date LABEL. Strips fiscal
    years, quarters, halves, and calendar dates first, then looks for a remaining digit. 'FY27 EPS beats
    consensus' → False (only the fiscal year); 'FY27 EPS above ₹42' → True (42 survives); 'revenue above
    2026 cr' → True (a bare four-digit threshold is kept, not mistaken for a year)."""
    return bool(re.search(r"\d", _AO_PERIOD_TOKENS.sub(" ", text or "")))

# A falsification that is the DATED NEGATION of an already-resolvable confirmation is fully settleable, and
# used to fail anyway. The canonical shape of a BINARY EVENT forecast is "confirmation: <event> disclosed in
# an 8-K by 2026-09-30" / "falsification: no such disclosure by 2026-09-30" — the scorer reads BOTH fields of
# the SAME entry, so the anaphora ('no such') resolves against its own sibling, and the deadline is explicit.
# Demanding that this half separately restate a number or a document name does not make it more resolvable;
# it pushes authors toward vaguer prose that happens to carry a digit. AO's own comment block already names
# the priority: "a false-positive eval gate blocks valid PRs — worse than letting a weak year-only reference
# pass."
#
# Deliberately NARROW — all three must hold, or the trigger fails exactly as before:
#   (a) the trigger OPENS with / carries a negation,
#   (b) it carries a back-reference marker — 'no such' (anaphoric), an explicit 'within the window/period',
#       or an explicit calendar date (the deadline), and
#   (c) its SIBLING confirmation is itself resolvable (pins a number or names a settleable document).
# The one-sided-vagueness defect this check exists to catch is untouched: a bare "margin does not improve"
# beside a numbered "margin above 12%" confirmation has a negation but NO back-reference marker, so it still
# fails — as its selftest case (_fc_onesided) asserts.
# Separators are `[\s\-_]+`, not a bare `\s+`, so ordinary formatting variation ('time frame' /
# 'time-frame', 'no  such' across a wrapped line) cannot false-NEGATIVE its way into a spurious AO
# failure — the same convention check AU already uses for `\bsign[\s\-_]*check` (Gemini #405).
_AO_NEGATION = re.compile(r"^\W*(?:no|none|neither|not|never)\b|"
                          r"\b(?:does|do|did|is|are|was|were|has|have|had|will|would)[\s\-_]+not\b|"
                          r"\bfails?[\s\-_]+to\b|\bno[\s\-_]+such\b", re.I)
_AO_BACKREF = re.compile(r"\bno[\s\-_]+such\b|"
                         r"\bwithin[\s\-_]+the[\s\-_]+(?:window|period|time[\s\-_]*frame)\b", re.I)

def _ao_is_negated_mirror(trigger, sibling):
    """True when `trigger` is the dated negation of an already-resolvable `sibling` confirmation — see the
    block comment above for why that is settleable and why the test is this narrow."""
    if not trigger or not sibling:
        return False
    if not (_ao_pins_a_number(sibling) or _AO_NAMED_DOC.search(sibling)):
        return False  # (c) nothing resolvable to mirror — both halves vague is the real defect
    if not _AO_NEGATION.search(trigger):
        return False  # (a)
    # (b) an explicit anaphor/window phrase, or a real calendar date acting as the deadline
    return bool(_AO_BACKREF.search(trigger)
                or _AO_ISO_RE.search(trigger) or _AO_MONTH_RE.search(trigger))

def _ao_earliest_date(time_window, not_before=None):
    """Best-effort EARLIEST confidently-parseable resolution date (YYYY-MM-DD) from a free-text
    time_window — an ISO date, or a 'Month YYYY'. Biased to the earliest match so a genuinely near-term
    window is never misread as long. Returns None when nothing is confidently parseable (ambiguity is
    never failed) — fiscal-quarter-only text ('Q1 FY27' with no month) is deliberately treated as
    unparseable, since Q1 spans different calendar months across jurisdictions.

    When `not_before` (the decision date) is given, prefer the earliest candidate ON OR AFTER it: a
    window that names both a reporting-PERIOD label and a later resolution date ('quarter ended June
    2026; results August 2026') must resolve on the future date, not be misread as already-stale by the
    period label. Only when NO candidate is on/after not_before does it fall back to the earliest overall
    — so a genuinely all-before-decision window still surfaces as stale."""
    cands = []
    for m in _AO_ISO_RE.finditer(time_window or ""):
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            datetime.date(y, mo, d)  # only a REAL calendar date is a candidate (skip 2026-02-31)
            cands.append(f"{y:04d}-{mo:02d}-{d:02d}")
        except ValueError:
            continue
    for m in _AO_MONTH_RE.finditer(time_window or ""):
        mo = _AO_MONTHS[m.group(1)[:3].lower()]
        cands.append(f"{int(m.group(2)):04d}-{mo:02d}-01")  # 1st of the month = earliest it could resolve
    if not cands:
        return None
    if not_before and isinstance(not_before, str):
        future = [c for c in cands if c >= not_before[:10]]  # ISO strings compare as dates (YYYY-MM-DD)
        if future:
            return min(future)
    return min(cands)

def _ao_month_last(y, mo):
    """Last calendar day of month mo/year y as YYYY-MM-DD (no `calendar` import: first of next month − 1 day)."""
    first_next = datetime.date(y + (mo // 12), (mo % 12) + 1, 1)
    last = first_next - datetime.timedelta(days=1)
    return f"{last.year:04d}-{last.month:02d}-{last.day:02d}"

def _ao_latest_date(time_window):
    """Best-effort LATEST plausible resolution date (YYYY-MM-DD) from a free-text time_window — an ISO date
    is a POINT; a 'Month YYYY' resolves BY its last day. Used only for the stale test: a window is 'already
    stale' only if its LATEST plausible resolution is before the decision (the whole window has elapsed), so
    'results July 2026' is not stale-failed on a 2026-07-18 decision just because the month began on the 1st.
    Returns None when nothing is confidently parseable."""
    cands = []
    for m in _AO_ISO_RE.finditer(time_window or ""):
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            datetime.date(y, mo, d)
            cands.append(f"{y:04d}-{mo:02d}-{d:02d}")
        except ValueError:
            continue
    for m in _AO_MONTH_RE.finditer(time_window or ""):
        cands.append(_ao_month_last(int(m.group(2)), _AO_MONTHS[m.group(1)[:3].lower()]))
    return max(cands) if cands else None

def _ao_has_impossible_iso(time_window):
    """True if the window contains an ISO-shaped YYYY-MM-DD token that is NOT a real calendar date
    (e.g. 2026-02-31). Such a window can never settle on a real date and must be flagged, not silently
    dropped to 'undateable' (which would suppress the near-term-quota failure)."""
    for m in _AO_ISO_RE.finditer(time_window or ""):
        try:
            datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            return True
    return False

def _ao_days_after(decision_date, target):
    try:
        d0 = datetime.datetime.strptime(decision_date[:10], "%Y-%m-%d").date()
        d1 = datetime.datetime.strptime(target[:10], "%Y-%m-%d").date()
        return (d1 - d0).days
    except (ValueError, TypeError):
        return None

def eval_ao_forecast_resolvability(decision_date, forecast_ledger):
    """Check AO: every forecast must be mechanically RESOLVABLE (so it can enter the Brier score), and
    the record must carry a near-term proof point. Per entry: triggers must (a) carry a pinned numeric
    bar OR name a settleable document, (b) not reference consensus/estimates without a number, and (c)
    not be identical confirmation==falsification text. Per record: at least one forecast must resolve
    within 90 days of the decision (≥2 or ≥40% is the authoring-time target; the gate fails only the
    clear case — every dateable forecast settles beyond a quarter). Returns None (pre-gate / empty
    ledger) or a list of violations (empty = pass)."""
    if not (_isdate(decision_date) and decision_date >= AO_DATE):
        return None
    if forecast_ledger is not None and not isinstance(forecast_ledger, list):
        return None  # a malformed (non-list) forecast_ledger is a STRUCTURAL defect for check A/T to flag,
                     # not AO's — return N/A rather than TypeError-crash the whole eval harness on one record
    fl = forecast_ledger or []
    if not fl:
        return None  # empty forecast_ledger is allowed (§19)
    issues = []
    near_term = parseable_long = undateable = 0
    for i, e in enumerate(fl):
        if not isinstance(e, dict):
            continue  # T flags non-object entries
        ct = str(e.get("confirmation_trigger") or "").strip()
        ft = str(e.get("falsification_trigger") or "").strip()
        both = ct + " ⋮ " + ft
        if ct and ft and ct.lower() == ft.lower():
            issues.append(f"forecast_ledger[{i}] confirmation and falsification triggers are identical — the outcome space is not partitioned")
        # A consensus reference must pin its number in a trigger that ACTUALLY references consensus — an
        # unrelated number in the other trigger ('revenue below 2026 cr' alongside 'EPS beats consensus')
        # does not settle the EPS-vs-consensus call. Check the consensus-referencing triggers specifically.
        cons_triggers = [t for t in (ct, ft) if _AO_CONSENSUS.search(t)]
        if any(not _ao_pins_a_number(t) for t in cons_triggers):
            # EACH consensus-referencing trigger needs its OWN pinned number, not just a period digit and not
            # a number borrowed from the other side: 'FY27 EPS beats consensus' / 'FY27 EPS below consensus in
            # Q1 results' names a document but never pins the consensus value on the falsification side, so the
            # miss cannot be settled. One pinned side does not excuse an unpinned consensus side.
            issues.append(f"forecast_ledger[{i}] references consensus/estimates but pins no number in the "
                          f"consensus trigger (a fiscal-year/quarter digit, a named document, or an unrelated "
                          f"number in the other trigger is not the consensus value) — each consensus-referencing "
                          f"trigger must pin its own value; a bare 'beats/misses consensus' cannot be settled (§5)")
        else:
            # Validate EACH trigger INDEPENDENTLY — a number/document on only ONE side masks an unresolvable
            # other half ('margin above 12%' confirmation with a vague 'margin does not improve' falsification).
            # Each non-empty trigger must pin a real threshold (not just a fiscal-period label) or name a
            # settleable document. (An empty trigger is check T's job, not AO's — skip it here.)
            for side, trig in (("confirmation", ct), ("falsification", ft)):
                if trig and not _ao_pins_a_number(trig) and not _AO_NAMED_DOC.search(trig):
                    # A falsification that is the dated negation of a resolvable confirmation settles fine
                    # (see _ao_is_negated_mirror). Only the falsification side may mirror — a confirmation
                    # that merely negates something is not a positive, checkable claim.
                    if side == "falsification" and _ao_is_negated_mirror(trig, ct):
                        continue
                    issues.append(f"forecast_ledger[{i}] the {side} trigger carries no pinned numeric bar (a "
                                  f"fiscal-year/quarter label is not a threshold) and names no settleable document — "
                                  f"not mechanically resolvable (§5/§19)")
        window = str(e.get("time_window") or "")
        if _ao_has_impossible_iso(window):
            issues.append(f"forecast_ledger[{i}] time_window contains an impossible calendar date (e.g. a 31st of a "
                          f"short month) — it can never settle on a real date")
            continue  # do not let an impossible date fall through to 'undateable' and suppress the quota
        tgt = _ao_earliest_date(window, decision_date)
        latest = _ao_latest_date(window)   # LATEST plausible resolution (month → its last day); for the stale test
        if tgt:
            e_days = _ao_days_after(decision_date, tgt)
            l_days = _ao_days_after(decision_date, latest) if latest else e_days
            if e_days is None:
                undateable += 1  # a date we couldn't place relative to the decision → treat as undateable
            elif l_days is not None and l_days < 0:
                # The WHOLE window — even its last plausible day — is before the decision → genuinely stale
                # (it can never be a future proof point). A 'Month YYYY' is a RANGE: 'results July 2026' on a
                # 2026-07-18 decision is NOT stale (the month runs to the 31st), only 'January 2026' is. Flag
                # it (a defect), and do NOT count it as undateable (which would suppress the quota failure).
                issues.append(f"forecast_ledger[{i}] time_window resolves by {latest}, BEFORE the decision date "
                              f"{decision_date} — already stale at decision, cannot provide a future proof point")
            else:
                # Resolves on/after the decision (at least partly). Near-term if the EARLIEST plausible
                # resolution — never before the decision itself — is within 90 days (a same-month window is 0
                # days out → near-term, never misread as long).
                eff = max(e_days, 0)
                if eff <= 90:
                    near_term += 1
                else:
                    parseable_long += 1
        else:
            undateable += 1      # no confidently-parseable date in the window
    # Near-term quota (§19: ≥2 OR ≥40% of the dateable forecasts resolve within 90 days), measured over the
    # dateable set. An undateable (unknown-timing) forecast is given the benefit of the doubt — it MIGHT be
    # near-term but the parser can't place it, so it must not FALSE-FAIL a record whose vague windows may all
    # be soon. BUT that benefit is withdrawn once the record ALSO carries a demonstrably long-dated (>90d)
    # forecast: a ledger with clearly-long forecasts and zero near-term ones cannot be rescued by leaving one
    # forecast undated (the loophole). So apply the quota when there are no undateable forecasts OR at least
    # one is provably long. A 5-forecast ledger with 1 near-term / 4 long (20%) fails; 1-of-2 (50%) or a lone
    # near-term passes; an all-undateable ledger is failed ONLY when it is also genuinely UNBOUNDED (below).
    dateable = near_term + parseable_long
    if (undateable == 0 or parseable_long > 0) and dateable >= 1 and near_term < 2 and near_term < 0.4 * dateable:
        pct = round(100.0 * near_term / dateable)
        issues.append(f"insufficient near-term proof points — only {near_term} of {dateable} dateable forecasts "
                      f"({pct}%) resolve within 90 days of the decision; §19 wants ≥2 or ≥40%, else the call cannot "
                      f"be checked for months")
    elif dateable == 0 and undateable > 0 and not any(
            _AO_PERIOD_TOKENS.search(str(e.get("time_window") or "")) for e in fl if isinstance(e, dict)):
        # Every window is undateable AND none even names a bounded fiscal period (Q/H/FY), month, or date —
        # the ledger is genuinely unbounded ('over the next few years') with no fiscal period (Q/H/FY), month,
        # or date to settle on. A fiscal-period label like 'Q1 FY27' is unpinnable to a calendar date but IS
        # a bounded near-term-ish period, so it keeps the benefit of the doubt and does not trip this.
        issues.append("no dateable near-term proof point — every forecast window is vague and unbounded "
                      "(e.g. 'over the next few years') with no fiscal period (Q/H/FY), month, or date to settle "
                      "on; §19 requires at least one checkable near-term proof point")
    return issues


# ── Check BK (HARD GATE 11 / CLAUDE.md §17 on the FORECAST LEDGER) — a numeric forecast must say what
# its threshold is compared against, and whether the status quo already clears it. HARD GATE 11 is
# written for "every threshold in §7 Catalyst Calendar, §9 Risk Register, §10 Kill Criteria, and the
# Forecast Ledger", and synthesizer.md §10 repeats it: "The same three checks apply to every threshold in
# the Forecast Ledger's confirmation and falsification triggers — a falsification trigger that cannot fire
# is the most expensive kind of false comfort the engine can produce." Check BA mechanized it for
# kill_criteria[] only (comparable_basis + fired_last_two_periods); forecast_ledger[] had no field to
# carry either answer and no check, so the rule was prose-only for exactly the rows that feed the Brier
# score and the Phase 6 calibration haircut.
#
# Measured on the committed corpus (2026-11-19): 103 forecast rows, 90 pin a number, and 74 of those 90
# never state a comparable anywhere in prediction / threshold / triggers — e.g. AKAM_2026-09-14
# "The Q3 FY2026 Form 10-Q reports GAAP gross margin below 59.3%", with no year-ago figure, so nobody can
# tell whether 59.3% is a decline, a stall, or a bar the status quo already clears. A forecast whose
# confirmation the status quo already meets is a rubber stamp the review loop then scores as a HIT —
# it inflates the hit rate and flatters the Brier, which is the engine learning the wrong lesson.
#
# Same contract as BA, same field names (one vocabulary for one rule): every forecast_ledger row whose
# threshold / confirmation / falsification pins a number (AO's own `_ao_pins_a_number`, so a period label
# alone like "FY27" does not count) must carry `comparable_basis` (non-blank string — the like-for-like
# period/basis the threshold is measured against; for a price or event level, the reference level and its
# date) and `fired_last_two_periods` (bool — would the CONFIRMATION trigger, as written, have been met on
# each of the last two reported periods). Presence/shape only, exactly like BA: whether the comparable is
# genuinely like-for-like, and whether a `true` row should have been deleted, stays the author's judgment
# (verify-evidence audits period mismatches), but the answer is now written down where a reviewer and the
# review loop can see it. Rows with no number (pure event forecasts settled by a named document) are N/A.
# Forward-looking: committed runs predate the field, so they are N/A rather than retro-failed.
BK_DATE = "2026-12-01"
# Form names carry digits that are not thresholds ("10-K", "8-K", "DEF 14A", "Form 4", and the S-/F-
# registration series "S-1".."S-11" / "F-1".."F-10"); strip them before AO's period-token test so an event
# forecast "settled in the 10-K" or "closes per the S-4" is not mistaken for a numeric bar. The `[sf]-\d+`
# alternative covers the whole registration series, not only S-1/S-3 (Gemini #826: S-4 etc. leaked a digit).
# `reg(?:ulation)?\s?\d+` covers the Indian SEBI-LODR filings ("SEBI LODR Reg 30/31/33"), the §27 default
# case — the local equivalent of an 8-K/10-Q intimation; its regulation number is a label, not a threshold
# (Codex #826 follow-up: "Reg 30" leaked a digit and failed a valid Indian event forecast).
_BK_FORM_NAMES = re.compile(r"\b(?:10-?[kq]|8-?k|20-?f|6-?k|40-?f|def\s?14a|[sf]-\d+|13[dfg]|form\s+[34]|reg(?:ulation)?\s?\.?\s?\d+)\b", re.I)
# A quarter/half immediately followed by a bare CALENDAR year ('Q3 2027', '1H 2027', 'Q3 CY2027') is a
# US-regime period LABEL, not a numeric bar. `_AO_PERIOD_TOKENS` strips 'Q3 FY2027' and 'Mar 2027' but not
# 'Q3 2027' (the quarter is stripped, the bare year survives), so a pure event forecast 'the Q3 2027 filing
# reports the plant start-up' reads as numeric and fails check BK for missing comparison fields (Codex #826).
# Stripped BK-LOCALLY (not in the shared `_AO_PERIOD_TOKENS`, which check AO's committed-corpus results also
# depend on — widening it there flipped a committed run's AO verdict). Restricted to `20\d{2}`, NOT a bare
# `\d{4}`, so a quarter followed by a four-digit THRESHOLD ('Q4 2500 crore') keeps its number.
_BK_QTR_YEAR = re.compile(r"\b(?:q[1-4]|[1-4]q|h[12])\s+(?:cy\s*)?20\d{2}\b", re.I)
# A natural-language calendar date ('March 1, 2027', '1 March 2027', 'Mar. 1st 2027') is a DATE, not a
# numeric bar — DECISION_LEDGER.md says so outright ("a calendar date ... is not a number"). `_AO_PERIOD_TOKENS`
# strips ISO dates ('2027-03-01') and bare 'Mar 2027' but leaves the DAY + year of a month-day-year date, so
# an event forecast 'the permit is granted by March 1, 2027' leaks '1'/'2027' and fails check BK for missing
# comparison fields (Codex #826 follow-up). Stripped BK-LOCALLY for the same reason as `_BK_QTR_YEAR`
# (AO already settles these as document/event rows — widening the shared token would risk its corpus).
_BK_MONTHS = r"jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec"
_BK_NL_DATE = re.compile(
    r"\b(?:" + _BK_MONTHS + r")[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b|"   # Month D[,] YYYY
    r"\b\d{1,2}(?:st|nd|rd|th)?\s+(?:" + _BK_MONTHS + r")[a-z]*\.?,?\s+\d{4}\b",   # D Month[,] YYYY
    re.I)
# A numeric calendar date written with a slash, dash or DOT separator ('1/3/2027', '01-03-27',
# '01.03.2027' European, '2027/03/01' / '2027.03.01' year-first) is a deadline, not a numeric bar
# (Codex #826 follow-up). ISO 'YYYY-MM-DD' is already stripped upstream by `_AO_PERIOD_TOKENS`; this covers
# the day/month/year and year/month/day forms across all three separators — one `[/.\-]` class closes the
# whole separator space at once. The backreference requires BOTH separators to be the SAME character AND
# the final group to be 2-4 digits, so a decimal ('12.5%'), a version ('1.2.3') and a single-separator
# ratio ('Net debt / EBITDA', '3/4') are all untouched and still read numeric.
_BK_NUM_DATE = re.compile(r"\b\d{1,2}([/.\-])\d{1,2}\1\d{2,4}\b|\b\d{4}([/.\-])\d{1,2}\2\d{1,2}\b")

# The strips above remove the label shapes that would otherwise sit next to a comparator or look like a
# decimal. They can never be the whole answer: the space of numbered LABELS is open-ended (statute sections
# 'Companies Act Sections 230-232', compact period labels "Q3'27" / '3Q27', case and rule numbers, product
# names), so "any digit left after the strips is a threshold" keeps failing valid event forecasts one label
# shape at a time (Codex #826, raised seven times). So the final test is POSITIVE: after the strips, a
# number is a threshold only when something marks it as a measured quantity —
#   (a) a unit right after it ('59.3%', '250 bps', '3x', '₹2,500 crore', '$1.2bn'),
#   (b) a currency right before it ('$1.70', 'Rs 42', 'USD 10'),
#   (c) a comparator right before it ('above 3', 'at least 12', '>= 42', 'between 10 and 12', 'rises to 500'),
#   (d) its own shape — a decimal point or thousands separator ('15.5', '1,123'), which labels do not carry, or
#   (e) sitting in the dedicated `threshold` field, where any digit left after the strips still counts.
# A bare integer inside document prose ('Sections 230-232', "Q3'27 filing", 'Phase 3 readout') is a label.
# TIE-BREAK, stated once so it is not re-argued case by case: where the shape of the text cannot tell a bar
# from a label, the row is treated as NUMERIC. A forecast wrongly read as numeric costs its author two
# fields; a numeric forecast wrongly read as an event publishes with no comparable and feeds the Brier score
# unbenchmarked — the failure this check exists to stop (§24: prefer the error of omission). So a missed
# bar is a defect to fix here, while a filing window worded like a bar ('filed in 90 days or less') or an
# issuer whose name looks like a quantity ('3M') stays numeric by design.
_BK_UNIT = (r"(?:%|[xkm]\b|\s?(?:percent(?:age\s+points?)?|per\s+cent|pp|ppts?|bps?|basis\s+points?|times|"
            r"cents?|paise|pence|per\s+share|cr|crores?|lakhs?|lacs?|mn|mm|mln|million|bn|bln|billion|tn|trillion|"
            r"tonnes?|tons?|mt|mtpa|gw|mw|gwh|mwh|units?|stores?|outlets?|subscribers?|users?|customers?|"
            r"employees?|branches)\b)")
# A number that follows a document-part noun is a reference, not a quantity: 'Sections 230-232', 'Item 5.02'
# (an 8-K item), 'Rule 10b-5', 'Note 18', 'Phase 3', 'Clause 10.1 and 10.2'. Stripped with its continuation.
_BK_REF = r"\d[\w.()]*(?:-\w+)*"
_BK_REFERENCE = re.compile(
    r"(?:§+\s*|\b(?:items?|sections?|secs?|clauses?|articles?|rules?|notes?|para(?:graph)?s?|schedules?|"
    r"exhibits?|annex(?:ure)?s?|appendix|chapters?|phases?|tranches?|forms?)\b\.?\s*)"
    # ... unless the number carries a unit: 'Recurring revenue forms 30% of total' and 'the filing notes 500
    # stores opened' use these words as ordinary verbs, and stripping the number would hide a real bar
    # (Codex #826). Any unit in `_BK_UNIT` keeps the number, not only a percentage.
    r"(?!\d[\d,]*(?:\.\d+)?" + _BK_UNIT + r")"
    + _BK_REF + r"(?:\s*(?:,|and|&|–|/)\s*" + _BK_REF + r")*", re.I)
# Compact period labels the shared tokenizer leaves a year digit in: "Q3'27", "H1'27", "FY'27", '3Q27',
# '1H27'. The apostrophe or the glued digits mark a label; 'Q4 25%' (a space, then a quantity) is untouched.
_BK_COMPACT_PERIOD = re.compile(
    r"\b(?:q[1-4]|[1-4]q|h[12]|[12]h|fy)['’]\d{2}\b|\b(?:q[1-4]|[1-4]q|h[12]|[12]h)\d{2}\b", re.I)
_BK_NUM = r"\d[\d,]*(?:\.\d+)?"
_BK_CCY = r"(?:[$₹€£¥₩₽₺₪฿₫₱₦₴₸₨₡₲₵₭₮]|\b(?:rs\.?|inr|usd|eur|gbp|jpy|rmb|cny|hkd|krw|sar|aed|sgd|aud|cad|chf)\s?)"
_BK_CMP = (r"(?:>=|<=|[<>≥≤=~]|\b(?:above|below|over|under|exceed(?:s|ed|ing)?|at\s+least|at\s+most|"
           r"(?:more|less|greater|fewer|higher|lower)\s+than|between|reach(?:es|ed|ing)?|hits?|tops?|"
           r"cross(?:es|ed|ing)?|(?:rises?|falls?|drops?|grows?|increases?|decreases?|declines?|improves?|"
           r"expands?|contracts?|climbs?|slips?|widens?|narrows?|returns?|recovers?)\s+(?:to|by)|"
           r"equals?|minimum|maximum|min|max|floor|cap|ceiling|"
           # a plain statement of level: 'employee count is 500', 'is not 500', 'DSO at 30', 'stands at 42'
           r"(?:is|are|was|were)(?:\s+not)?|at|totals?|(?:stands?|remains?|stays?|holds?)(?:\s+at)?)\b)")
_BK_FILLER = r"(?:\s*(?:of|approximately|approx\.?|about|around|roughly|nearly|c\.)\b)?\s*"
_BK_THRESHOLD_NUMBER = re.compile(
    _BK_NUM + _BK_UNIT + "|" +                                # (a) number + unit
    _BK_CCY + r"\s?" + _BK_NUM + "|" +                        # (b) currency + number
    _BK_CMP + _BK_FILLER + r"[-+−]?" + _BK_NUM + r"(?![\d'’]|-\d)|" +   # (c) comparator + number
    # ... or a level stated with 'of': 'DSO of 30 days', 'EPS of 42'. A bare year is excluded, so 'by the
    # end of 2027' and 'the Act of 2013' stay labels.
    r"\bof\s+(?!(?:19|20)\d{2}\b)" + _BK_NUM + r"(?![\d'’]|-\d)|" +
    # ... or a comparator AFTER it: '30 days or lower', '500 stores or more', '42 or better'
    _BK_NUM + r"(?:\s+[a-z]+){0,2}\s+or\s+(?:lower|higher|more|less|fewer|greater|better|worse|below|above)\b|" +
    r"(?<![\d.,/])\d+\.\d+(?!\.?\d)|"                        # (d) a decimal ...
    r"(?<![\d.,/])\d{1,3}(?:,\d{2,3})+(?:\.\d+)?(?!\.?\d)",  #     ... or a thousands-separated number, with an optional decimal tail ('12,500.5' / '1,123.7': one thousands group + a decimal matched neither alt before — #826)
    # The trailing lookahead disqualifies a following dot ONLY when a digit follows it (…\.?\d), so a longer
    # version/date ('1.2.3', '01.03.2027') still doesn't read as a bare decimal, but a real decimal/thousands
    # bar at the END of a trigger sentence ('revenue prints 12,500.', 'the P/E re-rates to 22.5.') is no longer
    # dropped by the sentence-ending period — a numeric bar must not escape HARD GATE 11 (§17/§19).
    re.I)

def _bk_strip_labels(text):
    """Remove form names, period labels, calendar dates and document-part references — digits that
    are never a threshold."""
    text = _BK_FORM_NAMES.sub(" ", text)
    for _rx in (_BK_QTR_YEAR, _BK_COMPACT_PERIOD, _BK_NL_DATE, _BK_NUM_DATE, _BK_REFERENCE):
        text = _rx.sub(" ", text)
    return _AO_PERIOD_TOKENS.sub(" ", text)

def _bk_pins_a_threshold(e):
    """True if the forecast row `e` pins a numeric THRESHOLD in its threshold / confirmation /
    falsification text — a measured quantity, not a digit inside a document, period or date label."""
    # `str(v or "")` would drop a threshold of literal 0 (a valid numeric bar — e.g. FCF above 0 with
    # verbal triggers "turns positive" / "remains negative"), letting a numeric forecast skip the gate.
    # Treat only None/absent as empty, so a falsy-but-present value (0, 0.0) still counts (Codex #826).
    th = e.get("threshold")
    if isinstance(th, (int, float)) and not isinstance(th, bool):
        return True
    fields = ["" if e.get(k) is None else str(e.get(k))
              for k in ("threshold", "confirmation_trigger", "falsification_trigger")]
    # (e) The `threshold` field exists to hold the bar, so there the test stays the strict one: ANY digit
    # that survives the label strips is a threshold ('DSO 30 days', '42 cents per share', '42'). No unit
    # vocabulary can be complete, and missing a real bar is the costly direction — a numeric forecast would
    # publish with no comparable (Codex #826). The positive test applies only to the two trigger fields,
    # which are free prose where document, statute and period labels actually occur.
    if re.search(r"\d", _bk_strip_labels(fields[0])):
        return True
    # Fields are tested one at a time, so a comparator ending one field cannot pair with a digit
    # opening the next.
    return any(_BK_THRESHOLD_NUMBER.search(_bk_strip_labels(f)) for f in fields[1:])

def eval_bk_forecast_trigger_test(decision_date, forecast_ledger):
    """Core of check BK. Returns None (N/A — pre-gate, malformed/empty ledger, or no numeric forecast)
    or a list of violation strings (empty list = every numeric forecast row passes). Side-effect-free +
    module-level so the eval selftest and the live finish gate call the same logic."""
    if not (_isdate(decision_date) and decision_date >= BK_DATE):
        return None
    if not isinstance(forecast_ledger, list) or not forecast_ledger:
        return None  # T flags a non-list ledger; an empty ledger is allowed (§19)
    issues = []
    numeric = 0
    for i, e in enumerate(forecast_ledger):
        if not isinstance(e, dict):
            continue  # T flags non-object entries
        if not _bk_pins_a_threshold(e):
            continue  # an event forecast settled by a named document has no numeric threshold to benchmark
        numeric += 1
        fid = str(e.get("forecast_id") or f"#{i}")[:60]
        cb = e.get("comparable_basis")
        fl = e.get("fired_last_two_periods")
        if not (isinstance(cb, str) and cb.strip()):
            issues.append(f"forecast_ledger[{i}] ({fid}) pins a numeric threshold but has no comparable_basis — "
                          f"the like-for-like period/basis it is measured against (HARD GATE 11 check 1, §17)")
        if not isinstance(fl, bool):
            issues.append(f"forecast_ledger[{i}] ({fid}) missing fired_last_two_periods (bool) — whether the "
                          f"confirmation trigger, as written, would already have been met on the last two "
                          f"reported periods (HARD GATE 11 check 3, §17)")
    if not numeric:
        return None
    return issues

# ── Check BP (§19 / synthesizer.md Forecast Ledger "Exhaustive, partitioned triggers") — a numeric
# forecast's confirmation and falsification bars must MEET. A forecast carries ONE probability, so it is a
# yes/no proposition: the Brier score needs the event to resolve true or false. When the two triggers pin
# different numbers on the same measure ("confirm: revenue below EUR3,750m / falsify: revenue above
# EUR4,050m") there is a dead zone between them. A print inside it is neither a hit nor a miss, so the
# review loop — which rightly refuses to rewrite a frozen trigger — records "not assessable" and the row
# drops out of calibration. That is not neutral: the band absorbs exactly the near-misses, so the forecast
# can only ever be scored wrong when it is badly wrong, which flatters the hit rate and the Brier the AG
# calibration haircut is computed from. The engine then learns it is better calibrated than it is.
#
# Measured on the committed corpus (2026-11-27): 103 forecast rows in 21 decision records; this check
# judges a row in 20 of those records and finds a dead zone in 12 rows across 6 runs (AMZN_2026-07-10,
# DHER_2026-08-12, EMAAR_2026-07-03, ORCL_2026-08-14, TMCV_2026-06-07, UBER_2026-08-06), no overlap, and
# no false positive on a hand read of every judged row. The cost is on file: across the latest review of
# each reviewed run, 23 of the 50 forecasts that reached a terminal read were "not assessable", and two of
# those reviews name this shape outright — DHER_2026-08-12 F01 ("EUR4024.5m lies in the original
# EUR3750-4050 inconclusive band") and F02 ("EUR426.7m lies in the original EUR390-460 inconclusive band").
# Both were plain misses of the stated prediction that never reached the Brier score. Until now the
# partition rule was prose-only: check AO fails only the degenerate case of two IDENTICAL trigger
# sentences, and its own comment defers "outcome-space exhaustiveness" to authoring time.
#
# Deliberately narrow — precision over recall, because a violation stamps a thesis PROVISIONAL. A row is
# judged only on a measure where EACH trigger pins exactly one directional bar (a comparator from the
# closed UP/DOWN vocabulary below + a number) of the same currency and unit kind, pointing in OPPOSITE
# directions. Everything ambiguous is left alone: a trigger with two different bars of one kind (an
# AND/OR compound — "< consensus OR < year-ago"), a negated comparator ("does not exceed"), same-direction
# bars, bars of different units, a "between X and Y" range, and non-numeric (event) rows. On the judged
# measure the two numbers must be equal (one side inclusive); a plain integer count may instead be a
# discrete complement ("at least 2 of 3 quarters" / "at most 1"). A GAP (dead zone) and an OVERLAP (both
# triggers fire on the same outcome) are both partition failures — and that holds even if the author put
# the two bars on two different metrics of the same unit: then both, or neither, can happen, and the row
# still does not settle one way. There is no opt-out field: the fix is
# always available — make the falsification the exact complement of the confirmation, and carry the
# wide-miss level, if it matters, as its own forecast row or as a kill criterion. A print exactly ON a
# shared bar that both sides exclude (or both include) is not judged here; the authoring rule covers it.
# Forward-looking for pass/fail; eval.py also re-runs it as a retrospective advisory, because a dead-zone
# row in an already-published, still-open ledger is a live defect the next review will hit.
BP_DATE = "2026-12-08"
_BP_UP = (r"(?:>=|≥|>|\b(?:at\s+or\s+above|above|exceed(?:s|ed|ing)?|at\s+least|"
          r"(?:more|greater|higher)\s+than|not?\s+(?:less|lower|fewer)\s+than)\b)")
_BP_DN = (r"(?:<=|≤|<|\b(?:at\s+or\s+below|below|at\s+most|"
          r"(?:less|lower|fewer)\s+than|not?\s+(?:more|greater|higher)\s+than)\b)")
_BP_INCLUSIVE = re.compile(r">=|≥|<=|≤|\bat\s+or\b|\bat\s+(?:least|most)\b|\bnot?\s", re.I)
_BP_CCY = (r"(?:(?:us|hk|a|c|s|nz)?\$|[₹€£¥₩₽]|\b(?:rs\.?|inr|usd|eur|gbp|jpy|rmb|cny|cnh|hkd|krw|sar|aed|sgd|"
           r"aud|cad|chf|brl|egp|mxn|zar|idr|try)\.?\s?)")   # no trailing \b: 'EUR3,750m' / 'Rs17.00' glue the code to the digit
_BP_SUFFIX = (r"(?:%|\s?(?:percent(?:age\s+points?)?|per\s+cent|ppts?|pp|bps?|basis\s+points?|x|times|"
              r"k|thousand|lakhs?|lacs?|crores?|cr|mn|mm|mln|million|m|bn|bln|billion|b|tn|trillion)\b)")
_BP_FILL = r"(?:\s*(?:of|approximately|approx\.?|about|around|roughly|nearly|c\.)\b)?\s*~?\s*"
_BP_BAR = re.compile(
    r"(?P<cmp>" + _BP_UP + "|" + _BP_DN + r")" + _BP_FILL + r"(?P<ccy>" + _BP_CCY + r")?\s?"
    r"(?P<num>[-+−]?" + _BK_NUM + r")(?![\d'’])(?P<suf>" + _BP_SUFFIX + r")?", re.I)
# The comparator written AFTER the number: '4.46x or higher', '500 or fewer'. Always inclusive.
_BP_BAR_POST = re.compile(
    r"(?P<ccy>" + _BP_CCY + r")?\s?(?P<num>[-+−]?" + _BK_NUM + r")(?P<suf>" + _BP_SUFFIX + r")?"
    r"\s+or\s+(?P<word>higher|more|greater|above|lower|less|fewer|below)\b", re.I)
_BP_UP_ONLY = re.compile(r"^" + _BP_UP + r"$", re.I)
# A negated comparator ('does not exceed 5%', 'fails to hold above', 'never below') reverses its meaning.
# Rather than guess the scope of the negation, the bar is marked ambiguous and its measure is not judged.
# ('not less than' / 'no more than' are whole comparators above, not negations.)
_BP_NEGATED = re.compile(r"(?:\b(?:not|never|cannot|without|no\s+longer|fail(?:s|ed|ing)?\s+to|unable\s+to)|n['’]t)"
                         r"(?:\s+[a-z]+){0,2}\s*$", re.I)
_BP_CCY_CANON = {"$": "usd", "us$": "usd", "usd": "usd", "₹": "inr", "rs": "inr", "inr": "inr", "€": "eur",
                 "eur": "eur", "£": "gbp", "gbp": "gbp", "¥": "jpy", "jpy": "jpy", "rmb": "cny", "cny": "cny",
                 "cnh": "cny", "₩": "krw", "krw": "krw"}
_BP_SCALE = {"k": 1e3, "thousand": 1e3, "lakh": 1e5, "lakhs": 1e5, "lac": 1e5, "lacs": 1e5, "cr": 1e7,
             "crore": 1e7, "crores": 1e7, "m": 1e6, "mn": 1e6, "mm": 1e6, "mln": 1e6, "million": 1e6,
             "b": 1e9, "bn": 1e9, "bln": 1e9, "billion": 1e9, "tn": 1e12, "trillion": 1e12}

def _bp_bars(text):
    """Every directional numeric bar in one trigger, as dicts {dir, value, incl, sig, raw, ambiguous}.
    `sig` = (currency, unit kind) — the measure the bar is on; `value` is scaled to base units so
    '$2.86bn' and '$2,860m' compare equal."""
    text = _bk_strip_labels(text)
    found = []
    for m in _BP_BAR.finditer(text):
        cmp_ = m.group("cmp").strip()
        found.append((m, "up" if _BP_UP_ONLY.match(cmp_) else "dn", bool(_BP_INCLUSIVE.search(cmp_)),
                      bool(_BP_NEGATED.search(text[:m.start()]))))
    for m in _BP_BAR_POST.finditer(text):
        if any(p.start("num") == m.start("num") for p, _, _, _ in found):
            continue  # 'at or above 4.46x or higher' — already read by the prefix form
        up = m.group("word").lower() in ("higher", "more", "greater", "above")
        found.append((m, "up" if up else "dn", True, bool(_BP_NEGATED.search(text[:m.start()]))))
    bars = []
    for m, direction, incl, negated in found:
        try:
            value = float(m.group("num").replace(",", "").replace("−", "-"))
        except ValueError:
            continue
        suf = re.sub(r"\s+", " ", (m.group("suf") or "").strip().lower())
        ccy = re.sub(r"[\s.]", "", (m.group("ccy") or "").lower())
        ccy = _BP_CCY_CANON.get(ccy, ccy)
        if suf in _BP_SCALE:
            kind, value = "amount", value * _BP_SCALE[suf]
        elif suf in ("%", "percent", "per cent"):
            kind = "pct"
        elif suf.startswith(("pp", "percentage")):
            kind = "pp"
        elif suf.startswith(("bp", "basis")):
            kind = "bps"
        elif suf in ("x", "times"):
            kind = "x"
        else:
            kind = "amount" if ccy else "plain"
        bars.append({"dir": direction, "value": value, "incl": incl, "sig": (ccy, kind),
                     "raw": re.sub(r"\s+", " ", m.group(0).strip()), "ambiguous": negated,
                     "integer": kind == "plain" and not suf and float(value).is_integer()})
    return bars

def _bp_single_bar_by_measure(bars):
    """{sig: bar} for each measure on which the trigger pins exactly ONE distinct, unambiguous bar."""
    by_sig = {}
    for b in bars:
        by_sig.setdefault(b["sig"], []).append(b)
    out = {}
    for sig, group in by_sig.items():
        if any(b["ambiguous"] for b in group):
            continue
        if len({(b["dir"], b["value"]) for b in group}) == 1:
            out[sig] = group[0]
    return out

def eval_bp_forecast_outcome_partition(decision_date, forecast_ledger):
    """Core of check BP. Returns None (N/A — pre-gate, malformed/empty ledger, or no row with a pair of
    opposed same-measure bars to judge) or a list of violation strings (empty list = every judged row's
    triggers meet). Side-effect-free + module-level so the eval selftest, the retrospective advisory and
    the live finish gate call the same logic."""
    if not (_isdate(decision_date) and decision_date >= BP_DATE):
        return None
    if not isinstance(forecast_ledger, list) or not forecast_ledger:
        return None  # T flags a non-list ledger; an empty ledger is allowed (§19)
    issues = []
    judged = 0
    for i, e in enumerate(forecast_ledger):
        if not isinstance(e, dict):
            continue  # T flags non-object entries
        ct, ft = e.get("confirmation_trigger"), e.get("falsification_trigger")
        if not (isinstance(ct, str) and isinstance(ft, str)):
            continue
        cbars = _bp_single_bar_by_measure(_bp_bars(ct))
        fbars = _bp_single_bar_by_measure(_bp_bars(ft))
        fid = str(e.get("forecast_id") or f"#{i}")[:60]
        for sig in sorted(set(cbars) & set(fbars)):
            c, f = cbars[sig], fbars[sig]
            if c["dir"] == f["dir"]:
                continue  # same-direction bars are not a confirm/falsify pair on one threshold
            judged += 1
            up, dn = (c, f) if c["dir"] == "up" else (f, c)
            if math.isclose(up["value"], dn["value"], rel_tol=1e-9, abs_tol=1e-12):
                continue  # the bars meet — the outcome space is partitioned
            if up["integer"] and dn["integer"]:
                # a plain count: 'at least 2' / 'at most 1' (or 'more than 1' / 'fewer than 2') is a clean split
                lo_of_up = up["value"] if up["incl"] else up["value"] + 1
                hi_of_dn = dn["value"] if dn["incl"] else dn["value"] - 1
                if lo_of_up == hi_of_dn + 1:
                    continue
            tail = ("make the falsification trigger the exact complement of the confirmation trigger (same "
                    "number, opposite comparator, one side 'at or'); carry a wide-miss level as its own "
                    "forecast row or a kill criterion (§19; synthesizer.md Forecast Ledger 'Exhaustive, "
                    "partitioned triggers')")
            if up["value"] > dn["value"]:
                issues.append(f"forecast_ledger[{i}] ({fid}) triggers leave a dead zone — confirmation "
                              f"'{c['raw']}' vs falsification '{f['raw']}': an outcome between the two bars is "
                              f"neither a hit nor a miss, so the review loop cannot score it and the row's single "
                              f"probability is not the probability of a yes/no event; {tail}")
            else:
                issues.append(f"forecast_ledger[{i}] ({fid}) triggers overlap — confirmation '{c['raw']}' vs "
                              f"falsification '{f['raw']}': an outcome between the two bars fires BOTH, so the "
                              f"row cannot settle one way; {tail}")
    if not judged:
        return None
    return issues

# ── Check BQ (§5 / §19 / synthesizer.md Forecast Ledger "Named settleable document") — a numeric
# forecast must say WHERE its outcome will be printed and ON WHAT DEFINITION, and that definition must be
# the one its bar was struck on. A bar can be a clean number, meet its opposite (check BP), carry a
# comparable (check BK) and still be impossible to score: the review opens the settling document and finds
# a figure measured a different way from the bar. It then rightly refuses to mark a hit or a miss, records
# "not assessable", and the row never reaches the Brier score.
#
# Measured on the committed corpus (2026-11-28): across the latest review of each reviewed run, 23
# forecasts read "not assessable". Eleven of them are this defect, more than any other cause:
#   - seven bars were struck on one definition and settled on another — HAIER_2026-08-13 gross margin
#     ("FY25 vendor gross margin 26.33% [vs] company-derived 26.66%") and its half-year beat set against a
#     standalone-quarter consensus; ORCL_2026-08-14 gross margin and strict net debt/EBITDA ("No vendor
#     EBITDA is silently recast as company-reported"); UBER_2026-08-06 SG&A ratio ("thresholds came from
#     vendor SG&A ... not a demonstrated bridge to the filing lines" — the filing's own lines gave 17.7%
#     against a 20.50% bar); TMCV_2026-06-07 underlying EBITDA margin; INDIAMART_2026-08-14 (a
#     consolidated bar, a standalone disclosure);
#   - four had an outcome that IS a later data-vendor reading nobody could obtain — EMAAR_2026-07-10
#     ("no matched standalone-Q2 EPS and EBITDA against frozen consensus"), HAIER_2026-08-13 ("the exact
#     FIRST post-H1 Capital IQ refresh ... no paid pull is authorized"), UBER_2026-08-06 and
#     UBER_2026-08-09 (pre-print consensus history "not independently verified").
# The authoring rule ("State WHERE the answer will come from") was prose inside a trigger sentence, with
# no field to hold the answer and no check.
#
# Contract: every forecast_ledger row that pins a numeric threshold (check BK's own test) carries
#   "settles_on": {"document": "...", "basis": "as_reported" | "derived" | "vendor", "definition": "..."}
#   - as_reported: the document prints the figure under the named caption; `definition` gives that caption
#     and its scope (consolidated / standalone, statutory / adjusted, period).
#   - derived: nobody prints the figure; `definition` is the formula over captions the document does print,
#     so a reviewer recomputes it instead of declining to.
#   - vendor: the outcome is itself a data-vendor reading (a consensus level, a vendor-computed multiple);
#     `document` names the vendor and `definition` the field and snapshot date. Settling it needs a dated
#     export in the pool, so a record may not rest ALL its numeric forecasts on this basis.
# Fails: a missing/blank part; an unknown basis; a vendor named as the document of an as_reported /
# derived row; a derived definition with no formula; a vendor basis whose document
# names no vendor; an as_reported / derived row whose `comparable_basis` (check BK) takes its figure from
# a data vendor and names no filing — the bar's history is then the vendor's number, not the document's
# (§5: "a vendor's number and the filing's number for the same metric are not interchangeable"); and a
# record whose every numeric forecast is vendor-settled. A comparable that quotes a frozen CONSENSUS level
# from a vendor is fine: the consensus is the bar, and the reported figure is what gets measured.
# Presence, shape and self-consistency only — whether the named caption really is what the document
# prints stays with the author and verify-evidence. Event rows are N/A. Forward-looking: committed runs
# predate the field, so they are N/A, not retro-failed.
BQ_DATE = "2026-12-10"
BQ_BASES = ("as_reported", "derived", "vendor")
_BQ_VENDOR = re.compile(r"\b(?:capital\s?iq|cap\s?iq|ciq|s&p\s+(?:capital|global\s+market)|bloomberg|factset|"
                        r"refinitiv|lseg|eikon|visible\s+alpha|morningstar|screener(?:\.in)?|trendlyne|"
                        r"tikr|koyfin|yahoo\s+finance|data[\s-]?vendor|"
                        # bare 'vendor' is also a business word ('vendor financing'), so it counts only
                        # when it qualifies a figure
                        r"vendor[\s-](?:derived|computed|basis|figure|field|export|data|definition|"
                        r"consensus|estimate|number))\b", re.I)
# 'less' is a subtraction word ("revenue less cost of sales") but not in "less than"; a missed formula
# word stamps a correct row PROVISIONAL, so the vocabulary errs wide (Gemini review, PR #834).
_BQ_FORMULA = re.compile(r"[/÷×*+=−]|\s-\s|\b(?:divided\s+by|minus|less(?!\s+than)|times|plus|sum\s+of|ratio\s+of|"
                         r"multiplied\s+by|net\s+of|as\s+a\s+(?:percentage|share|%)\s+of)\b", re.I)

def eval_bq_forecast_settlement_basis(decision_date, forecast_ledger):
    """Core of check BQ. Returns None (N/A — pre-gate, malformed/empty ledger, or no numeric forecast)
    or a list of violation strings (empty list = every numeric forecast row passes). Side-effect-free +
    module-level so the eval selftest and the live finish gate call the same logic."""
    if not (_isdate(decision_date) and decision_date >= BQ_DATE):
        return None
    if not isinstance(forecast_ledger, list) or not forecast_ledger:
        return None  # T flags a non-list ledger; an empty ledger is allowed (§19)
    issues = []
    numeric = vendor_rows = 0
    for i, e in enumerate(forecast_ledger):
        if not isinstance(e, dict) or not _bk_pins_a_threshold(e):
            continue  # T flags non-object rows; an event forecast has no measured figure to define
        numeric += 1
        tag = f"forecast_ledger[{i}] ({str(e.get('forecast_id') or f'#{i}')[:60]})"
        so = e.get("settles_on")
        if not isinstance(so, dict):
            issues.append(f"{tag} pins a numeric threshold but has no settles_on object — name the document "
                          f"that will print the outcome, the basis (as_reported / derived / vendor) and the "
                          f"definition the bar was struck on (§5/§19)")
            continue
        doc, basis, defn = (so.get(k) for k in ("document", "basis", "definition"))
        doc = doc.strip() if isinstance(doc, str) else ""
        defn = defn.strip() if isinstance(defn, str) else ""
        if not doc:
            issues.append(f"{tag} settles_on.document is blank — name the one document that prints the outcome")
        if not defn:
            issues.append(f"{tag} settles_on.definition is blank — give the caption as the document prints it, "
                          f"or the formula over its captions")
        if basis not in BQ_BASES:
            issues.append(f"{tag} settles_on.basis is {basis!r} — must be one of {', '.join(BQ_BASES)}")
            continue
        if basis == "vendor":
            vendor_rows += 1
            if doc and not _BQ_VENDOR.search(doc):
                issues.append(f"{tag} settles_on.basis is 'vendor' but settles_on.document names no data vendor "
                              f"— name the vendor export that will hold the reading, or change the basis")
            continue
        # Only the DOCUMENT is tested: a definition that reconciles away from a vendor figure ("as printed
        # in the income statement, not the Capital IQ 26.33%") is the author doing this right.
        if _BQ_VENDOR.search(doc):
            issues.append(f"{tag} settles_on.basis is '{basis}' but settles_on.document names a data vendor — "
                          f"a vendor's figure is not what the company's document prints (§5); name the company "
                          f"document, or declare basis 'vendor'")
        if basis == "derived" and defn and not _BQ_FORMULA.search(defn):
            issues.append(f"{tag} settles_on.basis is 'derived' but settles_on.definition carries no formula — "
                          f"write the calculation over the captions the document prints, so a reviewer can "
                          f"recompute it")
        cb = e.get("comparable_basis")
        if (isinstance(cb, str) and _BQ_VENDOR.search(cb) and not _AO_NAMED_DOC.search(cb)
                and not _AO_CONSENSUS.search(cb)):
            issues.append(f"{tag} settles on a company document ('{basis}') but comparable_basis takes its "
                          f"figure from a data vendor and names no filing — the bar and the outcome are then "
                          f"measured two different ways and the review cannot score the row; restate the "
                          f"comparable from the document's own captions (§5/§17)")
    if not numeric:
        return None
    if vendor_rows == numeric:
        issues.append(f"all {numeric} numeric forecast row(s) settle on a data-vendor reading — the review "
                      f"loop works from public documents and cannot buy a pull; add at least one forecast "
                      f"settled by a company document (§19)")
    return issues


# ── Check BW (§17 / §19) — a forecast's window must outlast the report that settles it. Checks BP / BK / BQ
# make a numeric row a clean yes/no on the right document and definition; none of them asks whether that
# document will be OUT before the window closes. Report dates are usually vendor-modelled and slip by days.
# When the window closes on the guessed day, the forecast about the NUMBER is lost to the CALENDAR.
#
# On file (2026-12-30), five rows in three runs, all closing on the expected report day itself (ORCL #2 pins no
# number, so this check would not have judged it; the other four it flags):
#   - UBER_2026-08-09 #1 (65%): Q3 EBITDA at or above $2,960m, window closed 2026-11-03. The company printed
#     $2,963m on 2026-11-04. The review recorded `expired`, which calibrate.py scores as a MISS: the engine
#     was right about the figure and its track record says it was wrong.
#   - SMPL_2026-08-06 #1: window closed 2026-10-23, printed 2026-10-27; one review says `not assessable`, the
#     next day's says `expired`.
#   - ORCL_2026-08-14 #1, #2, #4: a one-day window, 2026-09-04, printed 2026-09-10; each review cites the
#     missed window among its reasons for not scoring the row.
#
# Contract: a numeric row settled `as_reported` / `derived` also carries `settles_on.expected_release`:
#   - "YYYY-MM-DD", the day the document is expected (the LAST one, if the row needs several). The window
#     must close at least BW_SLIP_DAYS later; or
#   - "unscheduled", when no publication date exists: a market price, or an event whose own deadline is what
#     is being forecast. Refused when `document` is a periodic report, which always has an expected date.
# The close is read with check AS's own reader, because that is what `overdue` and calibrate.py act on, and
# from the `time_window` text too, because that is what the reviewer reads; the EARLIER one must clear. A
# window neither can date is a failure: calibrate.py would never count that forecast as due. A release date
# already behind the publication date is a failure too: the figure may be out, and then it is no forecast.
# `vendor` rows are N/A (BQ makes them name a snapshot date). Rows with no usable settles_on are BQ's to
# report. Whether the expected date is a good estimate stays the author's judgment. Forward-looking.
BW_DATE = "2027-01-01"
BW_SLIP_DAYS = 14   # a judgment margin: the slips on file ran 1, 4 and 6 days, too few to measure a rate
BW_UNSCHEDULED = "unscheduled"
_BW_PERIODIC = re.compile(r"\b(?:10-[kq]|20-f|40-f|annual\s+report|interim\s+report|half-year(?:ly)?\s+report|"
                          r"quarterly\s+(?:report|filing)|(?:earnings|results)\s+(?:release|announcement|filing)|"
                          r"(?:quarterly|interim|annual|half-year|full-year|financial|[qh][1-4]|fy\s?\d{2,4})\s+results)\b", re.I)

def eval_bw_forecast_window_outlasts_release(judged_date, forecast_ledger):
    """Core of check BW. Returns None (N/A — pre-gate, malformed/empty ledger, or no numeric row settled by a
    company document) or a list of violation strings (empty = pass). Side-effect-free + module-level so the
    eval selftest and the live finish gate call the same logic."""
    if not (_isdate(judged_date) and judged_date >= BW_DATE):
        return None
    if not isinstance(forecast_ledger, list):
        return None  # T flags a non-list ledger
    issues, judged = [], 0
    for i, e in enumerate(forecast_ledger):
        so = e.get("settles_on") if isinstance(e, dict) else None
        if not isinstance(so, dict) or so.get("basis") not in ("as_reported", "derived") \
                or not _bk_pins_a_threshold(e):
            continue
        judged += 1
        tag = f"forecast_ledger[{i}] ({str(e.get('forecast_id') or f'#{i}')[:60]})"
        rel = so.get("expected_release")
        rel = rel.strip() if isinstance(rel, str) else ""
        doc = str(so.get("document") or "")
        # Every judged row needs a readable close; "unscheduled" waives only the release date and the 14 days.
        closes = [c for c in (_as_due_date(e), due_date_from_text(e.get("time_window"))) if c]
        if not closes:
            issues.append(f"{tag} the window has no readable closing date (time_window {str(e.get('time_window'))[:60]!r}) "
                          f"— write it as 'YYYY-MM-DD to YYYY-MM-DD', or the forecast is never counted as due (§19)")
        if rel == BW_UNSCHEDULED:
            if _BW_PERIODIC.search(doc):
                issues.append(f"{tag} settles_on.expected_release is '{BW_UNSCHEDULED}' but settles_on.document is a "
                              f"periodic report ({doc[:60]!r}) — give the date it is expected")
            continue
        if not (len(rel) == 10 and _isdate(rel)):
            issues.append(f"{tag} settles_on.expected_release is {so.get('expected_release')!r} — give the "
                          f"YYYY-MM-DD date the settling document is expected, or '{BW_UNSCHEDULED}' for a market "
                          f"price or an event whose own deadline is the forecast (§17)")
            continue
        if rel < judged_date:
            issues.append(f"{tag} settles_on.expected_release {rel} is before the publication date {judged_date} — "
                          f"check whether the document is already out; a published figure is not a forecast, and an "
                          f"overdue one needs a new expected date (§19)")
            continue
        if not closes:
            continue  # already reported above
        room = (datetime.date.fromisoformat(min(closes)) - datetime.date.fromisoformat(rel)).days
        if room < BW_SLIP_DAYS:
            issues.append(f"{tag} the window closes {min(closes)}, {room} day(s) after the expected release {rel} — "
                          f"leave at least {BW_SLIP_DAYS}, or a report that slips a few days turns a right call into "
                          f"a recorded miss (UBER_2026-08-09); move the close in time_window and window_end, not "
                          f"the threshold (§17/§19)")
    return issues if judged else None


def _isdate(s):
    import datetime
    try:
        datetime.date.fromisoformat(s)
        return True
    except Exception:
        return False


def _tonum(v):
    """Coerce an int/float (non-bool) or a numeric string to a FINITE float; None if not coercible or
    non-finite. Mirrors the float(...) coercion the live scenario-math block already applies to
    return_pct/probability — but float("nan")/float("inf") parse successfully in Python, and a NaN best
    case makes every comparison False (silently "spanning") while an Infinity best case trivially spans
    without ever naming a real value, so a finite check after conversion is required, not optional."""
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        f = float(v)
    elif isinstance(v, str):
        try:
            f = float(v.strip())
        except (ValueError, TypeError):
            return None
    else:
        return None
    return f if math.isfinite(f) else None
