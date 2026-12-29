# Contributing

How we keep many people (and AI agents) shipping features into `main` without repeatable conflicts, and with production-level safety. This is the **workflow** manual. `CLAUDE.md` / `AGENTS.md` are the *research* doctrine and deliberately **not** a workflow manual — engineering conventions live here.

## The flow (same for everyone, human or agent)

1. Branch off `main`, make the change, open a PR.
2. CI runs automatically (typecheck + tests), and the standing bot reviewers (CodeQL, Gemini, Codex, Copilot) review it. The engine also runs its own multi-lens adversarial pass. Get it green, and triage every review finding — fix the real ones, record a reasoned won't-fix for the rest.
3. Stop with an open, green, reviewed PR and report: `PR ready for the scheduled merge routine; not merged or manually deployed`.
4. The owner's separately configured scheduled merge routine runs once or twice per day. It may merge only a current branch whose five required PR jobs are green, whose automated reviews have completed, and whose material findings and review threads are resolved. It uses the protected PR path and has no bypass. That merge is the release decision: after the exact resulting `main` push passes the same five jobs, the production watcher deploys it automatically under its one-shot local receipt. Direct/manual production operations remain separately authorized.

PR CI and adversarial review prove that a PR is ready; only the narrow scheduled merge routine may act on that ready state (CLAUDE.md/AGENTS.md §28). Interactive coding and review sessions do not merge. After the protected merge, a separate push workflow re-tests the exact merge result; only its five-job success may authorize automatic deployment. Retaining the multiple independent views makes the recommendation stronger, but never replaces either gate.

You never hand-rebase for the normal case, and you never need to know whether your change is "big" or "small" — every PR takes the identical path.

**What "current" means.** A branch is current when it has every *code* change on `main`. The check `main — branch has the latest code` says so on each pull request (`scripts/ops/main-code-current.py`). Research data the engine publishes to `main` (`analyses/**`, `screener/**`, `commodity/**`, `watchlist/**`) never makes a branch stale and never restarts its checks. When the check is red, update the branch from `main`; that re-runs CI, and the check is answered again when CI ends.

## The engine's PR agent prepares the whole PR, then stops

The engine's PR agent owns preparation and review of a code PR end to end. It is authorized to:

- **update an out-of-date branch itself** — rebase or merge the latest `main` in, no "Update branch" click needed;
- **resolve merge conflicts itself** — take the correct side, re-run the full local check suite (typecheck + tests + build + eval), and push;
- **run the multi-view adversarial review** — the bot reviewers above plus its own multi-agent lenses — and **triage every finding**: fix the real ones, reply with a reasoned won't-fix for the rest;
- **keep updating the same PR** until CI is green and the review is clean.

It is not authorized to merge, deploy, or issue a manual deployment receipt. The PR remains open for the owner's scheduled merge routine. "Continue", "go ahead", "fix it", "done?", an implementation request, and an earlier request to open a PR do not let an interactive agent merge. The scheduled routine may merge only through the protected five-check/review gate described above. Once it does, the exact all-green `main` push may deploy automatically without an agent taking a production action. Manual deployment/bootstrap, restart, configuration changes, and run launch/retry/resume/cancel still require explicit authorization for that exact action. Without it, production access is read-only.

## Permanent production-engineering standard (Claude, Codex, humans)

This section is normative for every code change, regardless of which model, tool, or person performs the
work. A provider change is never permission to change product behavior, weaken safety, or use a different
definition of done.

### Protect authority and environment boundaries

- The default delivery target is an open pull request, not `main` and not production. A coding task includes
  local or staging implementation, tests, CI, reviewer triage, and updates to the same PR. It does not include
  merge or deployment.
- Merge is the protected release boundary: only the owner's separately configured scheduled routine may merge,
  and only after the current PR passes the five required jobs and completed automated review without unresolved
  material findings. The automatic watcher may cross the deployment boundary only after re-proving the exact
  merge result through the same five required `main` push jobs. Manual/bootstrap deployment and every other
  production action remain separate exact authorizations. Interactive agents never impersonate the merge routine.
