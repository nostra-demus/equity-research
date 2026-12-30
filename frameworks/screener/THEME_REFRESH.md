# Refreshing a themes board

How every refresh runs, weekly or by hand, for `/screener:themes` and `/commodity:themes`. The rules for the content are in `THEME_BOARD.md`; this file says who does what, in what order, and what stops a bad board. The page format is in `ui/web/DESIGN.md`; nothing here repeats it.

**Never do a refresh with one agent.** The agent that finds a source is not the one that confirms it.

| Step | Who | Writes |
| --- | --- | --- |
| 1. Plan | The lead (the command itself) | the scratch folder and the split |
| 2. Gather | Several gatherers in parallel, about 3 themes each | one `gather-<n>.json` each |
| 3. Look for disagreement | A separate agent that looks for nothing else (two when there are more than a dozen themes) | `dissent-<n>.json` |
| 4. Check at the source | Checkers who gathered nothing | one `check-<n>.json` each |
| 5. Build | `scripts/build_theme_hype.py` | the candidate board |
| 6. Fill the gaps | One more round of 2 and 4, for the themes still short | more files of both kinds |
| 7. Check the whole | `scripts/validate_theme_board.py --previous`, then one format checker | a pass, or a list to fix |
| 8. Publish | The lead | the board and, for the Screener, its company map |

A refresh may change **only the board file and, for the Screener, the company map** (`screener/themes/screen_map.json`, `THEME_BOARD.md` §11), which are published together. It never edits the trusted lists, `hype_voices.json`, `hype_scales.json`, the schema, the checker or the rules: those are reviewed code (CLAUDE.md §28). A voice worth adding is named in the lead's report.

The commodity board has no hype cycle. It uses steps 1 to 4, 7 and 8 for its views and prices, and skips the readings.

## 1. The lead

1. Make a private scratch folder (`mktemp -d`). Save the current board there as `previous.json`.
2. Refresh the views first (sections 1 to 6 of `THEME_BOARD.md`): split the trusted list between gatherers, about 12 sources each, and merge what they bring into `theme_board.views.json`, a copy of the current board. Themes keep their ids; a new theme needs no `hype_cycle` yet, only an `own_reading` and a `rationale` in `lead.json`.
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
python3 scripts/validate_theme_board.py --previous <SCRATCH>/previous.json <SCRATCH>/theme_board.candidate.json
```

The builder drops every row that no checker confirmed and every row older than six months, works out each place, records which themes moved and which sources moved them, and prints the count for every theme. It invents nothing: a theme that is short after the second round needs a `short_note`, and the page then shows its real count.

Last, one agent that did none of the work reads the finished board. It edits nothing and lists, for the lead to fix:

- every number, name and qualifier in a `rationale` that the theme's own rows do not carry. The first refresh got 19 of 22 wrong in some way, so this is the check that matters most;
- a row that disagrees with its theme and is not under `against`, or the reverse;
- one source heard under two names: an article that rests on a survey already counted, or the same talk twice;
- one subject under two names, and any wording that breaks §8 or the page rule in `ui/web/DESIGN.md`: trade terms, explaining text, a field used for a message to the reader.

Fix what it finds in the scratch files, never in the candidate, because every build starts again from `theme_board.views.json`. Build again, run the checker again, then publish.
