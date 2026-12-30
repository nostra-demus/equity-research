# Refreshing a themes board

How every refresh runs, on its schedule or by hand, for `/screener:themes` and `/commodity:themes`. The rules for the content are in `THEME_BOARD.md`; this file says who does what, in what order, and what stops a bad board. The page format is in `ui/web/DESIGN.md`; nothing here repeats it.

**Never do a refresh with one agent.** The agent that finds a source is not the one that confirms it.

| Step | Who | Writes |
| --- | --- | --- |
| 1. Plan | The lead (the command itself) | the scratch folder and the split |
| 2. Gather | Several gatherers in parallel, about 3 themes each | one `gather-<n>.json` each |
| 3. Look for what is missing | One agent that only looks for disagreement (two when there are more than a dozen themes), and one that only looks for new sources and new themes (section 7) | `dissent-<n>.json`, `scout.json` |
| 4. Check at the source | Checkers who gathered nothing | one `check-<n>.json` each for the readings, one `views-<n>.json` each for the views |
| 5. Build | `scripts/build_theme_views.py`, then `scripts/build_theme_hype.py` | the candidate board |
| 6. Fill the gaps | One more round of 2 and 4, for the themes still short | more files of both kinds |
| 7. Check the whole | `scripts/validate_theme_board.py`, then one format checker | a pass, or a list to fix |
| 8. Publish | The lead | the board and, for the Screener, its company map |

A refresh changes **the board file and, for the Screener, the company map** (`screener/themes/screen_map.json`, `THEME_BOARD.md` §11), which are published together. It may also **add a row to the trusted list** when a source passes the admission test (`THEME_BOARD.md` §1), and then everything goes in one pull request that passes the full set of checks, because the list is code (CLAUDE.md §28). It never edits `hype_voices.json`, `hype_scales.json`, the schema, the checker or the rules, and it never removes a source from the list to improve a count. A hype-cycle voice worth adding is named in the lead's report.

The commodity board has no hype cycle. It uses steps 1 to 4, 7 and 8 for its views and prices, and skips the readings.

## 1. The lead

1. Make a private scratch folder (`mktemp -d`). Save the current board there as `previous.json`. On a branch that already carries a new board, that is main's board, and the candidate is checked with `--previous`.
2. Refresh the views first (sections 1 to 6 of `THEME_BOARD.md`): split the trusted list between gatherers, about 12 sources each, then hand what they bring to other agents with the view checker's brief (section 4b). `scripts/build_theme_views.py` puts the checked files on a copy of the current board, `theme_board.views.json`. Themes keep their ids; a new theme needs no `hype_cycle` yet, only an `own_reading` and a `rationale` in `lead.json`.
   - **A lopsided theme is read twice.** Where a full run finds ten times more agreement than disagreement, one more agent reads all of the theme's votes without being told how they were counted, and one more search starts from neutral words and then looks for the other side by name.
   - **Look up every fact again** whose `next_event` has passed, before any view is judged: a vote on the policy rate means nothing against last month's rate.
3. Then the readings. Split the themes so that themes with the same sources go to one agent.
4. Start the gatherers and the disagreement agent **in the same message**, so they run together. Give each one the brief below, its themes, the scratch folder and the date. Use `general-purpose` agents.
   - **Pages are limited.** The agents share one allowance (400 opened pages an hour and 1,000 searches a turn when this was written). Plan about 12 agents an hour. An agent that is refused a page stops opening pages, saves, and lists what it did not reach; the lead sends those rows to a new round an hour later. Nobody retries in a loop.
5. When they finish, split all new and changed rows between checkers, about 40 rows each. Never give a row to the agent that gathered it, and never tell a checker what answer is expected.

## 2. The gatherer's brief

