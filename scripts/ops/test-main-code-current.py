#!/usr/bin/env python3
"""The branch-has-the-latest-code check: research data never makes a branch stale, code always does."""

from __future__ import annotations

import importlib.util
import os
import pathlib
import re
import sys
from typing import Any


HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("main_code_current", HERE / "main-code-current.py")
assert spec is not None and spec.loader is not None
mcc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mcc)

REPO = "nostra-demus/equity-research"


def sha(name: str) -> str:
    return name.encode().hex().ljust(40, "0")[:40]


class GitHub:
    """A small in-memory GitHub: commits with top-level trees, branches forked from them, posted statuses."""

    def __init__(self) -> None:
        self.trees: dict[str, dict[str, str]] = {}
        self.forked_from: dict[str, str] = {}
        self.open: list[str] = []
        self.statuses: dict[str, dict[str, str]] = {}
        self.main = ""
        self.on_post: list[Any] = []
        self.truncated = False
        self.broken: set[str] = set()  # path starts GitHub fails on
        self.posts = 0

    def push(self, name: str, **changes: str) -> str:
        """Land a commit on main that changes these top-level entries."""
        tree = {**self.trees.get(self.main, {}), **changes}
        self.trees[sha(name)] = {path: version for path, version in tree.items() if version}
        self.main = sha(name)
        return self.main

    def branch(self, name: str) -> str:
        self.forked_from[sha(name)] = self.main
        self.open.append(sha(name))
        return sha(name)

    def __call__(self, path: str, *, jq: str | None = None, fields: dict[str, str] | None = None) -> Any:
        assert path.startswith(f"repos/{REPO}/"), path
        path = path.removeprefix(f"repos/{REPO}/")
        if any(path.startswith(start) for start in self.broken):
            raise RuntimeError(f"GitHub API call failed: {path}")
        if path == "branches/main":
            return {"sha": self.main, "tree": self.main}
        if match := re.fullmatch(r"git/trees/([0-9a-f]{40})", path):
            rows = [{"path": p, "mode": "040000", "sha": v} for p, v in self.trees[match[1]].items()]
            return {"truncated": self.truncated, "tree": rows}
        if match := re.fullmatch(r"compare/([0-9a-f]{40})\.\.\.([0-9a-f]{40})\?per_page=1", path):
            assert match[1] in self.trees
            base = self.forked_from[match[2]]
            return {"sha": base, "tree": base}
        if path.startswith("pulls?state=open&base=main&per_page=100&page="):
            page = int(path.rsplit("=", 1)[1])
            return self.open[(page - 1) * 100 : page * 100]
        if match := re.fullmatch(r"statuses/([0-9a-f]{40})", path):
            assert fields is not None and fields["context"] == mcc.CONTEXT
            assert len(fields["description"]) <= mcc.MAX_DESCRIPTION
            self.statuses[match[1]] = fields
            self.posts += 1
            if self.on_post:
                self.on_post.pop(0)()
            return {}
        if match := re.fullmatch(r"commits/([0-9a-f]{40})/status\?per_page=100", path):
            assert jq is not None and mcc.CONTEXT in jq
            return [self.statuses[match[1]]["state"]] if match[1] in self.statuses else []
        raise AssertionError(f"unexpected API path {path}")

    def state(self, head: str) -> str | None:
        return self.statuses.get(head, {}).get("state")


def fresh() -> tuple[GitHub, Any]:
    github = GitHub()
    github.push("start", ui="ui1", scripts="s1", screener="d1", analyses="a1", **{"CLAUDE.md": "c1"})
    return github, mcc.CodeCurrency(REPO, api=github)


# Research data landing on main leaves a finished branch current, however often it happens.
github, checker = fresh()
head = github.branch("feature")
for number in range(5):
    github.push(f"data{number}", screener=f"d{number + 2}", watchlist=f"w{number}", commodity=f"m{number}")
checker.judge(head)
assert github.state(head) == "success", github.statuses

# Code landing on main makes it stale and names what moved; so does a root file, an added or a removed folder.
for change, named in (({"ui": "ui2"}, "ui"), ({"CLAUDE.md": "c2"}, "CLAUDE.md"), ({"edge": "e1"}, "edge"), ({"scripts": ""}, "scripts")):
    github, checker = fresh()
    head = github.branch("feature")
    github.push("code", screener="d9", **change)
    github.push("later-data", screener="d10")
    checker.judge(head)
    assert github.state(head) == "failure" and f"({named})" in github.statuses[head]["description"], (change, github.statuses)
    # Updating the branch clears it.
    updated = github.branch("updated")
    checker.judge(updated)
    assert github.state(updated) == "success"

# Code landing while the answer is being posted cannot leave a wrong pass behind; data landing then changes nothing.
github, checker = fresh()
head = github.branch("feature")
github.on_post = [lambda: github.push("racing-data", screener="d2")]
checker.judge(head)
assert github.state(head) == "success"
github, checker = fresh()
head = github.branch("feature")
github.on_post = [lambda: github.push("racing-code", ui="ui2")]
checker.judge(head)
assert github.state(head) == "failure", github.statuses

# An answer that has not changed is not posted again: GitHub keeps at most 1,000 statuses per commit.
github, checker = fresh()
head = github.branch("feature")
for _ in range(3):
    assert checker.answer(head)
