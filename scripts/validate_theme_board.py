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
     five agree and no more than one in ten disagrees -> consensus; in between -> majority. Venture
     capital firms invest in private companies, and producers, users and their trade bodies gain or lose
     from the answer, so these kinds never add to the count behind `emerging` and can never lift a label:
     the balance is taken over every source and again without them, and the theme gets the weaker of the
     two. Their pushback still counts.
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

Usage:
    python3 scripts/validate_theme_board.py <board.json> [--registry <theme_sources.json>]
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
import sys
from urllib.parse import urlparse

from validate_screener_json import Checker, nonfinite_errors

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA_PATH = os.path.join(REPO, "frameworks", "screener", "theme_board.schema.json")
REGISTRY_PATH = os.path.join(REPO, "frameworks", "screener", "theme_sources.json")
HYPE_SCALES_PATH = os.path.join(REPO, "frameworks", "screener", "hype_scales.json")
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
    "industry_participant", "venture_capital",
)
# Kinds shown apart that can never lift a label (THEME_BOARD.md §3): venture firms do not invest in listed
# markets, and producers, users and their trade bodies gain or lose from the answer.
KINDS_KEPT_APART = ("industry_participant", "venture_capital")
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


def kept_apart_ids(sources) -> set[str]:
    """The ids of the sources whose kind cannot lift a label."""
    return {source["source_id"] for source in sources if source["kind"] in KINDS_KEPT_APART}


def derived_consensus(views: list[dict], apart_ids: frozenset[str] | set[str] = frozenset()) -> str:
    worst = source_stances(views)
    counted = [stance for source, stance in worst.items() if source not in apart_ids]
    if len(counted) <= EMERGING_MAX_SOURCES:
        return "emerging"
    # The kinds kept apart cannot lift a label: it has to hold among the other sources alone as well.
    return min(balance_label(list(worst.values())), balance_label(counted), key=BALANCE_LABELS.index)


def board_rules(registry) -> dict:
    """What this trusted list asks of its board. A list that says nothing gets the Screener's rules: every
    theme on the hype cycle, and only companies a source names."""
    rules = (registry or {}).get("board_rules") or {}
    return {"second_angle": rules.get("second_angle", "hype_cycle"), "leading_companies": rules.get("leading_companies", False)}


def hype_slot(row: dict) -> int:
    return HYPE_PHASES.index(row["phase"]) * len(HYPE_POSITIONS) + HYPE_POSITIONS.index(row["position"])


