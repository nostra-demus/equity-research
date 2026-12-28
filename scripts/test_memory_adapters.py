#!/usr/bin/env python3
"""Regression tests for the lossless legacy memory adapters.

Run: ``python3 scripts/test_memory_adapters.py``
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import tempfile
import unittest
import uuid
from collections import Counter
from pathlib import Path
from unittest import mock


ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

import memory_adapters  # noqa: E402
from memory_adapters import (  # noqa: E402
    adapt_repository,
    adapt_source,
    canonical_json_bytes,
    discover_legacy_sources,
    payload_sha256,
)

from memory_contract import validate_events  # noqa: E402


def _write_json(root: Path, relative: str, value: dict) -> None:
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _write_ndjson(root: Path, relative: str, rows: list[dict]) -> None:
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        "".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n" for row in rows),
        encoding="utf-8",
    )


def _source_bytes(root: Path) -> dict[str, bytes]:
    return {
        path.as_posix(): (root / path).read_bytes()
        for path in discover_legacy_sources(root)
    }


def _fixture_repository(root: Path) -> None:
    first_decision = {
        "schema_version": "1.0",
        "ticker": "AAA",
        "exchange": "NYSE",
        "decision_date": "2026-01-01",
        "run_root": "analyses/AAA_2026-01-01",
        "decision": "Watchlist",
        "qualifier": "Not proven from available data.",
    }
    second_decision = {
        **first_decision,
        "decision_date": "2026-01-02",
        "run_root": "analyses/AAA_2026-01-02",
        "decision": "Avoid",
    }
    _write_json(root, "analyses/AAA_2026-01-01/decision_record.json", first_decision)
    _write_json(root, "analyses/AAA_2026-01-02/decision_record.json", second_decision)
    _write_json(root, "analyses/AAA_2026-01-01/reviews/2026-01-03_30d_decision_review.json", {
        "schema_version": "1.0", "ticker": "AAA", "review_date": "2026-01-03",
        "original_decision_date": "2026-01-01", "review_window": "30d",
        "lessons": ["Qualifier retained."],
    })
    _write_json(root, "analyses/AAA_2026-01-01/corrections.json", {
        "schema": "corrections/v1",
        "superseded_by": {
            "run_root": "analyses/AAA_2026-01-02",
            "reason": "A later run applied the evidence cap.",
            "date": "2026-01-04",
        },
        "errata": [],
    })
    _write_json(root, "analyses/performance/2026-01-05_calibration_summary.json", {
        "schema_version": "1.0", "generated_at": "2026-01-05", "scope": "all",
        "n_decisions": 2, "n_reviews": 1, "n_resolved_forecasts": 0,
        "calibration_by_module": {}, "calibration_by_forecast_type": {},
    })

    _write_json(root, "commodity/runs/GOLD/decision_record.json", {
        "swarm": "commodity", "commodity": "GOLD", "decision_date": "2026-02-01",
        "action": "Hold", "sources": ["filing"],
    })
    _write_json(root, "commodity/runs/GOLD/signal_evidence.json", {
        "schema_version": 1, "commodity": "GOLD", "generated_at": "2026-02-02T10:00:00.1Z",
        "records": [{"signal_id": "real-yields", "as_of": "2026-02-02T09:00:00Z"}],
        "clusters": [], "coverage": {"complete": True}, "summary": {"raw_signal_count": 1},
    })

    _write_ndjson(root, "screener/ledger/events.ndjson", [
        {
            "event_id": "EVT-aaaaaaaaaaaa", "signal_id": "SIG-20260301-aaaaaaaa",
            "ts": "2026-03-01T10:00:00Z", "status": "PROMOTE",
            "run_root": "screener/runs/SIG-20260301-aaaaaaaa",
        },
        {
            "event_id": "EVT-aaaaaaaaaaaa", "signal_id": "SIG-20260301-aaaaaaaa",
            "ts": "2026-03-01T11:00:00Z", "status": "provisional",
            "run_root": "screener/runs/SIG-20260301-aaaaaaaa",
        },
    ])
    _write_json(root, "screener/ledger/theses/THS-SIG-20260301-aaaaaaaa-v1.json", {
        "meta": {
            "thesis_id": "THS-SIG-20260301-aaaaaaaa-v1",
            "signal_id": "SIG-20260301-aaaaaaaa",
            "created_at": "2026-03-01T11:15:00Z",
            "phase1_completed_at": "2026-03-01T11:16:00Z",
            "version": 1,
            "raw_input_source": {"input_datetime": "2026-03-01T09:59:00Z"},
        },
        "run_root": "screener/runs/SIG-20260301-aaaaaaaa/",
        "M0_1": {"event_statement": "complete original payload"},
    })
    idea_base = {
        "idea_id": "IDEA-aaaaaaaaaaaa", "idea_version": "IDEAV-1111111111111111",
        "idea_version_started_at": "2026-03-02T10:00:00Z",
        "surfaced_at": "2026-03-02T10:00:00Z", "ts": "2026-03-02T10:00:00Z",
        "updated_at": "2026-03-02T10:00:00Z", "ticker": "AAA", "exchange": "NYSE",
        "reason": "Initial idea",
    }
    idea_later = {
        **idea_base, "idea_version": "IDEAV-2222222222222222",
        "idea_version_started_at": "2026-03-02T11:00:00Z",
        "ts": "2026-03-02T11:00:00Z", "updated_at": "2026-03-02T11:00:00Z",
        "reason": "Later evidence-qualified idea",
    }
    _write_ndjson(root, "screener/ledger/ideas.ndjson", [idea_base, idea_later])
    _write_json(root, "screener/ledger/ideas/IDEA-aaaaaaaaaaaa.json", idea_later)
    _write_json(root, "screener/ledger/ideas_archive/archive.json", {
        "schema_version": "idea-archive/v1", "archived_at": "2026-03-03T00:00:00Z",
        "archive_reason": "expired_pruned", "snapshot": idea_base,
    })
    # The withdrawn and imported archive kinds carry their time and identity outside "snapshot".
    _write_json(root, "screener/ledger/ideas_archive/suppression.json", {
        "schema_version": "idea-archive-suppression/v1",
        "idea_id": idea_base["idea_id"], "idea_version": idea_base["idea_version"],
        "idea_version_started_at": idea_base["idea_version_started_at"],
        "direction": "short", "pair_with": None,
        "suppressed_at": "2026-03-03T01:00:00Z",
        "suppression_reason": "withdrawn_unadmitted",
    })
    _write_json(root, "screener/ledger/ideas_archive/recovery.json", {
        "schema_version": "idea-board-recovery/v1",
        "recovered_at": "2026-03-03T02:00:00Z",
        "recovery_reason": "missing_archive_occurrence",
        "provenance": {"source_path": "screener/ledger/ideas.ndjson"},
        "board_row": idea_base,
    })
    _write_ndjson(root, "screener/ledger/conviction/conviction.ndjson", [{
        "row_type": "conviction_event", "thesis_id": "THS-SIG-20260301-aaaaaaaa-v1",
        "at": "2026-03-02T12:00:00Z", "kind": "seed", "event_key": "seed-1",
    }])
    _write_ndjson(root, "screener/ledger/conviction/checkpoints.ndjson", [{
        "checkpoint_id": "CHK-aaaaaaaa-01", "thesis_id": "THS-SIG-20260301-aaaaaaaa-v1",
        "created_at": "2026-03-02T12:01:00Z", "kind": "kill_metric",
    }])
    _write_json(
        root,
        "screener/ledger/conviction/conviction_state/THS-SIG-20260301-aaaaaaaa-v1.json",
        {
            "thesis_id": "THS-SIG-20260301-aaaaaaaa-v1",
            "updated_at": "2026-03-02T12:02:00Z", "state": "provisional",
        },
    )


class MemoryAdapterTests(unittest.TestCase):
    maxDiff = None

    def test_all_supported_families_are_lossless_stable_and_linked(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _fixture_repository(root)
            before = _source_bytes(root)

            first_events, first_diagnostics = adapt_repository(root)
            second_events, second_diagnostics = adapt_repository(root)

            self.assertEqual(first_events, second_events)
            self.assertEqual(first_diagnostics, second_diagnostics)
            self.assertEqual(first_diagnostics, [])
            self.assertEqual(_source_bytes(root), before, "adapters must not alter legacy bytes")

            counts = Counter(event["payload"]["record_type"] for event in first_events)
            self.assertEqual(counts, {
                "equity_decision_correction": 1,
                "equity_decision_record": 2,
                "equity_decision_review": 1,
                "equity_calibration_summary": 1,
                "commodity_decision_record": 1,
                "commodity_signal_evidence": 1,
                "screener_event": 2,
                "screener_thesis": 1,
                "screener_idea_history": 2,
                "screener_idea_snapshot": 1,
                "screener_idea_archive": 3,
                "screener_conviction_event": 1,
                "screener_conviction_checkpoint": 1,
                "screener_conviction_state": 1,
            })

            required = {
                "schema", "event_id", "event_type", "subject_ids", "valid_time",
                "system_time", "producer", "run_id", "trace_id", "payload",
                "evidence_refs", "derived_from", "supersedes", "integrity", "policy",
            }
            for event in first_events:
                self.assertEqual(set(event), required)
                self.assertEqual(event["schema"], "memory-event/v1")
                self.assertRegex(event["event_id"], r"^evt_[0-9a-f-]{36}$")
                self.assertEqual(uuid.UUID(event["event_id"][4:]).version, 5)
                self.assertEqual(event["integrity"]["payload_sha256"], payload_sha256(event["payload"]))
                self.assertEqual(event["policy"], {
                    "classification": "internal", "retention": "permanent", "retain_until": None,
                })
                self.assertEqual(event["producer"]["kind"], "adapter")
                self.assertTrue(event["evidence_refs"][0].startswith("evidence:sha256:"))
                self.assertEqual(
                    hashlib.sha256(canonical_json_bytes(event["payload"])).hexdigest(),
                    event["integrity"]["payload_sha256"],
                )
                source_path = root / event["payload"]["source_path"]
                locator = event["payload"]["source_locator"]
                if locator == "json":
                    source_record = json.loads(source_path.read_text(encoding="utf-8"))
                else:
                    line_number = int(locator.removeprefix("line-"))
                    source_record = json.loads(source_path.read_text(encoding="utf-8").splitlines()[line_number - 1])
                self.assertEqual(event["payload"]["record"], source_record)

            by_source = {
                (event["payload"]["source_path"], event["payload"]["source_locator"]): event
                for event in first_events
            }
            old_decision = by_source[("analyses/AAA_2026-01-01/decision_record.json", "json")]
            new_decision = by_source[("analyses/AAA_2026-01-02/decision_record.json", "json")]
            correction = by_source[("analyses/AAA_2026-01-01/corrections.json", "json")]
            review = by_source[(
                "analyses/AAA_2026-01-01/reviews/2026-01-03_30d_decision_review.json", "json",
            )]
            self.assertEqual(new_decision["supersedes"], [old_decision["event_id"]])
            self.assertEqual(correction["supersedes"], [])
            self.assertEqual(
                correction["derived_from"], [old_decision["event_id"], new_decision["event_id"]],
            )
            old_opaque = {value for value in old_decision["subject_ids"] if value.startswith("entity:internal:legacy-")}
            new_opaque = {value for value in new_decision["subject_ids"] if value.startswith("entity:internal:legacy-")}
            review_opaque = {value for value in review["subject_ids"] if value.startswith("entity:internal:legacy-")}
            self.assertEqual(len(old_opaque), 2)  # run-scoped subject + exchange/ticker composite
            self.assertEqual(len(old_opaque & new_opaque), 1)  # same listing composite across runs
            self.assertEqual(len(old_opaque & review_opaque), 1)  # same run-scoped subject
            self.assertTrue(old_decision["run_id"].startswith("run_"))

            event_one = by_source[("screener/ledger/events.ndjson", "line-1")]
            event_two = by_source[("screener/ledger/events.ndjson", "line-2")]
            self.assertEqual(event_two["supersedes"], [event_one["event_id"]])
            idea_one = by_source[("screener/ledger/ideas.ndjson", "line-1")]
            idea_two = by_source[("screener/ledger/ideas.ndjson", "line-2")]
            self.assertEqual(idea_two["supersedes"], [idea_one["event_id"]])

            thesis = by_source[(
                "screener/ledger/theses/THS-SIG-20260301-aaaaaaaa-v1.json", "json",
            )]
            self.assertEqual(thesis["system_time"], "2026-03-01T11:16:00Z")
            self.assertEqual(thesis["payload"]["time_mapping"]["system_time_field"], "meta.phase1_completed_at")
            self.assertEqual(thesis["valid_time"]["from"], "2026-03-01T09:59:00Z")
            self.assertEqual(old_decision["system_time"], "2026-01-01T23:59:59.999999Z")
            self.assertEqual(old_decision["payload"]["time_mapping"]["system_time_precision"], "day")
            self.assertEqual(old_decision["valid_time"]["from"], "2026-01-01")
            self.assertEqual(old_decision["payload"]["time_mapping"]["valid_time_precision"], "day")

            self.assertEqual(validate_events(first_events), [])

    def test_diagnostics_replace_guessing_and_do_not_abort_other_rows(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            path = root / "screener/ledger/events.ndjson"
            path.parent.mkdir(parents=True)
            path.write_text(
                "{not-json}\n"
                + json.dumps({"ts": "2026-01-01T00:00:00Z", "status": "LOG"}) + "\n"
                + json.dumps({"signal_id": "SIG-bad", "ts": "2026-01-01T00:00:00"}) + "\n"
                + json.dumps({"signal_id": "SIG-good", "ts": "2026-01-01T00:00:00Z"}) + "\n",
                encoding="utf-8",
            )
            _write_json(root, "analyses/AAA_2026-01-01/corrections.json", {
                "schema": "corrections/v1", "errata": [{"field": "x", "kind": "note_clear"}],
            })

            events, diagnostics = adapt_repository(root)
            self.assertEqual(len(events), 1)
            self.assertEqual(events[0]["payload"]["source_locator"], "line-4")
            codes = Counter(item["code"] for item in diagnostics)
            self.assertEqual(codes["invalid_json"], 1)
            self.assertEqual(codes["missing_identity"], 1)
            self.assertEqual(codes["missing_system_time"], 2)

            unsupported = root / "other.json"
            unsupported.write_text("{}\n", encoding="utf-8")
            unsupported_events, unsupported_diagnostics = adapt_source(root, unsupported)
            self.assertEqual(unsupported_events, [])
            self.assertEqual(unsupported_diagnostics[0]["code"], "unsupported_source")

    def test_ndjson_record_identity_survives_later_append(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            first = {
                "event_id": "EVT-aaaaaaaaaaaa", "signal_id": "SIG-20260101-aaaaaaaa",
                "ts": "2026-01-01T00:00:00Z",
            }
            second = {
                "event_id": "EVT-bbbbbbbbbbbb", "signal_id": "SIG-20260102-bbbbbbbb",
                "ts": "2026-01-02T00:00:00Z",
            }
            _write_ndjson(root, "screener/ledger/events.ndjson", [first])
            before, _ = adapt_repository(root)
            _write_ndjson(root, "screener/ledger/events.ndjson", [first, second])
            after, _ = adapt_repository(root)
            self.assertEqual(before[0], after[0])

    def test_git_receipt_time_prevents_backdating_and_rejects_dirty_bytes(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            decision_path = "analyses/OLD_2020-01-01/decision_record.json"
            decision = {
                "schema_version": "1.0",
                "ticker": "OLD",
                "exchange": "NYSE",
                "decision_date": "2020-01-01",
                "run_root": "analyses/OLD_2020-01-01",
                "decision": "Watchlist",
            }
            _write_json(root, decision_path, decision)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.name", "Memory Test"], cwd=root, check=True)
            subprocess.run(
                ["git", "config", "user.email", "memory@example.test"], cwd=root, check=True
            )
            subprocess.run(["git", "add", decision_path], cwd=root, check=True)
            commit_env = {
                **os.environ,
                "GIT_AUTHOR_DATE": "2026-06-01T12:00:00Z",
                "GIT_COMMITTER_DATE": "2026-06-01T12:00:00Z",
            }
            subprocess.run(
                ["git", "commit", "-q", "--no-gpg-sign", "-m", "record source"],
                cwd=root,
                env=commit_env,
                check=True,
            )

            events, diagnostics = adapt_source(root, decision_path)
            self.assertEqual(diagnostics, [])
            self.assertEqual(events[0]["system_time"], "2026-06-01T12:00:00Z")
            self.assertEqual(
                events[0]["payload"]["time_mapping"]["system_time_trust"],
                "git-commit/v1",
            )
            self.assertEqual(
                events[0]["payload"]["time_mapping"]["legacy_system_time_field"],
                "decision_date",
            )

            decision["decision"] = "Avoid"
            _write_json(root, decision_path, decision)
            dirty_events, dirty_diagnostics = adapt_source(root, decision_path)
            self.assertEqual(dirty_events, [])
            self.assertEqual(dirty_diagnostics[0]["code"], "uncommitted_source_time")

    def test_ndjson_blame_deadline_scales_with_path_history(self) -> None:
        # A fixed 30s blame deadline expired once screener/ledger/ideas.ndjson passed ~2,000
        # commits, dropping every line's receipt. The deadline must grow with the history.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.name", "Memory Test"], cwd=root, check=True)
            subprocess.run(
                ["git", "config", "user.email", "memory@example.test"], cwd=root, check=True,
            )
            relative = "screener/ledger/events.ndjson"
            rows: list[dict] = []
            for index in range(3):
                rows.append({
                    "event_id": f"EVT-{index:012d}", "signal_id": "SIG-20260103-aaaaaaaa",
                    "ts": f"2026-01-03T1{index}:00:00Z", "status": "LOG",
                })
                _write_ndjson(root, relative, rows)
                subprocess.run(["git", "add", "."], cwd=root, check=True)
                subprocess.run(
                    ["git", "commit", "-q", "--no-gpg-sign", "-m", f"append {index}"],
                    cwd=root, check=True,
                )
            root_text = str(root.resolve())
            real_run = subprocess.run
            blame_timeouts: list[float] = []

            def recording_run(args, *positional, **keywords):
                if list(args[:2]) == ["git", "blame"]:
                    blame_timeouts.append(keywords.get("timeout"))
                return real_run(args, *positional, **keywords)

            memory_adapters._git_line_commits.cache_clear()
            with mock.patch.object(memory_adapters, "GIT_BLAME_SECONDS_PER_COMMIT", 25.0), \
                    mock.patch.object(memory_adapters.subprocess, "run", side_effect=recording_run):
                mapping = memory_adapters._git_line_commits(root_text, relative)
            memory_adapters._git_line_commits.cache_clear()
            self.assertEqual(blame_timeouts, [75.0])
            self.assertEqual(sorted(mapping), [1, 2, 3])
            self.assertEqual(len(set(mapping.values())), 3)
            self.assertEqual(
                memory_adapters._git_blame_timeout(root_text, "missing.ndjson"),
                memory_adapters.GIT_BLAME_MIN_TIMEOUT_SECONDS,
            )

    def test_line_commits_match_git_blame_for_every_kind_of_edit(self) -> None:
        # Appended lines are attributed without a diff. That shortcut must give blame's own answer
        # wherever a commit did more than append, and must still read an uncommitted file as blame does.
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve()

            def git(*args: str) -> str:
                return subprocess.run(
                    [
                        "git", "-c", "user.name=Memory Test", "-c", "user.email=memory@example.test",
                        "-c", "commit.gpgsign=false", *args,
                    ],
                    cwd=root, check=True, capture_output=True, text=True,
                ).stdout

            def record(name: str, text: str, message: str) -> None:
                (root / name).write_bytes(text.encode("utf-8"))
                git("add", "-A")
                git("commit", "-q", "-m", message)

            def blamed(name: str) -> dict[int, str]:
                rows = git("blame", "-s", "-l", "--root", "--", name).splitlines()
                return {number: row[:40] for number, row in enumerate(rows, 1)}

            def attributed(name: str) -> dict[int, str]:
                memory_adapters._git_line_commits.cache_clear()
                self.addCleanup(memory_adapters._git_line_commits.cache_clear)
                return memory_adapters._git_line_commits(str(root), name)

            git("init", "-q", "-b", "main")
            record("ledger", "a\n", "create")
            record("ledger", "a\nb\nc\n", "append two")
            record("other", "x\n", "another file")
            record("ledger", "a\nb\nc\nd\n", "append one")
            self.assertEqual(attributed("ledger"), blamed("ledger"))
            appended, unexplained = memory_adapters._git_appended_line_commits(str(root), "ledger", 30)
            self.assertEqual((sorted(appended), unexplained), ([2, 3, 4], blamed("ledger")[1]))

            steps = {
                "rewrite a row": "a\nB\nc\nd\n",
                "append after the rewrite": "a\nB\nc\nd\ne\n",
                "repeat the last row": "a\nB\nc\nd\ne\nf\ne\n",
                "append without a final newline": "a\nB\nc\nd\ne\nf\ne\ng",
                "finish that row": "a\nB\nc\nd\ne\nf\ne\ngg\nh\n",
                "remove a row": "a\nc\nd\ne\nf\ne\ngg\nh\n",
                "append after the removal": "a\nc\nd\ne\nf\ne\ngg\nh\ni\n",
            }
            for message, text in steps.items():
                record("ledger", text, message)
                self.assertEqual(attributed("ledger"), blamed("ledger"), message)

            # Two histories that each appended, merged; then an ordinary append and a rename.
            base = steps["append after the removal"]
            git("checkout", "-q", "-b", "side")
            record("ledger", base + "side\n", "append on a branch")
            git("checkout", "-q", "main")
            record("ledger", base + "main\n", "append on main")
            git("merge", "-q", "--no-commit", "-s", "ours", "side")
            record("ledger", base + "main\nside\n", "merge both")
            self.assertEqual(attributed("ledger"), blamed("ledger"), "merge")
            record("ledger", base + "main\nside\nlast\n", "append after the merge")
            self.assertEqual(attributed("ledger"), blamed("ledger"), "append after the merge")
            git("mv", "ledger", "renamed")
            git("commit", "-q", "-m", "rename")
            record("renamed", base + "main\nside\nlast\nnew\n", "append after the rename")
            self.assertEqual(attributed("renamed"), blamed("renamed"), "rename")
            self.assertGreater(len(set(attributed("renamed").values())), 5)

            (root / "renamed").write_bytes(b"uncommitted\n")
            self.assertEqual(attributed("renamed"), blamed("renamed"), "uncommitted")
            self.assertEqual(attributed("missing"), {})

    def test_repository_git_snapshot_batches_metadata_without_changing_events(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            _write_json(root, "analyses/AAA_2026-01-01/decision_record.json", {
                "schema_version": "1.0", "ticker": "AAA", "exchange": "NYSE",
                "decision_date": "2026-01-01", "decision": "Watchlist",
            })
            _write_json(root, "commodity/runs/GOLD/decision_record.json", {
                "commodity": "GOLD", "decision_date": "2026-01-02", "action": "Hold",
            })
            _write_ndjson(root, "screener/ledger/events.ndjson", [
                {
                    "event_id": "EVT-aaaaaaaaaaaa", "signal_id": "SIG-20260103-aaaaaaaa",
                    "ts": "2026-01-03T10:00:00Z", "status": "LOG",
                },
                {
                    "event_id": "EVT-aaaaaaaaaaaa", "signal_id": "SIG-20260103-aaaaaaaa",
                    "ts": "2026-01-03T11:00:00Z", "status": "PROMOTE",
                },
            ])
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.name", "Memory Test"], cwd=root, check=True)
            subprocess.run(
                ["git", "config", "user.email", "memory@example.test"], cwd=root, check=True,
            )
            subprocess.run(["git", "add", "."], cwd=root, check=True)
            commit_env = {
                **os.environ,
                "GIT_AUTHOR_DATE": "2026-06-01T12:00:00Z",
                "GIT_COMMITTER_DATE": "2026-06-01T12:00:00Z",
            }
            subprocess.run(
                ["git", "commit", "-q", "--no-gpg-sign", "-m", "record sources"],
                cwd=root, env=commit_env, check=True,
            )

            expected_events: list[dict] = []
            expected_diagnostics: list[dict] = []
            for source in discover_legacy_sources(root):
                events, diagnostics = adapt_source(root, source)
                expected_events.extend(events)
                expected_diagnostics.extend(diagnostics)

            commands: Counter[str] = Counter()
            original_run = memory_adapters.subprocess.run

            def counted_run(*args, **kwargs):
                argv = args[0] if args else kwargs.get("args", [])
                if isinstance(argv, (list, tuple)) and len(argv) > 1 and argv[0] == "git":
                    commands[str(argv[1])] += 1
                return original_run(*args, **kwargs)

            with mock.patch.object(memory_adapters.subprocess, "run", side_effect=counted_run):
                actual_events, actual_diagnostics = adapt_repository(root)

            self.assertEqual(actual_events, expected_events)
            self.assertEqual(actual_diagnostics, expected_diagnostics)
            self.assertEqual(commands["status"], 1)
            self.assertEqual(commands["log"], 1)
            self.assertEqual(commands["blame"], 1)
            self.assertEqual(commands["show"], 1)

    def test_git_metadata_commands_bound_argument_batches(self) -> None:
        paths = [f"analyses/T{i:03d}_2026-01-01/decision_record.json" for i in range(205)]
        commits = [f"{i:040x}" for i in range(205)]
        log_batches: list[list[str]] = []
        show_batches: list[list[str]] = []

        def fake_run(argv, **_kwargs):
            if argv[1] == "status":
                self.assertNotIn("--", argv)
                return subprocess.CompletedProcess(argv, 0, stdout=b"")
            if argv[1] == "log":
                batch = argv[argv.index("--") + 1:]
                log_batches.append(batch)
                payload = b"".join(
                    b"REC\0" + commits[paths.index(path)].encode("ascii")
                    + b"\0" + b"2026-06-01T12:00:00Z\0" + path.encode("utf-8") + b"\0"
                    for path in batch
                )
                return subprocess.CompletedProcess(argv, 0, stdout=payload)
            if argv[1] == "show":
                batch = argv[argv.index("--format=REC%x00%H%x00%cI%x00") + 1:]
                show_batches.append(batch)
                payload = b"".join(
                    b"REC\0" + commit.encode("ascii") + b"\0" + b"2026-06-01T12:00:00Z\0"
                    for commit in batch
                )
                return subprocess.CompletedProcess(argv, 0, stdout=payload)
            raise AssertionError(argv)

        with mock.patch.object(memory_adapters.subprocess, "run", side_effect=fake_run):
            self.assertEqual(memory_adapters._git_dirty_paths(ROOT, paths), set())
            receipts = memory_adapters._git_json_receipts(ROOT, paths)
            times = memory_adapters._git_commit_times(ROOT, commits)

        self.assertEqual(len(receipts), len(paths))
        self.assertEqual(len(times), len(commits))
        self.assertEqual([len(batch) for batch in log_batches], [100, 100, 5])
        self.assertEqual([len(batch) for batch in show_batches], [100, 100, 5])

    def test_non_monotonic_rows_preserve_chronological_supersession(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            rows = [
                {
                    "event_id": "EVT-aaaaaaaaaaaa",
                    "signal_id": "SIG-20260101-aaaaaaaa",
                    "ts": timestamp,
                }
                for timestamp in (
                    "2026-01-01T10:00:00Z",
                    "2026-01-01T09:00:00Z",
                    "2026-01-01T11:00:00Z",
                )
            ]
            _write_ndjson(root, "screener/ledger/events.ndjson", rows)
            events, diagnostics = adapt_repository(root)
            by_line = {event["payload"]["source_locator"]: event for event in events}
            self.assertEqual(by_line["line-1"]["supersedes"], [by_line["line-2"]["event_id"]])
            self.assertEqual(by_line["line-3"]["supersedes"], [by_line["line-1"]["event_id"]])
            self.assertEqual(
                Counter(item["code"] for item in diagnostics)["non_monotonic_update"], 1
            )
            self.assertEqual(validate_events(events), [])

    def test_live_repository_sources_are_covered_without_errors(self) -> None:
        if not (ROOT / "analyses").is_dir():
            self.skipTest("live repository artifacts are absent")
        watched = [
            ROOT / "analyses/BG_2026-06-01/decision_record.json",
            ROOT / "analyses/BG_2026-06-01/reviews/2026-07-13_30d_decision_review.json",
            ROOT / "commodity/runs/GOLD/decision_record.json",
            ROOT / "screener/ledger/events.ndjson",
            ROOT / "screener/ledger/ideas.ndjson",
        ]
        before = _source_bytes(ROOT)
        events, diagnostics = adapt_repository(ROOT)
        after = _source_bytes(ROOT)
        self.assertEqual(after, before)
        self.assertFalse([item for item in diagnostics if item["severity"] == "error"], diagnostics)

        counts = Counter(event["payload"]["record_type"] for event in events)
        self.assertGreaterEqual(counts["equity_decision_record"], 15)
        self.assertGreaterEqual(counts["equity_decision_review"], 10)
        self.assertGreaterEqual(counts["equity_decision_correction"], 6)
        self.assertGreaterEqual(counts["commodity_decision_record"], 4)
        self.assertGreaterEqual(counts["screener_event"], 19)
        self.assertGreaterEqual(counts["screener_thesis"], 10)
        self.assertGreaterEqual(counts["screener_idea_history"], 200)
        self.assertGreaterEqual(counts["screener_conviction_checkpoint"], 80)

        bg_event = next(
            event for event in events
            if event["payload"]["source_path"] == "analyses/BG_2026-06-01/decision_record.json"
        )
        bg_source = json.loads(watched[0].read_text(encoding="utf-8"))
        self.assertEqual(bg_event["payload"]["record"], bg_source)

        self.assertEqual(validate_events(events), [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
