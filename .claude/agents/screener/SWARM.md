---
id: screener
label: Screener
color: "#1499ab"
unit: signal
order: 2
layout: flow
command_ns: screener
run_root_template: screener/runs/{SIG_ID}
placeholder: SIG_ID
runs_root: screener/runs
decision_artifacts:
  - thesis_record.json
ledger_root: screener/ledger
board_index: screener/board/index.json
inbox_root: screener/inbox
schemas_root: frameworks/screener
# Investor themes board — the Screener's front page (doctrine §10 below; rules in
# frameworks/screener/THEME_BOARD.md). A capability block the engine reads generically (CLAUDE.md §26):
# `path` is the published board, `sources` the trusted source list inside schemas_root, `command` the
# slash command that refreshes it (/screener:themes), `screen` the map from the board's sector rows to the
# listed companies the Screening panel filters (THEME_BOARD.md §11). Both files are written only by that
# command, and are validated by scripts/validate_theme_board.py and scripts/validate_screen_map.py first.
# `impact` holds what a price behind a theme is worth in a company's own numbers (THEME_BOARD.md §12), checked
# by scripts/validate_impact_map.py. Without it the panel gives no such number.
theme_board:
  path: screener/themes/board.json
  sources: theme_sources.json
  command: themes
  screen: screener/themes/screen_map.json
  impact: screener/themes/impact_map.json
publication_schemas:
  - "run:intake.json=intake.schema.json"
  - "run:signal_payload.json=signal_payload.schema.json"
  - "run:candidates.json=candidates.schema.json"
  - "run:thesis_record.json=thesis_record.schema.json"
  - "run:thesis_integrity_review.json=thesis_integrity_review.schema.json"
  - "run:thesis_integrity_review_v*.json=thesis_integrity_review.schema.json"
  - "ledger:theses/*.json=thesis_record.schema.json"
  - "ledger:conviction/conviction_state/*.json=conviction.schema.json"
# Existing launcher entrypoints outside the canonical signal root. These have no signal-stage packet;
# changed ledger artifacts still pass the independent frozen/index schema gate.
publication_auxiliary_roots:
  - "conviction=screener/ledger/conviction/runs/CHK-????????-??"
  - "sweep=screener/inbox"
  - "handoff=screener/ledger"
calibrator: scripts/screener_calibrate.py
calibration_root: screener/ledger/conviction
decision_memory: equity_calls
routing:
  verdict_field: "Routing"
  terminal:
    - LOG
    - PARK
    - suppress
    - watchlist_no_source
    - watchlist_no_world_change
    - return_to_m0_2
    - watchlist_no_edge
    - watchlist_integrity_downgrade
    - watchlist_integrity_broken
  continue:
    - PROMOTE
    - Proceed
    - provisional
    - full_machine
  # thesis-integrity's own terminal codes (its Routing: Proceed reuses the shared "Proceed" value above —
  # a locked thesis that survives its own red-team is exactly as continue-worthy as any other Proceed).
  # See "Post-lock integrity review" below.
