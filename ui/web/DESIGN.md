# ui/web Design Contract

This document governs everything under `ui/web`. Every PR that touches a shared surface (§6) is
held to it. The cockpit is one product serving several swarms — research, screener, commodities —
whose views share components and one token system. This contract is what keeps those surfaces from
drifting apart. "It feels right" is part of done, next to "it works".

---

## 1. Token contract

- All color, radius, type, motion, and elevation values come from the custom properties in
  `src/styles/tokens.css`. Never a hex, `rgb()`, or `hsl()` literal in a component; `global.css`
  consumes tokens, it does not mint colors.
- Dark is the default theme (`:root`, `color-scheme: dark`). Light is an opt-in override via
  `[data-theme='light']` on `<html>` (the top-bar toggle plus the pre-paint script in
  `index.html`). No per-component theme branches anywhere — the whole UI flips on that one
  attribute.
- The accent family is additionally swarm-scoped via `data-swarm`. Every surface must therefore
  resolve correctly in all FOUR combinations: {dark, light} × {hand-tuned swarm, derived swarm}.
  A new token gets a value in both theme blocks; a new accent-family token gets one in all four
  scopes.
- A value that differs between themes is a token by definition. If a component wants to branch on
  theme, the branch belongs in `tokens.css` instead.

## 2. Swarm accent derivation

- Two palettes are hand-tuned and grandfathered: research (`:root` amber, `tokens.css` lines
  59–171; light overrides at 229–299) and screener (`[data-swarm='screener']` teal, lines 174–185
  dark, 303–314 light). Do not hand-tune a third.
- Every OTHER swarm derives its whole accent family — `--accent`, `--accent-bright`,
  `--accent-deep`, `--accent-soft`, `--accent-ink`, `--accent-bright-ink`, glows, washes, `--good`,
  `--core-glow`, `--app-bg` — from its manifest color. `App.tsx` (~lines 163–174) reads the swarm's
  `SWARM.md` `color:`, sets `data-swarm` on the app root, and injects the color as `--swarm-color`;
  the derived blocks
  `.app[data-swarm]:not([data-swarm='research']):not([data-swarm='screener'])` (`tokens.css`
  lines 196–215 dark, 322–340 light) `color-mix()` the family from it.
- Mixes stay `in srgb`. The three accent tokens the WebGL globe reads (`--accent`, `--accent-bright`,
  `--accent-deep`) are `@property`-registered (`tokens.css` lines 30–57) so a mix resolves to a
  concrete `color(srgb r g b)` at computed-value time — the one form
  `useGlobeColors.parseCssColor` handles. An oklab/oklch mix would serialize in a space the
  globe's parser does not cover. Do not change the mix space.
- Registration is not only for the globe: `syntax: '<color>'` also TYPE-CHECKS the token, and that
  is what makes a derived value fail closed. The manifest color is author-written and reaches the
  CSS unvalidated (`SWARM.md` `color:` → `swarms.ts` accepts any non-empty string → `App.tsx`
  injects it), so a typo'd `color: "#8b5cf"` makes every `color-mix()` off it invalid. A registered
  token discards the bad value and inherits the research palette; an UNREGISTERED one keeps the dead
  literal and collapses at use — for the inherited `color` property that means the ink resolves to
  `--text` (measured: near-white on amber, 1.88:1). So any derived accent token consumed as text or
  fill gets registered — `--accent-ink` is registered for this reason alone.
- Adding a swarm = ONE `color:` line in `.claude/agents/<swarm>/SWARM.md` (commodity declares
  `color: "#8b5cf6"`). Zero component or CSS edits (CLAUDE.md §26). If a new swarm seems to need
  a CSS edit, the derivation block is wrong — fix it there, for every swarm at once.
- Before the swarm list resolves, `--swarm-color` is absent and the family falls back to research
  amber. That fallback is deliberate — fail closed (see §5). The `var(--swarm-color, …)` fallback
  covers the token being ABSENT; registration (above) is what covers it being INVALID. A derived
  token needs both, and the two are not interchangeable.

## 3. Motion

The enforceable list. Every rule below is checkable in review.

- Animate ONLY `transform` and `opacity`. Never `width`/`height`/`margin`/`padding`/`top`/`left`,
  never `transition: all`.
- UI transitions stay ≤300ms. Use the shared tokens (`tokens.css` lines 158–162): `--dur-fast`
  (140ms), `--dur` (240ms), `--dur-slow` (420ms — stage-level moves only, not UI feedback), with
  `--ease` (`cubic-bezier(0.22, 0.61, 0.36, 1)`) or `--ease-out` (`cubic-bezier(0.16, 1, 0.3, 1)`).
  Custom curves only — never plain `ease-in`.
- Pressables give instant feedback: `transform: scale(0.97)` on `:active`, at `--dur-fast`
  (~140ms) — the `.estatus` / `.chatpanel__chip` pattern in `global.css`.
- Nothing enters from `scale(0)`. Floor at `scale(0.95)` + `opacity: 0`.
- Popovers are origin-aware: `transform-origin` at the trigger. Modals stay centered.
- Exits are faster than entries. Exception on record: `LiveFeed` mounts with NO exit animation —
  see the comment above `{newsFeedOpen && <LiveFeed />}` in `App.tsx`: the wire re-renders on
  live news/status ticks, which can freeze a framer exit mid-slide, so instant close is
  deterministic. Any surface that re-renders on a live tick follows the same rule.
- Honor `prefers-reduced-motion` on every animation. CSS: a
  `@media (prefers-reduced-motion: reduce)` clamp beside the component block (`global.css`
  carries ~35 of them — keep the value truthful, drop only the glide). JS/framer: the
  `ResearchStage` pattern in `App.tsx` — read
  `matchMedia('(prefers-reduced-motion: reduce)')` once, zero the durations when it matches.
- Gate hover effects behind `@media (hover: hover) and (pointer: fine)`.
- Never animate keyboard-initiated or high-frequency actions (typing, focus moves, live tick
  updates).
- Prefer CSS transitions over keyframes for interruptible UI — a transition reverses mid-flight,
  a keyframe restarts.
- When a list animates in, stagger entries 30–80ms per row, and cap the total so late rows do not
  straggle in.

## 4. States

Every async surface ships all three from its first version:

- **Loading** — a skeleton or shimmer shaped like the content. Never a spinner alone.
- **Empty** — honest: name what was searched or filtered and what would fill it. "No events match
  scope: filings" beats "Nothing here".
