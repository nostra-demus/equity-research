#!/usr/bin/env python3
"""Offline tests for the benchmark feed fetcher — parsing, and the file shape its readers depend on."""
from __future__ import annotations

import csv
import datetime as dt
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import socket
import subprocess
import sys
import tempfile

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import fetch_market_feed as M  # noqa: E402

FAILURES: list[str] = []


RAN = 0


def check(name: str, fn) -> None:
    global RAN
    RAN += 1
    try:
        fn()
        print(f"  ok   {name}")
    except Exception as exc:  # noqa: BLE001 — a harness reports, it does not raise
        FAILURES.append(name)
        print(f"  FAIL {name}\n       {exc}")


def test_holiday_is_dropped_not_filled() -> None:
    # FRED prints '.' for a day the index did not trade. A holiday is not a zero and not yesterday's
    # close carried forward — filling it would invent a flat day inside every return computed from it.
    rows = M.parse(b"observation_date,SP500\n2026-08-21,7674.37\n2026-08-22,.\n2026-08-24,7652.86\n")
    assert rows == [("2026-08-21", 7674.37), ("2026-08-24", 7652.86)], rows


def test_junk_is_skipped_and_order_forced() -> None:
    raw = b"observation_date,SP500\n2026-08-24,7652.86\nnot-a-date,1\n2026-08-21,7674.37\n2026-08-23,-4\n\n"
    assert M.parse(raw) == [("2026-08-21", 7674.37), ("2026-08-24", 7652.86)]


def test_wrong_shape_is_refused_not_half_read() -> None:
    for raw in (b"", b"date,close\n2026-08-21,1\n", b"observation_date,SP500\n"):
        try:
            M.parse(raw)
        except RuntimeError:
            continue
        raise AssertionError(f"expected a refusal for {raw!r}")


def test_it_writes_the_shape_the_readers_expect() -> None:
    # `date,symbol,close` in data/_market/<provider>/ is the contract market_prices.py documents and the
    # fund book's benchmark comparison reads. A fetcher that writes its own shape is invisible to both.
    with tempfile.TemporaryDirectory() as tmp:
        path = M.write_feed(tmp, [("2026-08-21", 7674.37), ("2026-08-24", 7652.86)])
        assert path.endswith(os.path.join("_market", "fred", "sp500_2026-08-24.csv")), path
        with open(path, encoding="utf-8") as fh:
            rows = list(csv.reader(fh))
        assert rows[0] == ["date", "symbol", "close"], rows[0]
        assert rows[1] == ["2026-08-21", "SP500", "7674.37"], rows[1]
        assert len(rows) == 3, rows
        with open(path + ".source.json", encoding="utf-8") as fh:
            sidecar = json.load(fh)
        assert sidecar["as_of"] == "2026-08-24"
        # SP500 is proprietary to S&P Dow Jones Indices LLC — FRED serves it free to access and use, but
        # reproduction/redistribution is prohibited, so the sidecar must NOT claim public-domain /
        # redistributable rights. Enum values follow frameworks/EXTERNAL_DATA.md §7
        # (redistribution ∈ allowed | derived_only | prohibited | unknown).
        assert sidecar["license"] == "proprietary", sidecar["license"]
        assert sidecar["licensing"]["redistribution"] == "prohibited", sidecar["licensing"]
        assert sidecar["licensing"]["use"] == "allowed", sidecar["licensing"]
        received = dt.datetime.fromisoformat(sidecar["received"].replace("Z", "+00:00"))
        assert sidecar["received"].endswith("Z") and received.tzinfo is not None


def test_a_rate_keeps_its_zeroes_while_an_index_drops_them() -> None:
    # A rate of 0.00% is an observation — three-month bills printed it for months in 2020-21 — while an
    # index level of zero is a bad row. The two series share a parser and must not share that rule.
    raw = b"observation_date,DTB3\n2021-01-04,0.09\n2021-01-05,.\n2021-01-06,0.00\n"
    assert M.parse(raw, M.DTB3) == [("2021-01-04", 0.09), ("2021-01-06", 0.0)]
    assert M.parse(b"observation_date,SP500\n2026-08-21,0.00\n2026-08-24,7652.86\n") == [("2026-08-24", 7652.86)]


def test_non_finite_rates_are_dropped_not_accepted_as_zero() -> None:
    # positive_only=False means DTB3's own ValueError-based skip (the '.' / malformed-line case) is not
    # what stops a non-finite value — float() parses "nan" and the infinities without raising. A
    # non-finite rate is not a real observation: if it were kept and happened to carry the newest date,
    # it would be written and reported as a successful fresh feed, then silently discarded downstream by
    # the TypeScript reader's own Number.isFinite guard — a refresh that looks healthy and never happened.
    raw = b"observation_date,DTB3\n2026-09-14,4.10\n2026-09-15,nan\n2026-09-16,inf\n"
    assert M.parse(raw, M.DTB3) == [("2026-09-14", 4.10)], M.parse(raw, M.DTB3)
    raw2 = b"observation_date,DTB3\n2026-09-14,4.10\n2026-09-15,-inf\n"
    assert M.parse(raw2, M.DTB3) == [("2026-09-14", 4.10)], M.parse(raw2, M.DTB3)


