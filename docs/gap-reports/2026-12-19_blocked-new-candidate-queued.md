# Gap report — 2026-12-19: still blocked; one new candidate queued (convertible double count)

Routine: Investor Gap Finder in System. Outcome: **no new code.** Hard-stop rules still apply (step 2:
finish the unfinished BS–BX stack first; step 9/10: this session still cannot open a pull request).

## Checked this run

| Item | Result |
| --- | --- |
| GitHub API for `ceekay-munshot/equity-research` | Still refused ("repository renamed or transferred"). `git push` works; PR creation does not. |
| Code landed on `main` since 2026-12-18 | None. Only research-data commits ("Publish news idea lifecycle"). |
| Backlog stack `claude/tender-ramanujan-eau1gd` (checks BS–BX) | Unchanged, still unopened. |
| AKAM 90-day decision reviews (due 2026-12-13 / 2026-12-14) | Still not filed. |

## New candidate for the next unblocked run (not built)

**Gap: a convertible can be counted twice in the EV → equity bridge — as debt and as diluted shares.**

- *Evidence it is real:* `analyses/AKAM_2026-09-14/verification_report.json` logged a −15 math break.
  The DCF and reverse-DCF bridge deducted the full convertible-note principal as debt. It also divided
  by the GAAP diluted count, which already included 5.353m convertible-note shares, and ignored the
  disclosed note-hedge offset. The reverse solve also mixed a 143.700m share count for market cap with a
  153.686m count for per-share value. The fix happened only through a hand-built rerun
  (`AKAM_2026-09-15`, 148.333m "economic working diluted shares", principal kept as debt).
- *Why the existing rules miss it:* `valuation/MODULE_RULES.md` → Fully Diluted Equity Rules says
  "if-converted when in-the-money; otherwise debt", and its fallback is the diluted weighted-average
  count. But that count already holds the convertible's shares (US GAAP since ASU 2020-06; IAS 33 /
  Ind AS 33 whenever dilutive), whatever the note's moneyness. Following the fallback while keeping the
  principal in debt is the double count. No rule says "once, never both", and no check tests it.
  Verify-evidence Section B (`.claude/commands/research/verify-evidence.md`) checks that the EV bridge
  sums correctly. It does not check whether one claim was counted twice.
- *Proposed fix (one concern, about 5 files):* (1) add rule 4 to the Fully Diluted Equity Rules:
  each convertible / exchangeable / FCCB / CCD / CCPS sits on exactly one side of the bridge, the
  fallback trap is named, and a disclosed hedge or capped call is either used or explicitly set aside;
  (2) add a per-instrument treatment table to `valuation/01_price-and-capital-structure.md` §2;
  (3) add an optional `convertibles[]` array to `frameworks/valuation_summary.schema.json`
  (`principal_in_net_debt`, `shares_in_count`, `if_converted_shares`, `source`);
  (4) in check AP (`scripts/valuation_summary_checks.py`), reject an instrument declared on both sides
  or on neither, with selftest cases. Leave it soft when the field is absent, so no committed sidecar
  breaks; (5) add a "dilutive claim counted once" bullet to verify-evidence Section B.
- *Caveat:* AKAM's runs emitted no `valuation_summary.json`, so the mechanical half would only catch
  runs that emit the sidecar. The prompt-rule half and the verify-evidence half carry most of the value.

## Owner actions (unchanged from 2026-12-18, ranked)

1. Point this routine at the repository's new name so it can open PRs.
2. Open one PR from `claude/tender-ramanujan-eau1gd`; close the source branches it replaces.
3. Decide on the `scripts/research_audit_outcome.py` one-way-tightening fix (2026-12-16 report).
4. Run `/research:review-decisions due` for the two overdue AKAM 90-day reviews.

Later runs should stay silent until one of these changes. The convertible candidate above is next in the
queue once PRs can be opened again.
