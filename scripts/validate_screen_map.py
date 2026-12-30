#!/usr/bin/env python3
"""Validate the company screen map against the themes board it belongs to.

The map (screener/themes/screen_map.json, schema frameworks/screener/screen_map.schema.json) says which listed
companies sit in each sector row of the board, and who supplies them. The Screening panel is only as complete as
this file: a row that is missing here is a row whose companies nobody will ever see. A schema cannot check that,
so this script reads both files together.

Rules it enforces (frameworks/screener/THEME_BOARD.md section 11 states them for the author):
  1. The schema itself, with the provider's own industry names.
  2. Every theme of the board is mapped once, and the map holds no theme the board does not have.
  3. Every sector row of a theme is mapped once, by its side and its own words, and no other row is.
  4. A row either has members (industries or named companies) or says why no company is listed. Never both.
  5. A narrowed row (`where`) names the industries it narrows.
  6. One ticker is one company: the same name everywhere in the file.
  7. Supplier groups of a theme have different names.
  8. `covers` belongs to whole industries. A company in a row's `not` is not picked by hand in it: a pairing that was
     looked at and taken out does not come back unnoticed.
  9. A `link` names a page somebody opened: https, no data provider's quote page, opened no later than today and not
     before it was published. It says what the page does not show, and no word that claims more than a page can.
 10. A company picked by hand on the gaining and on the losing side of one theme has a `link` in every one of those
     rows. This starts with the first `link` in the file. A map without one was never checked, and `--stats` says so.

Usage:
    python3 scripts/validate_screen_map.py <screen_map.json> --board <board.json> [--stats]
    python3 scripts/validate_screen_map.py --selftest     # prove each rule can fail

--stats prints how much of the map has been checked: rows, whole industries, companies picked by hand, companies left out.

Exit 0 = valid; 1 = violations printed; 2 = usage.
"""
from __future__ import annotations

import copy
import datetime
import json
import os
import re
import sys
from urllib.parse import urlsplit

from validate_screener_json import Checker, nonfinite_errors

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA_PATH = os.path.join(REPO, "frameworks", "screener", "screen_map.schema.json")


# Their pages list numbers and a profile somebody else wrote. They show no link to a theme, and one of them bars programs.
NO_EVIDENCE_HOSTS = ("finviz.com", "stockanalysis.com")
# One page is not proof, and nobody can promise a winner. "Not proven" is honest and stays allowed.
TOO_STRONG = re.compile(r"(?<!\bnot )\b(proven|guaranteed|confirmed winners?)\b", re.IGNORECASE)


def load_json(path: str):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def repeated(values: list) -> list:
    seen, twice = set(), []
    for value in values:
        if value in seen and value not in twice:
            twice.append(value)
        seen.add(value)
    return twice


def groups_of(theme: dict) -> list[dict]:
    return theme["rows"] + theme["suppliers"]


def page_errors(where: str, url: str) -> list[str]:
    try:
        host = (urlsplit(url).hostname or "").lower().rstrip(".")
    except ValueError:
        host = ""
    if not host:
        return [f"{where}: {url!r} is not a web address"]
    return [f"{where}: {host} is no evidence for a link to a theme" for site in NO_EVIDENCE_HOSTS if host == site or host.endswith("." + site)]


def link_errors(where: str, link: dict, today: str) -> list[str]:
    errors = page_errors(where, link["url"])
    if link["opened"] > today:
        errors.append(f"{where}: opened on {link['opened']}, which is in the future")
    if link["published"] is not None and link["published"] > link["opened"]:
        errors.append(f"{where}: published on {link['published']}, after it was opened on {link['opened']}")
    for key in ("says", "gap", "publisher"):
        if not link[key].strip():
            errors.append(f"{where}: {key} is empty")
    for key in ("says", "gap"):
        strong = TOO_STRONG.search(link[key])
        if strong:
            errors.append(f"{where}: {key} has {strong.group(0)!r}, which is more than a page can show")
    return errors


