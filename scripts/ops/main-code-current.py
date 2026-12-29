#!/usr/bin/env python3
"""Post, on a pull request, whether its branch already has every code change on ``main``.

GitHub's own "require branches to be up to date" rule counts every commit. The engine publishes research
data straight to ``main`` every few minutes, so under that rule a finished pull request goes stale before
its checks end, restarts them, and can lose that race for an hour. This check asks the question the rule was
there for: has any *code* landed on ``main`` that this branch was not tested with? Research data never
restarts anything; one code change still makes every open branch update and re-run its checks.

"Code" is everything outside the data roots ``deploy-authorization.py`` uses for the production gate, read
from there so the two can never disagree. Two commits carry the same code when every other top-level entry
of their trees is the same Git object, so one small API read per commit answers it without a clone.

``--head SHA`` answers for one pull request, when its CI ends. ``--open-pulls`` answers for all of them: when
code lands on ``main``, and on a timer. A pull request that cannot be answered is marked ``error``, which
blocks it like a failure does, so an old pass never outlives a check that broke. The same run then asks again
for a few minutes, because GitHub starts timers late, often by hours: the timer is only there for a run that
never started. A status is only posted when it changes, because GitHub keeps at most 1,000 of them per commit.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import pathlib
import re
import subprocess
import sys
import time
from typing import Any, Callable


CONTEXT = "main — branch has the latest code"
SHA_RE = re.compile(r"[0-9a-f]{40}\Z")
REPOSITORY_RE = re.compile(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+\Z")
MAX_DESCRIPTION = 140
API_ATTEMPTS = 4
SETTLE_ATTEMPTS = 5
ASK_AGAIN_AFTER = (20, 60, 120)  # seconds; the workflow's own limit is ten minutes

Api = Callable[..., Any]
Entries = dict[str, tuple[str, str]]


def _data_roots() -> frozenset[str]:
    path = pathlib.Path(__file__).resolve().parent / "deploy-authorization.py"
    spec = importlib.util.spec_from_file_location("deploy_authorization", path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return frozenset(root.rstrip("/") for root in module.DATA_ROOTS)


DATA_ROOTS = _data_roots()


def gh_api(path: str, *, jq: str | None = None, fields: dict[str, str] | None = None) -> Any:
    """One GitHub REST call through ``gh``, retried because a lost answer leaves a pull request waiting."""
    command = ["gh", "api", path]
    if jq is not None:
        command += ["--jq", jq]
    for name, value in (fields or {}).items():
        command += ["--raw-field", f"{name}={value}"]
    for attempt in range(API_ATTEMPTS):
        result = subprocess.run(command, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if result.returncode == 0:
            try:
                return json.loads(result.stdout)
            except ValueError:
                pass  # a cut-off answer is a failed call
        if attempt + 1 < API_ATTEMPTS:
            time.sleep(2 ** attempt)
    raise RuntimeError(f"GitHub API call failed: {path}: {result.stderr.strip()}")


class CodeCurrency:
    def __init__(self, repository: str, *, api: Api = gh_api, target_url: str = "") -> None:
        if not REPOSITORY_RE.fullmatch(repository):
            raise ValueError("repository must be owner/name")
        self.root = f"repos/{repository}"
        self.api = api
        self.target_url = target_url
        self._entries: dict[str, Entries] = {}

    def code_entries(self, tree: str) -> Entries:
        """Every top-level entry of ``tree`` outside the data roots, as name -> (mode, object)."""
        if tree not in self._entries:
            answer = self.api(f"{self.root}/git/trees/{tree}")
            if answer["truncated"]:
                raise RuntimeError(f"GitHub returned only part of tree {tree}")
            self._entries[tree] = {
                row["path"]: (row["mode"], row["sha"]) for row in answer["tree"] if row["path"] not in DATA_ROOTS
            }
        return self._entries[tree]

    def main_tip(self) -> dict[str, str]:
        return self.api(f"{self.root}/branches/main", jq="{sha: .commit.sha, tree: .commit.commit.tree.sha}")

    def newer_on_main(self, head: str, tip: dict[str, str]) -> list[str]:
        """Top-level names where ``main`` holds code the branch does not have yet."""
        base = self.api(
            f"{self.root}/compare/{tip['sha']}...{head}?per_page=1",
            jq="{sha: .merge_base_commit.sha, tree: .merge_base_commit.commit.tree.sha}",
        )
        ours, theirs = self.code_entries(base["tree"]), self.code_entries(tip["tree"])
        return sorted(name for name in ours.keys() | theirs.keys() if ours.get(name) != theirs.get(name))

    def post(self, head: str, state: str, description: str) -> None:
        try:
            shown = self.api(
                f"{self.root}/commits/{head}/status?per_page=100",
                jq=f"[.statuses[] | select(.context == {json.dumps(CONTEXT, ensure_ascii=False)}) | .state]",
            )
        except RuntimeError:
            shown = None  # not knowing what is shown is a reason to post, never to stay quiet
        if shown == [state]:
            print(f"{head[:12]} still {state}")
            return
        fields = {"state": state, "context": CONTEXT, "description": description}
        if self.target_url:
            fields["target_url"] = self.target_url
        self.api(f"{self.root}/statuses/{head}", fields=fields)
        print(f"{head[:12]} {state}: {description}")

    def post_answer(self, head: str, newer: list[str]) -> None:
        if newer:
            description = f"main has newer code ({', '.join(newer)}). Update this branch."
            if len(description) > MAX_DESCRIPTION:
                description = f"main has newer code in {len(newer)} places. Update this branch."
        else:
            description = "No code has landed on main since this branch was last updated."
        self.post(head, "failure" if newer else "success", description)

    def judge(self, head: str) -> None:
        """Post the answer for ``head`` and keep it true if ``main`` moved while we were posting.

        Code landing after the last read of ``main`` triggers its own ``--open-pulls`` run, so whichever
        run writes last has seen that code.
        """
        if not SHA_RE.fullmatch(head):
            raise ValueError("head must be a full lowercase Git SHA")
        tip = self.main_tip()
        for _ in range(SETTLE_ATTEMPTS):
            newer = self.newer_on_main(head, tip)
            self.post_answer(head, newer)
            latest = self.main_tip()
            if newer or self.code_entries(latest["tree"]) == self.code_entries(tip["tree"]):
                return
            tip = latest
        raise RuntimeError("main kept receiving code while this pull request was being checked")

    def answer(self, head: str) -> bool:
        """Judge ``head``; when that breaks, block it rather than leave an older pass standing."""
        try:
            self.judge(head)
            return True
        except RuntimeError as error:
            print(f"::error::{head}: {error}", file=sys.stderr)
        try:
            self.post(head, "error", "Could not compare this branch with main. If this stays, re-run this branch's CI.")
        except RuntimeError as error:
            print(f"::error::{head}: could not be blocked either: {error}", file=sys.stderr)
        return False

    def open_pulls(self) -> list[str]:
        heads: list[str] = []
        for page in range(1, 11):
            rows = self.api(
                f"{self.root}/pulls?state=open&base=main&per_page=100&page={page}", jq="[.[].head.sha]"
            )
            heads += rows
            if len(rows) < 100:
                return heads
        raise RuntimeError("more open pull requests than this check can read")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--head", help="full SHA of one pull request head")
    target.add_argument("--open-pulls", action="store_true", help="every open pull request into main")
    args = parser.parse_args(argv)
    checker = CodeCurrency(os.environ["GITHUB_REPOSITORY"], target_url=os.environ.get("RUN_URL", ""))
    unanswered = [args.head] if args.head else None  # None: the open pull requests are not listed yet
    for wait in (0, *ASK_AGAIN_AFTER):
        time.sleep(wait)
        try:
            heads = checker.open_pulls() if unanswered is None else unanswered
        except RuntimeError as error:
            print(f"::error::{error}", file=sys.stderr)
            continue
        unanswered = [head for head in heads if not checker.answer(head)]
        if not unanswered:
            return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