def slot_fields(slot: int) -> dict:
    return {"phase": HYPE_PHASES[slot // len(HYPE_POSITIONS)], "position": HYPE_POSITIONS[slot % len(HYPE_POSITIONS)]}


def weighted_median(votes: list[tuple[int, int]]) -> int:
    """The slot where half the weight is reached, counting from the start of the curve.

    Always a slot somebody voted for. An average would not be: a firm at the peak and a firm on the slope
    average out to the trough, a disappointment neither of them described. A tie takes the earlier slot."""
    total = sum(weight for _, weight in votes)
    running = 0
    for slot, weight in sorted(votes):
        running += weight
        if 2 * running >= total:
            return slot
    raise ValueError("no votes")


def combine_readings(readings: list[tuple[str, dict]], own: dict) -> dict:
    """The best guess from every firm's reading of a theme plus our own: one vote per firm.

    `readings` is (publisher, placement). A firm with several readings of the same theme is first reduced to
    one slot, so publishing more never buys more say; its own hype-cycle chart outranks its translated scales."""
    by_firm: dict[str, list[dict]] = {}
    for publisher, placement in readings:
        by_firm.setdefault(publisher.strip().casefold(), []).append(placement)
    votes = [(hype_slot(own), 1)]
    for rows in by_firm.values():
        charted = [row for row in rows if row.get("mapping") == "own_hype_cycle"]
        slot = weighted_median([(hype_slot(row), 1) for row in charted or rows])
        votes.append((slot, OWN_CHART_WEIGHT if charted else 1))
    slots = [slot for slot, _ in votes]
    low, high = min(slots), max(slots)
    spread = high - low
    if len(by_firm) == 1:
        agreement = "single"
    else:
        agreement = "agree" if spread <= AGREE_MAX_SPREAD else "mixed" if spread <= MIXED_MAX_SPREAD else "split"
    return {**slot_fields(weighted_median(votes)), "range": {"low": slot_fields(low), "high": slot_fields(high)}, "agreement": agreement}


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
            elif hype_slot(step) != hype_slot(placement):
                errors.append(f"{label} — {placement['phase']}, {placement['position']} but its scale step {placement['scale_step']!r} means {step['phase']}, {step['position']}")

    # "Gartner" and "Gartner Japan" are one firm; two spellings would give it two votes.
    firms = sorted({reports[row["report_id"]]["publisher"].strip() for row in readings.values() if row["report_id"] in reports}, key=str.casefold)
    for first in firms:
        for other in firms:
            if other.casefold().startswith(first.casefold() + " "):
                errors.append(f"hype_cycle_reference.reports — {other!r} and {first!r} look like one firm; write its name one way, it has one vote")
    return errors, reports, by_technology, readings


def theme_hype_errors(hype: dict, as_of: datetime.date, reports: dict, by_technology: dict, readings: dict) -> list[str]:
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
    # Leaving a firm out would move the theme and hide the disagreement without any new evidence.
    subjects = {reading["technology_id"] for reading in named}
    left_out = [rid for rid, reading in readings.items() if reading["technology_id"] in subjects and rid not in hype["reading_refs"]]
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
    if not isinstance(rules, dict) or set(rules) - {"second_angle", "leading_companies"}:
        return ["registry.board_rules — may only hold second_angle and leading_companies"]
    if rules.get("second_angle", "hype_cycle") not in SECOND_ANGLES:
        errors.append(f"registry.board_rules.second_angle — must be one of {', '.join(SECOND_ANGLES)}")
    if not isinstance(rules.get("leading_companies", False), bool):
        errors.append("registry.board_rules.leading_companies — must be true or false")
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
    return errors


def own_sentences(theme: dict):
    """(path, text) for every sentence the engine wrote itself in a theme — quotes excluded."""
    for key in ("title", "summary", "what_is_changing", "why_now"):
        yield key, theme.get(key, "")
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
    reports, by_technology, readings = {}, {}, {}
    if "hype_cycle_reference" in board:
        found, reports, by_technology, readings = reference_errors(board["hype_cycle_reference"], as_of, load_json(HYPE_SCALES_PATH)["scales"])
        errors += found

    apart_ids = kept_apart_ids(sources.values())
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

        expected = derived_consensus(theme["views"], apart_ids)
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
            errors += [f"{label}.hype_cycle{error}" for error in theme_hype_errors(theme["hype_cycle"], as_of, reports, by_technology, readings)]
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


def validate_board(board, registry=None, schema=None) -> list[str]:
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
    return cross_check(board, registry)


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
            "own_reading": dict(zip(("phase", "position"), own)), "agreement": "mixed", "rationale": "Selftest: two firms and our own reading.",
            "range": {"low": {"phase": "peak_of_inflated_expectations", "position": "mid"}, "high": {"phase": "slope_of_enlightenment", "position": "mid"}},
        }

    good = copy.deepcopy(board)
    combined(good)
    if validate_board(good, registry):
        failures.append(f"a combined board must be valid, got {validate_board(good, registry)[:5]}")

    def expect_combined(name: str, mutate, needle: str):
        expect(name, lambda b: (combined(b), mutate(b["hype_cycle_reference"], theme0(b)["hype_cycle"])), needle)
    expect_combined("combined: position chosen by hand", lambda r, h: h.update({"position": "late"}), "work out to 'mid'")
    expect_combined("combined: phase chosen by hand", lambda r, h: h.update({"phase": "slope_of_enlightenment"}), "work out to 'peak_of_inflated_expectations'")
    expect_combined("combined: range that hides a firm", lambda r, h: h["range"].update({"high": h["own_reading"]}), ".range — ")
    expect_combined("combined: agreement overstated", lambda r, h: h.update({"agreement": "agree"}), "work out to 'mixed'")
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

    def votes(agree: int, mixed: int = 0, disagree: int = 0, prefix: str = "s") -> list[dict]:
        stances = ["supports"] * agree + ["mixed"] * mixed + ["challenges"] * disagree
        return [{"source_id": f"{prefix}{i}", "stance": stance} for i, stance in enumerate(stances)]

    # Too few sources that can lift a label is `emerging`, whatever they say and however many venture firms agree.
    assert derived_consensus(votes(3)) == "emerging"
    assert derived_consensus(votes(2, 1)) == "emerging"
    venture = votes(6, prefix="v")
    assert derived_consensus(votes(3) + venture, {v["source_id"] for v in venture}) == "emerging"
    # The balance decides the rest. One doubter among many no longer makes a theme `contested`.
    assert derived_consensus(votes(4)) == "consensus"
    assert derived_consensus(votes(21, 7, 3)) == "majority"      # 68% agree, 10% disagree
    assert derived_consensus(votes(17, 3, 1)) == "consensus"     # 81% agree, 5% disagree
    assert derived_consensus(votes(8, 5, 3)) == "contested"      # 50% agree
    assert derived_consensus(votes(6, 0, 4)) == "contested"      # 60% agree, but 40% disagree
    assert derived_consensus(votes(3, 1)) == "majority"          # 75% agree, none disagrees
    # Exactly on a line: four in five and one in ten are both inside `consensus`; three in five is
    # inside `majority`; one in four disagreeing is `contested`.
    assert derived_consensus(votes(8, 1, 1)) == "consensus"
    assert derived_consensus(votes(8, 0, 2)) == "majority"
    assert derived_consensus(votes(79, 21)) == "majority"
    assert derived_consensus(votes(3, 2)) == "majority"
    assert derived_consensus(votes(59, 41)) == "contested"
    assert derived_consensus(votes(3, 0, 1)) == "contested"
    assert derived_consensus(votes(4, 0, 1)) == "majority"
    # A source counts once, under its least favourable stance.
    twice = votes(4) + [{"source_id": "s0", "stance": "challenges"}]
    assert source_stances(twice)["s0"] == "challenges" and derived_consensus(twice) == "contested"
    # Venture firms cannot lift a label, and their pushback still counts.
    assert derived_consensus(votes(3, 2) + venture, {v["source_id"] for v in venture}) == "majority"
    assert derived_consensus(votes(5) + votes(0, 0, 2, prefix="v"), {"v0", "v1"}) == "contested"
    # Producers, users and their trade bodies are kept apart the same way; official agencies are not.
    assert kept_apart_ids([{"source_id": k, "kind": k} for k in SOURCE_KINDS]) == {"industry_participant", "venture_capital"}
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
    for scale, body in load_json(HYPE_SCALES_PATH)["scales"].items():
        order = [hype_slot(step) for step in body["steps"].values()]
        assert order == sorted(set(order)), f"{scale}: steps must run in order along the curve"

    if failures:
        print("THEME-BOARD SELFTEST: FAIL")
        for failure in failures:
            print(f"   - {failure}")
        return 1
    print("THEME-BOARD SELFTEST: PASS")
    return 0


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
    if args == ["--fixture"]:
        return max(check_file(board_path, list_path) for board_path, list_path in FIXTURES)
    if len(args) != 1 or args[0].startswith("--"):
        print(__doc__)
        return 2
    return check_file(args[0], registry_path)


def check_file(board_path: str, registry_path: str) -> int:
    try:
        board = load_json(board_path)
        registry = load_json(registry_path)
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        print(f"FAIL {board_path}\n   - cannot read: {error}")
        return 1
    errors = validate_board(board, registry)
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
    print(f"OK   {rel} — {themes} themes from {read} sources read (as of {board['as_of']})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
