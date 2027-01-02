#!/usr/bin/env python3
"""Validate the theme impact map: what a price behind a theme is worth in a company's own numbers.

The map (screener/themes/impact_map.json, schema frameworks/screener/impact_map.schema.json) holds the average of the
past four quarters for each price, and the rule a company publishes for a change in it. The server does the sum
(ui/server/src/theme-impact.ts). A wrong digit here is a wrong number on the screen, so every number has to stand in
the words taken from the page, and every page has to be one somebody opened.

Rules it enforces (frameworks/screener/THEME_BOARD.md section 12 states them for the author):
  1. The schema itself.
  2. One price per id, one entry per theme, one rule per company and price. A theme has a price and a direction, or a
     reason and its page why there is no number. Never both.
  3. The pieces of a past average follow each other without a gap and make exactly one year.
  4. A number restated in another unit equals the page's own number times a unit the price declares.
  5. A rule is in dollars of a unit its price knows, or in percent. It names the price its page writes it for, and says
     what ties the two exactly where that is another price.
  6. The size of a rule and the price it is for stand in the words from its page. Only an after-tax rule in dollars can
     be a part of net income.
  7. A page is https, on no site that bars programs, opened no later than today and not before it was published. It is
     the company's own or its regulator's, never a site that retells it, and a rule's page has a date.
  8. A company with a rule is not also in the list of those without one.

Usage:
    python3 scripts/validate_impact_map.py <impact_map.json>     # also notes missing forecasts and rules that are old
    python3 scripts/validate_impact_map.py --selftest            # prove each rule can fail

A missing forecast is a note and not a failure: the outlook board is refreshed on its own, and the screen then says that
there is nothing to work from. An old rule is one too: the screen marks it as old until somebody redoes it.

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
SCHEMA_PATH = os.path.join(REPO, "frameworks", "screener", "impact_map.schema.json")
# CLAUDE.md section 4: closed to programs. The last one lists numbers somebody else wrote and bars programs too.
CLOSED_HOSTS = ("nseindia.com", "nseindia.in", "bseindia.com", "hkexnews.hk", "hkex.com.hk", "asx.com.au", "markitdigital.com", "finviz.com", "stockanalysis.com")
# They retell what a company published, or keep a copy of it. The company's own page or its filing is the source.
RETOLD_HOSTS = ("fool.com", "morningstar.com", "seekingalpha.com", "yahoo.com", "investing.com", "marketscreener.com", "stocktitan.net", "quartr.com", "fortune.com")
TOO_STRONG = re.compile(r"\b(will (?:earn|gain|lose|rise|fall)|guaranteed|certain to|proven)\b", re.IGNORECASE)


def load_json(path: str):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def repeated(values: list) -> list:
    return sorted({value for value in values if values.count(value) > 1})


def day(text: str) -> datetime.date | None:
    try:
        return datetime.date.fromisoformat(text)
    except ValueError:
        return None


def source_errors(where: str, source: dict, today: str) -> list[str]:
    errors = []
    try:
        host = (urlsplit(source["url"]).hostname or "").lower().rstrip(".")
    except ValueError:
        host = ""
    if not host:
        errors.append(f"{where}: {source['url']!r} is not a web address")
    errors += [f"{where}: {host} {why}" for sites, why in ((CLOSED_HOSTS, "is closed to programs"), (RETOLD_HOSTS, "only retells what a company published")) for site in sites if host == site or host.endswith("." + site)]
    if day(source["opened"]) is None or source["opened"] > today:
        errors.append(f"{where}: opened on {source['opened']}, which is no day up to today")
    published = source["published"]
    if published is not None and published > source["opened"]:
        errors.append(f"{where}: published on {published}, after it was opened on {source['opened']}")
    return errors


def spoken(value: float) -> set[str]:
    """The ways a page writes an amount: 2300 million is also 2.3 billion."""
    forms = set()
    for number in (value, value / 1000):
        text = f"{number:.4f}".rstrip("0").rstrip(".")
        forms |= {text, f"{float(text):,}".removesuffix(".0")}
    return forms


def says(words: str, value: float) -> bool:
    numbers = set(re.findall(r"\d[\d,]*(?:\.\d+)?", words))
    return bool(numbers & spoken(value))


def past_errors(driver: dict, today: str) -> list[str]:
    where = f"price {driver['id']}"
    errors = []
    pieces = driver["past"]
    days = [(day(piece["from"]), day(piece["to"])) for piece in pieces]
    if any(a is None or b is None or a >= b for a, b in days):
        return [f"{where}: a piece of the past average has no real first and last day"]
    for (_, before), (after, _) in zip(days, days[1:]):
        if (after - before).days != 1:
            errors.append(f"{where}: the past average has a gap or an overlap at {after}")
    if (days[-1][1] - days[0][0]).days + 1 not in (365, 366):
        errors.append(f"{where}: the past average covers {(days[-1][1] - days[0][0]).days + 1} days, not one year")
    if days[-1][1].isoformat() > today:
        errors.append(f"{where}: the past average ends in the future")
    for piece in pieces:
        spot = f"{where}, {piece['period']}"
        source = piece["source"]
        errors += source_errors(spot, source, today)
        stated = source.get("stated")
        if stated:
            factor = driver.get("units", {}).get(stated["unit"])
            if factor is None:
                errors.append(f"{spot}: the page's unit {stated['unit']!r} is not one of the price's units")
            elif abs(stated["value"] * factor / piece["value"] - 1) > 0.0005:
                errors.append(f"{spot}: {piece['value']} is not {stated['value']} times {factor}")
    return errors


def rule_errors(company: dict, driver: dict) -> list[str]:
    where = f"{company['tickers'][0]} on {driver['id']}"
    rule = company["rule"]
    errors = []
    if ("per" in rule) == ("per_pct" in rule) or ("per" in rule) != ("unit" in rule):
        return [f"{where}: a rule is for an amount in a unit, or for a percentage, and one of the two"]
    if "per" in rule and rule["unit"] != driver["unit"] and rule["unit"] not in driver.get("units", {}):
        errors.append(f"{where}: the unit {rule['unit']!r} is not one of the price's units")
    own_price = driver["commodity"].lower().startswith(rule["price"].lower())
    if own_price == ("assumes" in company):
        errors.append(f"{where}: a rule for {rule['price']!r} {'needs nothing that' if own_price else 'does not say what'} ties it to {driver['commodity']}")
    if rule["price"].lower() not in company["says"].lower():
        errors.append(f"{where}: the price {rule['price']!r} is not in the words from the page")
    written = rule.get("written")
    if written and ("per" not in rule or written["low"] > written["high"]):
        errors.append(f"{where}: the price the rule is written at is no range in the rule's unit")
    if "of_net_income" in company and (company["basis"], rule["currency"]) != ("after_tax", "USD"):
        errors.append(f"{where}: only an after-tax rule in dollars is a part of net income")
    if not says(company["says"], rule["effect_m"]):
        errors.append(f"{where}: the size {rule['effect_m']} is not in the words from the page")
    if company["source"]["published"] is None:
        errors.append(f"{where}: the page of the rule has no date")
    if "outlook" in company and not says(company["says"], company["outlook"]["value_m"]):
        errors.append(f"{where}: the outlook {company['outlook']['value_m']} is not in the words from the page")
    for key in ("says", "gap"):
        strong = TOO_STRONG.search(company[key])
        if strong:
            errors.append(f"{where}: {key} has {strong.group(0)!r}, which is more than a rule can show")
    return errors


def validate_impact(impact, schema=None, today: str | None = None) -> list[str]:
    schema = schema if schema is not None else load_json(SCHEMA_PATH)
    checker = Checker(schema)
    checker.check(schema, impact, "")
    errors = nonfinite_errors(impact) + [e for e in checker.errors if "is not a finite JSON number" not in e]
    if errors:
        return errors  # the checks below assume the shape is right
    today = today or datetime.date.today().isoformat()
    drivers = {driver["id"]: driver for driver in impact["drivers"]}
    errors += [f"price {name}: listed twice" for name in repeated([driver["id"] for driver in impact["drivers"]])]
    errors += [f"theme {name}: listed twice" for name in repeated([theme["theme_id"] for theme in impact["themes"]])]
    for driver in impact["drivers"]:
        errors += past_errors(driver, today)
    for theme in impact["themes"]:
        where = f"theme {theme['theme_id']}"
        if ("driver" in theme) == ("none" in theme) or ("driver" in theme) != ("direction" in theme):
            errors.append(f"{where}: has a price with its direction, or a reason why there is no number, and one of the two")
        if "none" in theme and "source" not in theme:
            errors.append(f"{where}: the reason has no page behind it")
        if theme.get("driver", next(iter(drivers))) not in drivers:
            errors.append(f"{where}: unknown price {theme['driver']!r}")
        if "source" in theme:
            errors += source_errors(where, theme["source"], today)
    pairs = [(ticker, company["driver"]) for company in impact["companies"] for ticker in company["tickers"]]
    without = [(ticker, company["driver"]) for company in impact["looked"] for ticker in company["tickers"]]
    errors += [f"{ticker} on {driver}: listed twice" for ticker, driver in repeated(pairs) + repeated(without)]
    errors += [f"{ticker} on {driver}: has a rule and is also listed without one" for ticker, driver in sorted(set(pairs) & set(without))]
    for company in impact["companies"] + impact["looked"]:
        where = f"{company['tickers'][0]} on {company['driver']}"
        errors += source_errors(where, company["source"], today)
        if company["driver"] not in drivers:
            errors.append(f"{where}: unknown price")
        elif "rule" in company:
            errors += rule_errors(company, drivers[company["driver"]])
    return errors


def notes(impact: dict, board: dict, today: str) -> list[str]:
    """What is missing or old today. The screen says the same, so this fails nothing."""
    rows = {row["commodity"]: row for theme in board.get("themes", []) for row in theme.get("price_outlook", [])}
    found = []
    for driver in impact["drivers"]:
        row = rows.get(driver["commodity"])
        if row is None:
            found.append(f"price {driver['id']}: the outlook board has no {driver['commodity']!r}")
        elif row["unit"] != driver["unit"]:
            found.append(f"price {driver['id']}: the outlook board gives it in {row['unit']!r}, not {driver['unit']!r}")
        elif not any(forecast["period"] == driver["period"] for forecast in row["forecasts"]):
            found.append(f"price {driver['id']}: the outlook board has no forecast for {driver['period']!r}")
    old = [company["tickers"][0] for company in impact["companies"] if "stale" in company or company["year"][-4:] < today[:4]]
    return found + ([f"old rules, look for new ones: {', '.join(old)}"] if old else [])


def selftest() -> int:
    """Every rule must be able to fail (CLAUDE.md §17: a test the status quo always passes is no test)."""
    today = "2026-12-31"
    page = {"url": "https://www.example.com/guide", "publisher": "Example", "published": "2026-10-28", "opened": today}
    good = {
        "schema_version": "theme-impact/v1", "as_of": today, "outlook_board": "commodity/themes/board.json",
        "drivers": [{"id": "copper", "commodity": "Copper", "unit": "$ a tonne", "period": "2027 average", "units": {"$ a pound": 2204.62}, "past": [
            {"period": "Q4 2025", "from": "2025-10-01", "to": "2025-12-31", "value": 11089.2, "source": {**page, "stated": {"value": 5.03, "unit": "$ a pound"}}},
            {"period": "January to September 2026", "from": "2026-01-01", "to": "2026-09-30", "value": 13400, "source": page}]}],
        "themes": [{"theme_id": "grid", "driver": "copper", "direction": "up"}, {"theme_id": "rates", "none": "The path already holds it.", "source": page}],
        "companies": [
            {"tickers": ["AAA", "AAA.L"], "name": "Alpha", "driver": "copper", "metric": "EBITDA", "basis": "ebitda", "year": "2027",
             "rule": {"price": "copper", "per": 0.1, "unit": "$ a pound", "effect_m": 1400, "currency": "USD", "moves": "with", "written": {"low": 5, "high": 7}}, "says": "Ten cents a pound of copper is 1.4 billion dollars.", "gap": "Tax.", "source": page},
            {"tickers": ["BBB"], "name": "Beta", "driver": "copper", "metric": "Earnings", "basis": "after_tax", "of_net_income": True, "year": "2026",
             "rule": {"price": "copper", "per": 0.01, "unit": "$ a pound", "effect_m": 43, "currency": "USD", "moves": "with"}, "says": "One cent a pound of copper is $43 million.", "gap": "Its own prices.", "source": page},
            {"tickers": ["CCC"], "name": "Gamma", "driver": "copper", "metric": "Net income", "basis": "after_tax", "year": "2027", "outlook": {"value_m": 3365, "period": "2027"}, "assumes": "Wire follows copper",
             "rule": {"price": "wire", "per_pct": 10, "effect_m": 206, "currency": "USD", "moves": "against"}, "says": "10% of wire is $206 million. It expects $3,365 million.", "gap": "Demand.", "source": page}],
        "looked": [{"tickers": ["DDD"], "name": "Delta", "driver": "copper", "why": "No rule", "source": page}],
    }
    failures: list[str] = []
    found = validate_impact(good, today=today)
    if found:
        failures.append(f"the good map must pass, got {found[:4]}")

    def expect(name: str, mutate, needle: str):
        candidate = copy.deepcopy(good)
        mutate(candidate)
        errors = validate_impact(candidate, today=today)
        if not any(needle in error for error in errors):
            failures.append(f"{name}: expected an error containing {needle!r}, got {errors[:3]}")

    alpha, beta, gamma = (lambda m: m["companies"][0]), (lambda m: m["companies"][1]), (lambda m: m["companies"][2])
    past = lambda m: m["drivers"][0]["past"]
    expect("unknown key", lambda m: m.update({"note": "x"}), "additional property")
    expect("a price twice", lambda m: m["drivers"].append(copy.deepcopy(m["drivers"][0])), "price copper: listed twice")
    expect("a theme twice", lambda m: m["themes"].append(copy.deepcopy(m["themes"][0])), "theme grid: listed twice")
    expect("a price and a reason", lambda m: m["themes"][0].update({"none": "x"}), "one of the two")
    expect("a price without a direction", lambda m: m["themes"][0].pop("direction"), "one of the two")
    expect("a reason without a page", lambda m: m["themes"][1].pop("source"), "no page behind it")
    expect("an unknown price", lambda m: m["themes"][0].update({"driver": "tin"}), "unknown price 'tin'")
    expect("a company on an unknown price", lambda m: alpha(m).update({"driver": "tin"}), "unknown price")
    expect("a gap in the past", lambda m: past(m)[1].update({"from": "2026-01-02"}), "gap or an overlap")
    expect("less than a year", lambda m: past(m)[1].update({"to": "2026-06-30"}), "not one year")
    expect("a past that has not happened", lambda m: (past(m)[0].update({"from": "2026-04-01", "to": "2026-06-30"}), past(m)[1].update({"from": "2026-07-01", "to": "2027-03-31"})), "ends in the future")
    expect("a day that does not exist", lambda m: past(m)[0].update({"to": "2025-12-32"}), "no real first and last day")
    expect("a wrong conversion", lambda m: past(m)[0].update({"value": 11890.2}), "is not 5.03 times")
    expect("a page in an unknown unit", lambda m: past(m)[0]["source"]["stated"].update({"unit": "cents"}), "is not one of the price's units")
    expect("a rule in an unknown unit", lambda m: alpha(m)["rule"].update({"unit": "$ a kilo"}), "is not one of the price's units")
    expect("a rule for both", lambda m: alpha(m)["rule"].update({"per_pct": 1}), "one of the two")
    expect("a rule for nothing", lambda m: (alpha(m)["rule"].pop("per"), alpha(m)["rule"].pop("unit")), "one of the two")
    expect("percent of what", lambda m: gamma(m).pop("assumes"), "does not say what ties it")
    expect("a size the page does not have", lambda m: alpha(m)["rule"].update({"effect_m": 1500}), "is not in the words from the page")
    expect("an outlook the page does not have", lambda m: gamma(m)["outlook"].update({"value_m": 3635}), "the outlook 3635 is not in the words")
    expect("another price without a word on it", lambda m: alpha(m)["rule"].update({"price": "wire"}), "does not say what ties it")
    expect("its own price as a stand-in", lambda m: alpha(m).update({"assumes": "Copper follows copper"}), "needs nothing")
    expect("a price the page does not have", lambda m: gamma(m)["rule"].update({"price": "cable"}), "the price 'cable' is not in the words")
    expect("a range upside down", lambda m: alpha(m)["rule"].update({"written": {"low": 7, "high": 5}}), "is no range in the rule's unit")
    expect("a price level for a rule in percent", lambda m: gamma(m)["rule"].update({"written": {"low": 5, "high": 7}}), "is no range in the rule's unit")
    expect("EBITDA as net income", lambda m: alpha(m).update({"of_net_income": True}), "only an after-tax rule")
    expect("Canadian dollars as net income", lambda m: beta(m)["rule"].update({"currency": "CAD"}), "only an after-tax rule")
    expect("a rule without a date", lambda m: alpha(m)["source"].update({"published": None}), "has no date")
    expect("a page that retells", lambda m: alpha(m)["source"].update({"url": "https://www.fool.com/x"}), "only retells")
    expect("a promise", lambda m: alpha(m).update({"gap": "It will earn more."}), "more than a rule can show")
    expect("a company twice", lambda m: m["companies"].append(copy.deepcopy(alpha(m))), "AAA on copper: listed twice")
    expect("with and without a rule", lambda m: m["looked"][0].update({"tickers": ["AAA.L"]}), "is also listed without one")
    expect("a closed site", lambda m: alpha(m)["source"].update({"url": "https://www.asx.com.au/x"}), "closed to programs")
    expect("a page over http", lambda m: alpha(m)["source"].update({"url": "http://www.example.com/"}), "does not match pattern")
    expect("opened tomorrow", lambda m: alpha(m)["source"].update({"opened": "2027-01-01"}), "no day up to today")
    expect("published after it was opened", lambda m: alpha(m)["source"].update({"opened": "2026-10-01"}), "after it was opened")
    outlook = {"themes": [{"price_outlook": [{"commodity": "Copper", "unit": "$ a tonne", "forecasts": [{"period": "2027 average"}]}]}]}
    for name, change, needle in (("no row", {"commodity": "Tin"}, "has no 'Copper'"), ("another unit", {"unit": "$ a pound"}, "not '$ a tonne'"), ("another year", {"forecasts": [{"period": "end of 2027"}]}, "no forecast for")):
        board = copy.deepcopy(outlook)
        board["themes"][0]["price_outlook"][0].update(change)
        if not any(needle in note for note in notes(good, board, today)):
            failures.append(f"note for {name}: expected {needle!r}, got {notes(good, board, today)}")
    if notes(good, outlook, today):
        failures.append(f"a full outlook board must bring no note, got {notes(good, outlook, today)}")
    if notes(good, outlook, "2027-01-01") != ["old rules, look for new ones: BBB"]:
        failures.append(f"a rule for a year that has ended must bring a note, got {notes(good, outlook, '2027-01-01')}")
    late = copy.deepcopy(good)
    alpha(late)["stale"] = "A newer one exists"
    if notes(late, outlook, today) != ["old rules, look for new ones: AAA"]:
        failures.append(f"a rule known to be out of date must bring a note, got {notes(late, outlook, today)}")
    if failures:
        print("FAIL selftest")
        for failure in failures:
            print(f"   - {failure}")
        return 1
    print("OK   selftest — every rule can fail")
    return 0


def main(argv: list[str]) -> int:
    if argv[1:] == ["--selftest"]:
        return selftest()
    if len(argv) != 2:
        print(__doc__)
        return 2
    try:
        impact = load_json(argv[1])
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        print(f"FAIL {argv[1]}\n   - cannot read: {error}")
        return 1
    errors = validate_impact(impact)
    rel = os.path.relpath(argv[1], REPO)
    if errors:
        print(f"FAIL {rel}")
        for error in errors[:40]:
            print(f"   - {error}")
        return 1
    print(f"OK   {rel} — {len(impact['drivers'])} prices, {sum('driver' in t for t in impact['themes'])} themes, {len(impact['companies'])} companies with a rule, {len(impact['looked'])} without one")
    try:
        found = notes(impact, load_json(os.path.join(REPO, impact["outlook_board"])), datetime.date.today().isoformat())
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        found = [f"{impact['outlook_board']} could not be read: {error}"]
    for note in found:
        print(f"   note: {note}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
