# Run Failure

- ticker: NXRT
- orchestrator: chained full run (server)
- status: FAILED — stopped mid-run before the final thesis
- stopped_at: master
- reason: publication_refused
- stopped_at_utc: 2026-11-30T22:34:13.731Z

## Modules completed

- balance-sheet-survival
- business-model
- catalyst
- competitive-intel
- earnings
- management-governance
- valuation

## Error (last 2000 chars of the engine stderr, secrets redacted)

```
Provider final message:
Blocked by the canonical final-audit guard; the run was not published.

- Latest pre-mortem changed from `Survives` at 53 confidence to `Survives with haircut` at 48.
- The single allowed reconciliation was already consumed, so another audit/apply loop is forbidden.
- All three audit children completed and are terminal: [verification v3](/Users/admin/nostra-prod/analyses/NXRT_2026-11-30/verification_report_v3.json), [pre-mortem v3](/Users/admin/nostra-prod/analyses/NXRT_2026-11-30/pre_mortem_v3.json), and [expectations-gap v3](/Users/admin/nostra-prod/analyses/NXRT_2026-11-30/expectations_gap_v3.json).
- `memo.md`, `audit_dossier.md`, idea admission, and publication remain incomplete.
- No commit or `PUBLICATION_QUEUED` intent was created. The run remains preserved and resumable only through an authorized recovery or a new dated run.

The bounded final audit attempt ended without a valid final seal. Completed research is preserved; resolve the audit mismatch before a manual continuation.

Automatic resume is off for this run: the supervisor refused the publication for a reason that running it again cannot change. Fix the cause shown above, then resume it manually.
```

## Resume

This run broke before the master synthesis. The machine reason (and any plan-reset time) is in the `.interrupted` marker. Re-run to continue — a same-day relaunch resumes from the finished modules; an older run is re-run fresh. This note is auto-removed if the run later completes.
