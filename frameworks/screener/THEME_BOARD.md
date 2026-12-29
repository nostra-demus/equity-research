# The Investor Themes Board

The screener's front page. It answers one question: **what do the largest public-market investors say will change over the next 6 to 12 months, and who gains and who loses if they are right?**

It is a reading of other people's published views, consolidated. It is not the engine's own forecast, it issues no rating, and it sets no price target. A theme that interests the reader is the starting point for company work; it is never a reason to own a stock on its own (CLAUDE.md §7: a view everyone holds is the consensus, not an edge).

- Data file: `screener/themes/board.json` (one file, rewritten whole on each refresh).
- Schema: `frameworks/screener/theme_board.schema.json`.
- Trusted list: `frameworks/screener/theme_sources.json`.
- Checker: `scripts/validate_theme_board.py` (run before every publish; a board that fails is not published).
- Producer: `/screener:themes` (`.claude/commands/screener/themes.md`).
- Reader: the cockpit, through the server. The UI never reads agent prose.

The root `CLAUDE.md` applies in full. Where this file is stricter, this file wins (§23).

---

## 1. Sources — the trusted list, free material only

1. **Only sources on the trusted list may support a theme.** The list is `frameworks/screener/theme_sources.json`. The board cannot add a source; adding one is a reviewed change to that file. This is the themes board's own firewall. It is separate from `sources.signal_gate.allowed` in `SWARM.md`, which governs news events, not investor outlooks.
2. **Free material only.** Never log in, never use a paid feed, never quote text from behind a paywall. Where a note is partly free, use the free part and say where the paywall starts in the source's `status_note`.
3. **Primary first.** Read the investor's own page, PDF or press release (`access: primary`). Use a dated press report of it (`access: secondary`, with the outlet named in `via`) only when the investor's own document could not be read, and never for a fact the primary document also carries (§4, §5). A secondary document is shown labelled on the screen.
4. **Every source on the list appears on the board with an honest status.**
   - `read` — at least one free document was read this run.
   - `paywalled` — the current material is for subscribers only.
   - `unreachable` — the page would not load this run.
   - `no_recent_outlook` — nothing covering the coming 6 to 12 months was found.
   A source that was not `read` supports nothing. It stays listed so the reader can see it was tried. Never fill the gap from memory.
5. **Recent material only.** A document cited by a view must have been published within 400 days of the board's `as_of` date. An older note cannot speak for the coming year (§20 stale data). A date given only as a year or a month is read as its first day, the conservative reading (§4), so record the month, and the day where the document shows it; a bare year is accepted only while the whole year still fits inside the limit.
6. **Date everything.** Each document carries `published` (as precise as the document states, never more) and `retrieved`.
7. **Venture capital is labelled as such.** A venture firm (`kind: venture_capital`) invests in private companies and writes about where technology is going, often years ahead of public markets. Its views are useful for spotting a theme early and are shown under their own label. They do not count as evidence of how public-market investors are positioned, so they never add to the source count behind a theme's `consensus` label (section 3). Their pushback still counts: a venture firm that disagrees makes a widely held theme `contested`.

## 2. Views — what each source actually said

Each theme lists `views`. One view is one source saying one thing.

- `claim` is a plain-English paraphrase that **keeps the source's numbers and its hedges** (§3: a claim keeps its qualifier). "Expects three more rate rises by March" is a claim. "Is hawkish" is not.
- `quote` is optional and must be **verbatim and short — 30 words at most** — and must literally appear in the cited document (§5). No stitched quotes, no ellipsis joins, no translation presented as a quote.
- `speaker` names the person when the document does. `locator` gives the page or section when the document has one.
- `stance` is `supports`, `challenges` or `mixed`. **Search for the pushback.** For every theme, look through every read source for a view that cuts against it and record it (§8). A theme with no recorded pushback must be one where none was found, not one where none was looked for.
- A view comes only from what was read this run. Do not carry a source's view over from an earlier board without re-reading the document.

## 3. Themes — how views become a theme