sources:
  signal_gate:
    reject_if_unapproved: true
    allowed:
      - Reuters
      - Associated Press
      - Bloomberg
      - AFP
      - Financial Times
      - The Wall Street Journal
      - CNBC
      - MarketWatch
      - The Economic Times
      - Business Standard
      - LiveMint
      - Moneycontrol
      - S&P Global Market Intelligence
      - SEC EDGAR
      - BSE / NSE Exchange Filing
      - Company Investor Relations Page
      - Baltic Exchange
      - LME
      - CME
      - ICE
      - IBKR
      - CapIQ
      - Tasnim News Agency
      - Official Government Statement
      - IEA
      - OPEC Secretariat
      - US EIA
      - Spark Commodities
      - Platts S&P Global
      - Argus Media
      - LSEG
      # Expanded coverage (machine-mirrored in ui/server/src/news/sources/approved-domains.ts; every
      #   feed verified live by scripts/verify-feeds.ts): regulators, exchanges, central banks,
      #   macro/data agencies, PR wires, and sector & global press.
      - "24/7 Wall St."
      - "Al Jazeera"
      - "Australian Financial Review"
      - "Axios"
      - "BBC News"
      - "Bank for International Settlements"
      - "Bank of Canada"
      - "Bank of England"
      - "Bank of Japan"
      - "Banking Dive"
      - "Benzinga"
      - "BioPharma Dive"
      - "Bureau of Economic Analysis"
      - "Bureau of Labor Statistics"
      - "Business Insider"
      - "Business Wire"
      - "BusinessKorea"
      - "CBC"
      - "CBS MoneyWatch"
      - "CFO Dive"
      - "CFTC Commitments of Traders"
      - "CIO Dive"
      - "CNBC-TV18"
      - "Canary Media"
      - "Carscoops"
      - "ClinicalTrials.gov"
      - "CoinDesk"
      - "Cointelegraph"
      - "Congressional Budget Office"
      - "Construction Dive"
      - "DOJ"
      - "DOL"
      - "Defense Daily"
      - "Defense News"
      - "Deutsche Welle"
      - "ECB Banking Supervision (SSM)"
      - "EE Times"
      - "ESG Dive"
      - "ESMA"
      - "Endpoints News"
      - "Euronext"
      - "European Banking Authority (EBA)"
      - "European Central Bank"
      - "European Medicines Agency"
      - "Eurostat"
      - "FERC"
      - "FRED (St. Louis Fed)"
      - "Federal Register"
      - "Federal Reserve Bank of New York"
      - "Federal Reserve Board"
      - "Federal Trade Commission (Press Releases)"
      - "Fierce Healthcare"
      - "FierceBiotech"
      - "FiercePharma"
      - "Forbes"
      - "Fortune"
      - "Fox Business"
      - "France 24"
      - "GeekWire"
      - "GlobeNewswire"
      - "Grocery Dive"
      - "Handelsblatt"
      - "Healthcare Dive"
      - "Hellenic Shipping News Worldwide"
      - "Hindustan Times (Business)"
      - "HousingWire"
      - "IEEE Spectrum"
      - "Investing.com"
      - "Manufacturing Dive"
      - "Maritime Executive"
      - "MedTech Dive"
      - "Mining.com"
      - "NDTV Profit"
      - "NHTSA"
      - "NPR"
      - "Nasdaq"
      - "Nikkei Asia"
      - "OSHA"
      - "Office of the Comptroller of the Currency"
      - "Offshore Energy"
      - "OilPrice.com"
      - "POLITICO"
      - "PR Newswire"
      - "Reserve Bank of Australia"
      - "Reserve Bank of India (RBI)"
      - "Restaurant Dive"
      - "Retail Dive"
      - "Rigzone"
      - "STAT News"
      - "Seatrade Maritime News"
      - "Securities and Exchange Board of India (SEBI)"
      - "SemiWiki"
      - "Simply Wall St"
      - "South Africa JSE / SENS"
      - "South China Morning Post"
      - "Splash247"
      - "Stock Titan"
      - "Supply Chain Dive"
      - "Sveriges Riksbank"
      - "Swiss National Bank"
      - "Taipei Exchange (TPEx)"
      - "Taiwan Stock Exchange (TWSE)"
      - "TechCrunch"
      - "Telecom Regulatory Authority of India (TRAI)"
      - "The Business Times (Singapore)"
      - "The Globe and Mail"
      - "The Guardian"
      - "The Hill"
      - "The Hindu BusinessLine"
      - "The Loadstar"
      - "The Register"
      - "The Straits Times"
      - "The Times of India (Business)"
      - "The Verge"
      - "TheStreet"
      - "Tom's Hardware"
      - "TreasuryDirect"
      - "U.S. CPSC"
      - "U.S. Census Bureau"
      - "U.S. Consumer Product Safety Commission"
      - "U.S. Department of War (formerly DoD)"
      - "U.S. Food & Drug Administration (Press Releases)"
      - "UK Financial Conduct Authority (FCA)"
      - "UK Investor Magazine"
      - "US Government agency (GovDelivery)"
      - "USDA National Agricultural Statistics Service"
      - "Utility Dive"
      - "WardsAuto (Automotive Dive)"
      - "World Bank Group"
      - "World Gold Council"
      - "World Steel Association (worldsteel)"
      - "World Trade Organization"
      - "Yahoo Finance"
      - "gCaptain"
      - "ship.energy (Bunkerspot)"
      # Top IBKR-tradable markets — Japan, UK, China, South Korea + US/India deepening (each feed verified live)
      - "Business Today"
      - "CGTN Business"
      - "City A.M."
      - "CnEVPost"
      - "Deccan Herald"
      - "ECNS (China News Service, English)"
      - "Financial Services Agency (FSA Japan)"
      - "Free Press Journal"
      - "Global Times"
      - "Japan Exchange Group (JPX)"
      - "Japan Today"
      - "KED Global (Korea Economic Daily, English)"
      - "Kyodo News (Japan Wire)"
      - "Nasdaq Trader"
      - "Office for National Statistics (ONS)"
      - "Outlook Business"
      - "Outlook Money"
      - "Sixth Tone"
      - "Sky News"
      - "TechNode"
      - "The Independent"
      - "The Japan Times"
      - "The Korea Herald"
      - "The Mainichi"
      - "The Motley Fool"
      - "The Print"
      - "The Standard (Evening Standard)"
      - "This is Money (Daily Mail)"
      - "Yonhap News Agency"
      - "nippon.com"
      # Genuinely-new high-edge expansion (Jun 2026): primary recall/regulatory feeds, new exchange
      #   regions, central banks, crypto/datacenter/semi trade press, weather catastrophe.
      - "Cision (Nordic regulatory wire)"
      - "Bank of Korea"
      - "Reserve Bank of New Zealand"
      - "TrendForce"
      - "CFPB"
      - "Drugs.com"
      - "DailyMed (NIH/NLM)"
      - "NOAA / National Hurricane Center"
      - "US National Weather Service"
      - "Atlanta Fed (GDPNow)"
      - "Blockworks"
      - "Decrypt"
      - "DataCenterDynamics"
      - "USGS Earthquakes"
      # International exchange primary filings (no program reads them, a person brings one in):
      - "HKEXnews (HK Exchange Filing)"
      - "ASX (Australia Exchange Filing)"
      # GDELT-queried global financial press:
      - "Barron's"
      - "The Economist"
      - "Caixin Global"
      - "Investor's Business Daily"
      - "Semafor Business"
      - "The Block (crypto)"
      - "Finextra"
      - "Les Echos"
      - "Il Sole 24 Ore"
      - "Expansión"
      - "The National (UAE)"
      - "Arab News"
      - "Bangkok Post"
      - "Business Day (BusinessLive)"
      - "DealStreetAsia"
      # UAE + Gulf / MENA direct-RSS coverage (Jul 2026; machine-mirrored in approved-domains.ts, every
      #   feed verified live by scripts/verify-feeds.ts). The National (UAE) and Arab News are listed
      #   above — they now also poll direct RSS. Mubasher/Argaam/Zawya carry Gulf listed-company &
      #   exchange news (DFM/ADX/Tadawul/QE).
      - "AGBI"
      - "Al-Monitor"
      - "ARN News Centre"
      - "Arab Times Kuwait"
      - "Arabian Business"
      - "Argaam"
      - "Daily News Egypt"
      - "Economy Middle East"
      - "Emirates 24|7"
      - "Gulf News"
      - "Gulf Times"
      - "Khaleej Times"
      - "Kuwait Times"
      - "MEED"
      - "Middle East Eye"
      - "Mubasher"
      - "Oman Observer"
      - "Qatar Tribune"
      - "Saudi Gazette"
      - "The New Arab"
      - "The Peninsula Qatar"
      - "Wamda"
      - "Zawya"
  thesis_structure:
    reject_if_unapproved: false
    note: "Prefer the signal_gate list plus primary data (filings, exchange data, official statistics). An off-list source must be dated and labelled, and never outranks an on-list source on the same fact. A social / Reddit (discovery-tier) item may corroborate a fact or surface a lead, but it does NOT satisfy M0.1's 60-second on-list source check on its own — find an on-list source before the thesis proceeds."
    # Paywall-aware fallback search order for M0.1 (screener-event-statement) when the primary source is
    # paywalled or its body extraction is weak. Tiers 1-3 reuse signal_gate.allowed (no duplication);
    # tiers 4-5 are scoped here because they are NEVER eligible to satisfy Gate 0 on their own — they only
    # ever corroborate an M0.1 fact, never gate a signal's intake. scripts/screener_confirmation_score.py
    # encodes this same tier order as its point table.
    fallback_search_order:
      - official_ir_exchange     # tier 1 — company press release, IR page, the filing on the company's own site (exchange sites closed to programs: CLAUDE.md §4)
      - regulator_filing         # tier 2 — SEC EDGAR, SEBI, FCA, ASIC, etc.
      - tier1_2_media            # tier 3 — sources.signal_gate.allowed (reused, not duplicated)
      - specialist_finance_blogs # tier 4 — sources.thesis_structure.specialist_blogs (below)
      - social_corroboration     # tier 5 — sources.thesis_structure.social_corroboration (below); weak, never sole
    specialist_blogs:
      - "Simply Wall St"
      - "Seeking Alpha"
      - "Zacks"
      - "Stockhead"
      - "Kalkine"
    social_corroboration:
      reject_if_unapproved: false
      promotion_eligible: false
      tier: 5
      note: "X/Twitter — corroboration-tier ONLY, modeled on sources.discovery (Reddit). NEVER sole confirmation for M0.1 (enforced in scripts/screener_confirmation_score.py: a tier-5-only alternate source can reach at most partially_confirmed, never confirmed). A verified company/IR/exchange/regulator account posting the SAME fact still only corroborates — it does not itself satisfy the source confirmation gate; find an on-list or tier-1-4 source."
      platforms:
        - "X (Twitter) — verified company/IR account"
        - "X (Twitter) — verified journalist/wire account"
  edge_definition:
    missing_reason_required: true
    preferred:
      - CapIQ
      - Bloomberg
      - Exchange data (NYSE / NASDAQ / CBOE, not the exchange sites that CLAUDE.md §4 closes to programs)
    allowed_market_data: "Reputable market-data sites are allowed for consensus, estimates, options, and positioning data — every such input is dated and labelled, and every unfilled field carries a missing_reason. Gate-0 strictness does NOT apply here."
  candidate_surfacing:
    exchanges_and_listings:
      - NSE
      - BSE
      - NYSE
      - NASDAQ
      - LSE
      - Other recognised national exchanges
    # News-impact sizing (screener-news-impact-sizing, NEWS_IMPACT.md) reads two further classes,
    # both dated and labelled, every unfilled field carrying a missing_reason (mirrors edge_definition):
    primary_source_for_event: "The company's own filing that quantifies the originating event — a SEBI LODR quarterly result / exchange intimation or annual-report Note (India), an 8-K / 10-Q (US), or the local equivalent (CLAUDE.md §27). This is the §4-preferred source for the event size; a vendor figure never substitutes for it (§5)."
    allowed_market_data: "Reputable market-data sites are allowed for the consensus forward base, forward/peer multiples, and the observed price move — every such input dated and labelled, every unfilled field carrying a missing_reason. Gate-0 strictness does NOT apply here. Prefer reusing edge_definition's already-gathered market-implied (M0.6.2) data over re-fetching (CLAUDE.md §2)."
  theme_board:
    reject_if_unapproved: true
    promotion_eligible: false
    free_sources_only: true
    registry: frameworks/screener/theme_sources.json
    rules: frameworks/screener/THEME_BOARD.md
    note: "INVESTOR-OUTLOOK tier — the published outlooks, notes and letters of the investors and banks on the trusted list (the registry above), read for what they expect over the next 6 to 12 months. A separate door from Gate 0: these sources feed ONLY the themes board (screener/themes/board.json). A house view is an opinion about the future, not a report that something happened, so it can never satisfy sources.signal_gate.allowed, never confirm an M0.1 event statement, and never stand in for a filing (CLAUDE.md §4: it sits in the presentation / dated-web band). Free sources only: no log-ins and no paywall workarounds; a source that cannot be read free is recorded with its status and supports nothing. A source not in the registry supports nothing; the registry changes only through a reviewed pull request (CLAUDE.md §28)."
  discovery:
    reject_if_unapproved: false
    promotion_eligible: false
    note: "DISCOVERY / SENTIMENT tier — low-trust, user-generated social sources (Reddit). Ingested into the news wire as the `social` source tier and HARD-CAPPED to the watch band: never a top pick, never an independent thesis driver (CLAUDE.md §4/§24). A social item may CORROBORATE an on-list source or flag an early lead, but it does NOT satisfy M0.1's 60-second on-list source check on its own. reddit.com is on the INGESTION firewall (approved-domains.ts) but deliberately NOT on signal_gate.allowed, and `social_discussion` is deliberately absent from intake.schema.json's input_nature enum — so a Reddit-only signal can never be promoted into a thesis. r/wallstreetbets is a crowding/euphoria caution input only, weighted lowest."
    subreddits:
      - "r/Layoffs — workforce-cut early-warning (margin & management-credibility)"
      - "r/cybersecurity — breach / operational-risk monitor for named public companies"
      - "r/Frugal — consumer trade-down thermometer (discretionary vs staples)"
      - "r/wallstreetbets — retail crowding / euphoria CAUTION input only (never a source)"
      - "r/ValueInvesting — contrarian / bear-case disconfirmation on named stocks"
      - "r/REBubble — housing / rates / consumer bear case (homebuilders, Home Depot / Lowe's, REITs, banks)"
      - "r/sysadmin — enterprise-IT vendor health (MSFT, Dell, Cisco, CrowdStrike)"
      - "r/msp — SMB-IT vendor health (Cisco/Meraki, SonicWall, Ubiquiti, CrowdStrike/SentinelOne, Pax8)"
      - "r/electricvehicles — EV adoption + Tesla / BYD sentiment"
      - "r/LocalLLaMA — AI / semis (open-weight model race + GPU demand, NVDA)"
      - "r/pharmacy — healthcare retail / PBM (CVS / Walgreens + drug shortages)"
