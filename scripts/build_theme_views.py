#!/usr/bin/env python3
"""Put the views a refresh checked onto a themes board, and work out every label.

The view checkers of a refresh (frameworks/screener/THEME_REFRESH.md §4b) each write one `views-<n>.json`: the
sources they opened, with the documents and views in their final form. This script joins them:

  1. A checked source replaces its old row and its old views as a whole. A later file wins over an earlier one.
  2. A view the checker could not find again (`seen_by_checker: false`) stays as context: `related`, with no
     `checked` date. A source nobody opened in this run, or a page listed under `not_reached`, keeps its views
     as they were for 14 days after they were last checked, so that a short run does not undo a full one. After
     that a vote becomes context, and a source nobody has read for 14 days is marked `unreachable`.
  3. All rows of one house (`same_voice_as` on the trusted list) cast one vote: the house's own, or, when the
     house has none on that theme, the voice with the newest document. The others' votes become `related`.
  4. A sector row, a company or a change trigger that rests on a source with no view left in the theme loses
     that reference. With none left, a sector row or trigger becomes our inference and a company comes off.
  5. Each label follows from the votes, by the rule in scripts/validate_theme_board.py.

It adds no view, no quote and no source of its own. A source that is not on the trusted list is left out and
named; --propose writes its row for the list, with the proof of admission, for the lead to add. Every build starts
again from --board, so correct the checked files or that board, never the result.

Usage:
    python3 scripts/build_theme_views.py --board <board.json> --checked <folder> --as-of YYYY-MM-DD
                                         --next-run YYYY-MM-DD [--searched] [--registry <theme_sources.json>]
                                         [--propose <rows.json>] --out <built.json>
    python3 scripts/build_theme_views.py --selftest
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import sys
import tempfile

import validate_theme_board as rules
from build_theme_hype import BuildError, numbered

DOCUMENT_ORDER = ("doc_id", "title", "url", "published", "retrieved", "access", "via", "authors", "pages", "coverage", "coverage_note", "gate")
SOURCE_ORDER = ("source_id", "name", "kind", "status", "status_note", "checked", "last_read", "documents")
VIEW_ORDER = ("source_id", "doc_id", "stance", "claim", "quote", "speaker", "locator", "horizon", "said_as", "speaks_for_source", "checked")
ROW_ORDER = ("source_id", "name", "kind", "free_access", "why_trusted", "search_hint", "where_to_look")
NOT_OPENED = "Not opened again in the latest refresh."


def ordered(row: dict, keys: tuple[str, ...]) -> dict:
    return {key: row[key] for key in keys if row.get(key) is not None}


def read_checked(folder: str) -> dict[str, dict]:
    checked: dict[str, dict] = {}
    for path in numbered(folder, "views"):
        with open(path, encoding="utf-8") as handle:
            sources = json.load(handle)["sources"]
        for source in sources:
            missing = [key for key in ("source_id", "status", "checked", "documents", "views") if key not in source]
            missing += [f"views[{at}].{key}" for at, view in enumerate(source.get("views", [])) for key in ("theme_id", "doc_id", "stance", "claim") if key not in view]
            if missing:
                raise BuildError(f"{path}: {source.get('source_id', 'a source')} has no {', '.join(missing)}")
            checked[source["source_id"]] = source
    return checked


def last_opened(row: dict) -> str | None:
    """The last day a page of this source was read. A row from before `last_read` was recorded has the day of its newest document."""
    if row["status"] != "read":
        return row.get("last_read")
    return row.get("last_read") or max((doc["retrieved"] for doc in row["documents"]), default=None)


def not_reached(found: dict, old: dict | None) -> list[dict]:
    """The documents already on the board that the checker tried and could not open."""
    listed = {doc["doc_id"] for doc in found["documents"]}
    return [doc for doc in (old or {}).get("documents", []) if doc["url"] in found.get("not_reached", ()) and doc["doc_id"] not in listed]


def source_row(listed: dict, found: dict | None, old: dict | None, as_of: str) -> dict:
    """`found` is what a checker brought back. Without it, or when the site did not load at all, an earlier reading holds for 14 days."""
    held = old is not None and old["status"] == "read" and rules.check_holds(last_opened(old), as_of)
    if found is None or (found["status"] == "unreachable" and held):
        row = copy.deepcopy(old) if old else {"status": "unreachable", "status_note": "Nobody has opened it yet.", "documents": []}
        opened = last_opened(row)
        row.update({"checked": found["checked"] if found else row.get("checked") or opened, "last_read": opened})
        if row["status"] == "read" and not held:
            row.update({"status": "unreachable", "status_note": f"Last read on {opened}."})
    else:
        row = {"status": found["status"], "status_note": found.get("status_note"), "checked": found["checked"],
               "last_read": found["checked"] if found["status"] == "read" else last_opened(old) if old else None,
               "documents": [ordered(doc, DOCUMENT_ORDER) for doc in found["documents"]] + copy.deepcopy(not_reached(found, old))}
    for doc in row["documents"]:
        if "coverage" not in doc:
            doc.update({"coverage": "part", "coverage_note": NOT_OPENED})
    return ordered({**row, **ordered(listed, ("source_id", "name", "kind"))}, SOURCE_ORDER)


def as_context(view: dict) -> dict:
    return {**{key: value for key, value in view.items() if key != "checked"}, "stance": "related"}


def with_defaults(view: dict) -> dict:
    """A view from before these fields were recorded says nothing about them, and it must not look as if it did."""
    return {"horizon": "not_stated", "said_as": "forecast", "speaks_for_source": True, **view}


def carried(view: dict, as_of: str) -> dict:
    """A view nobody looked at again in this run. A vote holds for 14 days after its check."""
    view = with_defaults(view)
    return as_context(view) if rules.is_vote(view) and not rules.check_holds(view.get("checked"), as_of) else view


def one_voice(theme: dict, voice_of: dict[str, str], published: dict[str, str], log: list[str]) -> None:
    """The house's own row votes for it. When it has no vote here, the voice with the newest document does; of two as new, the less favourable."""
    stances = rules.source_stances(theme["views"])
    newest = {source: max(rules.loose_date_start(published[v["doc_id"]]) for v in theme["views"] if v["source_id"] == source and rules.is_vote(v)) for source in stances}
    houses: dict[str, list[str]] = {}
    for source in sorted(stances):
        houses.setdefault(voice_of[source], []).append(source)
    for house, voices in houses.items():
        keep = house if house in voices else max(voices, key=lambda source: (newest[source], rules.STANCE_RANK[stances[source]]))
        for source in voices:
            if source != keep:
                theme["views"] = [as_context(v) if v["source_id"] == source else v for v in theme["views"]]
                log.append(f"{theme['theme_id']}: {source} speaks for the same house as {keep}; its vote is now context")


