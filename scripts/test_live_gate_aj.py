#!/usr/bin/env python3
"""Live-gate regression for check AJ (Decision Audit Trail) — CLAUDE.md §8/§22.

This test executes the ACTUAL, unmodified Step 10B.1 finish-gate Python block
extracted verbatim from `.claude/commands/research/full.md` against a synthetic
run folder, so it guards the live PRE-PUBLISH wiring — not just the pure
`eval_aj_decision_audit_trail` function that `eval.py selftest` already covers.

The bug it locks down (review r-live-aj): the live AJ call must gate on
`_live_date` (today's execution date), NOT on `ddte` (the run's stored
`decision_date`). A standalone `/research:rerun` runs this exact block against an
EXISTING folder whose `decision_date` stays pinned to that folder's original
YYYY-MM-DD (synthesizer.md), so a pre-AJ_DATE folder (BG/HCG_2026-06-01,
TMCV_2026-06-07, EMAAR_2026-07-03) evaluated at `ddte` returns N/A — the freshly
rewritten `final_thesis.md` could ship with NO Decision Audit Trail, print
GATE: PASS, and reach main. Gating on `_live_date` (always >= AJ_DATE) closes
that hole. Retrospective `eval.py` check AJ intentionally keeps the true
`decision_date`, so historical fixtures retain their pre-AJ_DATE N/A status —
that split is exactly why this live-only regression exists.

Expected verdicts are pinned to synthesizer.md Step 5 ("a genuine, non-blank,
non-placeholder ... cell") and CLAUDE.md §8/§22 — never to current code output.

It also carries the two other live-only valuation-sidecar wirings in the same shared block, for the
same reason (each is invisible to the retrospective eval): sidecar PRESENCE is required only of a run
whose scenarios carry fair-value levels (numeric price_target), and check BF is called on the sidecar and
enforced on `_live_date` against BF_ENFORCE_DATE (report-only before it), via a stub checker so the
wiring is tested whether or not scripts/valuation_basis_checks.py is in this checkout.

Self-contained, fixture-free (temp sandbox only, never touches analyses/), and
exits nonzero on failure so CI fails loudly.
"""
import os
import re
import sys
import json
import shutil
import tempfile
import subprocess

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FULL_MD = os.path.join(REPO_ROOT, ".claude", "commands", "research", "full.md")

# A pre-AJ_DATE (2026-07-10) decision_date — the rerun-on-stale-date case. At this
# date the retrospective (ddte-gated) AJ is N/A; the live gate must still apply.
PRE_CUTOFF_DATE = "2026-06-01"

def extract_step_10b1_block(md_text):
    """Return the Python body of the Step 10B.1 finish-gate heredoc from full.md —
    the `python3 - "<RUN_ROOT>" <<'PY' ... PY` block whose argv[1] is the run root."""
    lines = md_text.splitlines()
    start = None
    for i, l in enumerate(lines):
        s = l.strip()
        if s.startswith('python3 - "<RUN_ROOT>" <<') and s.endswith("'PY'"):
            start = i + 1
            break
    if start is None:
        raise AssertionError("could not locate the Step 10B.1 `python3 - \"<RUN_ROOT>\" <<'PY'` block in full.md")
    end = None
    for j in range(start, len(lines)):
        if lines[j].strip() == "PY":
            end = j
            break
    if end is None:
        raise AssertionError("Step 10B.1 heredoc has no closing PY marker")
    return "\n".join(lines[start:end])


