# Provider-Transparent Cockpit Contract

Contract version: `provider-transparent-ux/4`

This is the permanent product contract for every tracked cockpit run. Claude and Codex are execution
adapters behind one research product. Which provider runs changes the execution profile; it does not
select a different workflow. The app chooses the provider and the model itself (see **Automatic selection**);
no screen asks a person to pick one.

## One state machine

Every provider follows the same user-visible sequence:

1. Select the work. The app selects the provider and the model by the one rule under **Automatic selection**.
2. Freeze the subject, swarm, provider, model, reasoning level, catalogue generation, and profile key.
3. Price/preflight that exact selection.
4. Show the same confirmation for the same run kind. Every true full run requires the user to type the
   frozen subject, regardless of provider or entry point.
5. Submit one request carrying the frozen selection and compare-and-swap receipt.
6. On admission, open Activity immediately and show provider/profile on the run.
7. Stream the same normalized lifecycle: setup, agent progress, synthesis, publication, and terminal state.
8. Offer the same cancellation, interruption, and resume controls. A provider change on manual resume is
   shown before the person confirms and recorded as mixed-provider provenance.
9. Validate and expose the same required artifacts. Filesystem artifacts, not provider prose, are completion
   truth.

The parent must join its dispatched specialists before advancing a layer or ending the session. A native
background-task acknowledgement or a final progress update cannot complete a module. Tracked Claude pins
the documented foreground-task runtime policy; all providers retain the same output and publication gates
if a parent nevertheless exits early. This does not widen tools, network access, or paid retry authority.

## Unattended Full and Continue

A Full or Continue request has one data-readiness admission for the whole logical chain. The supervisor runs
that assessment once before the first paid child, binds the result, exact run root, complete input inventory,
and immutable extraction-generation digest to the chain, and every module reuses it. A child module may
re-invoke the canonical extractor only to verify and reuse that frozen generation; it may never traverse the
live Drive pool again, rebuild the extracts, reopen admission, or pause later work for another data decision.
Parallel children share one single-flight assessment and, when the pool is actually empty, one visible
decision owner; refresh or reconnect must not reveal hidden sibling gates.

Hash validity alone does not prove that every material PDF page was read. Frozen reuse must validate
page coverage against the bound raw PDF and retained extract, or use coverage evidence bound to that
generation. If coverage cannot be established, surface a technical reading failure without rewriting the
generation, reopening the live pool, silently repeating paid OCR, or asking for another human data decision.
Newly recorded partial-source failures remain research findings handled by the existing triage and caps.

Only a proven empty pool or a pool with zero non-empty inputs may ask the user to act. Missing document types,
partially unreadable files, entity warnings, and module insufficiency are research findings: they continue into
the declared triage, conviction caps, and—when evidence cannot carry a rating—`Insufficient Data — Refuse To
Rate`. A technical checker failure receives bounded, no-spend retries. If a parser-free inventory proves that
non-empty user files exist but no immutable generation can be verified, the chain fails visibly before spend;
it does not ask for a human data decision, fall back to live files, or describe the files as bad or absent.

This rule is provider-neutral and applies equally to fresh Full runs, exact-root Continue, cross-midnight
recovery, and queued post-update admission. It removes human data-check babysitting; it does not fabricate
success or silently retry a paid provider call when an external provider fails.

## Provider-owned model profiles

Model choice is part of the same provider-transparent contract, not a second launch system:

- The server owns the finite list of profiles for each provider. The browser renders that list and may never
  invent a model slug, reasoning level, or nested specialist tier.
- **New runs always use the newest models, and nobody adds them by hand.** The models come from what the
  installed CLI says it offers this account: Claude's own family names, and for Codex the newest version of
  each tier. No model version may be written into engine code as the choice for a new run; the built-in Codex
  list is only what shows before the CLI has answered once. A run that already started keeps its exact models.
  A model that is no longer offered is a definite no that names the newest ones, never "not known yet".
- An old CLI cannot start a new model, so the engine service keeps both CLIs current itself
  (`ui/server/src/cli-updates.ts`): every few hours, only while nothing runs, under the deployment lock, and
  with the same proof a launch needs, followed by one real word to the provider. An update that breaks a
  working CLI, or after which a sign-in that answered now refuses, is put back.
- **Every place that shows a model names the exact version** ("Opus 5.6", "GPT-6.2 Sol"): the popup before a
  run, and the live panel and Activity after it, from what the CLI reported it started.
