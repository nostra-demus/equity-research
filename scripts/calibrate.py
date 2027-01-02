#!/usr/bin/env python3
"""calibrate.py — the decision engine's calibration scoreboard (deterministic core).

WHY THIS EXISTS
---------------
The engine makes real-money calls. Whether those calls are actually good is a STATISTICAL
question, and the statistics have to be exact and reproducible — not re-derived in prose by a
model each run (which drifts). This module computes every calibration number the scoreboard needs
from the standing decision ledger, so `/research:calibrate` becomes a thin wrapper that runs it and
commits (mirroring `scripts/screener_calibrate.py`). The hard discipline of `CLAUDE.md` §1/§11/§19
is enforced in code: below the resolved-history floor, a skill metric is WITHHELD (null / "insufficient
(N=k)"), never estimated. A scoreboard that flatters a tiny sample is worse than an empty one.

WHAT IT COMPUTES (each gated by its own floor; withheld, never faked, below it)
  • Brier score + Murphy decomposition (reliability / resolution / uncertainty) over resolved
    binary forecasts, with the decomposition residual reported so the identity is auditable.
  • Reliability read: realized frequency per CLAUDE.md §10 probability band.
  • Clopper-Pearson EXACT binomial confidence interval on every hit rate (no normal approximation —
    honest at small N). Implemented from the regularized incomplete beta (pure stdlib).
  • Benchmark-adjusted directional hit rate: a call "hits" only if it beats its OWN benchmark in the
    bet's direction (a long that merely rode a rising market did not hit) — never a raw return.
  • Selected − Rejected basket spread (the §2 North Star; scoring the rejections ~doubles effective N).
  • Sequential e-process (anytime-valid): a mixture e-value of the directional hit rate vs p=0.5, so a
    monthly check carries NO peeking penalty (unlike a fixed-N p-value). The proxy threshold is reported
    only above its sample/independence floors; neither reported return family establishes verified skill.
  • Cluster / effective-N: forecasts within one run/ticker are not independent bets; the conservative
    effective N (distinct tickers) is reported alongside the raw count so significance is not overstated.
  • Months-to-significance + a standing honesty statement printed every run: WHEN a real verdict
    becomes possible at the observed resolution-arrival rate, so "not yet" is quantified, not vague.
  • Provenance-aware slices by recorded provider and exact execution profile. Forecast calibration is
    attributed to the terminal decision author; directional and basket outcomes to the whole pipeline.
    Claude, Codex, mixed, partially observed, invalid, and legacy/unknown stay separate. The
    global number remains an explicitly labelled operational aggregate, never evidence that either
    provider is calibrated or better. No provider ranking or confidence haircut is generated.

TRUTH-INTEGRITY GATE (added 2026-07-30 — closes the verify-evidence dead-end)
  Every standing entry carries `ledger_records.resolve_integrity_status()`'s read of the run's
  truth-integrity: "verified" (verify-evidence ran, verdict Clean/Minor issues), "provisional"
  (verify-evidence found Material issues/Failed, or the /research:full finish-gate stamped
  final_thesis.md PROVISIONAL for any reason), or "unaudited" (verify-evidence never ran on this
  run). A "provisional" run's forecasts/returns are EXCLUDED from every skill-scoring number above
  (Brier, hit rate, cohort returns, e-value, months-to-significance) — see `excluded_provisional` in
  the output — because the run is one the engine itself has flagged as possibly wrong; scoring its
  realized outcome would tell the scoreboard nothing about whether the ENGINE is calibrated, only
  whether an unverified number happened to land somewhere. An "unaudited" run is NOT excluded
  (absence of an audit is not evidence of a defect, CLAUDE.md §11) — it scores exactly as before.

CONTRACT
  • Reads the STANDING, corrected ledger via scripts/ledger_records.py (drops superseded runs, applies
    errata on read) — never a raw glob. Read-only on every decision/review record.
  • Writes ONE derived, regenerable pair under analyses/performance/ (a snapshot, not an immutable
    record): <TODAY>_calibration_summary.json + <TODAY>_decision_performance_summary.md.
  • Preserves the Phase-6 feedback contract (frameworks/DECISION_LEDGER.md §18): `verdict` starts with
    "Pre-data" when below floor (the synthesizer keys on that prefix), and `calibration_by_module` /
    `calibration_by_forecast_type` are keyed by the exact owner_module / forecast_type value, each
    "insufficient (N=k)" below its own floor. `calibration_by_thesis_type` (added 2026-07-27, CLAUDE.md
    §14/§24 Filter 2) is keyed the same way, but each resolved forecast is tagged with EVERY
    `thesis_type[]` value its own decision record carries (a record is routinely multi-labelled, e.g.
    ["Company-specific", "Governance turnaround"]) — so one pair can count toward several slices, never
    exactly one. This is what lets the engine's own historical hit rate on, say, "Governance turnaround"
    calls feed the base-rate penalty §24 Filter 2 already demands in prose, instead of that penalty
    staying generic and un-calibrated against the engine's own record.
  • Extends (never replaces) that output with `provider_calibration_schema_version`,
    `calibration_by_provider`, `calibration_by_execution_profile`, and `provider_comparison`. The fixed
    nine-field `calibration_feedback` consumer contract and its haircut rules are unchanged.
  • Pure + importable; the CLI runs only under __main__. Deterministic: identical inputs → identical
    output (modulo the generated_at timestamp).

CLI:
  python3 scripts/calibrate.py                 # write the dated summary pair
  python3 scripts/calibrate.py --print          # also print the JSON
  python3 scripts/calibrate.py --scope TICKER   # restrict to one ticker
  python3 scripts/calibrate.py --selftest       # run the pure-math + assembly selftests
"""
from __future__ import annotations

import glob
import json
import math
import os
import re
import statistics
import sys
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_EVEN

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "scripts"))
from ledger_records import load_standing_records  # noqa: E402
from market_prices import load_feed  # noqa: E402 — optional price feed (EXTERNAL_DATA §7A); absent → graceful fallback
from provider_calibration import execution_identity as shared_execution_identity  # noqa: E402
from overdue_checks import forecast_sentence_key, unique_forecast_sentence_targets  # noqa: E402
from overdue_checks import _br_acknowledged as owns_verdict_change  # noqa: E402 — check BR's ownership rule
from overdue_checks import MISS_ERRORS, MISS_NO_ERROR, miss_cause  # noqa: E402 — check BZ's closed list
from overdue_checks import _as_due_date as forecast_due_date, review_forecast_links  # noqa: E402 — the SAME
#   due-date reader and review linkage check AS uses, so "matured" and "still unresolved" mean one thing

PERF_DIR = os.path.join(REPO, "analyses", "performance")

# ── Floors (CLAUDE.md §11). Below each, the corresponding metric is WITHHELD, never estimated. ──
MIN_RESOLVED_FORECASTS = 10   # before any Brier / reliability curve
MIN_SLICE_TICKERS = 5         # distinct tickers a module/type slice needs before it's an ACTIONABLE Phase-6
                              # haircut (forecasts inside one ticker are correlated, not independent)
MIN_REVIEWED_PER_BASKET = 5   # before any cohort basket return is quoted
MIN_DIRECTIONAL_HITS = 10     # before a directional hit rate / e-process verdict
MIN_PROJECT_N = 5             # before months-to-significance will project (a rate from <5 bets is noise)
E_ALPHA = 0.05                # e-value skill threshold is 1/E_ALPHA = 20

# CLAUDE.md §10 probability bands (label, low, high), as fractions.
BANDS = [
    ("Remote (0-10%)", 0.00, 0.10),
    ("Very unlikely (10-25%)", 0.10, 0.25),
    ("Unlikely (25-45%)", 0.25, 0.45),
    ("Toss-up (45-60%)", 0.45, 0.60),
    ("Likely (60-75%)", 0.60, 0.75),
    ("Very likely (75-90%)", 0.75, 0.90),
    ("Almost certain (90-100%)", 0.90, 1.001),
]

# Resolution status → realized outcome for a forecast (1 = predicted event happened, 0 = did not,
# None = unresolved). Matched case-insensitively; anything not listed is treated as unresolved.
_CONFIRM = {"confirmed", "correct", "hit", "true", "occurred", "played out", "vindicated", "yes"}
# `expired`/`lapsed`/`elapsed` = the window passed and the predicted (confirmation) event did NOT happen —
# that is a SETTLED MISS (realized 0), not unresolved. Dropping it would understate the sample and flatter
# calibration by silently discarding the timed-out losses. ("expired unresolved"/"not assessable" stay None.)
_FALSIFY = {"falsified", "wrong", "missed", "false", "did not occur", "failed", "broken", "no",
            "expired", "lapsed", "elapsed"}
# everything else ("still open", "open", "not assessable", "too early", "pending", "expired unresolved") → None


# ════════════════════════════════════════════════════════════════════════════════════════════════
#  LAYER 1 — pure statistics (unit-tested against known answers in scripts/test_calibrate.py)
# ════════════════════════════════════════════════════════════════════════════════════════════════

