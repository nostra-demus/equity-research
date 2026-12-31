# The Investor Themes Board

The screener's front page. It answers one question: **what do the largest public-market investors say will change over the next 6 to 12 months, and who gains and who loses if they are right?**

It is a reading of other people's published views, consolidated. It is not the engine's own forecast, it issues no rating, and it sets no price target. A theme that interests the reader is the starting point for company work; it is never a reason to own a stock on its own (CLAUDE.md §7: a view everyone holds is the consensus, not an edge).

- Data file: `screener/themes/board.json` (one file, rewritten whole on each refresh).
- Schema: `frameworks/screener/theme_board.schema.json`.
- Trusted list: `frameworks/screener/theme_sources.json`.
- Hype-cycle scales: `frameworks/screener/hype_scales.json` (how each source's own words map to our five phases, §7).
- Hype-cycle voices: `frameworks/screener/hype_voices.json` (the organisations and people who may place a theme, and the floor of 10 and 5, §7).
- How a refresh runs: `frameworks/screener/THEME_REFRESH.md` (several agents gather, others check).
- Builder of the hype cycle: `scripts/build_theme_hype.py`.
- Checker: `scripts/validate_theme_board.py` (run before every publish; a board that fails is not published).
- Producer: `/screener:themes` (`.claude/commands/screener/themes.md`).
- Reader: the cockpit, through the server. The UI never reads agent prose.

**Two boards follow these rules.** This file is written for the Screener's. The Commodities screen has its own board (`commodity/themes/board.json`, trusted list `frameworks/commodity/theme_sources.json`, producer `/commodity:themes`) with the same schema, checker and reader; section 10 says what is different there. A trusted list may carry `board_rules`, which tell the checker what its board must hold: `second_angle` (`hype_cycle` or `price_outlook`), `leading_companies` (true or false) and `exact_claim` (false for a board that does not yet follow section 2's test for a vote). A list without them gets the Screener's rules: the hype cycle, no company of our own, and votes on an exact claim.

The root `CLAUDE.md` applies in full. Where this file is stricter, this file wins (§23).

---

## 1. Sources — the trusted list, free material only

1. **Only sources on the trusted list may support a theme.** The list is `frameworks/screener/theme_sources.json`. The board cannot add a source; adding one is a change to that file, through a pull request and its checks. **A refresh makes that change itself when a source passes the admission test**: it is authoritative on its subject (an institution whose job is to know, or a named person with a record on it), it is not another arm of a source already listed, and a page of its own, free, open to anyone and published within the last 400 days, answers at least one theme. (A person speaks through others: for a `named_person`, an open, dated report of an interview or a talk is such a page. For an institution a press report is not.) The row then carries `admitted`: the day, that page and its date. A row without it is one of the `founding_sources` that were on the list before the test. Two arms of one house, or a person and their employer, are one voice: `same_voice_as` names the other row, and only one of them may vote on a theme. A source that was looked at and not added is listed on the board under `watch.sources` with the reason, so that nobody looks at it for the first time twice. This is the themes board's own firewall. It is separate from `sources.signal_gate.allowed` in `SWARM.md`, which governs news events, not investor outlooks.
2. **Free material only.** Never log in, never use a paid feed, never quote text from behind a paywall. Where a note is partly free, use the free part and say where the paywall starts in the source's `status_note`.
3. **Primary first.** Read the investor's own page, PDF or press release (`access: primary`). Use a dated press report of it (`access: secondary`, with the outlet named in `via`) only when the investor's own document could not be read, and never for a fact the primary document also carries (§4, §5). A secondary document is shown labelled on the screen.
4. **Every source on the list appears on the board with an honest status.**
   - `read` — at least one free document was read this run, or in the 14 days before it when a short run left the source alone. `last_read` says which day.
   - `paywalled` — the current material is for subscribers only.
   - `gated` — the only copy asks the visitor to accept terms, or to confirm what kind of investor they are or where they live. Nobody answers for the reader: it is not read, even when a tool returns the text behind the question. Look first for an open copy by the same source. A document is open when a public search result or an open page leads straight to it and it opens without asking anything; a link that can only be found behind the question is not open.
   - `unreachable` — the page would not load, and nothing of the source was read in the last 14 days.
   - `no_recent_outlook` — nothing covering the coming 6 to 12 months was found.
   A source that was not `read` supports nothing. It stays listed so the reader can see it was tried. Never fill the gap from memory.