def on_both_sides(theme: dict) -> dict[str, list[dict]]:
    """The companies picked by hand on both sides of a theme, with every entry they have there."""
    picked: dict[str, dict[str, list[dict]]] = {}
    for row in theme["rows"]:
        for company in row.get("companies", []):
            picked.setdefault(company["ticker"], {}).setdefault(row["side"], []).append(company)
    return {ticker: [c for entries in sides.values() for c in entries] for ticker, sides in picked.items() if len(sides) > 1}


def stats(screen_map: dict) -> dict:
    """How much of the map somebody has checked."""
    groups = [group for theme in screen_map["themes"] for group in groups_of(theme)]
    whole = [group for group in groups if "industries" in group]
    picked = [company for group in groups for company in group.get("companies", [])]
    verdicts = [company["link"]["verdict"] if "link" in company else None for company in picked]
    return {
        "rows": sum(len(theme["rows"]) for theme in screen_map["themes"]),
        "suppliers": sum(len(theme["suppliers"]) for theme in screen_map["themes"]),
        "whole": len(whole), "all": sum(group.get("covers") == "all" for group in whole),
        "some": sum(group.get("covers") == "some" for group in whole), "undecided": sum("covers" not in group for group in whole),
        "picked": len(picked), "companies": len({company["ticker"] for company in picked}),
        "shown": verdicts.count("shown"), "partly": verdicts.count("partly"), "unchecked": verdicts.count(None),
        "left_out": sum(len(group.get("not", [])) for group in groups),
        "both_sides": sum(any("link" not in c for c in entries) for theme in screen_map["themes"] for entries in on_both_sides(theme).values()),
    }


def stats_lines(screen_map: dict) -> list[str]:
    n = stats(screen_map)
    return [
        f"rows: {n['rows']}, and {n['suppliers']} supplier groups",
        f"with whole industries: {n['whole']} (all of the industry fits {n['all']}, some of it {n['some']}, not decided {n['undecided']})",
        f"picked by hand: {n['picked']} entries, {n['companies']} companies (shown on a page {n['shown']}, partly {n['partly']}, not checked {n['unchecked']})",
        f"left out with a reason: {n['left_out']}",
        f"picked on both sides of a theme without a page in every row: {n['both_sides']}",
    ]


def validate_map(screen_map, board, schema=None, today: str | None = None) -> list[str]:
    schema = schema if schema is not None else load_json(SCHEMA_PATH)
    checker = Checker(schema)
    checker.check(schema, screen_map, "")
    errors = nonfinite_errors(screen_map) + [e for e in checker.errors if "is not a finite JSON number" not in e]
    if errors:
        return errors  # the checks below assume the shape is right

    themes = {theme["theme_id"]: theme for theme in board["themes"]}
    mapped = [theme["theme_id"] for theme in screen_map["themes"]]
    errors += [f"theme {t}: mapped twice" for t in repeated(mapped)]
    errors += [f"theme {t}: on the board and not in the map" for t in themes if t not in mapped]
    errors += [f"theme {t}: in the map and not on the board" for t in mapped if t not in themes]

    today = today or datetime.date.today().isoformat()
    checked = any("link" in company for theme in screen_map["themes"] for group in groups_of(theme) for company in group.get("companies", []))
    names: dict[str, str] = {}
    for entry in screen_map["themes"]:
        label = entry["theme_id"]
        rows = [(row["side"], row["sub_sector"]) for row in entry["rows"]]
        errors += [f"theme {label}: row {side} / {words!r} mapped twice" for side, words in repeated(rows)]
        if label in themes:
            wanted = [(row["side"], row["sub_sector"]) for row in themes[label]["sectors"]]
            errors += [f"theme {label}: board row {side} / {words!r} is not mapped" for side, words in wanted if (side, words) not in rows]
            errors += [f"theme {label}: map row {side} / {words!r} is not on the board" for side, words in rows if (side, words) not in wanted]
        errors += [f"theme {label}: supplier group {name!r} listed twice" for name in repeated([s["label"] for s in entry["suppliers"]])]
        for ticker, entries in on_both_sides(entry).items() if checked else ():
            if any("link" not in company for company in entries):
                errors.append(f"theme {label}: {ticker} is picked on both sides, and not every one of those rows has a link for it")
        for group in groups_of(entry):
            where = f"theme {label}: {group.get('sub_sector') or group.get('label')!r}"
            has = "industries" in group or "companies" in group
            if not has and "none_listed" not in group:
                errors.append(f"{where} has no company and does not say why (industries, companies or none_listed)")
            if has and "none_listed" in group:
                errors.append(f"{where} has companies and also says none are listed")
            if "where" in group and "industries" not in group:
                errors.append(f"{where} narrows industries it does not name")
            if "covers" in group and "industries" not in group:
                errors.append(f"{where} has `covers` and no industries")
            tickers = [company["ticker"] for company in group.get("companies", [])]
            left_out = [company["ticker"] for company in group.get("not", [])]
            errors += [f"{where} lists {ticker} twice" for ticker in repeated(tickers)]
            errors += [f"{where} leaves {ticker} out twice" for ticker in repeated(left_out)]
            errors += [f"{where} lists {ticker} and leaves it out" for ticker in left_out if ticker in tickers]
            for company in group.get("companies", []):
                if "link" in company:
                    errors += link_errors(f"{where}: {company['ticker']}", company["link"], today)
            for company in group.get("not", []):
                errors += page_errors(f"{where}: {company['ticker']}", company["url"]) if "url" in company else []
                if not company["why"].strip():
                    errors.append(f"{where}: {company['ticker']} is left out without a reason")
            for company in group.get("companies", []) + group.get("not", []):
                known = names.setdefault(company["ticker"], company["name"])
                if known != company["name"]:
                    errors.append(f"{where}: {company['ticker']} is {company['name']!r} here and {known!r} elsewhere")
    return errors