def test_a_misrouted_response_is_refused_not_written_under_the_wrong_series() -> None:
    # `parse` is shared by both series. A cached, misrouted, or stale response carrying the OTHER series'
    # column — e.g. an `observation_date,SP500` body served back for a DTB3 request — must be refused
    # outright, not accepted and written under the wrong filename and provenance: index LEVELS (~7,000)
    # treated as a PERCENT rate would corrupt every Sharpe/Sortino/hurdle computed from it.
    sp500_body = b"observation_date,SP500\n2026-09-14,7674.37\n2026-09-15,7652.86\n"
    try:
        M.parse(sp500_body, M.DTB3)
    except RuntimeError as exc:
        assert "DTB3" in str(exc), exc
    else:
        raise AssertionError("an SP500 body answering a DTB3 request must be refused, not accepted")
    # And the reverse: a DTB3 body must not be accepted as SP500.
    dtb3_body = b"observation_date,DTB3\n2026-09-14,4.10\n2026-09-15,4.11\n"
    try:
        M.parse(dtb3_body, M.SP500)
    except RuntimeError as exc:
        assert "SP500" in str(exc), exc
    else:
        raise AssertionError("a DTB3 body answering an SP500 request must be refused, not accepted")
    # The matching column for the series actually asked for still parses normally.
    assert M.parse(sp500_body, M.SP500) == [("2026-09-14", 7674.37), ("2026-09-15", 7652.86)]
    assert M.parse(dtb3_body, M.DTB3) == [("2026-09-14", 4.10), ("2026-09-15", 4.11)]


def test_the_rate_series_writes_its_own_file_and_its_own_rights() -> None:
    # Same lane, same shape, different rights: Treasury data is public domain where the index is not, and a
    # sidecar that claimed the index's terms for it — or the reverse — would be wrong about both.
    with tempfile.TemporaryDirectory() as tmp:
        path = M.write_feed(tmp, [("2026-09-15", 4.11), ("2026-09-16", 4.09)], M.DTB3)
        assert path.endswith(os.path.join("_market", "fred", "dtb3_2026-09-16.csv")), path
        with open(path, encoding="utf-8") as fh:
            rows = list(csv.reader(fh))
        assert rows[0] == ["date", "symbol", "close"], rows[0]
        assert rows[1] == ["2026-09-15", "DTB3", "4.11"], rows[1]
        with open(path + ".source.json", encoding="utf-8") as fh:
            sidecar = json.load(fh)
        assert sidecar["series_id"] == "DTB3"
        assert sidecar["license"] == "public_domain", sidecar["license"]
        assert sidecar["licensing"]["redistribution"] == "allowed", sidecar["licensing"]
        assert "percent per year" in sidecar["units"], sidecar["units"]
        assert sidecar["source_url"].endswith("id=DTB3"), sidecar["source_url"]


def test_both_series_are_fetched_and_one_failure_does_not_cost_the_other() -> None:
    # A hiccup on one series must not skip the day's refresh of the other, and the exit code still reports it.
    assert [s.symbol for s in M.FEEDS] == ["SP500", "DTB3"], M.FEEDS
    with tempfile.TemporaryDirectory() as tmp:
        calls: list[str] = []

        def fake_fetch(url, source, **kwargs):  # noqa: ANN001 — a stand-in for the SSRF-bounded fetch
            calls.append(url)
            if "DTB3" in url:
                raise RuntimeError("FRED said no")
            return b"observation_date,SP500\n2026-08-24,7652.86\n"

        real_fetch, real_argv = M.fetch_bytes, sys.argv
        M.fetch_bytes = fake_fetch
        sys.argv = ["fetch_market_feed.py", "--data-root", tmp]
        try:
            code = M.main()
        finally:
            M.fetch_bytes, sys.argv = real_fetch, real_argv
        assert code == 1, "a failed series is reported in the exit code"
        assert len(calls) == 2, calls
        assert os.path.exists(os.path.join(tmp, "_market", "fred", "sp500_2026-08-24.csv")), "the one that worked is written"


def test_the_host_is_pinned() -> None:
    # It reaches the network through the connectors' own SSRF boundary, so it cannot be redirected at
    # an arbitrary host any more than a connector could.
    assert M.SOURCE["host_allowlist"] == ["fred.stlouisfed.org"]
    assert M.SOURCE_URL.startswith("https://fred.stlouisfed.org/")