5. **Recent material only.** A document cited by a view must have been published within 400 days of the board's `as_of` date. An older note cannot speak for the coming year (§20 stale data). A date given only as a year or a month is read as its first day, the conservative reading (§4), so record the month, and the day where the document shows it; a bare year is accepted only while the whole year still fits inside the limit.
6. **Date everything, and say how much was read.** Each document carries `published` (as precise as the document states, never more) and `retrieved`. `coverage` is `full` when the whole text was read and `part` otherwise, with a `coverage_note` that says what was read. A summary, an extract, the free opening of a paid note, a video's description and a search result's snippet are never `full`; a page that failed to load was not read at all. A PDF carries `pages`, how many it has, and the checker refuses a view that cites a page after the last one. A document with a `gate` supports nothing. Each source carries `checked`, the last day somebody tried, and `last_read`, the last day that worked, so an old reading is never shown as a new one.
7. **Venture capital is labelled as such.** A venture firm (`kind: venture_capital`) invests in private companies and writes about where technology is going, often years ahead of public markets. Its views are useful for spotting a theme early and are shown under their own label. They are no evidence of how public-market investors are positioned, so they are **no part of the `consensus` label, in either direction** (section 3). The screen shows how many agree and disagree on a line of its own, marked "not counted", and never inside the bar. (Until 2026-12-30 their pushback counted and their agreement did not. A bar that said "5 agree" when all five were venture firms was read as five investors, so the owner had them set apart.)
8. **So are producers, users and their trade bodies** (`kind: industry_participant`: a miner, an oil company, an airline body, a metals association). They know their market well, and they also earn more or pay less if the theme comes true. They are shown as their own group. They can never lift a label: they never add to the number of sources that takes a theme out of `emerging`, and whatever label the balance of all votes earns must also hold without them. Their pushback counts like any other source's. An official agency (`kind: official_body`, such as the IEA, the World Bank or a farm ministry) is an ordinary source.

## 2. Views — what each source actually said

Each theme lists `views`. One view is one source saying one thing.

- `claim` is a plain-English paraphrase that **keeps the source's numbers and its hedges** (§3: a claim keeps its qualifier). "Expects three more rate rises by March" is a claim. "Is hawkish" is not.
- `quote` is optional and must be **verbatim and short — 30 words at most** — and must literally appear in the cited document (§5). No stitched quotes, no ellipsis joins, no translation presented as a quote.
- `speaker` names the person when the document does. `locator` gives the page or section when the document has one.
- **Every theme has one `proposition`**: the exact sentence its votes are about, with its period ("Oil is cheaper at the end of 2027 than at the end of 2026"). It must be possible to agree or disagree with it. The screen shows it beside the label.
- `stance` is `supports`, `challenges`, `mixed` or `related`. The first three are votes on the proposition. `related` is context: shown, never counted. **A view is a vote only when all of these hold**, and the checker holds what a program can:
  1. *The same question.* It speaks to the proposition itself, not to a neighbour of it. Liking the bonds that pay for AI is not a view on whether debt pays for more of it. A good outlook for energy shares is not a view on the oil price. "Fewer rises than the market expects" is not "rates fall". A price level ("stays elevated") is not a direction ("rises"). **A claim about a price** is answered only by a figure for the end of its period: a point, a range or the average of the last quarter. It is set against one starting price, kept under `facts` with its day, benchmark and contract, and never against another benchmark or a figure that is itself a forecast. More than 5% away agrees or disagrees; closer, or a range that holds the starting price, is `mixed` ("about the same"). An average of the whole year, a direction without a figure, a fair value and an assumption taken from futures prices are `related`, whichever way they point. When the price has moved more than 10% from the starting price, every vote is worked out again.
  2. *The same period.* `horizon` is `window` when it speaks about the board's period. A five-year view (`longer`), a look back (`past`) and a view with no period (`not_stated`) are `related`.
  3. *A forecast.* `said_as` is `forecast`, `preference`, `risk` or `fact`. A risk, a ranking of risks or a scenario that is not the base case never votes, however likely the headline makes it sound; nor does a fact about the past. A preference votes only when the proposition is about which assets do better.
  4. *Its own view.* `speaks_for_source` is false for a conference guest, a person surveyed, a quoted outsider or a quoted AI model. `speaker` then names who really said it.
  5. *Recent.* The document is 183 days old or less. An older one may still be shown as `related`.
  6. *Found again.* An agent that did not gather it opened the document and found it there. `checked` is that day, and it holds for 14 days. Before that and after it the view is `related`.
- `mixed` is for a source that argues both sides **of the proposition**, or whose price is about the same as the starting price. A source that says something hopeful and something worrying about the subject is not in two minds about the claim.
- **The claim says no more than the page.** Keep "may", "could" and "if", the country, who was asked and how many, the date of the data, the page number, and the condition the forecast rests on. No majority where the page says "increasingly". A sum the source gives over ten years is not next year's. A forecast that an event has since overtaken says that it came before the event.
- **Search for the pushback.** For every theme, look through every read source for a view that cuts against it and record it (§8). A theme with no recorded pushback must be one where none was found, not one where none was looked for.
- A full run re-reads every document. A short run may leave a view as the last run checked it, with that date, for up to 14 days. Never carry a view longer than that without opening the document again.

## 3. Themes — how views become a theme