---

# SCREENER SWARM — Idea-Generation Doctrine

This is the swarm-level rulebook for the screener: the idea-generation pipeline that turns a raw market signal (a headline, a filing, a price move, a human observation) into either a locked, machine-routable thesis record with named candidate companies — or an honest rejection. It implements the two-phase framework: **Phase 0.1** (the signal gauntlet: is this a new, high-impact event that should change an investment decision?) and **Phase 1** (the thesis assembly line M0.1–M0.6: event statement → world change → beneficiary map → time horizon → falsification → edge definition → routing).

The root `CLAUDE.md` constitution applies in full. Each module's `MODULE_RULES.md` adds module rules. If this file conflicts with a module file, the stricter, more conservative rule wins (§23).

## 1. The unit of work: a signal

- A signal is one event-shaped input. Its identity is `SIG-YYYYMMDD-<8char_hash>` (hash of normalized headline/URL + date). The run folder is `screener/runs/<SIG_ID>/`.
- Every signal starts as `screener/runs/<SIG_ID>/intake.json` (schema: `frameworks/screener/intake.schema.json`) with: `input_nature` (one of: human_prompt, news_headline, price_alert, regulatory_filing, earnings_release, earnings_call_transcript, company_press_release, exchange_announcement, commodity_price_move, shipping_rate_move, options_flow_alert, chart_pattern, geopolitical_event, macro_data_release), `source_name`, `source_url` (or `human_prompt_note`), `headline`, `body_text` (optional), `input_datetime`, `requested_by`.
- A signal is NOT a ticker. Tickers are banned until the `candidate-surfacing` module (see §5).

