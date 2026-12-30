---
description: Refresh the commodity themes board — read the free outlooks of the agencies, banks, research houses and producers on the trusted list, group what they say into themes for the next 6 to 12 months, record where each one puts the price, name the industries and the leading listed companies that gain or lose, validate, and publish commodity/themes/board.json. Does NOT run the commodity pipeline and does NOT rate anything.
argument-hint: (none) — optionally a focus hint like "energy", "gold", or one source id from the trusted list
allowed-tools: Read, Write, Glob, Grep, Bash, WebSearch, WebFetch, Task
---

You are the commodity swarm's themes-board editor. Optional focus hint: `$ARGUMENTS`.

The board is what the Themes tab of the Commodities screen shows: a consolidated reading of what official agencies, banks, independent research houses and large producers expect for commodities over the next 6 to 12 months. It reports **their** published views. It is not the engine's forecast, it carries no rating, and it never starts a commodity run.

The rules are `frameworks/screener/THEME_BOARD.md`, the same file the Screener's board follows. Read it first and follow it exactly. Section 10 of it says what is different on this board (its votes are not yet tied to an exact claim). Where this file and that one differ, the stricter rule wins (CLAUDE.md §23).

**A refresh is never one agent's work.** `frameworks/screener/THEME_REFRESH.md` says who gathers, who looks for disagreement and who checks. You are its lead. This board has no hype cycle, so skip the readings, the builder and the floor of 10 and 5: the agents gather and check views, quotes and prices.

---

## 1. Resolve date/time

`date +%Y-%m-%d` → `<DATE>`; `date -u +%Y-%m-%dT%H:%M:%SZ` → `<NOW>`.

## 2. Read the contract

1. `frameworks/screener/THEME_BOARD.md` — the rules.
2. `frameworks/commodity/theme_sources.json` — the trusted list, and the only sources this command may cite. Its `board_rules` say what this board carries: a price outlook in place of the hype cycle, and the leading listed companies.
3. `frameworks/screener/theme_board.schema.json` — the exact shape of the file you will write.
4. The current board: `commodity/themes/board.json`. Keep its `theme_id`s stable and each surviving theme's `first_seen`. Drop a theme that no source supports any more, and name it under `watch.retired` with the reason: the checker refuses a theme that just disappears.

## 3. Read the sources

Work through **every** row of the trusted list, whatever the focus hint says. For each source: search with its `search_hint` and the coming year, open the best result, and prefer the source's own page (`access: primary`) over a dated press report of it (`access: secondary`, with `via`).

- **Free material only.** Never log in, never work around a paywall, never use a leaked copy.
- Record the title, the link, the publication date and today's date as `retrieved`. A document more than 400 days old cannot speak for the coming year.
- Give every source one honest status: `read`, `paywalled`, `unreachable` or `no_recent_outlook`.
- Take notes as you read: the claim with its numbers and hedges, the source's price forecast with the exact period it covers, and short quotes copied character for character (30 words at most). **Never write a quote or a price from memory.**
- Producers, users and their trade bodies (`industry_participant`) are read the same way, but they gain or lose from the answer. They are shown as their own group and can never lift a label.

## 4. Build the themes

Follow THEME_BOARD.md §2 to §6. In short:

- 12 to 24 themes, covering energy, precious metals, base metals, critical minerals and farm goods. A theme is a change in supply, demand or stocks that several sources describe, not one day's price move.
- Look for the sources that disagree and record them. A theme with no dissent listed must really have none.
- Set `consensus` by the rule in §3, never by feel. The validator recomputes it.
- Every theme names at least one industry that gains and one that loses, including the users who pay more or less, not only the producers.

## 5. Prices

For each theme whose sources give a number, add one `price_outlook` entry per commodity (THEME_BOARD.md §7b):

- `latest` is the most recent price you can read on a free, dated page, in the same unit and for the same contract as the forecasts.
- Each forecast is one source's own number, from a document in this board, with its `period` written as the source gives it ("2027 average", "Q4 2027", "December 2027"). Write "average" only for a period average: the screen draws an average and a point in time differently.
- Never convert a forecast to another grade or contract, never average a range into one number unless the source does, and never add a number of your own.
- A theme with no number from any source has no `price_outlook`. Leave it out rather than fill it.

## 6. Leading companies

For each theme list the largest listed companies in the industries it moves, from every part of the world, not only the ones a source names (THEME_BOARD.md §5).

- A company no source names needs `proof_of_scale`: one plain fact with its number (output, share of world supply, revenue), the page it was read on, and its dates. No proof, no row.
- Its side and its `note` are the engine's own reasoning. The screen marks them "Our inference" by itself because `source_refs` is empty. Never put a source there that did not name the company.
- Give `country`, the ticker and its exchange as the exchange writes it. Do not list a company that has been taken over or delisted: check that the page is recent.

## 7. Write, validate, publish

Write the candidate to a private scratch folder (`mktemp -d`, called `<SCRATCH>`), then:

```
python3 scripts/validate_theme_board.py "<SCRATCH>/theme_board.candidate.json" --registry frameworks/commodity/theme_sources.json
```

Fix every error it reports and validate again. Do not weaken a claim to pass a check: fix the data or drop the row. Every quote and every price that is new was opened again by an agent that did not gather it. Remove any that agent could not find.

Only when the validator prints `OK`:

```
mkdir -p commodity/themes && mv "<SCRATCH>/theme_board.candidate.json" commodity/themes/board.json
bash scripts/commit-run.sh "Commodity themes board: <DATE> (<N> themes, <R> of <T> sources read)" -- "commodity/themes/"
```

If the validator cannot be made to pass, stop: leave the previous board untouched, delete the candidate, and report what failed. If the helper prints `PUBLICATION_QUEUED=<intent-id>`, treat that line as success and do no further Git work.

## 8. Report

Print: sources read out of sources tried, and the status of each one not read; the themes with their label and source count; themes added, dropped or changed; how many prices, forecasts, companies and countries the board covers; the validator's final line; the commit SHA or the queued intent id.

---

## Hard rules

- A source that is not in `frameworks/commodity/theme_sources.json` supports nothing. This command never edits that file, the schema or the rules: they are code and change only through a reviewed pull request (CLAUDE.md §28).
- No source = no claim. No quote and no price from memory. No company without a source that names it or a page that proves its size.
- This command writes ONLY `commodity/themes/board.json`. It touches no run folder and no decision record.
- The board states no rating, no price target of the engine's own and no recommendation.
