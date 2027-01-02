#!/usr/bin/env python3
"""Validate a themes board before it is published.

A board (screener/themes/board.json or commodity/themes/board.json, schema
frameworks/screener/theme_board.schema.json) is what the cockpit's themes desk shows: themes drawn from the
free public outlooks of the sources on that board's trusted list.
A JSON Schema can say what a field looks like; it cannot say that a quote's source exists, that a document
is recent enough to speak about the next 6 to 12 months, or that a "consensus" label matches the views
under it. This script checks those cross-references, so a board that passes can be traced end to end:
theme -> view -> document -> link.

Rules it enforces (frameworks/screener/THEME_BOARD.md states them for the author):
  1. The schema itself (through the repository's dependency-free checker).
  2. Ids are unique: sources, documents, themes, hype-cycle reports and readings. A technology may be
     placed by several firms, but only when every one of its rows carries a reading_id.
  3. Every source is on the board's trusted list, with the same kind. The list may also carry `board_rules`,
     which say what its board must hold (rules 14 and 15); a list that says nothing gets the Screener's rules.
  4. No document is dated after the board's `as_of`, and none was retrieved after it.
  5. A view cites a document that belongs to its source, whose source was actually read, and which was
     published no more than MAX_DOCUMENT_AGE_DAYS before `as_of` (an older note cannot speak for the
     coming year).
  6. A quote is short: MAX_QUOTE_WORDS words at most.
  7. Sector rows, companies and change triggers only cite sources that have a view in the same theme.
     Every company is filed under a sector, and a company tied to a sub-sector names a sector row that
     this theme really has, so the companies table and the sector map can point at each other.
  8. Every theme names at least one group that gains and one that loses.
  9. The consensus label is derived, not chosen, from the balance of views. Each source counts once,
     under its least favourable stance. Three or fewer sources that can lift a label -> emerging. Otherwise:
     fewer than three in five agree, or at least one in four disagrees -> contested; at least four in
     five agree and no more than one in ten disagrees -> consensus; in between -> majority. A `related`
     view is no vote. Venture capital firms invest in private companies: their votes are shown apart and
     are no part of the label. Producers, users and their trade bodies gain or lose from the answer: they
     never add to the count behind `emerging` and can never lift a label, but their pushback counts (the
     balance is taken with them and again without them, and the theme gets the weaker of the two).
 10. A hype-cycle position marked `combined` is worked out, not chosen: this script recomputes it from the
     readings it names (combine_readings below) and refuses any other phase, position, range or agreement.
     It must name every firm's reading of each subject it uses, so a firm that disagrees cannot be left out.
     One marked `gartner` (older boards) copies the Gartner entry it names; an `inference` one may name a
     related entry but never borrows a firm's authority.
 11. A "gartner_page" links to Gartner's own site and a "publisher_page" to the site of its report.
 12. A firm's own words become our phases only through the reviewed table in
     frameworks/screener/hype_scales.json: a translated row sits exactly where its scale step says.
 13. The engine's own sentences avoid the banned marketing words (CLAUDE.md §21). Quotes are exempt:
     they are someone else's words.
 14. A board carries one second angle, the one its trusted list asks for: every theme on the hype cycle, or
     the price outlook. A price is a source's own number, from a document of a source with a view in the
     theme, beside a latest price with its date and link.
 15. A company is listed because a source names it. Where the trusted list allows leading companies, one
     that no source names may stand too, but only with a dated page that proves its size.
 16. The source floor (frameworks/screener/hype_voices.json `floor`; boards dated before it are left as they
     were). Every theme rests on at least 10 organisations and 5 named people, each counted once however many
     rows it has, or says in `short_note` where we looked. Only a fresh, checked row of a name on the list
     may be used: six months old at most from the day the author published it, opened again by an agent that
     did not gather it, one row per voice and subject (hype-cycle charts aside). A person is an `expert_view` with a role, and does not
     count beside their own employer: that theme leaves the row out, and other themes may still use it. A judgement in words carries the words. A theme names the readings that
     argue against it, or says where a critic was looked for.
 17. Against the board before it: a theme whose place changed since that board carries `moved`, worked out by
     moved_by below, and no other theme does.

 18. The exact claim (boards that carry a `proposition`, and every board from EXACT_CLAIM_FROM on, unless the
     trusted list says `exact_claim: false`). Every theme states one proposition, and a view may vote only
     when it speaks about the period of the board, as a forecast or a preference, for the source itself, was
     found again in the document by an agent that did not gather it, and comes from a document no older than
     VOTE_MAX_AGE_DAYS that opens without accepting anything. Everything else is `related`.
 19. A person and the firm they work for, or two arms of one house, are one voice: the trusted list says so in
     `same_voice_as`, and only one of them may vote on a theme.
 20. A fact that an event can change (`facts`) is looked up again once `next_event` has passed.
 21. Against the board before it: a theme that is gone is named under `watch.retired` with the reason, and,
     where the exact claim is asked for, a theme that is new needs NEW_THEME_MIN_AGREE sources that agree,
     venture capital aside.

The board before it is found without being asked for: for a candidate it is the published board of the same
trusted list, for the published board it is the one on main before this change. --previous names another one.

Usage:
    python3 scripts/validate_theme_board.py <board.json> [--registry <theme_sources.json>] [--previous <board.json>]
    python3 scripts/validate_theme_board.py --fixture     # each committed fixture + its trusted list
    python3 scripts/validate_theme_board.py --selftest    # prove each rule can fail

Exit 0 = valid; 1 = violations printed; 2 = usage.
"""
from __future__ import annotations

import copy
import datetime
import json
import os
import re
import subprocess
import sys
import tempfile
from unittest import mock
from urllib.parse import urlparse

from validate_screener_json import Checker, nonfinite_errors

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA_PATH = os.path.join(REPO, "frameworks", "screener", "theme_board.schema.json")
REGISTRY_PATH = os.path.join(REPO, "frameworks", "screener", "theme_sources.json")
HYPE_SCALES_PATH = os.path.join(REPO, "frameworks", "screener", "hype_scales.json")
HYPE_VOICES_PATH = os.path.join(REPO, "frameworks", "screener", "hype_voices.json")
FIXTURE_PATH = os.path.join(REPO, "frameworks", "screener", "fixtures", "theme_board.json")
# Every committed fixture beside the trusted list that judges it: one board per second angle.
FIXTURES = [
    (FIXTURE_PATH, REGISTRY_PATH),
    (os.path.join(REPO, "frameworks", "commodity", "fixtures", "theme_board.json"), os.path.join(REPO, "frameworks", "commodity", "theme_sources.json")),
]

MAX_QUOTE_WORDS = 30
MAX_DOCUMENT_AGE_DAYS = 400
EMERGING_MAX_SOURCES = 3
SOURCE_KINDS = (
    "official_body", "asset_manager", "sell_side", "alternative_manager", "hedge_fund", "independent_research",
    "named_person", "industry_participant", "venture_capital",
)
# Kinds shown apart that can never lift a label (THEME_BOARD.md §3): venture firms do not invest in listed
# markets, and producers, users and their trade bodies gain or lose from the answer.
KINDS_KEPT_APART = ("industry_participant", "venture_capital")
# Of those, the kinds that are no part of the label at all, in either direction.
KINDS_NOT_COUNTED = ("venture_capital",)
# Rule 18 to 21 (THEME_BOARD.md §2 and §3).
EXACT_CLAIM_FROM = "2026-12-31"
VOTE_MAX_AGE_DAYS = 183
VOTE_SAID_AS = ("forecast", "preference")
CHECK_HOLDS_DAYS = 14  # how long one reading holds: a full run, two short ones and a missed week
NEW_THEME_MIN_AGREE = 3
# What a board's trusted list may ask of it, in its `board_rules` (THEME_BOARD.md §5 and §7).
SECOND_ANGLES = ("hype_cycle", "price_outlook")

# The hype cycle as 15 slots in order: each phase, early / mid / late.
HYPE_PHASES = (
    "innovation_trigger", "peak_of_inflated_expectations", "trough_of_disillusionment",
    "slope_of_enlightenment", "plateau_of_productivity",
)
HYPE_POSITIONS = ("early", "mid", "late")
OWN_CHART_WEIGHT = 2  # a firm that drew the technology on a hype cycle; every other vote counts once
AGREE_MAX_SPREAD, MIXED_MAX_SPREAD = 3, 6  # in slots; three slots are one phase
COMBINED_FIELDS = ("reading_refs", "own_reading", "range", "agreement")
GARTNER_HOSTS = ("gartner.com", "gartner.co.jp")
PERSON_KIND = "expert_view"  # a report whose publisher is one named person
WORDS_SCALE = "stated_judgement"  # read from what an author says, so the row must carry the words
OWN_VOICE = "Our own reading"

# CLAUDE.md §21. Matched as whole words, case-insensitive, in the engine's own sentences only.
BANNED_PHRASES = (
    "robust", "well positioned", "well-positioned", "best-in-class", "best in class",
    "attractive opportunity", "strong fundamentals", "headwind", "headwinds", "tailwind", "tailwinds",
    "re-rate", "re-rating", "secular", "utilise", "monetise", "idiosyncratic", "deleveraging",
)
BANNED_RE = re.compile(r"(?<![A-Za-z])(" + "|".join(re.escape(p) for p in BANNED_PHRASES) + r")(?![A-Za-z])", re.I)


def load_json(path: str):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def loose_date_start(value: str) -> datetime.date:
    """The FIRST day a YYYY / YYYY-MM / YYYY-MM-DD stamp can mean. Both date rules use it: a document
    must not be dated after the board, and its age is measured from this, the conservative reading."""
    parts = [int(p) for p in value.split("-")]
    return datetime.date(parts[0], parts[1] if len(parts) > 1 else 1, parts[2] if len(parts) > 2 else 1)


STANCE_RANK = {"supports": 0, "mixed": 1, "challenges": 2}
BALANCE_LABELS = ("contested", "majority", "consensus")  # weakest agreement first


def source_stances(views: list[dict]) -> dict[str, str]:
    """One vote per source: its least favourable stance, so a source that agrees in one place and
    disagrees in another is counted as disagreeing. Dissent is never averaged away (CLAUDE.md §3)."""
    worst: dict[str, str] = {}
    for view in views:
        source, stance = view.get("source_id"), view.get("stance")
        if not isinstance(source, str) or stance not in STANCE_RANK:
            continue
        if source not in worst or STANCE_RANK[stance] > STANCE_RANK[worst[source]]:
            worst[source] = stance
    return worst


def balance_label(stances: list[str]) -> str:
    """The label a set of votes earns. Whole-number arithmetic, so a share that sits exactly on a line
    falls the same way every time: `contested` when fewer than three in five agree or at least one in
    four disagrees; `consensus` when at least four in five agree and no more than one in ten disagrees;
    `majority` in between. A source in two minds counts as neither agreeing nor disagreeing."""
    total = len(stances)
    agree = sum(1 for s in stances if s == "supports")
    disagree = sum(1 for s in stances if s == "challenges")
    if 5 * agree < 3 * total or 4 * disagree >= total:
        return "contested"
    if 5 * agree >= 4 * total and 10 * disagree <= total:
        return "consensus"
    return "majority"


def ids_of_kinds(sources, kinds: tuple[str, ...]) -> set[str]:
    return {source["source_id"] for source in sources if source["kind"] in kinds}


def derived_consensus(views: list[dict], sources) -> str:
    """The label of a theme, from its votes and the kinds of the sources that cast them."""
    not_counted, cannot_lift = ids_of_kinds(sources, KINDS_NOT_COUNTED), ids_of_kinds(sources, KINDS_KEPT_APART)
    votes = {source: stance for source, stance in source_stances(views).items() if source not in not_counted}
    lifting = [stance for source, stance in votes.items() if source not in cannot_lift]
    if len(lifting) <= EMERGING_MAX_SOURCES:
        return "emerging"
    # A kind that cannot lift a label: it has to hold among the other sources alone as well.
    return min(balance_label(list(votes.values())), balance_label(lifting), key=BALANCE_LABELS.index)


def is_vote(view: dict) -> bool:
    return view.get("stance") in STANCE_RANK


def check_holds(day: str | None, as_of: str) -> bool:
    """Was this looked at recently enough to stand without another look?"""
    return day is not None and (datetime.date.fromisoformat(as_of) - datetime.date.fromisoformat(day)).days <= CHECK_HOLDS_DAYS


def too_old_to_vote(published: str, as_of: str) -> bool:
    return (datetime.date.fromisoformat(as_of) - loose_date_start(published)).days > VOTE_MAX_AGE_DAYS


PAGE_LIST_RE = re.compile(r"\bpp?\.\s*(\d+(?:(?:\s*[-–,&]\s*|\s+and\s+)\d+)*)", re.I)


def cited_pages(locator: str) -> list[int]:
    """The page numbers in "p.3, p.7" or "pp. 16-17 and 27". A table, a section or a roman page number is no page to count."""
    return [int(page) for listed in PAGE_LIST_RE.findall(locator) for page in re.findall(r"\d+", listed)]


def asks_exact_claim(board: dict, registry: dict | None) -> bool:
    if ((registry or {}).get("board_rules") or {}).get("exact_claim") is False:
        return False
    return board["as_of"] >= EXACT_CLAIM_FROM or any("proposition" in theme for theme in board["themes"])


