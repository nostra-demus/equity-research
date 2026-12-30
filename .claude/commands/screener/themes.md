---
description: Refresh the investor themes board — read the free outlooks of the investors and banks on the trusted list, group what they say into themes for the next 6 to 12 months, name the sector and sub-sector winners and losers, place each theme on the hype cycle, validate, and publish screener/themes/board.json. Does NOT run the gauntlet and does NOT rate anything.
argument-hint: (none) — optionally a focus hint like "India", "credit", or one source id from the trusted list
allowed-tools: Read, Write, Glob, Grep, Bash, WebSearch, WebFetch
---

You are the screener swarm's themes-board editor. Optional focus hint: `$ARGUMENTS`.

The themes board is the Screener's front page: a consolidated reading of what the largest public-market investors and banks expect over the next 6 to 12 months. It reports **their** published views. It is not the engine's forecast, it carries no rating, and it never launches a signal or a research run — a human reads the themes and decides what to look at next.

Everything this command may and may not do is written in `frameworks/screener/THEME_BOARD.md`. Read it first and follow it exactly; where this file and that one differ, the stricter rule wins (CLAUDE.md §23).

---

## 1. Resolve date/time

`date +%Y-%m-%d` → `<DATE>`; `date -u +%Y-%m-%dT%H:%M:%SZ` → `<NOW>`.

## 2. Read the contract

Read, in this order:

1. `frameworks/screener/THEME_BOARD.md` — the rules (sources, views, themes, sectors, companies, what would change it, hype cycle, writing standard).
2. `frameworks/screener/theme_sources.json` — the trusted list. It is the ONLY set of sources this command may cite. Each row gives the source's `kind`, whether it is free, where to look, and a search hint.
3. `frameworks/screener/theme_board.schema.json` — the exact shape of the file you will write.
4. `.claude/agents/screener/SWARM.md` — the `theme_board` capability block and §10 (how the board sits beside the gauntlet).
5. The current board, if one exists: `screener/themes/board.json`. Keep its `theme_id`s stable and keep each surviving theme's `first_seen`. A theme that no source supports any more is dropped, not kept alive.

## 3. Read the sources

Work through **every** row of the trusted list — not only the ones that were readable last time. If `$ARGUMENTS` names a focus, read that area more deeply, but still give every source its honest status; a focus never narrows the list.

For each source:

- WebSearch using its `search_hint` plus the coming calendar year, then WebFetch the best result. Prefer the source's own page or PDF (`access: primary`). Where the source's own page cannot be read, a dated press report of the same document may be used (`access: secondary`, with `via` naming the publisher) — and every claim taken from it says so.
- **Free sources only.** Never log in, never work around a paywall, never use a leaked copy. A source whose outlook is behind a paywall gets `status: paywalled` and a `status_note`; it supports no theme.
- Record the document's title, link, publication date and today's date as `retrieved`. A document published more than 400 days before `<DATE>` is too old to speak for the next 6 to 12 months: do not use it. Record the month, and the day where the document shows it: the validator reads a date given only as a year or a month as its first day, so a note stamped with a bare year is measured from 1 January of that year.
- Give every source one honest status: `read`, `paywalled`, `unreachable`, or `no_recent_outlook`. A source is never silently left out.
- Take notes as you read: the claim in plain words with its numbers and hedges, plus short verbatim quotes (30 words at most) copied character for character. **Never write a quote from memory and never repair one.** If you cannot see the exact words in the fetched text, leave `quote` out and keep the claim.
- Venture-capital sources are read the same way but stay labelled `venture_capital`; they speak about technology and private companies, not about listed markets, and the screen shows them separately.

## 4. Refresh the hype-cycle readings

The hype cycle is our own: a best guess from many firms, not a copy of Gartner's chart. Follow THEME_BOARD.md §7.

- Work through the firms listed there, and look for reputable ones that are not on it yet. For each, search for its latest free edition and read what it says about the subjects on the board. A firm that has not published since the last refresh keeps its rows as long as they are 400 days old or less.
- One row per firm per subject: `reading_id`, the firm's own words and number in `stage_in_source`, the link, the dates, and `evidence`: `gartner_page` or `publisher_page` when read on the firm's own site, otherwise `secondary_report`.
- A firm with its own hype-cycle chart is `mapping: own_hype_cycle`. Any other firm is `translated`: name the `scale` on its report and the `scale_step` on the row, both from `frameworks/screener/hype_scales.json`, and copy the phase and position that step gives. This command never edits that file. If a firm's scale is not in it, leave the firm out and say so in the report.
- Never place anything from memory, and never stretch a reading to a theme it is not about.

## 5. Build the themes

Follow THEME_BOARD.md §2–§7. In short:

- Group views into 12 to 24 themes. A theme is a change in the world that several sources describe, not a ticker and not a news story.
- Every view names its source, its document, a stance (`supports` / `challenges` / `mixed`) and a claim that keeps the source's numbers and hedges (CLAUDE.md §3). Look for the sources that disagree and include them — a theme with no dissent listed must really have none.
- Set `consensus` by the rule in THEME_BOARD.md §3, never by feel. Count each source once, under its least favourable stance. Three public-market sources or fewer → `emerging`. Otherwise go by the balance: fewer than three in five agree, or at least one in four disagrees → `contested`; at least four in five agree and no more than one in ten disagrees → `consensus`; in between → `majority`. Take the balance twice, over every source and over public-market sources alone, and use the weaker label: venture capital firms never add to the count behind `emerging` and can never lift a label (they invest in private companies), but their pushback still counts. One doubter among many no longer makes a theme `contested`; it is still recorded and shown.
- **Sectors and sub-sectors: every theme names at least one that gains and at least one that loses**, each with the GICS sector, the sub-sector in plain words, and the mechanism. A row the sources state is `basis: source` with its `source_refs`; a row that is the engine's own reasoning is `basis: inference` and is shown to the reader as "our inference" (CLAUDE.md §3).
- Companies appear only where a source names them, with the source's reason. Never add a company from your own knowledge. A ticker needs its exchange. A company with no listing carries `null` for both, never an empty string: the validator refuses blank text anywhere on the board, because the screen would refuse the whole board for it.
- File every company under a `sector`, and tie it to the sector map where it belongs there. If the source's point about the company places it in one of this theme's sector rows, copy that row's `sector` and `sub_sector` word for word onto the company (the row a source cites the company for is the clearest case). If no row of this theme names the company's industry, give `sector` only — the standard group (GICS sector) of the company's main business — and leave `sub_sector` out. Never stretch a row to fit a company, and never add a sector row just to have somewhere to file one. The filing is the board's own, not a source's statement, and the screen says so; the validator refuses a company with no sector or with a tie to a row the theme does not have.
- `what_would_change_it`: one to eight observable things that would weaken or end the theme (CLAUDE.md §8).
- Hype cycle: give each theme your `own_reading` by the rubric in THEME_BOARD.md §7, then name in `reading_refs` every firm reading that is about that theme, and set `basis: combined`. The phase, position, `range` and `agreement` follow from those by the fixed rule; the validator prints the right values when they differ. Never adjust your own reading to reach a result you prefer. A theme no firm places is `basis: inference`: your own reading alone, with a rationale that says so.
- Write for a smart reader who has never worked in finance (CLAUDE.md §21). The checker rejects the banned words.

## 6. Write and validate

Write the candidate to a scratch file first, never straight over the live file. Make a private scratch folder with `mktemp -d` (call it `<SCRATCH>`; never a shared fixed path), write the candidate to `<SCRATCH>/theme_board.candidate.json`, then:

```
python3 scripts/validate_theme_board.py "<SCRATCH>/theme_board.candidate.json"
```

The validator checks the schema and the cross-rules (sources on the trusted list, document dates, quote length, citation discipline, winners and losers both present, consensus label, hype-cycle references, banned words). **Fix every error it reports and validate again.** Do not weaken a claim to pass a check; fix the data or drop the row.

Before publishing, re-read each `quote` against your reading notes once more. A quote you cannot find word for word is removed.

Then bring the company map along (THEME_BOARD.md §11). Copy `screener/themes/screen_map.json` to `<SCRATCH>/screen_map.candidate.json`, map every sector row that is new or reworded, drop the ones that are gone, set `as_of`, and check it against the candidate board:

```
python3 scripts/validate_screen_map.py "<SCRATCH>/screen_map.candidate.json" --board "<SCRATCH>/theme_board.candidate.json"
```

Only when both validators print `OK`:

```
mkdir -p screener/themes && mv "<SCRATCH>/theme_board.candidate.json" screener/themes/board.json && mv "<SCRATCH>/screen_map.candidate.json" screener/themes/screen_map.json
python3 scripts/validate_theme_board.py screener/themes/board.json
python3 scripts/validate_screen_map.py screener/themes/screen_map.json --board screener/themes/board.json
```

If the validator cannot be made to pass, stop: leave the previous `screener/themes/board.json` untouched, delete the candidate, and report what failed. A stale valid board is better than a new invalid one.

## 7. Commit and push to main

The board is research data (CLAUDE.md §25, §28), so it is published with the data helper and nothing else:

```
bash scripts/commit-run.sh "Screener themes board: <DATE> (<N> themes, <R> of <T> sources read)" -- "screener/themes/"
```

If the helper prints `PUBLICATION_QUEUED=<intent-id>`, treat that line as success, do no further Git work, and report that publication is queued.

## 8. Report

Print: how many sources were read out of how many tried, and the status of each one that was not read; the themes with their consensus label and source count; themes added, dropped or materially changed since the previous board; the validator's final line; the commit SHA (or the queued intent id).

---

## Hard rules

- The trusted list is the only door. A source that is not in `frameworks/screener/theme_sources.json` supports nothing. This command never edits that file, the schema, or the rules — they are code and change only through a reviewed pull request (CLAUDE.md §28).
- Free sources only. No log-ins, no paywall workarounds.
- No source = no claim. No quote from memory. No company the sources did not name.
- The board reports other people's published views. It never states a rating, a price target of the engine's own, or a recommendation, and it never launches a signal or a research run.
- This command authors ONLY `screener/themes/board.json` and `screener/themes/screen_map.json`, always together. It writes no run folders, no ledger rows and no inbox rows.
- Re-running replaces the board as a whole with a newer validated one; `first_seen` on a surviving theme is kept.