- A theme is a change in the world that several sources describe, stated as a short plain title (80 characters at most) and a one- or two-sentence `summary`.
- `what_is_changing` says what is different from a year ago, with numbers. `why_now` says why it matters in this window. Both are built only from the cited views.
- **`consensus` is derived, not chosen, from the balance of views** (the checker enforces it). It answers one question: of the sources that answer this theme's proposition, how many agree? `related` views and venture firms are left out before anything is counted. The screen shows the label beside a bar of the same counts, so the two must never disagree.
  - **One vote per source.** A source with several views counts once, under its least favourable stance: `challenges` before `mixed` before `supports`. Dissent is never averaged away (CLAUDE.md §3).
  - `emerging` (shown as "Early") — three or fewer sources that can lift a label mention it, however many of the kinds kept apart do. Too few voices to call agreement either way.
  - `consensus` ("Widely agreed") — at least four in five sources agree, and no more than one in ten disagrees.
  - `contested` ("Divided") — fewer than three in five sources agree, or at least one in four disagrees.
  - `majority` ("Mostly agreed") — everything in between: at least three in five agree and fewer than one in four disagrees, short of the bar for `consensus`.
  - A source in two minds (`mixed`) counts as neither agreeing nor disagreeing: it lowers the share that agrees without adding to the share that disagrees.
  - **Venture firms are not counted. Producers, users and their trade bodies are counted and cannot lift a label** (section 1, rules 7 and 8): take the balance twice, over every vote and again without them, and give the theme the weaker of the two labels.
  - A share that sits exactly on a line falls inside the more agreed label for "at least" and "no more than" (four in five, one in ten, three in five) and inside `contested` for one in four disagreeing. The checker uses whole-number arithmetic so this never depends on rounding.
  - *Why the rule changed (2026-12-29).* The first rule called a theme `contested` as soon as one source disagreed or was in two minds. On a board that reads 70 sources that is nearly every theme: 18 of 22 carried the same label, including one where 21 sources agreed, 7 were in two minds and 3 disagreed. A label that is the same on almost every row tells the reader nothing, so the owner asked for it to follow the balance. Searching for the pushback and recording it (section 2) is unchanged; what changed is how much pushback it takes to change the label.
- Aim for 12 to 24 themes. Merge two themes when the same sources say the same thing about both. Split one when its winners and losers differ.
- A single-source idea is welcome as an `emerging` theme when the source is specific about mechanism. It is shown as one source's view, never as "the market thinks".
- **How a theme arrives.** A claim becomes a theme when at least three independent sources agree with its proposition, venture firms and industry participants aside, and it does not repeat a theme that is already there. A claim that has fewer waits under `watch.claims`, with who says it and what is missing, and every refresh looks at it again. The checker refuses a new theme that arrives without its three.
- **How a theme leaves.** When no source supports it any more, or the period has passed, it comes off and is named under `watch.retired` with the reason. A theme never just disappears.
- **Facts an event can change** (`facts`): a policy rate, a price. Each has its value, the day it held, the page it was read on, the themes that rest on it and the `next_event` that can change it. `change` names the decision behind the value, and the screen marks every older view of those themes "Before the …". Once `next_event` has passed the checker refuses the board until the fact has been looked up again.
- Keep each theme's `first_seen` date from the previous board when the theme carries over; set `updated` to today when any view changed.

## 4. Sectors and sub-sectors — who gains, who loses

Every theme names **at least one group that gains and one that loses** (`side: beneficiary | harmed`). A theme with only winners has not been thought through.

- `sector` is one of the eleven GICS sectors. `sub_sector` is the industry or sub-industry inside it, as specific as the evidence allows ("Electrical equipment", not "Industrials").
- `mechanism` is one plain sentence saying why.
- `basis: source` — a read source names this group this way; cite it in `source_refs`.
- `basis: inference` — the engine's own reasoning from the cited views. It is shown on the screen as "our inference". Use it to complete the picture (a loser the sources imply but do not name), never to overrule a source.
- Asset classes are not sectors. Where a source speaks of bonds, credit or gold, map it to the listed industries exposed to it (gold → gold miners and royalty companies) and say so in the mechanism, or leave it in the views.

## 5. Companies — only the ones the sources name

`companies` lists companies **a read source itself named** in connection with the theme, with what it said. The board never adds a company of its own: turning a theme into a list of stocks is the next step of the screener, with its own evidence rules (`SWARM.md` §5). A ticker is given only with its exchange; a company with no listing carries `null` for both. No text field anywhere on the board may be blank (absent information is `null` or a missing key): the server and the browser re-check the board and refuse it whole on a blank required field, so the validator refuses blank text first. `side: mixed` is for a company a source cites on both sides or as a caution.

**Every company is filed under a sector, and tied to the sector map where it belongs there.** The reader studies the sectors first and the companies second, so each company row says which sector it sits in and, where the theme's own sector map names its industry, which row.

- `sector` is required: one of the eleven standard sectors (the same list the sector rows use).
- `sub_sector` is given only when the company falls under one of **this theme's** sector rows. It copies that row's `sub_sector` word for word, and the company's `sector` is then that row's sector. The clearest case is a row whose mechanism cites the company. The row need not be on the company's own side: a company a source is in two minds about can sit under a row that gains or one that loses.
- When no row of this theme names the company's industry, give `sector` alone: the standard group of the company's main business. Do not stretch a row to fit, and do not add a sector row to have somewhere to file a company; a sector row needs its own source or its own labelled inference (§4).
- This filing is the board's own classification, not something a source said (CLAUDE.md §3: label inference). The screen says so in the heading of the Sector column: a tag, "Our filing", with the full sentence as its tooltip. A tied company can therefore carry the sector of the theme's row and not the sector an index provider gives the listed company: a maker of advertising software is filed under Communication Services when the theme's row for advertising technology sits there.
- The validator refuses a company with no sector, and a tie to a row the theme does not have. The screen refuses a dangling tie too. A board published before this field existed still loads; its companies then show no sector.