def exact_claim_errors(board: dict, registry: dict | None, docs: dict) -> list[str]:
    """Rules 18 to 20: what makes a view a vote, one voice per house, and facts an event can change."""
    errors: list[str] = []
    voice_of = {row["source_id"]: row.get("same_voice_as") or row["source_id"] for row in (registry or {}).get("sources", [])}
    for ti, theme in enumerate(board["themes"]):
        label = f"themes[{ti}]({theme['theme_id']})"
        if "proposition" not in theme:
            errors.append(f"{label}.proposition — say in one sentence what the votes are about")
        heard: dict[str, str] = {}
        for vi, view in enumerate(theme["views"]):
            at = f"{label}.views[{vi}]({view['source_id']})"
            missing = [key for key in ("horizon", "said_as", "speaks_for_source") if key not in view]
            if missing:
                errors.append(f"{at} — {', '.join(missing)} missing")
                continue
            if not view["speaks_for_source"] and "speaker" not in view:
                errors.append(f"{at}.speaker — name who said it: it is not the source's own view")
            if not is_vote(view):
                continue
            doc = docs.get(view["doc_id"], {})
            if view["horizon"] != "window":
                errors.append(f"{at}.horizon — {view['horizon']!r} cannot vote; only a view about the {board['horizon']} can. Make it `related`")
            if view["said_as"] not in VOTE_SAID_AS:
                errors.append(f"{at}.said_as — a {view['said_as']} cannot vote. Make it `related`")
            if not view["speaks_for_source"]:
                errors.append(f"{at}.speaks_for_source — somebody the source quotes cannot vote for it. Make it `related`")
            if "checked" not in view:
                errors.append(f"{at}.checked — a vote is opened again by an agent that did not gather it. Until then it is `related`")
            elif doc and not doc["retrieved"] <= view["checked"] <= board["as_of"]:
                errors.append(f"{at}.checked — {view['checked']} must fall between retrieved and as_of")
            elif not check_holds(view["checked"], board["as_of"]):
                errors.append(f"{at}.checked — {view['checked']} is more than {CHECK_HOLDS_DAYS} days before as_of: open it again, or make it `related`")
            if doc and too_old_to_vote(doc["published"], board["as_of"]):
                errors.append(f"{at}.doc_id — published {doc['published']}; only a document of {VOTE_MAX_AGE_DAYS} days or less can vote. Make it `related`")
            voice = voice_of.get(view["source_id"], view["source_id"])
            if heard.setdefault(voice, view["source_id"]) != view["source_id"]:
                errors.append(f"{at} — {view['source_id']!r} and {heard[voice]!r} are one voice (same_voice_as) and both vote; keep one")
    refresh = board.get("refresh")
    if not refresh:
        errors.append("refresh — say when this board was refreshed and when the next run is due")
    else:
        if not refresh["last_search"] <= refresh["last_run"] <= board["as_of"]:
            errors.append("refresh — last_search, last_run and as_of must follow each other")
        if refresh["next_run"] <= board["as_of"]:
            errors.append(f"refresh.next_run — {refresh['next_run']} is not after as_of {board['as_of']}")
    for si, source in enumerate(board["sources"]):
        at = f"sources[{si}]({source['source_id']})"
        if "checked" not in source:
            errors.append(f"{at}.checked — the last day somebody tried to read it")
        elif source["checked"] > board["as_of"]:
            errors.append(f"{at}.checked — {source['checked']} is after as_of")
        if source["status"] == "read":
            if "last_read" not in source:
                errors.append(f"{at}.last_read — required for a source that was read")
            elif source["last_read"] > source.get("checked", board["as_of"]):
                errors.append(f"{at}.last_read — {source['last_read']} is after the last try")
            elif not check_holds(source["last_read"], board["as_of"]):
                errors.append(f"{at}.status — last read on {source['last_read']}, more than {CHECK_HOLDS_DAYS} days before as_of: read it again, or mark it `unreachable`")
            if all(doc.get("gate") for doc in source["documents"]):
                errors.append(f"{at}.status — every document asks something before reading: the source is `gated`, not `read`")
            for di, doc in enumerate(source["documents"]):
                if "coverage" not in doc:
                    errors.append(f"{at}.documents[{di}].coverage — say whether the document was read in full or in part")
    return errors


def fact_errors(board: dict) -> list[str]:
    """Rule 20, on every board that carries facts."""
    errors: list[str] = []
    theme_ids = {theme["theme_id"] for theme in board["themes"]}
    fact_ids: set[str] = set()
    for fi, fact in enumerate(board.get("facts", [])):
        at = f"facts[{fi}]({fact['fact_id']})"
        if fact["fact_id"] in fact_ids:
            errors.append(f"{at} — duplicate")
        fact_ids.add(fact["fact_id"])
        if not fact["as_of"] <= fact["checked"] <= board["as_of"]:
            errors.append(f"{at}.checked — {fact['checked']} must fall between the fact's as_of and the board's")
        if fact["next_event"] < board["as_of"]:
            errors.append(f"{at}.next_event — {fact['next_event']} has come: look the fact up again and set the next date")
        for ref in fact["themes"]:
            if ref not in theme_ids:
                errors.append(f"{at}.themes — {ref!r} is not a theme on this board")
    return errors


def gone_theme_errors(board: dict, previous: dict) -> list[str]:
    """Rule 21, every board: no theme leaves without a word."""
    kept = {theme["theme_id"] for theme in board["themes"]} | {row["theme_id"] for row in board.get("watch", {}).get("retired", [])}
    return [
        f"watch.retired — {theme['theme_id']!r} was on the board of {previous['as_of']} and is gone; name it and say why"
        for theme in previous["themes"] if theme["theme_id"] not in kept
    ]


def theme_change_errors(board: dict, previous: dict) -> list[str]:
    """Rules 20 and 21, where the exact claim is asked for: how a theme arrives, and a fact its event has overtaken."""
    before = {theme["theme_id"] for theme in previous["themes"]}
    kinds = {source["source_id"]: source["kind"] for source in board["sources"]}
    errors = []
    for ti, theme in enumerate(board["themes"]):
        if theme["theme_id"] in before:
            continue
        agree = sum(1 for source, stance in source_stances(theme["views"]).items() if stance == "supports" and kinds.get(source) not in KINDS_KEPT_APART)
        if agree < NEW_THEME_MIN_AGREE:
            errors.append(f"themes[{ti}]({theme['theme_id']}) — a new theme needs {NEW_THEME_MIN_AGREE} sources that agree, this one has {agree}; keep it under watch.claims")
    known = {fact["fact_id"]: fact["next_event"] for fact in previous.get("facts", [])}
    for fi, fact in enumerate(board.get("facts", [])):
        event = known.get(fact["fact_id"])
        if event and event != fact["next_event"] and event < board["as_of"] and fact["checked"] < event:
            errors.append(f"facts[{fi}]({fact['fact_id']}).checked — the event of {event} has come since {fact['checked']}: look the fact up again")
    return errors


def board_rules(registry) -> dict:
    """What this trusted list asks of its board. A list that says nothing gets the Screener's rules: every
    theme on the hype cycle, and only companies a source names."""
    rules = (registry or {}).get("board_rules") or {}
    return {"second_angle": rules.get("second_angle", "hype_cycle"), "leading_companies": rules.get("leading_companies", False)}


def hype_slot(row: dict) -> int:
    return HYPE_PHASES.index(row["phase"]) * len(HYPE_POSITIONS) + HYPE_POSITIONS.index(row["position"])