def selftest() -> int:
    """Every rule must be able to fail (CLAUDE.md §17: a test the status quo always passes is no test)."""
    board = {"themes": [
        {"theme_id": "grid", "sectors": [{"side": "beneficiary", "sub_sector": "Grid makers"}, {"side": "harmed", "sub_sector": "Power users"}]},
        {"theme_id": "chips", "sectors": [{"side": "beneficiary", "sub_sector": "Chip start-ups"}]},
    ]}
    good = {"schema_version": "theme-screen-map/v1", "as_of": "2026-12-30", "themes": [
        {"theme_id": "grid", "rows": [
            {"side": "beneficiary", "sub_sector": "Grid makers", "industries": ["Electrical Equipment & Parts"], "where": {"countries": ["USA"]}, "companies": [{"ticker": "ETN", "name": "Eaton"}]},
            {"side": "harmed", "sub_sector": "Power users", "industries": ["Aluminum"]},
        ], "suppliers": [{"label": "Copper", "feeds": "grid makers", "companies": [{"ticker": "FCX", "name": "Freeport"}]}]},
        {"theme_id": "chips", "rows": [{"side": "beneficiary", "sub_sector": "Chip start-ups", "none_listed": "Private companies"}], "suppliers": []},
    ]}
    today = "2026-12-30"
    page = {"verdict": "shown", "says": "The company says it makes transformers for power grids.", "gap": "How much of its sales come from them.",
            "url": "https://www.eaton.com/grid", "publisher": "Eaton", "by": "company", "published": "2026-10-28", "opened": "2026-12-30"}
    # The same map with everything a check adds to it.
    audited = copy.deepcopy(good)
    makers, users = audited["themes"][0]["rows"]
    makers.update({"covers": "some", "not": [{"ticker": "HUBB", "name": "Hubbell", "why": "Sells wiring for homes", "url": "https://www.hubbell.com/"}]})
    makers["companies"][0]["link"] = page
    makers["companies"].append({"ticker": "2408.TW", "name": "Nanya"})
    users["covers"] = "all"
    failures: list[str] = []
    for name, value in (("good", good), ("audited", audited)):
        if validate_map(value, board, today=today):
            failures.append(f"the {name} map must pass, got {validate_map(value, board, today=today)[:4]}")

    def expect(name: str, mutate, needle: str, base=good):
        candidate = copy.deepcopy(base)
        mutate(candidate["themes"])
        found = validate_map(candidate, board, today=today)
        if not any(needle in error for error in found):
            failures.append(f"{name}: expected an error containing {needle!r}, got {found[:3]}")

    expect("unknown industry", lambda t: t[0]["rows"][0].update({"industries": ["Grids"]}), "industries")
    expect("unknown key", lambda t: t[0]["rows"][0].update({"note": "x"}), "additional property")
    expect("theme left out", lambda t: t.pop(), "theme chips: on the board and not in the map")
    expect("theme not on the board", lambda t: t[1].update({"theme_id": "old"}), "theme old: in the map and not on the board")
    expect("theme twice", lambda t: t.append(copy.deepcopy(t[1])), "theme chips: mapped twice")
    expect("row left out", lambda t: t[0]["rows"].pop(), "'Power users' is not mapped")
    expect("row reworded", lambda t: t[0]["rows"][1].update({"sub_sector": "Users of power"}), "'Users of power' is not on the board")
    expect("row on the other side", lambda t: t[0]["rows"][1].update({"side": "beneficiary"}), "harmed / 'Power users' is not mapped")
    expect("row twice", lambda t: t[0]["rows"].append(copy.deepcopy(t[0]["rows"][0])), "mapped twice")
    expect("empty row", lambda t: t[0]["rows"][1].pop("industries"), "does not say why")
    expect("empty supplier group", lambda t: t[0]["suppliers"][0].pop("companies"), "does not say why")
    expect("members and none listed", lambda t: t[0]["rows"][1].update({"none_listed": "Private"}), "also says none are listed")
    expect("narrows nothing", lambda t: t[0]["rows"][0].pop("industries"), "narrows industries it does not name")
    expect("company twice", lambda t: t[0]["rows"][0]["companies"].append({"ticker": "ETN", "name": "Eaton"}), "lists ETN twice")
    expect("one ticker, two names", lambda t: t[0]["suppliers"][0]["companies"].append({"ticker": "ETN", "name": "Eton"}), "is 'Eton' here and 'Eaton' elsewhere")
    expect("supplier group twice", lambda t: t[0]["suppliers"].append(copy.deepcopy(t[0]["suppliers"][0])), "supplier group 'Copper' listed twice")

    def linked(name: str, change: dict, needle: str):
        expect(name, lambda t: t[0]["rows"][0]["companies"][0]["link"].update(change), needle, audited)

    def left_out(name: str, change, needle: str):
        expect(name, lambda t: change(t[0]["rows"][0]["not"]), needle, audited)

    expect("covers nothing", lambda t: t[0]["suppliers"][0].update({"covers": "all"}), "has `covers` and no industries")
    expect("covers a word of its own", lambda t: t[0]["rows"][1].update({"covers": "most"}), "'most' not in enum")
    expect("taken out and picked again", lambda t: t[0]["suppliers"][0].update({"not": [{"ticker": "FCX", "name": "Freeport", "why": "x"}]}), "lists FCX and leaves it out")
    left_out("left out and picked", lambda l: l.append({"ticker": "ETN", "name": "Eaton", "why": "x"}), "lists ETN and leaves it out")
    left_out("left out twice", lambda l: l.append(copy.deepcopy(l[0])), "leaves HUBB out twice")
    left_out("left out without a reason", lambda l: l[0].pop("why"), "missing required property 'why'")
    left_out("left out for a blank reason", lambda l: l[0].update({"why": " "}), "left out without a reason")
    left_out("left out by a data provider's page", lambda l: l[0].update({"url": "https://finviz.com/quote.ashx?t=HUBB"}), "finviz.com is no evidence")
    left_out("left out under another name", lambda l: l.append({"ticker": "FCX", "name": "Freeport Copper", "why": "x"}), "elsewhere")
    linked("page over http", {"url": "http://www.eaton.com/grid"}, "does not match pattern")
    linked("a data provider's page", {"url": "https://stockanalysis.com/stocks/etn/company/"}, "stockanalysis.com is no evidence")
    linked("a data provider's page under www", {"url": "https://www.Finviz.com/quote?t=ETN"}, "www.finviz.com is no evidence")
    linked("no address", {"url": "https://[grid/"}, "is not a web address")
    linked("opened tomorrow", {"opened": "2026-12-31"}, "which is in the future")
    linked("published after it was opened", {"opened": "2026-10-01"}, "after it was opened")
    linked("a day that does not exist", {"opened": "2026-11-31"}, "opened")
    linked("says nothing", {"says": ""}, "says")
    linked("no gap", {"gap": ""}, "gap")
    linked("a blank gap", {"gap": " "}, "gap is empty")
    linked("a gap too long to read", {"gap": "x" * 201}, "longer than maxLength")
    linked("says too much", {"says": "x" * 241}, "longer than maxLength")
    linked("claims proof", {"says": "A proven winner of the build-out."}, "more than a page can show")
    linked("claims a promise", {"gap": "Nothing, the orders are Guaranteed."}, "more than a page can show")
    linked("claims a winner", {"says": "It is the confirmed winner."}, "more than a page can show")
    linked("a verdict of its own", {"verdict": "proof"}, "'proof' not in enum")
    linked("a claim by nobody", {"by": "us"}, "'us' not in enum")
    expect("a link without its gap", lambda t: t[0]["rows"][0]["companies"][0]["link"].pop("gap"), "missing required property 'gap'", audited)
    both = lambda t, **more: t[0]["rows"][1].update({"companies": [{"ticker": "ETN", "name": "Eaton", **more}]})
    expect("both sides, one page", both, "ETN is picked on both sides", audited)

    def passes(name: str, base: dict, mutate):
        candidate = copy.deepcopy(base)
        mutate(candidate["themes"])
        found = validate_map(candidate, board, today=today)
        if found:
            failures.append(f"{name} must pass, got {found[:3]}")

    passes("both sides with a page each", audited, lambda t: both(t, link={**page, "verdict": "partly", "published": None}))
    passes("both sides in a map nobody checked yet", good, both)
    passes("left out of a row with no industries", audited, lambda t: t[0]["suppliers"][0].update({"not": [{"ticker": "SCCO", "name": "Southern Copper", "why": "x"}]}))
    passes("a gap that says not proven", audited, lambda t: t[0]["rows"][0]["companies"][0]["link"].update({"gap": "Not proven: that the orders are profitable."}))
    counted = stats(audited)
    wanted = {"rows": 3, "suppliers": 1, "whole": 2, "all": 1, "some": 1, "undecided": 0, "picked": 3, "companies": 3, "shown": 1, "partly": 0, "unchecked": 2, "left_out": 1, "both_sides": 0}
    if counted != wanted:
        failures.append(f"stats: expected {wanted}, got {counted}")
    if failures:
        print("FAIL selftest")
        for failure in failures:
            print(f"   - {failure}")
        return 1
    print("OK   selftest — every rule can fail")
    return 0


def main(argv: list[str]) -> int:
    args = [arg for arg in argv[1:] if arg != "--stats"]
    if args == ["--selftest"]:
        return selftest()
    if len(args) != 3 or args[1] != "--board":
        print(__doc__)
        return 2
    try:
        screen_map, board = load_json(args[0]), load_json(args[2])
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        print(f"FAIL {args[0]}\n   - cannot read: {error}")
        return 1
    errors = validate_map(screen_map, board)
    rel = os.path.relpath(args[0], REPO)
    if errors:
        print(f"FAIL {rel}")
        for error in errors[:40]:
            print(f"   - {error}")
        if len(errors) > 40:
            print(f"   … and {len(errors) - 40} more")
        return 1
    rows = sum(len(theme["rows"]) for theme in screen_map["themes"])
    print(f"OK   {rel} — {len(screen_map['themes'])} themes, {rows} sector rows, {sum(len(t['suppliers']) for t in screen_map['themes'])} supplier groups")
    if "--stats" in argv:
        for line in stats_lines(screen_map):
            print(f"   {line}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