- A theme is a change in the world that several sources describe, stated as a short plain title (80 characters at most) and a one- or two-sentence `summary`.
- `what_is_changing` says what is different from a year ago, with numbers. `why_now` says why it matters in this window. Both are built only from the cited views.
- **`consensus` is derived, not chosen** (the checker enforces it):
  - `emerging` — three or fewer public-market sources mention it, however many venture firms do.
  - `contested` — four or more public-market sources, and at least one source of any kind challenges it or is mixed.
  - `consensus` — four or more public-market sources, and no source pushing back.
- Aim for 12 to 24 themes. Merge two themes when the same sources say the same thing about both. Split one when its winners and losers differ.
- A single-source idea is welcome as an `emerging` theme when the source is specific about mechanism. It is shown as one source's view, never as "the market thinks".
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
- This filing is the board's own classification, not something a source said (CLAUDE.md §3: label inference). The screen says so above the companies table. A tied company can therefore carry the sector of the theme's row and not the sector an index provider gives the listed company: a maker of advertising software is filed under Communication Services when the theme's row for advertising technology sits there.
- The validator refuses a company with no sector, and a tie to a row the theme does not have. The screen refuses a dangling tie too. A board published before this field existed still loads; its companies then show no sector.

## 6. What would change it

Each theme lists observable developments that would weaken or break it (§8, §17), from the sources where they give one (`basis: source`) and from the engine's reasoning where they do not (`basis: inference`). Prefer a level or an event to an adjective.

## 7. The hype cycle view

Every theme is plotted on the five phases of the technology hype cycle: Innovation Trigger → Peak of Inflated Expectations → Trough of Disillusionment → Slope of Enlightenment → Plateau of Productivity. The chart is a second angle on the same theme: how far the story has run.

**The reference.** `hype_cycle_reference` records the latest Gartner Hype Cycle reports and the placements that can be read for free. Gartner's full charts are for subscribers. So a placement is one of:

- `evidence: gartner_page` — read on a free gartner.com page; or
- `evidence: secondary_report` — a dated third-party description of Gartner's chart. It is shown as "reported by <source>, unverified" (§5).

Never state a Gartner placement from memory. If no free evidence places a technology, it is not in the reference.

**Placing a theme.**

- `basis: gartner` — only when the theme **is** a technology Gartner places (physical AI, AI agents, generative AI). The theme copies that entry's phase and position, and names it in `gartner_ref`.
- `basis: inference` — for every other theme, including every theme that is not a technology (interest rates, gold, India). This is the engine's own read of where the investor story stands. It is **not Gartner's view** and the screen says so. It may name a related Gartner entry in `gartner_ref` as context. Use this rubric and say in `rationale` which line applied and on what evidence:

| Phase | The investor story looks like this |
| --- | --- |
| Innovation Trigger | Sources describe it as new or just starting, or three or fewer name it. Little sign it is widely owned. |
| Peak of Inflated Expectations | Many sources name it favourably and it is widely owned; at least one warns it is crowded, expensive or already in prices. |
| Trough of Disillusionment | It has recently disappointed; sources are mostly cautious or negative. |
| Slope of Enlightenment | After a fall or a spell out of favour, the evidence is improving and sources are turning positive, with real dissent left. |
| Plateau of Productivity | Sources treat it as a settled background fact. Few argue about it. |

`position` is `early`, `mid` or `late` inside the phase. Use `mid` unless the evidence says otherwise.

## 8. Writing standard

CLAUDE.md §21 applies to every sentence the engine writes on the board. Plain words, short sentences, numbers kept. The checker rejects the banned marketing words in the engine's own sentences. Quotes are exempt: they are someone else's words.

## 9. What the board is not

- Not a forecast by the engine, and not a recommendation. No scores, no probabilities, no targets of its own.
- Not a substitute for filings. Nothing on the board may be cited by a research module as evidence about a company; a source's remark about a company is a lead to check, tier 10 at best (§4).
- Not complete. It reflects the free material read on its `as_of` date. The source list on the screen shows what was and was not read.