- **Automatic selection (owner decision, 2027-01-02).** Nobody picks the provider or the model, on any
  screen, on the desktop or on the phone. There is no provider switch, no model list, and no saved preference;
  a choice an older version of the app left in the browser is never read. One rule, in one place
  (`ui/web/src/lib/provider.ts`, `pickRunProvider`), decides for every way of starting a run:
  1. The order is Claude, then Codex. Claude is first because every research prompt was written and measured
     on it.
  2. A new run uses the first provider in that order that can run and whose plan has room. A plan counts as
     used up only when the provider itself has said so; a plan that could not be read is not a used-up plan.
  3. If every provider that can run has a used-up plan, the first one that can run is used, and its plan
     warning shows. If none can run, nothing starts, and the page says so once, with each provider's own
     reason under Details and a **Check again** action that asks all of them.
  4. Each provider runs its default profile, which is its newest model (see the next rule). No other profile
     can be picked for a new run.
  5. The choice does not jump about. A provider that has not answered its first check is waited for, so a page
     opened right after a restart does not start on the second provider and move back. A provider that said
     no is returned to only when it is known to run again, never merely because it is being asked again.
  6. Anything a person is reading is kept steady. An open confirmation, resume popup or completion plan moves
     to another provider only when its own provider can no longer run it (it said no, or its plan is used
     up), and only to a provider that has not itself said no. The move invalidates the old estimate and the typed acknowledgement, prices the exact new selection,
     and Launch stays closed until that price is in. A move that cannot be priced leaves the popup as it was,
     closed to starting, and is tried once, not on every check. When the first provider comes back, new runs
     return to it; a popup that can still run is left alone.
  7. **The move is never silent.** Every popup names the provider and the exact model that will run before the
     person confirms. A button that starts a run without a popup carries the same line beside it. If the run
     has to move to another provider on the very click that would have started it, what happens depends on
     what the person was reading:
     - **A plan, a price or a typed confirmation on screen** (a confirmation popup, a resume popup, a
       completion plan): that click starts nothing. The page names the new provider, the plan is read again
       and priced for it, a typed confirmation is asked again, and the next click starts it. Nothing is ever
       spent on a price the person was not shown.
     - **A button that starts a run at once, with nothing to read again** (owner decision, 2027-01-02: a
       second click for the same run is one click too many): the run goes ahead on that same click, on the
       provider that can run, and the page says so in words ("Claude can't run right now, so this run uses
       Codex."), together with whatever the engine then answers. The provider stays on the page beside the
       button and in the run's own record. The request the browser sends names the new provider; the server
       never switches provider by itself and never retries a paid run.
- The provider, parent model, reasoning level, nested specialist profile, and profile
  key are frozen together. They propagate unchanged through chained work, Activity, SSE, interruption,
  automatic continuation, resume metadata, artifacts, and execution provenance.
- Automatic continuation and ordinary resume use the exact frozen profile. A continuation on any other
  profile is a mixed-profile continuation and requires the same warning and provenance treatment as a
  provider change.
- Every manual Resume action opens the same popup before any request is submitted, and the app fills it in:
  a saved run is finished by the provider that started it whenever that provider can run, on the same model
  while the server still offers it and on the newest model of the same kind when it does not. Only when that
  provider cannot run (or its plan is used up) does the next provider in the order finish it, on its newest
  model. Completed work is retained, only unfinished work runs, and the resulting lineage is labelled exact,
  mixed-profile, or mixed-provider; anything other than exact is stated in the popup before the person
  confirms. A native yes/no browser prompt may never stand in for that popup.
- **A publication the supervisor refused for a reason no retry can change is never continued automatically.**
  Today that is the data catalogue's FAIL verdict on the proposed tree (it judges the whole index, so one
  uncatalogued path refuses every run until it is fixed). The refusal is signalled by a typed error (raised
  from `scripts/commit-run.sh`'s reserved exit code `7`, or by any supervisor gate that opts in) and
  recorded by the single close finalizer as the distinct durable reason `publication_refused` — never
  inferred from an error message. Every automatic lane holds it as Needs attention: the protected
  full-chain journal, the legacy `.interrupted` scan, screener signals, constellation swarms, the bounded
  doc-intake retry, and the browser's own auto-resume, which honours an explicit `autoResumeDue: false` for
  any reason. Continuing it would delete the finished thesis and pay for the terminal master again only to
  meet the same refusal. No automatic writer may downgrade the `.interrupted` marker that records it. The
  manual Resume stays available once the cause is fixed — including after the master has already written
  its thesis, where the planner calls the saved run complete: that Continue is handed to the same protected
  chain lane with the hold lifted, under the run's frozen profile. A transient publication failure (push,
  network, a lost remote race, a validator that never ran) keeps `publication_failed` and keeps
  auto-resuming. The rule is identical under every provider; `test/publication-refusal-resume.test.ts` pins it.
