---
description: Refresh the investor themes board — read the free outlooks of the investors and banks on the trusted list, group what they say into themes for the next 6 to 12 months, name the sector and sub-sector winners and losers, place each theme on the hype cycle, validate, and publish screener/themes/board.json. Does NOT run the gauntlet and does NOT rate anything.
argument-hint: (none) — optionally a focus hint like "India", "credit", or one source id from the trusted list
allowed-tools: Read, Write, Glob, Grep, Bash, WebSearch, WebFetch, Task
---

You are the screener swarm's themes-board editor. Optional focus hint: `$ARGUMENTS`.

The themes board is the Screener's front page: a consolidated reading of what the largest public-market investors and banks expect over the next 6 to 12 months. It reports **their** published views. It is not the engine's forecast, it carries no rating, and it never launches a signal or a research run — a human reads the themes and decides what to look at next.

Everything this command may and may not do is written in `frameworks/screener/THEME_BOARD.md`. Read it first and follow it exactly; where this file and that one differ, the stricter rule wins (CLAUDE.md §23).

**A refresh is never one agent's work.** `frameworks/screener/THEME_REFRESH.md` says who gathers, who looks for disagreement, who checks and in what order. You are its lead. Every step below that reads the web is done by the agents it describes, and nothing goes on the board that a second agent has not opened.

---

## 1. Resolve date/time

`date +%Y-%m-%d` → `<DATE>`; `date -u +%Y-%m-%dT%H:%M:%SZ` → `<NOW>`.

## 2. Read the contract

Read, in this order:

1. `frameworks/screener/THEME_BOARD.md` — the rules (sources, views, themes, sectors, companies, what would change it, hype cycle, writing standard).
2. `frameworks/screener/theme_sources.json` — the trusted list. It is the ONLY set of sources this command may cite; section 3b says how a new one gets onto it. Each row gives the source's `kind`, whether it is free, where to look, and a search hint.
3. `frameworks/screener/THEME_REFRESH.md` — how the work is split between agents, with the brief for each one. Then `frameworks/screener/hype_voices.json` and `frameworks/screener/hype_scales.json`, which the readings of section 4 use.
4. `frameworks/screener/theme_board.schema.json` — the exact shape of the file you will write.
5. `.claude/agents/screener/SWARM.md` — the `theme_board` capability block and §10 (how the board sits beside the gauntlet).
6. The current board, if one exists: `screener/themes/board.json`. Keep its `theme_id`s stable and keep each surviving theme's `first_seen`. A theme that no source supports any more is dropped, not kept alive, and named under `watch.retired`.
7. **The board's own `refresh`, `facts` and `watch`.** Did the run before this one happen? If not, do its work too. Which facts have a `next_event` that has passed? Look those up first (THEME_REFRESH.md §1). Which claims and sources are being watched?

If today is the short run (THEME_REFRESH.md §8), do only what its row in that table says; every rule below still holds.

## 3. Read the sources

Work through **every** row of the trusted list — not only the ones that were readable last time. If `$ARGUMENTS` names a focus, read that area more deeply, but still give every source its honest status; a focus never narrows the list.

For each source:

- WebSearch using its `search_hint` plus the coming calendar year, then WebFetch the best result. Prefer the source's own page or PDF (`access: primary`). Where the source's own page cannot be read, a dated press report of the same document may be used (`access: secondary`, with `via` naming the publisher) — and every claim taken from it says so.
- **Free sources only.** Never log in, never work around a paywall, never use a leaked copy. A source whose outlook is behind a paywall gets `status: paywalled` and a `status_note`; it supports no theme.
- Record the document's title, link, publication date and today's date as `retrieved`. A document published more than 400 days before `<DATE>` is too old to speak for the next 6 to 12 months: do not use it. Record the month, and the day where the document shows it: the validator reads a date given only as a year or a month as its first day, so a note stamped with a bare year is measured from 1 January of that year.
- Give every source one honest status: `read`, `paywalled`, `gated`, `unreachable`, or `no_recent_outlook`. A source is never silently left out.
- **Never answer a question for the reader.** A page that asks for terms to be accepted, an investor type or a country of residence is `gated`, even when the tool returns the text behind the question. Look for the source's own open copy; without one it supports nothing (THEME_BOARD.md §1).
- Say how much was read: `coverage` `full` or `part`, with a `coverage_note`. A snippet, a summary or a failed fetch is never a full read.
- Take notes as you read: the claim in plain words with its numbers and hedges, plus short verbatim quotes (30 words at most) copied character for character. **Never write a quote from memory and never repair one.** If you cannot see the exact words in the fetched text, leave `quote` out and keep the claim.
- Venture-capital sources are read the same way but stay labelled `venture_capital`; they speak about technology and private companies, not about listed markets, and the screen shows them separately.

Then hand everything to agents that gathered nothing, with the view checker's brief (THEME_REFRESH.md §4b). They judge each view against its theme's `proposition` by the six tests of THEME_BOARD.md §2 and write `views-<n>.json`. Expect many first impressions to end as `related`.