def write_fixture(root, thesis_md, sidecar=True, price_targets=False):
    """A pre-cutoff record that passes the other live checks. Only the audit
    table varies, so a populated table must produce a real GATE: PASS.

    `sidecar` / `price_targets` drive the valuation-sidecar PRESENCE cases: the gate requires
    valuation_summary.json only of a run whose scenarios carry fair-value LEVELS (a numeric
    price_target), matching 99's own "no fair-value levels -> may omit it"."""
    os.makedirs(root, exist_ok=True)
    rec = {
        "ticker": "TEST", "decision_date": PRE_CUTOFF_DATE, "decision": "Watchlist",
        "entry_price": 100, "confidence_score": 50, "data_sufficiency_score": 60,
        "exchange": "NYSE", "currency": "USD", "benchmark": "S&P 500",  # check BU: measurable against the market
        "entry_price_timestamp": "2026-05-29", "entry_price_source": "fixture close, 2026-05-29",
        "scenarios": [
            {"label": label, "probability": probability, "return_pct": return_pct,
             "probability_basis": "judgment", "conditions": [condition],
             "joint_probability_basis": None}
            for label, probability, return_pct, condition in [
                ("bull", 30, 20, "Operating demand grows faster than expected"),
                ("base", 40, 5, "Operating demand grows at the current rate"),
                ("bear", 30, -15, "Operating demand contracts"),
            ]
        ],
        "expected_return_pct": 3.5, "downside_risk_pct": 15,
        "kill_criteria": [{
            "condition": "Audited operating cash flow turns negative in the next annual filing.",
            "comparable_basis": "Annual audited operating cash flow, same currency and accounting basis.",
            "fired_last_two_periods": False,
        }],
        # check AG (§18 calibration-feedback gate) is gated on `_live_date` (today), not `ddte`, so it
        # applies here regardless of this fixture's deliberately pre-cutoff decision_date — see
        # run_block()'s sandboxed CWD, which keeps `_calib_summary_asof` from seeing the real repo's
        # analyses/performance/ (so "no as-of summary" is always the case here) and makes
        # status="not_available" the only value AG accepts.
        "calibration_feedback": {"status": "not_available"},
    }
    if price_targets:
        # 120/105/85 against entry 100 at 30/40/30 reproduces the same returns (20/5/-15): probability-
        # weighted target 103.5 -> ER 3.5, risk/reward (103.5-100)/(100-85) = 0.2333, so check M stays clean.
        for s, t in zip(rec["scenarios"], (120, 105, 85)):
            s["price_target"] = t
        rec["risk_reward"] = 0.2333
    with open(os.path.join(root, "decision_record.json"), "w", encoding="utf-8") as f:
        json.dump(rec, f)
    if not sidecar:
        with open(os.path.join(root, "final_thesis.md"), "w", encoding="utf-8") as f:
            f.write(thesis_md)
        return
    # The fixture's contract (see the docstring) is that it passes every OTHER live check so only the
    # audit table varies. The gate now requires valuation/valuation_summary.json of any run carrying
    # scenario levels — 99_valuation-synthesis has always called emitting it a Hard Rule, and the gate
    # used to treat its absence as soft, which is how four consecutive runs shipped without one. A
    # minimal sidecar with one real case keeps this fixture a well-formed run rather than one that only
    # looks like it.
    os.makedirs(os.path.join(root, "valuation"), exist_ok=True)
    with open(os.path.join(root, "valuation", "valuation_summary.json"), "w", encoding="utf-8") as f:
        # ONE REAL CASE, not three bare labels: AP rejects a row with no fair-value level ("a label is not
        # a case"), and a labels-only sidecar is exactly the shape that used to pass the guard while
        # recording nothing. 7.00 EPS × 15.0x = 105.00 per share, equity basis, so the level reproduces.
        json.dump({"schema_version": "1.2", "ticker": "TEST", "basis": "equity",
                   "scenarios": [{"label": "base", "forward_metric": 7.0, "multiple": 15.0,
                                  "level": 105.0}]}, f)
    with open(os.path.join(root, "final_thesis.md"), "w", encoding="utf-8") as f:
        f.write(thesis_md)


THESIS_NO_DAT = (
    "# Thesis\n\n# PART II — CROSS-CUTTING ANALYSIS\n\n"
    "SIGN CHECK: bear return is negative, ok.\n\n## Some Section\n\nno audit trail here.\n"
)
THESIS_WITH_DAT = (
    # Part I carries the §16 decision-line statement so the clean fixture stays PASS once check BG arms.
    "# Thesis\n\nDecision line (ticker · venue · currency): TEST · NYSE · USD\n\n# PART II — CROSS-CUTTING ANALYSIS\n\n"
    "SIGN CHECK: bear return is negative, ok.\n\n## Decision Audit Trail\n\n"
    "| Decision Driver | Bull Evidence | Bear Evidence | Which Side Wins? | Why? |\n"
    "|---|---|---|---|---|\n"
    "| Valuation | cheap vs peers | priced for perfection | Bear | DCF below price |\n"
    "| Growth | demand up | mix headwind | Bull | volume compounding |\n"
    "| Solvency | net cash | equity funded | Bull | no near-term break |\n"
)