- Test in an isolated worktree and local or staging environments. Production may be inspected read-only for
  diagnosis. Do not deploy, restart services, change flags/configuration, or launch, retry, resume, cancel, or
  mutate a production run without exact authorization. Ongoing runs belong to their operators.

### Start from the product invariant and trace the whole path

- Write the user-visible outcome and the small set of genuinely allowed differences before choosing an
  implementation. Preserve the outcome across every provider, entry point, device, run kind, retry, resume,
  and terminal state.
- Trace the complete path before editing: browser state → API admission → supervisor/runtime → durable state
  and artifacts → Activity/history → deploy and recovery. Inspect and reuse the existing shared path. A fix
  at only the visible symptom is incomplete when the same defect can survive elsewhere in the path.
- Put variants behind adapters and shared state machines. Do not build parallel Claude/Codex screens,
  provider-only launch logic, ticker/module allowlists, or duplicated prompt/config truth. A newly discovered
  module, swarm, provider, or entry point must inherit the invariant without central rewiring.

### Close the failure class, not one incident

- Reproduce the failure with concrete evidence; identify the lowest shared cause; inspect sibling call sites
  for the same failure class; then add a regression that fails before the repair and passes after it.
- Ban tomorrow's shortcuts: no manual production edit as the final fix, silent fallback, silent model
  substitution, automatic paid retry, permission broadening, unrestricted sandbox, hidden feature flag,
  hard-coded subject/provider exception, fabricated success, or retry loop that merely hides the cause.
- Preserve truth under failure and concurrency. Freeze admitted identity, use one authoritative lifecycle,
  keep append-safe provenance, preserve completed artifacts, and make background work yield at a safe
  boundary to higher-priority reviewed deployment. Cancellation or yielding must await settlement so a
  second writer never overlaps abandoned work.
- Fail closed before authentication, spend, publication, or another irreversible boundary. After admission,
  fail visibly and recoverably: no hidden run, permanent spinner, ambiguous retry, false zero usage, or loss
  of completed work. Never launch a paid canary or second attempt without explicit authorization.

### Prove the state machine, including failure and recovery

- Test the invariant as a matrix, not one happy path: all providers, entry points, run kinds, malformed or
  stale preflight, offline/auth/quota failure, cancellation, resume, mixed-provider continuation, process
  restart, concurrent writer/deploy intent, and required terminal artifacts where applicable.
- Prefer deterministic tests and read-only production diagnostics before any paid canary. Every guard must
  fail loudly if its target disappears; a test that silently scans zero files proves nothing.
- Treat the deployed filesystem and service topology as part of the contract. Provider launch-boundary
  tests must reproduce sanctioned production indirections (including the configured external `data/`
  projection), reject every undeclared or swapped link, and prove the same fixture through every provider.
  A security hardening that passes only against a simplified checkout is not release-ready.
- Run the focused regression, typecheck/build, the complete affected suite, doctrine/instruction-budget
  gates, CI, security analysis, and automated adversarial review. Triage every finding. Never waive a real
  finding merely to declare the PR ready.

### "Done" is scoped to the authority granted

A code task is complete when the open PR is green, reviewed, tested on local or staging, and reported as
`PR ready for the scheduled merge routine; not merged or manually deployed`. Merge and deployment are later,
protected stages; the scheduled merge delegates only the exact all-green automatic release described below,
not any manual production action. If the user explicitly authorizes a production-affecting change, that later task
is complete only after all applicable evidence exists:

1. the scheduled routine merged the exact ready PR through the protected path (and the user separately authorized any manual production action);
2. the protected PR/merge-queue path is green and every review thread is resolved;
3. the merged commit is proven to be an ancestor of the production checkout (exact `HEAD` is not required
   when legitimate data-only commits have advanced it);
4. the deployer reports its explicit healthy/DONE gate and no pending writer intent remains;
5. live read-only health and contract endpoints show the intended state, with no unauthorized run, retry,
   spend, or unrelated mutation; and