def drop_lost_references(theme: dict, log: list[str]) -> None:
    heard = {view["source_id"] for view in theme["views"]}
    for field in ("sectors", "companies", "what_would_change_it"):
        kept = []
        for row in theme[field]:
            refs = row.get("source_refs", [])
            left = [ref for ref in refs if ref in heard]
            name = row.get("sub_sector") if field == "sectors" else row.get("name") or row.get("trigger")
            if refs and not left and field == "companies" and "proof_of_scale" not in row:
                log.append(f"{theme['theme_id']}: company {name!r} comes off, nobody with a view here names it any more")
                continue
            if refs and not left and row.get("basis") == "source":
                log.append(f"{theme['theme_id']}: {name!r} is now our inference, its sources have no view here any more")
                row = {**row, "basis": "inference"}
            kept.append({**row, "source_refs": left} if "source_refs" in row else row)
        theme[field] = kept


def build(board: dict, checked: dict[str, dict], registry: dict, as_of: str, next_run: str, searched: bool) -> tuple[dict, list[str]]:
    board, log = copy.deepcopy(board), []
    refresh = board.get("refresh")
    if not searched and not (isinstance(refresh, dict) and refresh.get("last_search")):
        raise BuildError("this board does not say when anybody last searched for new sources and themes: search, and pass --searched")
    before = {theme["theme_id"]: (theme.get("consensus"), theme["views"]) for theme in board["themes"]}
    old_rows = {source["source_id"]: source for source in board["sources"]}
    listed = {row["source_id"]: row for row in registry["sources"]}
    voice_of = {source_id: row.get("same_voice_as") or source_id for source_id, row in listed.items()}
    board["sources"] = [source_row(row, checked.get(source_id), old_rows.get(source_id), as_of) for source_id, row in listed.items()]
    rows = {source["source_id"]: source for source in board["sources"]}
    published = {doc["doc_id"]: doc["published"] for source in board["sources"] for doc in source["documents"]}

    def may_stand(view: dict, theme_id: str) -> bool:
        """Is there an open document on the board that this view rests on? What does not stand is named, never lost in silence."""
        row = rows.get(view["source_id"])
        doc = next((doc for doc in row["documents"] if doc["doc_id"] == view["doc_id"]), None) if row else None
        reason = ("the source is not on the trusted list" if row is None else f"the source is {row['status']}" if row["status"] != "read"
                  else f"{view['doc_id']!r} is not one of its documents" if doc is None else f"{view['doc_id']!r} asks for {doc['gate']} before reading" if doc.get("gate") else None)
        if reason:
            log.append(f"{theme_id}: a view of {view['source_id']} is left out, {reason}")
        return reason is None

    for theme in board["themes"]:
        views = []
        for view in theme["views"]:
            found = checked.get(view["source_id"])
            unopened = {doc["doc_id"] for doc in not_reached(found, old_rows.get(view["source_id"]))} if found else ()
            if found is None or view["doc_id"] in unopened or (found["status"] == "unreachable" and rows[view["source_id"]]["status"] == "read"):
                views.append(carried(view, as_of))
        for source_id, source in checked.items():
            for view in source["views"]:
                if view["theme_id"] == theme["theme_id"]:
                    views.append({**view, "source_id": source_id, "checked": source["checked"]} if view.get("seen_by_checker", True) else as_context({**view, "source_id": source_id}))
        views = [ordered(view, VIEW_ORDER) for view in views if may_stand(view, theme["theme_id"])]
        for at, view in enumerate(views):
            if rules.is_vote(view) and rules.too_old_to_vote(published[view["doc_id"]], as_of):
                log.append(f"{theme['theme_id']}: {view['source_id']} no longer votes, its document is from {published[view['doc_id']]}")
                views[at] = {**view, "stance": "related"}
        theme["views"] = views
        one_voice(theme, voice_of, published, log)
        drop_lost_references(theme, log)
        theme["consensus"] = rules.derived_consensus(theme["views"], board["sources"])
        label, old_views = before[theme["theme_id"]]
        same = [{**view, "checked": None} for view in theme["views"]] == [{**view, "checked": None} for view in old_views]
        if not same or "updated" not in theme:
            theme["updated"] = as_of
        if label != theme["consensus"]:
            log.append(f"{theme['theme_id']}: label {label} -> {theme['consensus']}")
    known = {theme["theme_id"] for theme in board["themes"]}
    for source_id, source in checked.items():
        for view in source["views"]:
            if view["theme_id"] not in known:
                log.append(f"{source_id}: a view on {view['theme_id']!r}, which is not a theme on this board, was left out")
    log += [f"{source_id}: not on the trusted list, left out" for source_id in checked if source_id not in listed]
    log += [f"{source_id}: not opened in this run, {row['status']}, last read {row.get('last_read') or 'never'}" for source_id, row in rows.items() if source_id not in checked]
    board["as_of"] = as_of
    board["refresh"] = {"last_run": as_of, "next_run": next_run, "last_search": as_of if searched else refresh["last_search"]}
    return board, log