> You are finding out how far each of your themes has run, from people and organisations worth trusting. Read `frameworks/screener/THEME_BOARD.md` §7, `hype_scales.json` and `hype_voices.json` first, then the theme's entry on the current board.
>
> **For each theme bring at least 10 organisations and 5 named people**, counting the rows already on the board that are still fresh. Aim for 12 and 6, because the checkers will refuse some.
>
> A row counts only when all of these hold:
> - It says **how far the story has run**, not just whether the author likes it. "We are overweight" is not a reading. "4% of factories have done this", "the most crowded trade", "we are in the first year of a ten-year build" are.
> - It is **about this theme**. Do not stretch.
> - The view itself is **six months old or less**, measured from the day the author published it, not from the day someone wrote about it.
> - It is **the author's own** survey, data, chart or judgement. A firm repeating another firm's numbers is the other firm's reading.
> - You **opened the page** and saw the words. Copy the quote character for character, 30 words at most. If the tool gives you a summary, ask it for the exact sentence. No quote from memory, and none repaired.
>
> **An organisation** must be one whose job is to know: an official body or statistics office, a central bank, a bank or fund house with a survey or its own data, a research or consulting firm that says how it measured, a university centre. A trade body counts for figures it collects, not for its opinion. Not: market-size report mills, blogs written for search engines, anonymous newsletters, or a vendor's survey that does not say who was asked.
>
> **A person** must be a named expert with a record on this very subject (a researcher, a long-standing investor, a former official, a practitioner), in their own words: an article under their name, a paper, a talk, or an interview. Not a spokesperson giving the house view, not someone selling the product they are judging, and not someone whose employer already has a row on the theme.
>
> Prefer the author's own page. Use a dated report of it only when the original cannot be read free, and mark it `secondary_report`.
>
> Write one JSON file, in the shape below. When a theme cannot honestly reach 15, say so in `short_note` with where you looked. **A short theme is an acceptable answer. A padded one is not.**

## 3. The disagreement agent's brief

> Your only job is to find credible people and organisations who think each theme is **wrong**, or that it is much earlier or later than the crowd believes. Follow the gatherer's rules for what counts. For each theme look for the best-informed critic, not the loudest one. List the rows you bring under `against` for that theme. If you find nobody credible, say in `no_dissent_note` where you looked.

## 4. The checker's brief

> You are given rows. You do not know who found them, and your job is to **refuse** every row that does not hold. For each one:
> 1. Open the link. If it does not open, search for the same document on another page. If that fails too: `refused`.
> 2. Find the quote word for word, and the number in `stage_in_source`. Not there: `refused`, or `corrected` if the page gives the right words.
> 3. Check the date the author published it, the author's name, and for a person their role.
> 4. Is it the author's own view, and about the theme it is used for? If it repeats someone else: `refused`.
> 5. Read only the words and the scale in `hype_scales.json`. Pick the step yourself, then compare. If yours differs and the words support yours: `corrected`.
> 6. For a row said to argue against its theme: do the words disagree? If they do not, set `not_against` to true. The row can still be confirmed.
>
> Write one line per row you opened. Leave a row you could not reach out of the file and name it in your reply: `refused` means you looked and it does not hold. Do not fix a row by guessing.

## 4b. The view checker's brief

> You did not gather any of this. Open the pages and decide what may stay on the board, in its final form. Be strict: what cannot be found on the page is removed, never softened from memory.
> 1. Open each document. Is it there, is the date right, does it open without accepting anything, and did you see all of it or a part? For a PDF, how many pages does it have, and is each cited page the right one? If the page asks for terms, an investor type or a place of residence, set `gate`, even when your tool shows you the text behind the question, and look for the same source's open copy. A page you could not open goes under `not_reached`, its link written exactly as on the board. Its old view then stays as it was for 14 days after it was last checked, and becomes context after that.
> 2. Judge every view against the theme's **proposition** with the six tests of `THEME_BOARD.md` §2. Rewrite the claim so that it says what the page says and no more. Expect many votes to become `related`. Do not keep a vote to be kind to the count, and do not remove a fair one to look strict. For a claim about a price, write down the benchmark, the period of each figure, the starting price and the conditions before you judge.
> 3. Confirm a quote word for word with a second look. No clear yes, no quote.
> 4. One view per theme per source, two only when they say really different things. At most three `related` views per source.
> 5. Prefer the newest. If the source has published something newer that changes its answer, use that.