## 2. Gate 0 — the origin firewall

- The intake source must be on the `sources.signal_gate.allowed` list above. On-list newswires/officials are grade A; a secondary aggregator citing a grade-A source is grade B. Anything else fails Gate 0: the signal is recorded with status `watchlist_no_source` and the pipeline stops. No exceptions, no "but it looks credible".
- `human_prompt` inputs pass Gate 0 with `human_prompt_note` as the verbatim observation (there is no URL to check); the 60-second source check in M0.1 must then find an on-list source for the underlying fact, or the thesis fails at M0.1.
- Dedup before work: if the URL hash or normalized headline matches a ledger event from the last 72 hours with the same issuer(s), the intake agent applies the duplicate logic (Phase 0.1 Steps 4–7) at reduced cost — a hard duplicate is recorded (`action: suppress`) and the pipeline stops.

## 3. Phase 0.1 — the ten-step gauntlet (module `signal-gate`)

The deterministic logic is specified in the module's agents and `MODULE_RULES.md`: relevance → event types → entities/linkage → similarity vs the event ledger (48–72h window, same-issuer first) → fact delta → confirmation upgrade → pairwise classification → novelty → canonical action → materiality 0–100. A parallel generic-media check runs alongside the similarity/novelty steps and caps materiality when the content is a market-cap roundup, index summary, gainers/losers list, or other company-unspecific commentary with no quantified, investable fact.