def proposals(checked: dict[str, dict], registry: dict, theme_ids: set[str], as_of: str) -> list[dict]:
    """The rows a lead may add to the trusted list: authoritative, read, and with an open page of its own that answers a theme's
    proposition. A view that is only context, or that the checker did not find, is no answer. A person speaks through
    others, so an open, dated report of an interview or a talk is their own page."""
    listed, rows = {row["source_id"] for row in registry["sources"]}, []
    for source_id, source in checked.items():
        if source_id in listed or not source.get("authoritative") or source["status"] != "read":
            continue
        cited = {view["doc_id"] for view in source["views"] if rules.is_vote(view) and view.get("seen_by_checker", True) and view["theme_id"] in theme_ids}
        pages = [doc for doc in source["documents"] if doc["doc_id"] in cited and (doc["access"] == "primary" or source["kind"] == "named_person") and not doc.get("gate")]
        if pages:
            newest = max(pages, key=lambda doc: doc["published"])
            rows.append({**ordered(source, ROW_ORDER), **({"same_voice_as": source["goes_under"]} if source.get("goes_under") else {}),
                         "admitted": {"on": as_of, "page": newest["url"], "published": newest["published"]}})
    return rows


def tally(theme: dict) -> str:
    stances = list(rules.source_stances(theme["views"]).values())
    return f"{theme['consensus']:<10} {stances.count('supports')} agree, {stances.count('mixed')} in two minds, {stances.count('challenges')} disagree (venture firms included)"