- **Error** — recoverable: say what failed and give a retry affordance.
- **A message is for the person who can act on it.** Someone using the cockpit is told what they can do
  something about, and how old or incomplete the numbers in front of them are. How the app is being run
  (a release, a feed job, the scanner's queue, a provider on hold) is never put in front of them: no bar,
  no button that changes its words, no coloured dot or count. It is written down where whoever looks after
  the app goes looking: the Status menu (`upkeepNote`, and `MemoryEngineRow` for the memory engine's own
  counters) and the News scanner panel.
  - The full-width bar and the red Status dot mean "you cannot use the cockpit right now": the engine is
    unreachable, your connection dropped, your sign-in expired. Nothing else gets either.
  - Shipping a new version is silent. An open tab moves to it by itself at a moment nobody would notice
    (`lib/freshVersion.ts`) and comes back to the same place. A panel whose store flag ends in `Open` holds
    that off while it is open, with nothing to wire. A choice kept only inside a component (a filter, a
    sub-tab, a picked row) marks its element `data-holds-reload`. Unsent text and work in flight always hold.
  - A release that is stuck is mentioned in the Status menu only after 30 minutes (`UPDATE_STUCK_MS`).
  - A data feed that stopped is mentioned there too, and the screen that uses the data says how old it is
    or why a comparison is missing, without repair steps.
  - What the engine's own check that a run can start found is mentioned there first (`startTroubleNote`):
    a rehearsal of a run start that failed, a provider that cannot run, or a run that never reached its
    provider, each with the real reason. The run controls need no second notice: they already use the
    provider that can run, and say so when a run moves on its own click.
- Degraded results (fallback provider, partial fetch) are never cached as final — refetch on the
  next natural trigger.
- Background refresh keeps the last successful content mounted. Only an explicit lane/filter change
  clears a loaded view; membership/facet updates and polling never replay its loading skeleton.
  Key live rows by stable identity, preserve the visible row and its offset when rows arrive or move
  above it, and keep expanded sources and focus intact. At the top, show new arrivals in place;
  short entry motion respects reduced motion. A failed poll retains the readable content and offers Retry.

## 5. Deploy skew

A deploy serves the NEW web bundle from the OLD engine for roughly 15–30 seconds (dist builds,
then the engine restarts). So the client positively matches any new server field: absent field →
feature OFF. Never default-permissive — `field === 'x'`, not `field ?? 'x'`. The `tokens.css`
fallback to research amber when `--swarm-color` is absent (§2) is this rule expressed in CSS.

## 6. Shared surfaces registry

**Editing anything here changes EVERY swarm that renders it — check each swarm's cockpit before
merging.**

| Surface | Role | Used by |
|---|---|---|
| `src/components/wire/*` — `WireSurface`, `WireContext`, `SubjectChips`, `SubjectPulse`, `WireLaunchBar` | the shared, config-driven wire surface (§7) | screener, commodity |
| `src/components/screener/{EventRail,EventDetail,ThemesView,FeedFilters,CompanyView,LiveFeed,PulseMap,SendToResearchMenu}.tsx` | the wire's organs — screener-named for history, cross-swarm in effect | screener, commodity |
| `src/lib/{dedup,scope,taxonomy,themes,wire}.ts` | wire data plumbing: dedup clusters, event scope, taxonomy, theme grouping, wire config | screener, commodity |
| `src/components/screener/{ThemeDesk,ThemeReader,HypeCycleView,HypePlot,HypeReadings,SectorMap,AgreementBar,PriceOutlook,LeadingCompanies,ThemeSourcesView}.tsx` + `themedesk.css`, `src/lib/{themeDesk,hypeCurve,hypeReadings,sectorMap,priceOutlook,leadingCompanies}.ts`, `ui/shared/theme-board.ts` | the themes desk (§10) — for any swarm whose manifest declares `theme_board:`: the front page of a flow swarm, the Themes tab of a swarm on the wire surface | screener, commodity |
| `src/components/screener/{ScreenPanel,ScreenData,CompanySources}.tsx` + `screenpanel.css`, `src/lib/{themeScreen,screenData,useOpenResearch}.ts`, `ui/shared/theme-screen.ts` | the Screening panel (§10b), beside an open theme of any swarm whose `theme_board:` names a `screen:` map | screener |
| `src/components/answer/*` — `AnswerStage`, `PriceTrack`, `DecisionParts` + `answer.css`, `src/lib/answer.ts` | the answer page: what the engine decided about one company or commodity, and the price line every scenario sits on | every run swarm (research, commodity) |
| `src/components/RunParts.tsx` + `src/styles/run-parts.css`, `src/lib/runPopup.ts` | what every run popup is made of: what runs it (read-only; the app chooses, `lib/provider.ts` `pickRunProvider`), cost and time, plan usage, and their wording | all swarms, desktop and phone |
| `src/components/{RunPopup,LaunchConfirm,ResumeConfirm}.tsx` | the popup shell, and the two dialogs that use it: a new run and a continued one | all swarms |
| `src/components/CommandBar.tsx` | top bar: swarm switcher, theme toggle, status | all swarms |
| `src/components/datalibrary/*` — `DataLibrary`, `DataLibraryFilters` | the cross-swarm data-pipeline library: connector registry + pool freshness + recommended-to-add (guarded by `ui/server/test/datalibrary-purity.test.ts`) | all swarms |
| `src/components/memory/*` — `MemoryExplorer` | one read-only, plain-English timeline over shared research memory; one global `Memory` button shows Research, Screener, and Commodity history together. It opens on the search box; the engine's counters are `MemoryEngineRow`, in the Status menu | all current swarms |
| `src/styles/tokens.css` + `src/styles/global.css` | the theming contract + every component class | all swarms |
| `src/styles/computed-card.css` + `src/components/chat/computed.tsx` | the what-if / target-reprice card — ONE component + stylesheet rendered by BOTH the desktop ChatPanel and the mobile chat | all swarms, both surfaces |
| `m/**` + `src/mobile/**` + `public/m/**` | the phone chat shell served at `/m/` — consumes `tokens.css`, `api.ts`, `types.ts`, `format.ts` | all swarms |

## 7. Wire component contract

The wire is ONE surface rented to many swarms. The manifest is the only thing that differs.

- Wire components read their configuration via `useWireConfig()`
  (`src/components/wire/WireContext.tsx`).
- They branch on CAPABILITIES — `flow`, `groupBy`, `eventScope`, `pulse` — never on swarm ids.
  `if (cfg.pulse)` is correct; `if (swarm === 'commodity')` is a defect.
- A new wire feature must be expressible as manifest config (the `wire:` block in a swarm's
  `SWARM.md`), or it lives in a swarm-specific wrapper OUTSIDE `components/wire/`. If neither
  fits, the capability schema grows a field — a server + manifest change, never a component fork.
- Enforcement (CI): `ui/server/test/wire-purity.test.ts` fails the build on the string literals
  `'screener'` / `'commodity'` / `'research'` anywhere inside `components/wire/**` or
  `lib/wire.ts`; `ui/server/test/wire-manifest.test.ts` asserts the manifest `wire:` block
  round-trips unchanged from `SWARM.md` through the server to the client config.

## 8. Mobile surface (`/m/`)

The phone chat shell is a SECOND Vite input (`m/index.html` → `src/mobile/**`), served by the engine at
`/m/` on the same origin — same Cloudflare Access identity, same API, zero CORS. It exists to be light
and chat-first; the rules that keep it that way:

- **Dependency contract.** The mobile graph imports `tokens.css`, `computed-card.css`, `api.ts`,
  `types.ts`, `format.ts` — and NEVER `store.ts` (5k lines, hydrates whole swarm graphs) or
  `global.css` (362 KB). Scope availability comes from `GET /api/chat/scopes`, not the graph.
- **Budget: ≤ 100 KB gzip JS on the boot path.** Review check is one command:
  `grep -o 'modulepreload[^>]*' ui/dist/m/index.html` — the page may preload the runtime, the react
  chunk and the shared api slice, and nothing else. `react-markdown` stays behind a lazy import.
  (The react chunk pin in `vite.config.ts` is load-bearing: without it rolldown can hoist React into a
  chunk of the desktop page, and the phone then downloads that chunk too.)
- **Touch contract** (each the deliberate opposite of the desktop drawer): a visible Stop while
  streaming + a "Stopped. Ask again" chip after (Esc has no finger; the rolled-back question must not
  vanish); Copy always visible (hover-revealed = invisible on touch); the send button sends and Enter
  newlines on a coarse pointer (a fine pointer keeps Enter-sends); pickers are bottom sheets in thumb
  reach; ≥44px targets; **16px input text** — one point smaller and iOS Safari zooms the page on focus;
  `100dvh` + `env(safe-area-inset-*)` on the chrome.
- **Parity, not reinvention.** The chat behaves as `ChatPanel` does: same scopes (orb chats resume but
  aren't created here — that needs the document reader), same starters/models/styles, the same
  computed/reprice cards via the SHARED component above, the same run-first empty state (the module
  button fires the same paid `POST /api/launch`, no confirm — desktop's own behavior), the same error
  and turn-id-idempotent retry semantics, the news wire as the screener's second book. Divergences are
  touch-driven, listed above, and deliberate.
- **Zero-touch swarms (§26).** Tabs, labels and accents derive from `/api/swarms` (`data-swarm` +
  inline `--swarm-color`, the same `.app` contract as desktop). Subject rows come from the source each
  swarm's data actually lives in: research `/api/tickers`, a `flow` swarm its board index, anything
  else `/api/swarm/subjects`. A new swarm must appear with no `src/mobile/**` edits.
- **The two-way switch.** `/` redirects coarse-pointer ≤820px clients to `/m/` (first head script,
  loop-safe, `nsw.forceDesktop` wins); the mobile footer's "Use desktop site" sets that flag; the
  desktop's floating "Mobile view" pill (coarse ≤820px only — the topbar never wraps, so it cannot
  host the way back) clears it.

## 9. Workspace panels

- A flow swarm whose manifest declares `theme_board:` opens on the themes desk (§10) instead of the tabbed
  workspace described in the next bullet. The tabbed workspace stays in the tree as the stage for a flow
  swarm without that block, and as the deploy-skew fallback (§5) when the engine does not yet serve it.
- Ideas includes a Themes reading tab before Events. Themes use the existing validated, evidence-bound
  index and show explanations and exact supporting/challenging source links inline. Sector navigation
  uses the shared GICS taxonomy on supporting headlines, labels the tags as inferred, and keeps
  unclassified themes accessible. Company, portfolio and listing filters do not hide this discovery step.
  The all-sector snapshot shares the store's SSE revision/removal guards; wire slice changes cannot
  relabel it. Generated claims carry the inference qualifier, and source excerpts show the full total.
  The shared reading anchor preserves the visible theme, focus and source disclosure across live updates.
  Opening or refreshing Themes is read-only and never triggers research or model generation.
- The command bar owns its row. Panels and full-screen tools live below it, including when the bar wraps.
- `Workspace` owns the stage, report, chat, and Activity geometry. At readable widths, report and chat
  tile beside each other; narrower desktops select one pane through the workspace navigation. The
  constellation gets a usable canvas or a locally pannable canvas, never a clipped sliver under the rail.
- Switching a pane preserves its draft and scroll position. Returning to a following chat reveals replies
  completed while hidden; a reader who scrolled up keeps their place. Hidden panes cannot handle Escape.
- Titles and Close have their own header row; actions wrap below them. Dropdowns stay within their pane.
  Bodies scroll independently, the composer stays visible, and wide tables scroll within the document.
- Launch admission and new required attention reveal Activity even if it was already open behind another
  pane. Routine polling does not change the selected view. Opening a tool brings that destination forward;
  opening its document brings the shared reader forward without discarding the tool.
- Browser regressions use the real App with mocked APIs, covering compact/wide screens, both themes,
  derived swarm accents, retained drafts, scrolling, menus, and destination handoffs. Never use paid runs
  or production mutations to test layout.

## 10. Themes desk

The front page of a flow swarm that declares `theme_board:` in its `SWARM.md`, and what the Themes tab
opens on the wire surface of any other swarm that declares it (rules for the board itself:
`frameworks/screener/THEME_BOARD.md`). One reading surface: themes in the left bar, one theme at a time
in the pane, then the companies the sources name inside that theme.

- **Mounted by the manifest, on a positive match.** `/api/swarms` carries `themeBoard` only when the
  swarm declares the block and the server can serve it; the stage mounts the desk on that field alone
  (§5). No swarm id appears in the desk, its helpers or the server reader (CLAUDE.md §26).
- **The board decides what the desk shows.** The manifest gives the name and whose voices they are
  (`title`, `voices`). The left bar shows the name, the period the board covers, its date and how many
  sources were read; whose voices they are is the name's tooltip, not a sentence. The links above the themes come from what the board carries: the hype cycle, or
  "Where prices are heading"; "Leading companies worldwide" when companies are listed for their size;
  "Sources we read" always. A board without one of these has no empty page for it.
- **What was not fully read is never a plain "Read".** The sources view marks a source as read, read in
  part, known from a press report, asking for terms, behind a paywall, with nothing recent, or not
  reached, with the date of its newest document and the day somebody last looked. The left bar counts the
  partial ones apart. What was looked at and not added, claims that are not yet a theme, themes taken off
  and the facts the themes rest on are folds of the same page. A missed refresh is said in the left bar,
  from the board's own `next_run` and the clock. Every list of sources uses one row shape and one table
  (`ui/shared/source-status.ts`, `SourceStatusTable.tsx`).
- **On the wire surface the desk takes the main pane, beside the news rail.** The price tiles step aside
  while it is open, because it has its own prices. Themes grouped from the news are a different thing, so
  they are not mixed in: when there are any that passed their checks, one link at the foot of the bar opens
  them. With none there is no link and no "nothing yet" page.
- **Read-only.** The desk reads `GET /api/swarm/theme-board` and nothing else. It never starts a run:
  a theme is not a signal. The refresh command is shown as text for the operator, never executed.
- **The browser re-checks the board.** `checkThemeBoardRead` runs the shared contract
  (`ui/shared/theme-board.ts`) on what the server sent. A board that fails is refused whole, with the
  reasons — never rendered in part, never replaced by a fixture or an older copy.
- **Every state is said plainly** (§4): a skeleton while loading; "not published yet" with the refresh
  command; "did not pass its checks" with the reasons; "could not be loaded" with Try again. A refresh
  that fails keeps the board on screen and says so in the left bar; it never blanks the reader.
- **Nothing is attributed loosely.** A sector row or hype placement either names its sources
  or carries the "Our inference" tag the board gave it. Stance is a glyph plus a word (✓ Agrees,
  ✕ Disagrees, ≈ In two minds, · Related), never colour alone. Inside each group the sources that disagree or
  are in two minds are listed first and are never folded, however many there are: the "Show all" fold
  keeps every one of them and can only tuck away agreement and context (`foldedCount`). What a reader has
  to know about one view is a tag of a few words beside it (`viewTags`: "A risk, not a forecast", "Read in
  part", "Before the Fed rate rise"), quiet, never a sentence. Venture capital firms, and producers,
  users and their trade bodies, are each their own group. That the first are not counted and the second cannot lift a theme's label is the
  tooltip of the label and of the group's heading (`CONSENSUS_COUNTING_NOTE`). No box explains who they
  are: the owner had it removed (2026-12-30, "you think i dont know what they are").
- **The agreement label follows the balance of views, and a bar of the same counts sits beside it.**
  Four labels, each its own word and its own look: "Widely agreed" (solid chip), "Mostly agreed"
  (outline in the same colour), "Divided" (amber wash), "Early" (blue wash). The board carries the
  label; the publish gate derives it from the views (THEME_BOARD.md §3), and the screen never works it
  out again, so there is one rule in one place. Beside every label is the agreement bar
  (`AgreementBar.tsx`): one stacked bar, always agree, then in two minds, then disagree, each part as
  long as its share of the votes, every source counted once (`themeTally`). A related view is no vote. A
  venture firm's is on a line of its own under the counts, "not counted", never in the bar: five venture
  firms in it once read as five investors. The filters over "Who says what" show exactly the sources they
  count, with venture firms under their own button. In the left bar the count says "13 votes, 25 sources"
  where the two differ. The exact claim the votes are about is printed in the same card. The order carries the
  meaning, so it reads without colour; the counts are its label for a screen reader and are printed
  under it on the theme page. What a label means in numbers is the label's tooltip, not a sentence under it. A part that is drawn keeps a least width, so one dissenter among thirty
  is still seen. In the left bar the bar comes first and is the same width on every row, so the bars
  read down the list as one column. Why it exists: the first label was "Disputed" on 18 of 22 themes,
  including one where 21 sources agreed and 3 disagreed. A label that is the same on nearly every row
  carries no information (the owner's words, 2026-12-29: "Visually it should be obvious").
- **A label is not a probability, and says so.** "Not a probability" stands beside the label of an open theme and
  "Agreement, not probability" once over the list, each with the sentence behind it as its tooltip
  (`LABEL_KIND`). No share of past themes that came true is shown anywhere on the desk: a reader would take it
  for the chance of this one. Why it exists: in the test on past dates the majority was right on 54 of 97
  themes, and on 19 of the 32 that were "Widely agreed" (docs/theme-backtest).
- **Who disagrees stands near the top, with its weight.** Under "What is changing": each source that votes
  against the claim, in its own words, with its share of the votes ("4 of 39 votes") and "Minority view", or
  "As many as agree" / "More than agree" where it is not one. A kind that has no vote is marked "Not counted".
  Beside it, "Risks they name": what a source calls a risk, tagged "A risk, not a forecast", whichever way it
  points. Three who disagree, the rest one click away in "Who says what". With no dissent and no named risk there is
  no such section. "Minority views and risks" in the left bar is the same over the whole board, and it opens
  with the claims that only one or two sources make (`watch.claims`), which are no theme. A theme where at
  least as many disagree as agree is not a minority and is not in that list; its label already says "Divided".
  (`dissentOf`, `minorityViews`, `Dissent.tsx`.)
- **The run view is still reachable, and the store decides when it shows.** The desk keeps no
  navigation state of its own. It reads the store's with the tabbed stage's own precedence (company,
  then event, then the landing, then the run view), and the themes stand where that stage puts its
  landing. So the signal the bootstrap selects by itself stays behind the themes; an event, a company or
  an explicit open of a check (a replay, a resumed conversation) takes the stage; closing an event or a
  company returns to where it was opened from; "← Themes" returns to the landing. A check that is started
  opens Activity as it always has, and the left bar says "A check is running. Open it". The old tabs are
  not rendered on the desk.
- **No frame of the tabbed workspace on load.** The swarm list is empty until discovery answers, so the
  manifest field cannot be known on the first frame. The live shell therefore says when the swarm it
  serves opens on the desk (`liveDesktopShell(..., { themeDesk })`, which also skips the events preview),
  and the stage holds the desk's own loading frame until discovery answers, for at most 8 seconds. That
  marker is a paint hint only: the desk still mounts on the manifest field and nowhere else.
- **Hype cycle view.** The curve is our own drawing and carries no data; a theme's horizontal slot
  (phase, and early / mid / late) is the only thing plotted (`src/lib/hypeCurve.ts`). Themes that share
  a slot stack straight up and are never nudged sideways. Markers are HTML buttons over the SVG so they
  stay 26px with a 2px surface ring at any width; the plot scrolls sideways below 900px instead of
  shrinking them. On a board from before our own hype cycle (every place `gartner` or `inference`):
  filled = placement copied from Gartner's chart as a dated third party reports it;
  hollow = our own reading. The row under the curve names the technologies on Gartner's own charts,
  phase by phase. Hover and keyboard focus show the same tooltip, and nothing depends on it: "Themes by
  phase" and the Gartner reference table repeat every mark in words, with links and dates.
- **Our own hype cycle.** When any theme's place is `combined`, the board is our own hype cycle: each
  place is a best guess the publish gate worked out from what organisations and named experts publish,
  plus our own reading (`frameworks/screener/THEME_BOARD.md` §7). The screen shows that result and never works it
  out again (`src/lib/hypeReadings.ts`, `HypeReadings.tsx`). A tag in the heading of both views says in
  three words that it is ours and not Gartner's (`OWN_HYPE_CYCLE_TAG`); no paragraph says it. What each mark means:
  - *A marker's look says how sure its place is*: solid = the sources agree, ring = they differ (`mixed`
    and `split`), dashed ring = one or none places it. Fill and line carry it, never colour alone,
    and the legend lists only the looks on show, each with its count of themes. What a look is measured
    by is its key's tooltip.
  - *The range is a thick stretch of the curve itself* (`hypeRangePath`), where the middle half
    of the votes fall, drawn under the thin line. It follows the curve and is never a straight line across
    it. All themes' ranges at once would lie on top of each other on one curve, so the all-themes view
    draws the range of the theme under the pointer or the keyboard focus only; one theme's own section
    always draws its own. A theme whose votes share one place has no stretch. The words say "vote",
    not "reading", for the range: a quarter of the votes lie before the stretch and a quarter after it, and
    a source with several readings votes with its middle one. The tooltip of the range's key says how the
    vote works (`HYPE_VOTE_RULE`).
  - *Every reading is a dot under the place it lands on* (all-themes view): a diamond was drawn on
    its own hype-cycle chart, a round dot was translated from its own scale or words. Pointing at
    a theme lights the readings it was worked out from. Dots are not tab stops (there are hundreds);
    the folded table of all readings names each one, so nothing depends on pointing at a dot.
  - *The strip* (`HypeRangeStrip`): the curve's 15 places in five groups of three, tinted where the
    middle half of the votes fall, with the best guess as the one tall, solid cell. It stands beside every
    theme in "Themes by phase", so a range never depends on hover.
  - *The curve in miniature* (`HypeMiniCurve`): the theme page's top card. The curve, a faint band over
    the theme's phase, the stretch of the votes and one dot at the best guess, drawn with the big
    drawing's own geometry so the dot sits where the marker sits below. Beside it: the phase and place
    in words, and the agreement chip (or "Our inference" when nobody places the theme).
  - *One theme's section* names who puts the theme where in a row under the curve (others as solid dots,
    our own reading hollow, each a tab stop with their own words), then a table with one row per
    reading: who, what they were describing, their own words, where that lands on our curve, and where
    it was read. The table is in two groups, organisations and people, each with its count, and a person's
    role stands under the name. Above it stands the real count ("11 organisations, 5 people"); a theme below
    the floor of 10 and 5 wears the tag "Fewer than our 10 and 5" there, with where we looked as its tooltip,
    and says what it is short of in "Themes by phase" ("4 of 5 people"). A copy hosted by someone else reads
    "reported by <source>, unverified". Our own reading is the last row. The voting rule is not printed under the table: it is the tooltip of the range's key.
  - *Two small marks on a row, words in a box so they never rest on colour*: "Disagrees" (this reading argues
    against the theme) and "Moved it" (this vote moved the theme at the last refresh).
  - *What moved*: a theme whose place changed at the last refresh wears "Moved from the peak, early" beside
    its agreement chip and, unboxed, in "Themes by phase", with who moved it as the tooltip. The next refresh clears it.
    It never appears in the top card, which stays short.
  - "Where the readings come from" shows who was read as chips with their count of readings, organisations
    and people apart, those with the most first and the rest folded; the publications and the full list of readings are folded (`<details>`), because the picture is the
    answer and the tables are the proof. The board's own note on how the readings were gathered opens
    the first fold.
- **Price outlook.** The second angle of a board that has no hype cycle (`PriceOutlook.tsx`, data in
  `src/lib/priceOutlook.ts`). The job of the picture is "how far from today's price, and which way", so
  every scale is percent change from the latest price and the latest price is the one strong line. Inside a
  theme: one row per forecaster, highest first, with name, period, a dot on the scale and the number, so
  the picture is also its own table. Across the board: one row per price, every forecaster a dot on one
  shared scale, a short thick tick at the middle forecast, and the middle change printed at the end of the
  row. A filled dot is an average over a period and a hollow one is a price on one date, because the two are
  not the same thing. Colour never says "up is good": a higher price helps one company and hurts another, so
  all dots are the one accent. A row says all of it in words for a screen reader and opens its theme.
  The key of the all-prices chart says that the middle forecast mixes periods and is a direction, not a
  target (THEME_BOARD.md §8). No paragraph under the chart repeats the key.
- **Leading companies.** On a board that lists companies for their size, the theme's table has the columns
  Company, Side, Why, How big: the last one is the fact and the page it was read on. The desk also has one
  page with every company by kind of goods and industry (`LeadingCompanies.tsx`), each with a tag for every
  theme that helps (▲) or hurts (▼) it. A company no source names carries "Our inference" on its reason.
  That the list is the largest listed and not a ranking is said in a few words beside the heading.
- **Who gains and who loses is a map, not two lists.** The section is a back-to-back bar chart
  (`SectorMap.tsx`, data in `src/lib/sectorMap.ts`): one centre line, losers to its left, gainers to its
  right, and one band per standard sector across both sides, so a sector with industries on both sides
  is seen at once and is also labelled "on both sides". This is the form the chart guides give for two
  opposite sides measured from one reference line (the Financial Times Visual Vocabulary files it under
  "Deviation"). A four-quadrant map was considered and not built: a quadrant needs two measured scales,
  and the board records only the side and which sources say it. It does not record how large the effect
  is or when it arrives, so neither is drawn, and inventing a second scale would be a claim with no
  source (CLAUDE.md §3).
  What each mark means, never colour alone: side of the centre line plus the ▲ / ▼ heading = gains or
  loses; one block = one source that says it, with the count printed beside the bar; a hollow dashed
  block with no count plus the "Our inference" tag = the engine's own reasoning, which draws no solid
  block even when it builds on a source, because that source did not say the industry gains or loses.
  Every bar shares one scale, capped at 10 blocks; the printed count is always the true one. Bands run
  gains only, then both sides, then loses only. A row is a button that opens its reason and who said
  it, and "Show every reason" opens them all, so nothing is gated behind hover. Under 980px of pane
  width the two sides stack inside each band, each under its own ▼ / ▲ heading.
- **Companies are filed under a sector and tied to the map.** The companies table has a Sector column:
  the standard sector the board files the company under. The column's heading wears an "Our filing" tag,
  with the full sentence (our own filing, not the source's words) as its tooltip. Where the board ties the company to a row of the map, the industry is a link
  that opens that row on the map, and the map shows the company as a chip under the row that goes back
  to its line in the table. A board written before companies were filed still loads: the column says
  "Not filed" and nothing is tied.
- **Moves down the theme page glide.** The section buttons under the header, a company chip on the map
  and a company's industry link in the table all move the pane. For a pointer click the pane glides
  there (the browser's own smooth scroll), so the reader sees where the page went; the owner asked for
  this (2026-12-29). It lands at once when the control was worked from the keyboard or when the reader
  asked the system for reduced motion (§3). The rule is one function, `glideBehavior` in
  `src/lib/themeDesk.ts`. Opening another theme still starts at the top with no glide: that is a new
  page, not a move within one.
- **The top of a theme is two cards.** "How widely held": the label, the agreement bar and its three
  counts. And the board's second angle: on a hype-cycle board the curve in miniature with the theme's
  dot, on a price board the middle forecast. Each is a picture and a few words. The owner asked for
  exactly these two, "in short", with "best visual for it" (2026-12-30); a third card that counted the
  sources by kind was removed at the same time.
- **What the page leaves out.** The board records what would change each theme
  (`what_would_change_it`), and the refresh still gathers and checks it. The theme page does not show
  it: the owner asked for that section to be removed (2026-12-29). Bringing it back is a change to
  `ThemeReader.tsx` only. On 2026-12-30 the owner had every explaining paragraph removed from the desk
  (§12, "No paragraph explains the page"): the sentence under each section heading, the box about
  venture capital firms, the method and voting-rule paragraphs by the hype cycle, the list of sectors no
  source names, and why each source is on the trusted list (now the tooltip of its name). The board's
  method text and the refresh command wait in one closed fold on "Sources we read".
- **The hype cycle inside one theme.** A theme's "Hype cycle" section shows the same drawing
  (`HypePlot.tsx`, shared with the all-themes view) with that theme pointed out, so the section's jump
  button lands on the picture and not on a paragraph. Here the encoding changes, and only here: the
  pointed-out theme is the one filled marker, 36px with an accent ring and a "This theme" label above
  it, and its phase band and phase name are lit; every other theme is a plain hollow marker that opens
  that theme. Size, fill and the label carry the difference together, never colour alone. Where the
  placement comes from (Gartner's chart or our own reading) is not drawn in this mode; the words under
  the picture say it. The pointed-out theme is ordered last in its slot so it tops its stack and its
  label covers no other marker (order inside a stack carries no meaning). Below 900px the drawing
  scrolls sideways and the pointed-out marker is brought to the middle by moving that scroll only,
  never the page. Gartner's own technologies stay on the all-themes view.
- **Tests.** Pure logic: `src/lib/{themeDesk,hypeCurve,hypeReadings,sectorMap}.test.ts`. Browser:
  `e2e/themes-desk.spec.ts` (frozen fixture `frameworks/screener/fixtures/theme_board.json`), including
  the real App with and without the manifest field. Server: `ui/server/test/theme-board.test.ts`
  (which also holds the Python publish gate to being at least as strict as the serve gate on blank
  text) and `static-shell.test.ts`.

**The event check** is the run view the desk hands the stage to (`ScreenerField.tsx`). It has two views of
the same run, and both tell the same ending.

- **A finished check is a path of steps, not a constellation.** `RunPath.tsx` draws one mark per pipeline
  step, in order: passed, the step that stopped it, and the steps never reached. The header says how it
  ended in a few words, the news it was run on, and one short reason. While checks are running the
  constellation shows them at work; for a finished check it is one button away ("How it ran"), because that
  is where each single check's report opens.
- **How a run ended comes from the run, never from the status saved at the lock.** A later step can reject
  a locked idea without rewriting that status, and the stage once showed such an idea as "early idea" with
  the rejection in grey. `src/lib/runPath.ts` reads each step's own call in pipeline order, the way the
  server's `deriveSignalState` does: the path ends at the last terminal call; a first-gate hold a person
  ran past is spent; a run that picked its companies is finished. Header, path, lit exit and the Continue
  button all read that one model. A step has decided only when its own report is saved or one of its
  checks ended the run: a "proceed" from a check partway through a step is not "passed". When no step
  carries a readable call (the static showcase reads none), the saved facts decide, and a rejection by the
  review ends the path at the step of the check the review names as its `reviewer`.
- **The reason is the review's own sentence.** `/api/screener/run` carries `integrityReview` (the highest
  version of the run's review file, a few plain fields). Its `confidence_note` is the one line shown. A
  server that does not send it (§5), or a review with no such sentence, falls back to the plain words for
  the routing value. Nothing is drawn from numbers that exist only inside prose.
- **A step is named by its own module.** A module may declare `stage_label:` on its 99 synthesis; the
  server sends it as `label` and `stageName()` prefers it over the slug. No module name is added to the
  cockpit for a new step (CLAUDE.md §26). The words for an ending are keyed on routing values, which are
  the swarm's own contract.
- **Every state is said in words.** Each step carries its state as text under its name, so the colour and
  the mark are never the only signal. Red is for a rejection only: a check set aside at the first gate is
  held, in neutral ink, with the override beside it.
- **Nothing moves.** The result is known when it is drawn, so steps do not animate in. The only motion is
  the press feedback on a button (§3).
- **Tests.** Pure logic: `src/lib/runPath.test.ts` (every ending found in the saved runs, plus the cases
  the server's own test pins). Browser: `e2e/event-check.spec.ts`. Server:
  `ui/server/test/screener-derive-state-integrity.test.ts` (the review) and `swarm.test.ts` (the label).

**The tracked ideas list** is the Activity drawer of the desk (`PipelineBoard.tsx`): every event that was
put through the checks, as one row each.

- **Red is for a check missed in the last 30 days.** Every idea past its check date once said "overdue,
  action required" in red, so one idea a month late was lost among seven that were half a year late. Now a
  missed check is **Late** (30 days or fewer, the only red on the page) or **Gone stale** (longer ago, in
  neutral ink). `checkDue` in `src/lib/bookDue.ts` is that one rule; the list, its filters and the idea's own
  timeline (`ConvictionCard.tsx`) all read it, so they cannot disagree. Days are whole calendar days: a
  check is due all through its date and one day late only from the next.
- **Groups, in the order a person acts on them:** Late, On time, Gone stale. Each has one pill that counts
  it in words ("7 missed by 4 to 7 months"). The line under the title counts the whole book and never a
  filtered view of it.
- **One row, one line of facts (§12).** How strong the idea is, the headline, what is to be checked, the
  date, how late in words, and a bar. Source, the day it was checked, company count and materiality are in
  the row's tooltip. An event that came in with no headline is named by the idea it produced.
- **The bar is one scale for the whole list.** Its length is days late over the longest lateness on the
  list, and the scale never drops below 90 days, so a small miss is never drawn as a full bar. An idea that
  is not late has no bar: nothing was missed, so there is nothing to draw (§12, "Draw only what was
  measured").
- **Clearing never deletes.** "Hide" on a row and "Hide all N" on the stale group use the existing soft
  hide: an override on the board, an Undo in the message, and the Hidden tray to bring any idea back. The
  word is "Hide", not "Archive", because Archived already means ideas the engine closed by their own rules.
- **Events that are not tracked ideas** (set aside, noted, or turned down) are folded under the list in one
  line. They open by themselves only when there is nothing tracked to read first, or a search is on.
- **Filters wait behind one button (§12).** The drawer opens on search, order and "Filter · N"
  (`BookFilters.tsx`). The count and the "Only …" line come from `narrowingWords`, so the button, the line
  and the list cannot drift apart. Clear empties the panel and leaves the search box, which shows its own
  text.
- **"Check now" is the engine's offer, never the page's guess (§5).** A person can start an idea's due
  check by hand. The board names each idea's due check (`dueChecks`: the date has arrived and there is no
  result) and says whether one is running for that idea, by the same rule the route enforces
  (`claimManualCheck` in `ui/server/src/conviction-dispatch.ts`). The page shows the button only for a row
  on that list that the engine says is not running (`manualCheck` in `bookDue.ts`, each answer matched
  exactly), so an engine from before the route shows none, and a row never offers a press the engine
  would refuse. The filled button is on the Late rows only; on a stale row it is quiet. While a check
  runs, whoever started it, the row says "Checking now" and offers no second one.
- **It asks first, under its own row.** The first press opens one line under the row: the question, who
  runs it (`RunWithMini`, a read-only line, as in every place a button starts a run without a popup), Start and
  Cancel. Focus goes to the question, not to Start, so a doubled Enter starts nothing. Escape closes the
  question and only the question. A question whose offer the engine withdraws closes for good: it never
  opens again by itself. A started check opens Activity at once and the list stays open; its end
  is told in a check's own words ("Check finished", "Check stopped", "The check could not finish: …").
- **Two buttons a row.** A tracked idea's row has "Check now" (when offered) and "Hide". Its event's check
  is one step inside the opened idea, because "See the check" beside "Check now" read as the same thing.
  An event that is not a tracked idea has only its check to show, so it keeps "See the check".
- **Nothing moves.** The board is read again every 30 seconds, and a row that slid in by itself would read
  as news. The only motion is the press feedback on a button (§3).
- **Tests.** Pure logic: `src/lib/bookDue.test.ts`. The page's actions: `src/lib/ideasHide.test.ts`,
  `src/lib/ideasCheckNow.test.ts`. The engine's rule: `ui/server/test/conviction-manual-check.test.ts`.
  Browser: `e2e/runs-list.spec.ts`. None of them starts a run.

---

*This document is linked from `ui/README.md` and its zero-touch swarm rule is CLAUDE.md §26.
Changes to it are code — they ride the normal code-PR review (CLAUDE.md §28).*

## 10b. The Screening panel

Beside an open theme: every listed company in it, run through the investor's own framework. The owner asked for it on 2026-12-30: a right panel, the simplest and most intuitive there can be, that can go full screen, with a funnel ("i like funnel view").

- **The funnel is the panel.** Market, sector, suppliers and the link to the theme come first, because they say which companies are looked at and every count below is taken from them. The filters follow, in the framework's own order. The order of the owner's list stays; its numbers do not stand on the page.
- **A filter is named after the number it tests** (the owner, 2026-12-30: "It's very tough to understand what Monopoly, Valuation, Peers and Scale mean"). "Price to earnings" is the name. The framework's word, the period and the comparison stand under it: "Valuation · past 12 months". The same name is used in the row, the table, the card and the file.
- A row says, without being opened: the name with its period, what it keeps, how many are left (the bar, centred, so the rows together draw a funnel), how many of those are not known, and how many it removed. Under the sector, that line says how many are there only as suppliers. A filter that is off is its name and "Off": no level and no bar, so it cannot be read as one that is at work.
- **Adoption is not a filter.** It is one answer for the whole theme and removes nobody, so it stands above the funnel in a dashed frame, says "not a filter", and opens on the hype curve.
- **"If it plays out" is not a filter either.** It stands under Adoption in the same dashed frame: the price behind the theme as a range, and how many companies have a number. It opens on the forecasts that agree and the ones that disagree, each with the day of its page and who retells it where the page is not the forecaster's own, the latest price, the past year with its pages, and one line per company. The list is headed "a sum, not a forecast" and every line in it says "all else held still": a reader need not open a company to learn what the number is. A theme without a price says "Not estimated" (`ThemeImpact.tsx`; the rules are in `frameworks/screener/THEME_BOARD.md` §12).
- **An opened company has the same answer for itself**, under its link to the theme: the price, the change against the past year and against the latest price with both prices named (and how large that is beside the net income of that year or the company's own outlook, where there is one), the company's rule with its page and date and how far it was carried, what is held still, and what is not in it. It is headed "a sum, not a forecast". "Stand-in", "Stretched", "Old rule" and "2026 rule" are rows of their own with the reason, right under the number, and small tags in the list for the whole theme. Without a rule it says "Not estimated" and whether somebody looked. A lower fuel bill is a minus like any other: no color says good or bad.
- **"Sales [10] %" is the reader's own what-if**, for the many companies no rule exists for: a change in sales and the range of operating profit it is worth, from all costs moving with sales to only the cost of sales. It says "your number, not the theme's". It shows only where sales and both margins are in one report for one period, and where there is an operating profit to compare with.
- **Everything is set where it is read.** The switch in the row turns a step on and off, and the level in the row can be typed over; the counts follow every key. A step that is off comes back at its own level. No popup and no settings page.
- **The market is one choice, for every theme** (the owner, 2026-12-30: "US companies, global, so we can go market by market"). It starts on all of them. A company belongs to one market: its home market, wherever its shares trade, so TSMC is Taiwan. A seat chosen for tax or law is not a home: Eaton sits in Ireland and is US, because it files the American forms. A theme with nobody in the chosen market says so and never shows another market in its place. A new market needs no new control: it gets a row once its companies are in the data.
- **An open step is a picture of its own companies, and the picture is the control.** The kind of picture follows the kind of question (the owner, 2026-12-30: "find the best visualization which allows me to easily select"):
  - a number: a small bar chart of the companies that reach the step, with the level as a handle on it. What the handle passes turns grey while it moves. The keyboard moves the same handle.
  - the market: one ring and one bar per market, and only one can be on.
  - sectors and suppliers: one tick and one bar per group; the heading ticks a whole side.
  - subsectors: a sector row that covers several industries says how many ("7 subsectors") and opens on them, with the same ticks and bars. A subsector is the industry a company is filed under, so it works the same for every market. A row with some of them out shows a dash for its tick. The closed row counts a subsector once, however many rows it is in. A row or subsector that is not ticked says how many of its companies are "still in through another row", so that unticking never looks as if it did nothing. "Only", on the row under the pointer, keeps that row or subsector alone and leaves the suppliers out with the rest.
  - governance and guidance, which have answers and no scale: one tile per answer, with its count.
  - the link to the theme: one tick and one bar for each of its five kinds, all ticked at the start.
- **Every company says what ties it to the theme** (the owner, 2026-12-30: "make the distinction visible and avoid implying individual verification where none exists"). One small tag beside its name, the strongest link in the rows that are ticked: "Named by a source", "Shown on a page", "Partly shown", "Whole industry", "Not checked". It has no border and no tick, because it is not a choice. "Not checked" has the hatch of "not known": it is a gap, never a pass and never a fault, and it removes nobody unless the reader unticks it. The row of the step says how many there are.
- **The opened company gives the reason for every row it is in**: what the page says, then whose claim it is ("Company's own claim", "Company filing", "Official", "Press"), its publisher, its date, or "no date on the page" and the day it was opened, the link, and "Does not show: ...". A whole industry says that it was not checked one by one. Rows with the same reason share it. The reason is on the card and never in the closed row. An engine that sends no links has no step, no tag and no column. A link this page does not know reads as not checked.
- Companies with no number, and those that lose money, are never put on a scale they have no place on. Each is its own small tile beside the chart. A tick on a tile means the reader can leave that group out. A group the rule itself decides on (companies that lose money have no price to earnings) has no tick and no border, so it does not look like a choice (the owner, 2026-12-30). The hatching is the same as on the row's bar.
- A chart's scale is fixed for its step, so a handle does not move when another step changes who is in the chart. The last bar holds everything beyond the scale.
- **Under its picture an open filter says what stands behind it, one fact a line**: what it measures, against what, what it keeps, the source with how many companies each one answers for, and what "not known" means there. The sector and the suppliers say what their counts are. This is the only place for such words: the closed row stays two lines.
- **More filters are added, not shown.** "Add a filter" lists what our data can also answer (market value, margins, cash flow, growth, debt, dividend, owners, short interest, analyst targets), by what they are about. An added one is a row like the others with a cross instead of a switch, and one more point on the card, in the table and in "fits". Its sign can be turned round. Removed, it leaves nothing behind. Where an empty number nearly always is the answer (no dividend, no free cash flow) the companies without one start left out, and the row says how many.
- **A company is dropped only by a number that fails.** With no number it stays, and the hatched ends of the bar are those companies. Leaving them out is the reader's choice, never the default. Losing money is an answer, not a missing number.
- **One click, one place.** A click on a step opens its picture under it and turns the list below into who is left there; "Removed" shows who fell out there. With no step open the head of the list says how many passed and how many are not known.
- **Kept is not passed.** The list has two parts, in the panel and in the table: "Passed every filter that is on", then "Kept, something not known". Those that passed come first in every order. A kept company names, on its own row and with the hatch, each filter that gave no answer, and the tooltip says why: no number, no news to go by, or two sources that disagree. What is not known of all of them (news that was not read) stands once in the heading of that part. At an open step only the filters so far count, and the first part is called "Passed the filters so far". The tab at the edge gives the two numbers apart, and the file has the result in words. Why it exists: in the test on past dates 436 of 545 companies the screen would have named were there with at least one number missing (docs/theme-backtest), and one count for both read as a result.
- **What is measured is named, never dressed up.** Moat is a return on capital, monopoly a sales rank in its industry, governance bad reports in recent news, and each is called that. **No news is not a clean record**: a company with no important report at all is "not known" at governance, and only news that was read and holds nothing bad passes. The panel has no judgement of its own to show, so it shows none.
- **An accounting line keeps its accounting name, its time span and what it is not** (the owner, 2026-12-30). The order book is "contracted sales still to come, all years ahead", never next year's orders. Plant and equipment is a net book value, not a capacity. Debt to equity says that leases are not in it.
- **A regulator's news is not a governance failure.** Governance counts bad reports on management and accounts only. Lawsuits and regulators are a filter of their own that starts out of the funnel. While it is out, the card lists those reports under the governance answer as "not counted here", so a clean answer never hides them.
- **The news filters say what was read**: how many days, how many reports, and the time of the newest. A company without an answer says why: no important news, a report that takes no side, or news that could not be matched to it. When the archive has not been read, could not be read, or has had nothing new for two days, the closed row says that and gives no count of "not known", which would read as a result.
- **"Undercut by AI" explains itself under its tick**: that it is about a kind of business and not a finding on the company, which theme's sources say it, how many companies here carry it, and how many more go when it is unticked, on top of the level.
- **"7/10, 2 not known" counts every filter in the list**, at the reader's level, also one that is off. What is not known is counted in the ten and said beside it, so a score can never look like a full pass with answers missing. The best fit is first by points passed, so a company with one known number cannot lead. Of two with as many points the one with the stronger link to the theme is first, then the larger one. The table can be sorted by the link alone.
- **A mixed answer is never shown as a clean one.** Reports within a week of each other that disagree are "Mixed" and count as not known. Each headline carries its own direction.
- **A number known only between two bounds says both.** "#4–9" in an industry where others file no sales, "≤ 8%" for a return without its debt. It passes or fails where both ends do, and is not known in between. The card says what is missing.
- **The period is the one the number is about.** A company that files once a year has a "last full year", never "past 12 months". Accounts that are too old to use say so, with their day, on the card and in the open step, and count as not known.
- **News never changes what a filing says.** Contract and expansion news stands under the number as "not part of the number": an outage or another company's deal is no change in an order book, so it takes no tick away and gives none.
- **Every number says where it comes from and how old it is**: a link to the report itself in the company's own filing with the day its period ended, or "Finviz, read 30 Dec". Numbers read on different days each say their own. An open company shows its newest share price in one line above its links: the price, CNBC or Yahoo, and the close's day or the time. Where the two are more than 5% apart about the same moment, both are told, and no number is worked out from either. Where neither has one, the SEC's newest close stands there with its day and "No newer price", and the line under the header counts how many of the list go by such an old one. How far a share is below its high says whose price it is on, and of which day. A number from Finviz about it was only used for two days after it was read: then the row and the card say "too old to use" with the day, and it counts as not known. A filing goes first and Finviz fills in. What the funds own and the price a year ago have an official second source of their own ("Fund reports", "SEC prices"), beside Finviz. Who of its officers and directors bought is from their "Insider reports" alone. A company listed only in Taiwan has one source, "Taiwan Stock Exchange, 30 Nov". A European one has its own "Yearly report", which opens from the number. An amount a foreign company files keeps its currency ("TWD 3.6tn"). Where the two are far apart the card gives both numbers, and where they would give the reader two different answers at his level the point is mixed, never passed. A price to earnings on last year's profit stands in only where nobody forecasts the next, and says so.
- **"Data" in the header is the check on the numbers** (the owner, 2026-12-30: "make sure that all the data is perfect"). It takes the funnel's place: one bar per number, over the companies of the chosen market, split into two sources that agree, one source, sources that differ, old, and no number. It opens on the worst of them. A click on a bar lists the companies with what each source says. The hatch means no number, as on the funnel's bars.
- **The sources of the numbers are one closed fold on top of "Data"** (`CompanySources.tsx`, in the table every list of sources uses): each with its state and why, how many companies it covers, when it was last tried and last worked, the day its data carries and the next read. Its summary counts what is not complete. While there are no companies yet it stands open in the panel, and it is a fold of "Sources we read" too. The rows come from the readers themselves (`parts` in `ui/server/src/source-store.ts`), so a new reader gets its row by naming what it holds. A source that is closed to programs stays in the list with what is missing because of it.
- **A search in full screen answers "where did it go?"** Under the matches stand the theme's other companies of that name, each with the filter that removed it, or "It is not in this theme". A click opens that filter on what it removed.
- **A company listed only at home stands in the same funnel as the US ones**, by the same levels, under the industry it would have in the US. What its exchange does not publish (a forecast, the order book, funds, news) is not known, so it drops nobody. A number that covers another stretch of time says which: "Sales January to November 2026", "Yearly sales +5% on a year ago (year to 31 Dec 2025)". **A figure from a yearly report is never called the past twelve months**: the answer says "year to 31 Dec 2025", and the closed row says "past 12 months or last full year" once such a company is there. Finviz shows a number of the accounts without its period, so under it stands "read 30 Dec, period not given". An open filter gives each source its own line: how many companies, and the first and last day its numbers stand for. A company that also trades in the US is there once, as its US line.
- **A market is named only once it has been read.** The open Market step says how many companies each market gave, which markets are not read yet and how far their reading is or when a failed one is tried again, and where the shares of the companies here trade: in the US, or only at home. The home country alone does not tell the two apart. The rules of the filters name a market's source by the same list.
- **Nothing dead on a failure.** The last list stays on screen while a new one is slow or fails. After five minutes its news counts as not read: an old list cannot say that nothing bad came out. The bad reports it holds still count. With no list yet the panel says why in one line and asks again by itself, after 3 seconds and then ever less often.
- **A reset can be taken back.** "Undo reset" stands in its place until something else is changed, in this theme or another, also after a reload, and brings back the filters and the sectors exactly.
- **A filter is called what its source measures, and says what it is not** (the owner, 2026-12-30). A forecast of earnings per share is not one of profit, insiders who bought are people and not shares, and a period the source does not give is "period not given". A second line under "Measures" says it. A return from a filing shows its own sum on the company's card, so a reader can check it. Where the newest filing does not state the twelve months itself, the yearly report they start from has a link of its own beside it. A second number from another source stands on its own line with that source, so no source is read as covering both.
- **A source that may not be read any more is said to be so, and its numbers are gone from the screen.** Finviz closes its screener pages to programs, so nothing asks it for anything since 2026-12-30, and because nothing found allows showing what was read before, its numbers are hidden everywhere (the owner). A hidden number is not known: it is never a zero, it drops nobody and passes nobody. One line under the header says so. The US company list and the industries come from the SEC's files and our own filing, and that line says how many companies still lean on Finviz's last list, or names its day while the SEC's files are not read yet. A filter whose only source it was cannot be added, and says that no other free source was found. A sector row that turns on such a number says that it is not known for US-listed companies. Without a number for its dividend or cash a company is not known, like anywhere else: the filing can use another name for it. Its prices were replaced by those of CNBC and Yahoo, and where neither has one by the SEC's own, two to six weeks old: counted in the line under the header, and with their day wherever a number turns on one.
- An open company links to its page on Google Finance, in a new tab. The exchange code is one Google itself lists; where ours cannot be matched to one for certain there is no button.
- The file has the link to the theme and the page behind it in two columns of their own.
- A mark for each point: tall passes, short and red fails, a flat line is not known. The shape says it without the colour, and the table does it with a filled cell, red text and a hatched cell.
- Full screen is the same funnel beside a table: sort by any point, search, download. Escape returns.
- It hides to a tab at the edge that still says how many passed and how many are not known. On a stage under 1160px it lies over the theme and starts closed, so the theme is never squeezed.
- The framework's levels are kept for every theme, the sector choices for each theme. "Reset" shows only when something was changed.
- The scope ("Over $2bn") is short in the panel, and in full screen names every market that is read at home, once it has been read ("Over $2bn, US-listed, Taiwan and Europe"). The open Market row names them too. The scope and the day of the numbers (on the Data button) are in the header, always. A company a source names outside that scope is listed as "outside our numbers", with dashes.
- Which companies sit in a sector is a reviewed file (`screen_map.json`, `frameworks/screener/THEME_BOARD.md` §11). A theme that is not in it yet has a panel that says no companies are linked to it. An older engine shows no panel, never an empty one.
- An open panel asks for the numbers again by itself, and what is open in it stays open. When the first collection failed it says when the next try is, because there is nothing for the reader to press.

## 11. Price tiles (the pulse strip)

`SubjectPulse.tsx` draws one tile per subject for a wire that declares `pulse:`; `src/lib/pulseTile.ts` owns
every word on it. The reader is someone who trades or follows the market, not someone who knows our sources.

- **Four questions, in the order a commodity desk asks them:** what does it cost and is it moving; how has
  the year gone (the line and "Past year"); is supply tight or plentiful; which way are the big funds betting.
  Then our own last call and Run full. A fifth line needs a reason stronger than "we have the data".
- **Words on the tile, numbers on hover.** "Heavy bets on a fall", not "spec -205.9K (-19.3K w/w)". Source
  names, dates, contract months and sizes belong in the line's tooltip. Units are said the way people say them
  ("$5.48 a pound").
- **A missing number is a missing line.** Never a zero, a dash or a guess. A move of 0% from an engine that
  does not say whether the session has ended (`price.settled`) is not shown: it is a close compared with itself.
- **`--price-up` / `--price-down` mean "the price rose" / "the price fell", and nothing else**, always with
  ▲ / ▼. Supply and funds stay in plain text ink: tight supply is good for a holder and bad for a buyer. Never
  use `--good` for a rise; it follows the swarm's accent. An unchanged price has no color and no arrow.
- The order and headings come from the pulse config (`group`), not from the component.

## 12. Lists, labels and answers

Agreed on 2026-12-29 after a sweep of every screen. Each rule names the screen that broke it.

- **A label earns its place by telling rows apart.** If nearly every row carries the same word, the word is
  wrong or belongs above the list. (The news list wore "RSS" and "first-party" on almost every line.)
- **One row, one line of facts.** A list row is: how much it matters, what happened, and one short line of
  what, who and when. Everything else is in the row's tooltip or in the detail it opens. (`EventRail`,
  `lib/eventRow.ts`; memory cards, `memoryCardFacts`.) Two rows that read the same must say what makes them two.
- **Say what is missing, not what is there.** A checklist shows a short bar for the whole, then only the
  missing and the old items, grouped by how much they matter. What is in place is one folded line.
  (`DataCoverage`, `lib/documents.ts`: "Must have", "Should have", "Nice to have".) What the engine fetches
  itself is never asked for: the live price is shown as a number, and is on the list only when it could not
  be had, with what to do about it.
- **Filters wait behind one button.** A list opens on search, order and "Filter · N". The panel holds every
  filter, and while it is closed one line says what the list is narrowed to, with Clear. A hidden filter
  must never look like an empty or complete list.
- **A tab a person can press has a name.** The selected swarm tab keeps its name at every width. The app
  name gives way first (1200px), then the names of the tabs you are not on (1100px).
- **Never cut a card to fit.** A card in a scrolling column keeps its height (`flex: none`), and the column
  says how many more are below. Cutting text in half is not a layout.
- **One class name, one owner.** Every stylesheet is on the page at once, so a name used in two files mixes
  two designs. `lib/styleClashes.test.ts` fails the build on it.
- **Open on the answer.** Picking a company or a commodity opens the call, not the diagram of how it was made.
  The page reads top to bottom: the verdict and its reason, the prices on one line, what each check found,
  the biggest risk, and what to look at next. How it ran is a tab beside it, and it comes up by itself only
  while a run is under way. (`AnswerStage`, `effectiveResearchView`.) A run with no call yet says so in one
  line and shows the diagram.
- **A price range is a line, not a list of numbers.** Floor, likely value, ceiling and today's price sit on
  one scale, each with its chance. Labels that would touch move to their own row; none is dropped, and a
  price outside the range is drawn outside it. (`PriceTrack`, `pricePicture`, `placeLabels`.)
- **Draw only what was measured.** A finding is For, Mixed or Against, so it is one of three places. A force
  on a commodity has a direction and no size, so every bar has the same length. Never let a longer bar
  suggest a number that nobody recorded. "Not checked" is its own state, never "Mixed".
- **One call, one wording.** The tile, the page and the report read the call from the same field after the
  second look has been applied. Two screens that disagree about one call are a bug in the data path, not in
  the label. (`resolveDisplayFields`.)
- **Compare like with like on one scale.** Calls are one chart: every company's move since its call on the same
  line, grouped by whether it went our way, against us, or barely moved. A name we only watch took no side, so
  its bar is grey whatever the price did. Records, settings and past versions wait behind ⋯. (`callChart`.)
- **Say how far, not only where.** A watched price is a distance: "8% above your price of $328", drawn from one
  fixed mark so a whole list reads down it. A name with no buy price says so and offers to set one. A row gets a
  coloured chip only when something happened to it. (`closeness`, `barSpan`, `lookWords`.)
- **A report opens on what it decided.** The header says whose report it is, which one and from when. Under it: one
  line if some figures are not yet proven, the call with its price line, then the text one part at a time. Notes on
  how the file was made are folded at the end; a correction never is. Downloads keep the untouched file.
  (`openReport`, `ReportCall`.)
- **No paragraph explains the page.** Added 2026-12-30. The reader is a professional investor. A section
  goes from its heading straight to its content: no sentence under a heading says how to read a chart,
  who a kind of source is, or how we worked a number out. What a chart needs in order to be read is its
  own key, column heads and labels. A caveat that has to stay (ours and not a source's, unverified, not
  a ranking) is a tag of a few words on the thing it qualifies. How a number was worked out is a tooltip
  on that tag or key, or one closed fold on the page that lists the sources, and the picture never
  depends on it. What stays in plain sight is what §4 already keeps: how old the numbers are, how
  complete they are, and anything the person can act on. (The themes desk had a paragraph under every
  heading and a box telling an investor what a venture capital firm is. The owner: "remove fluff and
  make pages cleaner so we set the best format". `ThemeReader`, `HypeCycleView`, `ThemeSourcesView`.)
  The same holds in a panel, a form and a dialog. A line under a control that says what the control does
  is that control's tooltip. A line that says what happens behind the scenes (what is saved, what is
  reused, what never runs by itself) is a tooltip on the button that does it. What stays in words is a
  warning that changes the outcome (no currency so no price, read-only, outside the range that was
  tested), the price before a paid step, and an empty state of one short sentence. (`CallsTracker`,
  `ValuationPlayground`, `ThesisPlanPanel`, `DataNeedsDockView`, `WatchComposer`, `SignalIntake`.)
- **A summary card is a picture and a few words.** Added 2026-12-30. A card at the top of a page shows
  one fact as its best small picture, with a label and at most a line of words: a bar of the counts, the
  curve with one dot. Sentences belong in the section the card points to. (`AgreementBar`,
  `HypeMiniCurve`.)

## 13. The globe (How it ran, Globe)

The map of checks on a sphere: `GlobeStage` (what a person does with it), `globe/globeRenderer.ts` (the
drawing), `lib/globe-layout.ts` and `lib/globeView.ts` (where things are; tested).

- **Nothing to download on the click.** It is WebGL 2 written by hand and ships in the main bundle, about 12 KB
  compressed. It used to be a 3D library in a chunk of its own, 216 KB compressed, asked for on the first click:
  when that stalled, "Spinning up the globe…" stayed for good, and when it failed the whole page went blank. Do
  not bring back a 3D library or a loading screen here. (`e2e/globe.spec.ts` blocks every script and opens it.)
- **It always ends in a picture.** No WebGL 2: the Globe switch is off. Drawing fails, or the graphics card
  drops the picture more than three times: the flat map takes over (`globeFailed`).
- **Light means what the run did.** A check that finished lights its own land, a failed one turns it `--bad`, and
  one that never ran stays dark. The lights come on once, in the order the modules feed each other. Light runs
  along a line only while a run is live or while the line is pointed at. During a run the globe turns to the
  module at work.
- **Drawn on the graphics card, named on the page.** Module names, check names, verdicts and the Memo are page
  elements the drawing loop moves with `transform`, so they can be read, focused and clicked. One small texture
  holds the state of every check. A slow machine gets fewer pixels, never fewer frames (`sharpness`).
- **A live run replaces the graph object all the time.** The drawing is rebuilt only when `shapeOf` changes.
- **Reduced motion:** no wrap, no turn, no running light; the camera jumps. The keyboard always jumps (§3).