**Promotion bands (the Phase 0.1 → Phase 1 gate):**
- `PROMOTE` — materiality ≥ 70: the signal proceeds to `thesis-structure`.
- `PARK` — materiality 40–69: recorded in the ledger and shown on the board as Parked; a human can re-launch it with an explicit override.
- `LOG` — materiality < 40, or canonical action `suppress`/duplicate: recorded in the ledger only.

These bands are doctrine, not engine code. Changing them is a one-line edit here and in `signal-gate/MODULE_RULES.md`.

## 4. Phase 1 — the thesis record (modules `thesis-structure`, `edge-definition`)

- The thesis record (`thesis_record.json`, schema: `frameworks/screener/thesis_record.schema.json`) is the single structured artifact. Its `meta.status` is one of: `active`, `watchlist_no_source`, `watchlist_no_world_change`, `watchlist_no_edge`, `provisional`, `full_machine`.
- **Locked booleans are locked.** `already_occurred=true`, `hypothetical_flag=false`, `ticker_check=true`, `expiry_condition_is_observable=true`, `expiry_condition_is_opinion=false`, `uncomfortable_check=true`, `causal_language_check=true`, `approved_source_check=true`. An agent that cannot truthfully set a locked boolean does not bend the field — it fails the gate and routes to the corresponding watchlist status.
- **The kill switch locks.** Once `edge-definition` completes and the record is locked (`locked: true`, `version: 1`), the falsification criteria (M0.5) cannot be moved. Amendments append to `version_history` and increment `version`; they never overwrite.
- **Edge routing bands (M0.6.6):** final edge score < 60 → `watchlist_no_edge`; 60–80 → `provisional`; > 80 → `full_machine`. The blended formula must be printed in the synthesis (visible math, §10-style).
- **Post-lock integrity review (module `thesis-integrity`).** A locked `provisional`/`full_machine` thesis is built entirely by agents whose job was to make the case FOR it — including a self-graded "uncomfortable check" on its own kill switch (M0.5). Before `candidate-surfacing` spends real work naming companies against it, `thesis-integrity` red-teams the record: steelmans the opposing side, attacks the M0.5 kill switch for being *fireproof* (a threshold no plausible near-term path could cross before the M0.4 horizon closes — practically unfalsifiable even though technically falsifiable), re-derives the M0.6.3–M0.6.5 variant/mispricing/trigger claims, and spot-checks the load-bearing numbers. This operationalizes `CLAUDE.md` §8 (disconfirmation is a required test, not a closing caveat) — the screener-scoped twin of `research/pre-mortem.md` + a light `research/verify-evidence.md`. It never edits `thesis_record.json` (locked) and never raises the edge score or routing — it can only hold the pipeline back. Verdict `Survives`/`Survives with haircut` → `Routing: Proceed` (candidate-surfacing runs); `Does not survive — downgrade` / `Thesis broken` → `Routing: watchlist_integrity_downgrade` / `watchlist_integrity_broken` (both terminal — the thesis stays on the board at its original status, but the pipeline stops before naming any company against it). Full rubric: `.claude/agents/screener/thesis-integrity/MODULE_RULES.md`.

