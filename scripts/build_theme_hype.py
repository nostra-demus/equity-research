#!/usr/bin/env python3
"""Put the readings a refresh gathered onto a themes board, and work out every place on the hype cycle.

The agents of a refresh (frameworks/screener/THEME_REFRESH.md) each write one JSON file in a shared folder:
`gather-*.json` and `dissent-*.json` hold rows somebody found, `check-*.json` holds the verdict of an agent
that opened each link again, and `lead.json` holds the few words only the lead writes. This script joins them:

  1. A row goes on the board only when a checker confirmed or corrected it. A row already on the board stays
     when it was checked in an earlier refresh and no checker refused it now.
  2. A view older than the floor allows leaves the board, however it was found.
  3. One voice has one row per subject, its newest; within one report, its author's own page is kept over a
     write-up. A hype-cycle chart is the exception: each chart stays.
  4. A person whose employer has a vote on a theme does not vote on that theme too: one shop, one vote.
  5. Each theme uses every row on its subjects, and its place, range and agreement follow from the rule in
     scripts/validate_theme_board.py. So do the marks of what moved since the board before.

It adds no reading, no quote and no reason of its own. What is still missing is printed, and the checker
refuses the board until it is filled. A refresh builds more than once, so --board is never written over: every
build starts again from the same candidate and all the files gathered so far.

Usage:
    python3 scripts/build_theme_hype.py --board <candidate.json> --previous <board.json> --gathered <folder>
                                        --as-of YYYY-MM-DD --out <built.json>
    python3 scripts/build_theme_hype.py --selftest
"""
from __future__ import annotations

import argparse
import contextlib
import copy
import datetime
import glob
import io
import json
import os
import sys
import tempfile

import validate_theme_board as rules

ROW_ORDER = (
    "reading_id", "technology_id", "technology", "phase", "position", "time_to_plateau", "report_id", "evidence", "source_name", "url",
    "published", "retrieved", "checked", "stage_in_source", "mapping", "scale_step", "quote",
)
REPORT_ORDER = ("report_id", "title", "publisher", "role", "published", "url", "access", "kind", "scale", "scale_note")
FIXABLE = ("quote", "stage_in_source", "scale_step", "published", "url", "evidence", "source_name", "technology", "phase", "position")
REPORT_FIXABLE = ("title", "role", "published", "url", "access")
LEAD_FIELDS = ("own_reading", "rationale", "short_note", "no_dissent_note")


class BuildError(Exception):
    pass


def ordered(row: dict, keys: tuple[str, ...]) -> dict:
    return {key: row[key] for key in keys if key in row}


def numbered(folder: str, kind: str) -> list[str]:
    """<kind>-1.json, <kind>-2.json, … <kind>-10.json: by number, so that a later round really comes last."""
    def number(path: str) -> int:
        try:
            return int(os.path.basename(path)[len(kind) + 1:-len(".json")])
        except ValueError:
            raise BuildError(f"{path}: name it {kind}-<number>.json") from None
    return sorted(glob.glob(os.path.join(folder, f"{kind}-*.json")), key=number)


def read_folder(folder: str) -> tuple[list[dict], dict[str, dict], dict]:
    """(files of rows, reading_id -> verdict, the lead's words)."""
    gathered = [rules.load_json(path) for kind in ("gather", "dissent") for path in numbered(folder, kind)]
    verdicts: dict[str, dict] = {}
    for path in numbered(folder, "check"):
        for check in rules.load_json(path)["checks"]:
            if check["verdict"] not in ("confirmed", "corrected", "refused"):
                raise BuildError(f"{path}: {check['reading_id']} has the verdict {check['verdict']!r}")
            verdicts[check["reading_id"]] = check  # a later round has the last word
    lead_path = os.path.join(folder, "lead.json")
    return gathered, verdicts, rules.load_json(lead_path) if os.path.exists(lead_path) else {}


