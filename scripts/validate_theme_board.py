#!/usr/bin/env python3
"""Validate the screener's investor themes board before it is published.

The board (screener/themes/board.json, schema frameworks/screener/theme_board.schema.json) is what the
cockpit's Screener shows: themes drawn from the public outlooks of large investors and sell-side houses.
A JSON Schema can say what a field looks like; it cannot say that a quote's source exists, that a document
is recent enough to speak about the next 6 to 12 months, or that a "consensus" label matches the views
under it. This script checks those cross-references, so a board that passes can be traced end to end:
theme -> view -> document -> link.

Rules it enforces (frameworks/screener/THEME_BOARD.md states them for the author):
  1. The schema itself (through the repository's dependency-free checker).
  2. Ids are unique: sources, documents, themes, hype-cycle reports and technologies.
  3. Every source is on the trusted list (frameworks/screener/theme_sources.json), with the same kind.
  4. No document is dated after the board's `as_of`, and none was retrieved after it.
  5. A view cites a document that belongs to its source, whose source was actually read, and which was
     published no more than MAX_DOCUMENT_AGE_DAYS before `as_of` (an older note cannot speak for the
     coming year).
  6. A quote is short: MAX_QUOTE_WORDS words at most.
  7. Sector rows, companies and change triggers only cite sources that have a view in the same theme.
     Every company is filed under a sector, and a company tied to a sub-sector names a sector row that
     this theme really has, so the companies table and the sector map can point at each other.
  8. Every theme names at least one group that gains and one that loses.
  9. The consensus label is derived, not chosen: three or fewer public-market sources -> emerging;
     otherwise any challenging or mixed view -> contested; otherwise consensus. Venture capital firms
     invest in private companies, so they never add to the count, but their pushback still counts.
 10. A hype-cycle placement marked `gartner` copies the phase and position of the Gartner entry it names;
     an `inference` placement may name a related entry but never borrows Gartner's authority.
 11. A placement read on a "gartner_page" must link to gartner.com.
 12. The engine's own sentences avoid the banned marketing words (CLAUDE.md §21). Quotes are exempt:
     they are someone else's words.

Usage:
    python3 scripts/validate_theme_board.py <board.json> [--registry <theme_sources.json>]
    python3 scripts/validate_theme_board.py --fixture     # the committed fixture + the trusted list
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
FIXTURE_PATH = os.path.join(REPO, "frameworks", "screener", "fixtures", "theme_board.json")

MAX_QUOTE_WORDS = 30
MAX_DOCUMENT_AGE_DAYS = 400
EMERGING_MAX_SOURCES = 3
SOURCE_KINDS = (
    "asset_manager", "sell_side", "alternative_manager", "hedge_fund", "independent_research", "venture_capital",
)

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


def derived_consensus(views: list[dict], venture_ids: frozenset[str] | set[str] = frozenset()) -> str:
    sources = {v.get("source_id") for v in views} - venture_ids
    if len(sources) <= EMERGING_MAX_SOURCES:
        return "emerging"
    if any(v.get("stance") in ("challenges", "mixed") for v in views):
        return "contested"
    return "consensus"


def validate_registry(registry) -> list[str]:
    errors: list[str] = []
    if not isinstance(registry, dict) or not isinstance(registry.get("sources"), list) or not registry["sources"]:
        return ["registry — must be an object with a non-empty `sources` list"]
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
    yield "hype_cycle.rationale", (theme.get("hype_cycle") or {}).get("rationale", "")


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
                errors.append(f"sources[{si}] — {sid!r} is not on the trusted list (frameworks/screener/theme_sources.json)")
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

    reference = board["hype_cycle_reference"]
    reports = set()
    for ri, report in enumerate(reference["reports"]):
        if report["report_id"] in reports:
            errors.append(f"hype_cycle_reference.reports[{ri}].report_id — duplicate {report['report_id']!r}")
        reports.add(report["report_id"])
    placements: dict[str, dict] = {}
    for pi, placement in enumerate(reference["placements"]):
        label = f"hype_cycle_reference.placements[{pi}]"
        tid = placement["technology_id"]
        if tid in placements:
            errors.append(f"{label}.technology_id — duplicate {tid!r}")
        placements[tid] = placement
        if placement["report_id"] not in reports:
            errors.append(f"{label}.report_id — {placement['report_id']!r} is not a listed report")
        host = (urlparse(placement["url"]).hostname or "").lower()
        if placement["evidence"] == "gartner_page" and not (host == "gartner.com" or host.endswith(".gartner.com")):
            errors.append(f"{label}.evidence — 'gartner_page' must link to gartner.com, got {host!r}")
        if datetime.date.fromisoformat(placement["retrieved"]) > as_of:
            errors.append(f"{label}.retrieved — {placement['retrieved']} is after as_of {board['as_of']}")
        quote = placement.get("quote")
        if quote and len(quote.split()) > MAX_QUOTE_WORDS:
            errors.append(f"{label}.quote — {len(quote.split())} words; the limit is {MAX_QUOTE_WORDS}")

    venture_ids = {sid for sid, source in sources.items() if source["kind"] == "venture_capital"}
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

        expected = derived_consensus(theme["views"], venture_ids)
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

        hype = theme["hype_cycle"]
        ref = hype.get("gartner_ref")
        if ref is not None and ref not in placements:
            errors.append(f"{label}.hype_cycle.gartner_ref — {ref!r} is not a listed Gartner placement")
        elif hype["basis"] == "gartner" and ref is not None:
            placement = placements[ref]
            if (hype["phase"], hype["position"]) != (placement["phase"], placement["position"]):
                errors.append(
                    f"{label}.hype_cycle — marked gartner but its phase/position "
                    f"({hype['phase']}, {hype['position']}) differ from {ref!r} ({placement['phase']}, {placement['position']})"
                )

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
    expect("banned word", lambda b: theme0(b).update({"summary": theme0(b)["summary"] + " Demand is robust."}), "banned word")
    expect("duplicate theme", lambda b: b["themes"].append(copy.deepcopy(theme0(b))), "duplicate")

    assert derived_consensus([{"source_id": s, "stance": "supports"} for s in "abc"]) == "emerging"
    assert derived_consensus([{"source_id": s, "stance": "supports"} for s in "abcd"]) == "consensus"
    assert derived_consensus([{"source_id": s, "stance": "supports"} for s in "abc"] + [{"source_id": "d", "stance": "mixed"}]) == "contested"
    assert derived_consensus([{"source_id": s, "stance": "supports"} for s in "abcd"], {"d"}) == "emerging"
    assert derived_consensus([{"source_id": s, "stance": "supports"} for s in "abcd"] + [{"source_id": "v", "stance": "challenges"}], {"v"}) == "contested"
    assert loose_date_start("2026-12") == datetime.date(2026, 12, 1) and loose_date_start("2026") == datetime.date(2026, 1, 1)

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
        args = [FIXTURE_PATH]
    if len(args) != 1 or args[0].startswith("--"):
        print(__doc__)
        return 2
    try:
        board = load_json(args[0])
        registry = load_json(registry_path)
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        print(f"FAIL {args[0]}\n   - cannot read: {error}")
        return 1
    errors = validate_board(board, registry)
    rel = os.path.relpath(args[0], REPO)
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