assert github.posts == 1
github.push("code", ui="ui2")
for _ in range(3):
    assert checker.answer(head)
assert github.posts == 2 and github.state(head) == "failure"

# A check that breaks blocks the branch instead of leaving its old pass up, whichever call fails, and the next
# run that works puts the truth back. A broken read of the shown status alone does not get in the way.
for broken in ("compare/", "git/trees/", "branches/main"):
    github, checker = fresh()
    head = github.branch("feature")
    assert checker.answer(head) and github.state(head) == "success"
    github.push("code", ui="ui2")
    github.broken = {broken, "commits/"}
    assert not checker.answer(head) and github.state(head) == "error", (broken, github.statuses)
    github.broken = {"commits/"}
    assert checker.answer(head) and github.state(head) == "failure", (broken, github.statuses)
github, checker = fresh()
head = github.branch("feature")
github.broken = {"compare/"}
assert not checker.answer(head) and github.state(head) == "error"
github.broken = set()
assert checker.answer(head) and github.state(head) == "success"

# One branch that cannot be read, or cannot even be blocked, never stops the others from being answered.
github, checker = fresh()
first, second, third = (github.branch(name) for name in ("first", "second", "third"))
github.push("code", ui="ui2")
github.broken = {f"statuses/{first}", f"compare/{github.main}...{second}"}
os.environ["GITHUB_REPOSITORY"] = REPO
real, mcc.CodeCurrency = mcc.CodeCurrency, lambda repository, target_url="": checker
waits: list[int] = []
real_sleep, mcc.time.sleep = mcc.time.sleep, waits.append
assert mcc.main(["--open-pulls"]) == 1
assert [github.state(one) for one in (first, second, third)] == [None, "error", "failure"], github.statuses
assert waits == [0, *mcc.ASK_AGAIN_AFTER] and sum(waits) < 300, waits

# GitHub recovering while the run is still going puts the truth back in that same run, and only then stops asking.
# That includes not being able to list the pull requests at all, which would leave every old pass standing.
mcc.time.sleep = lambda seconds: (waits.append(seconds), len(waits) == 3 and github.broken.clear())
for broken in (github.broken, {"pulls?"}):
    waits.clear()
    github.broken = set(broken)
    github.push(f"more-code-{len(broken)}", ui=f"ui-{len(broken)}")
    github.statuses = {one: {"state": "success"} for one in (first, second, third)}
    assert mcc.main(["--open-pulls"]) == 0 and len(waits) == 3, waits
    assert [github.state(one) for one in (first, second, third)] == ["failure"] * 3, github.statuses
mcc.CodeCurrency, mcc.time.sleep = real, real_sleep

# More than one page of open pull requests is read in full.
github.open = [sha(f"p{number}") for number in range(205)]
assert checker.open_pulls() == github.open

# A long list of changed places still fits GitHub's limit, and a partial tree is never treated as an answer.
github, checker = fresh()
head = github.branch("feature")
github.push("wide", **{f"some-long-folder-name-{number}": "x" for number in range(12)})
checker.judge(head)
assert "12 places" in github.statuses[head]["description"]
github, checker = fresh()
github.truncated = True
for bad in (lambda: checker.judge(github.branch("feature")), lambda: checker.judge("main")):
    try:
        bad()
    except (RuntimeError, ValueError):
        assert not github.statuses
    else:
        raise AssertionError("an unreadable tree or a loose ref must not produce an answer")

# The workflow asks on the two events that can change the answer, for code pushes only, and on a timer. It never
# runs a pull request's own files: every event runs the copy of this script that is on main.
workflow = (ROOT / ".github" / "workflows" / "main-code-current.yml").read_text(encoding="utf-8")
# The security scan skips the same pushes, and nothing else.
scan = (ROOT / ".github" / "workflows" / "codeql.yml").read_text(encoding="utf-8")
for text in (workflow, scan):
    for root in mcc.DATA_ROOTS:
        assert f'- "{root}/**"' in text, root
    assert text.count('/**"') == len(mcc.DATA_ROOTS) == 4
assert scan.index("  pull_request:") < scan.index("  push:") < scan.index("paths-ignore:") < scan.index("  schedule:")
assert "pull_request_target" not in workflow and "ref:" not in workflow
assert re.search(r'^    - cron: "\d+,\d+,\d+,\d+ \* \* \* \*"$', workflow, re.M), "a missed run must repair itself"
assert 'workflows: ["CI"]' in workflow and (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8").startswith("name: CI\n")
assert "statuses: write" in workflow and "contents: write" not in workflow

# Nothing a pull request waits for can freeze: a stalled download is dropped, and every job has a time limit.
for text in (workflow, scan, (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")):
    before, jobs = text.split("\njobs:\n")
    assert "\n  GIT_HTTP_LOW_SPEED_LIMIT: 1000\n  GIT_HTTP_LOW_SPEED_TIME: 30\n" in before
    assert len(re.findall(r"^    timeout-minutes: \d+$", jobs, re.M)) == len(re.findall(r"^  [a-z-]+:$", jobs, re.M)) > 0
    assert len(re.findall(r"\bgit (?:-c \S+ )?fetch ", jobs)) == jobs.count("fetch || fetch\n"), "a dropped download is tried again"

print("test-main-code-current.py: data never makes a branch stale, code always does, and races end on the truth")