def slot_fields(slot: int) -> dict:
    return {"phase": HYPE_PHASES[slot // len(HYPE_POSITIONS)], "position": HYPE_POSITIONS[slot % len(HYPE_POSITIONS)]}


def weighted_quantile(votes: list[tuple[int, int]], part: int, whole: int) -> int:
    """The slot where part/whole of the weight is reached, counting from the start of the curve."""
    total = sum(weight for _, weight in votes)
    running = 0
    for slot, weight in sorted(votes):
        running += weight
        if whole * running >= part * total:
            return slot
    raise ValueError("no votes")


def weighted_median(votes: list[tuple[int, int]]) -> int:
    """The slot where half the weight is reached, counting from the start of the curve.

    Always a slot somebody voted for. An average would not be: a firm at the peak and a firm on the slope
    average out to the trough, a disappointment neither of them described. A tie takes the earlier slot."""
    return weighted_quantile(votes, 1, 2)


def votes_by_voice(readings: list[tuple[str, dict]], own: dict) -> dict[str, tuple[int, int]]:
    """Every vote on a theme, as name -> (slot, weight): one per firm or person, plus our own.

    `readings` is (publisher, placement). A firm with several readings of the same theme is first reduced to
    one slot, so publishing more never buys more say; its own hype-cycle chart outranks its translated scales."""
    by_firm: dict[str, list[dict]] = {}
    names: dict[str, str] = {}
    for publisher, placement in readings:
        key = publisher.strip().casefold()
        names.setdefault(key, publisher.strip())
        by_firm.setdefault(key, []).append(placement)
    votes = {OWN_VOICE: (hype_slot(own), 1)}
    for key, rows in by_firm.items():
        charted = [row for row in rows if row.get("mapping") == "own_hype_cycle"]
        slot = weighted_median([(hype_slot(row), 1) for row in charted or rows])
        votes[names[key]] = (slot, OWN_CHART_WEIGHT if charted else 1)
    return votes


def combine_readings(readings: list[tuple[str, dict]], own: dict) -> dict:
    """The best guess from every firm's and every person's reading of a theme plus our own."""
    by_voice = votes_by_voice(readings, own)
    votes = list(by_voice.values())
    # With 15 sources, some of them critics, the earliest and the latest vote are always far apart. Where the
    # middle half of the votes fall says how far the sources really differ, and one outlier cannot change it.
    low, high = weighted_quantile(votes, 1, 4), weighted_quantile(votes, 3, 4)
    spread = high - low
    if len(by_voice) == 2:  # one firm and ourselves
        agreement = "single"
    else:
        agreement = "agree" if spread <= AGREE_MAX_SPREAD else "mixed" if spread <= MIXED_MAX_SPREAD else "split"
    return {**slot_fields(weighted_median(votes)), "range": {"low": slot_fields(low), "high": slot_fields(high)}, "agreement": agreement}


def moved_by(before: dict[str, tuple[int, int]], after: dict[str, tuple[int, int]]) -> list[dict]:
    """The fewest changes of vote that carry a theme from its old place to its new one, strongest first.

    A vote pulls when it adds weight on the new side of the line or takes weight off the old side. Taking the
    changes by pull and stopping once the place is reached gives the smallest set that explains the move."""
    old, new = weighted_median(list(before.values())), weighted_median(list(after.values()))
    if old == new:
        return []
    later = new > old

    def pull(vote) -> int:
        if vote is None:
            return 0
        slot, weight = vote
        return weight if (slot >= new if later else slot <= new) else -weight
    changes = []
    for voice in before.keys() | after.keys():
        gain = pull(after.get(voice)) - pull(before.get(voice))
        if gain > 0:
            changes.append((-gain, voice != OWN_VOICE, voice.casefold(), voice))
    votes, movers = dict(before), []
    for _, _, _, voice in sorted(changes):
        votes.pop(voice, None)
        if voice in after:
            votes[voice] = after[voice]
        movers.append({"voice": voice, "change": "left" if voice not in after else "changed" if voice in before else "new"})
        place = weighted_median(list(votes.values())) if votes else new
        if place >= new if later else place <= new:
            break
    return movers


def theme_votes(board: dict, theme: dict) -> dict[str, tuple[int, int]] | None:
    """The votes behind one theme's combined place. None for any other kind of place."""
    hype = theme.get("hype_cycle") or {}
    if hype.get("basis") != "combined":
        return None
    reference = board["hype_cycle_reference"]
    publishers = {report["report_id"]: report["publisher"] for report in reference["reports"]}
    rows = {row["reading_id"]: row for row in reference["placements"] if "reading_id" in row}
    return votes_by_voice([(publishers[rows[rid]["report_id"]], rows[rid]) for rid in hype["reading_refs"]], hype["own_reading"])


def expected_moves(board: dict, previous: dict) -> dict[str, dict | None]:
    """theme_id -> the `moved` entry the board must carry for it, or None. A theme that was not on the board
    before, or whose place was not worked out from votes on both, did not move: there is nothing to compare."""
    before = {theme["theme_id"]: theme for theme in previous["themes"]}
    # A run that did not read the hype cycle again leaves its marks standing: they date from the last one that did.
    # Readings may have left since, too old or with their theme; none is new.
    old_rows = previous.get("hype_cycle_reference", {}).get("placements", [])
    untouched = all(row in old_rows for row in board.get("hype_cycle_reference", {}).get("placements", []))
    moves: dict[str, dict | None] = {}
    for theme in board["themes"]:
        old = before.get(theme["theme_id"])
        votes, old_votes = theme_votes(board, theme), theme_votes(previous, old) if old else None
        by = moved_by(old_votes, votes) if votes and old_votes else []
        stands = old.get("hype_cycle", {}).get("moved") if untouched and old else None
        moves[theme["theme_id"]] = {"from": slot_fields(hype_slot(old["hype_cycle"])), "since": previous["as_of"], "by": by} if by else stands
    return moves


def move_errors(board: dict, previous: dict) -> list[str]:
    if previous["as_of"] > board["as_of"]:
        return [f"as_of — the board before this one is newer ({previous['as_of']}) than this one ({board['as_of']})"]
    moves = expected_moves(board, previous)
    return [
        f"themes[{ti}]({theme['theme_id']}).hype_cycle.moved — {theme['hype_cycle'].get('moved')!r} but the board of {previous['as_of']} works out to {moves[theme['theme_id']]!r}"
        for ti, theme in enumerate(board["themes"]) if theme.get("hype_cycle", {}).get("moved") != moves[theme["theme_id"]]
    ]


def view_date(reading: dict, report: dict) -> datetime.date:
    """The day the author published the view: a later write-up of an old report does not make it fresh."""
    return min(loose_date_start(reading["published"]), loose_date_start(report["published"]))


def employers_of(voice: dict) -> set[str]:
    """Whom a person works for: one name or a list, since an adviser may also hold a chair."""
    employer = voice.get("employer") or []
    return {employer} if isinstance(employer, str) else set(employer)


def validate_voices(voices) -> list[str]:
    errors: list[str] = []
    floor = voices.get("floor", {})
    if sorted(floor) != ["from", "max_age_days", "organisations", "people"]:
        return ["hype_voices.floor — needs exactly from, max_age_days, organisations and people"]
    seen: set[str] = set()
    for index, row in enumerate(voices["voices"]):
        label = f"hype_voices.voices[{index}]({row.get('name')})"
        person = row.get("type") == "person"
        if row.get("type") not in ("organisation", "person"):
            errors.append(f"{label}.type — must be organisation or person")
        if str(row.get("name", "")).casefold() in seen or not str(row.get("name", "")).strip():
            errors.append(f"{label}.name — missing or listed twice")
        seen.add(str(row.get("name", "")).casefold())
        if person != bool(str(row.get("role", "")).strip()):
            errors.append(f"{label}.role — a person needs one, an organisation has none")
        if len(str(row.get("why_trusted", "")).strip()) < 12:
            errors.append(f"{label}.why_trusted — say in one sentence why this name is on the list")
        if not row.get("where_to_look") or not all(str(url).startswith("https://") for url in row["where_to_look"]):
            errors.append(f"{label}.where_to_look — at least one https page")
    return errors


def floor_errors(theme: dict, as_of: datetime.date, reports: dict, readings: dict, voices: dict) -> list[str]:
    """The source floor for one theme (rule 16)."""
    floor, known = voices["floor"], {row["name"]: row for row in voices["voices"]}
    hype = theme["hype_cycle"]
    if hype["basis"] != "combined":
        return [] if hype.get("short_note") else [".short_note — no firm or person places this theme; say where we looked"]
    errors: list[str] = []
    organisations: set[str] = set()
    people: set[str] = set()
    said: dict[tuple[str, str], str] = {}
    for reading_id in hype["reading_refs"]:
        reading = readings.get(reading_id)
        report = reports.get(reading["report_id"]) if reading else None
        if report is None:
            continue  # already reported
        name, person = report["publisher"], report.get("kind") == PERSON_KIND
        voice = known.get(name)
        if voice is None:
            errors.append(f".reading_refs — {name!r} ({reading_id}) is not in frameworks/screener/hype_voices.json")
        elif (voice["type"] == "person") != person:
            errors.append(f".reading_refs — {name!r} is listed as {voice['type']} but {report['report_id']!r} is of kind {report.get('kind')!r}")
        elif person and report.get("role") != voice["role"]:
            errors.append(f".reading_refs — {name!r} has the role {report.get('role')!r} on the board and {voice['role']!r} on the list")
        (people if person else organisations).add(name)
        if report.get("kind") != "hype_cycle" and said.setdefault((name, reading["technology_id"]), reading_id) != reading_id:
            errors.append(f".reading_refs — {name!r} is heard twice on one subject ({said[name, reading['technology_id']]}, {reading_id}); keep the newest")
        age = (as_of - view_date(reading, report)).days
        if age > floor["max_age_days"]:
            errors.append(f".reading_refs — {reading_id!r} is a view {age} days old; only views of {floor['max_age_days']} days or less count")
        if "checked" not in reading:
            errors.append(f".reading_refs — {reading_id!r} was not checked at its source by a second agent")
    for name in sorted(people):
        for employer in employers_of(known.get(name) or {}) & organisations:
            errors.append(f".reading_refs — {name!r} works for {employer!r}, which already has a vote on this theme")
    short = len(organisations) < floor["organisations"] or len(people) < floor["people"]
    counted = f"{len(organisations)} organisations and {len(people)} people"
    if short and "short_note" not in hype:
        errors.append(f" — rests on {counted}; the floor is {floor['organisations']} and {floor['people']}. Find more, or say in short_note where we looked")
    if not short and "short_note" in hype:
        errors.append(f".short_note — not needed: {counted} meet the floor")
    if "against" not in hype:
        errors.append(".against — name the readings that argue against the theme, or give an empty list and a no_dissent_note")
    else:
        stray = sorted(set(hype["against"]) - set(hype["reading_refs"]))
        if stray:
            errors.append(f".against — {', '.join(stray)} not among this theme's readings")
        if bool(hype["against"]) == ("no_dissent_note" in hype):
            errors.append(".no_dissent_note — required when nothing argues against the theme, and only then")
    if "moved" in hype and hype_slot(hype["moved"]["from"]) == hype_slot(hype):
        errors.append(".moved — it moved to where it already was")
    return errors


def on_site(url: str, sites) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(host == site or host.endswith("." + site) for site in sites)


def reference_errors(reference: dict, as_of: datetime.date, scales: dict) -> tuple[list[str], dict, dict, dict]:
    """Check the hype-cycle reports and placements; also return the lookups the themes need."""
    errors: list[str] = []
    reports: dict[str, dict] = {}
    for ri, report in enumerate(reference["reports"]):
        label = f"hype_cycle_reference.reports[{ri}]"
        if report["report_id"] in reports:
            errors.append(f"{label}.report_id — duplicate {report['report_id']!r}")
        reports[report["report_id"]] = report
        if report.get("scale") is not None and report["scale"] not in scales:
            errors.append(f"{label}.scale — {report['scale']!r} is not in frameworks/screener/hype_scales.json")
        if ("role" in report) != (report.get("kind") == PERSON_KIND):
            errors.append(f"{label}.role — a named person has one, and nobody else does")
        match = BANNED_RE.search(report.get("scale_note", ""))
        if match:
            errors.append(f"{label}.scale_note — banned word {match.group(1)!r} (CLAUDE.md §21); say it plainly")

    by_technology: dict[str, list[dict]] = {}
    readings: dict[str, dict] = {}
    for pi, placement in enumerate(reference["placements"]):
        label = f"hype_cycle_reference.placements[{pi}]"
        rows = by_technology.setdefault(placement["technology_id"], [])
        rows.append(placement)
        if len(rows) > 1 and not all("reading_id" in row for row in rows):
            errors.append(f"{label}.technology_id — duplicate {placement['technology_id']!r}; several firms may place it only when every row has a reading_id")
        report = reports.get(placement["report_id"])
        if report is None:
            errors.append(f"{label}.report_id — {placement['report_id']!r} is not a listed report")
        if placement["evidence"] == "gartner_page" and not on_site(placement["url"], GARTNER_HOSTS):
            errors.append(f"{label}.evidence — 'gartner_page' must link to gartner.com, got {placement['url']!r}")
        if placement["evidence"] == "publisher_page" and report is not None:
            home = (urlparse(report.get("url", "")).hostname or "").lower().removeprefix("www.")
            if not home or not on_site(placement["url"], (home,)):
                errors.append(f"{label}.evidence — 'publisher_page' must link to the same site as its report ({home or 'the report has no url'})")
        if datetime.date.fromisoformat(placement["retrieved"]) > as_of:
            errors.append(f"{label}.retrieved — {placement['retrieved']} is after as_of {as_of}")
        quote = placement.get("quote")
        if quote and len(quote.split()) > MAX_QUOTE_WORDS:
            errors.append(f"{label}.quote — {len(quote.split())} words; the limit is {MAX_QUOTE_WORDS}")

        if placement["evidence"] == "own_words" and report is not None and report.get("kind") != PERSON_KIND:
            errors.append(f"{label}.evidence — 'own_words' is for a named person; this report is of kind {report.get('kind')!r}")
        if "checked" in placement and not placement["retrieved"] <= placement["checked"] <= as_of.isoformat():
            errors.append(f"{label}.checked — {placement['checked']} must fall between retrieved {placement['retrieved']} and as_of {as_of}")

        if "reading_id" not in placement:
            continue
        if placement["reading_id"] in readings:
            errors.append(f"{label}.reading_id — duplicate {placement['reading_id']!r}")
        readings[placement["reading_id"]] = placement
        if loose_date_start(placement["published"]) > as_of:
            errors.append(f"{label}.published — {placement['published']} is after as_of {as_of}")
        missing = [key for key in ("stage_in_source", "mapping") if key not in placement]
        if missing:
            errors.append(f"{label} — a reading needs {' and '.join(missing)}")
            continue
        if report is None:
            continue
        if (placement["mapping"] == "own_hype_cycle") != (report.get("kind") == "hype_cycle"):
            errors.append(f"{label}.mapping — 'own_hype_cycle' goes with a report of kind hype_cycle and no other; this one is {report.get('kind')!r}")
        elif placement["mapping"] == "translated":
            if not report.get("scale_note"):
                errors.append(f"{label} — its report must say in scale_note how its scale maps to our phases")
            step = scales.get(report.get("scale"), {}).get("steps", {}).get(placement.get("scale_step"))
            if step is None:
                errors.append(f"{label}.scale_step — {placement.get('scale_step')!r} is not a step of the report's scale {report.get('scale')!r}")
            elif report["scale"] == WORDS_SCALE and not quote:
                errors.append(f"{label}.quote — a judgement in words must carry the words")
            elif hype_slot(step) != hype_slot(placement):
                errors.append(f"{label} — {placement['phase']}, {placement['position']} but its scale step {placement['scale_step']!r} means {step['phase']}, {step['position']}")

    # "Gartner" and "Gartner Japan" are one firm; two spellings would give it two votes.
    firms = sorted({reports[row["report_id"]]["publisher"].strip() for row in readings.values() if row["report_id"] in reports and reports[row["report_id"]].get("kind") != PERSON_KIND}, key=str.casefold)
    for first in firms:
        for other in firms:
            if other.casefold().startswith(first.casefold() + " "):
                errors.append(f"hype_cycle_reference.reports — {other!r} and {first!r} look like one firm; write its name one way, it has one vote")
    return errors, reports, by_technology, readings


def beside_employer(reading_ids: list[str], reports: dict, readings: dict, voices: dict) -> set[str]:
    """The readings of people who work for one of the organisations that vote among `reading_ids`."""
    employers = {row["name"]: employers_of(row) for row in voices["voices"]}
    voice = {rid: reports[readings[rid]["report_id"]] for rid in readings if readings[rid]["report_id"] in reports}
    firms = {voice[rid]["publisher"] for rid in reading_ids if rid in voice and voice[rid].get("kind") != PERSON_KIND}
    return {rid for rid, report in voice.items() if report.get("kind") == PERSON_KIND and employers.get(report["publisher"], set()) & firms}


def theme_hype_errors(hype: dict, as_of: datetime.date, reports: dict, by_technology: dict, readings: dict, voices: dict) -> list[str]:
    errors: list[str] = []
    ref = hype.get("gartner_ref")
    if ref is not None:
        rows = by_technology.get(ref, [])
        if not rows:
            errors.append(f".gartner_ref — {ref!r} is not a listed Gartner placement")
        elif len(rows) > 1:
            errors.append(f".gartner_ref — {ref!r} is placed by several firms; name the readings in reading_refs instead")
        elif hype["basis"] == "gartner" and hype_slot(hype) != hype_slot(rows[0]):
            errors.append(f" — marked gartner but its phase/position ({hype['phase']}, {hype['position']}) differ from {ref!r} ({rows[0]['phase']}, {rows[0]['position']})")
    if hype["basis"] != "combined":
        extra = [key for key in COMBINED_FIELDS if key in hype]
        return errors + ([f" — {', '.join(extra)} only belong to a combined position"] if extra else [])

    named = []
    for reading_id in hype["reading_refs"]:
        reading = readings.get(reading_id)
        if reading is None:
            errors.append(f".reading_refs — {reading_id!r} is not a listed reading")
            continue
        age = (as_of - loose_date_start(reading["published"])).days
        if age > MAX_DOCUMENT_AGE_DAYS:
            errors.append(f".reading_refs — {reading_id!r} was published {reading['published']}, {age} days before as_of; the limit is {MAX_DOCUMENT_AGE_DAYS}")
        named.append(reading)
    # Leaving a firm out would move the theme and hide the disagreement without any new evidence. A person whose
    # employer votes here is the one exception: that reading may still count on a theme the employer is not on.
    subjects = {reading["technology_id"] for reading in named}
    excused = beside_employer(hype["reading_refs"], reports, readings, voices)
    left_out = [rid for rid, reading in readings.items() if reading["technology_id"] in subjects and rid not in hype["reading_refs"] and rid not in excused]
    if left_out:
        errors.append(f".reading_refs — leaves out {', '.join(left_out)}, which place the same subject; name every firm's reading of it")
    if errors or any("mapping" not in reading or reading["report_id"] not in reports for reading in named):
        return errors  # the readings themselves are broken and already reported
    expected = combine_readings([(reports[reading["report_id"]]["publisher"], reading) for reading in named], hype["own_reading"])
    return errors + [
        f".{key} — {hype[key]!r} but the readings it names work out to {value!r}" for key, value in expected.items() if hype[key] != value
    ]


def validate_registry(registry) -> list[str]:
    errors: list[str] = []
    if not isinstance(registry, dict) or not isinstance(registry.get("sources"), list) or not registry["sources"]:
        return ["registry — must be an object with a non-empty `sources` list"]
    rules = registry.get("board_rules", {})
    if not isinstance(rules, dict) or set(rules) - {"second_angle", "leading_companies", "exact_claim"}:
        return ["registry.board_rules — may only hold second_angle, leading_companies and exact_claim"]
    if rules.get("second_angle", "hype_cycle") not in SECOND_ANGLES:
        errors.append(f"registry.board_rules.second_angle — must be one of {', '.join(SECOND_ANGLES)}")
    for key in ("leading_companies", "exact_claim"):
        if not isinstance(rules.get(key, False), bool):
            errors.append(f"registry.board_rules.{key} — must be true or false")
    seen: set[str] = set()
    for index, row in enumerate(registry["sources"]):
        label = f"registry.sources[{index}]"
        if not isinstance(row, dict):
            errors.append(f"{label} — must be an object")
            continue
        source_id = row.get("source_id")
        if not isinstance(source_id, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,59}", source_id):
            errors.append(f"{label}.source_id — must be a lower-case id")
            continue
        if source_id in seen:
            errors.append(f"{label}.source_id — duplicate {source_id!r}")
        seen.add(source_id)
        if row.get("kind") not in SOURCE_KINDS:
            errors.append(f"{label}.kind — {row.get('kind')!r} is not a known kind")
        if not isinstance(row.get("name"), str) or len(row["name"].strip()) < 2:
            errors.append(f"{label}.name — required")
        if not isinstance(row.get("why_trusted"), str) or len(row["why_trusted"].strip()) < 12:
            errors.append(f"{label}.why_trusted — say in one sentence why this source is on the list")
        where = row.get("where_to_look")
        if not isinstance(where, list) or not where:
            errors.append(f"{label}.where_to_look — at least one free starting page")
        else:
            for url in where:
                if not isinstance(url, str) or not url.startswith("https://"):
                    errors.append(f"{label}.where_to_look — {url!r} is not an https link")
        if not isinstance(row.get("search_hint"), str) or len(row["search_hint"].strip()) < 6:
            errors.append(f"{label}.search_hint — the words to search for this source's latest outlook")
        if row.get("free_access") not in ("free", "partly_free", "paywalled"):
            errors.append(f"{label}.free_access — must be free, partly_free or paywalled")
    ids = {row.get("source_id"): row.get("same_voice_as") for row in registry["sources"] if isinstance(row, dict)}
    kinds = {row.get("source_id"): row.get("kind") for row in registry["sources"] if isinstance(row, dict)}
    unproven = 0
    for index, row in enumerate(registry["sources"]):
        if not isinstance(row, dict):
            continue
        label = f"registry.sources[{index}]"
        other = row.get("same_voice_as")
        if "same_voice_as" in row and (other not in ids or other == row.get("source_id")):
            errors.append(f"{label}.same_voice_as — {other!r} is not another source on the list")
        elif other is not None and ids[other] is not None:
            errors.append(f"{label}.same_voice_as — {other!r} is itself a voice of {ids[other]!r}; name the house")
        elif other is not None and kinds[other] == "venture_capital" != row.get("kind"):
            errors.append(f"{label}.kind — {other!r} is a venture firm, so whoever speaks for it is `venture_capital` too")
        if "admitted" not in row:
            unproven += 1
            continue
        errors += [f"{label}.admitted{error}" for error in admission_errors(row["admitted"])]
    founding = registry.get("founding_sources")
    if founding is not None and unproven > founding:
        errors.append(f"registry — {unproven} sources carry no `admitted`, but only {founding} were on the list before the admission test (THEME_BOARD.md §1)")
    return errors


def admission_errors(proof) -> list[str]:
    """How a source got onto the list: the day, and the free, recent page of its own that was read."""
    if not isinstance(proof, dict) or set(proof) != {"on", "page", "published"}:
        return [" — needs exactly on, page and published"]
    try:
        on, published = datetime.date.fromisoformat(proof["on"]), loose_date_start(proof["published"])
    except (TypeError, ValueError):
        return [" — on is YYYY-MM-DD and published is a date"]
    errors = []
    if not isinstance(proof["page"], str) or not proof["page"].startswith("https://"):
        errors.append(".page — must be an https link")
    if not 0 <= (on - published).days <= MAX_DOCUMENT_AGE_DAYS:
        errors.append(f".published — {proof['published']} is not within {MAX_DOCUMENT_AGE_DAYS} days before {proof['on']}")
    return errors


def own_sentences(theme: dict):
    """(path, text) for every sentence the engine wrote itself in a theme — quotes excluded."""
    for key in ("title", "summary", "what_is_changing", "why_now"):
        yield key, theme.get(key, "")
    yield "proposition", theme.get("proposition", "")
    for i, view in enumerate(theme.get("views", [])):
        yield f"views[{i}].claim", view.get("claim", "")
    for i, row in enumerate(theme.get("sectors", [])):
        yield f"sectors[{i}].mechanism", row.get("mechanism", "")
    for i, row in enumerate(theme.get("companies", [])):
        yield f"companies[{i}].note", row.get("note", "")
    for i, row in enumerate(theme.get("what_would_change_it", [])):
        yield f"what_would_change_it[{i}].trigger", row.get("trigger", "")
    if "hype_cycle" in theme:
        yield "hype_cycle.rationale", theme["hype_cycle"].get("rationale", "")


def second_angle_errors(board: dict, angle: str) -> list[str]:
    """A board carries the one second angle its trusted list asks for, whole, and never the other one."""
    if angle == "hype_cycle":
        missing = [theme["theme_id"] for theme in board["themes"] if "hype_cycle" not in theme]
        errors = [f"themes — {', '.join(missing)} not placed on the hype cycle; this board places every theme"] if missing else []
        if "hype_cycle_reference" not in board:
            errors.append("hype_cycle_reference — required: this board places its themes on the hype cycle")
        if any("price_outlook" in theme for theme in board["themes"]):
            errors.append("themes — price_outlook belongs to a board whose trusted list asks for it (board_rules.second_angle)")
        return errors
    errors = []
    if "hype_cycle_reference" in board or any("hype_cycle" in theme for theme in board["themes"]):
        errors.append("hype_cycle — this board's second angle is the price outlook; leave the hype cycle out")
    if not any("price_outlook" in theme for theme in board["themes"]):
        errors.append("themes — no theme carries a price_outlook, which is this board's second angle")
    return errors


def price_outlook_errors(label: str, theme: dict, cited: set[str], docs: dict, doc_owner: dict, as_of: datetime.date) -> list[str]:
    """Every price is a source's own number, from a document this theme already cites that source for."""
    errors: list[str] = []
    seen: set[str] = set()
    for pi, price in enumerate(theme.get("price_outlook", [])):
        at = f"{label}.price_outlook[{pi}]({price['commodity']})"
        if price["commodity"] in seen:
            errors.append(f"{at} — listed twice in this theme")
        seen.add(price["commodity"])
        if datetime.date.fromisoformat(price["latest"]["as_of"]) > as_of:
            errors.append(f"{at}.latest.as_of — {price['latest']['as_of']} is after as_of {as_of}")
        calls: set[tuple[str, str]] = set()
        for fi, call in enumerate(price["forecasts"]):
            where = f"{at}.forecasts[{fi}]"
            if call["source_id"] not in cited:
                errors.append(f"{where}.source_id — {call['source_id']!r} has no view in this theme")
            if doc_owner.get(call["doc_id"]) != call["source_id"]:
                errors.append(f"{where}.doc_id — {call['doc_id']!r} is not a document of {call['source_id']!r}")
            elif (as_of - loose_date_start(docs[call["doc_id"]]["published"])).days > MAX_DOCUMENT_AGE_DAYS:
                errors.append(f"{where}.doc_id — {call['doc_id']!r} is older than {MAX_DOCUMENT_AGE_DAYS} days")
            if (call["source_id"], call["period"]) in calls:
                errors.append(f"{where} — {call['source_id']!r} already gave a number for {call['period']!r}")
            calls.add((call["source_id"], call["period"]))
    return errors


def cross_check(board: dict, registry: dict | None) -> list[str]:
    errors: list[str] = []
    as_of = datetime.date.fromisoformat(board["as_of"])

    registry_kinds = None
    if registry is not None:
        registry_kinds = {row["source_id"]: row.get("kind") for row in registry["sources"] if isinstance(row, dict) and "source_id" in row}

    sources: dict[str, dict] = {}
    doc_owner: dict[str, str] = {}
    docs: dict[str, dict] = {}
    for si, source in enumerate(board["sources"]):
        sid = source["source_id"]
        if sid in sources:
            errors.append(f"sources[{si}].source_id — duplicate {sid!r}")
        sources[sid] = source
        if registry_kinds is not None:
            if sid not in registry_kinds:
                errors.append(f"sources[{si}] — {sid!r} is not on the trusted list")
            elif registry_kinds[sid] != source["kind"]:
                errors.append(f"sources[{si}].kind — {source['kind']!r} differs from the trusted list's {registry_kinds[sid]!r}")
        for di, doc in enumerate(source["documents"]):
            label = f"sources[{si}].documents[{di}]"
            did = doc["doc_id"]
            if did in doc_owner:
                errors.append(f"{label}.doc_id — duplicate {did!r}")
            doc_owner[did] = sid
            docs[did] = doc
            if datetime.date.fromisoformat(doc["retrieved"]) > as_of:
                errors.append(f"{label}.retrieved — {doc['retrieved']} is after as_of {board['as_of']}")
            if loose_date_start(doc["published"]) > as_of:
                errors.append(f"{label}.published — {doc['published']} is after as_of {board['as_of']}")

    rules = board_rules(registry)
    errors += second_angle_errors(board, rules["second_angle"])
    reports, by_technology, readings, voices, floored = {}, {}, {}, {}, False
    if "hype_cycle_reference" in board:
        found, reports, by_technology, readings = reference_errors(board["hype_cycle_reference"], as_of, load_json(HYPE_SCALES_PATH)["scales"])
        errors += found
        voices = load_json(HYPE_VOICES_PATH)
        errors += validate_voices(voices)
        floored = board["as_of"] >= voices["floor"]["from"]
        if floored:
            # Two rows for one report and subject would show one view twice (a page and a write-up of it).
            pairs: dict[tuple[str, str], str] = {}
            for reading_id, reading in readings.items():
                first = pairs.setdefault((reading["report_id"], reading["technology_id"]), reading_id)
                if first != reading_id:
                    errors.append(f"hype_cycle_reference.placements — {first!r} and {reading_id!r} are one report on one subject; keep the one read on the author's own page")

    errors += fact_errors(board)
    for row in board.get("watch", {}).get("retired", []):
        if row["theme_id"] in {theme["theme_id"] for theme in board["themes"]}:
            errors.append(f"watch.retired — {row['theme_id']!r} is still a theme on this board")
    if asks_exact_claim(board, registry):
        errors += exact_claim_errors(board, registry, docs)
    theme_ids: set[str] = set()
    for ti, theme in enumerate(board["themes"]):
        label = f"themes[{ti}]({theme['theme_id']})"
        if theme["theme_id"] in theme_ids:
            errors.append(f"{label}.theme_id — duplicate")
        theme_ids.add(theme["theme_id"])

        first_seen = datetime.date.fromisoformat(theme["first_seen"])
        updated = datetime.date.fromisoformat(theme["updated"])
        if updated > as_of:
            errors.append(f"{label}.updated — {theme['updated']} is after as_of {board['as_of']}")
        if first_seen > updated:
            errors.append(f"{label}.first_seen — {theme['first_seen']} is after updated {theme['updated']}")

        cited: set[str] = set()
        for vi, view in enumerate(theme["views"]):
            vlabel = f"{label}.views[{vi}]"
            sid, did = view["source_id"], view["doc_id"]
            source = sources.get(sid)
            if source is None:
                errors.append(f"{vlabel}.source_id — {sid!r} is not a listed source")
                continue
            if source["status"] != "read":
                errors.append(f"{vlabel}.source_id — {sid!r} was not read ({source['status']}); it cannot support a theme")
            if doc_owner.get(did) != sid:
                errors.append(f"{vlabel}.doc_id — {did!r} is not a document of {sid!r}")
            else:
                if docs[did].get("gate"):
                    errors.append(f"{vlabel}.doc_id — {did!r} asks for {docs[did]['gate']} before reading; no view may rest on it")
                last = docs[did].get("pages")
                beyond = [page for page in cited_pages(view.get("locator", "")) if last and page > last]
                if beyond:
                    errors.append(f"{vlabel}.locator — page {beyond[0]} is cited, but {did!r} has {last} pages")
                # A stamp that gives only a year or a month is read as its FIRST day — the conservative
                # reading (CLAUDE.md §4). Reading it as its last day would let a January note stamped
                # with the bare year pass for most of a second year.
                age = (as_of - loose_date_start(docs[did]["published"])).days
                if age > MAX_DOCUMENT_AGE_DAYS:
                    errors.append(
                        f"{vlabel}.doc_id — {did!r} was published {docs[did]['published']}, {age} days before as_of; "
                        f"the limit is {MAX_DOCUMENT_AGE_DAYS}"
                    )
            cited.add(sid)
            quote = view.get("quote")
            if quote and len(quote.split()) > MAX_QUOTE_WORDS:
                errors.append(f"{vlabel}.quote — {len(quote.split())} words; the limit is {MAX_QUOTE_WORDS}")

        expected = derived_consensus(theme["views"], sources.values())
        if theme["consensus"] != expected:
            errors.append(f"{label}.consensus — {theme['consensus']!r} but the views under it derive {expected!r}")

        sides = {row["side"] for row in theme["sectors"]}
        for side in ("beneficiary", "harmed"):
            if side not in sides:
                errors.append(f"{label}.sectors — no {side} row; every theme names who gains and who loses")
        for group in ("sectors", "companies", "what_would_change_it"):
            for ri, row in enumerate(theme[group]):
                for ref in row["source_refs"]:
                    if ref not in cited:
                        errors.append(f"{label}.{group}[{ri}].source_refs — {ref!r} has no view in this theme")
        sector_rows = {(row["sector"], row["sub_sector"]) for row in theme["sectors"]}
        for ci, company in enumerate(theme["companies"]):
            if company["ticker"] is not None and company["exchange"] is None:
                errors.append(f"{label}.companies[{ci}] — a ticker needs its exchange")
            tied = company.get("sub_sector")
            if tied is not None and (company["sector"], tied) not in sector_rows:
                errors.append(
                    f"{label}.companies[{ci}] — tied to {company['sector']!r}: {tied!r}, which is not a sector row of this theme"
                )
            proof = company.get("proof_of_scale")
            if not company["source_refs"] and not (rules["leading_companies"] and proof):
                errors.append(
                    f"{label}.companies[{ci}] — no source names {company['name']!r}"
                    + ("; a leading company also needs proof_of_scale" if rules["leading_companies"] else "; this board lists a company only when a source names it")
                )
            for key in ("published", "retrieved") if proof else ():
                if loose_date_start(proof[key]) > as_of:
                    errors.append(f"{label}.companies[{ci}].proof_of_scale.{key} — {proof[key]} is after as_of {as_of}")

        if "hype_cycle" in theme:
            errors += [f"{label}.hype_cycle{error}" for error in theme_hype_errors(theme["hype_cycle"], as_of, reports, by_technology, readings, voices)]
            if floored:
                errors += [f"{label}.hype_cycle{error}" for error in floor_errors(theme, as_of, reports, readings, voices)]
        errors += price_outlook_errors(label, theme, cited, docs, doc_owner, as_of)

        for path, text in own_sentences(theme):
            match = BANNED_RE.search(text or "")
            if match:
                errors.append(f"{label}.{path} — banned word {match.group(1)!r} (CLAUDE.md §21); say it plainly")
    return errors


def blank_text_errors(doc, path: str = "") -> list[str]:
    """Reject empty or whitespace-only text anywhere on the board.

    The server and the browser re-check the board (ui/shared/theme-board.ts) and refuse the WHOLE board on
    a blank required field, so a blank the publish gate lets through would take every theme off the screen.
    One rule for every text field keeps this gate at least as strict as that one: absent information is
    `null` or a missing key, never an empty string."""
    if isinstance(doc, str):
        return [] if doc.strip() else [f"{path or '(root)'} — blank text; use null or leave the key out"]
    if isinstance(doc, list):
        return [error for index, value in enumerate(doc) for error in blank_text_errors(value, f"{path}[{index}]")]
    if isinstance(doc, dict):
        return [error for key, value in doc.items() for error in blank_text_errors(value, f"{path}.{key}" if path else key)]
    return []


def validate_board(board, registry=None, schema=None, previous=None) -> list[str]:
    schema = schema if schema is not None else load_json(SCHEMA_PATH)
    checker = Checker(schema)
    checker.check(schema, board, "")
    errors = nonfinite_errors(board) + blank_text_errors(board) + [e for e in checker.errors if "is not a finite JSON number" not in e]
    if errors:
        return errors  # cross-checks assume the shape is right
    if registry is not None:
        registry_errors = validate_registry(registry)
        if registry_errors:
            return registry_errors
    errors = cross_check(board, registry)
    if previous is None or errors:
        return errors
    return move_errors(board, previous) + gone_theme_errors(board, previous) + (theme_change_errors(board, previous) if asks_exact_claim(board, registry) else [])


def selftest() -> int:
    """Every cross-check must be able to fail (CLAUDE.md §17: a test the status quo always passes is no test)."""
    board = load_json(FIXTURE_PATH)
    registry = load_json(REGISTRY_PATH)
    failures: list[str] = []

    def expect(name: str, mutate, needle: str):
        candidate = copy.deepcopy(board)
        mutate(candidate)
        found = validate_board(candidate, registry)
        if not any(needle in error for error in found):
            failures.append(f"{name}: expected an error containing {needle!r}, got {found[:3]}")

    baseline = validate_board(board, registry)
    if baseline:
        failures.append(f"fixture must be valid, got {baseline[:5]}")

    theme0 = lambda b: b["themes"][0]  # noqa: E731
    expect("schema: unknown key", lambda b: b.update({"extra": 1}), "additional property")
    expect("schema: http link", lambda b: b["sources"][0]["documents"][0].update({"url": "http://example.com/x"}), "does not match pattern")
    expect("off-list source", lambda b: b["sources"][0].update({"source_id": "not-on-the-list"}), "not on the trusted list")
    expect("kind drift", lambda b: b["sources"][0].update({"kind": "hedge_fund" if b["sources"][0]["kind"] != "hedge_fund" else "sell_side"}), "differs from the trusted list")
    expect("document from the future", lambda b: b["sources"][0]["documents"][0].update({"published": "2999-01-01"}), "is after as_of")
    expect("stale document", lambda b: [d.update({"published": "2001"}) for s in b["sources"] for d in s["documents"]], "days before as_of")
    last_year = str(datetime.date.fromisoformat(board["as_of"]).year - 1)
    expect("year-only stamp is read as its first day", lambda b: [d.update({"published": last_year}) for s in b["sources"] for d in s["documents"]], "days before as_of")
    expect("unknown source in a view", lambda b: theme0(b)["views"][0].update({"source_id": "ghost-source"}), "is not a listed source")
    expect("document of another source", lambda b: theme0(b)["views"][0].update({"doc_id": "ghost-doc"}), "is not a document of")

    def unread(b):
        sid = theme0(b)["views"][0]["source_id"]
        for source in b["sources"]:
            if source["source_id"] == sid:
                source.update({"status": "paywalled", "status_note": "selftest: marked unread"})
    expect("unread source", unread, "was not read")
    expect("long quote", lambda b: theme0(b)["views"][0].update({"quote": " ".join(["word"] * 31)}), "the limit is 30")
    expect("wrong consensus label", lambda b: theme0(b).update({"consensus": "emerging" if theme0(b)["consensus"] != "emerging" else "consensus"}), "derive")
    expect("no losers", lambda b: theme0(b).update({"sectors": [r for r in theme0(b)["sectors"] if r["side"] == "beneficiary"] * 2}), "no harmed row")
    expect("uncited ref", lambda b: theme0(b)["sectors"][0].update({"basis": "source", "source_refs": ["ghost-source"]}), "has no view in this theme")
    expect("ticker without exchange", lambda b: theme0(b).update({"companies": [{"name": "Example Co", "ticker": "EXM", "exchange": None, "sector": "Industrials", "side": "beneficiary", "note": "selftest company row", "source_refs": [theme0(b)["views"][0]["source_id"]]}]}), "needs its exchange")
    company = lambda b, **fields: theme0(b).update({"companies": [{"name": "Example Co", "ticker": None, "exchange": None, "sector": "Industrials", "side": "beneficiary", "note": "selftest company row", "source_refs": [theme0(b)["views"][0]["source_id"]], **fields}]})  # noqa: E731
    expect("empty ticker instead of null", lambda b: company(b, ticker="", exchange=""), "blank text")
    expect("whitespace-only name", lambda b: company(b, name="   "), "blank text")
    expect("company with no sector", lambda b: theme0(b)["companies"][0].pop("sector"), "sector")
    expect("company in a sector the standard does not have", lambda b: company(b, sector="Technology"), "not in enum")
    expect("company tied to a row the theme does not have", lambda b: company(b, sub_sector="An industry this theme never names"), "is not a sector row of this theme")
    row0 = lambda b: theme0(b)["sectors"][0]  # noqa: E731
    expect("company tied to a real sub-sector under the wrong sector", lambda b: company(b, sector="Utilities" if row0(b)["sector"] != "Utilities" else "Energy", sub_sector=row0(b)["sub_sector"]), "is not a sector row of this theme")
    expect("unknown gartner ref", lambda b: theme0(b)["hype_cycle"].update({"basis": "gartner", "gartner_ref": "ghost-tech"}), "is not a listed Gartner placement")

    def wrong_phase(b):
        placement = b["hype_cycle_reference"]["placements"][0]
        other = "plateau_of_productivity" if placement["phase"] != "plateau_of_productivity" else "innovation_trigger"
        theme0(b)["hype_cycle"].update({"basis": "gartner", "gartner_ref": placement["technology_id"], "phase": other})
    expect("gartner phase drift", wrong_phase, "marked gartner but")
    expect("gartner page off-domain", lambda b: b["hype_cycle_reference"]["placements"][0].update({"evidence": "gartner_page", "url": "https://example.com/chart"}), "must link to gartner.com")

    # Several firms' readings combined. The committed fixture is kept to the older shape on purpose (a board
    # written before this rule must still pass), so the combined one is built here.
    def combined(b, own=("peak_of_inflated_expectations", "late")):
        reference = b["hype_cycle_reference"]
        gartner = reference["placements"][0]
        gartner.update({"reading_id": "r-gartner", "stage_in_source": "drawn at the peak", "mapping": "own_hype_cycle", "phase": "peak_of_inflated_expectations", "position": "mid"})
        next(r for r in reference["reports"] if r["report_id"] == gartner["report_id"])["kind"] = "hype_cycle"
        reference["reports"].append({
            "report_id": "firm-survey", "title": "Example survey", "publisher": "Example Firm", "published": b["as_of"], "url": "https://www.example.com/report",
            "access": "public", "kind": "maturity_survey", "scale": "adoption_steps", "scale_note": "Selftest: five adoption steps, mapped by the table.",
        })
        reference["placements"].append({
            "reading_id": "r-firm", "technology_id": gartner["technology_id"], "technology": gartner["technology"], "phase": "slope_of_enlightenment", "position": "mid",
            "time_to_plateau": "not_stated", "report_id": "firm-survey", "evidence": "publisher_page", "source_name": "Example Firm", "url": "https://example.com/page",
            "published": b["as_of"], "retrieved": b["as_of"], "stage_in_source": "4 of 5, scaling", "mapping": "translated", "scale_step": "scaling",
        })
        theme0(b)["hype_cycle"] = {
            "phase": "peak_of_inflated_expectations", "position": "mid", "basis": "combined", "reading_refs": ["r-gartner", "r-firm"],
            "own_reading": dict(zip(("phase", "position"), own)), "agreement": "agree", "rationale": "Selftest: two firms and our own reading.",
            "range": {"low": {"phase": "peak_of_inflated_expectations", "position": "mid"}, "high": {"phase": "peak_of_inflated_expectations", "position": "late"}},
        }

    good = copy.deepcopy(board)
    combined(good)
    if validate_board(good, registry):
        failures.append(f"a combined board must be valid, got {validate_board(good, registry)[:5]}")

    def expect_combined(name: str, mutate, needle: str):
        expect(name, lambda b: (combined(b), mutate(b["hype_cycle_reference"], theme0(b)["hype_cycle"])), needle)
    expect_combined("combined: position chosen by hand", lambda r, h: h.update({"position": "late"}), "work out to 'mid'")
    expect_combined("combined: phase chosen by hand", lambda r, h: h.update({"phase": "slope_of_enlightenment"}), "work out to 'peak_of_inflated_expectations'")
    expect_combined("combined: range chosen by hand", lambda r, h: h["range"].update({"high": h["range"]["low"]}), ".range — ")
    expect_combined("combined: agreement chosen by hand", lambda r, h: h.update({"agreement": "split"}), "work out to 'agree'")
    expect_combined("combined: unknown reading", lambda r, h: h.update({"reading_refs": ["r-ghost"]}), "is not a listed reading")
    expect_combined("combined: a firm that disagrees is left out", lambda r, h: h.update({"reading_refs": ["r-firm"]}), "leaves out r-gartner")
    expect_combined("combined: no own reading", lambda r, h: h.pop("own_reading"), "own_reading")
    expect_combined("combined: stale reading", lambda r, h: r["placements"][-1].update({"published": "2001"}), "days before as_of")
    expect_combined("combined fields on an inference", lambda r, h: h.update({"basis": "inference"}), "only belong to a combined position")
    expect_combined("translation that ignores the scale", lambda r, h: r["placements"][-1].update({"position": "late"}), "but its scale step 'scaling' means")
    expect_combined("unknown scale step", lambda r, h: r["placements"][-1].update({"scale_step": "famous"}), "is not a step of the report's scale")
    expect_combined("unknown scale", lambda r, h: r["reports"][-1].update({"scale": "made_up"}), "is not in frameworks/screener/hype_scales.json")
    expect_combined("scale left unexplained", lambda r, h: r["reports"][-1].pop("scale_note"), "must say in scale_note")
    expect_combined("survey counted as a hype cycle", lambda r, h: r["placements"][-1].update({"mapping": "own_hype_cycle"}), "goes with a report of kind hype_cycle")
    expect_combined("publisher page off-site", lambda r, h: r["placements"][-1].update({"url": "https://example.org/page"}), "must link to the same site as its report")
    expect_combined("one firm under two names", lambda r, h: r["reports"][-1].update({"publisher": next(x["publisher"] for x in r["reports"] if x["kind"] == "hype_cycle") + " Japan"}), "look like one firm")
    expect_combined("duplicate reading", lambda r, h: r["placements"][-1].update({"reading_id": "r-gartner"}), "duplicate 'r-gartner'")
    expect_combined("repeated technology without a reading id", lambda r, h: r["placements"][-1].pop("reading_id"), "several firms may place it only when")
    expect_combined("repeated technology named as one Gartner entry", lambda r, h: h.update({"gartner_ref": r["placements"][0]["technology_id"]}), "is placed by several firms")

    # The source floor (rule 16) and the marks of what moved (rule 17), on a board dated after the floor began.
    voices = load_json(HYPE_VOICES_PATH)
    floor = voices["floor"]
    organisations = [row for row in voices["voices"] if row["type"] == "organisation" and row["name"] != "Gartner"]
    people = [row for row in voices["voices"] if row["type"] == "person"]
    slope = {"phase": "slope_of_enlightenment", "position": "mid"}

    def floored(b):
        """Theme 0 on exactly the floor: 10 organisations and 5 people, all on one step."""
        b["as_of"] = floor["from"]
        for theme in b["themes"][1:]:
            theme["hype_cycle"]["short_note"] = "Selftest: looked in two places."
        reference = b["hype_cycle_reference"]
        chosen = organisations[:floor["organisations"]] + [row for row in people if not employers_of(row) & {o["name"] for o in organisations}][:floor["people"]]
        for index, voice in enumerate(chosen):
            person = voice["type"] == "person"
            scale, step = (WORDS_SCALE, "turning_up") if person else ("adoption_steps", "scaling")
            place = load_json(HYPE_SCALES_PATH)["scales"][scale]["steps"][step]
            reference["reports"].append({
                "report_id": f"v{index}", "title": "Example report", "publisher": voice["name"], **({"role": voice["role"]} if person else {}), "published": "2026-12-01",
                "url": f"https://example.com/{index}", "access": "public", "kind": PERSON_KIND if person else "maturity_survey", "scale": scale, "scale_note": "Selftest: steps mapped by the table.",
            })
            reference["placements"].append({
                "reading_id": f"r{index}", "technology_id": "selftest-subject", "technology": "Selftest subject", **slot_fields(hype_slot(place)), "time_to_plateau": "not_stated",
                "report_id": f"v{index}", "evidence": "own_words" if person else "publisher_page", "source_name": "Example", "url": f"https://example.com/{index}", "published": "2026-12-01",
                "retrieved": floor["from"], "checked": floor["from"], "stage_in_source": "as said", "mapping": "translated", "scale_step": step, **({"quote": "as said in full"} if person else {}),
            })
        rows = [(r["publisher"], p) for r in reference["reports"] for p in reference["placements"] if p["report_id"] == r["report_id"] and p["report_id"].startswith("v")]
        theme0(b)["hype_cycle"] = {
            **combine_readings(rows, slope), "basis": "combined", "reading_refs": [row["reading_id"] for _, row in rows], "own_reading": dict(slope), "against": ["r0"],
            "rationale": "Selftest: fifteen sources and our own reading.",
        }

    good_floor = copy.deepcopy(board)
    floored(good_floor)
    if validate_board(good_floor, registry):
        failures.append(f"a board on the floor must be valid, got {validate_board(good_floor, registry)[:5]}")

    def expect_floor(name: str, mutate, needle: str):
        expect(name, lambda b: (floored(b), mutate(b["hype_cycle_reference"], theme0(b)["hype_cycle"])), needle)

    def drop(r, h, reading_id):
        r["placements"] = [row for row in r["placements"] if row.get("reading_id") != reading_id]
        h["reading_refs"].remove(reading_id)
    last = f"r{floor['organisations'] + floor['people'] - 1}"
    expect_floor("floor: an organisation short", lambda r, h: drop(r, h, "r1"), "9 organisations and 5 people")
    expect_floor("floor: a person short", lambda r, h: drop(r, h, last), "10 organisations and 4 people")
    expect_floor("floor: short note on a full theme", lambda r, h: h.update({"short_note": "Selftest: looked in two places."}), "not needed")
    expect_floor("floor: old view", lambda r, h: r["reports"][-1].update({"published": "2026-06-01"}), "days or less count")
    expect_floor("floor: nobody checked it", lambda r, h: r["placements"][-1].pop("checked"), "not checked at its source")
    expect_floor("floor: checked before it was read", lambda r, h: r["placements"][-1].update({"checked": "2026-12-02"}), "must fall between")
    expect_floor("floor: name not on the list", lambda r, h: r["reports"][-1].update({"publisher": "Nobody Known"}), "is not in frameworks/screener/hype_voices.json")
    expect_floor("floor: an organisation passed off as a person", lambda r, h: r["reports"][-1].update({"publisher": organisations[floor["organisations"]]["name"]}), "is listed as organisation")
    expect_floor("floor: role changed on the board", lambda r, h: r["reports"][-1].update({"role": "Somebody else entirely"}), "on the list")
    expect_floor("floor: a person without a role", lambda r, h: r["reports"][-1].pop("role"), "a named person has one")
    expect_floor("floor: a judgement without the words", lambda r, h: r["placements"][-1].pop("quote"), "must carry the words")
    expect_floor("floor: own words of a firm", lambda r, h: r["placements"][-floor["people"] - 1].update({"evidence": "own_words"}), "is for a named person")
    expect_floor("floor: one report, one subject, two rows", lambda r, h: (r["placements"].append({**r["placements"][-1], "reading_id": "again"}), h["reading_refs"].append("again")), "one report")
    expect_floor("floor: one voice, one subject, two reports", lambda r, h: (
        r["reports"].append({**r["reports"][-1], "report_id": "later", "url": "https://example.com/later"}),
        r["placements"].append({**r["placements"][-1], "reading_id": "again", "report_id": "later"}), h["reading_refs"].append("again")), "heard twice on one subject")
    expect_floor("floor: no word on who disagrees", lambda r, h: h.pop("against"), ".against — name")
    expect_floor("floor: a critic from nowhere", lambda r, h: h.update({"against": ["r-ghost"]}), "not among this theme")
    expect_floor("floor: no critic and no word on where we looked", lambda r, h: h.update({"against": []}), ".no_dissent_note")
    expect_floor("floor: moved to where it was", lambda r, h: h.update({"moved": {"from": dict(slope), "since": "2026-12-01", "by": [{"voice": "Gartner", "change": "new"}]}}), "already was")
    expect("floor: a theme nobody places", lambda b: (floored(b), b["themes"][1]["hype_cycle"].pop("short_note")), "say where we looked")
    employed = next((row for row in people if employers_of(row) & {o["name"] for o in organisations}), None)
    if employed:
        boss = next(o for o in organisations if o["name"] in employers_of(employed))
        expect_floor("floor: a person beside their own employer", lambda r, h: (r["reports"][-1].update({"publisher": employed["name"], "role": employed["role"]}), r["reports"][-floor["people"] - 1].update({"publisher": boss["name"]})), "works for")

        def left_out(b, with_boss):
            """The last person is swapped for one who works for a voice on the list, and left out of the theme."""
            floored(b)
            reference, hype = b["hype_cycle_reference"], theme0(b)["hype_cycle"]
            reference["reports"][-1].update({"publisher": employed["name"], "role": employed["role"]})
            hype["reading_refs"].remove(last)
            hype["short_note"] = "Selftest: looked in two places."
            if with_boss:
                reference["reports"][-floor["people"] - 1].update({"publisher": boss["name"]})
        beside, alone = copy.deepcopy(board), copy.deepcopy(board)
        left_out(beside, True), left_out(alone, False)
        if any("leaves out" in error for error in validate_board(beside, registry)):
            failures.append("a person beside their own employer must be left out of the theme without an error")
        if boss["name"] not in {o["name"] for o in organisations[:floor["organisations"]]} and not any("leaves out" in error for error in validate_board(alone, registry)):
            failures.append("a person whose employer has no vote on the theme must not be left out")

    def moved_errors(change) -> list[str]:
        now, then = copy.deepcopy(good_floor), copy.deepcopy(good_floor)
        then["as_of"] = "2026-12-29"
        change(now, then)
        return validate_board(now, registry, previous=then)
    peak = {"phase": "peak_of_inflated_expectations", "position": "mid"}

    def was_at_the_peak(now, then, mark=True):
        rows = then["hype_cycle_reference"]["placements"][-(floor["organisations"] + floor["people"]):]
        for row in rows[:9]:
            row.update(peak)
        theme0(then)["hype_cycle"].update(peak)
        if mark:
            theme0(now)["hype_cycle"]["moved"] = expected_moves(now, then)[theme0(now)["theme_id"]]
    assert moved_errors(lambda now, then: None) == []
    assert moved_errors(was_at_the_peak) == []
    assert any(".moved — None" in error for error in moved_errors(lambda now, then: was_at_the_peak(now, then, mark=False)))
    mark = {"from": slot_fields(3), "since": "2026-12-22", "by": [{"voice": "Selftest", "change": "new"}]}
    assert moved_errors(lambda now, then: [theme0(b)["hype_cycle"].update({"moved": mark}) for b in (now, then)]) == []  # a run without a hype reading keeps the marks
    assert any(".moved — None" in error for error in moved_errors(lambda now, then: theme0(then)["hype_cycle"].update({"moved": mark})))

    def one_reading_left(now, then):
        """An old reading of another theme has aged out of this board; the mark is as old as before."""
        for b in (now, then):
            theme0(b)["hype_cycle"]["moved"] = mark
        then["hype_cycle_reference"]["placements"].append({**then["hype_cycle_reference"]["placements"][0], "reading_id": "aged-out"})
    assert moved_errors(one_reading_left) == [], moved_errors(one_reading_left)
    assert any(".moved — " in error for error in moved_errors(lambda now, then: theme0(now)["hype_cycle"].update({"moved": {"from": peak, "since": "2026-12-29", "by": [{"voice": "Gartner", "change": "new"}]}})))
    assert any("newer" in error for error in moved_errors(lambda now, then: then.update({"as_of": "2999-01-01"})))
    # The fewest changes that explain a move, strongest first; a vote that pulled the other way is never named.
    before = {OWN_VOICE: (4, 1), "a": (4, 1), "b": (4, 1), "c": (4, 1)}
    assert moved_by(before, {**before, "chart": (10, 2), "d": (10, 1), "e": (10, 1), "f": (10, 1), "g": (10, 1), "early": (0, 1)}) == [{"voice": "chart", "change": "new"}, {"voice": "d", "change": "new"}, {"voice": "e", "change": "new"}, {"voice": "f", "change": "new"}]
    assert moved_by({"a": (4, 1), "b": (4, 1), "c": (10, 1)}, {"b": (10, 1), "c": (10, 1)}) == [{"voice": "b", "change": "changed"}]
    assert moved_by({"a": (4, 1), "b": (4, 1), "c": (10, 1)}, {"c": (10, 1)}) == [{"voice": "a", "change": "left"}, {"voice": "b", "change": "left"}]
    assert moved_by(before, {**before, "early": (0, 1)}) == []
    assert validate_voices(voices) == [], validate_voices(voices)[:5]
    for broken, needle in (
        ({"name": "No Role", "type": "person"}, "a person needs one"), ({"name": "Gartner", "type": "organisation"}, "listed twice"),
        ({"name": "Quiet Firm", "type": "organisation", "why_trusted": ""}, "say in one sentence"), ({"name": "Lost Firm", "type": "organisation", "where_to_look": []}, "at least one https page"),
    ):
        row = {"why_trusted": "Selftest: a long enough reason.", "where_to_look": ["https://example.com"], **broken}
        assert any(needle in error for error in validate_voices({**voices, "voices": voices["voices"] + [row]})), needle

    # The other second angle, and leading companies: a trusted list that asks for them (the commodity board).
    asks = {**registry, "board_rules": {"second_angle": "price_outlook", "leading_companies": True}}

    def priced(b):
        b.pop("hype_cycle_reference")
        for theme in b["themes"]:
            theme.pop("hype_cycle")
        view = theme0(b)["views"][0]
        theme0(b)["price_outlook"] = [{
            "commodity": "Copper", "unit": "$ a tonne", "latest": {"value": 12052, "as_of": b["as_of"], "source_name": "Example Exchange", "url": "https://example.com/price"},
            "forecasts": [{"source_id": view["source_id"], "doc_id": view["doc_id"], "value": 13100, "period": "2027 average"}],
        }]
        theme0(b)["companies"].append({
            "name": "Example Miner", "ticker": "EXM", "exchange": "NYSE", "sector": "Materials", "side": "beneficiary", "note": "Selftest: a leading company no source names.",
            "source_refs": [], "country": "Chile",
            "proof_of_scale": {"fact": "Largest producer, 1.4 million tonnes in 2025", "source_name": "Example Survey", "url": "https://example.com/rank", "published": "2026-05", "retrieved": b["as_of"]},
        })

    def expect_priced(name: str, mutate, needle: str, rules=asks):
        candidate = copy.deepcopy(board)
        priced(candidate)
        mutate(candidate)
        found = validate_board(candidate, rules)
        if not any(needle in error for error in found):
            failures.append(f"{name}: expected an error containing {needle!r}, got {found[:3]}")
    price0 = lambda b: theme0(b)["price_outlook"][0]  # noqa: E731
    good_priced = copy.deepcopy(board)
    priced(good_priced)
    if validate_board(good_priced, asks):
        failures.append(f"a price-outlook board must be valid, got {validate_board(good_priced, asks)[:5]}")
    expect_priced("price board under the Screener's list", lambda b: None, "not placed on the hype cycle", registry)
    expect_priced("unnamed company under the Screener's list", lambda b: None, "only when a source names it", registry)
    expect_priced("no price anywhere", lambda b: theme0(b).pop("price_outlook"), "no theme carries a price_outlook")
    expect_priced("price from a source with no view", lambda b: price0(b)["forecasts"][0].update({"source_id": "ghost-source"}), "has no view in this theme")
    expect_priced("price from another source's document", lambda b: price0(b)["forecasts"][0].update({"doc_id": "ghost-doc"}), "is not a document of")
    expect_priced("one source, one period, two numbers", lambda b: price0(b)["forecasts"].append({**price0(b)["forecasts"][0], "value": 9000}), "already gave a number")
    expect_priced("latest price from the future", lambda b: price0(b)["latest"].update({"as_of": "2999-01-01"}), "is after as_of")
    expect_priced("price of zero", lambda b: price0(b)["latest"].update({"value": 0}), "exclusiveMinimum")
    expect_priced("one price drawn twice", lambda b: theme0(b)["price_outlook"].append(copy.deepcopy(price0(b))), "listed twice in this theme")
    expect_priced("leading company with no proof", lambda b: theme0(b)["companies"][-1].pop("proof_of_scale"), "needs proof_of_scale")
    expect_priced("proof from the future", lambda b: theme0(b)["companies"][-1]["proof_of_scale"].update({"published": "2999"}), "proof_of_scale.published")
    expect_priced("unknown board rule", lambda b: None, "may only hold", {**registry, "board_rules": {"anything_goes": True}})
    expect_priced("board rules that are not an object", lambda b: None, "may only hold", {**registry, "board_rules": "price_outlook"})
    expect("company nobody names", lambda b: theme0(b)["companies"][0].update({"source_refs": []}), "only when a source names it")
    expect("a theme left off the hype cycle", lambda b: theme0(b).pop("hype_cycle"), "not placed on the hype cycle")
    expect("no hype-cycle reference", lambda b: b.pop("hype_cycle_reference"), "hype_cycle_reference — required")
    hyped = validate_board(board, asks)
    if not any("leave the hype cycle out" in error for error in hyped):
        failures.append(f"a hype cycle on a price board must be refused, got {hyped[:3]}")

    expect("banned word", lambda b: theme0(b).update({"summary": theme0(b)["summary"] + " Demand is robust."}), "banned word")
    expect("duplicate theme", lambda b: b["themes"].append(copy.deepcopy(theme0(b))), "duplicate")

    # The exact claim (rules 18 to 21), on a board that carries propositions.
    exact_registry = {**registry, "founding_sources": len(registry["sources"])}

    def exact(b):
        for source in b["sources"]:
            source.update({"checked": b["as_of"], **({"last_read": b["as_of"]} if source["status"] == "read" else {})})
            for doc in source["documents"]:
                doc.update({"published": b["as_of"], "coverage": "full"})
        for theme in b["themes"]:
            theme["proposition"] = "Selftest: the thing this theme says happens in 2027."
            for view in theme["views"]:
                view.update({"horizon": "window", "said_as": "forecast", "speaks_for_source": True, "checked": b["as_of"]})
        b["refresh"] = {"last_run": b["as_of"], "last_search": b["as_of"], "next_run": "2999-01-01"}
        b["facts"] = [{"fact_id": "policy-rate", "label": "US policy rate", "value": "4.00% to 4.25%", "as_of": b["as_of"], "change": "Fed rate rise", "source_name": "Example Bank",
                       "url": "https://example.com/rate", "checked": b["as_of"], "next_event": "2999-01-01", "themes": [theme0(b)["theme_id"]]}]
        b["watch"] = {"sources": [], "claims": [], "retired": []}

    good_exact = copy.deepcopy(board)
    exact(good_exact)
    if validate_board(good_exact, exact_registry):
        failures.append(f"a board with exact claims must be valid, got {validate_board(good_exact, exact_registry)[:5]}")

    def expect_exact(name: str, mutate, needle: str, asked=None):
        candidate = copy.deepcopy(good_exact)
        mutate(candidate)
        found = validate_board(candidate, asked or exact_registry)
        if not any(needle in error for error in found):
            failures.append(f"{name}: expected an error containing {needle!r}, got {found[:3]}")
    vote0 = lambda b: theme0(b)["views"][0]  # noqa: E731
    doc0 = lambda b: next(d for source in b["sources"] for d in source["documents"] if d["doc_id"] == vote0(b)["doc_id"])  # noqa: E731
    expect_exact("a page after the last one", lambda b: (doc0(b).update({"pages": 7}), vote0(b).update({"locator": "p. 2; also pp. 7-8"})), "page 8 is cited")
    if cited_pages("Table 3 on p.5, pp. 16 and 27; pp.20–21, Box 90") != [5, 16, 27, 20, 21]:
        failures.append(f"cited_pages reads {cited_pages('Table 3 on p.5, pp. 16 and 27; pp.20–21, Box 90')}")
    expect_exact("exact: no proposition", lambda b: theme0(b).pop("proposition"), "what the votes are about")
    expect_exact("exact: horizon left out", lambda b: vote0(b).pop("horizon"), "horizon missing")
    expect_exact("exact: a five-year view votes", lambda b: vote0(b).update({"horizon": "longer"}), "'longer' cannot vote")
    expect_exact("exact: a tail risk votes", lambda b: vote0(b).update({"said_as": "risk"}), "a risk cannot vote")
    expect_exact("exact: a past fact votes", lambda b: vote0(b).update({"said_as": "fact"}), "a fact cannot vote")
    expect_exact("exact: a guest votes for the house", lambda b: vote0(b).update({"speaks_for_source": False}), "cannot vote for it")
    expect_exact("exact: nobody opened it again", lambda b: vote0(b).pop("checked"), "is opened again by an agent")
    expect_exact("exact: checked before it was read", lambda b: vote0(b).update({"checked": "2026-01-01"}), "must fall between")
    expect_exact("exact: an old document votes", lambda b: doc0(b).update({"published": "2026-05-01"}), "183 days or less can vote")
    expect_exact("exact: a gated document", lambda b: doc0(b).update({"gate": "terms"}), "no view may rest on it")
    expect_exact("exact: part-read with no word on what", lambda b: doc0(b).update({"coverage": "part"}), "coverage_note")
    expect_exact("exact: coverage left out", lambda b: doc0(b).pop("coverage"), "in full or in part")
    expect_exact("exact: source with no try date", lambda b: b["sources"][0].pop("checked"), "tried to read it")
    expect_exact("exact: a fact whose event has come", lambda b: b["facts"][0].update({"next_event": "2026-01-02"}), "look the fact up again")
    day_before = lambda b, days: (datetime.date.fromisoformat(b["as_of"]) - datetime.timedelta(days=days)).isoformat()  # noqa: E731
    expect_exact("exact: a guest with no name", lambda b: vote0(b).update({"stance": "related", "speaks_for_source": False}) or vote0(b).pop("speaker", None), "name who said it")
    expect_exact("exact: a vote nobody has opened for 15 days", lambda b: (doc0(b).update({"retrieved": day_before(b, 15)}), vote0(b).update({"checked": day_before(b, 15)})), "open it again")
    expect_exact("exact: read 15 days ago is not read", lambda b: b["sources"][0].update({"last_read": day_before(b, 15)}), "mark it `unreachable`")
    expect_exact("exact: read after the last try", lambda b: b["sources"][0].update({"checked": day_before(b, 1)}), "is after the last try")
    expect_exact("exact: read, but every page asks first", lambda b: [d.update({"gate": "terms"}) for d in b["sources"][0]["documents"]], "is `gated`, not `read`")
    expect_exact("exact: a theme both here and gone", lambda b: b["watch"]["retired"].append({"theme_id": theme0(b)["theme_id"], "title": "Selftest theme", "on": b["as_of"], "reason": "Selftest reason."}), "is still a theme")
    expect_exact("schema: a date the page cannot read", lambda b: b["refresh"].update({"next_run": "29990101"}), "next_run")
    event_day = copy.deepcopy(good_exact)
    event_day["facts"][0]["next_event"] = event_day["as_of"]
    if validate_board(event_day, exact_registry):
        failures.append(f"on the morning of an event the fact still stands, got {validate_board(event_day, exact_registry)[:3]}")
    expect_exact("exact: a fact about no theme", lambda b: b["facts"][0].update({"themes": ["ghost-theme"]}), "is not a theme on this board")
    expect_exact("exact: next run in the past", lambda b: b["refresh"].update({"next_run": b["as_of"]}), "is not after as_of")
    expect_exact("exact: no refresh dates", lambda b: b.pop("refresh"), "when the next run is due")
    voters = [v["source_id"] for v in theme0(good_exact)["views"]]
    pair = [voters[0], next(v for v in voters if v != voters[0])]
    one_voice = {**exact_registry, "sources": [{**row, **({"same_voice_as": pair[1]} if row["source_id"] == pair[0] else {})} for row in registry["sources"]]}
    expect_exact("exact: a person beside their own firm", lambda b: None, "are one voice", one_voice)
    expect_exact("list: one voice as a source that is not there", lambda b: None, "is not another source on the list", {**registry, "sources": [{**registry["sources"][0], "same_voice_as": "ghost-source"}, *registry["sources"][1:]]})
    expect_exact("list: one voice as nothing", lambda b: None, "is not another source on the list", {**registry, "sources": [{**registry["sources"][0], "same_voice_as": None}, *registry["sources"][1:]]})
    firm = next(row["source_id"] for row in registry["sources"] if row["kind"] == "venture_capital")
    expect_exact("list: a partner who does not carry the firm's kind", lambda b: None, "is a venture firm", {**registry, "sources": [{**registry["sources"][0], "same_voice_as": firm}, *registry["sources"][1:]]})
    chain = [{**row, "same_voice_as": registry["sources"][index + 1]["source_id"]} if index < 2 else row for index, row in enumerate(registry["sources"])]
    expect_exact("list: a voice of a voice", lambda b: None, "name the house", {**registry, "sources": chain})
    expect_exact("exact: a vote on a document that is not on the board", lambda b: vote0(b).update({"doc_id": "ghost-doc"}), "ghost-doc")
    expect_exact("list: a new source with no proof", lambda b: None, "carry no `admitted`", {**registry, "founding_sources": sum("admitted" not in row for row in registry["sources"]) - 1})
    expect_exact("list: proof older than the limit", lambda b: None, ".published —", {**registry, "sources": [{**registry["sources"][0], "admitted": {"on": "2026-12-30", "page": "https://example.com/x", "published": "2024"}}, *registry["sources"][1:]]})
    related = copy.deepcopy(good_exact)
    vote0(related).update({"stance": "related", "horizon": "longer", "said_as": "risk", "speaks_for_source": False, "speaker": "A panel guest"})
    vote0(related).pop("checked")
    theme0(related)["consensus"] = derived_consensus(theme0(related)["views"], related["sources"])
    if validate_board(related, exact_registry):
        failures.append(f"a related view needs none of what a vote needs, got {validate_board(related, exact_registry)[:3]}")

    def expect_change(name: str, change, needle: str):
        now, then = copy.deepcopy(good_exact), copy.deepcopy(good_exact)
        change(now, then)
        for b in (now, then):
            for theme in b["themes"]:
                theme["consensus"] = derived_consensus(theme["views"], b["sources"])
        found = validate_board(now, exact_registry, previous=then)
        if not any(needle in error for error in found) if needle else found:
            failures.append(f"{name}: expected {needle!r}, got {found[:3]}")
    small = min(range(len(board["themes"])), key=lambda i: len(board["themes"][i]["views"]))
    # A theme only some venture firms back is not a new theme yet, however many of them there are.
    expect_change("new theme with too few houses", lambda now, then: (then["themes"].pop(small), now["themes"][small].update({"views": now["themes"][small]["views"][:1], "sectors": [{**row, "basis": "inference", "source_refs": []} for row in now["themes"][small]["sectors"]], "companies": [], "what_would_change_it": [{**row, "basis": "inference", "source_refs": []} for row in now["themes"][small]["what_would_change_it"]]})), "keep it under watch.claims")
    expect_change("a fact moved past its event without a look", lambda now, then: (then["facts"][0].update({"next_event": "2026-01-10"}), now["facts"][0].update({"as_of": "2026-01-01", "checked": "2026-01-01"})), "has come since")
    expect_change("new theme with enough houses", lambda now, then: then["themes"].pop(0), "")
    expect_change("theme gone without a word", lambda now, then: now["themes"].pop(small), "is gone; name it")

    def votes(agree: int, mixed: int = 0, disagree: int = 0, prefix: str = "s") -> list[dict]:
        stances = ["supports"] * agree + ["mixed"] * mixed + ["challenges"] * disagree
        return [{"source_id": f"{prefix}{i}", "stance": stance} for i, stance in enumerate(stances)]

    kind_of = {"s": "asset_manager", "v": "venture_capital", "p": "industry_participant", "r": "sell_side"}
    label = lambda views: derived_consensus(views, [{"source_id": v["source_id"], "kind": kind_of[v["source_id"][0]]} for v in views])  # noqa: E731

    # Too few sources that can lift a label is `emerging`, whatever they say and however many venture firms agree.
    assert label(votes(3)) == "emerging"
    assert label(votes(2, 1)) == "emerging"
    venture = votes(6, prefix="v")
    assert label(votes(3) + venture) == "emerging"
    # The balance decides the rest. One doubter among many no longer makes a theme `contested`.
    assert label(votes(4)) == "consensus"
    assert label(votes(21, 7, 3)) == "majority"      # 68% agree, 10% disagree
    assert label(votes(17, 3, 1)) == "consensus"     # 81% agree, 5% disagree
    assert label(votes(8, 5, 3)) == "contested"      # 50% agree
    assert label(votes(6, 0, 4)) == "contested"      # 60% agree, but 40% disagree
    assert label(votes(3, 1)) == "majority"          # 75% agree, none disagrees
    # Exactly on a line: four in five and one in ten are both inside `consensus`; three in five is
    # inside `majority`; one in four disagreeing is `contested`.
    assert label(votes(8, 1, 1)) == "consensus"
    assert label(votes(8, 0, 2)) == "majority"
    assert label(votes(79, 21)) == "majority"
    assert label(votes(3, 2)) == "majority"
    assert label(votes(59, 41)) == "contested"
    assert label(votes(3, 0, 1)) == "contested"
    assert label(votes(4, 0, 1)) == "majority"
    # A source counts once, under its least favourable stance.
    twice = votes(4) + [{"source_id": "s0", "stance": "challenges"}]
    assert source_stances(twice)["s0"] == "challenges" and label(twice) == "contested"
    # Venture firms are no part of the label, whichever way they lean. Producers and users cannot lift it, but
    # their pushback counts. A `related` view is no vote.
    assert label(votes(3, 2) + venture) == "majority"
    assert label(votes(5) + votes(0, 0, 2, prefix="v")) == "consensus"
    assert label(votes(5) + votes(0, 0, 2, prefix="p")) == "contested"
    assert label(votes(3, 2) + votes(6, prefix="p")) == "majority"
    assert label(votes(4) + [{"source_id": f"r{i}", "stance": "related"} for i in range(9)]) == "consensus"
    # Producers, users and their trade bodies are kept apart the same way; official agencies are not.
    assert ids_of_kinds([{"source_id": k, "kind": k} for k in SOURCE_KINDS], KINDS_KEPT_APART) == {"industry_participant", "venture_capital"}
    assert loose_date_start("2026-12") == datetime.date(2026, 12, 1) and loose_date_start("2026") == datetime.date(2026, 1, 1)

    def guess(own: int, *rows) -> dict:
        return combine_readings([(firm, {**slot_fields(slot), "mapping": kind}) for firm, slot, kind in rows], slot_fields(own))
    chart, other = "own_hype_cycle", "translated"
    # A peak and a slope never average into a trough nobody named; the chart's double vote decides.
    assert hype_slot(guess(10, ("G", 4, chart), ("M", 10, other))) == 4
    assert hype_slot(guess(10, ("G", 4, other), ("M", 10, other))) == 10
    # A tie takes the earlier slot, and one firm is always "single".
    assert hype_slot(guess(9, ("B", 3, other))) == 3 and guess(9, ("B", 3, other))["agreement"] == "single"
    # One vote per firm, however much it publishes; its own chart outranks its other scales.
    assert hype_slot(guess(2, ("B", 10, other), ("b ", 11, other), ("B", 12, other))) == 2
    assert guess(4, ("G", 4, chart), ("G", 13, other))["range"]["high"] == slot_fields(4)
    assert [guess(4, ("A", 4, other), ("B", slot, other))["agreement"] for slot in (7, 8, 10, 11)] == ["agree", "mixed", "mixed", "split"]
    # One critic at each end of the curve does not make fifteen sources look far apart; a real split does.
    crowd = [(f"F{i}", 7, other) for i in range(6)]
    assert guess(7, *crowd, ("Early", 0, other), ("Late", 14, other))["agreement"] == "agree"
    assert guess(7, *[(f"E{i}", 1, other) for i in range(5)], *[(f"L{i}", 13, other) for i in range(5)])["agreement"] == "split"
    for scale, body in load_json(HYPE_SCALES_PATH)["scales"].items():
        order = [hype_slot(step) for step in body["steps"].values()]
        assert order == sorted(set(order)), f"{scale}: steps must run in order along the curve"

    failures += board_before_failures(good_exact)

    if failures:
        print("THEME-BOARD SELFTEST: FAIL")
        for failure in failures:
            print(f"   - {failure}")
        return 1
    print("THEME-BOARD SELFTEST: PASS")
    return 0


def board_before_failures(good: dict) -> list[str]:
    """The board before is found by itself: in a scratch repository, a theme taken off without a word must fail
    as a candidate, on the branch, and as GitHub checks it, with no option given."""
    global REPO
    real = REPO
    short = copy.deepcopy(good)
    gone = short["themes"].pop()["theme_id"]
    failures = []
    with tempfile.TemporaryDirectory() as root, mock.patch.dict(os.environ):
        for name in ("GITHUB_ACTIONS", "GITHUB_EVENT_NAME", "GITHUB_EVENT_PATH"):
            os.environ.pop(name, None)
        published, listed = os.path.join(root, "screener", "themes", "board.json"), os.path.join(root, "frameworks", "screener", "theme_sources.json")
        candidate, event = os.path.join(root, "candidate.json"), os.path.join(root, "event.json")
        os.makedirs(os.path.dirname(published))

        def put(path, value):
            with open(path, "w", encoding="utf-8") as out:
                json.dump(value, out)

        def commit(name) -> str:
            for step in (["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", name]):
                if git(*step) is None:
                    raise AssertionError(f"scratch repository: git {step[0]} failed")
            return git("rev-parse", "HEAD").strip()

        def says(name, path, want):
            """want: True the missing theme is named, False there is nothing to compare, None it cannot be told."""
            try:
                before = board_before(path, listed)
                got = None if before is None else any(gone in error for error in gone_theme_errors(load_json(path), before))
            except OSError:
                got = "cannot tell"
            if got != {True: True, False: None, None: "cannot tell"}[want]:
                failures.append(f"the board before, {name}: got {got}")
        try:
            REPO = root
            git("init", "-q")
            put(candidate, short)
            commit("nothing published yet")
            says("the first board of a list", candidate, False)
            put(published, good)
            first = commit("one")
            git("update-ref", "refs/remotes/origin/main", "HEAD")
            says("a candidate", candidate, True)
            says("an unchanged board", published, False)
            os.rename(published, candidate + ".moved")
            says("a candidate while the published board is off the disk", candidate, True)
            put(published, short)
            says("an edit not committed yet", published, True)
            commit("two")
            says("a branch", published, True)
            os.environ["GITHUB_ACTIONS"] = "true"
            says("a pull request on GitHub", published, True)
            put(event, {"before": first})
            commit("three")
            says("a change that leaves the board alone", published, False)
            os.environ.update({"GITHUB_EVENT_NAME": "push", "GITHUB_EVENT_PATH": event})
            says("a push of several commits", published, True)
            put(published, None)
            put(event, {"before": commit("a broken board")})
            put(published, {**short, "themes": short["themes"][:-1]})
            gone = short["themes"][-1]["theme_id"]
            commit("its repair")
            says("the repair of a broken board", published, True)
            os.environ.pop("GITHUB_ACTIONS")
            git("update-ref", "-d", "refs/remotes/origin/main")
            says("no main to compare with", published, None)
            listed = os.path.join(root, "theme_sources.json")
            says("a list from elsewhere", published, None)
        finally:
            REPO = real
    return failures


def main(argv: list[str]) -> int:
    args = argv[1:]
    if args == ["--selftest"]:
        return selftest()
    registry_path = REGISTRY_PATH
    if "--registry" in args:
        index = args.index("--registry")
        if index + 1 >= len(args):
            print(__doc__)
            return 2
        registry_path = args[index + 1]
        del args[index:index + 2]
    previous_path = None
    if "--previous" in args:
        index = args.index("--previous")
        if index + 1 >= len(args):
            print(__doc__)
            return 2
        previous_path = args[index + 1]
        del args[index:index + 2]
    if args == ["--fixture"]:
        return max(check_file(board_path, list_path) for board_path, list_path in FIXTURES)
    if len(args) != 1 or args[0].startswith("--"):
        print(__doc__)
        return 2
    return check_file(args[0], registry_path, board_before, previous_path)


def git(*args: str) -> str | None:
    """What git prints about REPO, or None when it cannot say. A caller that is itself inside a git command
    names another repository in the environment, and that one is left alone."""
    env = {key: value for key, value in os.environ.items() if key not in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_OBJECT_DIRECTORY")}
    done = subprocess.run(["git", "-C", REPO, *args], capture_output=True, text=True, encoding="utf-8", env=env)
    return done.stdout if done.returncode == 0 else None


def commit_before() -> str:
    """The commit this change starts from. GitHub checks a pull request as its merge into main, whose first
    parent is main, and names the commit before a push, which may bring several. A branch starts where it left main."""
    if os.environ.get("GITHUB_ACTIONS") != "true":
        return (git("merge-base", "HEAD", "origin/main") or "").strip()
    return load_json(os.environ["GITHUB_EVENT_PATH"])["before"] if os.environ.get("GITHUB_EVENT_NAME") == "push" else "HEAD^1"


def board_before(board_path: str, registry_path: str) -> dict | None:
    """The board this one follows, so that a theme that vanished is caught without anybody asking. None when
    nothing changed or when this is the first board of its list; an error when it cannot be told."""
    lists, swarm = os.path.split(os.path.dirname(os.path.realpath(registry_path)))
    if lists != os.path.realpath(os.path.join(REPO, "frameworks")):
        raise OSError("this trusted list is not one of the repository's own, so its published board is unknown; pass the board before with --previous")
    published = os.path.join(swarm, "themes", "board.json")
    here = os.path.join(REPO, published)
    if os.path.realpath(board_path) != os.path.realpath(here) and os.path.exists(here):
        return load_json(here)
    base = commit_before() if os.path.exists(here) else "HEAD"
    versions = git("rev-list", "--max-count=20", base, "--", published) if base else None
    if versions is None:
        raise OSError("git cannot tell which board was published before this one; pass it with --previous")
    # The newest version that is a board: one that was deleted or broken since is not what the reader last saw.
    for commit in versions.split():
        try:
            before = json.loads(git("show", f"{commit}:{published}") or "")
        except json.JSONDecodeError:
            continue
        if isinstance(before, dict) and before.get("as_of") and before.get("themes"):
            return None if before == load_json(board_path) else before
    if versions:
        raise OSError("git cannot read any board published before this one; pass it with --previous")
    return None


def check_file(board_path: str, registry_path: str, before=None, previous_path: str | None = None) -> int:
    """`before` finds the board this one follows; a fixture follows none."""
    try:
        board = load_json(board_path)
        registry = load_json(registry_path)
        previous = load_json(previous_path) if previous_path else before(board_path, registry_path) if before else None
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        print(f"FAIL {board_path}\n   - cannot read: {error}")
        return 1
    errors = validate_board(board, registry, previous=previous)
    rel = os.path.relpath(board_path, REPO)
    if errors:
        print(f"FAIL {rel}")
        for error in errors[:40]:
            print(f"   - {error}")
        if len(errors) > 40:
            print(f"   … and {len(errors) - 40} more")
        return 1
    themes = len(board["themes"])
    read = sum(1 for source in board["sources"] if source["status"] == "read")
    after = f", compared with the board of {previous['as_of']}" if previous else ", the same as before or the first of its list" if before else ""
    print(f"OK   {rel} — {themes} themes from {read} sources read (as of {board['as_of']}{after})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