A view checker's file: `{ "sources": [{ "source_id", "status", "status_note", "checked", "documents": [...], "views": [...], "removed": [{ "theme_id", "claim_starts", "reason" }], "not_reached": ["url"] }] }`, with the documents and views in the board's own shape; each view also carries its `theme_id`, and `"seen_by_checker": false` when you keep it without having found it again (it is then context). A source's entry is always complete: it replaces everything the board had from that source, so list the views that still hold beside the new ones. For a source that is not on the list yet it also carries `name`, `kind`, `why_trusted`, `free_access`, `where_to_look`, `search_hint`, `authoritative` (true or false, with the reason) and, when it belongs to a house on the list, `goes_under` with that row's `source_id`.

```
python3 scripts/build_theme_views.py --board <SCRATCH>/previous.json --checked <SCRATCH> --as-of <DATE> --next-run <DATE OF THE NEXT RUN> [--searched] --out <SCRATCH>/theme_board.views.json
```

The builder replaces each checked source and its views as a whole and works out every label. A source nobody opened in this run keeps its views and its dates for 14 days, so a short run does not undo the full run before it; then its votes become context and the source is marked `unreachable`. It prints which labels changed, how the votes stand, which sources nobody opened, and every view it left out with the reason. `--searched` is for a run that did section 7. It invents nothing.

## 5. The files the agents write

A gatherer's file (also the disagreement agent's):

```json
{
  "voices": [{ "name": "Jane Doe", "type": "person", "role": "Economist, Example University", "employer": "Example University", "why_trusted": "...", "covers": ["credit"], "where_to_look": ["https://..."], "search_hint": "..." }],
  "reports": [{ "report_id": "jane-doe-credit-2026-11", "title": "...", "publisher": "Jane Doe", "role": "Economist, Example University", "published": "2026-11-04", "url": "https://...", "access": "public", "kind": "expert_view", "scale": "stated_judgement" }],
  "readings": [{ "reading_id": "jane-doe-private-credit", "technology_id": "private-credit-stress", "technology": "Stress in private lending", "report_id": "jane-doe-credit-2026-11", "scale_step": "only_beginning", "stage_in_source": "...", "quote": "...", "evidence": "own_words", "source_name": "Example Review", "url": "https://...", "published": "2026-11-04", "retrieved": "2026-12-30" }],
  "themes": { "credit-stress-at-the-weak-end": { "subjects": ["private-credit-stress"], "against": [], "short_note": "only when short", "no_dissent_note": "only from the disagreement agent" } }
}
```

- Write about a person by name, never as "he" or "she", unless the page itself says which.
- `voices` lists only names that are not in `hype_voices.json` yet. For an organisation, `type` is `organisation` and `role` and `employer` are left out.
- `subjects` names every subject used for the theme. Reuse a `technology_id` that is already on the board when the subject is the same.
- The step decides the phase, so a gatherer never writes one. A hype-cycle chart is the exception: it has `phase` and `position` and no `scale_step`.

A checker's file: `{ "checks": [{ "reading_id": "...", "verdict": "confirmed | corrected | refused", "reason": "...", "not_against": true, "fix": { "quote": "..." } }] }`. `not_against` only on a critic's row whose words do not disagree. `fix` only with `corrected`, holding just the fields that change: the row's `quote`, `stage_in_source`, `scale_step`, `published`, `url`, `evidence`, `source_name`, `technology`, `phase` or `position` (a chart only), and `report` with its `title`, `role`, `published`, `url` or `access`.

The lead's file, `lead.json`: `{ "note": "...", "themes": { "<theme_id>": { "own_reading": { "phase": "...", "position": "..." }, "rationale": "...", "short_note": "...", "no_dissent_note": "..." } } }`. Every field is optional; what it leaves out stays as it is on the board.

## 6. Build, check, publish

```
python3 scripts/build_theme_hype.py --board <SCRATCH>/theme_board.views.json --previous <SCRATCH>/previous.json --gathered <SCRATCH> --as-of <DATE> --out <SCRATCH>/theme_board.candidate.json
python3 scripts/validate_theme_board.py <SCRATCH>/theme_board.candidate.json
```

The builder drops every row that no checker confirmed and every row older than six months, works out each place, records which themes moved and which sources moved them, and prints the count for every theme. It invents nothing: a theme that is short after the second round needs a `short_note`, and the page then shows its real count.