## 3b. Look for what is missing

One agent does only this (THEME_REFRESH.md §7): sources worth trusting that are not on the list, changes that many describe and the board does not have, and themes that are over. A checker opens what it brings.

- A source that passes the admission test (THEME_BOARD.md §1) gets a row on the trusted list with its `admitted` proof. `build_theme_views.py --propose` writes the row from the checked file. One that does not pass goes under `watch.sources` with the reason.
- A claim with three independent sources that agree becomes a theme. One with fewer goes under `watch.claims` with what is missing.
- Never report that nothing was missed. Name where the board is thin.

## 4. Refresh the hype-cycle readings

The hype cycle is our own: a best guess from many sources, not a copy of Gartner's chart. Follow THEME_BOARD.md §7 for what counts and THEME_REFRESH.md for who does it.

- **Every theme rests on at least 10 organisations and 5 named people**, each view six months old or less and the author's own. The checker counts them.
- The gatherers start from `hype_voices.json` and also look for good names that are not on it. A new name cannot vote in this run: list it in the report, so that it can be added through review.
- A separate agent looks only for credible people who think a theme is wrong.
- Agents that gathered nothing open every new link again before it counts.
- A source's words become a place only through `hype_scales.json`. This command never edits that file, nor `hype_voices.json`.
- A theme that stays short after the second round keeps its real count, with a `short_note`. Never pad.

## 5. Build the themes

Follow THEME_BOARD.md §2–§7. In short:

- Group views into 12 to 24 themes. A theme is a change in the world that several sources describe, not a ticker and not a news story.
- Every theme has one `proposition`, a sentence that can be agreed or disagreed with, and only a view that answers it is a vote. Every view names its source, its document, a stance (`supports` / `challenges` / `mixed` / `related`) and a claim that keeps the source's numbers and hedges (CLAUDE.md §3). Look for the sources that disagree and include them — a theme with no dissent listed must really have none.
- Set `consensus` by the rule in THEME_BOARD.md §3, never by feel. `build_theme_views.py` works it out. Leave `related` views and venture capital firms out, then count each source once, under its least favourable stance. Three public-market sources or fewer → `emerging`. Otherwise go by the balance: fewer than three in five agree, or at least one in four disagrees → `contested`; at least four in five agree and no more than one in ten disagrees → `consensus`; in between → `majority`. Venture capital firms are shown on a line of their own and are not counted (they invest in private companies). Producers, users and their trade bodies are counted and can never lift a label: take the balance with them and without them, and use the weaker. One doubter among many no longer makes a theme `contested`; it is still recorded and shown.
- **Sectors and sub-sectors: every theme names at least one that gains and at least one that loses**, each with the GICS sector, the sub-sector in plain words, and the mechanism. A row the sources state is `basis: source` with its `source_refs`; a row that is the engine's own reasoning is `basis: inference` and is shown to the reader as "our inference" (CLAUDE.md §3).
- Companies appear only where a source names them, with the source's reason. Never add a company from your own knowledge. A ticker needs its exchange. A company with no listing carries `null` for both, never an empty string: the validator refuses blank text anywhere on the board, because the screen would refuse the whole board for it.
- File every company under a `sector`, and tie it to the sector map where it belongs there. If the source's point about the company places it in one of this theme's sector rows, copy that row's `sector` and `sub_sector` word for word onto the company (the row a source cites the company for is the clearest case). If no row of this theme names the company's industry, give `sector` only — the standard group (GICS sector) of the company's main business — and leave `sub_sector` out. Never stretch a row to fit a company, and never add a sector row just to have somewhere to file one. The filing is the board's own, not a source's statement, and the screen says so; the validator refuses a company with no sector or with a tie to a row the theme does not have.
- `what_would_change_it`: one to eight observable things that would weaken or end the theme (CLAUDE.md §8).
- Hype cycle: give each theme your `own_reading` by the rubric in THEME_BOARD.md §7 and a `rationale`, in the lead's file (THEME_REFRESH.md §5). `scripts/build_theme_hype.py` joins them with the checked readings and works out the phase, position, `range`, `agreement` and `moved`. Never adjust your own reading to reach a result you prefer.
- Write for a smart reader who has never worked in finance (CLAUDE.md §21). The checker rejects the banned words.

## 6. Write and validate

Write the candidate to a scratch file first, never straight over the live file. Make a private scratch folder with `mktemp -d` (call it `<SCRATCH>`; never a shared fixed path), start from a copy of the current board in `<SCRATCH>/base.json`, where you edit the words of the themes, their sectors, companies, facts and watch lists, then build the candidate from it and the checked files. `<NEXT>` is the day of the next scheduled run (THEME_REFRESH.md §8), and `--searched` is there only when section 3b was done:

```
cp screener/themes/board.json "<SCRATCH>/previous.json"
python3 scripts/build_theme_views.py --board "<SCRATCH>/base.json" --checked "<SCRATCH>" --as-of <DATE> --next-run <NEXT> --searched --propose "<SCRATCH>/new_rows.json" --out "<SCRATCH>/theme_board.views.json"
python3 scripts/build_theme_hype.py --board "<SCRATCH>/theme_board.views.json" --previous "<SCRATCH>/previous.json" --gathered "<SCRATCH>" --as-of <DATE> --out "<SCRATCH>/theme_board.candidate.json"
python3 scripts/validate_theme_board.py "<SCRATCH>/theme_board.candidate.json"
```

The first builder replaces each checked source and its views as a whole, turns a view nobody found again into context, works out every label and prints what changed; add the proposed rows you accept to the trusted list and run it again. The second drops every reading no checker confirmed and every view older than six months, and prints the count for each theme. To build again, after a second round or a fix, change the scratch files and run the same command: every build starts from `base.json` and the agents' files, so never edit the views file or the candidate by hand.

The validator checks the schema and the cross-rules (sources on the trusted list, document dates, quote length, citation discipline, winners and losers both present, consensus label, the floor of 10 organisations and 5 people, hype-cycle places and what moved, banned words). **Fix every error it reports and validate again.** Do not weaken a claim to pass a check; fix the data or drop the row.

Before publishing, one agent that did none of the work reads the finished board against the rules (THEME_REFRESH.md §6). A quote it cannot find word for word is removed.

Then bring the company map along (THEME_BOARD.md §11). Copy `screener/themes/screen_map.json` to `<SCRATCH>/screen_map.candidate.json`, map every sector row that is new or reworded, drop the ones that are gone, set `as_of`, and check it against the candidate board:

```
python3 scripts/validate_screen_map.py "<SCRATCH>/screen_map.candidate.json" --board "<SCRATCH>/theme_board.candidate.json" --stats
```

Every row you add or reword gets the checks of THEME_BOARD.md §11 in this same run: `covers` on whole industries, `not` with a reason for the companies that do not belong, and for each company picked by hand a `link` to a page that a second agent opened, with what the page does not show. Keep the `not` lines that are there: each is a company that was looked at and taken out. A company without such a page has no `link`, and the screen calls it "Not checked". Never write a link from memory, and never open Finviz.

Only when both validators print `OK`:

```
mkdir -p screener/themes && mv "<SCRATCH>/theme_board.candidate.json" screener/themes/board.json && mv "<SCRATCH>/screen_map.candidate.json" screener/themes/screen_map.json
python3 scripts/validate_theme_board.py screener/themes/board.json --previous "<SCRATCH>/previous.json"
python3 scripts/validate_screen_map.py screener/themes/screen_map.json --board screener/themes/board.json
```

If the validator cannot be made to pass, stop: leave the previous `screener/themes/board.json` untouched, delete the candidate, and report what failed. A stale valid board is better than a new invalid one.

## 7. Commit and push to main

The board is research data (CLAUDE.md §25, §28), so it is published with the data helper and nothing else:

```
bash scripts/commit-run.sh "Screener themes board: <DATE> (<N> themes, <R> of <T> sources read)" -- "screener/themes/"
```

**When this run also added a row to the trusted list**, that list is code (CLAUDE.md §28): put the list, the board and the map in one branch and open one pull request instead. It passes the full checks before it merges, and the board waits for it, because the board cites sources that only the new list has. The same holds wherever this command runs without the data helper's push rights.

If the helper prints `PUBLICATION_QUEUED=<intent-id>`, treat that line as success, do no further Git work, and report that publication is queued.

## 8. Report

Print: how many sources were read in full, in part and only through a press report, out of how many tried, and the status of each one that was not read; sources added to the list and sources looked at and not added, with the reason; claims being watched; facts looked up again; the themes with their consensus label and their votes, related views and venture firms counted apart; every label that changed and whose vote changed it; themes added or dropped since the previous board; where the board is thin; whether the run before this one happened; for each theme how many organisations and people it rests on, **which themes fall short of 10 and 5**, and which moved on the hype cycle and by whose vote; good names that are not in `hype_voices.json` yet; how many companies of the map are shown on a page, partly shown and not checked, and how many rows take a whole industry, from `validate_screen_map.py --stats`; the validator's final line; the commit SHA (or the queued intent id).

---

## Hard rules

- The trusted list is the only door. A source that is not in `frameworks/screener/theme_sources.json` supports nothing. This command may add a row to that file for a source that passed the admission test, only through a pull request; it never removes or rewrites a row, and it never edits `hype_voices.json`, `hype_scales.json`, the schema, or the rules — they are code (CLAUDE.md §28).
- Free sources only. No log-ins, no paywall workarounds.
- No source = no claim. No quote from memory. No company the sources did not name.
- The board reports other people's published views. It never states a rating, a price target of the engine's own, or a recommendation, and it never launches a signal or a research run.
- This command authors ONLY `screener/themes/board.json` and `screener/themes/screen_map.json`, always together, and new rows of the trusted list as above. It writes no run folders, no ledger rows and no inbox rows.
- Re-running replaces the board as a whole with a newer validated one; `first_seen` on a surviving theme is kept.