- **A step's write scope must let it finish its own contract on the first process, under every provider.**
  A rerun, including the terminal master step of a Full or Continue chain, rewrites the decision and must then
  write audit versions, admission, metadata and its receipt in the run root. Its scope is therefore the exact
  run root on the first attempt; it may not depend on a later continuation process, which only Codex has.
  Module folders outside a scoped rerun's cascade, finished specialist reports during a master rerun, outcome
  reviews, decision archives, frozen evidence and reused paid outputs stay read-only. `test/continue-output-protection.test.ts` pins both halves.
- A saved partial does not expire at midnight. For each subject, the newest unfinished run remains available
  as **Complete old run** until a newer completed run supersedes it. The ordinary cockpit presents that next
  to **Run full**, so the user always chooses between explicitly completing saved work and requesting the
  ordinary full pipeline. The completion path rechecks data freshness and reruns stale gaps rather than
  blindly copying old work.
- **Continue names one exact saved run root.** That root must survive the Activity row, browser confirmation,
  versioned plan receipt, admission transaction, background supervisor, provider invocation, and artifact
  publication unchanged. Continue may reuse valid outputs and rerun missing, stale, or invalid orbs, but it
  may never call the generic full-run route, default to today's folder, or widen into Full. Reused artifact
  hashes are immutable evidence: if valid saved work changes, the continuation fails closed before spend.
- Private continuation staging must preserve the saved evidence generation's file and directory permissions
  as well as its bytes. Verify the activated copy through the same durable readiness receipt before provider
  dispatch; a successful check of the original folder is not proof of the copy. Full and exact-module
  continuation tests must cross this copy/activation boundary under both providers, preserve reusable output
  hashes, and reject writable, substituted, or corrupt source evidence. A generic recursive copy must never
  silently turn a sealed generation into a writable one.
- Rollback must remain idempotent across a restart at every rename boundary. Once the previous saved root
  has been restored, recovery may only remove the proven discarded private copy; a stale transaction journal
  must never classify that restored original as the unstarted replacement.
- A deferred Continue must retain its Continue identity after a restart, including when its only checkpoint
  is in private transaction storage. Verify those physical bytes against the original logical root, frozen
  evidence, provider, roster, reusable outputs, and sealed chain progress before rearming. Never substitute a
  fresh Full plan or reopen live data. Historical completed work does not fabricate a new paid-child boundary;
  a failure before that boundary must retain the checkpoint for another exact recovery attempt.
  Preserve verified same-generation specialist reports from completed modules, and recover interrupted module
  swaps before moving the run back into private storage. Cancellation ends retry authority while preserving
  the saved research checkpoint, including when the private copy is its only remaining copy.
- **The run popup is one set of parts** (`ui/web/src/components/RunParts.tsx`): who runs it, cost, time, and how
  full the plan is. New runs, re-runs, modules, continued runs, the thesis panel, the top bar and the phone all
  use it, for both providers.
  - Both providers and their models show at once. The check that they can run goes on beside them and only
    holds back Launch. It always ends in ready, or in a plain reason with a way forward.
  - Cost and time come from finished runs in the activity log: the same run on the same model first, then the
    same run on an earlier version of it, then other runs scaled by their number of steps. The popup says which
    of these it is and from how many runs. With no history it says so; a number is never made up. Codex gives no
    price per run, so none is shown.
  - Plan usage is what the provider itself reported, with its age when it is old. A sign-in that shares no
    percentage says that. Nothing there may block a launch.
- A profile name is a runtime promise. Every unpinned nested agent must use the selected specialist tier;
  canonical role pins may only make the tier stricter. Unsupported, stale, mismatched, or unavailable profiles
  fail before admission. There is no silent substitution: the server never runs a profile or a provider other
  than the frozen one it was sent, and the browser's automatic selection always shows what it selected before
  anything is confirmed or spent.
- Provider and model choice may change execution quality, speed, and quota use. It must not change launch
  controls, workflow topology, completion truth, publication, Activity, cancellation, resume, or artifacts.

The server remains the hard gate. The browser may impose a stricter acknowledgement but may never weaken a
server rule because an estimate is stale, missing, malformed, or provider-specific. Confirmation compares
against the frozen subject, never the mutable ticker currently displayed in the cockpit.

## Required entry-point parity

