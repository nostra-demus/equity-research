# Gap report — 2026-12-13: the improvement loop is not landing

Routine: Investor Gap Finder in System. Outcome of this run: **hard stop, no code written** (stop rules: unclear/conflicted repo state; cannot verify current PR state).

## What was found

**1. The repository has moved, and this routine can no longer read or open pull requests.**
`https://github.com/ceekay-munshot/equity-research` answers `301 Moved Permanently` to
`nostra-demus/equity-research`. Git fetch still follows the redirect. Every GitHub API call from the
routine's session (list PRs, read reviews, read CI, create a PR) is refused, because the session's
GitHub access is scoped to the old name. So this run could not see whether earlier PRs are open,
closed, reviewed, or failing — and could not open one.

**2. Six earlier improvements from this routine are unmerged, and they collide with each other.**
Verified by diffing each branch head against `origin/main` @ `b51278b` (2026-12-13): none of the
changed files match main. `main`'s eval harness stops at check **BR**; six branches each claim the
next letter, **BS**, for a different check.

| Date | Branch | What it adds | Claims | Files that collide |
| --- | --- | --- | --- | --- |
| 12-03 | `claude/tender-ramanujan-wecwrw` | Gap report: no full-run decision published since 2026-09-29 (final-audit seal refusals) | — | none (doc only) |
| 12-05 | `claude/tender-ramanujan-ngptzc` | Thesis status must adjudicate its own falsified forecasts | BS | `scripts/eval.py` |
| 12-06 | `claude/tender-ramanujan-sm26nh` | A document-settled forecast's window must cover the filing deadline | BS | `scripts/eval.py`, `full.md` |
| 12-07 | `claude/tender-ramanujan-r3tbgr` | Stack of the two above (BS + BT) | BS, BT | supersedes `ngptzc` + `sm26nh` |
| 12-09 | `claude/tender-ramanujan-8s142m` | §15 "aggregates travel with their build" (RF-OBS-002) | BS | `scripts/eval.py`, `scripts/rating_caps.py`, `full.md` |
| 12-10 | `claude/tender-ramanujan-y69z4d` | §27 interim reporting-basis reconciliation | BS | `scripts/eval.py`, `scripts/rating_caps.py`, `full.md` |
| 12-11 | `claude/tender-ramanujan-51zf45` | §3 claim-fidelity sweep presence gate | BS | `scripts/eval.py`, `full.md` |
| 12-12 | `claude/tender-ramanujan-rnsl13` | Unpaired §21 banned adjectives graded | BS | `scripts/eval.py` |

Each run branched from that day's `main`, saw BR as the last check, and took BS. Merging any one
makes the other five conflict on `scripts/eval.py` and on the check letter.

**3. The 12-03 finding is still open.** That report said no full-run decision had been published
since 2026-09-29 because the final-audit seal refuses. Not re-verified in this run. If it still
holds, new validators are being added to a pipeline that is not publishing decisions — the publishing
block outranks any further check.

## Why this is the highest-leverage gap

A check that is not on `main` protects no research run. Eight days of work on evidence, math, and
calibration rules currently changes nothing the engine does. A seventh BS branch today would add
one more conflict and zero protection. The scarce resource is merge throughput, not ideas.

## What could be wrong here

- PR state is **not proven from available data**. Some of these branches may have PRs that were
  closed on purpose or have review findings; this run could not read them.
- Other code PRs ARE merging: `main` took #840–#847 between 2026-12-09 and 2026-12-12, and the last
  routine branch to reach `main` was `claude/tender-ramanujan-9qg255` on 2026-12-03. So the merge
  path works. Inference, not from PR data: the routine's branches since then most likely never got a
  PR at all, because PR creation is refused under the old repo name — they were pushed and left.

## Action for the owner (ranked)

1. Re-point this routine at `nostra-demus/equity-research`,
   so sessions can read and open PRs again.
2. Decide the backlog: merge or close `r3tbgr` first (it already stacks two), then have one run
   rebase the remaining four onto it with letters BU–BX. One consolidated PR is cheaper to review
   than five conflicting ones.
3. Confirm whether the final-audit seal refusal from the 12-03 report is fixed.
4. Until 1–2 are done, pause this routine or switch it to "finish the backlog" — otherwise it adds
   one more colliding branch per day.

## Suggested next improvement (once the backlog lands)

Reserve check letters at PR-open time (or key checks by slug, not letter) so parallel improvement
branches stop colliding on the same identifier.