## 5. The no-ticker rule, and where tickers begin

- M0.3 (beneficiary map) names industries and business models (with GICS), never companies or tickers. This is machine-checked (`ticker_check` object in the record: `performed`, `violations`, `repair_action`).
- `candidate-surfacing` is the FIRST module allowed to name companies. It runs only when routing is `provisional` or `full_machine` AND `thesis-integrity` returned `Routing: Proceed` — watchlist records, and any thesis that failed its own integrity review, keep their industry map visible on the board without spending on ticker mapping.
- Once tickers exist, `screener-news-impact-sizing` (layer 3) sizes the move the originating news *justifies on fundamentals* for the named candidates (`frameworks/screener/NEWS_IMPACT.md`): ΔValue → implied vs observed. It is a fundamentals floor, not a verdict — it never changes routing or the exposure/edge score, and issues no price target (CLAUDE.md §16).

## 6. Memory, ledger, and board state (canonical machine records)

- `screener/ledger/events.ndjson` — one line per processed signal (append-only; use `scripts/append-ndjson.sh`). This is the gauntlet's similarity/dedup memory.
- `screener/ledger/theses/<thesis_id>.json` — the locked thesis record copy (index for the board and for handoff).
- `screener/ledger/candidates/<thesis_id>.json` — the candidate shortlist for a routed thesis.
- `screener/ledger/handoffs.ndjson` — append-only handoff log; idempotency key `<thesis_id>::<ticker>`.
- `screener/board/index.json` (schema: `frameworks/screener/board_index.schema.json`) — the single machine-readable board state (inbox summary, signals by stage, theses by status, candidates, handoffs). Every synthesis/command that changes state updates it via `scripts/update_board_index.py`. The UI reads this file — it never scrapes agent prose.
- Every canonical record carries `status`, `status_reason`, `routing`, `routing_reason`, `next_action`, and a compact source evidence packet (`[{url, source_name, source_grade, retrieved_at, claim_supported}]`).
- **Plain English on board surfaces (CLAUDE.md §21).** `status_reason`, `routing_reason`, `prelim_note`, and `next_action` are shown verbatim on the cockpit's idea-board cards to a reader who may not work in finance. Write each as ONE short plain sentence that says what happened and why — no internal jargon (no "gauntlet", "Gate 0", "M0_x", "variant", "sterile"), no routing codes, no abbreviations a newspaper wouldn't use. Numbers and tickers stay; the §21 rule that plain is not vague applies.