The contract applies to ordinary full runs, individual agents/modules, reruns, thesis completion, manual and
automatic resume, screener signals and sweeps, intake analysis, decision reviews, tracking, handoffs,
event-to-research actions, mobile launches, chained work, and future manifest-discovered swarms. A new entry
point inherits this contract without adding provider-specific controls.

For every admitted tracked launch:

- Activity opens immediately; it cannot depend on a later poll or an SSE event.
- The activity row, live progress, cancel button, resume metadata, provider/profile, terminal status, and
  artifact links are present under both providers.
- A setup/admission failure is visible and actionable. No failure may leave a hidden run, permanent spinner,
  stale reservation, or ambiguous instruction to retry.
- Quota failure preserves completed artifacts and the frozen provider. Automatic continuation uses that
  provider. A manual Continue moves to the other provider only by the automatic-selection rule, and the popup
  states the mixed-provider continuation before the person confirms it.
- Background scanners cannot make provider availability depend on unrelated work. A pending reviewed deploy
  closes new background admission and makes an already-running abortable news cycle yield at its next safe
  boundary; the deployer never waits for the normal multi-minute scanner timeout.
- A provider's sandbox safety proof runs off the server's main thread, and so does every news-archive build.
  Neither has a main-thread fallback: if its worker cannot start, that read or proof fails visibly.
- A provider check that is cut off (it ran out of time or was killed) is not an answer, whichever step it was. It
  is made once more, and is then **unknown**, never **unavailable**, "not installed", or "not signed in". A CLI
  option list that could not be read is neither guessed nor remembered. Launch stays closed until a proof succeeds.
- A Run click while the selected provider is not ready asks again, once each, before refusing: the selected
  provider first, then the next one in the order. It continues only if a proof succeeds and what was clicked
  on has not changed; a plan that had to be read again because the run moved to another provider counts as
  changed (Automatic selection, point 7). One failed check never
  disables Run until a page reload or an engine restart, and two clicks during a check never start two runs.
  So a provider problem is shown next to a Run control but does not disable it; only the final confirmation
  dialogs stay strict. An open page also keeps asking about a refused provider by itself, and moves new runs
  to whichever provider answers that it can run.
- **The engine proves that a run can start before anybody clicks** (`ui/server/src/start-check.ts`). Four
  failures in a row sat between the click and the provider starting, and each was found by a person clicking
  Run. Three standing checks now ask first, and none of them starts, retries or moves a run by itself:
  1. **A rehearsal after every restart.** The engine runs its own `launch()` for every discovered swarm and
     every enabled provider, in a throwaway copy of the program with a stand-in provider, so nothing is
     spent, written or published (`ui/server/src/start-rehearsal.ts`). What it starts in each swarm is read
     from the swarm's manifest, so a swarm added later is rehearsed with no edit (CLAUDE.md §26). Each start
     names its swarm, and it counts only when the run's own record shows it started in that swarm: a start
     that landed in another swarm fails, so one swarm can never be reported as proven by another's run. The verdict
     is served on `/api/health` (`startCheck`). The update watcher waits for it after the health check, and
     an update whose rehearsal **failed** where the last verdict before it was a **pass** is undone exactly
     like one that failed to boot (`scripts/ops/deploy.sh`, `start_check_gate`). Only that explicit verdict
     undoes an update: a rehearsal that could not be set up or did not finish is "unknown", says nothing
     about runs, and changes nothing. The same rehearsal runs in CI.
  2. **The providers, every hour.** The readiness proof a click takes is taken for each enabled provider,
     free of charge. Every six hours, and right after a CLI update, each sign-in is also asked something
     real, because the readiness proof only reads the computer: one word to the smallest Claude model where
     the sign-in cannot be read for free (about four words a day), and a free question to the Codex account. One refusal may be a passing fault and closes nothing; two in a row, minutes apart,
     make `/api/providers` report that provider as unable to run, with the provider's own words, until it
     answers again. No answer is never a refusal. A CLI update after which a sign-in that answered now
     refuses is put back, like one that fails the readiness proof. That decision reads what the sign-in says
     at that moment, twice: a refusal followed by no answer is not two refusals, and the update stays. Once
     the old CLI is back its sign-in is asked again, so the provider is not left closed by the refusals of a
     CLI that is no longer installed. A provider in trouble is looked at every five minutes, whoever found
     the trouble.
  3. **A run that never reached its provider is remembered** with its reason until that provider starts a
     run, for a day at most.
  What these find is read in the Status menu, in plain words with the real reason, ahead of a stuck update;
  the run controls already use the provider that can run. The limits are stated, not hidden: the rehearsal
  proves the engine's own start path, not the provider's reply; nothing here can help when both providers are
  out, when the computer that serves the app is off, or when a run fails after it has started.