**Leading companies** (only where the trusted list sets `leading_companies: true`). Such a board also lists the largest listed companies in the industries a theme moves, whether or not a source names them, because a view about copper is of little use without knowing who digs it up.

- A company no source names must carry `proof_of_scale`: one fact with its number (output, share of world supply, revenue), the page it was read on, and the dates. The checker refuses it otherwise.
- Its `source_refs` stay empty, and the screen then marks the side and the reason "Our inference". Never put a source there that did not name the company.
- `country` says where it is based. Check that the company is still listed: a taken-over name on an old page is a stale-data error (CLAUDE.md §20).
- The list is not a ranking and not a recommendation, and the screen says so.

## 6. What would change it

Each theme lists observable developments that would weaken or break it (§8, §17), from the sources where they give one (`basis: source`) and from the engine's reasoning where they do not (`basis: inference`). Prefer a level or an event to an adjective.

## 7. The hype cycle view

Every theme is plotted on the five phases of the technology hype cycle: Innovation Trigger → Peak of Inflated Expectations → Trough of Disillusionment → Slope of Enlightenment → Plateau of Productivity. The chart is a second angle on the same theme: how far the story has run.

It is **our own hype cycle**: a best guess worked out from organisations and named experts who say something free about how far a story has come, plus our own reading. It is not Gartner's chart, and the screen says so.