## 7. Handoff — the bridge to the research swarm

- `full_machine` (and, at human discretion, `provisional`) theses surface candidates; a human shortlists a ticker and triggers `/screener:handoff <thesis_id> <TICKER>`.
- Handoff writes `data/<TICKER>/screener_thesis_<thesis_id>.md` — a self-contained memo of the locked thesis (event, world changes, beneficiary tier for THIS company's industry, horizon, falsifiers, edge view, convergence trigger), clearly labelled: *"Engine-generated screener thesis — treat as an internal user-note-tier source (CLAUDE.md §4 tier 9), not a filing."*
- Handoff is idempotent on `<thesis_id>::<ticker>`: a repeat call returns the existing seeded path and writes nothing new.
- Handoff does NOT launch the research run. The human launches `/research:full <TICKER>` (cockpit or CLI) with its own cost confirmation.

## 8. Writing and evidence standard

- §5 citation format everywhere: `[Source, Period/Date, Section]`. Web inputs dated and labelled. No vague citations.
- Banned in screener outputs (machine-checkable per module rules): "could benefit", "may be impacted", bare "significant"/"material" without a quantified basis, "the market hasn't realized" without coverage-gap evidence, causal verbs inside the M0.1 event statement.
- Numbers over adjectives. A magnitude is a number with a baseline, not a direction.

**Plain English in all human-readable prose — CLAUDE.md §21 applies to the whole screener swarm, not just board surfaces.**

Every output file has two kinds of text. Keep them separate:

- **Machine-facing — keep technical:** JSON field names, section-header codes (M0.1, M0.2, DIR-001, HARM-001, IND-002), routing-value lines (`Routing: PROMOTE`), SELF-CHECK bullets, and the `## Machine Output` block. Code reads these — do not rewrite them as plain English.
- **Human-facing — apply §21 strictly:** the Abstract, all narrative paragraphs, scoring-note text in tables, rationale text in table cells, the Decision or Routing Decision paragraph, "one line" summaries, and every sentence a reader's eye falls on.

§21 rules for human-facing prose:

1. **Use the simplest word that keeps the meaning.** Prefer: "sends to the thesis pipeline" (not "routes to the gauntlet"); "how much the market has already moved" (not "what is priced in"); "covered by analysts" (not "modelled by the sell-side"); "stops" (not "curtails"); "roughly" (not "approximately"); "forces the price higher" (not "catalyses upside repricing").
2. **Explain jargon in place on first use.** Keep the term and add a short plain meaning in a clause or parentheses. Example: "JKM (Japan-Korea Marker — Asia's main spot LNG price) rose 51%". Example: "TTF (Europe's main gas benchmark) settled at €45/MWh". After the first use, the bare term is fine.
3. **No investment-banking fluff.** Ban (in addition to the evidence-quality bans above): "well-positioned", "attractive opportunity", "robust", "robust growth", "meaningful impact" without a number, "aggressively", "synergies" without the specific amount, bare "headwinds"/"tailwinds" without naming the specific mechanism, "structural" as a filler adjective doing no real work, "the market hasn't priced this in" without the search-confirmed gap.
4. **Short sentences and short paragraphs.** Evidence lives in tables; prose explains what the evidence means. A rationale paragraph is 2–4 sentences — 5 is the maximum before cutting. A prose block that runs more than 6 sentences is almost always too long. A coverage-gap search description is 2–3 sentences (what was searched, what was found, what was absent) — not a full query dump.
5. **Write for a smart adult who has not worked in finance.** If a non-specialist would not follow a sentence, rewrite the sentence, not the analysis. Plain is not vague — every other §8 rule (numbers with baselines, §5 citations, no unsupported claims) still applies in full.

## 9. Adaptation note (NLP stack)

The source framework specifies an ML ingestion stack (FAISS embeddings, DeBERTa classification, FinBERT sentiment, FinGPT extraction, LightGBM ranking). This swarm encodes the SAME deterministic logic — thresholds, bands, matrices, penalties, overrides — as agent rubrics over an append-only ledger memory. The ML stack remains the documented productionization path for a future live-feed ingestion layer; nothing in the scoring logic changes if that layer is added in front.

## 10. The investor themes board — the Screener's front page

The gauntlet above starts from an event: something happened, is it new, does it change a decision. The themes board starts from the other end: **what do the largest public-market investors and banks say will change over the next 6 to 12 months, and which industries gain or lose if they are right?** It is the first thing a reader sees on the Screener. They study the themes one by one, and only then go to companies.

- **What it is.** One published file, `screener/themes/board.json` (schema `frameworks/screener/theme_board.schema.json`, rules `frameworks/screener/THEME_BOARD.md`), written by `/screener:themes` and by nothing else. It is declared in this manifest's `theme_board:` block, so the cockpit mounts it with no engine wiring (CLAUDE.md §26).
- **Whose views.** Only the sources on the trusted list (`frameworks/screener/theme_sources.json`; policy in `sources.theme_board`): large asset managers, bank research houses, private-markets managers, hedge funds, independent research, and venture investors (always labelled as venture capital — they speak about technology and private companies, not listed markets). Free material only. Every source gets an honest status; one that could not be read free is listed as such and supports nothing.
- **It reports; it does not conclude.** Every view names its source, document, link and date, keeps the source's own numbers and hedges (CLAUDE.md §3), and may carry a short word-for-word quote. Sources that disagree are shown beside those that agree; the label on a theme (agreed / disputed / early) is derived from the count of public-market sources, never chosen — venture firms do not add to that count, though their pushback still makes a theme disputed. The board carries no rating, no price target of the engine's own and no recommendation, and a theme with many supporters is a description of what is widely believed — which is closer to what is already in the price than to an edge (CLAUDE.md §7).
- **Sectors and sub-sectors, both directions.** Every theme names at least one sub-sector that gains and at least one that loses, with the mechanism. A row the sources state is cited to them; a row that is the engine's own reasoning is marked as inference and shown to the reader as "our inference".
- **Companies only where a source names them.** This is the one place outside `candidate-surfacing` where a company name may appear in the screener, and the bar is narrow: a trusted source named the company in the cited document, and the board repeats the source's reason. The no-ticker rule in §5 is unchanged for the thesis record — M0.3 still names industries only, and the board never feeds a company into a thesis.
- **The hype cycle is a second angle, not a verdict.** Each theme is placed on the five phases of the technology hype cycle. The position is our own best guess, worked out by a fixed rule from the free, fresh readings of at least 10 organisations and 5 named experts per theme, plus our own reading of the sources, with one vote each; `THEME_BOARD.md` §7 has the rule and the checker recomputes it. A theme with fewer shows its real count. A placement tells the reader how far the story has run; it is not a forecast of the price.
- **A theme is not a signal.** A theme does not enter the gauntlet and cannot be promoted, parked or locked. If a reader wants to act on one, the path is the existing one: a specific event goes through `/screener:signal`, and a specific company goes to research through the normal handoff. The board never launches either.
- **Freshness and failure.** A document older than 400 days cannot support a theme. The command validates a candidate with `scripts/validate_theme_board.py` and publishes only a board that passes; if it cannot pass, the previous board stays. The cockpit re-checks the file when it serves it and refuses a board that does not meet the contract rather than showing part of it.