def view_age(row: dict, reports: dict[str, dict], as_of: str) -> int:
    report = reports.get(row["report_id"])
    if report is None:
        raise BuildError(f"reading {row['reading_id']!r} names the unknown report {row['report_id']!r}")
    return (datetime.date.fromisoformat(as_of) - rules.view_date(row, report)).days


def join(board: dict, gathered: list[dict], verdicts: dict[str, dict], as_of: str, max_age: int) -> tuple[dict[str, dict], dict[str, dict], dict[str, str]]:
    """Every report and row that may stay, and why each other row left."""
    reports = {report["report_id"]: copy.deepcopy(report) for report in board["hype_cycle_reference"]["reports"]}
    rows = {row["reading_id"]: copy.deepcopy(row) for row in board["hype_cycle_reference"]["placements"] if "reading_id" in row}
    known_pages = {(report["publisher"], report.get("url")): report_id for report_id, report in reports.items()}
    fresh_ids: set[str] = set()
    for file in gathered:
        renamed: dict[str, str] = {}
        for report in file.get("reports", []):
            report_id = report["report_id"]
            same = known_pages.get((report["publisher"], report.get("url")))
            if "url" not in report:  # no link to compare: the same report only under the same id and title
                known = reports.get(report_id, {})
                same = report_id if (known.get("publisher"), known.get("title")) == (report["publisher"], report["title"]) else None
            if same and reports[same].get("scale") == report.get("scale"):
                renamed[report_id] = same  # two agents read the same page
                continue
            if report_id in reports:
                raise BuildError(f"report {report_id!r} names two different pages")
            reports[report_id] = copy.deepcopy(report)
            known_pages.setdefault((report["publisher"], report.get("url")), report_id)
        for row in file.get("readings", []):
            if row["reading_id"] in fresh_ids or row["reading_id"] in rows:
                raise BuildError(f"reading {row['reading_id']!r} appears twice")
            fresh_ids.add(row["reading_id"])
            rows[row["reading_id"]] = {**copy.deepcopy(row), "report_id": renamed.get(row["report_id"], row["report_id"])}
            rows[row["reading_id"]].pop("checked", None)  # only a checker's verdict says so, never the one who found it

    left: dict[str, str] = {}
    for reading_id, row in list(rows.items()):
        check = verdicts.get(reading_id)
        if check is None:
            if "checked" not in row:
                age = view_age(row, reports, as_of)
                left[reading_id] = f"the view is {age} days old" if age > max_age else "no checker opened it"
            continue
        if check["verdict"] == "refused":
            left[reading_id] = "refused: " + check.get("reason", "no reason given")
            continue
        fix = check.get("fix", {}) if check["verdict"] == "corrected" else {}
        unknown = (set(fix) - set(FIXABLE) - {"report"}) | (set(fix.get("report", {})) - set(REPORT_FIXABLE))
        if unknown:
            raise BuildError(f"the correction of {reading_id!r} changes {', '.join(sorted(unknown))}, which a checker may not")
        for key, value in fix.items():
            if key == "report":
                reports[row["report_id"]].update(value)
            elif value is None:
                row.pop(key, None)
            else:
                row[key] = value
        row["checked"] = as_of
    return reports, {key: row for key, row in rows.items() if key not in left}, left