def test_a_failed_fetch_reports_itself() -> None:
    # The fetch failing is a different fact from the run being skipped, and the status has to tell them
    # apart: one needs the provider looked at, the other needs the machine looked at.
    ops_source = Path(__file__).resolve().parent / "ops"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        home, repo, pool = root / "home", root / "repo", root / "pool"
        ops = home / ".nostra-ops"
        for directory in (ops, repo / "scripts" / "ops", pool):
            directory.mkdir(parents=True)
        ops.chmod(0o700)
        for name, value in {"connector-writer-host": socket.gethostname(), "pool-root": str(pool), "role": "doer"}.items():
            (ops / name).write_text(value + "\n")
            (ops / name).chmod(0o600)
        (repo / "data").symlink_to(pool)
        shutil.copyfile(ops_source / "connector-supervisor.py", repo / "scripts" / "ops" / "connector-supervisor.py")
        (repo / "scripts" / "fetch_market_feed.py").write_text(
            "import sys\nprint('fetch_market_feed: SP500 FAILED — FRED said no', file=sys.stderr, flush=True)\n"
            f"print('fetch_market_feed: DTB3 — 9 through 2026-09-15 -> {pool}/_market/fred/dtb3.csv')\nsys.exit(1)\n")
        subprocess.run(["git", "init", "-q", str(repo)], check=True)
        status = root / "market-feed.json"
        env = {k: v for k, v in os.environ.items() if not k.startswith("NOSTRA_")}
        env.update(HOME=str(home), ENGINE_REPO_ROOT=str(repo), HOUSEKEEPING_LOG=str(root / "job.log"),
                   MARKET_FEED_STATUS=str(status))
        result = subprocess.run(["/bin/bash", str(ops_source / "market-feed-local.sh")],
                                env=env, capture_output=True, text=True, timeout=15)
        assert result.returncode == 1, result.stderr
        reported = json.loads(status.read_text())
        assert reported["outcome"] == "failed", reported
        # The other series succeeding afterwards must not replace the reason this run failed.
        assert reported["detail"] == "SP500 FAILED — FRED said no; DTB3 — 9 through 2026-09-15", reported


def test_pool_path_is_redacted_from_refresh_status() -> None:
    # fetch_market_feed.py's own success line ends "-> <data_root>/_market/fred/sp500_<date>.csv", and
    # data_root IS $POOL_ROOT — a Drive-mounted path that can carry the owner's account identity
    # (scripts/ops/MAC_PRO_RUNBOOK.md). /api/health serves refresh.detail straight back out to every
    # caller, so that path must never reach the status file the wrapper writes.
    ops_source = Path(__file__).resolve().parent / "ops"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        home, repo, pool = root / "home", root / "repo", root / "pool"
        ops = home / ".nostra-ops"
        for directory in (ops, repo / "scripts" / "ops", pool):
            directory.mkdir(parents=True)
        ops.chmod(0o700)
        for name, value in {"connector-writer-host": socket.gethostname(), "pool-root": str(pool), "role": "doer"}.items():
            (ops / name).write_text(value + "\n")
            (ops / name).chmod(0o600)
        (repo / "data").symlink_to(pool)
        shutil.copyfile(ops_source / "connector-supervisor.py", repo / "scripts" / "ops" / "connector-supervisor.py")
        # Mirror the real script's own success-line SHAPE exactly, with the real (temp) pool path standing
        # in for a real Drive projection path.
        fake_path = pool / "_market" / "fred" / "sp500_2026-09-15.csv"
        (repo / "scripts" / "fetch_market_feed.py").write_text(
            "import sys\n"
            f"print('fetch_market_feed: 5 closes through 2026-09-15 -> {fake_path}')\n"
        )
        subprocess.run(["git", "init", "-q", str(repo)], check=True)
        status = root / "market-feed.json"
        env = {k: v for k, v in os.environ.items() if not k.startswith("NOSTRA_")}
        env.update(HOME=str(home), ENGINE_REPO_ROOT=str(repo), HOUSEKEEPING_LOG=str(root / "job.log"),
                   MARKET_FEED_STATUS=str(status))
        result = subprocess.run(["/bin/bash", str(ops_source / "market-feed-local.sh")],
                                env=env, capture_output=True, text=True, timeout=15)
        assert result.returncode == 0, result.stderr
        reported = json.loads(status.read_text())
        assert reported["outcome"] == "ok", reported
        assert str(pool) not in reported["detail"], reported
        assert str(fake_path) not in reported["detail"], reported
        assert "5 closes through 2026-09-15" in reported["detail"], reported


def test_repo_path_is_not_leaked_into_refresh_status() -> None:
    # The two fatal-checkout breadcrumbs (cd fail / not-a-git-worktree) fire BEFORE redact_pool_path exists,
    # and $REPO is a filesystem path carrying the owner's account identity (e.g. /Users/<owner>/nostra-prod).
    # /api/health serves refresh.detail back to every caller, so that path must never reach the status file —
    # it stays in the local $LOG only (CLAUDE.md §2). Point ENGINE_REPO_ROOT at a username-bearing path that
    # does not exist so `cd "$REPO"` fails and the failed-checkout breadcrumb is what writes the status.
    ops_source = Path(__file__).resolve().parent / "ops"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        home = root / "home"
        ops = home / ".nostra-ops"
        ops.mkdir(parents=True)
        ops.chmod(0o700)
        missing_repo = root / "Users" / "some-owner-name" / "nostra-prod"  # deliberately never created
        status = root / "market-feed.json"
        env = {k: v for k, v in os.environ.items() if not k.startswith("NOSTRA_")}
        env.update(HOME=str(home), ENGINE_REPO_ROOT=str(missing_repo),
                   HOUSEKEEPING_LOG=str(root / "job.log"), MARKET_FEED_STATUS=str(status))
        result = subprocess.run(["/bin/bash", str(ops_source / "market-feed-local.sh")],
                                env=env, capture_output=True, text=True, timeout=15)
        assert result.returncode == 2, result.stderr
        reported = json.loads(status.read_text())
        assert reported["outcome"] == "failed", reported
        # The served detail must carry neither the path nor the owner account name inside it.
        assert str(missing_repo) not in reported["detail"], reported
        assert "some-owner-name" not in reported["detail"], reported
        # It is still kept in the local housekeeping log, which never leaves the machine.
        assert "some-owner-name" in (root / "job.log").read_text(), "the path must still reach the local log"


