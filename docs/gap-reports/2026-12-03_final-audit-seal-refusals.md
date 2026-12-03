# Gap report — 2026-12-03: no full-run decision has been published in 65 days

Routine: Investor Gap Finder. Outcome: **gap report only, no code change** (hard-stop rule: the fix
reverses a deliberately tested design choice and touches the Python gate, its TypeScript runtime mirror,
and the `full.md` 10B.3 procedure; it cannot be validated end to end from a cloud container).

## What the evidence shows

| Run | Stopped at | Reason (from the committed `RUN_FAILURE.md`) | Status of cause |
| --- | --- | --- | --- |
| BURL_2026-10-02 | after business-model | `publication_failed` | — |
| GOOGL_2026-11-03 | master | `DATA-CATALOGUE: FAIL — uncatalogued analyses/.../expectations_gap_v3.json` | Fixed by #820 (2026-11-15) |
| TTWO_2026-11-19 | master | audit trio could not be written (write policy); no `idea_admission.json` | Not confirmed fixed |
| NXRT_2026-11-30 | master | final-audit guard: latest pre-mortem moved `Survives` @53 → `Survives with haircut` @48 after the one allowed reconciliation was used | **Open — design-level** |

The last run with a `decision_record.json` is **BURL_2026-09-29**. Since then, no full run has produced a
decision. That means no new forecasts, no new calibration data, and no new ledger entries: the learning
loop (§19/§20) has had nothing new to learn from for two months.

## The open structural cause (NXRT)

`scripts/research_audit_outcome.py` (mirrored in `ui/server/src/research-audit-outcome.ts`) seals a run
only when the **re-run** read-only audit trio reproduces *exactly* the outcome that `--apply` wrote
(`assert_reconciled` compares `post_review_confidence_score`, `confidence_haircut`, `pre_mortem_verdict`,
… by strict equality). `--apply` almost always returns `changed` on first use (it inserts the review
block), so every run must pass a second, independent LLM pre-mortem that lands on the **identical**
integer confidence. A pre-mortem is a judgment audit; a 5-point re-roll (53 → 48) is ordinary
run-to-run variance, not new evidence. The test
`test_reconciliation_is_idempotent_and_drift_is_bounded` asserts that this drift must refuse
publication — so this is intended behaviour, and the owner must decide whether to change it.

## Recommended fix (needs owner decision — not implemented)

A **one-way ratchet** instead of exact equality, consistent with §4's conservative default:

1. If the post-apply re-audit is *equal or more conservative* on every axis (confidence ≤, rating cap
   rank ≤, `survives` not flipped to true, edge score ≤, exploitable not flipped to true), take the more
   conservative outcome, write it, and disclose both audits in the review block
   ("pre-mortem re-run 48 vs 53 — the lower is used").
2. Seal on a **deterministic** re-check of that write (hash-bound to the audits already on disk), not on a
   third LLM audit — so the loop terminates.
3. If the re-audit is *less* conservative (would raise confidence or the rating), keep the earlier, lower
   outcome; never upgrade on a re-roll.
4. Keep refusal only for the cases that are genuinely unresolvable: verification verdict worsening to
   Material/Failed, or direction change (long ↔ short).

Files that would change together: `scripts/research_audit_outcome.py`,
`ui/server/src/research-audit-outcome.ts`, `scripts/test_research_audit_outcome.py` (replace the
"drift refuses" assertion with ratchet tests), `.claude/commands/research/full.md` §10B.3 step 4, and
the manifest re-check in `scripts/create_idea_projection_manifest.py`.

## What could still be wrong

- TTWO's failure (audits not writable) may have a separate, still-open cause; its note predates no
  visible fix.
- NXRT's audit files live only on the doer Mac; this diagnosis rests on the committed `RUN_FAILURE.md`
  text, not on the v2/v3 JSON.

## Analyst / operator next actions

1. Owner: decide on the ratchet policy above; then a code PR can implement it in one change.
2. Operator (doer MacBook Pro, `~/nostra-prod`): inspect `analyses/NXRT_2026-11-30/pre_mortem_v2.json`
   vs `pre_mortem_v3.json` to confirm the drift is a re-roll, not new evidence.
3. Separately: 4 decision reviews are overdue (BG, HCG, NU ×2) — run `/research:review-decisions due`.
4. GitHub REST from cloud sessions fails with a "numeric-ID repository / renamed or transferred" error
   for `repos/ceekay-munshot/equity-research`, so this routine cannot open or check PRs. Pending
   gap-finder branches `claude/tender-ramanujan-aa8g3m` (check BQ) and `claude/tender-ramanujan-9qg255`
   (check BR) merge cleanly with each other.