def settle(rows: dict[str, dict], reports: dict[str, dict], scales: dict, max_age: int, as_of: str, left: dict[str, str]) -> dict[str, str]:
    """Turn each step into a place, then drop what is too old or said twice. Returns twin -> the row kept for it."""
    for row in rows.values():
        view_age(row, reports, as_of)  # refuses a row whose report nobody described
        report = reports[row["report_id"]]
        row.setdefault("time_to_plateau", "not_stated")
        if report.get("kind") == "hype_cycle":
            row["mapping"] = "own_hype_cycle"
        else:
            row["mapping"] = "translated"
            report["scale_note"] = scales[report["scale"]]["scale_note"]
            step = scales[report["scale"]]["steps"].get(row.get("scale_step"))
            if step is None:
                raise BuildError(f"reading {row['reading_id']!r}: {row.get('scale_step')!r} is not a step of {report['scale']!r}")
            row.update(phase=step["phase"], position=step["position"])
    for reading_id, row in list(rows.items()):
        age = view_age(row, reports, as_of)
        if age > max_age:
            left[reading_id] = f"the view is {age} days old"
            del rows[reading_id]
    kept: dict[tuple[str, str], str] = {}
    twins: dict[str, str] = {}
    newest: dict[tuple[str, str], str] = {}
    for reading_id, row in sorted(rows.items(), key=lambda item: (item[1]["evidence"] == "secondary_report", item[0])):
        first = kept.setdefault((row["report_id"], row["technology_id"]), reading_id)
        if first != reading_id:
            left[reading_id] = f"same report and subject as {first}"
            twins[reading_id] = first
            del rows[reading_id]
    for reading_id, row in sorted(rows.items(), key=lambda item: (view_age(item[1], reports, as_of), item[0])):
        if row["mapping"] == "own_hype_cycle":
            continue
        first = newest.setdefault((reports[row["report_id"]]["publisher"], row["technology_id"]), reading_id)
        if first != reading_id:
            left[reading_id] = f"the same voice on the same subject, no newer than {first}"
            twins.update({twin: first for twin, target in twins.items() if target == reading_id}, **{reading_id: first})
            del rows[reading_id]
    return twins