def test_long_refresh_detail_is_bounded() -> None:
    # fetch_market_feed.py can echo a provider CSV row (up to its 8 MiB response cap) into its final error
    # line. /api/health serves refresh.detail back to every caller on every ~20s heartbeat, so an
    # unbounded, provider-controlled line must not become a multi-KiB status file amplified across polls.
    ops_source = Path(__file__).resolve().parent / "ops"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        home, repo, pool = root / "home", root / "repo", root / "pool"
        ops = home / ".nostra-ops"
        for directory in (ops, repo / "scripts" / "ops", pool):
            directory.mkdir(parents=True)
        ops.chmod(0o700)
        for name, value in {"connector-writer-host": socket.gethostname(), "pool-root": str(pool), "role": "doer"}.items():
            (ops / name).write_text(value + "\n")
            (ops / name).chmod(0o600)
        (repo / "data").symlink_to(pool)
        shutil.copyfile(ops_source / "connector-supervisor.py", repo / "scripts" / "ops" / "connector-supervisor.py")
        # A 4000-char final line with no "-> path" suffix, so redaction leaves it and only the length bound
        # can contain it.
        long_line = "A" * 4000
        (repo / "scripts" / "fetch_market_feed.py").write_text(
            "import sys\n"
            f"print('{long_line}')\n"
        )
        subprocess.run(["git", "init", "-q", str(repo)], check=True)
        status = root / "market-feed.json"
        env = {k: v for k, v in os.environ.items() if not k.startswith("NOSTRA_")}
        env.update(HOME=str(home), ENGINE_REPO_ROOT=str(repo), HOUSEKEEPING_LOG=str(root / "job.log"),
                   MARKET_FEED_STATUS=str(status))
        result = subprocess.run(["/bin/bash", str(ops_source / "market-feed-local.sh")],
                                env=env, capture_output=True, text=True, timeout=15)
        assert result.returncode == 0, result.stderr
        reported = json.loads(status.read_text())
        # 300 kept chars + a 3-char ellipsis; the full 4000-char line must not survive.
        assert len(reported["detail"]) <= 320, len(reported["detail"])
        assert reported["detail"].endswith("..."), reported["detail"][-16:]
        assert long_line not in reported["detail"], "the unbounded provider line must not reach the status file"


def _extract_note_function(wrapper_path: Path) -> str:
    """The verbatim `note()` function body from the real wrapper, so a test of it tracks the actual
    shipped code rather than a description of it."""
    text = wrapper_path.read_text(encoding="utf-8")
    m = re.search(r"\nnote\(\) \{.*?\n\}\n", text, re.DOTALL)
    assert m, "note() function not found verbatim in market-feed-local.sh"
    return m.group(0)


def test_each_refresh_status_write_uses_a_unique_temp_file() -> None:
    # A manual/catch-up invocation can overlap the scheduled one, and both call note(). Before the fix,
    # both wrote through the SAME fixed name ("$STATUS.tmp") before the atomic rename — so one process's
    # truncate/write could land on, or be clobbered by, the other's in-flight write, corrupting the JSON
    # or publishing the wrong outcome (e.g. `skipped` after the concurrent refresh actually just
    # succeeded) (PR #706 review). Prove the fix without needing to win an actual OS-scheduling race:
    # capture the SOURCE path note() hands to `mv` — via a stub `mv` placed ahead of the real one on
    # PATH — across two separate invocations. Reused fixed name = a guaranteed collision every single
    # time (deterministically red on the pre-fix code); a fresh mktemp name each call = never colliding
    # (deterministically green after the fix).
    ops_source = Path(__file__).resolve().parent / "ops"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        home = root / "home"
        (home / ".nostra-ops").mkdir(parents=True)
        status = root / "market-feed.json"
        mv_log = root / "mv.log"
        fake_bin = root / "bin"
        fake_bin.mkdir()
        (fake_bin / "mv").write_text(
            "#!/usr/bin/env bash\n"
            f"printf '%s\\n' \"$2\" >> \"{mv_log}\"\n"
            "exec /bin/mv \"$@\"\n"
        )
        (fake_bin / "mv").chmod(0o755)
        note_fn = _extract_note_function(ops_source / "market-feed-local.sh")
        driver = root / "driver.sh"
        driver.write_text(
            "#!/usr/bin/env bash\nset -uo pipefail\n"
            f'STATUS="{status}"\n' + note_fn + '\nnote "$1" "$2"\n'
        )
        driver.chmod(0o755)
        env = dict(os.environ)
        env["PATH"] = f"{fake_bin}:{env.get('PATH', '')}"
        env["HOME"] = str(home)
        for i in range(2):
            result = subprocess.run(["/bin/bash", str(driver), "ok", f"detail-{i}"],
                                    env=env, capture_output=True, text=True, timeout=15)
            assert result.returncode == 0, result.stderr
        lines = [ln for ln in mv_log.read_text().splitlines() if ln]
        assert len(lines) == 2, lines
        assert lines[0] != lines[1], f"both invocations were renamed from the SAME shared temp file: {lines}"
        # And the shared, well-known name must never be the thing renamed — that name is exactly what a
        # concurrent second writer could also be targeting.
        assert str(status) + ".tmp" not in lines, lines