# A stand-in for scripts/valuation_basis_checks.py with the SAME public names and call shape, so the BF
# wiring in the live block is exercised whether or not the real checker is in this checkout (it lands on a
# sibling stack). Prepended to PYTHONPATH it shadows the real module for these cases only; the real
# checker's own logic is covered by its own selftest. {date} is BF_ENFORCE_DATE; the stub always reports
# one coherence finding, so the date alone decides report-only vs violation.
BF_STUB = """
BF_ENFORCE_DATE = {date!r}
def eval_scenario_basis_coherence(sidecar):
    return ["weighted cases mix earnings PERIODS ['LTM', 'NTM'] — stub"]
def eval_multiple_metric_basis(sidecar):
    return None
def eval_bf_basis_enforcement(decision_date, sidecar, violations):
    if decision_date < BF_ENFORCE_DATE:
        return "na"
    return "fail" if violations else "pass"
"""


def run_block(block_path, run_root, sandbox, extra_path=None):
    """Execute the extracted gate block exactly as full.md does, but with CWD set to an
    empty `sandbox` dir (never REPO_ROOT) so check AG's `_calib_summary_asof` — which
    globs `analyses/performance/*_calibration_summary.json` relative to CWD — never sees
    the real repo's calibration history (that history changes over time as new summaries
    are committed, which would make this fixture's fixed `calibration_feedback` go stale
    for reasons unrelated to AJ). `sys.path.insert(0, "scripts")` inside the block is then
    a no-op (no such relative dir under `sandbox`); PYTHONPATH supplies the real scripts/
    dir for `import rating_caps`/`headline_checks`/`calibration_gate_checks`/etc. instead.
    A crashed or hung validator must fail the test, never count as AJ silence."""
    env = dict(os.environ)
    env["PYTHONPATH"] = os.path.join(REPO_ROOT, "scripts") + os.pathsep + env.get("PYTHONPATH", "")
    if extra_path:
        env["PYTHONPATH"] = extra_path + os.pathsep + env["PYTHONPATH"]
    try:
        proc = subprocess.run(
            [sys.executable, block_path, run_root],
            cwd=sandbox, capture_output=True, text=True, check=True, timeout=30, env=env,
        )
    except subprocess.CalledProcessError as exc:
        print(f"Validator exited {exc.returncode}\nstdout:\n{exc.stdout}\nstderr:\n{exc.stderr}",
              file=sys.stderr)
        raise
    return proc.stdout