def build(board: dict, previous: dict, gathered: list[dict], verdicts: dict[str, dict], lead: dict, as_of: str) -> tuple[dict, dict[str, str], list[str]]:
    board = copy.deepcopy(board)
    scales, voices = rules.load_json(rules.HYPE_SCALES_PATH)["scales"], rules.load_json(rules.HYPE_VOICES_PATH)
    old_rows = {row["reading_id"]: row for row in board["hype_cycle_reference"]["placements"] if "reading_id" in row}
    reports, rows, left = join(board, gathered, verdicts, as_of, voices["floor"]["max_age_days"])
    twins = settle(rows, reports, scales, voices["floor"]["max_age_days"], as_of, left)

    subjects: dict[str, list[str]] = {}
    against: dict[str, set[str]] = {}
    notes: dict[str, dict] = {}
    for theme in board["themes"]:
        hype, theme_id = theme.setdefault("hype_cycle", {}), theme["theme_id"]  # a new theme has no place yet
        subjects[theme_id] = [old_rows[rid]["technology_id"] for rid in hype.get("reading_refs", []) if rid in old_rows]
        against[theme_id] = set(hype.get("against", []))
        notes[theme_id] = {key: hype[key] for key in ("short_note", "no_dissent_note") if key in hype}
    for file in gathered:
        for theme_id, found in file.get("themes", {}).items():
            if theme_id not in subjects:
                raise BuildError(f"{theme_id!r} is not a theme on the board")
            subjects[theme_id] += found.get("subjects", [])
            against[theme_id] |= set(found.get("against", []))
            notes[theme_id].update({key: found[key] for key in ("short_note", "no_dissent_note") if found.get(key)})

    # A critic whose words turn out not to disagree is a plain reading. A critic found twice stays a critic:
    # the mark moves to the row that was kept, unless a checker found that this one does not disagree.
    plain = {rid for rid, check in verdicts.items() if check.get("not_against")}
    against = {theme_id: {twins.get(rid, rid) for rid in ids - plain} - plain for theme_id, ids in against.items()}
    employers = {row["name"]: rules.employers_of(row) for row in voices["voices"]}
    roles = {row["name"]: row["role"] for row in voices["voices"] if "role" in row}
    for report in reports.values():  # one name, one role, however each agent wrote it
        if report["publisher"] in roles:
            report["role"] = roles[report["publisher"]]

    def publisher(rid):
        return reports[rows[rid]["report_id"]]["publisher"]

    def person(rid):
        return reports[rows[rid]["report_id"]].get("kind") == rules.PERSON_KIND

    beside_employer: dict[str, list[str]] = {}

    def on_theme(theme_id):
        """The rows on its subjects, without the people whose employer votes on this same theme."""
        here = [rid for rid, row in rows.items() if row["technology_id"] in subjects[theme_id]]
        firms = {publisher(rid) for rid in here if not person(rid)}
        for rid in list(here):
            shared = employers.get(publisher(rid), set()) & firms if person(rid) else set()
            if shared:
                beside_employer.setdefault(rid, []).append(f"works for {', '.join(sorted(shared))}, which already votes on {theme_id}")
                here.remove(rid)
        return here

    report_lines: list[str] = []
    for theme in board["themes"]:
        theme_id, hype = theme["theme_id"], theme["hype_cycle"]
        words = {**notes[theme_id], **lead.get("themes", {}).get(theme_id, {})}
        if set(words) - set(LEAD_FIELDS):
            raise BuildError(f"lead.json: {theme_id} may only set {', '.join(LEAD_FIELDS)}")
        refs = on_theme(theme_id)
        own = words.get("own_reading") or hype.get("own_reading") or {key: hype[key] for key in ("phase", "position") if key in hype}
        rationale = words.get("rationale") or hype.get("rationale")
        if not own or not rationale:
            raise BuildError(f"lead.json: {theme_id} is new, so it needs an own_reading and a rationale")
        firms = {publisher(rid) for rid in refs if not person(rid)}
        people = {publisher(rid) for rid in refs if person(rid)}
        short = len(firms) < voices["floor"]["organisations"] or len(people) < voices["floor"]["people"]
        new = {"rationale": rationale}
        if refs:
            place = rules.combine_readings([(publisher(rid), rows[rid]) for rid in refs], own)
            critics = [rid for rid in refs if rid in against[theme_id]]
            new = {
                "phase": place["phase"], "position": place["position"], "basis": "combined", "reading_refs": refs, "own_reading": own,
                "range": place["range"], "agreement": place["agreement"], **new, "against": critics,
            }
            if not critics and "no_dissent_note" in words:
                new["no_dissent_note"] = words["no_dissent_note"]
        else:
            new = {**own, "basis": "inference", **new}
        if short and "short_note" in words:
            new["short_note"] = words["short_note"]
        theme["hype_cycle"] = new
        missing = [f"needs {key}" for key, needed in (("short_note", short), ("no_dissent_note", refs and not new["against"])) if needed and key not in new]
        report_lines.append(
            f"{theme_id:42s} {len(firms):2d} firms {len(people):2d} people {len(new.get('against', [])):2d} against  "
            f"{new['phase']}/{new['position']}{'  SHORT' if short else ''}{'  ' + ', '.join(missing) if missing else ''}"
        )

    used = {rid for theme in board["themes"] for rid in theme["hype_cycle"].get("reading_refs", [])}
    for rid in set(rows) - used:
        left[rid] = "; ".join(beside_employer.get(rid, ["no theme uses its subject"]))
    order = list(reports)
    placed = sorted((rows[rid] for rid in used), key=lambda row: (order.index(row["report_id"]), row["reading_id"]))
    in_use = {row["report_id"] for row in placed}
    board["hype_cycle_reference"] = {
        "note": lead.get("note", board["hype_cycle_reference"]["note"]),
        "reports": [ordered(report, REPORT_ORDER) for report_id, report in reports.items() if report_id in in_use],
        "placements": [ordered(row, ROW_ORDER) for row in placed],
    }
    board["as_of"] = as_of
    for theme_id, moved in rules.expected_moves(board, previous).items():
        if moved:
            theme = next(theme for theme in board["themes"] if theme["theme_id"] == theme_id)
            theme["hype_cycle"]["moved"] = moved
            theme["updated"] = as_of
            report_lines.append(f"MOVED {theme_id}: {moved['from']['phase']}/{moved['from']['position']} -> {theme['hype_cycle']['phase']}/{theme['hype_cycle']['position']} by {', '.join(m['voice'] + ' (' + m['change'] + ')' for m in moved['by'])}")
    unlisted = sorted({reports[row["report_id"]]["publisher"] for row in placed} - set(employers))
    if unlisted:
        report_lines.append(f"NOT IN hype_voices.json ({len(unlisted)}): {', '.join(unlisted)}")
    return board, left, report_lines