def test_schedule_documentation_matches_the_installed_plist() -> None:
    # The installed timer moved from one daily window to three (07:10/13:10/19:10). Every place that
    # describes the schedule must describe the one actually installed, or an operator reads a different
    # operational contract than what runs (reviewer finding, PR #706).
    ops_source = Path(__file__).resolve().parent / "ops"
    with open(ops_source / "com.nostradamus.hk-market-feed.plist", "rb") as fh:
        parsed = plistlib.load(fh)
    intervals = parsed["StartCalendarInterval"]
    assert isinstance(intervals, list) and len(intervals) == 3, intervals
    windows = sorted((entry["Hour"], entry["Minute"]) for entry in intervals)
    assert windows == [(7, 10), (13, 10), (19, 10)], windows

    doc = (Path(__file__).resolve().parent.parent / "frameworks" / "MARKET_FEED.md").read_text(encoding="utf-8")
    assert "07:10, 13:10, 19:10" in doc, "MARKET_FEED.md must name all three installed refresh windows"
    assert not re.search(r"launchd timer \(daily,? 07:10", doc), \
        "MARKET_FEED.md must not still describe the retired single daily window"

    installer = (ops_source / "install-services.sh").read_text(encoding="utf-8")
    assert "07:10/13:10/19:10" in installer, "the installer's own service list must name all three windows"
    assert not re.search(r"hk-market-feed.*\bdaily\b", installer), \
        "the installer's comment must not still claim a single daily refresh"


def test_scheduled_writer_requires_canonical_pool() -> None:
    # Drive only the real scheduled wrapper and supervisor. Replace the network fetch with a marker:
    # a rejected topology must never reach it or manufacture a local data tree.
    ops_source = Path(__file__).resolve().parent / "ops"
    for case in ("nonwriter", "ready", "admin", "missing", "real", "broken", "wrong",
                 "no_identity", "unsafe_identity", "no_writer", "no_role", "unknown_lock_age"):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            home, repo, pool = root / "home", root / "repo", root / "pool"
            ops = home / ".nostra-ops"
            for directory in (ops, repo / "scripts" / "ops", pool):
                directory.mkdir(parents=True)
            ops.chmod(0o700)
            for name, value in {
                "connector-writer-host": "other-host" if case == "nonwriter" else socket.gethostname(),
                "pool-root": str(pool), "role": "admin" if case == "admin" else "doer",
            }.items():
                (ops / name).write_text(value + "\n")
                (ops / name).chmod(0o600)
            if case == "no_identity":
                (ops / "pool-root").unlink()
            elif case == "unsafe_identity":
                (ops / "pool-root").chmod(0o666)
            elif case == "no_writer":
                (ops / "connector-writer-host").unlink()
            elif case == "no_role":
                (ops / "role").unlink()
            data = repo / "data"
            if case == "real":
                data.mkdir()
            elif case == "broken":
                data.symlink_to(root / "unmounted")
            elif case == "wrong":
                (root / "other").mkdir()
                data.symlink_to(root / "other")
            elif case != "missing":
                data.symlink_to(pool)
            shutil.copyfile(ops_source / "connector-supervisor.py", repo / "scripts" / "ops" / "connector-supervisor.py")
            (repo / "scripts" / "fetch_market_feed.py").write_text(
                "import json, pathlib, sys\n"
                "pathlib.Path('fetch-ran').write_text(json.dumps(sys.argv[1:]))\n"
            )
            subprocess.run(["git", "init", "-q", str(repo)], check=True)
            env = {k: v for k, v in os.environ.items() if not k.startswith("NOSTRA_")}
            env.update(HOME=str(home), ENGINE_REPO_ROOT=str(repo), HOUSEKEEPING_LOG=str(root / "job.log"))
            if case == "unknown_lock_age":
                (repo / ".git" / "nostra-market-feed.lock.d").mkdir()
                (root / "bin").mkdir()
                (root / "bin" / "stat").write_text("#!/bin/sh\nexit 1\n")
                (root / "bin" / "stat").chmod(0o755)
                env["PATH"] = str(root / "bin") + os.pathsep + env["PATH"]
            status = root / "market-feed.json"
            env["MARKET_FEED_STATUS"] = str(status)
            result = subprocess.run(["/bin/bash", str(ops_source / "market-feed-local.sh")],
                                    env=env, capture_output=True, text=True, timeout=15)
            assert result.returncode == 0, (case, result.stderr, (root / "job.log").read_text())
            assert (repo / "fetch-ran").exists() == (case == "ready"), case
            # EVERY path says what it did, where the engine reads it. A skip that only wrote to a log is how
            # a feed went weeks without refreshing while looking exactly like one that had not failed.
            assert status.exists(), f"{case}: the run left no status behind"
            reported = json.loads(status.read_text())
            assert reported["outcome"] == ("ok" if case == "ready" else "skipped"), (case, reported)
            assert reported["detail"], (case, "a status with no reason explains nothing")
            assert reported["at"].endswith("Z"), reported["at"]
            if case == "ready":
                assert json.loads((repo / "fetch-ran").read_text()) == ["--data-root", str(pool)]
            if case == "missing":
                assert not data.exists(), "missing Drive projection was created locally"
            if case == "no_identity":
                assert not (ops / "pool-root").exists(), "scheduled run silently seeded pool identity"