- **A run that fails keeps its reason, in every swarm.** Whatever path ends a run, the reason is saved with it
  in the activity log, and the Runs list shows it on the row in a few fixed plain words read from the reason
  code alone (`runFailureWords`); the computer's own words stay in the tooltip. A run may not end as a bare
  "error".
- **The provider launch boundary names no swarm.** The spawn gate records which run folder a provider process
  belongs to; it accepts any canonical repo-relative folder that `launch()` has already resolved for its swarm,
  and rejects only an absolute path, a backslash, or an empty, `.` or `..` segment. A check that spelled out
  the research swarm's folder pattern there stopped every commodity and screener run before its provider
  started (2026-08-30 to 2027-01-02). `ui/server/test/swarm-run-start.test.ts` starts a real run in every
  discovered swarm with a stand-in provider, so a future swarm is covered without an edit.
- A request that checks a provider or starts a run may take longer than the public gate's 15-second limit, so it
  accepts an event stream, which the gate does not time out. The page keeps a longer limit of its own, so a stalled
  connection cannot hold Run shut. A lost answer is reported as unknown, with Activity as
  the place to look, never as proof that nothing started.
- While a healthy engine waits for a reviewed update, Run or Continue creates one narrow durable admission,
  not a run folder and not a fake active run. Activity says **Waiting for update** across refresh and restart.
  After the exact new program is healthy, the engine recomputes the saved plan and starts the request at most
  once. Activity records every before/after payable-orb difference. A queued Continue may automatically
  narrow its paid scope; newly payable work requires a fresh review and moves to **Needs attention**. It can
  never become Full. Provider unavailability, an unsafe source, or a failed/rolled-back update
  leaves the request waiting or marks it **Needs attention**; it never substitutes a provider or reports
  success. Cancellation is available only until admission begins.
- Provider isolation must accept the same sanctioned deployed repository topology. In particular, the
  configured repo-root `data/` projection may resolve to the owner-pinned external pool under both Claude
  and Codex, without becoming a provider write grant. An undeclared repository-root link is rejected, and a
  link change after the adapter binds its canonical target cannot redirect the process. These checks happen
  before provider spawn or spend.

## Allowed differences

Provider-specific presentation is limited to facts that truly differ:

- provider/model/reasoning labels;
- authentication and availability diagnostics;
- subscription quota versus Claude usage/cost display;
- low-level adapter diagnostics needed to explain a failure.

Provider-specific launch buttons, confirmations, navigation, Activity behavior, cancellation, resume,
completion criteria, artifact requirements, or recovery semantics are defects.

Release canaries, freeze receipts, and other operator-only calibration controls are not research-user
actions. They must not appear in the normal provider/model menu. If retained for engineering, they require
an authenticated operator-only entry point and must never compete with **Complete old run** or **Run full**.

## Enforcement

CI must exercise the launch matrix with both Claude and Codex receipts. A real browser runs the production
Run, Continue, confirmation, and Activity components against a throwaway control plane. Fake provider
binaries enter through `CLAUDE_BIN` and `CODEX_BIN`, and their native JSONL is normalized by the production
adapters. The identical matrix proves: full-run typing; durable queued admission and refresh/reconnect truth;
interruption; cross-midnight exact-root Continue; unchanged reusable-artifact hashes; terminal publication;
required artifacts; and provider/profile provenance. It also proves that Continue never reaches generic
`/api/launch`. No subscription credit, production data, or production engine is used.

The matrix also proves that a mismatched confirmation receipt fails closed, an admitted run opens Activity,
and the submitted subject/provider/profile remain the frozen values even if cockpit selection changes. Any
future provider joins the same matrix before it can be enabled. The matrix includes the deployed
external-data-root projection—not only a simplified checkout—plus undeclared-link and post-bind replacement
controls.

The start checks are pinned the same way. `ui/server/test/start-check.test.ts` runs the real rehearsal against
this repository (every discovered swarm, both providers), breaks one swarm's run folder the way the 2026
failure did and requires the rehearsal to name it with the engine's own reason, and pins when an update is
undone, when a provider is reported closed, and that "unknown" is never "failed".
`scripts/ops/test-deploy-start-check.sh` pins the watcher's side: only the engine's explicit verdict undoes an
update, and the gate sits between the health check and the release record.
`ui/web/src/lib/startTrouble.test.ts` pins what the Status menu says, and `providerStore.test.ts` the
one-click move.