def selftest() -> int:
    """The rules above, each on the smallest board that can break it."""
    known = [row for row in rules.load_json(rules.HYPE_VOICES_PATH)["voices"]]
    firm, other = [row["name"] for row in known if row["type"] == "organisation"][:2]
    base = rules.load_json(rules.FIXTURE_PATH)
    theme_id = base["themes"][0]["theme_id"]
    base["themes"] = base["themes"][:1]
    base["themes"][0]["hype_cycle"] = {
        "phase": "slope_of_enlightenment", "position": "mid", "basis": "combined", "reading_refs": ["old"], "agreement": "single", "rationale": "Selftest: one firm and ourselves.",
        "own_reading": {"phase": "slope_of_enlightenment", "position": "mid"},
        "range": {"low": {"phase": "slope_of_enlightenment", "position": "mid"}, "high": {"phase": "slope_of_enlightenment", "position": "mid"}},
    }

    def report(report_id: str, name: str, published: str, **extra) -> dict:
        return {"report_id": report_id, "title": "A report", "publisher": name, "published": published, "url": f"https://example.com/{report_id}", "access": "public", "kind": "maturity_survey", "scale": "adoption_steps", **extra}

    def row(reading_id: str, report_id: str, step: str, **extra) -> dict:
        return {"reading_id": reading_id, "technology_id": "thing", "technology": "Thing", "report_id": report_id, "scale_step": step, "stage_in_source": "as said", "evidence": "publisher_page",
                "source_name": "Example", "url": f"https://example.com/{report_id}", "published": "2026-12-01", "retrieved": "2026-12-30", **extra}
    base["as_of"] = "2026-12-29"
    base["hype_cycle_reference"] = {"note": "Selftest reference, long enough.", "reports": [report("r-old", firm, "2026-12-01", scale_note="Selftest: five steps, mapped by the table.")],
                                    "placements": [{**row("old", "r-old", "scaling", checked="2026-12-29"), "phase": "slope_of_enlightenment", "position": "mid", "time_to_plateau": "not_stated", "mapping": "translated"}]}
    good = lambda *ids: {rid: {"reading_id": rid, "verdict": "confirmed"} for rid in ids}  # noqa: E731

    def run(files, verdicts, lead=None):
        return build(base, base, files, verdicts, lead or {}, "2026-12-30")
    files = [{"reports": [report("r-new", other, "2026-12-01"), report("r-stale", "Stale Firm", "2026-01-01")],
              "readings": [row("new", "r-new", "experimentation"), row("copy", "r-new", "piloting", evidence="secondary_report"), row("late", "r-stale", "frontier"), row("unseen", "r-new", "scaling", technology_id="else")],
              "themes": {theme_id: {"subjects": ["thing"], "against": ["new"], "short_note": "Selftest: looked in two places."}}}]
    board, left, _ = run(files, good("new", "copy", "late"))
    hype = board["themes"][0]["hype_cycle"]
    assert hype["reading_refs"] == ["old", "new"] and hype["against"] == ["new"] and hype["short_note"], hype
    assert left == {"unseen": "no checker opened it", "late": "the view is 363 days old", "copy": "same report and subject as new"}, left
    assert "moved" not in hype and hype["position"] == "mid", hype  # two of three votes still sit on the slope
    # A voice heard twice on one subject keeps its newest view, and a critic's mark moves with it.
    twice = copy.deepcopy(files)
    twice[0]["reports"].append(report("r-newer", other, "2026-12-20"))
    twice[0]["readings"].append(row("newer", "r-newer", "scaling", published="2026-12-20"))
    board, left, _ = run(twice, good("new", "copy", "late", "newer"))
    assert board["themes"][0]["hype_cycle"]["reading_refs"] == ["old", "newer"] and board["themes"][0]["hype_cycle"]["against"] == ["newer"], (board["themes"][0]["hype_cycle"], left)
    # A second new vote on the early side carries the place over, and both are named.
    two = copy.deepcopy(files)
    two[0]["reports"].append(report("r-third", "Third Firm", "2026-12-02"))
    two[0]["readings"].append(row("third", "r-third", "experimentation"))
    board, _, lines = run(two, good("new", "copy", "late", "third"))
    moved = board["themes"][0]["hype_cycle"]["moved"]
    assert board["themes"][0]["hype_cycle"]["phase"] == "innovation_trigger" and moved["since"] == "2026-12-29", moved
    assert sorted(m["voice"] for m in moved["by"]) == sorted([other, "Third Firm"]) and {m["change"] for m in moved["by"]} == {"new"}, moved
    assert any("NOT IN hype_voices.json" in line and "Third Firm" in line for line in lines), lines
    # A correction lands, a refusal removes, and a row already on the board can be refused too.
    board, _, _ = run(files, {**good("copy", "late"), "new": {"reading_id": "new", "verdict": "confirmed", "not_against": True}})
    assert board["themes"][0]["hype_cycle"]["against"] == []
    fixed = {**good("new"), "new": {"reading_id": "new", "verdict": "corrected", "fix": {"scale_step": "piloting", "report": {"title": "Its real title"}}}, "old": {"reading_id": "old", "verdict": "refused", "reason": "gone"}}
    board, left, _ = run(files, fixed)
    assert board["hype_cycle_reference"]["placements"][0]["phase"] == "peak_of_inflated_expectations" and board["hype_cycle_reference"]["reports"][0]["title"] == "Its real title"
    assert left["old"] == "refused: gone" and board["themes"][0]["hype_cycle"]["agreement"] == "single"
    for bad in ({"fix": {"technology_id": "x"}}, {"fix": {"report": {"publisher": "x"}}}):
        try:
            run(files, {"new": {"reading_id": "new", "verdict": "corrected", **bad}})
        except BuildError:
            continue
        raise AssertionError(f"a checker must not change {bad}")
    # A mark never outlives the newest view: a checker who found that it does not disagree has the last word.
    board, _, _ = run(twice, {**good("new", "copy", "late"), "newer": {"reading_id": "newer", "verdict": "confirmed", "not_against": True}})
    assert board["themes"][0]["hype_cycle"]["against"] == [], board["themes"][0]["hype_cycle"]
    # A gatherer's own `checked` date is worth nothing.
    signed = copy.deepcopy(files)
    signed[0]["readings"].append(row("signed", "r-new", "scaling", checked="2026-12-29"))
    _, left, _ = run(signed, good("new", "copy", "late"))
    assert left["signed"] == "no checker opened it", left
    # Two reports without a link are two reports, unless they carry the same id and title.
    no_link = copy.deepcopy(files)
    for report_id, title in (("r-one", "First chart"), ("r-two", "Second chart")):
        no_link[0]["reports"].append({key: value for key, value in report(report_id, other, "2026-12-01", title=title, kind="hype_cycle").items() if key not in ("url", "scale")})
        no_link[0]["readings"].append({**row(f"in-{report_id}", report_id, "", phase="peak_of_inflated_expectations", position="mid")})
        del no_link[0]["readings"][-1]["scale_step"]
    no_link.append({"reports": [no_link[0]["reports"][-1]], "readings": []})
    board, _, _ = run(no_link, good("new", "in-r-one", "in-r-two"))
    assert {"r-one", "r-two"} <= {r["report_id"] for r in board["hype_cycle_reference"]["reports"]}, board["hype_cycle_reference"]["reports"]
    # A person leaves only the theme their employer votes on, and keeps the vote on another.
    expert = next(voice for voice in known if voice["type"] == "person" and rules.employers_of(voice) & {v["name"] for v in known})
    boss = sorted(rules.employers_of(expert) & {v["name"] for v in known})[0]
    second = {**copy.deepcopy(base["themes"][0]), "theme_id": "second-theme"}
    shared = [{"reports": [report("r-boss", boss, "2026-12-01"), report("r-expert", expert["name"], "2026-12-01", kind=rules.PERSON_KIND, role=expert["role"])],
               "readings": [row("boss", "r-boss", "scaling", technology_id="boss-only"), row("expert", "r-expert", "scaling")],
               "themes": {theme_id: {"subjects": ["boss-only"]}}}]
    board, left, _ = build({**base, "themes": [base["themes"][0], second]}, base, shared, good("boss", "expert"), {}, "2026-12-30")
    assert [theme["hype_cycle"]["reading_refs"] for theme in board["themes"]] == [["old", "boss"], ["old", "expert"]] and not left, (board["themes"], left)
    # A new theme comes without a place, and the lead's own reading starts it.
    newcomer = {key: value for key, value in second.items() if key != "hype_cycle"}
    words = {"own_reading": {"phase": "innovation_trigger", "position": "mid"}, "rationale": "Selftest: a new theme."}
    grown = {**base, "themes": [base["themes"][0], newcomer]}
    board, _, _ = build(grown, base, files, good("new"), {"themes": {"second-theme": words}}, "2026-12-30")
    assert board["themes"][1]["hype_cycle"]["basis"] == "inference" and "moved" not in board["themes"][1]["hype_cycle"], board["themes"][1]
    try:
        build(grown, base, files, good("new"), {}, "2026-12-30")
        raise AssertionError("a new theme without an own reading must stop the build")
    except BuildError:
        pass
    # A second build from the same candidate and files gives the same board, and may not write over it.
    with tempfile.TemporaryDirectory() as folder:
        def path(name):
            return os.path.join(folder, name)
        for name, content in (("in.json", base), ("gather-1.json", files[0]), ("check-1.json", {"checks": list(good("new").values())})):
            with open(path(name), "w", encoding="utf-8") as handle:
                json.dump(content, handle)

        def again(out):
            with contextlib.redirect_stdout(io.StringIO()):
                return main(["", "--board", path("in.json"), "--previous", path("in.json"), "--gathered", folder, "--as-of", "2026-12-30", "--out", path(out)])
        assert again("in.json") == 1 and rules.load_json(path("in.json")) == base
        assert again("out.json") == 0 and again("out.json") == 0
    # The tenth file is read after the second, so the last checker has the last word.
    with tempfile.TemporaryDirectory() as folder:
        for number, verdict in ((2, "refused"), (10, "confirmed")):
            with open(os.path.join(folder, f"check-{number}.json"), "w", encoding="utf-8") as handle:
                json.dump({"checks": [{"reading_id": "new", "verdict": verdict}]}, handle)
        assert read_folder(folder)[1]["new"]["verdict"] == "confirmed"
    print("THEME-HYPE BUILDER SELFTEST: PASS")
    return 0


def main(argv: list[str]) -> int:
    if argv[1:] == ["--selftest"]:
        return selftest()
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ("board", "previous", "gathered", "as-of", "out"):
        parser.add_argument(f"--{name}", required=True)
    args = parser.parse_args(argv[1:])
    if os.path.realpath(args.out) in {os.path.realpath(path) for path in (args.board, args.previous)}:
        print("FAIL --out must be a new file: the next build starts from the same --board and --previous again")
        return 1
    try:
        gathered, verdicts, lead = read_folder(args.gathered)
        board, left, lines = build(rules.load_json(args.board), rules.load_json(args.previous), gathered, verdicts, lead, args.as_of)
    except (BuildError, KeyError) as error:
        print(f"FAIL {error if isinstance(error, BuildError) else f'missing field {error}'}")
        return 1
    board["generated_at"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(args.out, "w", encoding="utf-8") as handle:
        handle.write(json.dumps(board, indent=2, ensure_ascii=False) + "\n")
    print("\n".join(lines))
    print(f"\n{len(left)} rows left out:")
    for reading_id, reason in sorted(left.items(), key=lambda item: item[1]):
        print(f"  {reading_id}: {reason}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