def test_failover_fences_market_feed() -> None:
    # Execute the installer's real role-routing tail with service operations simulated. This isolates
    # selection/fencing from OS-specific plist rendering and never touches the host's launchd.
    script = (Path(__file__).resolve().parent / "ops" / "install-services.sh").read_text()
    routing = "BASE=(" + script.split("\nBASE=(", 1)[1]
    prefix = r'''
set -uo pipefail
ROLE=doer ONLY='' INSTALL_CONNECTORS=0 OMNIROUTE_BIN=''
AGENTS="$CASE_ROOT/agents" DOMAIN=gui/test HERE="$CASE_ROOT/source" PROD="$CASE_ROOT/prod"
mkdir -p "$AGENTS" "$HERE"
touch "$HERE/com.nostradamus.news-ingester.plist"
printf '%s\n' __SET_YOUR_GROQ_API_KEY__ > "$HERE/com.nostradamus.news-ingester.plist"
for label in com.nostradamus.connectors com.nostradamus.hk-market-feed; do
  touch "$AGENTS/$label.plist" "$CASE_ROOT/$label.loaded"
done
loaded() { [ -e "$CASE_ROOT/$1.loaded" ]; }
launchctl() {
  if [ "$1" = bootout ]; then
    if [ "$STUCK" != 1 ] || [ "${2##*/}" != com.nostradamus.hk-market-feed ]; then
      rm -f "$CASE_ROOT/${2##*/}.loaded"
    fi
  fi
  return 0
}
sleep() { :; }
install_one() { printf '%s\n' "$1" >> "$CASE_ROOT/installed"; }
remove_one() { :; }
persist_role() { printf '%s\n' "$1" > "$CASE_ROOT/role"; }
'''
    for stuck in (False, True):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            result = subprocess.run(["/bin/bash"], input=prefix + routing, text=True, capture_output=True,
                                    env={**os.environ, "CASE_ROOT": str(root), "STUCK": str(int(stuck))},
                                    timeout=15)
            if stuck:
                assert result.returncode != 0 and not (root / "role").exists(), result.stdout
                assert (root / "com.nostradamus.hk-market-feed.loaded").exists()
                continue
            assert result.returncode == 0, (result.stdout, result.stderr)
            installed = (root / "installed").read_text().splitlines()
            assert "com.nostradamus.tunnel" in installed
            assert (root / "role").read_text() == "doer\n"
            for label in ("com.nostradamus.connectors", "com.nostradamus.hk-market-feed"):
                assert label not in installed, f"failover installs {label}"
                assert not (root / "agents" / f"{label}.plist").exists(), f"stale {label} plist retained"
                assert not (root / f"{label}.loaded").exists(), f"stale {label} still loaded"