6. the user-facing recovery path is actionable. If any proof is missing, report "merged, deployment pending"
   or the exact blocker — never "all done."

### A merge deploys only after exact five-job push CI

The production watcher may fetch `origin/main` and may fast-forward autonomous research-data-only deltas.
It must not fast-forward, build, restart, reconcile services, or pause provider admissions for a code,
prompt, workflow, doctrine, or ops delta until `scripts/ops/deploy-authorization.py` independently verifies a
completed successful `push` workflow for `main` and all five exact jobs: `ui-server`, `eval-contracts`,
`tools-tests`, `ui-web`, and `edge`. It then issues a short-lived one-shot local receipt binding that workflow
run, its head SHA, and a deterministic digest of every non-data Git object. Later data-only commits may trail
that SHA without invalidating it; any later non-data byte requires its own exact push workflow. The deployer
rechecks the receipt after fetching and while holding the repository mutation lock, appends the outcome to an
owner-only hash-chained audit ledger, and consumes the receipt only after the healthy deployed marker reaches
the verified target. It never trusts a PR badge, an earlier workflow, or one aggregate status.

Autonomous data publication has the same boundary. `scripts/commit-run.sh` may publish a synthetic merge to
remote `main`, but it must never rebase, merge, reset, or check out newer remote code into the production
worktree. Pure data pushes are excluded from release CI and must not cancel a code workflow, publish update
intent, rebuild, restart, or pause admissions.

Excluded from release CI does not mean unchecked. `.github/workflows/research-check.yml` runs
`scripts/eval.py` over the runs a research push added or changed — and over the whole corpus nightly — then
opens one issue per failing run, closed again when that run passes. It is a separate workflow on purpose: it
must never cancel a code workflow, and `ci.yml` carries only the five release jobs
`scripts/ops/deploy-authorization.py` verifies, plus the helper jobs two of them spread their work over (each
release job is green only when all of its helpers are; `scripts/ops/test-deploy-push-ci.py` checks that). It never runs on a pull request, so a research failure is
reported to whoever owns the research instead of being charged to the next code change.

