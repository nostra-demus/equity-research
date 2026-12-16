# Gap report — 2026-12-16: the engine has not published a full-run decision in 78 days

Routine: Investor Gap Finder in System. Outcome of this run: **no code changed — a gap report only.**
The hard-stop rules apply. The biggest gap is in the server's publication and final-audit seal path.
Fixing it means changing a fail-closed design the owner built on purpose, across `scripts/` and
`ui/server/`. This session also still cannot open a pull request (see "Still open" below).

## The finding (verified this run — it was unverified in the 2026-12-03 report)

The last full research run that produced a published `decision_record.json` is **BURL_2026-09-29**.
All four full runs since then stopped at publication. Each kept its finished module work and has a
`RUN_FAILURE.md` committed:

| Run | Stopped at | Reason recorded | Cause | Fixed on `main` today? |
| --- | --- | --- | --- | --- |
| `analyses/BURL_2026-10-02` | after business-model | `publication_failed` | "published commit identity does not match repository HEAD" | Unknown. Needs a live run to tell. |
| `analyses/GOOGL_2026-11-03` | master (all 7 modules done; Watchlist, 52/100) | `publication_refused` | `DATA-CATALOGUE: FAIL — uncatalogued data: expectations_gap_v3.json` | **Yes.** The catalogue now has `expectations_gap_v{version}.json`. Re-checked this run with `validate_data_catalogue.py --paths`: PASS. |
| `analyses/TTWO_2026-11-19` | master (all 7 modules done) | `publication_refused` | The rerun's write policy did not let it write `verification_report.json`, `pre_mortem.json`, `expectations_gap.json`, or the idea-admission files | Unknown. Needs a live run to tell. |
| `analyses/NXRT_2026-11-30` | master (all 7 modules done; all 3 audits finished) | `publication_refused` | Final-audit seal: the re-run pre-mortem moved from `Survives` at 53 to `Survives with haircut` at 48, and the one allowed reconciliation was already used | **No — this is the design.** `scripts/test_research_audit_outcome.py::test_reconciliation_is_idempotent_and_drift_is_bounded` requires this exact case to fail. |

## Why this outranks every check in the backlog

- **Decision quality is zero right now.** Every eval check (A … BR on `main`, plus BS–BX on the
  backlog branch) grades a decision that never gets published. The research is done and the
  verdict is thrown away at the final step.
- **The learning loop is starving.** `analyses/tracking/` was last refreshed 2026-08-22 and
  `analyses/performance/` 2026-09-19. Only AKAM decisions are coming due for review. Calibration
  needs a steady flow of resolved decisions, and the flow stopped on 2026-09-29.
- **The NXRT blocker repeats on its own.** The seal requires a second LLM pre-mortem to give exactly
  the same confidence as the first. A pre-mortem is a judgment that varies from run to run, so any
  run whose re-audit moves by even one point is refused for good. NXRT's re-audit was *more*
  cautious (53 → 48). The doctrine (§4: use the more conservative reading; §24: walking away is
  better than false confidence) would accept that result. The seal refuses it.

## Recommended fix (for the owner to decide — not done here)

Allow a **one-way tightening** at the final `--check` in `scripts/research_audit_outcome.py`.
If the last audit differs from the applied outcome *only in the cautious direction*, it can be
applied without another paid pass. Cautious means all of these hold:

- lower `post_review_confidence_score`;
- the same or a stricter decision cap;
- `survives` true → false, or unchanged;
- edge score the same or lower, and `is_exploitable` not changed from false to true.

In that case the bound audits are already the latest bytes. What changes is the decision fields and
the review block. The hash binding in `create_idea_projection_manifest.py` must therefore accept an
outcome-only rewrite that `outcome()` derives deterministically from those same audits. Any move in
the less-cautious direction still fails closed, as now. Changes needed:
`research_audit_outcome.py`, its test (flip the 35-confidence case to "tightened, sealable" and add
a looser-direction case that still fails), the manifest's audit-binding check, and the matching
paragraph of `.claude/commands/research/full.md` Step 10B. This is a change to an integrity guard,
so it needs the full adversarial review. That is why this run did not make it.

**Cheapest next data point:** relaunch one full run on today's `main`. That shows whether the BURL
and TTWO causes are still live, since neither can be tested from a cloud container.

## Still open from earlier reports

1. GitHub API calls for `ceekay-munshot/equity-research` still return 403 with "repository renamed
   or transferred". The repo is now `nostra-demus/equity-research`, so this routine **cannot open
   PRs**. Re-pointing the routine at the new name is still action #1.
2. `claude/tender-ramanujan-eau1gd` (checks BS–BX, consolidated 2026-12-15) still applies cleanly.
   No code under `scripts/`, `.claude/`, `frameworks/`, `ui/`, or `.github/` has landed on `main`
   since that branch's base. It still needs a PR.
3. Two AKAM 90-day decision reviews are due (2026-12-13, 2026-12-14): run
   `/research:review-decisions due`.

## What could still be wrong

- The BURL and TTWO causes may already be fixed by code merged between 2026-11-30 and 2026-12-10
  (for example #840). This container has shallow history and cannot run the cockpit, so it could
  not prove either way.
- A one-way tightening could hide an audit that is unstable and wrong in the cautious direction.
  The fix keeps the run PROVISIONAL whenever the evidence verdict is adverse, but the owner should
  decide whether a cautious-direction drift also needs a visible "audit unstable" note.