Last, one agent that did none of the work reads the finished board. It edits nothing and lists, for the lead to fix:

- every number, name and qualifier in a `rationale` that the theme's own rows do not carry. The first refresh got 19 of 22 wrong in some way, so this is the check that matters most;
- a row that disagrees with its theme and is not under `against`, or the reverse;
- one source heard under two names: an article that rests on a survey already counted, or the same talk twice;
- one subject under two names, and any wording that breaks §8 or the page rule in `ui/web/DESIGN.md`: trade terms, explaining text, a field used for a message to the reader.

Fix what it finds in the scratch files, never in the candidate, because every build starts again from `theme_board.views.json`. Build again, run the checker again, then publish.

## 7. Finding what is missing

The list and the themes are never finished. Every refresh gives one agent (more when there are pages to spare) this job and nothing else:

> You do not refresh what is on the board. You look for what is **not** on it. Read `THEME_BOARD.md` §1 to §3, the trusted list, and the board's `watch`.
>
> **New sources.** For each theme with the fewest votes, and for the parts of the world and the kinds of source the board hears least from, search for institutions and named people who say something about the coming 6 to 12 months in a page that is free and open to anyone. Look past the names everybody knows. For each one give its newest page, that page's date, which propositions it answers and how, and whether it belongs to a house already on the list.
>
> **New themes.** Read the newest outlooks for a change that many describe and the board does not have. Write it as one sentence that can be agreed or disagreed with, and list who says it. Look again at every claim under `watch.claims`: has anyone new said it, has anyone dropped it?
>
> **Themes that are over.** Name any theme whose sources have gone quiet or whose period has passed.

The scout only proposes. A checker who did not see the scout's reasons opens each page, and then:

- a source that passes the admission test is added to the trusted list with its `admitted` proof, in the same pull request as its first views;
- a source that does not goes under `watch.sources` with the outcome and the reason (gated, paywalled, nothing recent, answers no theme, same house, not an authority on the subject). It is looked at again only when something about it changed or after three months;
- a claim with three or more independent sources that agree becomes a theme, with its sectors, its companies and its rows in `screen_map.json` (one per sector row, `none_listed` with a reason where nobody is listed) in the same pull request. One with fewer goes under `watch.claims`.

**The companies of the map are looked up like everything else on the board** (`THEME_BOARD.md` §11). For every row that is new or reworded, and for every company added to a row:

- one agent looks for a page that shows the company in the business the row is about, and another opens it, reads it and writes the `link`, with what the page does not show. A company without such a page can stay without a `link`; the screen then says "Not checked";
- whoever adds an industry decides `covers`, goes through the companies it brings in, and puts the ones that do not belong under `not` with the reason;
- a link that moved, or a page that now says something else, is looked up again before the row is published. Nobody repairs one from memory.

The lead's report gives the counts of `scripts/validate_screen_map.py --stats` before and after the run.

**This does not find everything, and the report never says that it does.** Search engines miss pages, some of the best research is not free, and nobody reads every language. The report names the themes and the parts of the world where the board is thin.

## 8. The schedule, and how a missed run shows

| Run | What it does |
| --- | --- |
| Monday, the full refresh | Every source on the list, every theme, the hype cycle, sections 1 to 7 |
| Thursday, the short one | Facts whose `next_event` has passed; sources with a new document since Monday; what Monday left under `not_reached`; the scout (section 7) |

- Both write `refresh` on the board: the day it ran, the day the next one is due, and the day of the last search for new sources. **A run that finds nothing new still publishes**, because the dates are the proof that it looked.
- The screen compares `next_run` with the clock. A day after a missed run the left bar says which one did not happen, on every page and to everyone. No agent has to notice.
- Each run first reads `refresh` on the board. If the run before it is missing, it does that work too and says so in its report.
- A page that fails is tried once more later in the same run, then listed under `not_reached` and tried first by the next run. When 14 days have passed without a reading, the source is marked `unreachable`, with the day it was last read. Nobody retries in a loop, and nobody fills the gap from memory.
- When a check fails, the last good board stays up. Fix the data and run the checks again; never weaken a rule to publish. If it cannot be published that day, the report says why, and the screen will say the run is missing.