def test_deterministic_wrappers_reject_unknown_lock_ages() -> None:
    # A failing stat may print to stdout. Neither those bytes nor an empty/malformed successful
    # response may enter shell arithmetic and reclaim a held lock. Cores are sentinels that fail
    # before any publication; an accepted stale lock must reach them and propagate that exact exit.
    ops_source = Path(__file__).resolve().parent / "ops"
    cases = {
        "noisy_gnu_fresh_bsd": ("printf 'diagnostic\\n'; exit 1", 'printf "%s\\n" "$FRESH_EPOCH"', False),
        "both_noisy_failures": ("printf 'diagnostic\\n'; exit 1", "printf '0\\n'; exit 1", False),
        "both_silent_failures": ("exit 1", "exit 1", False),
        "empty_success": ("exit 0", "exit 1", False),
        "expression_success": ("printf '1+1\\n'", "exit 1", False),
        "malformed_success": ("printf 'not_an_epoch\\n'", "exit 1", False),
        "oversized_success": ("printf '999999999999999999999999999999\\n'", "exit 1", False),
        "fresh_gnu": ('printf "%s\\n" "$FRESH_EPOCH"', "exit 1", False),
        "stale_gnu": ('printf "%s\\n" "$STALE_EPOCH"', "exit 1", True),
        "noisy_gnu_stale_bsd": ("printf 'diagnostic\\n'; exit 1", 'printf "%s\\n" "$STALE_EPOCH"', True),
        "zero_padded_fresh": ('printf "000%s\\n" "$FRESH_EPOCH"', "exit 1", False),
        "zero_padded_stale": ('printf "000%s\\n" "$STALE_EPOCH"', "exit 1", True),
    }
    errors = []
    for wrapper, core, lock_name, args in (
        ("market-feed-local.sh", "fetch_market_feed.py", "nostra-market-feed.lock.d", []),
        ("calibrate-local.sh", "calibrate.py", "nostra-calibrate.lock.d", ["post-review"]),
    ):
        for name, (gnu, bsd, should_run) in cases.items():
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp).resolve()
                repo, home, shim = root / "repo", root / "home", root / "bin"
                for directory in (repo / "scripts" / "ops", home, shim):
                    directory.mkdir(parents=True)
                subprocess.run(["git", "init", "-q", str(repo)], check=True)
                lock = repo / ".git" / lock_name
                lock.mkdir()
                # Only the unrelated eligibility check is simulated. The actual wrapper owns the
                # stat probes, validation, lock removal, re-acquisition and exit propagation.
                (repo / "scripts" / "ops" / "connector-supervisor.py").write_text("print('/unused-test-pool')\n")
                (repo / "scripts" / core).write_text(
                    "from pathlib import Path\nPath('core-ran').touch()\nraise SystemExit(23)\n"
                )
                (shim / "stat").write_text(f'#!/bin/sh\ncase "$1" in\n-c) {gnu};;\n-f) {bsd};;\nesac\n')
                (shim / "stat").chmod(0o755)
                now = int(dt.datetime.now(dt.timezone.utc).timestamp())
                env = {k: v for k, v in os.environ.items() if not k.startswith("NOSTRA_")}
                env.update(HOME=str(home), ENGINE_REPO_ROOT=str(repo), HOUSEKEEPING_LOG=str(root / "job.log"),
                           PATH=str(shim) + os.pathsep + env["PATH"], FRESH_EPOCH=str(now), STALE_EPOCH=str(now - 7200))
                result = subprocess.run(["/bin/bash", str(ops_source / wrapper), *args],
                                        env=env, capture_output=True, text=True, timeout=15)
                ran = (repo / "core-ran").exists()
                if (result.stderr or result.returncode != (23 if should_run else 0) or ran != should_run
                        or lock.exists() != (not should_run)):
                    errors.append(f"{wrapper}/{name}: rc={result.returncode}, core_ran={ran}, "
                                  f"lock_exists={lock.exists()}, stderr={result.stderr.strip()!r}")
    assert not errors, "\n".join(errors)


CLOSES = {"2026-07-01": 7000.0, "2026-07-02": 7010.0, "2026-10-07": 7200.0, "2026-10-08": 7210.0}


def test_benchmark_leg_is_accepted_by_the_real_scorer() -> None:
    import calibrate
    for frozen in ("S&P 500", "S&P 500 (SPX)", "S&P 500 (SPY)"):
        out = M.benchmark_leg(frozen, "2026-07-01", "2026-10-08", CLOSES, "fixture")
        record = {"ticker": "T", "exchange": "NYSE", "currency": "USD", "benchmark": frozen, "entry_price": 100.0,
                  "entry_price_timestamp": "2026-07-01", "entry_price_source": "CIQ close"}
        review = {"review_date": "2026-10-09", "review_window": "90d",
                  "benchmark_return_pct": out["benchmark_return_pct"], "return_measurement": {
                      "schema_version": "reported-return-points/v1", "anchor_kind": "entry_price",
                      "return_basis": "price_return_ex_distributions_and_costs",
                      "stock": {"id": "T", "venue": "NYSE", "currency": "USD", "level_basis": "unadjusted_price",
                                "start": {"date": "2026-07-01", "value": 100.0, "source": "CIQ close"},
                                "end": {"date": "2026-10-08", "value": 109.0, "source": "exchange close"}},
                      "benchmark": out["benchmark"], "sector": None}}
        got = calibrate.resolve_return_measurement(record, review, [review])
        assert (got["state"], got["benchmark_return_pct"], got["relative_return_pct"]) == \
            ("reported_consistent", 3.0, 6.0), (frozen, got)


def test_benchmark_leg_never_fills_a_missing_session() -> None:
    saturday = M.benchmark_leg("S&P 500", "2026-07-04", "2026-10-08", CLOSES, "fixture")
    assert saturday["benchmark"] is None and "not a US trading session" in saturday["comparison_gap"], saturday
    assert "use_end" not in saturday, "a bad start is the frozen anchor and must never be moved"
    late = M.benchmark_leg("S&P 500", "2026-07-01", "2026-10-09", CLOSES, "fixture")
    assert late["benchmark"] is None and late["use_end"] == "2026-10-08" and "latest 2026-10-08" in late["comparison_gap"]
    early = M.benchmark_leg("S&P 500", "2016-01-04", "2026-10-08", CLOSES, "fixture")
    assert "does not reach back" in early["comparison_gap"], early
    assert M.benchmark_leg("S&P 500", "2026-10-08", "2026-10-08", CLOSES, "fixture")["benchmark"] is None