The code lane follows the same rule. The `eval-contracts` job runs the harness through
`scripts/eval_code_gate.py`, which evaluates both the change and the exact base it merges onto and fails only on
failures the change introduces — a run it breaks, a check that newly fails, a failing run it adds, or a suite
contract it breaks. A run already failing on the base is printed as a warning and left to its research-check
issue. With no usable base (none, not a commit, or the base's harness crashed) the gate is strict: every failure
gates, exactly as the bare `python3 scripts/eval.py all` did.

The manual receipt command is break-glass/bootstrap only and requires separate explicit production authority:

```sh
~/.nostra-ops/deploy-authorization.py authorize \
  --repo "$HOME/nostra-prod" \
  --state-dir "$HOME/.nostra-ops/deploy-authorizations" \
  --commit <FULL_MERGE_SHA> \
  --authorization-reference "PR #<NUMBER>: explicit production deployment approval" \
  --authorized-by "<OWNER_LOGIN>"
```

The one-time bootstrap was completed on 2026-09-02: both live and standby watchers now carry the exact-push-CI
authorization helper. Do not issue manual receipts for routine releases. Every protected scheduled-routine
merge follows the automatic exact-push-CI path; the manual command above remains break-glass only.

### Make each material lesson durable

Close a material incident in the same reviewed change by updating the canonical contract and a regression
guard. Chat history, operator memory, screenshots, and a one-time verification are evidence, not permanent
memory. Permanent memory is the smallest authoritative repository rule plus an executable check that makes
future drift fail before release. Record external limits honestly: software cannot promise that a provider,
network, subscription, or machine will never fail; it must make those failures bounded, visible,
non-destructive, and recoverable through the same product path.

## Why this prevents the conflicts we kept hitting

- **Current branches prevent "someone merged before me".** The required `main — branch has the latest code` check turns a PR red as soon as other code lands on `main`, so it must update and re-test before it can merge.
- **CI re-runs on the current branch state.** A PR cannot merge until it is green against the *code* now on `main`, even if it was green when opened. `main` stays green. The push workflow then tests the exact merge result, including the newest research data, before anything deploys.
- **Research data does not restart checks.** The engine publishes to `main` every few minutes. GitHub's own "branches must be up to date" rule counts those pushes, so a finished PR went stale before its checks ended and could lose that race for an hour.
- **No shared append-only single-line lists.** Those are "merge magnets" — any two people editing them collide. We auto-discover instead. (The `ui/server` test list used to be one hand-maintained line; it's now `test/run-all.mjs`, which globs `test/*.test.ts`. Adding a test is a new file — zero edits to `package.json`, so it can never conflict.)
- **Zero-touch boundaries (CLAUDE.md/AGENTS.md §26).** Adding a module/sub-agent edits no shared engine file. Extend that everywhere: prefer auto-discovery and per-file fragments over central registries/manifests/index files.
- **Don't commit generated/derived files** (build snapshots, lockfile churn from unrelated installs). They conflict for no reason; regenerate them in CI or `.gitignore` them.

The one thing to reconcile with real judgment: two changes to the **same logic**. CI will *catch* it (the second PR turns stale and must pass against the updated `main`) — that's correct. The engine's PR agent then reconciles it deliberately (take the correct side, re-run the full check suite), never a silent blend. Keep it rare with good file boundaries.

## Adding a test

Drop a `something.test.ts` file in `ui/server/test/`. That's it — `npm test` (→ `node test/run-all.mjs`) discovers and runs it; CI picks it up automatically.

**A test never runs the real data committer.** On the operator's machine `scripts/commit-run.sh` holds the `main` ruleset's bypass identity, and unit tests that reached a default committer without a seam have committed fixture data on the author's branch and published it to `main` (`Run failure note: ZZFINL …`, twice). The class is closed in the tooling, not by care:

- The server names the helper in exactly one place, `ui/server/src/commit-run.ts`. Every spawn site resolves it through `commitRunScriptFor(repoRoot)`, which refuses inside a test process — recognised from `ENGINE_TEST_RUN=1` (exported by `run-all.mjs`) or from a `*.test.ts` entry point, so a single file run with `npx tsx` is covered too. Only a sandbox repository under `os.tmpdir()` is allowed. A helper that reaches the committer on its own (`scripts/ops/calibrate-local.sh`) is gated by `assertCommitRunAllowed()` before it writes anything.
- The refusal is loud, never a silent skip: it throws, forces that process to exit non-zero (several callers are best-effort and swallow errors), and appends to the runner's violation ledger, which fails the suite even when the refusal happened in a grandchild.
- `commit-run.sh` itself exits `6` under `ENGINE_TEST_RUN=1` before any git discovery — the backstop for shell and Python callers the server never sees. A hermetic test of the script against a sandbox repository drops the variable for that one child (`scripts/test_commit_run.py` does).

So a test that finalizes a broken run or reviews a call installs the seam that exists for it (`__setFailureNoteCommitter`, `__setSupervisorCommitter`, `__setPostReviewCalibration`). Code with no seam — the Ideas publisher, the watchlist and module-checkpoint routes — is pointed at a sandbox repository under `os.tmpdir()` holding a **stub** helper, as `ideas-publisher.test.ts` does; injecting a fake `command` is not enough on its own, because the repo root is what the guard checks. The real helper refuses under `ENGINE_TEST_RUN=1` even inside a sandbox, so a test that deliberately drives it end to end removes the variable for that one child. `ENGINE_NO_PUSH=1` is not a substitute: it stops the push but still commits on your branch. One limit: a test file run directly that imports no server code and spawns a non-test entry point is covered only by the suite runner, so `npm test` and CI are the authoritative run. `test/test-publication-guard.test.ts` holds all of this in place.

## One-time GitHub setup (repo admin)

These are the enforcement layer — they bind every contributor. Do them once in **Settings**:

1. **Let CI run once** so all five exact check names below exist to be selected.
2. **Settings → Branches → Add branch ruleset (or protect `main`)**:
   - Require a pull request before merging. Automated reviewers are evidence the scheduled routine must inspect; no human approval is required for the configured routine.
   - **Require status checks to pass** → add all five exact jobs: **`ui/server — typecheck + tests`**, **`eval — decision-record contracts + framework anchors`**, **`tools — deterministic extractor + CIQ facts tests`**, **`ui/web — typecheck + tests + build`**, and **`edge — offline-gate uptime-monitor unit tests`** — and the status **`main — branch has the latest code`**, which `.github/workflows/main-code-current.yml` posts.
   - Leave **Require branches to be up to date before merging** off. The status above does that job for code; GitHub's rule also counts every research push, so it restarts finished checks. The one gap: the status turns red a moment after code lands, so two code merges within about a minute of each other can both go through. The push run on `main` still has to pass before anything deploys. When the check itself cannot get an answer it blocks the pull request and asks again for a few minutes; if it still shows an error after that, re-run the branch's CI. If the status is ever removed from the list, turn this rule back on in the same edit.
   - **Require linear history** (optional, keeps `main` clean).
   - Neither the coding identity nor the repository-owner role may bypass the code ruleset. If cockpit research **data** publication needs a bypass identity for `commit-run.sh`, use the separate engine GitHub App and never reuse it as code-merge authority (§28).

   > **The engine identity (no extra paid seat).** A **GitHub App** with `Contents: write` is the required choice — a GitHub App does not consume a member seat, and it gates every human (including the owner) for code. Do **not** instead grant code-ruleset bypass to the human account the engine already pushes as: that leaves that one human ungated for code, which the no-bypass rule directly above forbids — the App path is what keeps the owner gated. The engine still cannot push *code* either way — `commit-run.sh` stages only data paths (§28).
   >
   > **Step-by-step runbook:** [`scripts/ops/GH_APP_ENGINE_IDENTITY.md`](scripts/ops/GH_APP_ENGINE_IDENTITY.md) — create + install the App, wire the Mac with `scripts/ops/setup-gh-app.sh`, and flip the ruleset bypass (Admin role → App) in two zero-downtime steps. Tooling: `gh-app-token.sh` mints a short-lived installation token; `gh-app-credential.sh` is the git credential helper `commit-run.sh` uses for engine pushes only.
3. Do not turn on GitHub's merge queue while the engine publishes data straight to `main`: every direct push rebuilds the whole queue, which is the same restart problem again.
4. **Settings → Code security and analysis** — enable for production-level safety:
   - **Dependabot alerts** + **Dependabot security updates**.
   - **CodeQL** — static security analysis on every PR and code push, and weekly in full, run by `.github/workflows/codeql.yml`. Keep GitHub's own CodeQL **default setup** off: it cannot skip research pushes, and GitHub rejects the workflow's results while it is on.
   - **Secret scanning** + **Push protection**.
5. Keep **`.github/CODEOWNERS`** to route the right review. Do not claim human Code Owner approval is required unless the active ruleset actually enforces it.

## Conventions checklist (humans and agents)

- Branch off latest `main`; open a PR; update a branch the latest-code check marks stale and let CI re-test it.
- Keep CI short. Every change waits for it: put an independent slow step in the background (see the note above `jobs:` in `ci.yml`), and make a test wait on an event or a zero delay, never on a real pause.
- No hand-maintained shared lists — auto-discover (tests, modules, routes).
- Don't commit generated artifacts or unrelated lockfile churn.
- Keep a PR to one concern; don't bundle a research run or data into a code PR.
- If you must touch a core shared file, expect a real reconcile — coordinate, don't race two big rewrites of the same file.

## Not yet set up (good follow-ups)

- **Lint**: no ESLint config exists yet; CI does typecheck + tests. Add ESLint + a `lint` CI step when ready.
- **Make `npm audit` a required (blocking) check** once the tree is clean (it's informational today).