def main():
    with open(FULL_MD, encoding="utf-8") as f:
        md = f.read()
    block = extract_step_10b1_block(md)

    bad = 0

    # Static guard: the live AJ call must gate on _live_date, not ddte. A silent
    # revert to ddte reintroduces the rerun-bypass even if execution somehow masked it.
    if not re.search(r"eval_aj_decision_audit_trail\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 AJ call does NOT gate on `_live_date` "
              "(rerun on a pre-AJ_DATE folder would bypass the Decision Audit Trail gate)")
    else:
        print("  [ok] full.md Step 10B.1 AJ call gates on `_live_date`")

    # Static guard: the live BG call must gate on _live_date (it guards prose a rerun regenerates).
    if not re.search(r"eval_bg_tradable_line_and_yield\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BG call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BG call gates on `_live_date`")
    # Static guard: the live BH call (net-cash / net-debt basis label) must also gate on _live_date — it guards
    # regenerated final_thesis.md prose exactly as AJ does.
    if not re.search(r"eval_bh_net_debt_basis_label\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BH call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BH call gates on `_live_date`")
    # Static guard: the live BY call (one strict net-debt figure per run), same rationale as BH.
    if not re.search(r"eval_by_net_debt_anchor\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BY call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BY call gates on `_live_date`")
    # Static guard: the live BI call (§27 FX-conversion consistency) must also gate on _live_date — a rerun
    # regenerates the module reports and thesis it reads, exactly as AJ/BH.
    if not re.search(r"eval_bi_fx_conversion_consistency\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BI call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BI call gates on `_live_date`")
    # Static guard: the live BJ call (§16 quality-haircut double count) must also gate on _live_date — a rerun
    # regenerates the 03 peers orb and sidecar it reads, exactly as BB/BD.
    if not re.search(r"eval_bj_quality_double_count\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BJ call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BJ call gates on `_live_date`")
    # Static guard: the live BK call (HARD GATE 11 on numeric forecast_ledger rows) must also gate on
    # _live_date — a rerun regenerates decision_record.json's forecast_ledger, exactly as BA.
    if not re.search(r"eval_bk_forecast_trigger_test\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BK call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BK call gates on `_live_date`")
    # Static guard: the live BP call (forecast confirmation/falsification bars must meet) must also gate on
    # _live_date — a rerun regenerates decision_record.json's forecast_ledger, exactly as BA/BK.
    if not re.search(r"eval_bp_forecast_outcome_partition\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BP call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BP call gates on `_live_date`")
    # Static guard: the live BQ call (a numeric forecast names its settling document and definition) must
    # also gate on _live_date — a rerun regenerates decision_record.json's forecast_ledger, exactly as BA/BK/BP.
    if not re.search(r"eval_bq_forecast_settlement_basis\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BQ call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BQ call gates on `_live_date`")
    # Static guard: the live BW call (a forecast window outlasts its report) must gate on _live_date too.
    if not re.search(r"eval_bw_forecast_window_outlasts_release\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BW call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BW call gates on `_live_date`")

    # Static guard: the live BF call must be judged on _live_date, never ddte — decision_date never
    # advances on a rerun, so a ddte-keyed BF would exempt every pre-BF_ENFORCE_DATE folder forever.
    if not re.search(r"eval_bf_basis_enforcement\(\s*_live_date\s*,", block):
        bad += 1
        print("  [XX] full.md Step 10B.1 BF call is missing or does NOT gate on `_live_date`")
    else:
        print("  [ok] full.md Step 10B.1 BF call gates on `_live_date`")

    tmp = tempfile.mkdtemp(prefix="aj_live_gate_")
    try:
        block_path = os.path.join(tmp, "step10b1.py")
        with open(block_path, "w", encoding="utf-8") as f:
            f.write(block)

        cases = [
            ("missing table", THESIS_NO_DAT, "PROVISIONAL", [
                "'## Decision Audit Trail' section not found",
            ]),
            ("populated table", THESIS_WITH_DAT, "PASS", []),
            ("italic placeholders", THESIS_WITH_DAT.replace("equity funded", "_N/A_")
             .replace("no near-term break", "_-_"), "PROVISIONAL", [
                 "blank 'Bear Evidence' cell", "blank 'Why?' cell",
             ]),
            ("malformed header", THESIS_WITH_DAT.replace("| Bear Evidence |", "| Other details |"),
             "PROVISIONAL", ["Decision Audit Trail header column 3"]),
            ("thin table", THESIS_WITH_DAT.replace(
                "| Solvency | net cash | equity funded | Bull | no near-term break |\n", ""),
             "PROVISIONAL", ["only 2 Decision Audit Trail row(s)"]),
            ("non-PART dossier", THESIS_WITH_DAT.replace(
                "# PART II — CROSS-CUTTING ANALYSIS\n\n", ""), "PASS", []),
            ("table under a later H1", THESIS_WITH_DAT.replace(
                "# PART II — CROSS-CUTTING ANALYSIS\n\n", "").replace(
                    "## Decision Audit Trail\n\n",
                    "## Decision Audit Trail\n\nNo audit table.\n\n# Appendix\n\n"),
             "PROVISIONAL", ["'## Decision Audit Trail' table has no data rows"]),
            ("audit section after Part II ends", THESIS_WITH_DAT.replace(
                "## Decision Audit Trail\n\n", "# Appendix\n\n## Decision Audit Trail\n\n"),
             "PROVISIONAL", ["'## Decision Audit Trail' section not found"]),
            ("empty leading header cell", THESIS_WITH_DAT.replace(
                "| Decision Driver |", "|| Decision Driver |"),
             "PROVISIONAL", ["Decision Audit Trail header column 1"]),
            ("empty driver beside populated evidence", THESIS_WITH_DAT.replace(
                "| Solvency | net cash | equity funded | Bull | no near-term break |",
                "|| net cash | equity funded | Bull | no near-term break | 50 |"),
             "PROVISIONAL", ["blank 'Decision Driver' cell"]),
            ("empty trailing Why cell", THESIS_WITH_DAT.replace(
                "| Solvency | net cash | equity funded | Bull | no near-term break |",
                "| Solvency | net cash | equity funded | Bull ||"),
             "PROVISIONAL", ["blank 'Why?' cell"]),
            ("underscore emphasis in header", THESIS_WITH_DAT.replace(
                "| Decision Driver | Bull Evidence | Bear Evidence | Which Side Wins? | Why? |",
                "| _Decision_ Driver | Bull _Evidence_ | _Bear Evidence_ | Which Side _Wins_? | _Why_? |"),
             "PASS", []),
        ]
        for index, (name, thesis, verdict, diagnostics) in enumerate(cases):
            sandbox = os.path.join(tmp, f"case{index}", "sandbox")
            os.makedirs(sandbox, exist_ok=True)
            run_root = os.path.join(sandbox, "analyses", f"TEST_{PRE_CUTOFF_DATE}")
            write_fixture(run_root, thesis)
            output = run_block(block_path, run_root, sandbox)
            gates = [line for line in output.splitlines() if line.startswith("GATE:")]
            # The PASS summary also names Decision Audit Trail. Check the actual
            # verdict and the specific failure diagnostics, not a generic substring.
            if (len(gates) == 1 and gates[0].startswith(f"GATE: {verdict} — ")
                    and all(message in gates[0] for message in diagnostics)):
                print(f"  [ok] pre-cutoff folder, {name} -> {verdict}")
            else:
                bad += 1
                print(f"  [XX] pre-cutoff folder, {name}: expected {verdict} "
                      f"with {diagnostics!r}. Got:\n{output}")
        # Valuation-sidecar PRESENCE is keyed on fair-value LEVELS, not on scenario rows: a run whose
        # scenarios carry only probability/return has nothing to put in the sidecar (99: "no fair-value
        # levels -> may omit it"), while a run with price targets that skips the sidecar is the Hard-Rule
        # breach the gate exists to name.
        presence = [
            ("no sidecar, return-only scenarios", dict(sidecar=False, price_targets=False), "PASS", []),
            ("no sidecar, scenarios with price targets", dict(sidecar=False, price_targets=True),
             "PROVISIONAL", ["valuation/valuation_summary.json was not emitted, though this run produced 3"]),
            ("sidecar present, scenarios with price targets", dict(sidecar=True, price_targets=True), "PASS", []),
        ]
        for index, (name, kw, verdict, diagnostics) in enumerate(presence):
            sandbox = os.path.join(tmp, f"presence{index}", "sandbox")
            os.makedirs(sandbox, exist_ok=True)
            run_root = os.path.join(sandbox, "analyses", f"TEST_{PRE_CUTOFF_DATE}")
            write_fixture(run_root, THESIS_WITH_DAT, **kw)
            output = run_block(block_path, run_root, sandbox)
            gates = [line for line in output.splitlines() if line.startswith("GATE:")]
            if (len(gates) == 1 and gates[0].startswith(f"GATE: {verdict} — ")
                    and all(message in gates[0] for message in diagnostics)):
                print(f"  [ok] sidecar presence, {name} -> {verdict}")
            else:
                bad += 1
                print(f"  [XX] sidecar presence, {name}: expected {verdict} "
                      f"with {diagnostics!r}. Got:\n{output}")
        # BF wiring: the live block calls the basis checker on the run's sidecar and enforces on TODAY's
        # date against BF_ENFORCE_DATE — report-only (GATE-NOTE, no banner) before it, a violation after it.
        # The fixture's decision_date is pre-cutoff on purpose: an armed date must still bite on a rerun.
        bf_cases = [
            ("BF armed (date passed)", "2000-01-01", "PROVISIONAL",
             ["valuation_summary.json basis (BF): weighted cases mix earnings PERIODS"], None),
            ("BF not yet armed", "2999-12-31", "PASS", [], "GATE-NOTE: check BF (report-only until 2999-12-31"),
        ]
        for index, (name, date, verdict, diagnostics, note) in enumerate(bf_cases):
            sandbox = os.path.join(tmp, f"bf{index}", "sandbox")
            stub_dir = os.path.join(tmp, f"bf{index}", "stub")
            os.makedirs(sandbox, exist_ok=True)
            os.makedirs(stub_dir, exist_ok=True)
            with open(os.path.join(stub_dir, "valuation_basis_checks.py"), "w", encoding="utf-8") as f:
                f.write(BF_STUB.format(date=date))
            run_root = os.path.join(sandbox, "analyses", f"TEST_{PRE_CUTOFF_DATE}")
            write_fixture(run_root, THESIS_WITH_DAT)
            output = run_block(block_path, run_root, sandbox, extra_path=stub_dir)
            gates = [line for line in output.splitlines() if line.startswith("GATE:")]
            if (len(gates) == 1 and gates[0].startswith(f"GATE: {verdict} — ")
                    and all(message in gates[0] for message in diagnostics)
                    and (note is None or note in output)):
                print(f"  [ok] {name} -> {verdict}")
            else:
                bad += 1
                print(f"  [XX] {name}: expected {verdict} with {diagnostics!r} / note {note!r}. Got:\n{output}")
        # BY wiring: the gate reads both modules' own 01 reports and the sidecar. The landing date is moved back
        # so the wiring is proven before the date arrives; `eval.py selftest` pins the date itself.
        early = os.path.join(tmp, "step10b1_by.py")
        needle = "import headline_checks as hc\n"
        assert block.count(needle) == 1, "the hc import moved — update this test"
        with open(early, "w", encoding="utf-8") as f:
            f.write(block.replace(needle, needle + "hc.BY_DATE = '2026-01-01'\n"))
        for index, (name, solvency, verdict, diagnostic) in enumerate([
            ("strict net debt is the solvency module's broad figure", "9,861", "PROVISIONAL", "BROAD figure"),
            ("one strict net debt", "9,340", "PASS", ""),
        ]):
            sandbox = os.path.join(tmp, f"by{index}", "sandbox")
            os.makedirs(sandbox, exist_ok=True)
            run_root = os.path.join(sandbox, "analyses", f"TEST_{PRE_CUTOFF_DATE}")
            write_fixture(run_root, THESIS_WITH_DAT)
            path = os.path.join(run_root, "valuation", "valuation_summary.json")
            with open(path, encoding="utf-8") as f:
                sidecar = json.load(f)
            with open(path, "w", encoding="utf-8") as f:
                json.dump({**sidecar, "net_debt": 9340.0, "net_debt_basis": "strict"}, f)
            os.makedirs(os.path.join(run_root, "balance-sheet-survival"))
            with open(os.path.join(run_root, "balance-sheet-survival", "01_capital-structure-and-leverage.md"),
                      "w", encoding="utf-8") as f:
                f.write(f"| Metric | Value |\n|---|---:|\n| **Net debt (strict, §15)** | **{solvency}** |\n"
                        "| **Net debt (broad, incl. investments)** | **9,340** |\n")
            output = run_block(early, run_root, sandbox)
            gates = [line for line in output.splitlines() if line.startswith("GATE:")]
            ok = len(gates) == 1 and gates[0].startswith(f"GATE: {verdict} — ") and diagnostic in gates[0]
            bad += not ok
            print(f"  [{'ok' if ok else 'XX'}] check BY live, {name} -> {verdict}" + ("" if ok else f". Got:\n{output}"))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    if bad:
        print(f"LIVE-GATE AJ SELFTEST FAIL ({bad} case(s))")
        sys.exit(1)
    print("LIVE-GATE AJ SELFTEST PASS — missing, placeholder, malformed, and thin audit tables "
          "produce PROVISIONAL; a populated table produces PASS on a pre-AJ_DATE rerun folder")


if __name__ == "__main__":
    main()
