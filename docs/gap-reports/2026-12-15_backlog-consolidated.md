# Gap report — 2026-12-15: the unmerged improvement backlog, consolidated into one branch

Routine: Investor Gap Finder in System. Outcome of this run: **no new check written.** The
highest-leverage action was to finish the existing backlog (routine step 2: "finish or harden an
unfinished feature instead of starting a new idea"), as the 2026-12-13 report recommended.

## What exists today

`main` grades checks up to **BR**. Six routine branches (2026-12-05 → 2026-12-12) each added the
next check and all called it **BS**. None reached `main`. None had a pull request, because GitHub
API calls under `ceekay-munshot/equity-research` are refused: the repository now answers
`301 Moved Permanently` → `nostra-demus/equity-research` (re-checked this run; still true).
Merging any one branch made the rest conflict on `scripts/eval.py` and on the letter.

## What this run did

Rebuilt the backlog as one linear stack on today's `main`, giving each check its own letter:

| New letter | What the check enforces | Doctrine | Source branch |
| --- | --- | --- | --- |
| BS | An on-track / confirmed `thesis_status` must address its own falsified forecasts | §3, §19 | `claude/tender-ramanujan-r3tbgr` (= `ngptzc`) |
| BT | A forecast settled by a company document must keep its window open until that document's filing deadline | §19, §27 | `claude/tender-ramanujan-r3tbgr` (= `sm26nh`) |
| BU | The off-balance-sheet gross contingent-exposure total must show its parts, they must add up, and a mixed basis must be named (`RF-OBS-002`) | §15 | `claude/tender-ramanujan-8s142m` |
| BV | A vendor's standalone-quarter consensus must be restated onto the basis the company files (stub + standalone = bar) before it is used as a beat/miss bar (`RF-EARN-003`) | §27 | `claude/tender-ramanujan-y69z4d` |
| BW | verify-evidence must leave a `fidelity_checks[]` array — the §3 claim-fidelity sweep cannot be silently skipped | §3 | `claude/tender-ramanujan-51zf45` |
| BX | §21 banned adjectives ("cheap", "robust", …) with no number in the same sentence are graded | §21 | `claude/tender-ramanujan-rnsl13` |

Renaming was mechanical: constants (`BU_DATE`), functions (`eval_bu_…`), result labels, selftest
case lists, and the prose in `full.md` / `MODULE_RULES.md` that names each check. Landing dates were
left as the original branches set them (2026-12-05 … 2026-12-12). No committed run is dated on or
after 2026-12-09, so none is affected by keeping them.

### Defects found and fixed while consolidating

The source branches had never been through CI, and two of them were red on their own:

- `r3tbgr` (check BT) broke `scripts/test_live_gate_ao.py`. The test's "good forecast" fixture had
  no `settles_on.filing_deadline`, which BT now requires. Fixture updated.
- `51zf45` (check BW) broke `scripts/test_live_gate_az.py`. Three fixtures that should PASS had no
  `fidelity_checks[]`, which BW now requires. Fixtures updated, and a new case shows BW makes a
  report that leaves the array out PROVISIONAL.
- Merging the selftests by hand also left two `bscases` lists in `eval.py`: the second replaced the
  first in the selftest summary line. They are now `bscases` and `bucases`, and BV/BW/BX are counted
  in the summary too.

## Validation (this container, against `origin/main`)

- `python3 scripts/eval.py selftest` — PASS; BS, BT, BU (15), BV (11), BW (11), BX (13) cases all run.
- `python3 scripts/eval_code_gate.py --base origin/main` — PASS, no new failures (2 inherited from
  base: `V_2026-09-23` provisional fixture, `S` haircut propagation).
- Every `scripts/test_*.py` step in `.github/workflows/ci.yml` — PASS, including
  `test_finish_gate_parity.py` (every new detector is wired into both the retrospective grader and
  the live `/research:full` Step 10B.1 gate).
- Not run here: the UI and memory CI jobs. This change touches neither `ui/` nor the memory layer.

## What could still be wrong

- **Not reviewed by anyone yet.** Each check carries its original author's reasoning. This run
  checked that they apply, compile and pass together. It did not re-argue each rule on its merits.
- BX is advisory on old runs. It already flags unpaired "cheap" / "expensive" in committed UBER and
  V memos. That is expected, but confirm you want it to grade going forward.
- Merging this may still need a rebase if `main` touches `scripts/eval.py` before it lands.

## Action for the owner (ranked)

1. Point this routine at `nostra-demus/equity-research` so its sessions can open PRs again. Until
   then, every run pushes a branch nobody reviews.
2. Open one PR from `claude/tender-ramanujan-eau1gd`. Then close the six source branches it
   replaces (`ngptzc`, `sm26nh`, `r3tbgr`, `8s142m`, `y69z4d`, `51zf45`, `rnsl13`) without merging.
3. The 2026-12-03 finding (no full-run decision published since 2026-09-29 because the final-audit
   seal refuses) is still unverified. If it holds, it outranks every check in this stack.

## Suggested next improvement

Key eval checks by slug, not by the next free letter, so branches built in parallel cannot collide
on the same ID. This collision is what stalled the backlog in the first place.
