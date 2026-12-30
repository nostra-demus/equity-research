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

Usage:
    python3 scripts/validate_screen_map.py <screen_map.json> --board <board.json>
    python3 scripts/validate_screen_map.py --selftest     # prove each rule can fail

Exit 0 = valid; 1 = violations printed; 2 = usage.
"""
from __future__ import annotations

import copy
import json
import os
import sys

from validate_screener_json import Checker, nonfinite_errors

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCHEMA_PATH = os.path.join(REPO, "frameworks", "screener", "screen_map.schema.json")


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


def validate_map(screen_map, board, schema=None) -> list[str]:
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
        for group in entry["rows"] + entry["suppliers"]:
            where = f"theme {label}: {group.get('sub_sector') or group.get('label')!r}"
            has = "industries" in group or "companies" in group
            if not has and "none_listed" not in group:
                errors.append(f"{where} has no company and does not say why (industries, companies or none_listed)")
            if has and "none_listed" in group:
                errors.append(f"{where} has companies and also says none are listed")
            if "where" in group and "industries" not in group:
                errors.append(f"{where} narrows industries it does not name")
            tickers = [company["ticker"] for company in group.get("companies", [])]
            errors += [f"{where} lists {ticker} twice" for ticker in repeated(tickers)]
            for company in group.get("companies", []):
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
    failures: list[str] = []
    if validate_map(good, board):
        failures.append(f"the good map must pass, got {validate_map(good, board)[:4]}")

    def expect(name: str, mutate, needle: str):
        candidate = copy.deepcopy(good)
        mutate(candidate["themes"])
        found = validate_map(candidate, board)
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
    if failures:
        print("FAIL selftest")
        for failure in failures:
            print(f"   - {failure}")
        return 1
    print("OK   selftest — every rule can fail")
    return 0


def main(argv: list[str]) -> int:
    args = argv[1:]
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
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