def selftest() -> int:
    board, registry = rules.load_json(rules.FIXTURE_PATH), rules.load_json(rules.REGISTRY_PATH)
    first, second = board["sources"][0], board["sources"][1]
    theme = next(t for t in board["themes"] if any(v["source_id"] == first["source_id"] for v in t["views"]))
    doc = {**first["documents"][0], "coverage": "full", "gate": None}
    view = {"theme_id": theme["theme_id"], "source_id": first["source_id"], "doc_id": doc["doc_id"], "stance": "challenges", "horizon": "window",
            "said_as": "forecast", "speaks_for_source": True, "claim": "Selftest: says the opposite.", "why_this_stance": "not for the board"}
    entry = {"source_id": first["source_id"], "status": "read", "checked": "2026-12-28", "documents": [doc], "views": [view]}
    new = {"source_id": "a-new-house", "name": "A New House", "kind": "asset_manager", "authoritative": True, "free_access": "free", "why_trusted": "w", "search_hint": "s",
           "where_to_look": ["https://example.com"], "status": "read", "checked": "2026-12-28", "documents": [{**doc, "doc_id": "n"}], "views": [{**view, "source_id": "a-new-house", "doc_id": "n"}]}
    failures: list[str] = []

    def check(name: str, held: bool) -> None:
        if not held:
            failures.append(name)

    def run(entries: list[dict], listing: dict = registry, board: dict = board, searched: bool = True) -> tuple[dict, dict, list[str]]:
        with tempfile.TemporaryDirectory() as folder:
            for number, item in enumerate(entries, 1):
                with open(os.path.join(folder, f"views-{number}.json"), "w", encoding="utf-8") as handle:
                    json.dump({"sources": [item]}, handle)
            built, log = build(board, read_checked(folder), listing, "2026-12-28", "2027-01-04", searched)
        return built, next(t for t in built["themes"] if t["theme_id"] == theme["theme_id"]), log

    built, found, log = run([entry, new])
    mine = [v for v in found["views"] if v["source_id"] == first["source_id"]]
    check("a checked source replaces its old views", [v["claim"] for v in mine] == ["Selftest: says the opposite."] and mine[0]["checked"] == "2026-12-28")
    check("a checker's notes never reach the board", "why_this_stance" not in mine[0] and "theme_id" not in mine[0])
    check("a vote nobody ever checked cannot stand", all(v["stance"] == "related" and "checked" not in v for v in found["views"] if v["source_id"] != first["source_id"]))
    check("no view is lost in silence", {v["source_id"] for v in theme["views"]} <= {v["source_id"] for v in found["views"]})
    check("a source off the list is left out and named", all(s["source_id"] != "a-new-house" for s in built["sources"]) and any("a-new-house: not on the trusted list" in line for line in log))
    check("every listed source has a row", [s["source_id"] for s in built["sources"]] == [r["source_id"] for r in registry["sources"]])
    check("the label follows the votes", found["consensus"] == "emerging" and any("label" in line for line in log))
    check("the run is dated", built["refresh"] == {"last_run": "2026-12-28", "next_run": "2027-01-04", "last_search": "2026-12-28"})
    _, unseen, _ = run([{**entry, "views": [{**view, "seen_by_checker": False}]}])
    check("a view that was not found again is context", next(v for v in unseen["views"] if v["source_id"] == first["source_id"])["stance"] == "related")
    _, gated, gated_log = run([{**entry, "documents": [{**doc, "gate": "terms"}]}])
    check("a gated document carries no view, and the log says so", all(v["source_id"] != first["source_id"] for v in gated["views"]) and any("asks for terms" in line for line in gated_log))
    _, lost, lost_log = run([{**entry, "views": [{**view, "doc_id": "mistyped"}]}])
    check("a view on a document that is not there is named", all(v["source_id"] != first["source_id"] for v in lost["views"]) and any("'mistyped'" in line for line in lost_log))
    _, later, _ = run([entry, {**entry, "views": []}])
    check("a later file wins, and lost references go", all(v["source_id"] != first["source_id"] for v in later["views"]) and all(first["source_id"] not in row.get("source_refs", []) for field in ("sectors", "companies") for row in later[field]))
    other = {**entry, "source_id": second["source_id"], "documents": [{**second["documents"][0], "coverage": "full"}], "views": [{**view, "source_id": second["source_id"], "doc_id": second["documents"][0]["doc_id"]}]}
    housed = {**registry, "sources": [{**row, "same_voice_as": first["source_id"]} if row["source_id"] == second["source_id"] else row for row in registry["sources"]]}
    _, shared, _ = run([entry, other], housed)
    check("one house casts one vote", sorted(v["stance"] for v in shared["views"] if v["source_id"] in (first["source_id"], second["source_id"])) == ["challenges", "related"])
    house = board["sources"][2]["source_id"]
    family = {**registry, "sources": [{**row, "same_voice_as": house} if row["source_id"] in (first["source_id"], second["source_id"]) else row for row in registry["sources"]]}
    pair = (first["source_id"], second["source_id"])

    def two_voices(first_day: str, second_day: str, second_stance: str) -> list[str]:
        ours = {**entry, "documents": [{**doc, "published": first_day}]}
        theirs = {**other, "documents": [{**other["documents"][0], "published": second_day}], "views": [{**other["views"][0], "stance": second_stance}]}
        _, both, _ = run([ours, theirs], family)
        return [next(v["stance"] for v in both["views"] if v["source_id"] == source) for source in pair]

    check("two voices of a house that has no vote cast one, the newest", two_voices("2026-12-01", "2026-12-20", "supports") == ["related", "supports"])
    check("of two as new, the less favourable", two_voices("2026-12-20", "2026-12-20", "supports") == ["challenges", "related"])
    searched_before = {**board, "refresh": {"last_run": "2026-12-20", "next_run": "2026-12-27", "last_search": "2026-12-20"}}
    check("a run that did not search keeps the day of the last search", run([entry], board=searched_before, searched=False)[0]["refresh"]["last_search"] == "2026-12-20")
    # A short run: one source is opened again, days after a full one.
    full = copy.deepcopy(built)
    for source in full["sources"]:
        source.update({"checked": "2026-12-28", **({"last_read": "2026-12-28"} if source["status"] == "read" else {})})
        for held in source["documents"]:
            held.update({"published": "2026-12-01", "coverage": "full"})
    for each in full["themes"]:
        for v in each["views"]:
            v.update({"stance": "supports", "horizon": "window", "checked": "2026-12-28"})
        each["consensus"] = rules.derived_consensus(each["views"], full["sources"])

    def short_run(day: str, entries: list[dict]) -> tuple[dict, dict, list[str]]:
        again, notes = build(full, {e["source_id"]: e for e in entries}, registry, day, "2027-02-01", False)
        return again, next(t for t in again["themes"] if t["theme_id"] == theme["theme_id"]), notes

    before = rules.source_stances(next(t for t in full["themes"] if t["theme_id"] == theme["theme_id"])["views"])
    again = {**entry, "checked": "2026-12-31", "documents": [{**doc, "published": "2026-12-01"}], "views": [{**view, "stance": "supports"}]}
    short, held_theme, _ = short_run("2026-12-31", [again])
    check("a short run keeps the votes of the full run before it", rules.source_stances(held_theme["views"]) == before and short["themes"][0]["consensus"] == full["themes"][0]["consensus"])
    check("a theme nothing changed in keeps its date", all(t["updated"] == old["updated"] for t, old in zip(short["themes"], full["themes"]) if t["theme_id"] != theme["theme_id"]))
    late, late_theme, late_log = short_run("2027-01-12", [{**again, "checked": "2027-01-12"}])
    check("after 14 days nobody votes from memory", set(rules.source_stances(late_theme["views"])) == {first["source_id"]} and next(s for s in late["sources"] if s["source_id"] == second["source_id"])["status"] == "unreachable")
    check("and the log names what came off", any(second["source_id"] in line and "unreachable" in line for line in late_log))
    old_page = next(s for s in full["sources"] if s["source_id"] == first["source_id"])["documents"][0]
    newer = {**again, "documents": [{**doc, "doc_id": "a-newer-page", "url": "https://example.com/newer", "published": "2026-12-30"}], "views": [], "not_reached": [old_page["url"]]}
    _, unreached, _ = short_run("2026-12-31", [newer])
    check("a page that did not open keeps its earlier view", any(v["source_id"] == first["source_id"] and v["checked"] == "2026-12-28" for v in unreached["views"]))
    down, down_theme, _ = short_run("2026-12-31", [{**again, "status": "unreachable", "documents": [], "views": []}])
    check("a site that is down for a day keeps its reading", rules.source_stances(down_theme["views"]) == before and next(s for s in down["sources"] if s["source_id"] == first["source_id"])["checked"] == "2026-12-31")
    with tempfile.TemporaryDirectory() as folder:
        for name, text in (("views-1.json", json.dumps({"sources": [{**entry, "views": [{key: value for key, value in view.items() if key != "theme_id"}]}]})), ("views-2b.json", "{}")):
            with open(os.path.join(folder, name), "w", encoding="utf-8") as handle:
                handle.write(text)
            try:
                read_checked(folder)
                check(f"{name} is refused with a reason", False)
            except BuildError:
                pass
            os.remove(os.path.join(folder, name))
    for broken in (None, [], "yesterday", {}):
        try:
            run([entry], board={**board, "refresh": broken}, searched=False)
            check(f"a search nobody made is never claimed ({broken!r})", False)
        except BuildError:
            pass
    known = {t["theme_id"] for t in board["themes"]}
    reported = {**new, "documents": [{**new["documents"][0], "access": "secondary", "via": "Example Times"}]}
    check("a press report proposes a person, never an institution", len(proposals({"p": {**reported, "source_id": "p", "kind": "named_person"}}, registry, known, "2026-12-28")) == 1 and not proposals({"h": {**reported, "source_id": "h"}}, registry, known, "2026-12-28"))
    rows = proposals({"a-new-house": new, first["source_id"]: entry}, registry, known, "2026-12-28")
    check("a new source is proposed with its proof", len(rows) == 1 and rows[0]["admitted"] == {"on": "2026-12-28", "page": doc["url"], "published": doc["published"]})
    check("a gated or unproven one is not", not proposals({"x": {**new, "source_id": "x", "authoritative": False}, "y": {**new, "source_id": "y", "documents": [{**doc, "doc_id": "n", "gate": "terms"}]}}, registry, known, "2026-12-28"))
    no_answer = [{"stance": "related"}, {"seen_by_checker": False}, {"theme_id": "a-theme-nobody-has"}]
    check("nor is one that answers no theme", all(not proposals({"x": {**new, "source_id": "x", "views": [{**new["views"][0], **change}]}}, registry, known, "2026-12-28") for change in no_answer))
    for name in failures:
        print(f"FAIL: {name}")
    print(f"THEME-VIEWS SELFTEST: {'FAIL' if failures else 'PASS'}")
    return 1 if failures else 0