**The floor: 10 organisations and 5 people.** Every theme rests on at least 10 authoritative organisations and at least 5 named experts speaking for themselves (the owner's rule, 2026-12-30). `hype_voices.json` holds the numbers and the list of names. Each name counts once per theme, however many rows it has. Only a view that passes all of these counts:

- **Fresh.** Six months old or less (183 days), measured from the day the author published it. A new write-up of an old report is an old view.
- **Its own.** The author's own survey, data, chart or judgement. A firm that repeats another firm's numbers is the other firm's reading. Two copies of one report are one row: keep the author's own page over a write-up of it. A person whose employer already votes on the theme does not count beside it.
- **About this theme, and about how far it has run.** "We like it" is not a reading. "4% of factories have done this" and "the most crowded trade" are.
- **Checked.** An agent that did not gather the row opened the link and found the words. `checked` is the day it did.

A theme that cannot honestly reach 15 is not padded. It keeps its real count, says in `short_note` where we looked, and the screen marks it as short.

**Disagreement is looked for on purpose.** One agent of every refresh searches only for credible people who think a theme is wrong. `against` names the readings that argue against the theme. When there are none, `no_dissent_note` says where a critic was looked for.

**What moved.** When a theme's place differs from the board before, `moved` records where it was, the date of that board, and the fewest changes of vote that explain the move. The builder works it out, the checker compares it with the board before, and the screen shows it as a short mark. A run that did not read the hype cycle again leaves the marks as they were.

**The readings.** `hype_cycle_reference.reports` lists the publications; `placements` holds one row per voice per subject, its newest (each hype-cycle chart stays). A row records what the author said (`stage_in_source`, with its number), where it was read, and where that lands on our five phases.

| What was published (`kind`) | Whose |
| --- | --- |
| Hype-cycle charts (`hype_cycle`) | Gartner. Its charts are for subscribers, so use its free releases and articles (gartner.com, gartner.co.jp), the copies its clients officially offer to the public, and dated write-ups. |
| Maturity scores and adoption surveys (`maturity_survey`) | Consulting and research firms, statistics offices |
| Technology radars (`technology_radar`) | Munich Re and ERGO, Thoughtworks |
| Investor surveys and holdings (`market_positioning`) | Fund manager surveys, prime brokers, the Federal Reserve's market contacts, the CFTC |
| Data that test a story (`data_check`) | Central banks, statistics offices, card and shipment data |
| An organisation's judgement in words (`research_view`) | Official bodies, research houses, universities |
| A named expert speaking for themselves (`expert_view`) | The people in `hype_voices.json`. The publisher is the person, and `role` says who they are. |

- `evidence` says where it was read: `gartner_page`, `publisher_page` (the organisation's own site), `own_words` (a person's own article, talk or interview, wherever it appeared) or `secondary_report` (a dated description hosted by someone else, shown as "reported by <source>, unverified", §5).
- Never state a placement from memory, never log in, never use a leaked copy. If someone says nothing about a theme, they have no row for it. Do not stretch a reading to a theme it is not about.
- Write the name the same way everywhere (`publisher`): one name has one vote, whichever of its offices or reports it came from.

**Translating their words.** Only Gartner draws a hype cycle. Everyone else uses their own scale or plain words, and `frameworks/screener/hype_scales.json` fixes what each step of each scale means on our curve. The report names the `scale` and says in `scale_note`, in one plain sentence, how it maps; the row names the `scale_step`. The checker refuses any other position. Changing that file moves themes without new evidence, so it is a reviewed code change. A survey of how many companies use something says how far it has come, never that people are let down by it, so those scales cannot show a trough. `stated_judgement` is the scale for a judgement in words, and can. Every row on it carries the words themselves in `quote`, so the reader can judge the step.

**Our own reading** (`own_reading`) is one vote among the others, read from the investor sources with this rubric:

| Phase | The investor story looks like this |
| --- | --- |
| Innovation Trigger | Sources describe it as new or just starting, or three or fewer name it. Little sign it is widely owned. |
| Peak of Inflated Expectations | Many sources name it favourably and it is widely owned; at least one warns it is crowded, expensive or already in prices. |
| Trough of Disillusionment | It has recently disappointed; sources are mostly cautious or negative. |
| Slope of Enlightenment | After a fall or a spell out of favour, the evidence is improving and sources are turning positive, with real dissent left. |
| Plateau of Productivity | Sources treat it as a settled background fact. Few argue about it. |

`position` is `early`, `mid` or `late` inside the phase. Use `mid` unless the evidence says otherwise.

**Working out the position** (`basis: combined`). The curve is 15 slots: five phases, each early, mid and late.

1. `reading_refs` names the readings used. Once a theme uses one source's reading of a subject, it must use every source's reading of that subject, so one that disagrees cannot be left out. Each organisation and each person is then reduced to one slot. If it has several readings of the theme, take the middle one; its own hype-cycle chart outranks its other scales.
2. A firm that drew the theme on a hype-cycle chart counts twice. Every other organisation and every person counts once. Our own reading counts once.
3. The position is the slot where half the votes are reached, counting from the start of the curve. It is never an average: a firm at the peak and a firm on the slope would average out to a trough neither of them described. A tie takes the earlier slot, because saying a story has matured needs more proof than saying it has not.
4. `range` is where the middle half of the votes fall: the slots where a quarter and three quarters of them are reached, ours included. With 15 sources, some of them critics, the earliest and the latest vote are far apart on every theme and say nothing. `agreement` is `single` when only one source places the theme; otherwise it goes by that range: `agree` (3 slots apart or fewer), `mixed` (4 to 6) or `split` (more).

`scripts/validate_theme_board.py` repeats this sum and refuses a board that differs. To move a theme, bring a new reading. `rationale` says in one or two plain sentences what drove the result and who disagrees most.

`basis: inference` is for a theme nobody places: the position is our own reading alone and the screen says so. `basis: gartner` is the older form (one Gartner entry copied through `gartner_ref`); it still validates, and new boards do not use it.

## 7b. The price outlook (in place of the hype cycle)

A metal or a grain does not go through hype. It goes through prices. A board whose trusted list sets `second_angle: price_outlook` carries, for each theme whose sources give a number, a `price_outlook` entry for each commodity, and no hype cycle at all. A board never carries half of either: the checker and the screen refuse a hype cycle that misses a theme.

- **Every number is a source's own**, taken from a document on the board, by a source that has a view in that theme. The board has no forecast of its own.
- `period` is written as the source gives it: "2027 average", "Q4 2027", "December 2027". An average over a year and a price on one date are different things. The word "average" is what tells the screen to draw it as one.
- `latest` is the newest price that a free, dated page gives, for the same grade and in the same unit as the forecasts, with its date and link. Never convert a forecast to another grade, unit or currency to make it fit: leave it out.
- One number per source, commodity and period. If a source gives a range, use its own stated middle or base case. If it states none, leave the number out and keep the range in the view's `claim`.
- A theme whose sources give no number has no `price_outlook`. That is an honest gap, not something to fill.
- The screen works out one thing: the middle forecast (the median). It is labelled as that, with a line saying it mixes periods and is a direction, not a target.

## 8. Writing standard

CLAUDE.md §21 applies to every sentence the engine writes on the board. Plain words, short sentences, numbers kept. The checker rejects the banned marketing words in the engine's own sentences. Quotes are exempt: they are someone else's words.

## 9. What the board is not

- Not a forecast by the engine, and not a recommendation. No scores, no probabilities, no targets of its own.
- Not a substitute for filings. Nothing on the board may be cited by a research module as evidence about a company; a source's remark about a company is a lead to check, tier 10 at best (§4).
- Not complete. It reflects the free material read on its `as_of` date. The source list on the screen shows what was and was not read.

## 10. The commodity board

What the Themes tab of the Commodities screen opens. It answers the same question for energy, metals and farm goods: what do the agencies, banks, research houses and large producers who follow these markets expect over the next 6 to 12 months, and who gains and who loses? Sections 1 to 6, 8 and 9 apply unchanged. The differences:

- **The exact claim (section 2) is not asked of it yet**: its list says `exact_claim: false`, so its votes are read by the older rule, without a proposition. The refresh that writes its propositions removes that line.
- **Its own trusted list**, `frameworks/commodity/theme_sources.json`: official agencies, bank research, independent research, asset managers, and producers, users and their trade bodies (kept apart, section 1 rule 8).
- **A price outlook instead of the hype cycle** (section 7b).
- **Leading listed companies worldwide**, each with proof of its size (section 5).
- **Users as well as producers.** A price that helps the miner hurts the cable maker. Name both sides.
- It is separate from the commodity swarm's own runs. A run ends in the engine's own `Action:` verdict, with its own evidence rules. Nothing on this board may be cited there as evidence of a price, a balance or a stock level: a house view is a lead to check, never a substitute for the primary data (`.claude/agents/commodity/SWARM.md`).

## 11. The company screen

The Screening panel beside an open Screener theme filters every listed company of that theme through the investor's framework (`ui/web/DESIGN.md` §10b). The board names sectors, not all their companies, so `screener/themes/screen_map.json` says which listed companies sit in each sector row. `scripts/validate_screen_map.py` checks it against the board.

- **It is our own filing, not a source's words.** It adds nothing to the board, and no company is on the board because the map has it.
- **Every sector row is mapped**, on both sides, by its `side` and its own words, letter for letter. A row that changes on the board changes here in the same commit. A row left out is a group of companies nobody will see.
- **Take whole industries** (`industries`, in the data provider's names) wherever the row means one. Name single companies (`companies`, ticker and name) only where the row is narrower than any industry. `where` narrows an industry by country, debt, margin or price to sales, when that is what the row is about.
- **What ties a company to a row is on the map and on the screen, and it never says more than somebody looked at.** The screen gives every company one of five links in each of its rows, the strongest first:
  - *Named by a source*: a source of the theme names it (`source_refs` on the board). The card gives the board's note.
  - *Shown on a page*: a company somebody picked by hand, with a `link` whose `verdict` is `shown`.
  - *Partly shown*: the same with `partly`.
  - *Whole industry*: the row has `covers: "all"`. Nobody looked at this company alone, and the card says so.
  - *Not checked*: everybody else. It is a gap, not a finding against the company, and it removes nobody by itself.
- **`covers`** says what being in the row's `industries` means. `all`: the row is about the whole industry, so being in it is the link (airlines, where the row says airlines). `some`: only part of the industry fits (all of construction, where the row says builders of power grids). Where in doubt it is `some`. Left out, it reads as `some`.
- **`not`** lists the companies that do not belong, each with `why`, and a page where there is one: those the industries would bring in, and those somebody looked at and took out, also in a row with no industries. They never come in through the industry, and the checker stops one that is picked by hand again. To bring one back, take its line out and show the page that changed. A source that names the company goes before this list. A company that is picked by hand on the other side of the same theme needs no line here: it does not come back through its industry.
- **`link`** on a company picked by hand is what one page says about it, opened by somebody on the day in `opened`:
  - `shown` only where the page itself shows the business the row is about, today and for this company: not for its parent, its industry or a plan. `partly` where the page shows some of it, only an old state of it, or a customer or a product without saying that it matters to the row. When in doubt, `partly`. Where no page shows anything there is no `link`.
  - `says` is what the page says and no more, with its numbers, their period and what they are a share of. `gap` is what it does not show, and is never empty: one page is not proof, and a business in the right place is not yet a gain.
  - `by` says whose claim it is: `company` (about itself: its site, its press release), `filing` (its report to a regulator), `official` (a government, a regulator, a statistics office) or `press`. `published` is the page's own date, or `null` where it has none.
  - The number pages of Finviz and Stock Analysis are no evidence, and Finviz is not opened at all. No link says "proven", "guaranteed" or "confirmed winner".
- **On both sides of one theme** a company needs a `link` in every one of those rows, because the reader has to see what each side rests on.
- **A company nobody checked may stay, and is called that.** Never write a `link` from memory, and never set `covers: "all"` to make a row look checked. `python3 scripts/validate_screen_map.py <map> --board <board> --stats` counts what is checked and what is not.
- **A new theme follows the same rules from its first day, and so does every refresh**: whoever adds a company by hand opens a page for it, and whoever adds an industry decides `covers` and looks through the companies it brings in (`THEME_REFRESH.md` §7).
- **`none_listed`** says in a few words why a row has nobody ("Mostly private companies"). Never fill such a row with a company that is only near it.
- **`suppliers`** are the second-order names: who sells to the companies that gain. `feeds` says to whom. Leave the list empty rather than stretch it.
- **`ai_undercuts`** marks a row only where the sources themselves say AI undercuts that kind of business. The mark is on the company in every theme, and the panel names the theme and the rows it comes from.
- The numbers are not in the map. The engine joins them from data it already collects: US-listed companies above $2bn, Taiwanese ones from their own exchange, European ones from their yearly reports, 90 days of news, the accounts companies file with the SEC, and what the funds that hold them file. A company's own filing goes first and Finviz fills in; size and sales come from Finviz first, because an industry is ranked on one measure. Both are kept with their date, and compared. A filing more than 115 days old gives way, because a newer quarter is due. What the funds own and the change in price over a year come from Finviz first too, and are checked against the SEC: the quarterly reports of every large investor (form 13F), and the closing prices the SEC prints in its list of late trades. A split shows there only as a jump in the price, so after a jump there is a second number only when Finviz confirms one of its two readings. A foreign company files once a year and in its own currency: its order book and plant are read from that report, and its sales and profits stay with Finviz, because a year that ended months ago is not the last four quarters. When the two sources would give two answers there is no answer: a difference is shown, never averaged. A missing number is shown as missing and drops nobody. News that disagrees with itself inside one week is mixed, and mixed is not a pass.
- **News is matched by ticker and name together** (`ui/server/src/universe-events.ts`). Reports under a shorter or longer form of the company's name are its own. A US report with the same ticker under a name that does not fit ("Google" for Alphabet) is no evidence, but it rules out "none bad" when it is bad or takes no side. A foreign company with the same ticker says nothing about a US company. For a company from abroad it can be its own short name ("TSMC"), so there it rules out "none bad" too. The same name under a foreign tag leaves the company not known.
- **The kind of news is the triage's own tag, never a new reading of the headline.** Management, executive exits and accounts are governance. Litigation, enforcement and regulation are the second kind. The tags do not say whether a lawsuit is about misconduct, so the panel does not either.
- **The archive is trusted for five minutes and read when somebody asks.** The first reader after a quiet spell waits for it, a few seconds at most, and is told when it is not there yet.
- **Taiwan is read from its own exchange** (`ui/server/src/taiwan-facts.ts`), for companies above the same $2bn: size, price to earnings on the last four quarters, monthly sales, gross margin, and a return worked out from price to book and price to earnings. The files are free under Taiwan's Open Government Data License, which asks that the exchange is named, so every number says "Taiwan Stock Exchange". The Federal Reserve's daily rate turns them into dollars: the latest day for a company's size, the past year's average for its sales. The exchange publishes sales for the year so far, so a year's sales, and with it the rank in the industry, exist only once the December figures have been read (about 10 January). Banks and insurers get no sales rank, because they report sales after interest and Finviz counts them before. Companies on Taiwan's second exchange (TPEx) are not read yet.
- **`ui/server/src/taiwan-companies.ts` is our own filing too**: the English name and the industry of the larger Taiwanese companies. A line counts only while the exchange has the same short name under that code. A company that is not in it keeps the exchange's own abbreviation, and an industry only where the exchange's category is one industry.
- **Europe is read from yearly reports and US fund reports** (`ui/server/src/europe-facts.ts`), because no European exchange lets a program read its prices for free. Covered: the larger companies of the UK, France, Italy, Spain, the Netherlands, Sweden, Denmark, Finland, Norway, Belgium, Ireland, Portugal, Austria and Greece above the same $2bn. Not covered: Germany and Switzerland, whose reports are not in the free index.
  - Accounts: the yearly report each company must publish in a form a program can read (ESEF), from filings.xbrl.org (free, no key, no limit on use). Sales, growth on the year before, gross margin, return, price to earnings on that year. They are a year's figures and up to sixteen months old, and every one says which year.
  - Price: what US funds report they hold (SEC form N-PORT): the share's number (ISIN), how many, and what they are worth in dollars. The middle over at least three funds is the price on the funds' last day. The US certificate of the same share, in the SEC's lists of late trades, moves it to the newest day printed there, two to six weeks ago.
  - Size: that price times the number of shares, which is the year's profit divided by the profit per share. Where the rounding of the profit per share leaves that number more than 5% open, the year before is used, or the company is left out.
  - Left out rather than guessed: no price, no report, a jump in the price that may be a split, and a profit per share that does not fit the price (pence taken for pounds). The reason for each is in the reader's file, `europe-facts.json`, under `left_out`.
  - The first read is long: three fund files of about 440 MB, then about 300 reports. It keeps what it has, a restart goes on where it was, and the open Market step says what is being read or that it failed and when it is tried again (ten minutes later, then twice as long each time, six hours at most).
- **`ui/server/src/europe-companies.ts` is our own filing too**: ticker, ISIN, name, industry and US certificate. A share that is split or moves its seat gets a new ISIN, and drops out until the line here has it.
- **A subsector is a company's industry inside its sector row**, in the data provider's names, so the map holds nothing for it. That is one more reason to take whole industries: a row of several can be narrowed by the reader, a row of single names hardly.
- **Finviz is not read any more** (2026-12-30). Its robots.txt has `Disallow: /screener/stocks?*` for every program, and that was the only address the engine asked. The code that sent the requests is gone (`ui/server/src/universe-model.ts`; `finviz-stopped.test.ts` counts what goes out). Its saved numbers stay on disk and are not shown, because nothing found allows it: they leave the engine by no address, and count as not known. The list of US companies, their countries and their industries is its last one until the SEC's files have been read, and stands in after that only where those leave something open. A place in an industry by sales is given only where every US-listed company of it has a sales figure. Banks and insurers get none from their filings, because two of them can file two different lines as their sales. A company that also trades at home, and files no accounts the SEC counts together, takes its accounts and its size from its home source. P/E and yields stay with the share they were worked out on. Where a filing shows only the long-term debt, that part is an answer over a row's level, and under it the row says that some can be missing. What the lines here say about Finviz's numbers describes how the engine treats them where it has any.
- **Who the US-listed companies are comes from the SEC too** (`ui/server/src/sec-companies.ts`): its list of tickers and exchanges, and its quarterly data sets, which give every filer's name, industry code, country and forms. Five quarters are read, because a foreign company files once a year. A company that listed since the newest set is missing until the next one.
  - On the list: a close in the last 50 days, accounts filed in the last 500, and $2bn. Without a size, $1.4bn held by the funds is enough, and so is being a foreign company on our own list. Shells, trusts and bundles of loans are not companies, unless one stands on our own list or the last one: a company that came to the market through a shell keeps its code for a year. Notes, preferred shares and warrants are not shares of one.
  - The industry comes from **our own filing** (`ui/server/src/us-companies.ts`): about 2,000 larger companies in 134 industries, in the words the themes use. The SEC's code of 1987 knows no internet company, so for the others it decides only where it means one industry. Where it can mean several, or says only that it is a property trust, Finviz's last list answers, and after that nobody: the company is on the list and in no sector, and the market row says how many are. A bank or an insurer is told by its code even then, so it is not measured like the others.
  - The country is where the company has its office. One that files the American forms (10-K) is American when its seat is in a country chosen for tax or law (Ireland, Switzerland, Bermuda and the like), so Eaton is a US company and Toyota is not. Only such a filer gets a size from the US price, and only where its US share is not a certificate (ADS), which can stand for several shares of its own (thirteen for BeOne). The funds' reports name those, and so does the list of closes.
  - Nobody is lost for want of an answer. A company of Finviz's last list that still trades stays where the SEC's files leave its size or its industry open, and the line under the header says how many do. A company keeps the name it had, because what was read about it is filed under that name. A ticker that went to another company takes nothing over.
- **Every source tells how it does**: `GET /api/swarm/theme-screen/sources`, one row for each kind of number (`parts` in `ui/server/src/source-store.ts`), with the companies it covers, why some are left out, the last try, the last read that worked, the day of the data and the next read. It answers while there is no list of companies yet too. A number nobody read is left out, never zero.
- **The numbers of US companies come from the SEC** (`ui/server/src/filing-facts.ts`, `ui/server/src/sec-market.ts`; free, official, no key), each with its own day:
  - Accounts: the year to the newest quarter for sales, profits and margins, the newest balance sheet for debt and equity. Cash and dividends are the last full year's, because a company files them as a sum since January and the SEC's files hold only quarters and years. Sales growth over five years compares two full years under one name for the sales. More cash out than in is a yield below zero. Dividends are those of common shares: the sum paid on them, or, where that is not filed, the dividend declared on one share against the price of one, unless a split came in between. A filing with neither says nothing, so that company is not known: most of those pay none.
  - Price: the newest one from **CNBC or Yahoo** (`ui/server/src/share-prices.ts`), read twice a day, each in its own file and its own row in the list of sources. It must be in dollars, of a company with this name, a week old at most, and not far off the SEC's close. The newer day goes first, CNBC's on a tie. Two that are more than 5% apart about the same moment are both told, and nothing is worked out from either: neither is proven. Neither service gives programs a right to its data (Yahoo's terms and those of CNBC's former owner bar them): the owner wants free prices for internal use all the same (2026-12-31), under one rule. They are used while they answer normally, asked under a plain name, and a no is taken: no second try, no browser's name, no cookies, and nothing more from any of our readers for twelve hours, also after a restart (`ui/server/src/news/left-alone.ts`). A read that was cut short goes on where it stopped the next time.
  - Where neither has a price, the newest close in the SEC's list of late settlements stands in, two to six weeks old. It is never called today's, and every number that turns on it names its day or its age. The SEC's list also gives the close of a year ago, and says whether the newest price can follow a split: after such a jump the price is shown and nothing is worked out from it. The change over a year is left out after a jump that can be a split. A share that has not been in the list for 50 days has no price. How far a share is below its high is the newest price against the highest of 52 weeks from the same service, as long as that is no lower than the highest one in the SEC's list, or else the SEC's newest close against its highest. It is left out after any step of a fifth or more, because a small split spoils a high too, and where the list misses more than two weeks.
  - Size: the newest price on the diluted shares of the filing, or on the count on its first page where that is more. The funds' own count of its shares says whether the filing's count is in the same unit: they must hold between 1% and 130% of it. No size after a split since the filing, none where two counts of the shares are far apart or others own more than a third of the business, and none for a company that does not file the American forms, whose US share can stand for several of its own (by Finviz's last list: one outside the US and the S&P 500). Price to earnings, price to sales, dividend and cash flow yield need a size, so they are not known without one. What the funds own is their shares on a quarter's last day against the average count of that same quarter, or not known.
  - Debt: all of it only where the filing shows everything due within a year too, short-term loans included. Free cash flow is cash from operations less all that was paid for plant, equipment, and the software and rights a filing shows apart. Nothing that is not filed is taken for nought.
  - Insider buying (`ui/server/src/sec-insiders.ts`): the SEC's quarterly files of forms 3, 4 and 5. Counted are officers and directors, each once, whose report shows a purchase (code P) or a sale (code S) of $10,000 or more, over the year to the end of the newest file. Grants, options and tax are other codes. Reports that share a signer are one person's. A company with reports and no purchase has none, and that is an answer. One without a report is not known, nor is one where somebody more may have bought: a purchase without a price, one that a correction no longer shows, or trades under the same ticker by a number that is on no list now; and neither is anybody while one of the four quarters is missing or once the newest is 200 days old. A foreign company is never told: its insiders report to the SEC only since March 2026, and those of many countries can report at home instead.
  - No free source we may read was found for next year's forecasts, analyst targets, short interest, and what insiders hold. Those filters cannot be added and say why. Price to earnings, also against the industry, is therefore on the past twelve months.
- **The numbers of the filters a reader can add** have one source. For Europe the yearly report gives operating margin, debt, free cash flow yield and dividend. Debt and cash flow are not used for banks and insurers.
- **A new market** is one more reader like Taiwan's, which gives companies in the shape `HomeCompany` and is named in `registerThemeScreen`. What it has for the filters a reader can add goes in `more`, under its own source. The sectors take them in by industry, so the map needs no new line, except where a row names single companies.
- **A company the sources name is always in the screen.** When the board has no row for its sector, the engine gives it one, "<sector>, named by the sources".
- A company passing every step is a name to look at, not a recommendation.