def test_only_the_named_index_is_matched() -> None:
    from market_prices import comparator_series
    for name in ("S&P 500", " s&p 500 index", "The S&P 500", "S&P 500 (SPX)", "S&P 500 (^GSPC)", "S&P 500 (SPY)"):
        assert comparator_series(name) == "SP500", name
    for name in ("S&P 500 Total Return", "S&P 500 Health Care", "S&P 500 Equal Weight Index", "S&P 400", "SPY",
                 "NIFTY 50", "", None, 500):
        assert comparator_series(name) is None, name


def _leg_cli(root: str, fetch, start="2026-08-21", end="2026-08-24", name="S&P 500") -> tuple[int, dict]:
    import contextlib
    import io
    held, out = M.fetch_bytes, io.StringIO()
    M.fetch_bytes = fetch
    try:
        with contextlib.redirect_stdout(out):
            code = M.print_benchmark_leg(name, start, end, root)
    finally:
        M.fetch_bytes = held
    return code, json.loads(out.getvalue())


def test_benchmark_leg_reads_the_pool_then_fred_then_says_why() -> None:
    def refuse(*_a, **_k):
        raise RuntimeError("no network")
    live = lambda *_a, **_k: b"observation_date,SP500\n2026-08-21,7674.37\n2026-08-24,7652.86\n"  # noqa: E731
    with tempfile.TemporaryDirectory() as root:
        code, out = _leg_cli(root, refuse)
        assert code == 3 and "FRED could not be read (RuntimeError)" in out["comparison_gap"], out
        code, out = _leg_cli(root, live)
        assert code == 0 and "retrieved" in out["benchmark"]["end"]["source"] and not os.listdir(root), out
        M.write_feed(root, [("2026-08-21", 7674.37), ("2026-08-24", 7652.86)])
        code, out = _leg_cli(root, refuse)
        assert code == 0 and "pool file" in out["benchmark"]["end"]["source"], out
        assert _leg_cli(root, refuse, name="NIFTY 50")[0] == 3
        assert _leg_cli(root, refuse, start="2026-8-21")[0] == 2
        assert _leg_cli(root, refuse, end=None)[0] == 2


def main() -> int:
    check("a market holiday is dropped, never filled", test_holiday_is_dropped_not_filled)
    check("junk rows are skipped and the series is sorted", test_junk_is_skipped_and_order_forced)
    check("a wrong-shaped response is refused, not half-read", test_wrong_shape_is_refused_not_half_read)
    check("the feed is written in the shape the readers expect", test_it_writes_the_shape_the_readers_expect)
    check("a rate keeps its zeroes while an index drops them", test_a_rate_keeps_its_zeroes_while_an_index_drops_them)
    check("non-finite rates (nan/inf) are dropped, not accepted as a real observation", test_non_finite_rates_are_dropped_not_accepted_as_zero)
    check("a misrouted response answering the wrong series is refused, not written under the wrong name", test_a_misrouted_response_is_refused_not_written_under_the_wrong_series)
    check("the rate series writes its own file and its own rights", test_the_rate_series_writes_its_own_file_and_its_own_rights)
    check("both series are fetched, and one failing does not cost the other",
          test_both_series_are_fetched_and_one_failure_does_not_cost_the_other)
    check("the benchmark leg is accepted by the real scorer", test_benchmark_leg_is_accepted_by_the_real_scorer)
    check("a missing session is reported, never filled", test_benchmark_leg_never_fills_a_missing_session)
    check("only the named index is matched", test_only_the_named_index_is_matched)
    check("the benchmark leg reads the pool, then FRED, then says why", test_benchmark_leg_reads_the_pool_then_fred_then_says_why)
    check("the source host is pinned to the SSRF allowlist", test_the_host_is_pinned)
    check("a failed fetch is reported as failed, not as a skip", test_a_failed_fetch_reports_itself)
    check("the pool path is redacted from the published refresh status", test_pool_path_is_redacted_from_refresh_status)
    check("the repo path (owner identity) never reaches the refresh status detail", test_repo_path_is_not_leaked_into_refresh_status)
    check("a long provider line is bounded before it reaches the status file", test_long_refresh_detail_is_bounded)
    check("each refresh-status write uses its own unique temp file", test_each_refresh_status_write_uses_a_unique_temp_file)
    check("the schedule docs match the installed plist", test_schedule_documentation_matches_the_installed_plist)
    check("scheduled writes require the canonical writer and pool", test_scheduled_writer_requires_canonical_pool)
    check("serving failover fences connectors and the market feed", test_failover_fences_market_feed)
    check("deterministic wrappers fail closed on unknown lock ages", test_deterministic_wrappers_reject_unknown_lock_ages)
    print(f"\n{RAN - len(FAILURES)} passed, {len(FAILURES)} failed")
    return 1 if FAILURES else 0


if __name__ == "__main__":
    raise SystemExit(main())