def main() -> int:
    if "--selftest" in sys.argv:
        return selftest()
    parser = argparse.ArgumentParser(description="Put checked views onto a themes board.")
    for name in ("--board", "--checked", "--as-of", "--next-run", "--out"):
        parser.add_argument(name, required=True)
    parser.add_argument("--registry", default=rules.REGISTRY_PATH)
    parser.add_argument("--searched", action="store_true", help="this run also looked for new sources and themes")
    parser.add_argument("--propose", help="write the trusted-list rows for sources that are not on the list yet")
    args = parser.parse_args()
    if os.path.abspath(args.out) == os.path.abspath(args.board):
        parser.error("--out must not be --board: every build starts again from it")
    registry = rules.load_json(args.registry)
    try:
        checked = read_checked(args.checked)
        if not checked:
            raise BuildError(f"no views-<n>.json in {args.checked}")
        board, log = build(rules.load_json(args.board), checked, registry, args.as_of, args.next_run, args.searched)
    except BuildError as problem:
        parser.error(str(problem))
    with open(args.out, "w", encoding="utf-8") as handle:
        handle.write(json.dumps(board, indent=2, ensure_ascii=False) + "\n")
    if args.propose:
        with open(args.propose, "w", encoding="utf-8") as handle:
            handle.write(json.dumps(proposals(checked, registry, {theme["theme_id"] for theme in board["themes"]}, args.as_of), indent=2, ensure_ascii=False) + "\n")
    print("\n".join(log))
    for theme in board["themes"]:
        print(f"{theme['theme_id']:<38} {tally(theme)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