def _betacf(a, b, x):
    """Continued fraction for the incomplete beta (Numerical Recipes, Lentz's method)."""
    MAXIT, EPS, FPMIN = 200, 3.0e-12, 1.0e-300
    qab, qap, qam = a + b, a + 1.0, a - 1.0
    c = 1.0
    d = 1.0 - qab * x / qap
    if abs(d) < FPMIN:
        d = FPMIN
    d = 1.0 / d
    h = d
    for m in range(1, MAXIT + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1.0 + aa * d
        if abs(d) < FPMIN:
            d = FPMIN
        c = 1.0 + aa / c
        if abs(c) < FPMIN:
            c = FPMIN
        d = 1.0 / d
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1.0 + aa * d
        if abs(d) < FPMIN:
            d = FPMIN
        c = 1.0 + aa / c
        if abs(c) < FPMIN:
            c = FPMIN
        d = 1.0 / d
        de = d * c
        h *= de
        if abs(de - 1.0) < EPS:
            break
    return h


def betai(x, a, b):
    """Regularized incomplete beta I_x(a,b) ∈ [0,1]. Pure stdlib (uses math.lgamma)."""
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return 1.0
    lbeta = math.lgamma(a) + math.lgamma(b) - math.lgamma(a + b)
    bt = math.exp(a * math.log(x) + b * math.log(1.0 - x) - lbeta)
    if x < (a + 1.0) / (a + b + 2.0):
        return bt * _betacf(a, b, x) / a
    return 1.0 - bt * _betacf(b, a, 1.0 - x) / b


def beta_ppf(p, a, b):
    """Inverse of I_x(a,b): the x with betai(x,a,b)=p. Bisection (monotone in x). 80 halvings drive the
    interval to 2^-80 (≪ float64 machine epsilon ~1e-16), so the result is bit-identical to more
    iterations — betai's own ~1e-12 precision is the binding limit, reached well before then."""
    if p <= 0.0:
        return 0.0
    if p >= 1.0:
        return 1.0
    lo, hi = 0.0, 1.0
    for _ in range(80):
        mid = 0.5 * (lo + hi)
        if betai(mid, a, b) < p:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def clopper_pearson(k, n, alpha=0.05):
    """Exact (Clopper-Pearson) two-sided binomial CI for k successes in n trials.
    Returns (lo, hi). Boundary-correct: k=0 → lo=0; k=n → hi=1. No normal approximation."""
    if n <= 0:
        return (0.0, 1.0)
    lo = 0.0 if k == 0 else beta_ppf(alpha / 2.0, k, n - k + 1)
    hi = 1.0 if k == n else beta_ppf(1.0 - alpha / 2.0, k + 1, n - k)
    return (round(lo, 6), round(hi, 6))


def brier(pairs):
    """Mean squared error of predicted probability vs binary outcome. pairs = [(p∈[0,1], y∈{0,1})]."""
    if not pairs:
        return None
    return round(sum((p - y) ** 2 for p, y in pairs) / len(pairs), 6)


def murphy_decomposition(pairs, bands=BANDS):
    """Brier = reliability − resolution + uncertainty (Murphy 1973), binned by the §10 bands.
    reliability  (lower better): mean sq gap between predicted prob and realized freq within a band.
    resolution   (higher better): how far each band's realized freq sits from the base rate.
    uncertainty  (fixed by data): base_rate·(1−base_rate) — the irreducible variance.
    Returns the three terms, the base rate, and the residual brier−(rel−res+unc) (≈0 up to binning)."""
    if not pairs:
        return None
    n = len(pairs)
    base = sum(y for _, y in pairs) / n
    buckets = {}  # band index -> list of (p, y)
    for p, y in pairs:
        for i, (_, lo, hi) in enumerate(bands):
            if lo <= p < hi:
                buckets.setdefault(i, []).append((p, y))
                break
    reliability = resolution = 0.0
    for obs in buckets.values():
        nk = len(obs)
        freq = sum(y for _, y in obs) / nk
        pbar = sum(p for p, _ in obs) / nk
        reliability += nk * (pbar - freq) ** 2
        resolution += nk * (freq - base) ** 2
    reliability /= n
    resolution /= n
    uncertainty = base * (1.0 - base)
    b = brier(pairs)
    residual = round(b - (reliability - resolution + uncertainty), 6)
    return {
        "reliability": round(reliability, 6),
        "resolution": round(resolution, 6),
        "uncertainty": round(uncertainty, 6),
        "base_rate": round(base, 6),
        "brier": b,
        "decomposition_residual": residual,
    }


def reliability_bands(pairs, bands=BANDS):
    """Per §10 band: predicted-range label, N, and realized frequency (None when the band is empty)."""
    out = {}
    for i, (label, lo, hi) in enumerate(bands):
        obs = [(p, y) for p, y in pairs if lo <= p < hi]
        out[label] = {
            "n": len(obs),
            "realized_frequency": round(sum(y for _, y in obs) / len(obs), 4) if obs else None,
            "stated_midpoint": round((lo + min(hi, 1.0)) / 2.0, 3),
        }
    return out


def e_value_hit_rate(k, n, p0=0.5):
    """One-sided anytime-valid e-value for H0: hit rate ≤ p0 vs H1: > p0, using a uniform mixture
    over p∈(p0,1] (a Beta(1,1) restricted to the alternative). Under H0 the data likelihood is
    p0^k·(1−p0)^(n−k); the mixture marginal integrates the Bernoulli likelihood over the alternative
    prior. E = marginal/null. Reject H0 (declare skill) at level α when E ≥ 1/α — valid at ANY stopping
    time, so monthly monitoring needs no correction. E<1 means the data favor no-skill.
    Returns the e-value (≥0). k successes in n directional bets."""
    if n <= 0:
        return 0.0
    a, b = k + 1, n - k + 1
    # ∫_{p0}^{1} p^k (1-p)^(n-k) dp = B(a,b)·(1 − I_{p0}(a,b))
    log_bab = math.lgamma(a) + math.lgamma(b) - math.lgamma(a + b)
    tail = 1.0 - betai(p0, a, b)
    if tail <= 0.0:
        return 0.0
    log_marginal = math.log(1.0 / (1.0 - p0)) + log_bab + math.log(tail)  # prior density 1/(1-p0)
    log_null = k * math.log(p0) + (n - k) * math.log(1.0 - p0)
    try:
        return round(math.exp(log_marginal - log_null), 6)
    except OverflowError:
        return 1e308  # overwhelming evidence — a large FINITE sentinel (valid JSON, unlike inf) still ≫ 1/α


def effective_n(cluster_sizes):
    """Conservative effective sample size for clustered binary bets. Forecasts inside one run/ticker
    share a thesis and are NOT independent; treating each ticker as ~one independent bet is the
    conservative floor. Returns {n_raw, n_clusters, effective_n, mean_cluster_size}. effective_n is
    the cluster count — never inflate significance by counting correlated forecasts as independent."""
    sizes = [s for s in cluster_sizes if s > 0]
    n_raw = sum(sizes)
    n_clusters = len(sizes)
    return {
        "n_raw": n_raw,
        "n_clusters": n_clusters,
        "effective_n": n_clusters,  # conservative: 1 independent bet per ticker
        "mean_cluster_size": round(n_raw / n_clusters, 3) if n_clusters else None,
        "note": ("effective_n = distinct tickers (a ticker's forecasts across runs are one correlated "
                 "cluster, not independent bets). ADVISORY: the hit-rate CI and e-value below use the raw "
                 "N, so when a ticker recurs (n_raw > n_clusters) read their significance as slightly "
                 "optimistic — the honest independent-bet count is effective_n."),
    }


def months_to_significance(hits, n, months_elapsed, p0=0.5, target_e=1.0 / E_ALPHA, min_n=MIN_DIRECTIONAL_HITS):
    """At the OBSERVED excess hit rate and the OBSERVED arrival rate of resolved bets, project how many
    more months until a real skill verdict is possible — which requires BOTH the e-value crossing 1/α
    AND the sample reaching the engine's own directional floor (`min_n`). A verdict is never declared on
    a lopsided handful (e-value(7,7) crosses 1/α, but 7 < the N=10 floor, so it is NOT significant). Honest
    and explicitly conditional: at/below p0 (no edge) OR too few bets OR too short a review span to
    estimate an arrival rate → NOT projectable, and it says why. A planning aid, not a promise."""
    if n <= 0:
        return {"projectable": False, "reason": "no resolved bets yet — cannot estimate an arrival rate."}
    if n < MIN_PROJECT_N:
        return {"projectable": False, "n": n, "min_n_to_project": MIN_PROJECT_N,
                "reason": f"only {n} resolved directional bet(s) — too few to estimate a reliable hit rate or arrival "
                          f"rate (a 100% or 0% rate on a handful of bets is noise, not a trend). Not projectable until N≥{MIN_PROJECT_N}."}
    if months_elapsed < 1.0:
        return {"projectable": False, "n": n, "months_elapsed": round(months_elapsed, 2),
                "reason": "the resolved bets span under a month — too short to estimate a bets-per-month arrival rate; "
                          "not projectable until the review history is longer."}
    rate_per_month = n / months_elapsed
    phat = hits / n
    if phat <= p0:
        return {"projectable": False, "phat": round(phat, 4), "rate_per_month": round(rate_per_month, 3),
                "reason": f"observed hit rate {phat:.0%} is at/below the {p0:.0%} no-skill line — no edge to power yet."}

    def _significant(k_, n_):
        return n_ >= min_n and e_value_hit_rate(k_, n_, p0) >= target_e

    if _significant(hits, n):
        return {"projectable": True, "already_significant": True, "phat": round(phat, 4),
                "rate_per_month": round(rate_per_month, 3), "months_to_significance": 0.0,
                "reason": f"the current {hits}/{n} both crosses the 1/α={target_e:.0f} e-value AND meets the N≥{min_n} floor — significant now."}
    # grow n at the observed rate, holding phat fixed, until BOTH conditions hold
    add = 0
    while add < 100000:
        add += 1
        n_future = n + add
        k_future = round(phat * n_future)
        if _significant(k_future, n_future):
            months = add / rate_per_month
            return {"projectable": True, "phat": round(phat, 4), "rate_per_month": round(rate_per_month, 3),
                    "additional_bets_needed": add, "months_to_significance": round(months, 1), "n_floor": min_n,
                    "assumes": f"the current {phat:.0%} hit rate and {rate_per_month:.2f} resolved bets/month both hold, "
                               f"and needs the N≥{min_n} floor as well as the e-value threshold."}
    return {"projectable": False, "reason": "beyond a 100k-bet horizon at the current rate — effectively not projectable."}


# ════════════════════════════════════════════════════════════════════════════════════════════════
#  LAYER 2 — ledger assembly (mechanical field reads over the standing set + review files)
# ════════════════════════════════════════════════════════════════════════════════════════════════

def _norm(s):
    return s.strip().lower() if isinstance(s, str) else ""  # str-safe: a non-string (list/dict) → "" not a crash


def _finite_num(v):
    """A FINITE number as a float, or None. Rejects bools, non-numbers, and NaN/±inf. Python's JSON
    parser accepts NaN/Infinity tokens, and NaN silently defeats every range/comparison check (NaN>0 is
    False, NaN in (0,1) is False), so a malformed input would slip through as a garbage-scored row and
    inflate the sample. Every numeric value that enters the scoreboard passes through here first."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    try:
        return float(v) if math.isfinite(v) else None
    except OverflowError:  # an oversized JSON integer (10**1000) is not a usable number — never abort a report
        return None


def _realized(status):
    """Map a forecast_results status to 1 / 0 / None (unresolved)."""
    s = _norm(status)
    if s in _CONFIRM:
        return 1
    if s in _FALSIFY:
        return 0
    return None


def basket_of(record):
    """The §18-capped standing basket: prefer post_mortem_basket when present (a terminal pre-mortem
    can cap a Selected run to Watchlist; calibrating under the pre-cap basket would credit a basket the
    engine no longer holds), else the record's basket."""
    return record.get("post_mortem_basket") or record.get("basket") or "Unclassified"


def confidence_of(record):
    """Prefer post_review_confidence_score (the post-red-team number the engine stands behind) over the
    raw confidence_score (fix F28). Returns (value, field_used)."""
    if record.get("post_review_confidence_score") is not None:
        return record["post_review_confidence_score"], "post_review_confidence_score"
    return record.get("confidence_score"), "confidence_score"


# Review windows ranked by DURATION (approx days), so `latest_review` orders by maturity, not text. A
# lexicographic sort would put '90d' after '180d'/'365d' (since '9' > '1'/'3'), letting a same-day 90-day
# review wrongly supersede a longer, more mature one. post-mortem is the final word; ad-hoc sits just below.
_WINDOW_RANK = {"30d": 30, "90d": 90, "180d": 180, "365d": 365, "24m": 730, "36m": 1095,
                "ad-hoc": 100000, "post-mortem": 200000}


def _window_rank(w):
    return _WINDOW_RANK.get(_norm(w), 50000)  # an unknown window sorts between the dated windows and ad-hoc


def _review_version(path):
    """The trailing `_v<N>` correction version of a review filename (1 when unversioned). Parsed as an INT
    so `_v10` sorts after `_v2` — a lexicographic sort would pick the older `_v2`/`_v9` as 'latest'."""
    m = re.search(r"_v(\d+)\.json$", path or "")
    return int(m.group(1)) if m else 1


def read_reviews(run_root):
    """All review JSONs for a run, sorted by (review_date, window DURATION, correction version) so the
    last element is the most recent and, within a day+window, the highest-numbered correction."""
    out = []
    for fp in sorted(glob.glob(os.path.join(REPO, run_root, "reviews", "*_decision_review*.json"))):
        try:
            with open(fp, encoding="utf-8") as f:
                d = json.load(f)
            if isinstance(d, dict):
                d["_path"] = os.path.relpath(fp, REPO)
                d["_version"] = _review_version(fp)
                out.append(d)
        except (OSError, json.JSONDecodeError, ValueError):
            continue
    # coerce every sort key to a comparable primitive — a malformed (list/dict) review_date/window on one
    # agent-authored review must not raise mid-sort and abort the whole calibration write.
    def _sort_key(r):
        d = r.get("review_date")
        v = r.get("_version")
        return (d if isinstance(d, str) else "", _window_rank(r.get("review_window")), v if isinstance(v, int) else 1)
    return sorted(out, key=_sort_key)


def latest_review(reviews):
    return reviews[-1] if reviews else None


def latest_priced_review(reviews):
    """The most recent review that carries a computable BENCHMARK-relative return — used for RETURN
    scoring (directional hit, cohort returns). A later ad-hoc / post-mortem review often leaves the return
    fields null; using it for returns would erase an earlier 30d/90d review that DID price the call.
    (Forecast RESOLUTION and thesis status still use the latest review of any kind.)

    Superseded same-day/same-window correction versions are dropped FIRST (standing_reviews keeps the
    highest version per (date, window)), so a `_v2` that deliberately nulled a bad return is not bypassed
    to resurrect the stale `_v1`'s price outcome — the scan falls back across WINDOWS, never versions."""
    standing = sorted(standing_reviews(reviews),
                      key=lambda r: (_norm(r.get("review_date")), _window_rank(r.get("review_window"))))
    for rev in reversed(standing):
        if _review_rel(rev) is not None:
            return rev
    return None


def standing_reviews(reviews):
    """One review per DISTINCT (review_date, review_window) — the highest correction version of each. The
    flat tallies (error taxonomy, pre-mortem) count each distinct review WINDOW once; without this, a
    `_v2` correction of a review would be counted alongside the stale `_v1`, inflating the always-honest
    distributions with the correction history instead of the standing record. `reviews` is assumed sorted
    ascending by (date, window-rank, version) — as read_reviews returns — so the LAST seen per key wins."""
    by_window = {}
    for rev in reviews or []:
        by_window[(_norm(rev.get("review_date")), _norm(rev.get("review_window")))] = rev  # str-safe key:
        #   a malformed (list/dict) review_date must not raise 'unhashable type' and abort the whole run
    return list(by_window.values())


def _slice_key(v):
    """Coerce a forecast's owner_module / forecast_type to a hashable, non-empty STRING for use as a
    slice key. A malformed truthy value (a list/dict) would otherwise raise 'unhashable type' in _slice()
    and abort the whole calibration write — fall back to 'untagged' instead of crashing on one bad row.
    STRIPPED so Phase-6's exact lookup `calibration_by_module['earnings']` matches an 'earnings ' key."""
    return v.strip() if (isinstance(v, str) and v.strip()) else "untagged"


# CLAUDE.md §14 closed set of thesis-type labels, in the canonical casing that DECISION_LEDGER.md §5 and
# eval.py's THESIS_TYPE_ENUM enforce case-exact for decisions on/after eval.py's THESIS_Z_DATE
# (2026-06-21). calibrate.py keeps its own copy because eval.py cannot be imported — it globs the ledger
# and sys.exit()s at module scope. test_calibrate.py pins this tuple to §14 so the two copies can't drift.
_THESIS_TYPE_CANON = (
    "Company-specific", "Sector-cycle", "Macro-conditional", "Policy-conditional",
    "Commodity-conditional", "FX / rates", "Liquidity / positioning",
    "Governance turnaround", "Balance-sheet survival", "Pair trade / hedge", "Insufficient data",
)
_THESIS_TYPE_BY_CASEFOLD = {t.casefold(): t for t in _THESIS_TYPE_CANON}


def _canon_thesis_type(tag):
    """Map an already-stripped thesis_type tag to its §14 canonical casing. A record created before
    eval.py Check Z's 2026-06-21 date gate is grandfathered past the case-exact enforcement, so a legacy
    record can carry a lower-case label (e.g. 'sector-cycle' — see analyses/TMCV_2026-06-07). Without
    canonicalization that legacy label buckets under its own key instead of joining the canonical
    'Sector-cycle' cohort; below the MIN_SLICE_TICKERS floor the split marks a genuinely poor category
    'insufficient', silently skipping its Phase-6 haircut — exactly the calibration break eval.py Check Z
    was written to prevent (CLAUDE.md §19/§24). An unrecognized tag passes through unchanged."""
    return _THESIS_TYPE_BY_CASEFOLD.get(tag.casefold(), tag)


def _thesis_type_keys(record):
    """The DISTINCT, cleaned thesis_type[] tags a decision record carries, for use as MULTI-LABEL slice
    keys (CLAUDE.md §14). Unlike owner_module/forecast_type (one value per forecast row), thesis_type is
    a property of the whole record and is routinely a list of more than one value — a record with no
    usable tag (missing field, empty list, or a list of non-strings) buckets under 'untagged', mirroring
    _slice_key's fallback, so a null/blank thesis_type still matches the exact lookup key Gate 4C uses.
    Each tag is canonicalized to its §14 casing (_canon_thesis_type) so a grandfathered legacy record's
    lower-case label does not split off from the canonical cohort."""
    raw = record.get("thesis_type")
    if not isinstance(raw, list):
        return ["untagged"]
    keys = sorted({_canon_thesis_type(t.strip()) for t in raw if isinstance(t, str) and t.strip()})
    return keys or ["untagged"]


def _ledger_matcher(ledger):
    """The scoreboard's ONE review-row → ledger join, as a function row → 0-based ledger index or None.
    Match order: exact prediction TEXT, then an EXPLICIT deliberate reference — a `forecast_index` field or a
    'forecast #N' / 'prediction #N' token (1-based into forecast_ledger). NEVER the positional index of the
    results array: forecast_results is routinely a re-ordered subset, so a positional guess would score a
    probability against the WRONG prediction (§24 — prefer omission to a mis-scored commission). Finally,
    legacy text may differ by one terminal sentence period, only when that key is unique across the entire
    ledger. No other punctuation, wording or financial input is normalized."""
    # DROP any prediction text carried by more than one ledger row: a review that repeats that text is
    # ambiguous (which row's probability/module?), and silently scoring it against the first row is a
    # mis-scored commission. An ambiguous text then falls through to the explicit reference, and is
    # otherwise excluded — never guessed. Eval checks that `prediction` exists, not that it is unique.
    normalized_predictions = [_norm(e.get("prediction")) if isinstance(e, dict) else "" for e in ledger]
    text_counts = {}
    for k in normalized_predictions:
        if k:
            text_counts[k] = text_counts.get(k, 0) + 1
    # Count every ledger row, including invalid probabilities: a second possible identity must not
    # disappear merely because its probability cannot be scored.
    by_sentence = unique_forecast_sentence_targets(normalized_predictions)
    by_text = {k: i for i, k in enumerate(normalized_predictions) if k and text_counts[k] == 1}

    def _by_reference(result):
        """A DELIBERATE 1-based reference into forecast_ledger, or None — an intentional short-hand,
        distinct from (and never) the results-array position."""
        n = result.get("forecast_index")
        if not (isinstance(n, int) and not isinstance(n, bool) and 1 <= n <= len(ledger)):
            m = re.search(r"(?:forecast|prediction|fc)\s*#?\s*(\d+)|^#\s*(\d+)$", _norm(result.get("prediction")))
            n = int(m.group(1) or m.group(2)) if m else 0
        return n - 1 if 1 <= n <= len(ledger) and isinstance(ledger[n - 1], dict) else None

    def match(result):
        key = _norm(result.get("prediction"))
        if key in by_text:
            return by_text[key]
        i = _by_reference(result)
        return i if i is not None else by_sentence.get(forecast_sentence_key(key))
    return match


def match_resolved_forecasts(record, reviews):
    """Join each review's resolved forecast_results back to its originating forecast_ledger entry
    (`_ledger_matcher`) to recover (probability, realized, owner_module, forecast_type). An unmatchable entry
    is excluded. Only the LATEST review per run is used (a later review supersedes an earlier read — see
    `disputed_verdicts` for the earlier reads this leaves behind). Returns matched pairs."""
    ledger = record.get("forecast_ledger", []) or []
    match = _ledger_matcher(ledger)
    rev = latest_review(reviews)
    if not rev:
        return []
    out = []
    seen = set()  # ledger entries already scored THIS review — a review that repeats the same prediction
                  # / forecast_index must not count one forecast twice toward the Brier N or overweight its
                  # module/type slice (§ effective-N).
    for r in rev.get("forecast_results", []) or []:
        if not isinstance(r, dict):
            continue
        y = _realized(r.get("status"))
        if y is None:
            continue  # unresolved — excluded
        index = match(r)
        if index is None:
            continue  # neither text nor an explicit reference matched → not Brier-scorable, never positional-guessed
        if index in seen:
            continue  # this ledger entry was already resolved by an earlier result row → skip the duplicate
        seen.add(index)
        src = ledger[index]
        # The ledger is ALWAYS on the 0-100 scale (§6/§10); ledger_records.py applies any scale_fix
        # erratum before we see it. `_scorable_prob` excludes NaN/inf/bool, out-of-range values, and a value
        # STRICTLY in (0,1): that is a MIS-SCALED fraction that slipped the errata layer (0.8 meaning 80%,
        # not 0.8%), and silently reading it as 0.8% would 100×-corrupt the Brier score. The valid endpoints
        # 0 and 100 are degenerate but mathematically scorable, so they are kept.
        prob = _scorable_prob(src)
        if prob is None:
            continue
        out.append({
            "prob": prob, "realized": int(y),
            "owner_module": _slice_key(src.get("owner_module")),   # always a hashable string (never crashes _slice)
            "forecast_type": _slice_key(src.get("forecast_type")),
            "thesis_type": _thesis_type_keys(record),               # multi-label — see _thesis_type_keys
            "ticker": _norm(record.get("ticker")),                  # for the distinct-ticker slice gate (§ effective-N)
            "ledger_index": index,                                  # which ledger row this scored (resolution coverage)
        })
    return out


# ── Forecast resolution coverage (CLAUDE.md §11/§19 — the denominator the Brier score leaves out) ──
# The Brier score is computed over the forecasts a review managed to SETTLE. A forecast whose window has
# closed but which a review marked "not assessable" (or which no review ever reached) simply drops out of
# that sample. On 2026-11-16 that was 29 of 50 matured ledger forecasts across the standing record (16 of
# them explicitly "not assessable") against a published Brier over 13: the scoreboard was quoting the
# calibration of the forecasts the engine could check as if it were the engine's calibration. Whether a
# forecast becomes checkable is not independent of how it was written (vendor-consensus beat/miss calls
# need data the pool often never receives), so the dropped set is not a random sample — §3 "do not hide
# missing data" and §11 "data sufficiency caps conviction" apply to the scoreboard itself.
# This block reports the matured denominator, names every unscored matured forecast, and bounds the Brier
# score: if every unscored matured forecast had settled the way that HELPS (best) or HURTS (worst) the
# score, the Brier over the full matured-plus-scored set would lie in [best, worst]. It never changes
# `calibration` itself, the AG gate, or the Step 4C haircut (calibrate.md: those mirrors stay fixed).
MIN_RESOLUTION_COVERAGE = 0.70   # §11 "good, with gaps" starts at 70: below it the Brier describes only
                                 # the checkable subset and the honesty statement says so

_RESOLUTION_BUCKETS = ("not_assessable", "still_open", "never_reviewed", "settled_not_scored")


def _scorable_prob(entry):
    """The 0-1 probability calibrate would score for a ledger entry, or None (same rule as the pairs)."""
    prob = _finite_num(entry.get("probability")) if isinstance(entry, dict) else None
    if prob is None or (0 < prob < 1) or prob < 0 or prob > 100:
        return None
    return prob / 100.0


def forecast_resolution_coverage(record, reviews, pairs, today):
    """Per-record resolution coverage. Pure. `pairs` are this record's match_resolved_forecasts output.
    Returns {n_ledger, n_undated, n_matured, n_matured_scored, n_scored_early, unscored: [...]} where each
    unscored row is a MATURED (due date before `today`) ledger forecast that did not enter the Brier sample,
    with the bucket its latest review mention puts it in and its scorable probability (None if unscorable)."""
    ledger = record.get("forecast_ledger", []) or []
    ledger = ledger if isinstance(ledger, list) else []
    scored = {p.get("ledger_index") for p in pairs}
    # Superseded correction versions are dropped first, exactly as the Brier pairing does: a `_v1` row that
    # its `_v2` correction removed must not keep speaking for the forecast (it would report a stale bucket
    # for a row the scored sample no longer knows).
    tagged = [dict(r, _basename=os.path.basename(str(r.get("_path") or "")))
              for r in standing_reviews([r for r in reviews if isinstance(r, dict)])]
    links = review_forecast_links(ledger, tagged)
    res = {"n_ledger": 0, "n_undated": 0, "n_matured": 0, "n_matured_scored": 0, "n_scored_early": 0, "unscored": []}
    for i, e in enumerate(ledger):
        if not isinstance(e, dict):
            continue
        res["n_ledger"] += 1
        due = forecast_due_date(e)
        if not due:
            res["n_undated"] += 1
            if i in scored:
                res["n_scored_early"] += 1  # settled, but no machine-readable window to call it matured
            continue
        if due >= today:
            if i in scored:
                res["n_scored_early"] += 1
            continue
        res["n_matured"] += 1
        if i in scored:
            res["n_matured_scored"] += 1
            continue
        link = links.get(i)
        st = link["status"] if link else None
        if st is None:
            bucket = "never_reviewed"
        elif st == "not assessable":
            bucket = "not_assessable"
        elif _realized(st) is not None:
            bucket = "settled_not_scored"  # a review settled it but it is not in the sample (e.g. invalid probability,
            #                                or the settling review is not the run's latest) — a join gap to fix
        else:
            bucket = "still_open"
        res["unscored"].append({"ledger_index": i, "due_date": due, "bucket": bucket,
                                "last_review_status": st, "last_review_date": (link or {}).get("review_date") or None,
                                "prob": _scorable_prob(e), "prediction": str(e.get("prediction") or "")[:140]})
    return res


def resolution_coverage_summary(per_record, scored_pairs):
    """Aggregate per-record coverage (list of (ticker, run, coverage)) over the SAME population as the gated
    Brier, plus the [best, worst] Brier bounds when every scorable unscored matured forecast is added at its
    most favourable / least favourable outcome. Pure."""
    n_matured = sum(c["n_matured"] for _, _, c in per_record)
    n_matured_scored = sum(c["n_matured_scored"] for _, _, c in per_record)
    unscored = [dict(u, ticker=t, run=r) for t, r, c in per_record for u in c["unscored"]]
    buckets = {b: sum(1 for u in unscored if u["bucket"] == b) for b in _RESOLUTION_BUCKETS}
    coverage = round(n_matured_scored / n_matured, 4) if n_matured else None
    bounds = None
    scorable = [u["prob"] for u in unscored if u["prob"] is not None]
    if scored_pairs and scorable:
        base = sum((p["prob"] - p["realized"]) ** 2 for p in scored_pairs)
        n = len(scored_pairs) + len(scorable)
        best = base + sum(min(q, 1 - q) ** 2 for q in scorable)
        worst = base + sum(max(q, 1 - q) ** 2 for q in scorable)
        # `n_unscored_excluded` > 0 means the range is NOT a bound for the whole missing set: those forecasts
        # carry no usable probability, so they cannot be placed anywhere in it. Every quote says so.
        bounds = {"best": round(best / n, 6), "worst": round(worst / n, 6), "n": n,
                  "n_unscored_added": len(scorable), "n_unscored_excluded": len(unscored) - len(scorable)}
    return {
        "n_ledger_forecasts": sum(c["n_ledger"] for _, _, c in per_record),
        "n_undated": sum(c["n_undated"] for _, _, c in per_record),
        "n_matured": n_matured,
        "n_matured_scored": n_matured_scored,
        "n_scored_before_maturity_or_undated": sum(c["n_scored_early"] for _, _, c in per_record),
        "n_matured_unscored": len(unscored),
        "unscored_by_bucket": buckets,
        "n_unscored_without_scorable_probability": sum(1 for u in unscored if u["prob"] is None),
        "coverage": coverage,
        "coverage_floor": MIN_RESOLUTION_COVERAGE,
        "below_floor": coverage is not None and coverage < MIN_RESOLUTION_COVERAGE,
        "brier_bounds_if_unscored_matured_settled": bounds,
        "unscored": sorted(unscored, key=lambda u: (u["due_date"], str(u["ticker"]), str(u["run"]), u["ledger_index"])),
        "note": ("Population = the gated Brier's (provisional runs excluded). 'Matured' = the forecast's own due "
                 "date (resolves_on / due_date / resolve_by, then window_end, else the time_window text, a range closing "
                 "on its second date — the check-AS reader) is "
                 "before generated_at. An unscored matured forecast is UNKNOWN, not neutral: the bounds show how "
                 "far the Brier could move if those forecasts had settled. Settle them with "
                 "/research:review-decisions (fetch the print into data/<TICKER>/), or mark them expired."),
    }


# ── Disputed verdicts (CLAUDE.md §3/§19 — an earlier hit or miss the latest review does not account for) ──
# The Brier reads only the LATEST review. If an earlier review settled a forecast and a later one either says
# the opposite or walks it back to "not assessable" / "still open" without saying why the earlier read was
# wrong, the score silently changes sample: a recorded miss turns into a hit, or leaves the sample as if it
# had never been settled. On 2026-12-24 EMAAR_2026-07-10 forecast 1 (62%, recorded `falsified`) had left
# that way, counted only as "not assessable". This block names each one and re-scores the Brier on the
# earlier verdict. It never picks a winner and never changes `calibration`, the slices, or the haircut.

def disputed_verdicts(record, reviews, pairs):
    """Per-record. Pure. {"disputed": [...], "unlinked": [...]}.

    disputed — ledger forecasts whose latest read conflicts with an earlier settled verdict that no review
    has owned with `supersedes_prior_resolution` (check BR's ownership rule). `kind` is `reversed` (latest
    read is the opposite outcome) or `walked_back` (latest read is unsettled).
    unlinked — settled review rows that join to NO ledger forecast (paraphrased text, no `forecast_index`).
    A contradiction inside those rows cannot be detected, so they are named, never guessed at (§24)."""
    ledger = record.get("forecast_ledger", []) or []
    ledger = ledger if isinstance(ledger, list) else []
    match = _ledger_matcher(ledger)
    scored = {p["ledger_index"] for p in pairs}
    history, unlinked = {}, []
    for rev in standing_reviews([r for r in reviews or [] if isinstance(r, dict)]):
        date = rev.get("review_date") if isinstance(rev.get("review_date"), str) else ""
        rows = rev.get("forecast_results")
        read = {}  # ledger index → this review's row; a settled row outranks an unsettled duplicate, as in the pairs
        for row in rows if isinstance(rows, list) else []:
            if not isinstance(row, dict):
                continue
            i, y = match(row), _realized(row.get("status"))
            if i is None:
                if y is not None:
                    unlinked.append({"review_date": date or None, "status": _norm(row.get("status")),
                                     "prediction": str(row.get("prediction") or "")[:140]})
            elif i not in read or (read[i][0] is None and y is not None):
                read[i] = (y, row)
        for i, (y, row) in read.items():
            history.setdefault(i, []).append((y, _norm(row.get("status")) or "unset", date, row))

    disputed = []
    for i, reads in sorted(history.items()):
        last = open_ = None  # each (outcome, status, date): the last settled read; the unowned overturned one
        for y, status, date, row in reads:
            owned = owns_verdict_change(row)
            if open_ and (y == open_[0] or (
                    owned and _realized(row["supersedes_prior_resolution"].get("prior_status")) == open_[0])):
                open_ = None  # the record came back to that verdict, or a later review says why it was rejected
            if last and y != last[0]:
                open_ = None if owned else last
                if owned:
                    last = None  # openly withdrawn: a later settlement starts fresh
            if y is not None:
                last = (y, status, date)
        if open_ is None:
            continue
        y, status, date, _ = reads[-1]
        disputed.append({
            "ledger_index": i, "kind": "walked_back" if y is None else "reversed",
            "earlier_status": open_[1], "earlier_review_date": open_[2] or None, "earlier_outcome": open_[0],
            "latest_status": status, "latest_review_date": date or None,
            "in_brier_sample": i in scored, "prob": _scorable_prob(ledger[i]),
            "prediction": str(ledger[i].get("prediction") or "")[:140]})
    return {"disputed": disputed, "unlinked": unlinked}


def forecast_misses(record, reviews):
    """Per-record. Pure. One row per ledger forecast whose last settled read is a miss, with the latest cause
    (check BZ) a review gave for it, or None. A miss carried forward through later reviews stays ONE miss."""
    ledger = record.get("forecast_ledger", []) or []
    ledger = ledger if isinstance(ledger, list) else []
    match, missed = _ledger_matcher(ledger), {}
    for rev in standing_reviews([r for r in reviews or [] if isinstance(r, dict)]):
        rows = rev.get("forecast_results")
        for row in rows if isinstance(rows, list) else []:
            i = match(row) if isinstance(row, dict) else None
            if i is None:
                continue
            y = _realized(row.get("status"))
            if y == 0:
                missed[i] = miss_cause(row) or missed.get(i)
            elif y == 1 or owns_verdict_change(row):
                missed.pop(i, None)  # overturned, or openly withdrawn
    return [{"ledger_index": i, "category": c, "prob": _scorable_prob(ledger[i]),
             "prediction": str(ledger[i].get("prediction") or "")[:140]} for i, c in sorted(missed.items())]


def disputed_verdict_summary(per_record, scored_pairs):
    """Aggregate `disputed_verdicts` over the SAME population as the gated Brier (list of (ticker, run,
    read)), plus the Brier with every disputed forecast scored on its earlier verdict instead. Pure."""
    def _named(key):
        return [dict(d, ticker=t, run=r) for t, r, c in per_record for d in c[key]]
    disputed, unlinked = _named("disputed"), _named("unlinked")
    alternative = None
    usable = [d for d in disputed if d["prob"] is not None]
    if scored_pairs and usable:
        total, n = sum((p["prob"] - p["realized"]) ** 2 for p in scored_pairs), len(scored_pairs)
        for d in usable:
            total += (d["prob"] - d["earlier_outcome"]) ** 2
            if d["in_brier_sample"]:  # swap the scored outcome for the opposite one; otherwise it is an addition
                total -= (d["prob"] - (1 - d["earlier_outcome"])) ** 2
            else:
                n += 1
        alternative = {"brier": round(total / n, 6), "n": n, "n_disputed_applied": len(usable)}
    return {
        "n_disputed": len(disputed),
        "n_reversed": sum(1 for d in disputed if d["kind"] == "reversed"),
        "n_walked_back": sum(1 for d in disputed if d["kind"] == "walked_back"),
        "n_unlinked_settled_rows": len(unlinked),
        "brier_if_earlier_verdicts_stand": alternative,
        "disputed": sorted(disputed, key=lambda d: (str(d["ticker"]), str(d["run"]), d["ledger_index"])),
        "unlinked": sorted(unlinked, key=lambda u: (str(u["ticker"]), str(u["run"]), str(u["review_date"]), u["prediction"])),
        "note": ("Population = the gated Brier's (provisional runs excluded). The earlier verdict is not assumed "
                 "right: a disputed forecast is one the record contradicts itself on. Settle it with "
                 "/research:review-decisions, giving `forecast_index` and `supersedes_prior_resolution`."),
    }


def _disputed_clause(dv):
    """The disputed-verdict qualifier that travels with every quoted Brier (§3). '' when there is nothing."""
    dv = dv or {}
    text = ""
    if dv.get("n_disputed"):
        text = (f"{dv['n_disputed']} forecast(s) have an earlier settled verdict that a later review changed without "
                f"saying why the earlier one was wrong ({dv['n_reversed']} reversed, {dv['n_walked_back']} walked back to unsettled)")
        alt = dv.get("brier_if_earlier_verdicts_stand")
        if alt:
            some = "" if alt["n_disputed_applied"] == dv["n_disputed"] else f" for the {alt['n_disputed_applied']} with a usable probability"
            text += f"; on the earlier verdicts{some} the Brier would be {alt['brier']} over {alt['n']}"
        text += ". "
    if dv.get("n_unlinked_settled_rows"):
        text += (f"{dv['n_unlinked_settled_rows']} settled review row(s) match no ledger forecast, so a "
                 "contradiction there cannot be checked. ")
    return text


def _return_finite_num(value):
    """Return-only guard: an oversized JSON integer must withhold a mark, not abort a report."""
    try:
        return _finite_num(value)
    except (OverflowError, TypeError, ValueError):
        return None


def _legacy_review_rel(review):
    """The BENCHMARK-relative return (%) for a review, or None. Recovers the TRACKING-PRICE (null-entry)
    case — the whole point of the tracking_price flow (BG): a null-entry review leaves the entry-derived
    `benchmark_relative_return_pct` null but still fills `absolute_return_pct` (from the tracking price)
    and `benchmark_return_pct`, so the relative return is their difference. Preference: the stated
    benchmark-relative → absolute − benchmark (tracking-price recovery). It does NOT fall back to
    sector-relative: the directional hit is defined against the stock's OWN benchmark, and a stock can beat
    its sector while lagging the benchmark — scoring a sector-relative number as a benchmark hit would
    mislabel it (the schema tracks the two baselines separately)."""
    if not review:
        return None
    r = _return_finite_num(review.get("benchmark_relative_return_pct"))  # NaN/inf → None (would corrupt hit scoring)
    if r is not None:
        return r
    a, b = _return_finite_num(review.get("absolute_return_pct")), _return_finite_num(review.get("benchmark_return_pct"))
    if a is not None and b is not None:
        return _return_finite_num(round(a - b, 6))
    return None


RETURN_MEASUREMENT_VERSION = "reported-return-points/v1"
RETURN_MEASUREMENT_BASIS = "price_return_ex_distributions_and_costs"
_RETURN_SCALE = Decimal("0.0001")
_RETURN_TOLERANCE = Decimal("0.00005") + Decimal("0.000000000001")
_RETURN_LIMITATION = (
    "Reported raw-price proxies only; not verified source content, official closing observations, "
    "publication availability, session completeness, dividends/costs, execution, exact decision "
    "horizons, portfolio returns or stock-selection skill."
)


def _text(value):
    return value.strip() if isinstance(value, str) and value.strip() else None


def _reported_date(value):
    # No timestamp-prefix truncation: the helper's date precision cannot prove a session or timezone.
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        return None


def _canonical_return(value):
    result = float(value.quantize(_RETURN_SCALE, rounding=ROUND_HALF_EVEN))
    if not math.isfinite(result):
        raise ValueError("non-finite price change")
    return result


def _directional_from_relative(record, rel):
    """Use the post-mortem capped basket before the raw decision. Explicit Watchlist, insufficient
    data and hedge baskets cannot be resurrected as directional calls by a stale Buy decision."""
    if rel is None:
        return None
    basket = _norm(basket_of(record))
    if basket == "selected":
        return int(rel > 0)
    if basket in ("rejected", "short"):
        return int(rel < 0)
    if (basket == "watchlist" or basket.startswith("insufficient")
            or basket.startswith("pair") or "hedge" in basket):
        return None
    decision = _norm(record.get("decision"))
    if decision in ("strong buy", "buy", "starter position only"):
        return int(rel > 0)
    if decision in ("avoid", "short candidate"):
        return int(rel < 0)
    return None


def resolve_return_measurement(record, review, reviews=None):
    """Resolve supplied price-point consistency, never source truth or execution eligibility.

    Wholly legacy histories retain their as-reported proxies. Once ANY measurement block is authored,
    the latest standing full review must carry supported facts; missing/invalid facts cannot recover an
    older return. Forecast review selection is deliberately outside this function.
    """
    record = record if isinstance(record, dict) else {}
    review = review if isinstance(review, dict) else {}
    history = [r for r in (reviews if reviews is not None else ([review] if review else [])) if isinstance(r, dict)]
    history = sorted(history, key=lambda r: (_norm(r.get("review_date")), _window_rank(r.get("review_window")),
                                            r.get("_version") if isinstance(r.get("_version"), int) else 1))
    opted_in = "return_measurement" in review or any("return_measurement" in r for r in history)
    result = {
        "state": "legacy_label_only", "lane": "legacy", "reasons": [],
        "relative_return_pct": None, "absolute_return_pct": None, "benchmark_return_pct": None,
        "sector_return_pct": None, "sector_relative_return_pct": None,
        "as_reported_relative_return_pct": _legacy_review_rel(review),
        "actual_start_date": None, "actual_end_date": None, "actual_elapsed_calendar_days": None,
        "group_key": None, "limitations": _RETURN_LIMITATION,
    }
    if not opted_in:
        result["relative_return_pct"] = _legacy_review_rel(review)
        result["reasons"] = ["Actual endpoint dates and return basis are unverified; only checkpoint labels match."]
        return result

    result.update({"state": "not_assessable", "lane": None})
    facts = review.get("return_measurement")
    if not isinstance(facts, dict):
        result["reasons"] = ["Structured measurement is absent after opt-in; no older return fallback."]
        return result
    if facts.get("schema_version") != RETURN_MEASUREMENT_VERSION:
        result["reasons"] = ["Missing or unsupported reported-return measurement version."]
        return result
    if facts.get("return_basis") != RETURN_MEASUREMENT_BASIS:
        result["reasons"] = ["Missing or unsupported price-return basis; no dividends/costs assumption."]
        return result

    missing, conflicts = [], []
    if _reported_date(review.get("review_date")) is None:
        missing.append("Review date is unknown or is not a strict reported calendar date.")
    anchor = None
    if record.get("entry_price") is not None:
        expected_anchor = "entry_price"
        anchor = {"price": record.get("entry_price"), "as_of": record.get("entry_price_timestamp"),
                  "source": record.get("entry_price_source"), "currency": record.get("currency")}
        if review.get("entry_price") is not None:
            alias = _return_finite_num(review.get("entry_price"))
            frozen = _return_finite_num(record.get("entry_price"))
            if alias is None or frozen is None or Decimal(str(review["entry_price"])) != Decimal(str(record["entry_price"])):
                conflicts.append("Review entry price contradicts the frozen record.")
    else:
        expected_anchor = "earliest_tracking_price"
        for old in history:
            candidate = old.get("tracking_price") if isinstance(old, dict) else None
            if isinstance(candidate, dict) and candidate.get("price") is not None:
                anchor = candidate
                break
        if anchor is not None:
            current = review.get("tracking_price")
            if (current != anchor or not isinstance(current, dict)
                    or _return_finite_num(current.get("price")) is None):
                conflicts.append("Tracking price does not preserve the earliest established block verbatim.")
    if facts.get("anchor_kind") != expected_anchor:
        if facts.get("anchor_kind") is None:
            missing.append("Anchor kind is unknown.")
        else:
            conflicts.append("Measurement selects a different frozen/tracking anchor.")
    if not isinstance(anchor, dict):
        missing.append("No frozen entry or earliest tracking anchor is established.")
        anchor = {}
    anchor_value = _return_finite_num(anchor.get("price"))
    anchor_date = _reported_date(anchor.get("as_of"))
    anchor_source = _text(anchor.get("source"))
    anchor_currency = _text(anchor.get("currency"))
    if anchor_value is None or anchor_value <= 0 or anchor_date is None or not anchor_source or not anchor_currency:
        missing.append("Frozen anchor value/date/source/currency is incomplete or its date precision is ambiguous.")

    def point(raw, name, issues, gaps):
        if not isinstance(raw, dict):
            gaps.append(f"{name} point is missing.")
            return None
        date, value, source = _reported_date(raw.get("date")), _return_finite_num(raw.get("value")), _text(raw.get("source"))
        if raw.get("date") is None:
            gaps.append(f"{name} date is missing.")
        elif date is None:
            issues.append(f"{name} date is not a strict reported calendar date.")
        if raw.get("value") is None:
            gaps.append(f"{name} value is missing.")
        elif value is None or value <= 0:
            issues.append(f"{name} value is not finite and positive.")
        if not source:
            gaps.append(f"{name} dated source locator is missing.")
        if date is None or value is None or value <= 0 or not source:
            return None
        return {"date": date, "value": Decimal(str(raw["value"])), "source": source}

    def leg(raw, name, frozen_id, stock=False, issues=None, gaps=None):
        issues = conflicts if issues is None else issues
        gaps = missing if gaps is None else gaps
        if not isinstance(raw, dict):
            gaps.append(f"{name} evidence is missing.")
            return None
        identity, expected = _text(raw.get("id")), _text(frozen_id)
        if not identity or not expected:
            gaps.append(f"{name} identity is unknown.")
        if raw.get("identity_mapping") is not None:
            mapping = raw.get("identity_mapping")
            if not isinstance(mapping, dict):
                gaps.append(f"{name} supplied identity mapping is incomplete.")
            else:
                mapped_frozen, mapped_reported = _text(mapping.get("frozen_id")), _text(mapping.get("reported_id"))
                if mapped_frozen and expected and _norm(mapped_frozen) != _norm(expected):
                    issues.append(f"{name} identity mapping contradicts the frozen comparator/listing.")
                if mapped_reported and identity and _norm(mapped_reported) != _norm(identity):
                    issues.append(f"{name} identity mapping contradicts the reported identity.")
                if not mapped_frozen or not mapped_reported or not _text(mapping.get("source")):
                    gaps.append(f"{name} supplied identity mapping is incomplete.")
        elif identity and expected and _norm(identity) != _norm(expected):
            gaps.append(f"{name} identity lacks a mapping to the frozen comparator/listing.")
        currency = _text(raw.get("currency"))
        if not currency or not re.fullmatch(r"[A-Za-z]{3}", currency):
            gaps.append(f"{name} currency is unknown.")
        elif anchor_currency and currency.upper() != anchor_currency.upper():
            issues.append(f"{name} currency contradicts the frozen anchor; no FX is assumed.")
        if stock:
            venue, frozen_venue = _text(raw.get("venue")), _text(record.get("exchange"))
            if not venue or not frozen_venue:
                gaps.append("Stock venue is unknown.")
            elif _norm(venue) != _norm(frozen_venue):
                issues.append("Stock venue differs from the frozen listed line.")
        bases = {"unadjusted_price"} if stock else {"price_index", "unadjusted_price"}
        if not isinstance(raw.get("level_basis"), str) or raw["level_basis"] not in bases:
            gaps.append(f"{name} level basis is unsupported; no normalization or total-return bridge is invented.")
        a, b = point(raw.get("start"), name + " start", issues, gaps), point(raw.get("end"), name + " end", issues, gaps)
        if a and b and b["date"] <= a["date"]:
            issues.append(f"{name} interval is zero-length or reversed.")
        written = _reported_date(review.get("review_date"))
        if b and written and b["date"] > written:
            issues.append(f"{name} endpoint is later than the reported review date.")
        return {"start": a, "end": b, "currency": currency, "id": identity} if a and b else None

    stock = leg(facts.get("stock"), "Stock", record.get("ticker"), stock=True)
    benchmark = leg(facts.get("benchmark"), "Benchmark", record.get("benchmark"))
    if stock:
        result.update({"actual_start_date": stock["start"]["date"].isoformat(),
                       "actual_end_date": stock["end"]["date"].isoformat(),
                       "actual_elapsed_calendar_days": (stock["end"]["date"] - stock["start"]["date"]).days})
        if anchor_date and stock["start"]["date"] != anchor_date:
            conflicts.append("Stock start date contradicts the immutable anchor date.")
        if anchor_value is not None and stock["start"]["value"] != Decimal(str(anchor["price"])):
            conflicts.append("Stock start value contradicts the immutable raw anchor; no normalization is assumed.")
        if anchor_source and stock["start"]["source"] != anchor_source:
            conflicts.append("Stock start source differs from the immutable anchor source.")
        if review.get("review_price") is not None:
            review_price = _return_finite_num(review.get("review_price"))
            if review_price is None or Decimal(str(review["review_price"])) != stock["end"]["value"]:
                conflicts.append("Review price contradicts the stock endpoint for this reported window.")
    if stock and benchmark and (stock["start"]["date"] != benchmark["start"]["date"]
                                or stock["end"]["date"] != benchmark["end"]["date"]):
        conflicts.append("Stock and benchmark actual observation dates do not match.")

    def pct(series):
        return (series["end"]["value"] / series["start"]["value"] - Decimal(1)) * Decimal(100)

    if stock and benchmark:
        try:
            absolute, bench = pct(stock), pct(benchmark)
            relative = absolute - bench
            canonical_absolute, canonical_bench, canonical_relative = map(_canonical_return, (absolute, bench, relative))
            for field, computed in (("absolute_return_pct", absolute), ("benchmark_return_pct", bench),
                                    ("benchmark_relative_return_pct", relative)):
                supplied = review.get(field)
                if supplied is not None:
                    number = _return_finite_num(supplied)
                    if number is None or abs(Decimal(str(supplied)) - Decimal(str(_canonical_return(computed)))) > _RETURN_TOLERANCE:
                        conflicts.append(f"{field} disagrees with the canonical four-decimal price-point arithmetic.")
        except (InvalidOperation, ArithmeticError, ValueError, OverflowError):
            conflicts.append("Price-point arithmetic is not finite or representable.")
    if conflicts or missing:
        result["state"] = "reported_inconsistent" if conflicts else "not_assessable"
        result["reasons"] = conflicts + missing
        return result
    result.update({"state": "reported_consistent", "lane": "reported", "reasons": [],
                   "absolute_return_pct": canonical_absolute,
                   "benchmark_return_pct": canonical_bench,
                   "relative_return_pct": canonical_relative})
    group = [RETURN_MEASUREMENT_VERSION, RETURN_MEASUREMENT_BASIS, "unadjusted_price",
             anchor_currency.upper(), expected_anchor, result["actual_elapsed_calendar_days"]]
    result["group_key"] = json.dumps(group, separators=(",", ":"))
    # Optional sector facts cannot invalidate an otherwise usable stock/benchmark comparison.
    sector_missing, sector_conflicts = [], []
    sector = leg(facts.get("sector"), "Sector", record.get("sector_benchmark"),
                 issues=sector_conflicts, gaps=sector_missing) if facts.get("sector") is not None else None
    if sector and (sector["start"]["date"] != stock["start"]["date"] or sector["end"]["date"] != stock["end"]["date"]):
        sector_conflicts.append("Sector actual observation dates do not match the stock window.")
    if sector and not sector_missing and not sector_conflicts:
        try:
            sector_change = pct(sector)
            sector_values = {"sector_return_pct": _canonical_return(sector_change),
                             "sector_relative_return_pct": _canonical_return(absolute - sector_change)}
            for field, computed in sector_values.items():
                supplied = review.get(field)
                if supplied is not None and (_return_finite_num(supplied) is None
                        or abs(Decimal(str(supplied)) - Decimal(str(computed))) > _RETURN_TOLERANCE):
                    sector_conflicts.append(f"{field} disagrees with the reported sector points.")
            if not sector_conflicts:
                result.update(sector_values)
        except (InvalidOperation, ArithmeticError, ValueError, OverflowError):
            sector_conflicts.append("Sector arithmetic is not representable.")
    result["sector_reasons"] = sector_conflicts + sector_missing or ([] if sector else [_text(facts.get("sector_gap")) or "Sector comparison unavailable."])
    return result


def select_return_measurement(record, reviews):
    """Return-only selection; never changes latest_review or forecast status snapshots."""
    history = [r for r in (reviews or []) if isinstance(r, dict)]
    if any(isinstance(r, dict) and "return_measurement" in r for r in history):
        history = sorted(history, key=lambda r: (_norm(r.get("review_date")), _window_rank(r.get("review_window")),
                                                r.get("_version") if isinstance(r.get("_version"), int) else 1))
        standing = standing_reviews(history)
        selected = latest_review(standing)
    else:
        selected = latest_priced_review(history)
    return selected, resolve_return_measurement(record, selected, history)


def _review_rel(review):
    # A structured block must never bypass anchor/history checks through this legacy scalar helper.
    return None if isinstance(review, dict) and "return_measurement" in review else _legacy_review_rel(review)


def directional_hit(record, review, reviews=None):
    """Basket-signed reported-price proxy, not verified stock-selection skill.

    Callers with review history must pass it so a stripped post-opt-in block cannot recover legacy
    scalars. build uses the same resolver's already-selected disposition; forecast selection is separate.
    """
    resolved = resolve_return_measurement(record, review, reviews)
    return _directional_from_relative(record, resolved["relative_return_pct"])


# ════════════════════════════════════════════════════════════════════════════════════════════════
#  LAYER 3 — build the scoreboard
# ════════════════════════════════════════════════════════════════════════════════════════════════

def _run_date(run_root):
    base = os.path.basename(run_root)
    return base.rsplit("_", 1)[-1] if "_" in base else None


def _execution_identity(record, legacy_evidence=None):
    """Compatibility seam around the one strict calibration provenance validator."""
    return shared_execution_identity(record, legacy_evidence)


def build(scope=None, standing=None, today=None, reviews_provider=read_reviews, feed=None):
    """Assemble the full calibration summary dict. `standing` overrides the ledger read (for tests);
    `today` overrides the date stamp (for deterministic tests); `reviews_provider(run_root)` overrides
    how a run's review files are fetched (tests inject in-memory fixtures, no repo pollution); `feed`
    overrides the market price feed (a MarketFeed; defaults to reading data/_market/)."""
    now = today or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    standing = standing if standing is not None else load_standing_records(os.path.join(REPO, "analyses"))
    feed = feed if feed is not None else load_feed()
    if scope and scope != "all":
        standing = [e for e in standing if _norm(e["record"].get("ticker")) == _norm(scope)]

    inventory, all_pairs, directional = [], [], []
    resolution_rows = []         # (ticker, run, per-record coverage) — gated population only (see below)
    disputed_rows = []           # (ticker, run, per-record disputed verdicts) — same gated population
    directional_all = []         # integrity-BLIND directional hits (provisional runs INCLUDED) — the
                                 # all-published-calls comparator that guards against look-ahead survivorship
                                 # (a losing call audited-and-flagged AFTER its outcome must not silently
                                 # vanish from the headline hit rate while comparable winners stay in)
    all_pairs_all = []           # integrity-BLIND resolved forecast pairs (provisional runs INCLUDED) — the
                                 # same look-ahead guard as directional_all, extended to Brier/calibration
                                 # (Codex P1 2026-07-30: the shadow covered directional hits only, not this)
    basket_returns = {}          # basket -> [benchmark_relative_return_pct] (pooled, for per-basket cohort mean)
    basket_returns_all = {}      # integrity-BLIND twin of basket_returns (provisional runs INCLUDED) — same
                                 # look-ahead guard, extended to cohort returns
    basket_window_returns = {}   # (basket, review_window) -> [returns] — for the horizon-MATCHED §2 spread
    excluded_provisional = []    # runs whose truth-integrity is flagged — excluded from skill-scoring math below
    error_tax = {}               # §20 tag -> count
    premortem_outcomes = {"not_applicable": 0, "too_early": 0, "vindicated": 0, "contradicted": 0, "partial": 0}
    premortem_contra = {"false_comfort": 0, "excess_caution": 0}
    premortem_contra_cases = []  # [{ticker, run, window}] for each false_comfort case (named in §9 summary)
    cluster_by_ticker = {}       # ticker -> total resolved-forecast count (for effective-N; a ticker's
                                 # forecasts across runs are one correlated cluster, not independent bets)
    basket_dist, conf_scores, ds_scores = {}, [], []
    pipeline_returns = []        # LEGACY provider/profile + checkpoint-label proxies only
    reported_returns = []        # structured reported points; grouped separately by actual reported interval
    measurement_counts = {state: 0 for state in ("legacy_label_only", "reported_consistent", "not_assessable", "reported_inconsistent")}
    miss_rows = []               # every missed forecast with its stated cause (check BZ), one row per forecast
    provider_error_tax = {}      # whole-pipeline provider cohort -> §20 counts (counts are honest at any N)
    profile_error_tax = {}       # whole-pipeline execution profile -> §20 counts

    for entry in standing:
        rec, run_root = entry["record"], entry["run_root"]
        if os.path.isabs(run_root):
            run_root = os.path.relpath(run_root, REPO)  # repo-relative in the committed JSON inventory —
            #   no absolute machine paths leaked, so a same-input rerun from any checkout diffs clean
        tkr = rec.get("ticker")
        if not (tkr and rec.get("decision") and rec.get("decision_date")):
            continue
        reviews = reviews_provider(run_root)
        rev = latest_review(reviews)                  # latest of ANY kind — for forecast resolution & status
        priced_rev, return_measurement = select_return_measurement(rec, reviews)
        legacy_lane = return_measurement["lane"] == "legacy"
        basket = basket_of(rec)
        conf, conf_field = confidence_of(rec)
        execution = _execution_identity(rec, entry.get("legacy_provider_evidence"))
        basket_dist[basket] = basket_dist.get(basket, 0) + 1
        if isinstance(conf, (int, float)):
            conf_scores.append(conf)
        if isinstance(rec.get("data_sufficiency_score"), (int, float)):
            ds_scores.append(rec["data_sufficiency_score"])

        # Truth-integrity gate (ledger_records.resolve_integrity_status via load_standing_records).
        # A "provisional" run is one the engine ITSELF has flagged as possibly wrong — a missing or
        # not-Clean/Minor verify-evidence audit, or an active finish-gate PROVISIONAL banner (fix-run
        # 2026-07-30: verify-evidence's verdict was a dead end, invisible to every downstream reader).
        # Its forecasts/returns are EXCLUDED from every skill-scoring number below (Brier, hit rate,
        # cohort returns, e-value, months-to-significance) — an unverified thesis's realized outcome is
        # not evidence the ENGINE is calibrated, only that its (possibly mis-cited) numbers happened to
        # land somewhere. It still counts in `inventory` and the process metrics — CLAUDE.md §11 bans
        # hiding a gap, not just faking a rate over it. An "unaudited" run (verify-evidence never ran —
        # most pre-2026-07-24 runs) is NOT penalised: absence of an audit is not evidence of a defect.
        integrity = entry.get("integrity") or {}
        provisional = integrity.get("status") == "provisional"
        if provisional:
            excluded_provisional.append({"run_root": run_root, "ticker": tkr,
                                          "verdict": integrity.get("verdict"), "banner": integrity.get("banner")})

        pairs = match_resolved_forecasts(rec, reviews)
        for pair in pairs:
            # Forecast probabilities belong to the terminal decision author. Directional/basket outcomes
            # below use the whole-pipeline cohort instead; keeping both fields prevents a mixed continuation
            # from being silently credited wholesale to whichever provider wrote the final JSON.
            pair["execution_author_provider"] = execution["author_provider"]
            pair["execution_author_profile"] = execution["author_profile"]
        rel = return_measurement["relative_return_pct"]
        dh = _directional_from_relative(rec, rel)
        measurement_counts[return_measurement["state"]] += 1
        if dh is not None and legacy_lane:
            # Integrity-BLIND cohort: every resolved directional call, provisional or not. Used ONLY for the
            # all-published-calls shadow hit rate — never for the gated skill numbers.
            directional_all.append({"ticker": tkr, "hit": dh})
        # Integrity-BLIND resolved-forecast cohort: every resolved pair, provisional or not — feeds ONLY the
        # all-published-calls Brier/calibration shadow below, never the gated `all_pairs` skill numbers.
        for p in pairs:
            all_pairs_all.append(p)
        if not provisional:
            for p in pairs:
                all_pairs.append(p)
            resolution_rows.append((tkr, _run_date(run_root),
                                    forecast_resolution_coverage(rec, reviews, pairs, now)))
            disputed_rows.append((tkr, _run_date(run_root), disputed_verdicts(rec, reviews, pairs)))
            if dh is not None and legacy_lane:
                directional.append({"ticker": tkr, "hit": dh, "basket": basket,
                                    "review_date": priced_rev.get("review_date") if priced_rev else None,
                                    "pipeline_provider": execution["pipeline_provider"],
                                    "pipeline_profile": execution["pipeline_profile"]})
            # Effective-N clusters by ticker over EVERY scored bet this run contributes — resolved forecast
            # pairs AND a directional call. Counting only forecast pairs let a run resolve a directional hit
            # (returns settle before forecast outcomes, or a decision has no forecast ledger) while reporting
            # effective_n = 0, so the advisory failed to flag a hit-rate CI/e-value built on correlated bets.
            scored_here = len(pairs) + (1 if dh is not None and legacy_lane else 0)
            if scored_here:
                cluster_by_ticker[_norm(tkr)] = cluster_by_ticker.get(_norm(tkr), 0) + scored_here

        if rel is not None and return_measurement["lane"] == "reported":
            reported_returns.append({
                "ticker": _norm(tkr), "basket": basket, "hit": dh,
                "review_date": priced_rev.get("review_date") if priced_rev else None,
                "measurement": return_measurement, "provisional": provisional,
                "value": -rel if _norm(basket) == "short" else rel,
                "pipeline_provider": execution["pipeline_provider"],
                "pipeline_profile": execution["pipeline_profile"],
            })
        if rel is not None and legacy_lane:
            # cohort_returns is a POSITION return (positive = the paper position made money). For a Short,
            # the position P&L is the INVERSE of the underlying's benchmark-relative move (a name that
            # underperformed made the short money), so invert before aggregating — otherwise a profitable
            # short basket would report a negative mean. Long / Rejected / Watchlist store the underlying
            # excess as-is (the Selected−Rejected spread compares like-for-like underlying excess).
            val = -rel if _norm(basket) == "short" else rel
            # Integrity-BLIND cohort: every priced review's return, provisional or not — feeds ONLY the
            # all-published-calls cohort-return shadow below, never the gated `basket_returns` skill numbers.
            basket_returns_all.setdefault(basket, []).append(val)
            if not provisional:
                basket_returns.setdefault(basket, []).append(val)
                w = _norm(priced_rev.get("review_window")) if priced_rev else ""
                basket_window_returns.setdefault((basket, w), []).append(val)  # keep horizon for the §2 spread
                pipeline_returns.append({
                    "ticker": _norm(tkr), "basket": basket, "window": w, "value": val,
                    "pipeline_provider": execution["pipeline_provider"],
                    "pipeline_profile": execution["pipeline_profile"],
                })

        # Flat tallies (§20 error taxonomy, §5 pre-mortem audit) aggregate across every distinct review
        # WINDOW of the run (not just the latest window — an earlier window's error tag / pre-mortem outcome
        # is a distinct observation the loop must not lose; calibrate.md §5 "across every review record").
        # `standing_reviews` keeps one review per (date, window) — the highest correction version — so a
        # `_v2` correction is not double-counted alongside its stale `_v1`. (Forecast RESOLUTION still uses
        # the single latest review, correctly — a later status supersedes an earlier read.)
        def _tally_error(t):
            for counts in (error_tax, provider_error_tax.setdefault(execution["pipeline_provider"], {}),
                           profile_error_tax.setdefault(execution["pipeline_profile"], {})):
                counts[t] = counts.get(t, 0) + 1
        call_tags = set()
        for a_rev in standing_reviews(reviews):
            for tag in (a_rev.get("error_taxonomy") or []):
                t = tag if isinstance(tag, str) else (tag.get("tag") if isinstance(tag, dict) else None)
                if isinstance(t, str) and t.strip():  # only a real string tag is a hashable key — a malformed
                    _tally_error(t)                   # {"tag": [...]} shape is skipped, never crashes _slice
                    call_tags.add(_norm(t))
            pmc = a_rev.get("pre_mortem_check") or {}
            ov = _norm(pmc.get("outcome_vs_verdict"))
            key = {"not_applicable": "not_applicable", "too_early": "too_early", "vindicated": "vindicated",
                   "contradicted": "contradicted", "partial": "partial"}.get(ov)
            if key:
                premortem_outcomes[key] += 1
                if key == "contradicted":
                    sub = _norm(pmc.get("contradiction_kind"))
                    if sub not in ("false_comfort", "excess_caution"):
                        # The writer contract (review-decisions.md §7A) does NOT store an explicit
                        # contradiction_kind — the split is DERIVED from the pre_mortem_verdict that got
                        # contradicted: an optimistic verdict ('Survives…') the outcome broke = false
                        # comfort; a pessimistic verdict ('Does not survive…' / 'Thesis broken') the
                        # outcome did not support = excess caution (§8 two failure directions). Without
                        # this, a schema-conformant contradicted review counted zero in the audit tally.
                        pmv = _norm(pmc.get("pre_mortem_verdict"))
                        if pmv.startswith("survives"):
                            sub = "false_comfort"
                        elif pmv.startswith("does not survive") or pmv.startswith("thesis broken"):
                            sub = "excess_caution"
                    if sub in ("false_comfort", "excess_caution"):
                        premortem_contra[sub] += 1
                        # false comfort (a red-team that missed a real risk) is the costliest audit miss —
                        # keep the ticker/run/window so the human summary can NAME it, not just count it (§9)
                        if sub == "false_comfort":
                            premortem_contra_cases.append(
                                {"ticker": tkr, "run": _run_date(run_root), "window": a_rev.get("review_window")})

        # A missed forecast's own cause joins the same §20 tally, once per miss however many reviews carry it
        # forward. A category the run's reviews already tagged on the whole call is the same lesson: not added.
        misses = forecast_misses(rec, reviews)
        miss_rows += [dict(m, ticker=tkr, run=_run_date(run_root)) for m in misses]
        for m in misses:
            if m["category"] in MISS_ERRORS and m["category"] not in call_tags:
                _tally_error(m["category"])

        inventory.append({
            "ticker": tkr, "run": _run_date(run_root), "run_root": run_root,
            "decision": rec.get("decision"), "basket": basket,
            "integrity_status": integrity.get("status"),  # verified / provisional / unaudited — see ledger_records.py
            "confidence_score": conf, "confidence_field_used": conf_field,
            "data_sufficiency_score": rec.get("data_sufficiency_score"),
            "thesis_type": rec.get("thesis_type"),
            "execution_provenance_status": execution["status"],
            "decision_author_provider": execution["author_provider"],
            "execution_profile": execution["pipeline_profile"],
            "n_forecasts": len(rec.get("forecast_ledger", []) or []),
            "n_resolved_forecasts": len(pairs),
            "n_reviews": len(reviews),
            "latest_review_date": rev.get("review_date") if rev else None,
            "thesis_status": rev.get("thesis_status") if rev else None,
            "review_benchmark_relative_return_pct": rel if isinstance(rel, (int, float)) else None,
            "directional_hit": dh,
            "return_measurement": return_measurement,
        })

    n_decisions = len(inventory)
    n_reviews = sum(row["n_reviews"] for row in inventory)
    n_resolved = len(all_pairs)
    n_directional = len(directional)

    out = {
        "schema_version": "2.0",
        "provider_calibration_schema_version": "1.0",
        "return_measurement": {
            "schema_version": RETURN_MEASUREMENT_VERSION,
            "policy": "Per-record structured opt-in; no invented calendar activation date. Legacy headline proxies never pool with reported-point groups.",
            "state_counts": measurement_counts, "limitations": _RETURN_LIMITATION,
            "headline_lane": "legacy_label_only",
        },
        "reported_return_groups": {},
        "n_reported_directional_calls_resolved": sum(1 for r in reported_returns if r["hit"] is not None and not r["provisional"]),
        "generated_at": now,
        "scope": scope or "all",
        "n_decisions": n_decisions,
        "n_reviews": n_reviews,
        "n_resolved_forecasts": n_resolved,
        "n_directional_calls_resolved": n_directional,
        "floors": {
            "min_resolved_forecasts_for_brier": MIN_RESOLVED_FORECASTS,
            "min_reviewed_per_basket": MIN_REVIEWED_PER_BASKET,
            "min_directional_hits_for_hit_rate": MIN_DIRECTIONAL_HITS,
        },
        "inventory": inventory,
        "excluded_provisional": {
            "n": len(excluded_provisional),
            "runs": excluded_provisional,
            "reason": ("verify-evidence found the run's citations/math/anchors NOT Clean/Minor, or the "
                       "/research:full finish-gate stamped final_thesis.md PROVISIONAL — excluded from "
                       "every skill-scoring number below (Brier, hit rate, cohort returns, e-value, "
                       "months-to-significance) so an unverified run's outcome cannot inflate or deflate "
                       "the engine's own calibration read; still counted in `inventory` (CLAUDE.md §11)."),
        },
        "basket_distribution": basket_dist,
        "cohort_returns": {},
        "hit_rate": None,
        "hit_rate_ci95": None,
        "selected_minus_rejected_pct": None,
        "selected_minus_rejected_window": None,
        "calibration": None,
        "calibration_by_module": {},
        "calibration_by_forecast_type": {},
        "calibration_by_thesis_type": {},
        "calibration_by_provider": {},
        "calibration_by_execution_profile": {},
        "provider_comparison": {},
        "operational_aggregate_label": (
            "Forecast aggregates preserve their probability/status semantics. Top-level return metrics are "
            "legacy label-only proxies; reported-point return groups are separate. No return family "
            "establishes verified stock-selection skill or that Claude or Codex is better."
        ),
        "reliability_bands": None,
        "sequential_test": {},
        "effective_sample": effective_n(list(cluster_by_ticker.values())),
        "market_feed": {
            "available": feed.available(),
            "providers": feed.providers if feed.available() else [],
            "as_of": feed.as_of() if feed.available() else None,
            # Directional scoring ALWAYS uses each review's own benchmark-relative return today — the feed
            # is read for price/tracking backfill but is NOT yet wired into hit/basket scoring (that needs
            # a ticker→benchmark symbol map). Say so honestly whether or not a feed is present, so the label
            # never implies feed-backed skill numbers the scoreboard is not actually computing.
            "returns_used": "Legacy headlines: as-reported review scalars, window labels only. Structured reported price points are resolved separately; neither family verifies source truth or execution.",
            "return_basis": ("market feed present (data/_market), but directional scoring still uses each "
                             "review's benchmark-relative return; a feed-backed beta-adjusted excess is not "
                             "yet wired into scoring (pending a ticker→benchmark symbol map, EXTERNAL_DATA §7A)"
                             if feed.available() else
                             "no market feed — hits use the review-time benchmark-relative return each review "
                             "already computed; a beta-adjusted excess is not recomputed (EXTERNAL_DATA §7A)"),
        },
        "months_to_significance": {},
        "process_metrics": {
            "n_decisions": n_decisions,
            "basket_distribution": basket_dist,
            "avg_confidence_score": round(statistics.mean(conf_scores), 2) if conf_scores else None,
            "avg_data_sufficiency_score": round(statistics.mean(ds_scores), 2) if ds_scores else None,
        },
        "error_taxonomy_distribution": error_tax,           # §20 — flat count, honest at any N
        "forecast_misses": {                                 # §20 / check BZ — why each missed forecast missed
            "n": len(miss_rows),
            "n_error_named": sum(m["category"] in MISS_ERRORS for m in miss_rows),
            "n_no_process_error_shown": sum(m["category"] == MISS_NO_ERROR for m in miss_rows),
            "n_cause_not_recorded": sum(m["category"] is None for m in miss_rows),
            "rows": miss_rows,
        },
        "pre_mortem_calibration": {                          # §5 audit-of-the-auditor — flat count
            "outcome_distribution": premortem_outcomes,
            "contradicted_breakdown": premortem_contra,
            "false_comfort_cases": premortem_contra_cases,   # named by ticker/run/window — the costliest miss (§9)
        },
        "honesty_statement": "",
        "data_sufficiency_note": "",
        "verdict": "",
    }

    # ── cohort returns (per-basket floor) ──
    for basket, rets in sorted(basket_returns.items()):
        if len(rets) >= MIN_REVIEWED_PER_BASKET:
            out["cohort_returns"][basket] = {"n": len(rets), "mean_benchmark_relative_pct": round(statistics.mean(rets), 3)}
        else:
            out["cohort_returns"][basket] = f"insufficient (N={len(rets)}; floor {MIN_REVIEWED_PER_BASKET})"

    # ── integrity-BLIND cohort returns (all published calls) — look-ahead / survivorship guard ──
    # Same guard as integrity_blind_hit_rate below, extended to cohort returns per Codex P1 (2026-07-30):
    # a losing review audited-and-flagged AFTER its outcome must not silently vanish from the gated cohort
    # mean while comparable winners stay in. Reports the SAME per-basket mean over ALL priced reviews
    # (provisional included) alongside the gated `cohort_returns` above.
    integrity_blind_cohort_returns = {}
    for basket, rets in sorted(basket_returns_all.items()):
        gated = out["cohort_returns"].get(basket)
        n_excluded = len(rets) - (gated["n"] if isinstance(gated, dict) else 0)
        if len(rets) >= MIN_REVIEWED_PER_BASKET:
            mean_all = round(statistics.mean(rets), 3)
            divergence = round(mean_all - gated["mean_benchmark_relative_pct"], 3) if isinstance(gated, dict) else None
            integrity_blind_cohort_returns[basket] = {
                "n": len(rets), "mean_benchmark_relative_pct": mean_all,
                "n_provisional_excluded_from_gated": n_excluded, "divergence_pct": divergence,
            }
        else:
            integrity_blind_cohort_returns[basket] = f"insufficient (N={len(rets)}; floor {MIN_REVIEWED_PER_BASKET})"
    out["integrity_blind_cohort_returns"] = integrity_blind_cohort_returns

    # Selected − Rejected spread (§2 North Star) — MATCHED by review horizon. A 30-day Selected return is
    # not comparable to a 365-day Rejected return (longer windows carry larger moves), so the spread is
    # computed only WITHIN a review window where BOTH baskets clear the floor, and the longest such matched
    # window (the most mature like-for-like comparison) is reported with its horizon labelled. Withheld when
    # no single window pairs both baskets at floor — never a cross-horizon subtraction.
    matched = []
    for w in {win for (_b, win) in basket_window_returns}:
        s = basket_window_returns.get(("Selected", w), [])
        r = basket_window_returns.get(("Rejected", w), [])
        if len(s) >= MIN_REVIEWED_PER_BASKET and len(r) >= MIN_REVIEWED_PER_BASKET:
            matched.append((w, round(statistics.mean(s) - statistics.mean(r), 3)))
    if matched:
        matched.sort(key=lambda m: _window_rank(m[0]))  # longest horizon last
        out["selected_minus_rejected_pct"] = matched[-1][1]
        out["selected_minus_rejected_window"] = matched[-1][0]

    # ── directional hit rate + Clopper-Pearson + e-process (own floor) ──
    if n_directional > 0:
        k = sum(d["hit"] for d in directional)
        ev = e_value_hit_rate(k, n_directional, 0.5)
        # A skill DECLARATION needs enough INDEPENDENT bets, not just a raw count: ten correlated calls on
        # one ticker are one effective observation, and the e-value's independence assumption fails on them
        # (§11/§24 — never declare skill on thin/correlated data). Gate on distinct directional tickers
        # reaching the same floor, so repeated reviews/reruns of one name can't declare benchmark-beating
        # skill. The raw e-value is still reported (honestly labelled), only the skill_declared flag is gated.
        n_dir_tickers = len({d["ticker"] for d in directional})
        declared = ev >= 1.0 / E_ALPHA and n_directional >= MIN_DIRECTIONAL_HITS and n_dir_tickers >= MIN_DIRECTIONAL_HITS
        out["sequential_test"] = {
            "metric": "benchmark-adjusted directional hit rate vs p0=0.5 (coin-flip on beating the benchmark)",
            "k_hits": k, "n": n_directional, "n_distinct_tickers": n_dir_tickers,
            "e_value": ev, "skill_threshold": round(1.0 / E_ALPHA, 1),
            "proxy_threshold_met": bool(declared),
            "skill_declared": False,
            "measurement_scope": "legacy label-only reported-price proxy",
            "anytime_valid": True,
            "note": ("Mathematical proxy threshold met, including raw-N and distinct-ticker floors. "
                     if declared else "Mathematical proxy threshold/floors not met. ") +
                    "Reported review scalars and checkpoint labels do not verify actual windows, source truth or stock-selection skill.",
        }
        if n_directional >= MIN_DIRECTIONAL_HITS:
            out["hit_rate"] = round(k / n_directional, 4)
            out["hit_rate_ci95"] = list(clopper_pearson(k, n_directional, 0.05))
        # months-to-significance: the arrival RATE is n_directional / span, so the span must be measured
        # over the DIRECTIONAL reviews that actually contributed to n_directional — NOT every inventory
        # row's latest review (Watchlist/non-directional reviews spanning a wider range would distort the
        # rate). Pass the REAL span (no artificial floor): a span under a month is honestly "not
        # projectable". A verdict needs BOTH the e-value threshold AND the N=MIN_DIRECTIONAL_HITS floor.
        # Only real STRING dates enter the span — a malformed truthy review_date (list/dict) would pass a
        # bare truthiness filter and make min()/max() raise 'TypeError: '<' not supported' mid-write, the
        # same crash the sort/dedup paths already guard. A run whose directional dates are all malformed
        # falls to <2 dates → span 0 → honestly "not projectable", never a crash.
        dates = [d["review_date"] for d in directional
                 if isinstance(d.get("review_date"), str) and d["review_date"].strip()]
        span_months = _month_span(min(dates), max(dates)) if len(dates) >= 2 else 0.0
        out["months_to_significance"] = months_to_significance(k, n_directional, span_months, 0.5)

    # ── integrity-BLIND shadow hit rate (all published calls) — look-ahead / survivorship guard ──
    # The headline hit_rate above is computed over the integrity-GATED cohort (provisional runs dropped).
    # Because /research:verify-evidence can be run append-only at ANY later time, a losing call audited and
    # flagged AFTER its outcome would be removed from the gated cohort while comparable winning (unaudited)
    # calls remain — look-ahead selection that can only flatter the record. Per CLAUDE.md §1 (no false
    # confidence) we NEVER present the gated number alone: this block reports the SAME hit rate over ALL
    # published directional calls (provisional included), so a reader can see whether the gate moved it.
    # When nothing is excluded the two are identical; when they diverge, `divergence_pp` is the survivorship
    # the gate introduced and the reader is told to check that the exclusions were established pre-outcome.
    n_dir_all = len(directional_all)
    integrity_blind = {
        "n_directional_calls_resolved": n_dir_all,
        "n_provisional_excluded_from_gated": n_dir_all - n_directional,
        "hit_rate": None,
        "hit_rate_ci95": None,
        "divergence_pp": None,
        "note": ("All-published-calls comparator (provisional runs INCLUDED). Guards against look-ahead "
                 "survivorship in the gated hit rate above: a run flagged provisional by an audit run "
                 "AFTER its outcome is observed is dropped from the gated number but kept here. If "
                 "hit_rate below differs from the gated hit_rate, confirm every exclusion was established "
                 "BEFORE the call's first scored outcome (CLAUDE.md §1)."),
    }
    if n_dir_all >= MIN_DIRECTIONAL_HITS:
        k_all = sum(d["hit"] for d in directional_all)
        integrity_blind["hit_rate"] = round(k_all / n_dir_all, 4)
        integrity_blind["hit_rate_ci95"] = list(clopper_pearson(k_all, n_dir_all, 0.05))
        if out.get("hit_rate") is not None:
            integrity_blind["divergence_pp"] = round((integrity_blind["hit_rate"] - out["hit_rate"]) * 100, 1)
    out["integrity_blind_hit_rate"] = integrity_blind

    # ── Brier + Murphy + reliability (own floor, plus per-slice floors) ──
    if n_resolved >= MIN_RESOLVED_FORECASTS:
        pair_tuples = [(d["prob"], d["realized"]) for d in all_pairs]
        out["calibration"] = {
            "brier": brier(pair_tuples),
            "murphy": murphy_decomposition(pair_tuples),
            "n": n_resolved,
        }
        out["reliability_bands"] = reliability_bands(pair_tuples)
        out["calibration_by_module"] = _slice(all_pairs, "owner_module")
        out["calibration_by_forecast_type"] = _slice(all_pairs, "forecast_type")
        out["calibration_by_thesis_type"] = _slice_multi(all_pairs, "thesis_type")
    else:
        out["calibration"] = f"insufficient resolved forecasts (N={n_resolved}; floor {MIN_RESOLVED_FORECASTS}) — Brier/reliability withheld"
    out["forecast_resolution"] = resolution_coverage_summary(
        resolution_rows, all_pairs if isinstance(out["calibration"], dict) else [])
    out["disputed_verdicts"] = disputed_verdict_summary(
        disputed_rows, all_pairs if isinstance(out["calibration"], dict) else [])

    # ── integrity-BLIND calibration (all published calls) — look-ahead / survivorship guard ──
    # Same guard as integrity_blind_hit_rate above, extended to Brier/calibration slices per Codex P1
    # (2026-07-30): a losing forecast audited-and-flagged AFTER its outcome must not silently drop out of
    # the Brier corpus while comparable correctly-scored (unaudited) forecasts remain. Reports the SAME
    # Brier score / calibration slices over ALL resolved forecast pairs (provisional included).
    n_resolved_all = len(all_pairs_all)
    integrity_blind_calibration = {
        "n": n_resolved_all,
        "n_provisional_excluded_from_gated": n_resolved_all - n_resolved,
        "brier": None,
        "divergence": None,
        "calibration_by_module": {},
        "calibration_by_forecast_type": {},
        "calibration_by_thesis_type": {},
        "note": ("All-published-calls comparator (provisional runs INCLUDED). Guards against look-ahead "
                 "survivorship in the gated Brier score / slices above: a run flagged provisional by an "
                 "audit run AFTER its forecast outcomes are observed is dropped from the gated calibration "
                 "but kept here. If brier below differs from `calibration.brier`, confirm every exclusion "
                 "was established BEFORE the forecast's first scored outcome (CLAUDE.md §1)."),
    }
    if n_resolved_all >= MIN_RESOLVED_FORECASTS:
        pair_tuples_all = [(d["prob"], d["realized"]) for d in all_pairs_all]
        integrity_blind_calibration["brier"] = brier(pair_tuples_all)
        integrity_blind_calibration["calibration_by_module"] = _slice(all_pairs_all, "owner_module")
        integrity_blind_calibration["calibration_by_forecast_type"] = _slice(all_pairs_all, "forecast_type")
        integrity_blind_calibration["calibration_by_thesis_type"] = _slice_multi(all_pairs_all, "thesis_type")
        if isinstance(out.get("calibration"), dict):
            integrity_blind_calibration["divergence"] = round(
                integrity_blind_calibration["brier"] - out["calibration"]["brier"], 4)
    out["integrity_blind_calibration"] = integrity_blind_calibration

    # Provider/profile diagnostics use the SAME integrity exclusions and statistical floors as the
    # global scoreboard, but never pool providers for a provider-quality claim. Forecast Brier follows
    # decision_author; directional/basket outcomes follow the whole-pipeline cohort. Mixed, partial and
    # legacy/unknown identities remain explicit rows rather than leaking into Claude or Codex.
    out["calibration_by_provider"] = _execution_slices(
        all_pairs, directional, pipeline_returns, provider_error_tax,
        forecast_key="execution_author_provider", pipeline_key="pipeline_provider",
    )
    out["calibration_by_execution_profile"] = _execution_slices(
        all_pairs, directional, pipeline_returns, profile_error_tax,
        forecast_key="execution_author_profile", pipeline_key="pipeline_profile",
    )
    out["provider_comparison"] = _provider_comparison(out["calibration_by_provider"])
    out["reported_return_groups"] = _reported_return_groups(reported_returns)
    out["legacy_provider_sensitivity"] = {
        "legacy_inferred_claude": sum(
            1 for row in inventory if row.get("execution_provenance_status") == "legacy_inferred_claude"),
        "unknown_legacy": sum(
            1 for row in inventory if row.get("execution_provenance_status") == "unknown_legacy"),
        "policy": (
            "legacy_inferred_claude requires a separately verified pre_rollout_cockpit_history proof. "
            "Age or missing provenance alone remains unknown_legacy. Both cohorts are sensitivity-only "
            "and excluded from recorded Claude-versus-Codex comparisons."
        ),
    }

    out["data_sufficiency_note"] = (
        f"N={n_decisions} decisions; {n_reviews} reviews filed; {n_resolved} forecasts resolved; "
        f"{n_directional} legacy proxy directional calls resolved; "
        f"{out['n_reported_directional_calls_resolved']} structured reported-point directional observations kept separately. Floors: Brier ≥{MIN_RESOLVED_FORECASTS} resolved, "
        f"cohort ≥{MIN_REVIEWED_PER_BASKET}/basket, hit rate ≥{MIN_DIRECTIONAL_HITS} directional. "
        f"Anything below its floor is withheld, not estimated (CLAUDE.md §11). "
        f"{out['excluded_provisional']['n']} run(s) excluded from the above as truth-integrity "
        f"'provisional' (unverified or flagged) — see excluded_provisional; an 'unaudited' run "
        f"(verify-evidence never ran) is NOT excluded."
    )
    out["honesty_statement"] = _honesty(out)
    out["verdict"] = _verdict(out)
    return out


def _reported_return_groups(rows):
    """Conditional reported-price diagnostics; never pool these with legacy label-only proxies."""
    grouped = {}
    for row in rows:
        grouped.setdefault(row["measurement"]["group_key"], []).append(row)
    out = {}
    for key, all_rows in sorted(grouped.items()):
        usable = [r for r in all_rows if not r["provisional"]]
        directional = [r for r in usable if r["hit"] is not None]
        blind_directional = [r for r in all_rows if r["hit"] is not None]
        by_basket, blind_baskets = {}, {}
        for r in all_rows:
            blind_baskets.setdefault(r["basket"], []).append(r["value"])
        for r in usable:
            by_basket.setdefault(r["basket"], []).append(r["value"])

        def cohort_metrics(groups):
            return {b: {"n": len(values), "mean_benchmark_relative_pct": (
                        round(statistics.mean(values), 3) if len(values) >= MIN_REVIEWED_PER_BASKET else None),
                        "status": "available" if len(values) >= MIN_REVIEWED_PER_BASKET else "insufficient"}
                    for b, values in sorted(groups.items())}

        def sequential(observations):
            n, k = len(observations), sum(r["hit"] for r in observations)
            tickers = len({r["ticker"] for r in observations})
            ev = e_value_hit_rate(k, n, 0.5) if n else None
            threshold_met = n >= MIN_DIRECTIONAL_HITS and tickers >= MIN_DIRECTIONAL_HITS and ev >= 1.0 / E_ALPHA
            dates = [r["review_date"] for r in observations if isinstance(r.get("review_date"), str) and r["review_date"].strip()]
            span = _month_span(min(dates), max(dates)) if len(dates) >= 2 else 0.0
            return {"k_hits": k, "n": n, "n_distinct_tickers": tickers, "e_value": ev,
                    "skill_threshold": round(1.0 / E_ALPHA, 1), "proxy_threshold_met": bool(threshold_met),
                    "skill_declared": False, "measurement_scope": "reported price-point proxy",
                    "months_to_proxy_threshold": months_to_significance(k, n, span, 0.5),
                    "note": _RETURN_LIMITATION}

        spread = None
        selected, rejected = by_basket.get("Selected", []), by_basket.get("Rejected", [])
        if len(selected) >= MIN_REVIEWED_PER_BASKET and len(rejected) >= MIN_REVIEWED_PER_BASKET:
            spread = round(statistics.mean(selected) - statistics.mean(rejected), 3)
        execution_rows = [dict(r, window=key) for r in usable]

        def attribution(field):
            result = {}
            for identity in sorted({r[field] for r in execution_rows}):
                attributed = [r for r in execution_rows if r[field] == identity]
                result[identity] = {
                    "pipeline_directional": _directional_execution_metric([r for r in attributed if r["hit"] is not None]),
                    "pipeline_returns_by_reported_group": _return_execution_metrics(attributed, "reported interval/basis/currency/anchor proxy group"),
                    "measurement_scope": "reported point proxies only; no author-forecast calibration or provider ranking",
                }
            return result

        first = all_rows[0]["measurement"]
        clusters = {}
        for r in directional:
            clusters[r["ticker"]] = clusters.get(r["ticker"], 0) + 1
        out[key] = {
            "n": len(usable), "n_all_published": len(all_rows),
            "n_provisional_excluded": len(all_rows) - len(usable),
            "group_key_parts": json.loads(key),
            "actual_elapsed_calendar_days": first["actual_elapsed_calendar_days"],
            "measurement_scope": "reported date-resolution raw-price proxy; not exact/final or verified performance",
            "directional": _directional_execution_metric(directional),
            "cohort_returns": cohort_metrics(by_basket),
            "selected_minus_rejected_pct": spread,
            "sequential_test": sequential(directional),
            "effective_sample": effective_n(list(clusters.values())),
            "integrity_blind_directional": _directional_execution_metric(blind_directional),
            "integrity_blind_cohort_returns": cohort_metrics(blind_baskets),
            "by_provider": attribution("pipeline_provider"),
            "by_execution_profile": attribution("pipeline_profile"),
            "limitations": _RETURN_LIMITATION,
        }
    return out


def _slice(pairs, key):
    """Brier per group value of `key`, each gated by BOTH a raw-forecast floor AND a distinct-TICKER floor.
    A slice becomes an actionable Brier only when it has ≥MIN_RESOLVED_FORECASTS forecasts spread across
    ≥MIN_SLICE_TICKERS distinct tickers — otherwise Phase 6 (§18) would apply an 8-point haircut to a
    module across every future thesis on the strength of ONE company's correlated forecast cluster (the
    §effective-N rule: forecasts inside a ticker are not independent observations). Below either floor the
    slice is 'insufficient (N=k, tickers=t)', the shape Phase 6 reads and skips."""
    groups = {}
    for p in pairs:
        groups.setdefault(p[key], []).append(p)
    out = {}
    for g, gp in sorted(groups.items()):
        tuples = [(p["prob"], p["realized"]) for p in gp]
        n_tickers = len({p.get("ticker") for p in gp})
        if len(gp) >= MIN_RESOLVED_FORECASTS and n_tickers >= MIN_SLICE_TICKERS:
            out[g] = {"brier": brier(tuples), "n": len(gp), "n_tickers": n_tickers, "reliability_bands": reliability_bands(tuples)}
        else:
            out[g] = f"insufficient (N={len(gp)}, tickers={n_tickers})"
    return out


def _slice_multi(pairs, key):
    """The MULTI-LABEL twin of _slice(): `p[key]` is a LIST of tags (thesis_type[] — CLAUDE.md §14), and
    a pair counts toward EVERY tag it carries, not exactly one. Same per-group floors (MIN_RESOLVED_
    FORECASTS raw forecasts AND MIN_SLICE_TICKERS distinct tickers) and the same 'insufficient (N=k,
    tickers=t)' shape Gate 4C already knows how to skip — a caller that does not know this slice is
    multi-label can treat it identically to _slice()'s output."""
    groups = {}
    for p in pairs:
        for tag in (p.get(key) or []):
            groups.setdefault(tag, []).append(p)
    out = {}
    for g, gp in sorted(groups.items()):
        tuples = [(p["prob"], p["realized"]) for p in gp]
        n_tickers = len({p.get("ticker") for p in gp})
        if len(gp) >= MIN_RESOLVED_FORECASTS and n_tickers >= MIN_SLICE_TICKERS:
            out[g] = {"brier": brier(tuples), "n": len(gp), "n_tickers": n_tickers, "reliability_bands": reliability_bands(tuples)}
        else:
            out[g] = f"insufficient (N={len(gp)}, tickers={n_tickers})"
    return out


def _forecast_execution_metric(rows):
    n = len(rows)
    n_tickers = len({row.get("ticker") for row in rows})
    result = {
        "status": "insufficient",
        "n": n,
        "n_tickers": n_tickers,
        "floor": {"n": MIN_RESOLVED_FORECASTS, "distinct_tickers": MIN_SLICE_TICKERS},
        "brier": None,
        "murphy": None,
        "reliability_bands": None,
    }
    if n >= MIN_RESOLVED_FORECASTS and n_tickers >= MIN_SLICE_TICKERS:
        tuples = [(row["prob"], row["realized"]) for row in rows]
        result.update({
            "status": "available",
            "brier": brier(tuples),
            "murphy": murphy_decomposition(tuples),
            "reliability_bands": reliability_bands(tuples),
        })
    return result


def _directional_execution_metric(rows):
    n = len(rows)
    k = sum(row["hit"] for row in rows)
    n_tickers = len({row.get("ticker") for row in rows if row.get("ticker")})
    result = {
        "status": "insufficient",
        "n": n,
        "n_tickers": n_tickers,
        "k_hits": k,
        "floor": {"n": MIN_DIRECTIONAL_HITS},
        "hit_rate": None,
        "hit_rate_ci95": None,
    }
    if n >= MIN_DIRECTIONAL_HITS:
        result.update({
            "status": "available",
            "hit_rate": round(k / n, 4),
            "hit_rate_ci95": list(clopper_pearson(k, n, 0.05)),
        })
    return result


def _return_execution_metrics(rows, measurement_scope="legacy checkpoint-label proxy"):
    groups = {}
    for row in rows:
        basket = row.get("basket") or "unclassified"
        window = row.get("window") or "unmatched"
        groups.setdefault((basket, window), []).append(row)
    result = {}
    for (basket, window), cohort in sorted(groups.items()):
        n = len(cohort)
        n_tickers = len({row.get("ticker") for row in cohort if row.get("ticker")})
        available = n >= MIN_REVIEWED_PER_BASKET and window != "unmatched"
        result.setdefault(basket, {})[window] = {
            "status": "available" if available else "insufficient",
            "n": n,
            "n_tickers": n_tickers,
            "floor": {"n": MIN_REVIEWED_PER_BASKET, "matched_horizon_required": True,
                      "matched_review_label_required": True},
            "mean_benchmark_relative_pct": (
                round(statistics.mean(row["value"] for row in cohort), 3) if available else None
            ),
            "measurement_scope": measurement_scope,
            "horizon_key_note": ("matched_horizon_required is a deprecated compatibility alias: legacy keys match "
                                 "checkpoint labels only, not verified actual windows; reported keys match the declared proxy group."),
        }
    return result


def _execution_slices(pairs, directional, returns, error_counts, *, forecast_key, pipeline_key):
    """Provider/profile slices with different attribution for probabilities vs whole-pipeline outcomes."""
    cohorts = (
        {row.get(forecast_key) for row in pairs}
        | {row.get(pipeline_key) for row in directional}
        | {row.get(pipeline_key) for row in returns}
        | set(error_counts)
    )
    cohorts.discard(None)
    out = {}
    for cohort in sorted(cohorts):
        forecast_rows = [row for row in pairs if row.get(forecast_key) == cohort]
        directional_rows = [row for row in directional if row.get(pipeline_key) == cohort]
        return_rows = [row for row in returns if row.get(pipeline_key) == cohort]
        out[cohort] = {
            "forecast_author_calibration": _forecast_execution_metric(forecast_rows),
            "pipeline_directional": _directional_execution_metric(directional_rows),
            "pipeline_returns_by_horizon": _return_execution_metrics(return_rows),
            "error_taxonomy_distribution": dict(sorted((error_counts.get(cohort) or {}).items())),
            "attribution_policy": (
                "Forecast/Brier rows follow decision_author; directional and basket rows follow the "
                "whole-pipeline execution cohort. Mixed/partial/legacy cohorts are never reassigned."
            ),
        }
    return out


def _provider_comparison(slices):
    """A human-facing, non-blended Claude/Codex comparison with per-metric refusal gates."""
    names = ("claude", "codex")

    def metric(provider, field):
        row = slices.get(provider) or {}
        return row.get(field) or {
            "status": "insufficient", "n": 0, "n_tickers": 0,
            "brier": None, "hit_rate": None,
        }

    forecast = {provider: metric(provider, "forecast_author_calibration") for provider in names}
    directional = {provider: metric(provider, "pipeline_directional") for provider in names}
    forecast_ready = all(forecast[p].get("status") == "available" for p in names)
    directional_ready = all(directional[p].get("status") == "available" for p in names)

    common_returns = []
    claude_returns = (slices.get("claude") or {}).get("pipeline_returns_by_horizon") or {}
    codex_returns = (slices.get("codex") or {}).get("pipeline_returns_by_horizon") or {}
    for basket in sorted(set(claude_returns) & set(codex_returns)):
        for window in sorted(set(claude_returns[basket]) & set(codex_returns[basket])):
            if (claude_returns[basket][window].get("status") == "available"
                    and codex_returns[basket][window].get("status") == "available"):
                common_returns.append({"basket": basket, "review_window": window})

    any_ready = forecast_ready or directional_ready or bool(common_returns)
    excluded = sorted(key for key in slices if key not in names)
    return {
        "status": "ready_for_side_by_side" if any_ready else "withheld",
        "policy": (
            "No blended provider hit rate. Each recorded cohort is reported separately. A metric is "
            "comparable only when Claude and Codex independently clear that metric's existing floor at "
            "the same reported grouping key. Legacy keys match checkpoint labels only, not actual market windows. No automated superiority ranking or confidence haircut is produced."
        ),
        "forecast_calibration": {
            "comparison_ready": forecast_ready,
            "claude": forecast["claude"],
            "codex": forecast["codex"],
        },
        "directional_hit_rate": {
            "comparison_ready": directional_ready,
            "claude": directional["claude"],
            "codex": directional["codex"],
        },
        "matched_basket_horizons_ready": common_returns,
        "excluded_from_recorded_head_to_head": excluded,
        "ranking": None,
        "reason": (
            "At least one side-by-side metric has independently cleared its floor; inspect the separate "
            "cohorts and uncertainty intervals. No automatic ranking is asserted."
            if any_ready else
            "Claude and Codex have not both independently cleared any applicable metric floor; provider "
            "ranking and provider-specific confidence haircuts are refused."
        ),
    }


def _month_span(d0, d1):
    try:
        a = datetime.strptime(d0[:10], "%Y-%m-%d")
        b = datetime.strptime(d1[:10], "%Y-%m-%d")
        return max((b - a).days / 30.44, 0.0)
    except (ValueError, TypeError):
        return 0.0


def _honesty(out):
    n_dir, n_res = out["n_directional_calls_resolved"], out["n_resolved_forecasts"]
    brier_ready = isinstance(out["calibration"], dict)
    text = ("Legacy headline return statistics use as-reported checkpoint labels, not verified actual "
            "market windows. Structured reported-point groups remain separate. Neither return family "
            "establishes stock-selection skill, execution or portfolio performance. ")
    if out["hit_rate"] is not None:
        text += (f"Legacy proxy hit rate {out['hit_rate']:.0%} on {n_dir} calls; conditional exact-binomial "
                 f"95% CI [{out['hit_rate_ci95'][0]:.0%}, {out['hit_rate_ci95'][1]:.0%}]. ")
    else:
        text += f"Legacy proxy hit rate withheld ({n_dir} calls; floor {MIN_DIRECTIONAL_HITS}). "
    if brier_ready:
        text += (f"Brier calibration IS available: {out['calibration']['brier']} over "
                 f"{out['calibration']['n']} separately resolved probability forecasts; numeric review-return "
                 "fields do not automatically resolve those statuses. ")
        text += _coverage_sentence(out.get("forecast_resolution"))
        text += _disputed_clause(out.get("disputed_verdicts"))
    else:
        text += f"Probability-forecast Brier/reliability withheld ({n_res}; floor {MIN_RESOLVED_FORECASTS}). "
    mts = out.get("months_to_significance") or {}
    if mts.get("projectable"):
        text += (f"Conditional legacy proxy-threshold projection: ~{mts['months_to_significance']:.0f} months "
                 "at the observed arrival rate, not a prediction of future source validity or investment skill.")
    return text


def _cov_pct(coverage):
    """Coverage as a percentage that can never read as clearing a floor it missed: truncated, not
    rounded, to one decimal (16 of 23 = 69.57% prints 69.5%, never '70%' beside 'below the 70% floor')."""
    return f"{math.floor(coverage * 1000 + 1e-9) / 10:g}%"


def _bounds_clause(fr):
    """The [best, worst] Brier range with its scope stated: it covers only the unscored forecasts that
    carry a usable probability. '' when there are no bounds."""
    bd = fr.get("brier_bounds_if_unscored_matured_settled")
    if not bd:
        return ""
    ex = bd.get("n_unscored_excluded") or 0
    who = ("those" if not ex else
           f"the {bd['n_unscored_added']} of them with a usable probability")
    text = (f"Had {who} settled, the Brier over {bd['n']} forecasts would lie between {bd['best']} (all "
            f"favourable) and {bd['worst']} (all unfavourable)")
    if ex:
        text += (f"; the other {ex} carry no usable probability, so this range is not a bound for the "
                 "whole unscored set")
    return text + ". "


def _undated_clause(fr):
    """Forecasts whose window the reader cannot date are outside the matured count altogether. That is a
    gap in the denominator, so it is stated wherever the coverage is ('' when there are none)."""
    n = fr.get("n_undated") or 0
    return (f"{n} more ledger forecast(s) carry no readable window (e.g. 'H1 FY28'), so they are outside "
            "this count whether or not their window has passed. " if n else "")


def _below_floor_clause(fr):
    if not fr.get("below_floor"):
        return ""
    return (f"Coverage is below the {fr['coverage_floor']:.0%} floor: read the Brier as the calibration "
            "of the forecasts the engine could check, not of the engine. ")


def _coverage_sentence(fr):
    """The resolution-coverage qualifier that travels with every quoted Brier (CLAUDE.md §3: the
    qualifier keeps at every layer). Empty when nothing has matured."""
    if not isinstance(fr, dict) or not fr.get("n_matured"):
        return ""
    b = fr["unscored_by_bucket"]
    text = (f"It covers {fr['n_matured_scored']} of {fr['n_matured']} matured ledger forecasts "
            f"({_cov_pct(fr['coverage'])}); {fr['n_matured_unscored']} matured forecasts never entered the sample "
            f"({b['not_assessable']} not assessable, {b['still_open']} still open, {b['never_reviewed']} never "
            f"reviewed, {b['settled_not_scored']} settled but not scored)")
    early = fr.get("n_scored_before_maturity_or_undated") or 0
    text += (f"; the other {early} scored forecast(s) settled before their window closed or carry no "
             "machine-readable window. " if early else ". ")
    text += _undated_clause(fr)
    text += _bounds_clause(fr) + _below_floor_clause(fr)
    return text


def _verdict(out):
    n_res, n_dir = out["n_resolved_forecasts"], out["n_directional_calls_resolved"]
    below = (n_res < MIN_RESOLVED_FORECASTS and n_dir < MIN_DIRECTIONAL_HITS
             and out["selected_minus_rejected_pct"] is None)
    if below:
        return (f"Pre-data — {out['n_decisions']} decisions, {out['n_reviews']} reviews, {n_res} resolved "
                f"forecasts, {n_dir} resolved directional calls. Inventory, process metrics, and the flat "
                f"error/pre-mortem tallies are reported. Legacy proxy and probability-forecast headline metrics "
                f"are below their floors and withheld; inspect separately grouped reported-point diagnostics. "
                f"No proxy stock-selection skill is declared.")
    parts = [f"{out['n_decisions']} decisions · {out['n_reviews']} reviews"]
    if out["hit_rate"] is not None:
        parts.append(f"legacy proxy hit rate {out['hit_rate']:.0%} (95% CI [{out['hit_rate_ci95'][0]:.0%},{out['hit_rate_ci95'][1]:.0%}])")
    if isinstance(out["calibration"], dict):
        fr = out.get("forecast_resolution") or {}
        cov = ""
        if fr.get("n_matured"):
            # The verdict is the one line the CLI prints, so the below-floor reading has to be in it (§3).
            floor = (f"; below the {fr['coverage_floor']:.0%} coverage floor — the calibration of the "
                     "forecasts the engine could check, not of the engine" if fr.get("below_floor") else "")
            # ... and so do the bucket counts and the [best, worst] range (calibrate.md: never the Brier alone).
            bk = fr["unscored_by_bucket"]
            gaps = ", ".join(f"{bk[k]} {k.replace('_', ' ')}" for k in _RESOLUTION_BUCKETS if bk.get(k))
            bd = fr.get("brier_bounds_if_unscored_matured_settled")
            rng = ""
            if bd:
                ex = bd.get("n_unscored_excluded") or 0
                rng = (f"; Brier between {bd['best']} and {bd['worst']} had "
                       + ("they" if not ex else f"the {bd['n_unscored_added']} with a usable probability")
                       + " settled")
            und = f"; {fr['n_undated']} more undated, not counted" if fr.get("n_undated") else ""
            cov = (f" ({fr['n_matured_scored']} of {fr['n_matured']} matured forecasts scored"
                   + (f"; unscored: {gaps}" if gaps else "") + und + rng + floor + ")")
        parts.append(f"Brier {out['calibration']['brier']}{cov}")
        dv = out.get("disputed_verdicts") or {}
        if dv.get("n_disputed"):
            alt = dv.get("brier_if_earlier_verdicts_stand")
            parts.append(f"{dv['n_disputed']} disputed verdict(s)"
                         + (f" (Brier {alt['brier']} on the earlier reads)" if alt else ""))
    if out["selected_minus_rejected_pct"] is not None:
        parts.append(f"legacy checkpoint-label Selected−Rejected proxy {out['selected_minus_rejected_pct']:+.1f}pp")
    return " · ".join(parts) + "."


# ════════════════════════════════════════════════════════════════════════════════════════════════
#  LAYER 4 — render + write
# ════════════════════════════════════════════════════════════════════════════════════════════════

def _finite_only(obj):
    """Recursively replace any non-finite float (NaN / ±inf) with None so the written JSON is ALWAYS
    strict-standard. A malformed decision/review JSON can carry a non-finite token that Python parses and
    the math propagates; json.dump's allow_nan default would then emit bare NaN/Infinity that strict
    downstream parsers reject. Returns a cleaned copy; the 1e308 e-value sentinel is finite and kept."""
    if isinstance(obj, float):
        return obj if math.isfinite(obj) else None
    if isinstance(obj, dict):
        return {k: _finite_only(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_finite_only(v) for v in obj]
    return obj


def render_markdown(out):
    L = [f"# Decision Calibration Scoreboard — {out['generated_at']}", ""]
    L.append(f"**Scope:** {out['scope']}  ")
    L.append(f"**Verdict:** {out['verdict']}")
    L.append("")
    L.append(f"> {out['honesty_statement']}")
    L.append("")
    L.append("## Counts")
    L.append(f"- Decisions: **{out['n_decisions']}**")
    L.append(f"- Reviews filed: **{out['n_reviews']}**")
    L.append(f"- Forecasts resolved (Brier-scorable): **{out['n_resolved_forecasts']}** / floor {MIN_RESOLVED_FORECASTS}")
    fr = out.get("forecast_resolution") or {}
    if fr.get("n_matured"):
        L.append(f"- Matured forecasts scored: **{fr['n_matured_scored']} of {fr['n_matured']}** "
                 f"({_cov_pct(fr['coverage'])}; floor {fr['coverage_floor']:.0%}) — "
                 f"{fr['n_matured_unscored']} matured but unscored"
                 + (f"; {fr['n_undated']} more carry no readable window and are not counted" if fr.get("n_undated") else "")
                 + (" — **below the floor: any Brier in this report describes only the forecasts the "
                    "engine could check**" if fr.get("below_floor") else ""))
    L.append(f"- Directional calls resolved (hit-rate-scorable): **{out['n_directional_calls_resolved']}** / floor {MIN_DIRECTIONAL_HITS}")
    es = out["effective_sample"]
    L.append(f"- Effective sample: **{es['effective_n']}** independent (of {es['n_raw']} raw across {es['n_clusters']} tickers)")
    mf = out["market_feed"]
    L.append(f"- Legacy return basis: **as-reported benchmark-relative checkpoint-label proxy**"
             + (f" (market feed present [{', '.join(mf['providers'])}] but not yet used for scoring)" if mf['available'] else " (no market feed)"))
    L.append("")
    L.append("## Legacy reported-price proxy diagnostics and independent forecast calibration")
    L.append("> Legacy return windows match checkpoint labels only; reported price-point groups below are separate. "
             "Neither return family establishes exact/final windows, execution, portfolio returns or stock-selection skill.")
    hr = "withheld" if out["hit_rate"] is None else f"{out['hit_rate']:.0%} (95% CI [{out['hit_rate_ci95'][0]:.0%}, {out['hit_rate_ci95'][1]:.0%}])"
    L.append(f"- Legacy reported benchmark-relative proxy hit rate (integrity-gated): **{hr}**")
    ib = out.get("integrity_blind_hit_rate") or {}
    if ib.get("n_provisional_excluded_from_gated"):
        ibhr = "withheld" if ib.get("hit_rate") is None else f"{ib['hit_rate']:.0%}"
        div = "" if ib.get("divergence_pp") is None else f" — gate moved it {ib['divergence_pp']:+.1f}pp; confirm every exclusion pre-dates the call's first scored outcome"
        L.append(f"- ↳ All-published-calls hit rate (integrity-blind, {ib['n_provisional_excluded_from_gated']} provisional included): **{ibhr}**{div}")
    st = out["sequential_test"]
    if st:
        L.append(f"- Legacy proxy e-value vs coin-flip: **{st['e_value']}** (mathematical proxy threshold ≥{st['skill_threshold']}) — {st['note']}")
    br = out["calibration"]
    L.append(f"- Brier / reliability: **{br if isinstance(br, str) else br['brier']}**")
    ibc = out.get("integrity_blind_calibration") or {}
    if ibc.get("n_provisional_excluded_from_gated"):
        ibbr = "withheld" if ibc.get("brier") is None else ibc["brier"]
        divb = "" if ibc.get("divergence") is None else f" — gate moved it {ibc['divergence']:+.4f}; confirm every exclusion pre-dates the forecast's first scored outcome"
        L.append(f"- ↳ All-published-calls Brier (integrity-blind, {ibc['n_provisional_excluded_from_gated']} provisional included): **{ibbr}**{divb}")
    smr = out["selected_minus_rejected_pct"]
    L.append(f"- Legacy checkpoint-label Selected − Rejected proxy spread: **{'withheld' if smr is None else f'{smr:+.1f}pp'}**")
    ibcr = out.get("integrity_blind_cohort_returns") or {}
    for basket, row in sorted(ibcr.items()):
        if isinstance(row, dict) and row.get("n_provisional_excluded_from_gated"):
            divr = "" if row.get("divergence_pct") is None else f" — gate moved it {row['divergence_pct']:+.2f}pp"
            L.append(f"- ↳ All-published-calls cohort return, {basket} (integrity-blind, "
                     f"{row['n_provisional_excluded_from_gated']} provisional included): "
                     f"**{row['mean_benchmark_relative_pct']:+.2f}pp**{divr}")
    mts = out.get("months_to_significance") or {}
    if mts.get("projectable"):
        L.append(f"- Months to a conditional proxy threshold (at current rate): **~{mts['months_to_significance']:.0f}**")
    L.append("")
    L.append("## Reported price-point groups (actual reported intervals; never mixed with legacy proxies)")
    L.append("> " + _RETURN_LIMITATION)
    L.append(f"- Measurement inventory (all records): {(out.get('return_measurement') or {}).get('state_counts', {})}.")
    for key, group in sorted((out.get("reported_return_groups") or {}).items()):
        L.append(f"- Group `{key}`: {group['n']} non-provisional observation(s), {group['directional']['n']} directional; "
                 f"reported interval {group['actual_elapsed_calendar_days']} calendar days; cohort proxies {group['cohort_returns']}.")
    L.append("")
    L.append("## Provider calibration (recorded cohorts only; never blended)")
    comparison = out.get("provider_comparison") or {}
    L.append(f"> {comparison.get('policy', 'Provider comparison unavailable.')}")
    L.append("")
    L.append("| Provider | Forecast calibration | Legacy proxy directional hit rate |")
    L.append("|---|---|---|")
    for provider in ("claude", "codex"):
        row = (out.get("calibration_by_provider") or {}).get(provider) or {}
        fc = row.get("forecast_author_calibration") or {"n": 0, "n_tickers": 0, "status": "insufficient"}
        dr = row.get("pipeline_directional") or {"n": 0, "n_tickers": 0, "status": "insufficient"}
        fc_text = (f"Brier {fc['brier']} (N={fc['n']}, tickers={fc['n_tickers']})"
                   if fc.get("status") == "available" else
                   f"withheld (N={fc.get('n', 0)}, tickers={fc.get('n_tickers', 0)})")
        dr_text = (f"{dr['hit_rate']:.0%} (N={dr['n']}, tickers={dr['n_tickers']})"
                   if dr.get("status") == "available" else
                   f"withheld (N={dr.get('n', 0)}, tickers={dr.get('n_tickers', 0)})")
        L.append(f"| {provider.title()} | {fc_text} | {dr_text} |")
    excluded_provider = comparison.get("excluded_from_recorded_head_to_head") or []
    if excluded_provider:
        L.append("")
        L.append("Mixed, partial, invalid, and legacy/unknown cohorts remain separate and are "
                 f"excluded from the recorded head-to-head: {', '.join(excluded_provider)}.")
    L.append("")
    L.append(f"**Comparison status:** {comparison.get('status', 'withheld')} — {comparison.get('reason', '')}")
    L.append("")
    L.append("## Always-honest tallies (no floor — a count, not a rate)")
    L.append(f"- Error taxonomy (§20): {out['error_taxonomy_distribution'] or '{} (no reviewed call has gone wrong yet)'}")
    fm = out["forecast_misses"]
    if fm["n"]:
        L.append(f"- Missed forecasts (§20): {fm['n']} — {fm['n_error_named']} with a named error, "
                 f"{fm['n_no_process_error_shown']} with no process error shown, {fm['n_cause_not_recorded']} with no cause recorded.")
        for m in fm["rows"]:
            stated = f"{m['prob'] * 100:.0f}%" if m["prob"] is not None else "no usable probability"
            L.append(f"  - {m['ticker']} {m['run']} #{m['ledger_index'] + 1} ({stated}): {m['category'] or 'cause not recorded'}")
    L.append(f"- Pre-mortem outcomes (§5): {out['pre_mortem_calibration']['outcome_distribution']}")
    # Name every false-comfort case by ticker — the costliest audit miss (a red-team that gave comfort on a
    # thesis that then broke). The reader must not have to open the JSON or grep the repo to find it (§9).
    fcc = out["pre_mortem_calibration"].get("false_comfort_cases") or []
    if fcc:
        named = ", ".join(f"{c.get('ticker')} ({c.get('run')}, {c.get('window')})" for c in fcc)
        L.append(f"- ⚠️ **Pre-mortem FALSE COMFORT** (red-team missed a real risk) — {len(fcc)} case(s): {named}")
    L.append("")
    # Excluded runs must be NAMED in the human report, not just counted (the /research:calibrate command
    # requires it, and CLAUDE.md §11 bans hiding a gap): a reader of the primary Markdown must be able to
    # see WHICH calls were removed from the skill numbers and why, without opening the JSON.
    exc = out.get("excluded_provisional") or {}
    L.append("## Excluded from skill metrics (truth-integrity: provisional)")
    if exc.get("n"):
        L.append(f"{exc['n']} run(s) are flagged provisional (unverified, or an active finish-gate "
                 f"PROVISIONAL banner) and contribute to NONE of the skill numbers above (Brier, hit rate, "
                 f"cohort returns, e-value, months-to-significance). They remain in the Inventory below.")
        L.append("")
        L.append("| Run | Ticker | verify-evidence verdict | finish-gate banner |")
        L.append("|---|---|---|---|")
        for r in exc.get("runs", []):
            L.append(f"| {r.get('run_root')} | {r.get('ticker')} | {r.get('verdict') or '—'} "
                     f"| {'yes' if r.get('banner') else '—'} |")
    else:
        L.append("_None — every standing run is verified or unaudited (an unaudited run is NOT excluded)._")
    L.append("")
    # Matured-but-unscored forecasts are NAMED too: they are the denominator the Brier leaves out, and each
    # one is a concrete settle-it action (fetch the print, re-review) rather than an abstract gap (§11/§19).
    fr = out.get("forecast_resolution") or {}
    L.append("## Matured forecasts not in the Brier sample (resolution coverage)")
    if fr.get("n_matured_unscored"):
        head = (f"{fr['n_matured_unscored']} of {fr['n_matured']} matured ledger forecasts (gated population) "
                f"are not in the Brier sample")
        if isinstance(out.get("calibration"), dict):
            L.append(f"{head}, so the Brier above covers {_cov_pct(fr['coverage'])} of what has come due. "
                     + _bounds_clause(fr) + _below_floor_clause(fr))
        else:
            # No Brier was computed (below the resolved-forecast floor), so there is nothing for the
            # coverage to qualify — report the coverage alone and never refer to a Brier that is withheld.
            L.append(f"{head}: {_cov_pct(fr['coverage'])} of what has come due has been scored. "
                     "The Brier is withheld, so this is resolution coverage only.")
        L.append("")
        L.append("| Due | Ticker | Run | # | Prob | Why unscored | Last review | Forecast |")
        L.append("|---|---|---|---|---|---|---|---|")
        for u in fr.get("unscored", []):
            pr = f"{u['prob']:.0%}" if u.get("prob") is not None else "—"
            # Collapse ALL whitespace (incl. newlines/tabs) to single spaces before the pipe swap: a
            # literal newline in the prediction text would otherwise split this GFM table row across two
            # lines and break the table (the `|`→`/` swap only guards against spurious columns).
            pred = " ".join(str(u.get("prediction") or "").split()).replace("|", "/")
            L.append(f"| {u['due_date']} | {u['ticker']} | {u['run']} | {u['ledger_index'] + 1} | {pr} "
                     f"| {u['bucket'].replace('_', ' ')} | {u.get('last_review_date') or '—'} | {pred} |")
    else:
        L.append("_None — every matured ledger forecast in the gated population is in the Brier sample._")
    L.append("")
    # A verdict the record contradicts itself on is NAMED: it is a settle-it action, not a statistic (§3/§19).
    dv = out.get("disputed_verdicts") or {}
    L.append("## Disputed verdicts (an earlier hit or miss the latest review does not explain)")
    if dv.get("n_disputed") or dv.get("n_unlinked_settled_rows"):
        cell = lambda v: " ".join(str(v or "").split()).replace("|", "/")
        L.append(_disputed_clause(dv).strip())
        if dv.get("disputed"):
            L += ["", "| Ticker | Run | # | Prob | Earlier verdict | Latest read | In Brier | Forecast |",
                  "|---|---|---|---|---|---|---|---|"]
            for d in dv["disputed"]:
                pr = f"{d['prob']:.0%}" if d.get("prob") is not None else "—"
                L.append(f"| {d['ticker']} | {d['run']} | {d['ledger_index'] + 1} | {pr} "
                         f"| {cell(d['earlier_status'])} ({d['earlier_review_date'] or '—'}) "
                         f"| {cell(d['latest_status'])} ({d['latest_review_date'] or '—'}) "
                         f"| {'yes' if d['in_brier_sample'] else 'no'} | {cell(d['prediction'])} |")
        if dv.get("unlinked"):
            L += ["", "Settled review rows that match no ledger forecast:", "",
                  "| Ticker | Run | Review | Status | Row text |", "|---|---|---|---|---|"]
            for u in dv["unlinked"]:
                L.append(f"| {u['ticker']} | {u['run']} | {u['review_date'] or '—'} | {cell(u['status'])} | {cell(u['prediction'])} |")
    else:
        L.append("_None — no later review silently changed an earlier settled verdict._")
    L.append("")
    L.append("## Inventory")
    L.append("| Ticker | Run | Decision | Basket | Provider cohort | Integrity | Conf | Resolved fc | Dir hit | Latest review |")
    L.append("|---|---|---|---|---|---|---|---|---|---|")
    for r in out["inventory"]:
        dh = "—" if r["directional_hit"] is None else ("✓" if r["directional_hit"] else "✗")
        integ = r.get("integrity_status") or "—"
        integ_cell = f"⚠ {integ}" if integ == "provisional" else integ
        L.append(f"| {r['ticker']} | {r['run']} | {r['decision']} | {r['basket']} | {r.get('decision_author_provider', 'unknown_legacy')} | {integ_cell} | {r['confidence_score']} "
                 f"| {r['n_resolved_forecasts']}/{r['n_forecasts']} | {dh} | {r['latest_review_date'] or '—'} |")
    L.append("")
    L.append(f"*{out['data_sufficiency_note']}*")
    L.append("")
    return "\n".join(L)


def write_outputs(out):
    # A SCOPED run (a single ticker) must NEVER land on the global `<date>_calibration_summary.json`
    # pattern: the Phase-6 synthesizer/eval glob (`analyses/performance/*_calibration_summary.json`,
    # non-recursive) reads the latest match without checking `scope`, so a one-ticker snapshot would
    # become the as-of calibration summary for EVERY later company and drive its pre_data/haircut
    # decision from the wrong population. Scoped runs go to a `scoped/` subfolder the glob cannot see;
    # only an all-ledger run feeds Phase 6.
    scope = out.get("scope") or "all"
    is_scoped = scope != "all"
    out_dir = os.path.join(PERF_DIR, "scoped") if is_scoped else PERF_DIR
    os.makedirs(out_dir, exist_ok=True)
    day = out["generated_at"][:10]
    tag = f"_{_norm(scope)}" if is_scoped else ""  # keep the ticker in the scoped filename for humans
    jbase, mbase = f"{day}{tag}_calibration_summary", f"{day}{tag}_decision_performance_summary"
    jpath = os.path.join(out_dir, f"{jbase}.json")
    mpath = os.path.join(out_dir, f"{mbase}.md")
    # An ALL-scope same-day RERUN OVERWRITES the base `<date>_calibration_summary.json`: the summary is a
    # derived, regenerable aggregate and the Phase-6 readers glob `*_calibration_summary.json` (which does
    # NOT match a `_v2` suffix), so a `_v2` rerun would be committed but invisible, leaving the first stale
    # snapshot in force. The latest same-day all-scope run must BE the file Phase-6 reads. (git keeps the
    # history.) Scoped runs — which Phase-6 never reads — version instead, so a human can compare snapshots.
    if is_scoped and os.path.exists(jpath):
        n = 2
        while os.path.exists(os.path.join(out_dir, f"{jbase}_v{n}.json")):
            n += 1
        jpath = os.path.join(out_dir, f"{jbase}_v{n}.json")
        mpath = os.path.join(out_dir, f"{mbase}_v{n}.md")
    with open(jpath, "w", encoding="utf-8") as f:
        # allow_nan=False makes a stray non-finite value FAIL loudly rather than emit invalid JSON;
        # _finite_only pre-sanitizes so a single malformed input row yields None, not a crash or bad token.
        json.dump(_finite_only(out), f, indent=2, ensure_ascii=False, allow_nan=False)
        f.write("\n")
    with open(mpath, "w", encoding="utf-8") as f:
        f.write(render_markdown(out))
    return jpath, mpath


# ════════════════════════════════════════════════════════════════════════════════════════════════
#  selftest + CLI
# ════════════════════════════════════════════════════════════════════════════════════════════════

def selftest():
    ok = True

    def check(cond, msg):
        nonlocal ok
        if not cond:
            ok = False
            print(f"[calibrate] SELFTEST FAIL: {msg}")

    # incomplete beta known values
    check(abs(betai(0.5, 1, 1) - 0.5) < 1e-9, "I_0.5(1,1)=0.5")
    check(abs(betai(0.5, 2, 2) - 0.5) < 1e-9, "I_0.5(2,2)=0.5")
    check(abs(betai(0.5, 5, 5) - 0.5) < 1e-9, "I_0.5(5,5)=0.5")
    # Clopper-Pearson closed-form boundaries
    lo, hi = clopper_pearson(0, 10, 0.05)
    check(lo == 0.0 and abs(hi - (1 - 0.025 ** 0.1)) < 1e-4, f"CP(0,10) hi≈0.3085 got {hi}")
    lo, hi = clopper_pearson(10, 10, 0.05)
    check(hi == 1.0 and abs(lo - 0.025 ** 0.1) < 1e-4, f"CP(10,10) lo≈0.6915 got {lo}")
    lo, hi = clopper_pearson(7, 10, 0.05)  # textbook: [0.3475, 0.9333]
    check(abs(lo - 0.3475) < 1e-3 and abs(hi - 0.9333) < 1e-3, f"CP(7,10)=[.3475,.9333] got [{lo},{hi}]")
    # Brier
    check(brier([(0.5, 0), (0.5, 1)]) == 0.25, "brier coin=0.25")
    check(brier([(0.9, 1), (0.9, 1), (0.1, 0), (0.1, 0)]) == 0.01, "brier sharp=0.01")
    # Murphy identity brier = rel - res + unc (residual ~0)
    m = murphy_decomposition([(0.9, 1), (0.9, 1), (0.1, 0), (0.1, 0)])
    check(abs(m["decomposition_residual"]) < 1e-9, f"murphy identity residual {m['decomposition_residual']}")
    check(abs(m["uncertainty"] - 0.25) < 1e-9, "murphy uncertainty base 0.5→0.25")
    # e-value: monotone increasing in hits; ~1 near coin flip; large when lopsided
    check(e_value_hit_rate(5, 10) < e_value_hit_rate(9, 10), "e-value rises with hits")
    check(e_value_hit_rate(20, 20) > 20, "20/20 crosses 1/α=20")
    check(e_value_hit_rate(5, 10) < 2.0, "5/10 near coin → small e-value")
    # effective-N conservative
    en = effective_n([6, 6, 5])
    check(en["n_raw"] == 17 and en["effective_n"] == 3, "effective_n = cluster count")
    # months-to-significance honesty
    check(months_to_significance(1, 2, 1.0, 0.5)["projectable"] is False, "no-edge → not projectable")
    check(months_to_significance(0, 0, 0)["projectable"] is False, "no data → not projectable")
    proj = months_to_significance(13, 20, 2.0, 0.5)
    check(proj["projectable"] and proj["months_to_significance"] > 0, "modest edge projects a finite horizon")
    check(months_to_significance(90, 100, 3.0, 0.5).get("already_significant") is True, "already-significant edge flagged")
    # realized-status mapping
    check(_realized("confirmed") == 1 and _realized("falsified") == 0 and _realized("still open") is None,
          "status→realized mapping")
    # directional hit logic
    check(directional_hit({"basket": "Selected", "decision": "Buy"}, {"benchmark_relative_return_pct": 3.0}) == 1,
          "long beats benchmark → hit")
    check(directional_hit({"basket": "Rejected", "decision": "Avoid"}, {"benchmark_relative_return_pct": -5.0}) == 1,
          "avoid underperforms → hit")
    check(directional_hit({"basket": "Watchlist", "decision": "Watchlist"}, {"benchmark_relative_return_pct": 9.0}) is None,
          "watchlist → no directional bet")
    # post-mortem cap: a Buy capped to Watchlist is a basket the engine no longer holds → NOT a bet
    check(directional_hit({"basket": "Selected", "decision": "Buy", "post_mortem_basket": "Watchlist"},
                          {"benchmark_relative_return_pct": 3.0}) is None,
          "post-mortem-capped Watchlist → not scored as a long (decision must not resurrect it)")
    # long+short conflict: capped basket wins over the raw decision, never both
    check(directional_hit({"basket": "Rejected", "decision": "Buy"}, {"benchmark_relative_return_pct": -5.0}) == 1,
          "Rejected basket + Buy decision → basket wins (short hit), not double-classified long")
    check(directional_hit({"basket": "Rejected", "decision": "Buy"}, {"benchmark_relative_return_pct": 5.0}) == 0,
          "Rejected basket that outperformed → short miss")
    # decision fallback only when the basket is absent/unrecognised
    check(directional_hit({"decision": "Buy"}, {"benchmark_relative_return_pct": 3.0}) == 1,
          "no basket → fall back to the decision (long)")

    # end-to-end build on a synthetic Pre-data ledger → verdict starts 'Pre-data', keys preserved
    synth = [{"run_root": "analyses/AAA_2026-06-01", "record": {
        "ticker": "AAA", "decision": "Buy", "decision_date": "2026-06-01", "basket": "Selected",
        "confidence_score": 60, "data_sufficiency_score": 70, "forecast_ledger": []}}]
    b = build(standing=synth, today="2026-07-18")
    check(b["verdict"].startswith("Pre-data"), "synthetic young ledger → Pre-data verdict (Phase-6 prefix)")
    check(b["calibration_by_module"] == {} and b["calibration_by_thesis_type"] == {}
          and isinstance(b["error_taxonomy_distribution"], dict),
          "Phase-6 keys present and correctly shaped at N=0")
    check(b["hit_rate"] is None and b["selected_minus_rejected_pct"] is None, "skill metrics withheld at N=0")
    # (the floor-MET end-to-end path — real Brier/hit-rate/e-value with on-disk review fixtures — is
    # covered by scripts/test_calibrate.py, which can stage decision_record + review files on disk.)

    print("[calibrate] selftest", "PASS" if ok else "FAIL")
    return ok


def main(argv):
    if "--selftest" in argv:
        return 0 if selftest() else 1
    scope = None
    if "--scope" in argv:
        scope = argv[argv.index("--scope") + 1]
    out = build(scope=scope)
    jpath, mpath = write_outputs(out)
    print(f"WROTE {os.path.relpath(jpath, REPO)}")
    print(f"WROTE {os.path.relpath(mpath, REPO)}")
    print(f"VERDICT: {out['verdict']}")
    if "--print" in argv:
        print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
