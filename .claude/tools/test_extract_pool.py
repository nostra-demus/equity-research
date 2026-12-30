#!/usr/bin/env python3
"""Extraction verification bench for extract_pool.py.

PROVES the deterministic text-out readers still extract, per physical file form, and that content-sniffing
beats the file extension. Before this, the ONLY end-to-end extraction test in the repo was the CIQ FACT
path (test_ciq_facts.py, on the ciq-facts branch); every OTHER reader — legacy .xls (xlrd), OOXML (openpyxl),
text-layer PDF (pdftotext -> pypdf), .rtf (textutil), plain text, and the HTML-mislabeled-as-.xls sniff —
was untested, yet these feed EVERY narrative module (governance, catalyst, earnings, solvency). A silent
xlrd / poppler / openpyxl / textutil regression would degrade every run with nothing to catch it; this is
the CLAUDE.md §11/§20 bad-extraction guard, mechanized.

Fixtures live in testdata/extract_bench/ and are SYNTHETIC — authored here, tiny, no proprietary data
(the same principle test_ciq_facts.py follows). Platform-specific readers that aren't installed (macOS
`textutil` for .rtf; a PDF reader) SKIP with a visible note instead of failing, so the bench is portable:
it asserts fully where the readers exist and never false-fails where they don't.

Run: python3 test_extract_pool.py   (exit 0 = all pass; skips are not failures)
"""
from __future__ import annotations

import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from unittest.mock import patch

_HERE = Path(__file__).resolve().parent
_FX = _HERE / "testdata" / "extract_bench"

# Import extract_pool as a module. Its dependency self-bootstrap (_ensure_deps -> os.execv into .venv) runs
# ONLY inside main()/__main__ (extract_pool.py:1425/1461), never at import — so importing here is side-effect
# free and re-uses whatever xlrd/openpyxl/pdftotext/pypdf/textutil this interpreter already has.
_spec = importlib.util.spec_from_file_location("extract_pool", _HERE / "extract_pool.py")
ep = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ep)

_passed = 0
_failed = 0
_skipped = 0


def check(name: str, cond: bool, detail: str = "") -> None:
    global _passed, _failed
    if cond:
        _passed += 1
        print(f"  ok   {name}")
    else:
        _failed += 1
        print(f"  FAIL {name}   {detail}")


def skip(name: str, why: str) -> None:
    global _skipped
    _skipped += 1
    print(f"  skip {name}   ({why})")


def _cells(tabs) -> list[str]:
    return [c for _n, _r, _c, rows in tabs for row in rows for c in row]


# Skip a platform reader only when it is genuinely ABSENT — never on a present-but-broken reader (that must
# FAIL). Keyed on tool/module availability, NOT on matching the reader's error string (which varies): a
# poppler-absent + pypdf-absent box returns 'pypdf unavailable ...', not 'no text', so a substring guard
# there false-FAILS the very no-reader case it means to skip.
def _pdf_reader_available() -> bool:
    if shutil.which("pdftotext"):
        return True
    try:
        import pypdf  # noqa: F401
        return True
    except Exception:
        return False


def _rtf_reader_available() -> bool:
    return bool(shutil.which("textutil"))  # extract_pool._read_rtf has no non-textutil fallback


def test_sniff() -> None:
    # content beats extension — sniff_format keys off the magic bytes, not the suffix (the exact Capital IQ
    # mislabel case: an .xls that is really an HTML table, a .rtf that is really binary Word).
    check("sniff .xls  -> ole2 (BIFF)", ep.sniff_format(str(_FX / "ciq_synth.xls")) == "ole2")
    check("sniff .xlsx -> zip (OOXML)", ep.sniff_format(str(_FX / "synth.xlsx")) == "zip")
    check("sniff .pdf  -> pdf", ep.sniff_format(str(_FX / "textlayer.pdf")) == "pdf")
    check("sniff .rtf  -> rtf", ep.sniff_format(str(_FX / "transcript.rtf")) == "rtf")
    check("sniff HTML-as-.xls -> html (content beats extension)",
          ep.sniff_format(str(_FX / "mislabeled.xls")) == "html")
    # a filing page can open with a long licence comment before its <html> tag
    with tempfile.TemporaryDirectory() as td:
        page = Path(td) / "filing.htm"
        page.write_text("<?xml version='1.0'?><!--" + "x" * 2000 + "--><html><body><div style='display:none'><ix:header>"
                        "<xbrli:startDate>2025-01-01</xbrli:startDate></ix:header></div><p>Item 7. Discussion</p>"
                        "<table><tr><td>Total assets</td><td>$</td><td>1,234</td></tr></table></body></html>")
        check("sniff filing page with a long opening comment -> html", ep.sniff_format(str(page)) == "html")
        text, _ = ep._read_html(str(page))
        check("filing page: words and figures kept, the hidden data block left out",
              "Item 7. Discussion" in text and "1,234" in text and "2025-01-01" not in text, repr(text))


def test_readers() -> None:
    # legacy .xls via xlrd — the format real Capital IQ financial exports arrive as
    xls = ep.read_workbook(str(_FX / "ciq_synth.xls"), "xls")
    check("xls/xlrd: both tabs read + 'Net Debt' cell extracted",
          [t[0] for t in xls] == ["Income Statement", "Balance Sheet"] and any("Net Debt" in c for c in _cells(xls)),
          str([t[0] for t in xls]))
    # OOXML via openpyxl
    xlsx = ep.read_workbook(str(_FX / "synth.xlsx"), "xlsx")
    check("xlsx/openpyxl: 'Widget' + 'Alpha' cells extracted",
          any("Widget" in c for c in _cells(xlsx)) and any("Alpha" in c for c in _cells(xlsx)))
    # text-layer PDF via pdftotext, falling back to pypdf — SKIP only when neither reader is installed;
    # if a reader IS present it must extract the text (a present-but-broken reader FAILS, never skips).
    if _pdf_reader_available():
        pdf_txt, pdf_err = ep._read_pdf_text(str(_FX / "textlayer.pdf"))
        check("pdf: 'Total Revenue 42' text-layer extracted", "Total Revenue 42" in pdf_txt, f"err={pdf_err!r}")
    else:
        skip("pdf: text-layer extracted", "no PDF reader (pdftotext/pypdf) installed")
    # .rtf via macOS textutil — SKIP where textutil is absent (non-mac); assert where it exists
    if _rtf_reader_available():
        rtf_txt, rtf_err = ep._read_rtf(str(_FX / "transcript.rtf"))
        check("rtf: 'Earnings Call' text extracted", "Earnings Call" in rtf_txt, f"err={rtf_err!r}")
    else:
        skip("rtf: text extracted", "textutil not available (macOS-only reader)")


def test_machine_json_stdout_contract() -> None:
    """A noisy/corrupt-tolerant parser can never corrupt the CLI JSON protocol."""
    with tempfile.TemporaryDirectory() as root_td:
        root = Path(root_td)
        pool = root / "pool"
        out = root / "out"
        pool.mkdir()
        out.mkdir()

        # Appending one byte preserves this synthetic OLE2 workbook's readable
        # contents but makes xlrd print the same ``WARNING *** file size`` line
        # that the live KAR Capital IQ exports produced.  xlrd retains stdout
        # in default arguments, so a mere ``sys.stdout = sys.stderr`` does not
        # contain it; the CLI FD shield must.
        noisy = pool / "noisy.xls"
        noisy.write_bytes((_FX / "ciq_synth.xls").read_bytes() + b"!")
        script = _HERE / "extract_pool.py"

        readiness = subprocess.run(
            [sys.executable, str(script), "--readiness-json", str(pool), str(out)],
            capture_output=True, text=True, timeout=120,
        )
        try:
            readiness_payload = json.loads(readiness.stdout)
        except Exception as exc:
            readiness_payload = None
            readiness_error = f"{exc}: {readiness.stdout[:240]!r}"
        else:
            readiness_error = ""
        check("readiness CLI: noisy workbook still emits one valid JSON document",
              readiness.returncode == 0 and readiness_payload is not None,
              readiness_error or readiness.stderr[-500:])
        check("readiness CLI: parser warning is kept off stdout",
              "WARNING" not in readiness.stdout and readiness_payload.get("file_count") == 1,
              readiness.stdout[:240])

        listed = subprocess.run(
            [sys.executable, str(script), "--list-json", str(noisy)],
            capture_output=True, text=True, timeout=120,
        )
        try:
            listed_payload = json.loads(listed.stdout)
        except Exception as exc:
            listed_payload = None
            listed_error = f"{exc}: {listed.stdout[:240]!r}"
        else:
            listed_error = ""
        check("list CLI: noisy workbook still emits one valid JSON document",
              listed.returncode == 0 and listed_payload is not None,
              listed_error or listed.stderr[-500:])
        check("list CLI: parser warning is kept off stdout",
              "WARNING" not in listed.stdout and listed_payload.get("status") == "ok",
              listed.stdout[:240])

        # The deterministic facts/relationship readers call ciq.read_sheets
        # directly, outside the CLI descriptor shield.  This proves that reader
        # itself passes an explicit stderr logfile instead of inheriting xlrd's
        # import-time stdout default.
        ciq_direct = subprocess.run(
            [
                sys.executable, "-c",
                (
                    "import json,sys; "
                    f"sys.path.insert(0, {str(_HERE)!r}); "
                    "from pathlib import Path; "
                    "from ciq import read_sheets; "
                    "print(json.dumps(sorted(read_sheets(Path(sys.argv[1])))))"
                ),
                str(noisy),
            ],
            capture_output=True, text=True, timeout=120,
        )
        try:
            ciq_payload = json.loads(ciq_direct.stdout)
        except Exception as exc:
            ciq_payload = None
            ciq_error = f"{exc}: {ciq_direct.stdout[:240]!r}"
        else:
            ciq_error = ""
        check("CIQ reader: xlrd warning cannot use its default stdout logfile",
              ciq_direct.returncode == 0 and ciq_payload == ["Balance Sheet", "Income Statement"]
              and "WARNING" not in ciq_direct.stdout,
              ciq_error or ciq_direct.stderr[-500:])


def test_concurrent_shared_output() -> None:
    """Concurrent module gates publish one complete shared extraction cache."""
    with tempfile.TemporaryDirectory() as root_td:
        root = Path(root_td)
        pool = root / "data" / "SHARED"
        out = root / "analyses" / "SHARED_2099-01-01" / "_pool_extracts"
        pool.mkdir(parents=True)
        out.mkdir(parents=True)

        # Enough independent workbooks to keep both forced children alive long
        # enough to exercise the held lease.  The separate protocol test above
        # owns the noisy legacy-BIFF case; keeping these bytes clean makes a
        # concurrency failure's output readable.
        raw = (_FX / "ciq_synth.xls").read_bytes()
        for index in range(12):
            (pool / f"capital-iq-{index:02d}.xls").write_bytes(raw)

        # Seed a valid generation.  While the forced rebuilds run, an unlocked
        # reader must always see this full generation or a later full one.
        seed = ep.extract_pool(str(pool), str(out), force=True, vision=False)
        check("shared cache: seed manifest covers every workbook",
              seed.get("totals", {}).get("workbooks") == 12)

        command = [
            sys.executable, str(_HERE / "extract_pool.py"),
            "--readiness-json", str(pool), str(out), "--force",
        ]
        with ep._pool_output_lease(str(out)):
            children = [
                subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                for _ in range(2)
            ]
            time.sleep(0.4)
            check("shared cache: concurrent extractors wait behind the retained lease",
                  all(child.poll() is None for child in children),
                  str([child.poll() for child in children]))

        invalid_reads = []
        while any(child.poll() is None for child in children):
            try:
                json.loads((out / "manifest.json").read_text())
            except Exception as exc:
                invalid_reads.append(str(exc))
                break
            time.sleep(0.002)

        results = [child.communicate(timeout=120) for child in children]
        payloads = []
        for child, (stdout, stderr) in zip(children, results):
            try:
                payloads.append(json.loads(stdout))
            except Exception as exc:
                payloads.append({"parse_error": str(exc), "stdout": stdout[:240], "stderr": stderr[-500:]})

        final_manifest = json.loads((out / "manifest.json").read_text())
        extracts = [
            sheet["extract"]
            for source in final_manifest.get("sources", [])
            for sheet in source.get("sheets", [])
        ]
        pending = list(out.glob("*.pending")) + list(out.glob(".*.pending"))
        check("shared cache: both concurrent readiness calls return valid complete JSON",
              all(child.returncode == 0 for child in children)
              and all(payload.get("file_count") == 12 for payload in payloads),
              repr(payloads))
        check("shared cache: manifest is never observed truncated during replacement",
              not invalid_reads, repr(invalid_reads))
        check("shared cache: final manifest and every referenced extract are complete",
              final_manifest.get("totals", {}).get("workbooks") == 12
              and len(extracts) == 24
              and all((out / name).is_file() and (out / name).stat().st_size > 0 for name in extracts)
              and not pending,
              f"extracts={len(extracts)} pending={pending}")


def test_transactional_inventory_and_frozen_generation() -> None:
    """A generation is complete, immutable, retryable, and reusable without Drive."""
    import errno as _errno

    numeric_binding = {
        "binding_format": ep._GENERATION_BINDING_FORMAT,
        "entities": [{"score": 5.0, "tiny": 1e-7, "\ue000": "private", "😀": "face"}],
    }
    numeric_binding_json = ep._generation_binding_json(numeric_binding)
    check("generation binding: Python's exact float/exponent spelling is retained",
          '"score":5.0' in numeric_binding_json
          and '"tiny":1e-07' in numeric_binding_json,
          numeric_binding_json)
    check("generation binding: Unicode keys use Python code-point ordering",
          numeric_binding_json.index('"\ue000"') < numeric_binding_json.index('"😀"'),
          numeric_binding_json)
    check("generation binding: digest hashes the retained exact UTF-8 bytes",
          ep._generation_digest(numeric_binding)
          == ep._generation_digest_from_json(numeric_binding_json))

    with tempfile.TemporaryDirectory() as root_td:
        root = Path(root_td)
        pool = root / "data" / "TXN"
        out = root / "analyses" / "TXN_2099-01-01" / "_pool_extracts"
        pool.mkdir(parents=True)
        out.mkdir(parents=True)
        source = pool / "report.xls"
        note = pool / "note.txt"
        original = (_FX / "mislabeled.xls").read_text()
        source.write_text(original)
        note.write_text("Frozen plain-text evidence")
        old_note_ns = 1_577_836_800_000_000_000
        os.utime(note, ns=(old_note_ns, old_note_ns))

        engine_output = pool / "Memos 2026-08"
        nested_output = engine_output / "archive"
        nested_output.mkdir(parents=True)
        (engine_output / ".nostradamus_output").write_text("engine output")
        (nested_output / "nested-output.md").write_text("must never enter the pool")
        check("transaction: an output marker excludes its complete nested subtree",
              not any("nested-output.md" in path for path in ep._complete_pool_inventory(str(pool))))

        # A failed branch lookup is a technical error, never a zero-file pool.
        real_lstat = ep.os.lstat

        def failing_lstat(path, *args, **kwargs):
            if os.path.basename(os.fspath(path)) == source.name:
                raise OSError(_errno.EIO, "fixture traversal failure")
            return real_lstat(path, *args, **kwargs)

        ep.os.lstat = failing_lstat
        try:
            try:
                list(ep.iter_pool_files(str(pool)))
                traversal_result = "returned"
            except Exception as exc:  # noqa: BLE001
                traversal_result = type(exc)
        finally:
            ep.os.lstat = real_lstat
        check("transaction: incomplete traversal raises instead of reporting zero files",
              traversal_result is ep.PoolInventoryError, repr(traversal_result))
        check("transaction: traversal failure publishes no fake empty manifest",
              not (out / "manifest.json").exists())

        seed = ep.extract_pool(str(pool), str(out), force=True, vision=False)
        seed_manifest_bytes = (out / "manifest.json").read_bytes()
        seed_extract = next(row["extract"] for row in seed["sources"]
                            if row["file"] == source.name)
        seed_extract_bytes = (out / seed_extract).read_bytes()

        # Mutate at every final comparison. Both bounded transaction attempts
        # must abort, leaving the previously committed generation untouched.
        real_revalidate = ep._revalidate_pool_inventory
        mutation_calls = {"n": 0}

        def always_mutate(data_path, captured):
            mutation_calls["n"] += 1
            source.write_text(original.replace("Sniff Test Revenue", f"RACE-{mutation_calls['n']}"))
            return real_revalidate(data_path, captured)

        ep._revalidate_pool_inventory = always_mutate
        try:
            try:
                ep.extract_pool(str(pool), str(out), force=True, vision=False)
                mutation_result = "published"
            except Exception as exc:  # noqa: BLE001
                mutation_result = type(exc)
        finally:
            ep._revalidate_pool_inventory = real_revalidate
        check("transaction: a pool that never settles fails after bounded retry",
              mutation_result is ep.PoolChangedDuringExtraction, repr(mutation_result))
        check("transaction: failed retry leaves old manifest and extract byte-identical",
              (out / "manifest.json").read_bytes() == seed_manifest_bytes
              and (out / seed_extract).read_bytes() == seed_extract_bytes)
        check("transaction: failed retry leaves no private build directory",
              not list(out.glob(".extract-build-*")), repr(list(out.iterdir())))

        # A single mutation is retried as one whole snapshot. The successful
        # manifest must reference a different immutable generation while the
        # old manifest's referenced bytes remain readable and unchanged.
        source.write_text(original)
        mutation_calls["n"] = 0

        def mutate_once(data_path, captured):
            mutation_calls["n"] += 1
            if mutation_calls["n"] == 1:
                source.write_text(original.replace("Sniff Test Revenue", "SETTLED NEW REVENUE"))
            return real_revalidate(data_path, captured)

        ep._revalidate_pool_inventory = mutate_once
        try:
            settled = ep.extract_pool(str(pool), str(out), force=True, vision=False)
        finally:
            ep._revalidate_pool_inventory = real_revalidate
        settled_extract = next(row["extract"] for row in settled["sources"]
                               if row["file"] == source.name)
        check("transaction: one mutation retries and publishes only the settled snapshot",
              mutation_calls["n"] == 2
              and "SETTLED NEW REVENUE" in (out / settled_extract).read_text(),
              f"calls={mutation_calls['n']} extract={settled_extract}")
        check("transaction: old and new manifests reference separate immutable extract bytes",
              settled_extract != seed_extract
              and (out / seed_extract).read_bytes() == seed_extract_bytes)

        digest = settled["generation"]["digest"]
        generation_manifest = out / ep._GENERATION_DIR_NAME / digest / "manifest.json"
        check("transaction: readiness receipt has an immutable generation manifest",
              len(digest) == 64 and generation_manifest.is_file())
        generation_payload = json.loads(generation_manifest.read_text())
        raw_prefix = generation_payload["generation"]["raw_prefix"]
        raw_note_rel = f"{raw_prefix}/note.txt"
        raw_note = generation_manifest.parent / raw_note_rel
        source_references = [
            reference
            for row in generation_payload["sources"]
            for reference in (
                [row.get("extract")]
                + [sheet.get("extract") for sheet in row.get("sheets", [])]
            )
            if reference is not None
        ]
        check("transaction: exact raw inputs are retained and digest-bound in generation v2",
              generation_payload["generation"]["schema_version"] == "pool-generation/v2"
              and raw_note.read_bytes() == note.read_bytes()
              and generation_payload["generation"]["artifacts"][raw_note_rel]
                  == generation_payload["generation"]["inputs"]["note.txt"])
        check("transaction: raw snapshot preserves the source mtime used for readiness age",
              raw_note.stat().st_mtime_ns == old_note_ns,
              f"snapshot={raw_note.stat().st_mtime_ns} source={old_note_ns}")
        retained_binding = generation_payload["generation"].get("binding_json")
        check("transaction: receipt retains the exact Python binding bytes it hashes",
              isinstance(retained_binding, str)
              and ep._generation_digest_from_json(retained_binding) == digest
              and json.loads(retained_binding).get("binding_format")
                  == ep._GENERATION_BINDING_FORMAT,
              repr(retained_binding))
        check("transaction: every source extract names one exact bound generation",
              source_references
              and all(ref.startswith(f"{ep._GENERATION_DIR_NAME}/{digest}/")
                      for ref in source_references), repr(source_references))
        generation_stat = generation_manifest.stat()
        deterministic = ep.extract_pool(
            str(pool), str(out), force=True, vision=False, ocr_budget_s=0,
        )
        check("transaction: published generation files and directories are OS read-only",
              os.name == "nt" or (
                  generation_manifest.stat().st_mode & 0o222 == 0
                  and generation_manifest.parent.stat().st_mode & 0o222 == 0
                  and raw_note.stat().st_mode & 0o222 == 0
              ))
        check("transaction: forced deterministic rebuild verifies and reuses sealed bytes",
              deterministic["generation"]["digest"] == digest
              and generation_manifest.stat().st_ino == generation_stat.st_ino
              and generation_manifest.stat().st_mtime_ns == generation_stat.st_mtime_ns)

        # First-generation v2 receipts did not retain binding_json.  They must
        # be treated as stale and rebuilt into the new content address, not
        # accepted or collide with the new immutable directory.
        legacy_binding = json.loads(retained_binding)
        legacy_binding.pop("binding_format")
        legacy_binding_json = ep._generation_binding_json(legacy_binding)
        legacy_digest = ep._generation_digest_from_json(legacy_binding_json)
        legacy_dir = out / ep._GENERATION_DIR_NAME / legacy_digest
        shutil.copytree(generation_manifest.parent, legacy_dir)
        for member in legacy_dir.rglob("*"):
            member.chmod(0o755 if member.is_dir() else 0o644)
        legacy_dir.chmod(0o755)
        legacy_manifest = json.loads(generation_manifest.read_text())
        legacy_manifest["generation"]["digest"] = legacy_digest
        legacy_manifest["generation"].pop("binding_json", None)
        for row in legacy_manifest["sources"]:
            owners = [row, *(row.get("sheets") or [])]
            for owner in owners:
                reference = owner.get("extract")
                if isinstance(reference, str):
                    owner["extract"] = reference.replace(digest, legacy_digest, 1)
        ep._atomic_json(str(legacy_dir / "manifest.json"), legacy_manifest)
        ep._seal_generation_tree(str(legacy_dir))
        ep._atomic_json(str(out / "manifest.json"), legacy_manifest)
        future_cache_time = max(time.time(), Path(ep.__file__).stat().st_mtime) + 2
        os.utime(out / "manifest.json", (future_cache_time, future_cache_time))
        rebuilt_legacy = ep.extract_pool(
            str(pool), str(out), vision=False, ocr_budget_s=0,
        )
        check("transaction: legacy v2 without exact binding bytes rebuilds automatically",
              rebuilt_legacy["generation"]["digest"] == digest
              and isinstance(rebuilt_legacy["generation"].get("binding_json"), str),
              repr(rebuilt_legacy.get("generation")))

        # Once the supervisor binds the receipt, even a changed live Drive pool
        # and an enumerator that would explode cannot affect child extraction.
        source.write_text("LIVE DRIVE CHANGED AFTER ADMISSION")
        frozen_env = {
            ep.FROZEN_POOL_DATA_PATH_ENV: str(pool),
            ep.FROZEN_POOL_OUT_DIR_ENV: str(out),
            ep.FROZEN_POOL_BINDING_OUT_DIR_ENV: str(out),
            ep.FROZEN_POOL_GENERATION_ENV: digest,
        }
        prior_env = {name: os.environ.get(name) for name in frozen_env}
        os.environ.update(frozen_env)
        real_inventory = ep._complete_pool_inventory
        ep._complete_pool_inventory = lambda _path: (_ for _ in ()).throw(
            AssertionError("frozen reuse touched live Drive")
        )
        frozen_corpus = root / "frozen-corpus.txt"
        try:
            reused = ep.extract_pool(
                str(pool), str(out), corpus_path=str(frozen_corpus), vision=False,
            )
            frozen_readiness = ep.readiness_summary(str(pool), str(out))
        finally:
            ep._complete_pool_inventory = real_inventory
            for name, value in prior_env.items():
                if value is None:
                    os.environ.pop(name, None)
                else:
                    os.environ[name] = value
        check("frozen reuse: exact admitted generation is returned without reading Drive",
              reused["generation"]["digest"] == digest
              and frozen_readiness.get("generation_digest") == digest)
        check("frozen reuse: post-admission Drive changes cannot enter the reused corpus",
              "SETTLED NEW REVENUE" in frozen_corpus.read_text()
              and "LIVE DRIVE CHANGED" not in frozen_corpus.read_text())

        # Frozen reuse is a receipt, not a cache hint.  Every malformed,
        # mismatched, or corrupted binding must stop before the live pool can
        # be enumerated; silently rebuilding would let different children in
        # one admitted chain observe different data.
        frozen_names = (
            ep.FROZEN_POOL_DATA_PATH_ENV,
            ep.FROZEN_POOL_OUT_DIR_ENV,
            ep.FROZEN_POOL_BINDING_OUT_DIR_ENV,
            ep.FROZEN_POOL_GENERATION_ENV,
        )

        def frozen_attempt(bindings, *, requested_pool=pool, requested_out=out, force=False):
            saved = {name: os.environ.get(name) for name in frozen_names}
            for name in frozen_names:
                os.environ.pop(name, None)
            os.environ.update(bindings)
            original_inventory = ep._complete_pool_inventory
            ep._complete_pool_inventory = lambda _path: (_ for _ in ()).throw(
                AssertionError("failed frozen reuse fell back to live Drive")
            )
            try:
                try:
                    ep.extract_pool(
                        str(requested_pool), str(requested_out),
                        force=force, vision=False,
                    )
                    return "reused"
                except Exception as exc:  # noqa: BLE001
                    return type(exc)
            finally:
                ep._complete_pool_inventory = original_inventory
                for name, value in saved.items():
                    if value is None:
                        os.environ.pop(name, None)
                    else:
                        os.environ[name] = value

        partial_result = frozen_attempt({
            ep.FROZEN_POOL_DATA_PATH_ENV: str(pool),
        })
        bad_digest_result = frozen_attempt({
            ep.FROZEN_POOL_DATA_PATH_ENV: str(pool),
            ep.FROZEN_POOL_OUT_DIR_ENV: str(out),
            ep.FROZEN_POOL_BINDING_OUT_DIR_ENV: str(out),
            ep.FROZEN_POOL_GENERATION_ENV: "0" * 64,
        })
        wrong_path_result = frozen_attempt(
            frozen_env, requested_out=out / "different-run",
        )
        forced_result = frozen_attempt(frozen_env, force=True)
        wrong_logical_out_result = frozen_attempt({
            **frozen_env,
            ep.FROZEN_POOL_BINDING_OUT_DIR_ENV: str(out / "wrong-logical-binding"),
        })
        check("frozen reuse: partial, unknown, mismatched, and forced bindings fail closed",
              all(result is ep.FrozenPoolGenerationError for result in (
                  partial_result, bad_digest_result, wrong_path_result, forced_result,
                  wrong_logical_out_result,
              )),
              repr((partial_result, bad_digest_result, wrong_path_result, forced_result,
                    wrong_logical_out_result)))

        isolated_out = root / "isolated-capability" / "pool"
        isolated_generation = isolated_out / ep._GENERATION_DIR_NAME / digest
        isolated_generation.parent.mkdir(parents=True)
        shutil.copytree(generation_manifest.parent, isolated_generation, copy_function=shutil.copy2)
        relocated_result = frozen_attempt({
            ep.FROZEN_POOL_DATA_PATH_ENV: str(pool),
            ep.FROZEN_POOL_OUT_DIR_ENV: str(isolated_out),
            ep.FROZEN_POOL_BINDING_OUT_DIR_ENV: str(out),
            ep.FROZEN_POOL_GENERATION_ENV: digest,
        }, requested_out=isolated_out)
        check("frozen reuse: isolated physical capability retains the original logical binding",
              relocated_result == "reused", repr(relocated_result))

        generation_manifest_bytes = generation_manifest.read_bytes()
        entity_tamper = json.loads(generation_manifest_bytes)
        entity_tamper["entities"] = [{"file": "fake", "entity": "Wrong Company Limited"}]
        if os.name != "nt":
            generation_manifest.chmod(0o644)
        generation_manifest.write_text(json.dumps(entity_tamper))
        if os.name != "nt":
            generation_manifest.chmod(0o444)
        entity_tamper_result = frozen_attempt(frozen_env)
        if os.name != "nt":
            generation_manifest.chmod(0o644)
        generation_manifest.write_bytes(generation_manifest_bytes)
        if os.name != "nt":
            generation_manifest.chmod(0o444)
        check("frozen reuse: canonical entities are part of the generation digest",
              entity_tamper_result is ep.FrozenPoolGenerationError,
              repr(entity_tamper_result))

        reference_tamper = json.loads(generation_manifest_bytes)
        referenced = next(row for row in reference_tamper["sources"] if row.get("extract"))
        referenced["extract"] = f"{ep._GENERATION_DIR_NAME}/{'0' * 64}/outside.txt"
        if os.name != "nt":
            generation_manifest.chmod(0o644)
        generation_manifest.write_text(json.dumps(reference_tamper))
        if os.name != "nt":
            generation_manifest.chmod(0o444)
        reference_tamper_result = frozen_attempt(frozen_env)
        if os.name != "nt":
            generation_manifest.chmod(0o644)
        generation_manifest.write_bytes(generation_manifest_bytes)
        if os.name != "nt":
            generation_manifest.chmod(0o444)
        check("frozen reuse: extract references cannot escape the bound digest or artifact set",
              reference_tamper_result is ep.FrozenPoolGenerationError,
              repr(reference_tamper_result))

        artifact_rel = next(iter(generation_payload["generation"]["artifacts"]))
        artifact_path = generation_manifest.parent / artifact_rel
        artifact_bytes = artifact_path.read_bytes()
        if os.name != "nt":
            artifact_path.chmod(0o644)
        artifact_path.write_bytes(artifact_bytes + b"\nCORRUPTED")
        try:
            corrupt_result = frozen_attempt(frozen_env)
        finally:
            artifact_path.write_bytes(artifact_bytes)
            if os.name != "nt":
                artifact_path.chmod(0o444)
        check("frozen reuse: a changed immutable artifact fails closed without live fallback",
              corrupt_result is ep.FrozenPoolGenerationError, repr(corrupt_result))

        outside = root / "outside-raw.txt"
        outside.write_bytes(raw_note.read_bytes())
        raw_note_bytes = raw_note.read_bytes()
        if os.name != "nt":
            raw_note.parent.chmod(0o755)
        raw_note.unlink()
        raw_note.symlink_to(outside)
        try:
            symlink_result = frozen_attempt(frozen_env)
        finally:
            raw_note.unlink()
            raw_note.write_bytes(raw_note_bytes)
            if os.name != "nt":
                raw_note.chmod(0o444)
                raw_note.parent.chmod(0o555)
        check("frozen reuse: a symlinked raw member fails closed even with matching bytes",
              symlink_result is ep.FrozenPoolGenerationError, repr(symlink_result))

        # A legacy flat/root-only cache must be upgraded, and a later root-only
        # status/entity edit must never become readiness truth.
        legacy = json.loads((out / "manifest.json").read_text())
        legacy.pop("generation", None)
        legacy.pop("offline_extraction_complete", None)
        (out / "manifest.json").write_text(json.dumps(legacy))
        future = time.time() + 2
        os.utime(out / "manifest.json", (future, future))
        upgraded = ep.extract_pool(
            str(pool), str(out), vision=False, ocr_budget_s=0,
        )
        check("transaction: a timestamp-fresh legacy manifest is rebuilt as generation v2",
              upgraded.get("generation", {}).get("schema_version") == "pool-generation/v2"
              and upgraded.get("offline_extraction_complete") is True)

        trusted_usable = sum(
            row.get("status") in ep.USABLE_STATUSES for row in upgraded["sources"]
        )
        tampered_root = json.loads((out / "manifest.json").read_text())
        tampered_root["entities"] = [{"file": "fake", "entity": "Wrong Company Limited"}]
        tampered_root["sources"][0]["status"] = "fail"
        (out / "manifest.json").write_text(json.dumps(tampered_root))
        os.utime(out / "manifest.json", (future + 1, future + 1))
        trusted_summary = ep.readiness_summary(str(pool), str(out))
        check("transaction: root-only status/entity tamper cannot influence readiness",
              trusted_summary["usable_count"] == trusted_usable
              and trusted_summary["entities"] == upgraded["entities"],
              repr(trusted_summary))
        ep._atomic_json(str(out / "manifest.json"), upgraded)

        # The immutable generation may finish just before a process crash, but
        # the public root pointer is the commit marker and must remain old.
        old_root_bytes = (out / "manifest.json").read_bytes()
        note.write_text("new bytes whose publication crashes")
        real_atomic_json = ep._atomic_json
        pointer_prerequisites = []

        def crash_before_root_pointer(path, payload):
            if os.path.abspath(path) == os.path.abspath(out / "manifest.json"):
                generation_dir = (
                    out / ep._GENERATION_DIR_NAME / payload["generation"]["digest"]
                )
                projections_match = (
                    (out / "manifest.md").read_text() == ep._manifest_md(payload)
                    and all(
                        not (generation_dir / name).is_file()
                        or ((out / name).read_bytes() == (generation_dir / name).read_bytes())
                        for name in ("ciq_facts.json", "relationships.json")
                    )
                )
                pointer_prerequisites.append(projections_match)
                raise RuntimeError("fixture crash before root pointer")
            return real_atomic_json(path, payload)

        ep._atomic_json = crash_before_root_pointer
        try:
            try:
                ep.extract_pool(
                    str(pool), str(out), force=True, vision=False, ocr_budget_s=0,
                )
                crash_result = "published"
            except Exception as exc:  # noqa: BLE001
                crash_result = type(exc)
        finally:
            ep._atomic_json = real_atomic_json
        check("transaction: crash before root pointer preserves the prior committed manifest",
              crash_result is RuntimeError
              and (out / "manifest.json").read_bytes() == old_root_bytes,
              repr(crash_result))
        check("transaction: root manifest is the last public publish step",
              pointer_prerequisites == [True], repr(pointer_prerequisites))


def test_output_lease_is_bounded_and_cancellable() -> None:
    """A live lock holder cannot wedge later extraction forever."""
    with tempfile.TemporaryDirectory() as out:
        with ep._pool_output_lease(out):
            started = time.monotonic()
            try:
                with ep._pool_output_lease(out, timeout_s=0.08):
                    timeout_result = "acquired"
            except Exception as exc:  # noqa: BLE001
                timeout_result = type(exc)
            elapsed = time.monotonic() - started
            check("output lease: contention times out within a bounded interval",
                  timeout_result is TimeoutError and elapsed < 0.75,
                  f"result={timeout_result!r} elapsed={elapsed:.3f}")

            try:
                with ep._pool_output_lease(out, timeout_s=1, cancelled=lambda: True):
                    cancel_result = "acquired"
            except Exception as exc:  # noqa: BLE001
                cancel_result = type(exc)
            check("output lease: caller cancellation aborts the wait immediately",
                  cancel_result is InterruptedError, repr(cancel_result))


def test_provenance_is_parsed_from_the_captured_snapshot() -> None:
    """A Drive swap before capture cannot pair new evidence with old metadata."""
    with tempfile.TemporaryDirectory() as root_td:
        root = Path(root_td)
        pool = root / "data" / "SNAPPROV"
        out = root / "out"
        external = pool / "external" / "vendor"
        external.mkdir(parents=True)
        out.mkdir()
        document = external / "channel-note.txt"
        sidecar = external / "channel-note.txt.source.json"
        document.write_text("OLD EVIDENCE")
        sidecar.write_text(json.dumps({
            "provider": "Old Provider",
            "source_type": "external_other",
            "tier": 9,
        }))

        real_capture = ep._capture_pool_snapshot
        captures = {"n": 0}

        def replace_before_capture(*args, **kwargs):
            captures["n"] += 1
            if captures["n"] == 1:
                # This is the precise historical window: provenance had
                # already been read, but the input snapshot had not.
                document.write_text("NEW EVIDENCE")
                sidecar.write_text(json.dumps({
                    "provider": "New Provider",
                    "source_type": "external_other",
                    "tier": 9,
                }))
            return real_capture(*args, **kwargs)

        ep._capture_pool_snapshot = replace_before_capture
        corpus = root / "corpus.txt"
        try:
            manifest = ep.extract_pool(
                str(pool), str(out), force=True, corpus_path=str(corpus),
                vision=False, ocr_budget_s=0,
            )
        finally:
            ep._capture_pool_snapshot = real_capture
        row = next(item for item in manifest["sources"]
                   if item["file"] == "channel-note.txt")
        check("snapshot provenance: payload and sidecar come from the same captured generation",
              captures["n"] == 1
              and row.get("provenance", {}).get("provider") == "New Provider"
              and "NEW EVIDENCE" in corpus.read_text()
              and "OLD EVIDENCE" not in corpus.read_text(),
              f"captures={captures['n']} row={row}")


def test_readiness_replaces_partial_ocr_before_freezing() -> None:
    """A Node/env deadline can never become a frozen child generation."""
    with tempfile.TemporaryDirectory() as root_td:
        root = Path(root_td)
        pool = root / "data" / "LOCALREAD"
        out = root / "out"
        pool.mkdir(parents=True)
        out.mkdir()
        (pool / "scan.png").write_bytes(b"synthetic image fixture")
        observed_deadlines = []
        real_reader = ep._read_image_file

        def fake_local_reader(_path):
            observed_deadlines.append(ep._ocr_deadline)
            if ep._ocr_deadline is not None:
                return "", None, "image — visual read deferred (pre-flight time budget)"
            return "COMPLETE LOCAL OCR", "OCR'd image", None

        ep._read_image_file = fake_local_reader
        try:
            partial = ep.extract_pool(
                str(pool), str(out), force=True, vision=False, ocr_budget_s=1,
            )
            summary = ep.readiness_summary(str(pool), str(out))
            complete = json.loads((out / "manifest.json").read_text())
        finally:
            ep._read_image_file = real_reader
        check("readiness OCR: a bounded partial generation is never reused for admission",
              partial.get("offline_extraction_complete") is False
              and complete.get("offline_extraction_complete") is True
              and partial["generation"]["digest"] != complete["generation"]["digest"]
              and observed_deadlines[0] is not None
              and observed_deadlines[-1] is None,
              repr(observed_deadlines))
        check("readiness OCR: complete provider-neutral local result is frozen and usable",
              summary["usable_count"] == 1
              and summary["generation_digest"] == complete["generation"]["digest"]
              and complete.get("vision_mode") is False,
              repr(summary))


def _synthetic_pdf(path, pages, *, password=None):
    """Tiny native / truly blank / image / vector pages; no rendering dependency."""
    from pypdf import PdfWriter
    from pypdf.generic import DictionaryObject, NameObject, NumberObject, DecodedStreamObject
    writer = PdfWriter()
    font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                             NameObject("/Subtype"): NameObject("/Type1"),
                             NameObject("/BaseFont"): NameObject("/Helvetica")})
    for kind, value in pages:
        page = writer.add_blank_page(width=200, height=200)
        if kind == "blank":
            continue
        stream = DecodedStreamObject()
        if kind == "text":
            page[NameObject("/Resources")] = DictionaryObject({
                NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})})
            stream.set_data(f"BT /F1 10 Tf 10 100 Td ({value}) Tj ET".encode())
        elif kind == "image":
            image = DecodedStreamObject()
            image.set_data(b"\x00")
            image.update({NameObject("/Type"): NameObject("/XObject"),
                          NameObject("/Subtype"): NameObject("/Image"),
                          NameObject("/Width"): NumberObject(1), NameObject("/Height"): NumberObject(1),
                          NameObject("/ColorSpace"): NameObject("/DeviceGray"),
                          NameObject("/BitsPerComponent"): NumberObject(8)})
            page[NameObject("/Resources")] = DictionaryObject({
                NameObject("/XObject"): DictionaryObject({NameObject("/Im0"): writer._add_object(image)})})
            stream.set_data(b"q 100 0 0 100 0 0 cm /Im0 Do Q")
        else:
            stream.set_data(b"0 0 100 100 re f")
        page[NameObject("/Contents")] = writer._add_object(stream)
    if password is not None:
        writer.encrypt(password, owner_password="fixture-owner", algorithm="AES-256-R5")
    with open(path, "wb") as handle:
        writer.write(handle)


def test_pdf_aes_coverage() -> None:
    scratch = _HERE.parents[1] / ".cache" / "extract-pdf-tests"
    scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as td:
        path = Path(td) / "issuer.pdf"
        _synthetic_pdf(path, [("text", "PUBLIC-FILING"), ("blank", "")], password="")
        actual = ep._inspect_pdf_pages(str(path))
        check("public AES PDF: physical coverage and text survive encryption",
              actual["page_count"] == 2 and not actual["error"] and "PUBLIC-FILING" in actual["text"], repr(actual))
        _synthetic_pdf(path, [("text", "PRIVATE")], password="fixture-password")
        blocked = ep._inspect_pdf_pages(str(path))
        check("password-required AES PDF: remains unavailable without a password",
              blocked["page_count"] is None and bool(blocked["error"]) and not blocked["text"], repr(blocked))
        with patch("pypdf.PdfWriter.encrypt", side_effect=ImportError("no AES backend")):
            before = ep._cache_guard_snapshot(td, td, {})
        after = ep._cache_guard_snapshot(td, td, {})
        check("repairing AES support invalidates cached evidence with the same pypdf version",
              before["reader_state"]["pypdf"] == after["reader_state"]["pypdf"] and
              not before["reader_state"]["pypdf_aes"] and after["reader_state"]["pypdf_aes"])


def test_pdf_physical_page_coverage() -> None:
    """A mixed PDF's readable text is diagnostic, never corpus/readiness evidence."""
    scratch = _HERE.parents[1] / ".cache" / "extract-pdf-tests"
    scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as td, patch.object(ep, "_OCR_ENABLED", False):
        root = Path(td); pool = root / "data" / "PDFTEST"; pool.mkdir(parents=True)
        out = root / "out"; corpus = root / "corpus.txt"
        _synthetic_pdf(pool / "native.pdf", [("text", "NATIVE-CONTROL-OK"), ("blank", "")])
        _synthetic_pdf(pool / "mixed.pdf", [("text", "PARTIAL-PDF-DIAGNOSTIC"),
                                             ("image", ""), ("blank", ""), ("vector", "")])
        with patch.object(ep, "_read_scanned_pdf", side_effect=AssertionError("mixed PDF must not spend")):
            partial, err, _ = ep._read_pdf(str(pool / "mixed.pdf"))
            head, head_err, _ = ep._read_pdf(str(pool / "mixed.pdf"), max_pages=1)
        check("PDF coverage: mixed raster/vector pages are named physically",
              "PARTIAL-PDF-DIAGNOSTIC" in partial and "physical pages 2, 4" in (err or ""), repr(err))
        check("PDF coverage: bounded header sniff stays usable and visual-free",
              "PARTIAL-PDF-DIAGNOSTIC" in head and head_err is None, repr(head_err))
        with patch.object(ep.subprocess, "run", side_effect=FileNotFoundError("no Poppler")):
            fallback, fallback_err = ep._read_pdf_text(str(pool / "mixed.pdf"))
        check("PDF coverage: pure-Python fallback carries the same incomplete-page error",
              "PARTIAL-PDF-DIAGNOSTIC" in fallback and "physical pages 2, 4" in (fallback_err or ""))
        manifest = ep.extract_pool(str(pool), str(out), force=True, corpus_path=str(corpus), vision=False)
        by = {row["file"]: row for row in manifest["sources"]}
        failed = by["mixed.pdf"]
        diagnostic = out / failed["extract"]
        check("PDF coverage: native + intentional blank accepted; mixed is fail + bound diagnostic",
              by["native.pdf"]["status"] == "ok" and failed["status"] == "fail"
              and "PARTIAL-PDF-DIAGNOSTIC" in diagnostic.read_text()
              and diagnostic.relative_to(out / ep._GENERATION_DIR_NAME / manifest["generation"]["digest"]).as_posix()
                  in manifest["generation"]["artifacts"], repr(by))
        check("PDF coverage: corpus excludes diagnostic partial text",
              "NATIVE-CONTROL-OK" in corpus.read_text() and "PARTIAL-PDF-DIAGNOSTIC" not in corpus.read_text())
        check("PDF coverage: Markdown shows the exact error alongside the diagnostic reference",
              "physical pages 2, 4" in (out / "manifest.md").read_text()
              and "diagnostic only" in (out / "manifest.md").read_text())
        summary = ep.readiness_summary(str(pool), str(out))
        check("PDF coverage: readiness excludes partial PDF and surfaces exact pages",
              summary["usable_count"] == 1 and any("physical pages 2, 4" in issue.get("evidence", "")
                                                         for issue in summary["issues"]), repr(summary))
        # Inspection availability and page-level exceptions fail closed even with Poppler text.
        poppler = subprocess.CompletedProcess([], 0, "NATIVE-CONTROL-OK\f", "")
        with patch.dict(sys.modules, {"pypdf": None}), patch.object(ep.subprocess, "run", return_value=poppler):
            unread, unavailable, _ = ep._read_pdf(str(pool / "native.pdf"))
        check("PDF coverage: unavailable inspection retains diagnostic but never reports success",
              bool(unread) and "inspection unavailable/failed" in (unavailable or ""), repr(unavailable))
        with patch("pypdf.PdfReader", return_value=type("ZeroPages", (), {"pages": []})()), \
                patch.object(ep.subprocess, "run", return_value=poppler):
            unread, zero_pages, _ = ep._read_pdf(str(pool / "native.pdf"))
        check("PDF coverage: zero physical pages cannot certify nonempty fallback text",
              bool(unread) and "no verifiable physical pages" in (zero_pages or ""), repr(zero_pages))
        with patch("pypdf.PdfReader", return_value=type("ZeroPages", (), {"pages": []})()), \
                patch.object(ep, "_OCR_ENABLED", True), \
                patch.object(ep, "_render_pdf_pages", side_effect=AssertionError("invalid PDF must not render")):
            _, _, invalid_scan = ep._read_scanned_pdf(str(pool / "native.pdf"))
        check("PDF coverage: invalid physical count is inspection failure, not a blank scan",
              "no verifiable physical pages" in (invalid_scan or "") and "blank" not in invalid_scan,
              repr(invalid_scan))
        from pypdf import PageObject
        if shutil.which("pdftotext"):
            for decoder in (lambda *_args, **_kwargs: "", lambda *_args, **_kwargs: (_ for _ in ()).throw(ValueError("semantic decoder"))):
                with patch.object(PageObject, "extract_text", decoder):
                    primary, primary_err, _ = ep._read_pdf(str(_FX / "textlayer.pdf"))
                check("PDF coverage: verified primary page survives secondary empty/error decoder",
                      "Total Revenue 42" in primary and primary_err is None, repr(primary_err))
            with patch.object(PageObject, "extract_text", side_effect=ValueError("semantic decoder")):
                certified = ep.extract_pool(str(pool), str(root / "primary-out"), force=True, vision=False)
                # Mixed pages still fail, while the native + real blank control remains usable.
                native_row = next(row for row in certified["sources"] if row["file"] == "native.pdf")
                native_only = root / "native-only"; native_only.mkdir()
                (native_only / "native.pdf").write_bytes((pool / "native.pdf").read_bytes())
                native_out = root / "native-certified"
                native_manifest = ep.extract_pool(str(native_only), str(native_out), force=True, vision=False)
                reused = ep._reuse_frozen_generation(str(native_only), str(native_out), native_manifest["generation"]["digest"])
            check("PDF coverage: primary decoder coverage survives full admission and bound reuse",
                  native_row["status"] == "ok" and reused["sources"][0]["status"] == "ok")
        with patch.object(PageObject, "extract_text", side_effect=ValueError("bad page")), \
                patch.object(ep.subprocess, "run", return_value=poppler):
            _, page_err, _ = ep._read_pdf(str(pool / "native.pdf"))
        check("PDF coverage: per-page extraction failures are not swallowed",
              "failed on physical pages 1" in (page_err or ""), repr(page_err))


def test_pdf_visual_completeness() -> None:
    """All visual calls are mocked; capped/partial/cache text cannot become complete."""
    scratch = _HERE.parents[1] / ".cache" / "extract-pdf-tests"
    scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as td:
        root = Path(td); source = root / "scan.pdf"
        _synthetic_pdf(source, [("image", ""), ("blank", ""), ("vector", "")])
        cache = root / "cache"; cache.mkdir()
        def rendered(_path, directory):
            paths = []
            for number in (1, 2, 3):
                png = Path(directory) / f"pg-{number}.png"; png.write_bytes(b"fixture")
                paths.append(str(png))
            return paths
        with patch.object(ep, "_OCR_ENABLED", True), patch.object(ep, "_vision_on", False), \
                patch.object(ep, "_ocr_deadline", None), patch.object(ep, "_OCR_CACHE_DIR", str(cache)), \
                patch.object(ep.shutil, "which", return_value="mock-tool"), \
                patch.object(ep, "_render_pdf_pages", side_effect=rendered) as render, \
                patch.object(ep, "_tesseract_pngs", return_value=("COMPLETE LOCAL OCR", [])) as ocr:
            with patch.object(ep, "_OCR_MAX_PAGES", 2):
                _, _, cap_err = ep._read_scanned_pdf(str(source))
            check("PDF visuals: page cap names omitted physical page before any OCR",
                  "physical pages 3" in (cap_err or "") and not render.called and not ocr.called, repr(cap_err))
            with patch.object(ep, "_render_pdf_pages", return_value=[str(root / "pg-1.png")]):
                _, _, omitted_err = ep._read_scanned_pdf(str(source))
            check("PDF visuals: incomplete rasterisation cannot be accepted",
                  "physical pages 3" in (omitted_err or "") and not ocr.called, repr(omitted_err))
            def partial_ocr(paths):
                return "PARTIAL OCR DIAGNOSTIC", [paths[-1]]
            with patch.object(ep, "_tesseract_pngs", side_effect=partial_ocr):
                partial, _, partial_err = ep._read_scanned_pdf(str(source))
            check("PDF visuals: partial OCR is diagnostic with exact failed physical page",
                  partial == "PARTIAL OCR DIAGNOSTIC" and "physical pages 3" in (partial_err or "")
                  and not list(cache.glob("*.txt")), repr(partial_err))
            both_pool = root / "data" / "PARTIALS"; both_pool.mkdir(parents=True)
            (both_pool / "scan.pdf").write_bytes(source.read_bytes())
            def partial_vision(paths, _label=""):
                failure = RuntimeError("vision batch truncated")
                failure.partial_text = "RETAIN VISION PARTIAL"
                failure.unread_paths = paths[-1:]
                raise failure
            both_out = root / "partial-out"; both_corpus = root / "partial-corpus.txt"
            with patch.object(ep, "_vision_configured", return_value=True), \
                    patch.object(ep, "_vision_transcribe", side_effect=partial_vision), \
                    patch.object(ep, "_tesseract_pngs", side_effect=partial_ocr):
                both = ep.extract_pool(str(both_pool), str(both_out), force=True, vision=False, corpus_path=str(both_corpus))
            both_row = both["sources"][0]
            both_text = (both_out / both_row["extract"]).read_text()
            check("PDF visuals: failed vision + failed OCR retain both labelled diagnostic sections",
                  both_row["status"] == "fail" and "RETAIN VISION PARTIAL" in both_text
                  and "PARTIAL OCR DIAGNOSTIC" in both_text and both_text.count("DIAGNOSTIC ONLY") == 2
                  and "vision batch truncated" in both_row["error"] and "physical pages 3" in both_row["error"]
                  and not both_corpus.read_text() and not list(cache.glob("*.txt")), repr(both_row))
            text, note, complete_err = ep._read_scanned_pdf(str(source))
            check("PDF visuals: complete per-page local OCR accounts for intentional blank",
                  text == "COMPLETE LOCAL OCR" and complete_err is None and "every nonblank" in note
                  and len(ocr.call_args.args[0]) == 2)
            saved = Path(ep._read_cache_path(str(source), "tesseract"))
            saved.with_name(saved.name + ".coverage.json").unlink()
            ocr.reset_mock(); render.reset_mock()
            legacy, _, legacy_err = ep._read_scanned_pdf(str(source))
            check("PDF visuals: legacy cache is diagnostic without implicit retry",
                  legacy == text and "no valid page-coverage proof" in (legacy_err or "")
                  and not ocr.called and not render.called, repr(legacy_err))
            with patch.object(ep, "_vision_configured", return_value=True), \
                    patch.object(ep, "_vision_transcribe", side_effect=AssertionError("legacy cache must not repay")):
                alternate, _, alternate_err = ep._read_scanned_pdf(str(source))
            check("PDF visuals: provider upgrade cannot silently repay an unproved existing cache",
                  alternate == text and "no valid page-coverage proof" in (alternate_err or ""))
            ep._write_pdf_visual_cache(str(saved), str(source), text, ep._inspect_pdf_pages(str(source)), "tesseract")
            for preferred_vision in (True, False):
                alternate_tag = "tesseract" if preferred_vision else f"claude:{ep._VISION_MODEL}"
                alternate_dir = root / f"alternate-{preferred_vision}"
                alternate_dir.mkdir()
                with patch.object(ep, "_OCR_CACHE_DIR", str(alternate_dir)), \
                        patch.object(ep, "_vision_configured", return_value=preferred_vision), \
                        patch.object(ep, "_vision_transcribe") as vision:
                    alternate_path = ep._read_cache_path(str(source), alternate_tag)
                    ep._write_pdf_visual_cache(alternate_path, str(source), text,
                                               ep._inspect_pdf_pages(str(source)), alternate_tag)
                    ocr.reset_mock(); render.reset_mock()
                    alternate_text, alternate_note, alternate_error = ep._read_scanned_pdf(str(source))
                check(f"PDF visuals: proved alternate {alternate_tag} cache reuses without any reader call",
                      alternate_text == text and alternate_error is None and "cached" in (alternate_note or "")
                      and not vision.called and not ocr.called and not render.called,
                      repr((alternate_text, alternate_note, alternate_error)))
            scan_pool = root / "data" / "SCAN"; scan_pool.mkdir(parents=True)
            (scan_pool / "scan.pdf").write_bytes(source.read_bytes())
            scan_out = root / "out"
            certified = ep.extract_pool(str(scan_pool), str(scan_out), force=True, vision=False)
            with patch.object(ep, "_read_scanned_pdf", side_effect=AssertionError("frozen reuse must not OCR")), \
                    patch.object(ep, "_complete_pool_inventory", side_effect=AssertionError("must not read live pool")):
                reused = ep._reuse_frozen_generation(str(scan_pool), str(scan_out), certified["generation"]["digest"])
            check("PDF visuals: complete coverage proof is digest-bound and reusable without OCR/live pool",
                  reused["sources"][0]["status"] == "ok"
                  and reused["sources"][0]["pdf_page_coverage"]["required_pages"] == [1, 3])
        with patch.object(ep.subprocess, "run", side_effect=[
                subprocess.CompletedProcess([], 0, "FIRST PAGE", ""),
                subprocess.TimeoutExpired("tesseract", 1)]):
            partial, missing = ep._tesseract_pngs(["pg-1.png", "pg-3.png"])
        check("PDF visuals: local per-file timeout cannot silently return partial success",
              partial == "FIRST PAGE" and missing == ["pg-3.png"], repr(missing))
        # Preserve the existing batches; prove submitted inputs and reject a truncated batch.
        images = []
        for number in (1, 3, 4):
            image = root / f"pg-{number}.png"; image.write_bytes(b"fixture"); images.append(str(image))
        class Response:
            def __init__(self, text, stop="end_turn"):
                self.payload = {"stop_reason": stop, "content": [{"type": "text", "text": text}]}
            def __enter__(self):
                return self
            def __exit__(self, *_args):
                pass
            def read(self):
                return json.dumps(self.payload).encode()
        with patch.object(ep, "_anthropic_key", return_value="offline-fixture"), \
                patch.object(ep, "_VISION_BATCH_PAGES", 2):
            with patch.object(ep.urllib.request, "urlopen", side_effect=[Response("batch1"), Response("batch2")]) as provider:
                vision_text = ep._vision_transcribe(images)
            submitted = [json.loads(call.args[0].data) for call in provider.call_args_list]
            check("PDF visuals: existing batching submits every nonblank physical page without extra calls",
                  provider.call_count == 2 and vision_text == "batch1\n\nbatch2"
                  and sum(sum(block.get("type") == "image" for block in body["messages"][0]["content"])
                          for body in submitted) == 3)
            truncated = None
            with patch.object(ep.urllib.request, "urlopen", side_effect=[Response("batch1"), Response("cut", "max_tokens")]):
                try:
                    ep._vision_transcribe(images)
                except RuntimeError as exc:
                    truncated = exc
            check("PDF visuals: truncated batch fails and preserves partial transcription diagnostically",
                  truncated is not None and truncated.partial_text == "batch1\n\ncut"
                  and truncated.unread_paths == images[2:])
            with patch.object(ep.urllib.request, "urlopen") as provider:
                try:
                    ep._vision_transcribe([str(root / "absent.png")])
                    unreadable_failed = False
                except RuntimeError:
                    unreadable_failed = True
            check("PDF visuals: unreadable image cannot be silently skipped or sent",
                  unreadable_failed and not provider.called)


def test_pdf_old_generation_coverage() -> None:
    """Guard upgrade rebuilds live verdicts, retaining old generation bytes unchanged."""
    scratch = _HERE.parents[1] / ".cache" / "extract-pdf-tests"
    scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as td, patch.object(ep, "_OCR_ENABLED", False):
        root = Path(td); pool = root / "data" / "PDFOLD"; pool.mkdir(parents=True); out = root / "out"
        source = pool / "mixed.pdf"
        _synthetic_pdf(source, [("text", "OLD PARTIAL TEXT"), ("image", "")])
        with patch.object(ep, "_CACHE_GUARD_VERSION", 3), \
                patch.object(ep, "_read_pdf", return_value=("OLD PARTIAL TEXT", None, None)):
            old = ep.extract_pool(str(pool), str(out), force=True, vision=False)
        old_dir = out / ep._GENERATION_DIR_NAME / old["generation"]["digest"]
        before = {path.relative_to(old_dir).as_posix(): path.read_bytes() for path in old_dir.rglob("*") if path.is_file()}
        fresh = ep.extract_pool(str(pool), str(out), vision=False)
        check("PDF cache: guard revision rebuilds old partial success as failed new generation",
              fresh["sources"][0]["status"] == "fail" and fresh["generation"]["digest"] != old["generation"]["digest"])
        frozen_error = ""
        try:
            ep._reuse_frozen_generation(str(pool), str(out), old["generation"]["digest"])
        except ep.FrozenPoolGenerationError as exc:
            frozen_error = str(exc)
        check("PDF cache: old frozen success refuses unverified coverage without rewriting",
              "frozen PDF page coverage unverified" in frozen_error and "physical pages 2" in frozen_error,
              frozen_error)
        check("PDF cache: prior immutable generation remains byte-for-byte unchanged",
              before == {path.relative_to(old_dir).as_posix(): path.read_bytes() for path in old_dir.rglob("*") if path.is_file()})
        native_pool = root / "data" / "NATIVE"; native_pool.mkdir()
        _synthetic_pdf(native_pool / "native.pdf", [("text", "OLD NATIVE TEXT"), ("blank", "")])
        native_out = root / "native-out"
        with patch.object(ep, "_pdf_visual_cache_proof", return_value=None):
            native = ep.extract_pool(str(native_pool), str(native_out), force=True, vision=False)
        with patch.object(ep, "_complete_pool_inventory", side_effect=AssertionError("must not read live pool")):
            native_reused = ep._reuse_frozen_generation(str(native_pool), str(native_out), native["generation"]["digest"])
        check("PDF cache: old native + intentional blank can be revalidated from bound raw and extract",
              native_reused["sources"][0]["status"] == "ok")


def test_numeric_reading_advisories() -> None:
    """Warnings expose uncertain readings without editing or rejecting a source."""
    text = "Amounts in millions\n\fProfit 2.345.67\nOther income 89.10\n"
    reading = ep._numeric_reading_check(text)
    warning = reading["warnings"][0]
    check("number reading: literal LF and exact Unicode columns locate the untouched token",
          len(reading["warnings"]) == 1 and warning["line"] == 2
          and text.split("\n")[warning["line"] - 1][warning["column_start"] - 1:warning["column_end"] - 1]
              == warning["token"] == "2.345.67"
          and "page" not in warning and "replacement" not in warning)
    for control in ("Revenue EUR 1.234,56", "Revenue INR 1,23,456.78", "Revenue 1.234.567",
                    "Revenue 1,234,567.89", "Profit software version 1.234.56",
                    "Final Order dated 15.05.2026 with service tax demand INR 15.38",
                    "Financial statement dated 15.05.26", "MIME-Version: 1.0\nV6.00.3790.4133"):
        check(f"number reading: valid grouping/date/version preserved: {control}",
              not ep._numeric_reading_check(control)["warnings"])
    check("number reading: an unlabeled dotted token alone is not a monetary claim",
          not ep._numeric_reading_check("Identifier 2.345.67")["warnings"])

    scratch = _HERE.parents[1] / ".cache" / "extract-numeric-tests"
    scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as td:
        root = Path(td); pool = root / "data" / "NUMERIC"; pool.mkdir(parents=True)
        out = root / "out"; corpus = root / "corpus.txt"
        source = pool / "money.txt"; source.write_text(text)
        manifest = ep.extract_pool(str(pool), str(out), force=True, corpus_path=str(corpus), vision=False)
        row = manifest["sources"][0]; canonical = out / row["extract"]
        check("number reading: advisory remains usable and exact original bytes are retained",
              row["status"] == "in-place" and manifest["totals"]["failures"] == 0
              and canonical.read_bytes() == source.read_bytes()
              and row["numeric_reading_check"] == reading)
        md = (out / "manifest.md").read_text(); body = corpus.read_text()
        check("number reading: original-source advice reaches manifest and corpus, separately from raw text",
              all("EXTRACTOR ANNOTATION" in output and "2.345.67" in output
                  and "canonical LF line 2, columns" in output and "verify the original source" in output
                  and "money.txt" in output for output in (md, body)) and text in body)
        summary = ep.readiness_summary(str(pool), str(out))
        issues = [issue for issue in summary["issues"] if issue["code"] == "ambiguous_monetary_token"]
        check("number reading: readiness degrades the affected amount, never marks the source unreadable",
              summary["usable_count"] == 1 and len(issues) == 1 and issues[0]["severity"] == "degrade"
              and "columns" in issues[0]["evidence"] and "original source" in issues[0]["message"])
        # Every tab gets the same shared check; no workbook/provider-specific rule.
        tab = root / "tab.txt"; tab.write_text(text)
        book = {"file": "book.xlsx", "status": "ok", "sheets": [{"extract": "tab.txt"}]}
        ep._annotate_numeric_readings([book], str(root), str(pool))
        check("number reading: workbook tab owns its own bound check and annotation locator",
              book["sheets"][0]["numeric_reading_check"] == reading
              and "tab.txt" in ep._numeric_reading_annotations(book)[0])


def test_numeric_reading_generation_upgrade() -> None:
    """New authorized generations gain checks; an old frozen run never changes."""
    scratch = _HERE.parents[1] / ".cache" / "extract-numeric-tests"
    scratch.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=scratch) as td:
        root = Path(td); pool = root / "data" / "OLDNUMERIC"; pool.mkdir(parents=True); out = root / "out"
        (pool / "report.txt").write_text("Profit 2.345.67\n")
        with patch.object(ep, "_CACHE_GUARD_VERSION", 4), patch.object(ep, "_annotate_numeric_readings"):
            old = ep.extract_pool(str(pool), str(out), force=True, vision=False)
        old_dir = out / ep._GENERATION_DIR_NAME / old["generation"]["digest"]
        before = {p.relative_to(old_dir).as_posix(): p.read_bytes() for p in old_dir.rglob("*") if p.is_file()}
        current = ep.extract_pool(str(pool), str(out), vision=False)
        check("number reading: live cache version builds a distinct checked generation",
              current["cache_guard"]["version"] == 5
              and current["generation"]["digest"] != old["generation"]["digest"]
              and current["sources"][0]["numeric_reading_check"]["warnings"])
        frozen_corpus = root / "old-corpus.txt"
        with patch.object(ep, "_complete_pool_inventory", side_effect=AssertionError("no live pool")), \
                patch.object(ep, "_annotate_numeric_readings", side_effect=AssertionError("no frozen rewrite")):
            reused = ep._reuse_frozen_generation(str(pool), str(out), old["generation"]["digest"],
                                                corpus_path=str(frozen_corpus))
            with patch.object(ep, "extract_pool", return_value=reused):
                summary = ep.readiness_summary(str(pool), str(out))
        check("number reading: missing historical check is explicitly unchecked, never claimed clean",
              "numeric_reading_check" not in reused["sources"][0]
              and any(issue["code"] == "numeric_reading_unchecked" for issue in summary["issues"]))
        check("number reading: frozen generation and corpus stay byte-identical after upgrade",
              before == {p.relative_to(old_dir).as_posix(): p.read_bytes() for p in old_dir.rglob("*") if p.is_file()}
              and frozen_corpus.read_bytes() == before["corpus.txt"])


def test_durable_relationship_artifact() -> None:
    """The chain graph must cross the git/deployment boundary, not live only in ignored cache."""
    with tempfile.TemporaryDirectory() as root_td:
        root = Path(root_td)
        pool = root / "data" / "ANCHOR"
        out = root / "analyses" / "ANCHOR_2099-01-01" / "_pool_extracts"
        pool.mkdir(parents=True)
        out.mkdir(parents=True)
        ep._write_relationships(str(pool), str(out))
        cache = out / "relationships.json"
        durable = out.parent / "relationships.json"
        check("relationships: ignored cache sidecar still written", cache.is_file())
        check("relationships: committed run-root artifact is written", durable.is_file())
        check("relationships: cache and durable artifact are byte-identical",
              cache.read_bytes() == durable.read_bytes())

        durable.unlink()
        ep._ensure_durable_relationships(str(pool), str(out))
        check("relationships: a fresh cache hit republishes a missing durable artifact",
              durable.is_file() and durable.read_bytes() == cache.read_bytes())

        durable.write_text('{"schema_version":"stale"}\n')
        ep._ensure_durable_relationships(str(pool), str(out))
        check("relationships: a cache hit repairs a divergent durable artifact",
              durable.read_bytes() == cache.read_bytes())


# formats read with pure-Python, no external tool — MUST never fail on any platform
_ALWAYS = {"ciq_synth.xls", "synth.xlsx", "note.txt", "mislabeled.xls"}
# formats whose reader is platform/tool-specific — a 'fail' here is a missing tool, recorded as a skip
_PLATFORM = {"textlayer.pdf", "transcript.rtf"}


def test_pipeline() -> None:
    # a platform file is exempt ONLY when its reader is genuinely absent — a present-but-broken pdf/rtf
    # reader must FAIL the pipeline check, never be waved through as a skip (keyed on availability, not on
    # the 'fail' status, which cannot tell 'tool missing' from 'tool present but produced nothing').
    reader_present = {"textlayer.pdf": _pdf_reader_available(), "transcript.rtf": _rtf_reader_available()}
    with tempfile.TemporaryDirectory() as td:
        corpus = Path(td) / "corpus.txt"
        manifest = ep.extract_pool(str(_FX), td, corpus_path=str(corpus), vision=False)
        by = {s["file"]: s for s in manifest["sources"]}
        for f in _ALWAYS | _PLATFORM:
            s = by.get(f, {})
            usable = s.get("status") in ("ok", "in-place")
            if f in _PLATFORM and not reader_present[f]:
                skip(f"pipeline: {f} usable", "reader tool not installed")
            else:
                check(f"pipeline: {f} status ok/in-place", usable, str(s))
        # the pure-Python formats must contribute ZERO extraction failures on every platform
        pure_fail = [by[f] for f in _ALWAYS if by.get(f, {}).get("status") == "fail"]
        check("pipeline: pure-Python formats (xls/xlsx/txt/html) never fail", not pure_fail, str(pure_fail))
        # content-over-extension, end to end: the HTML-as-.xls cell value must reach a written extract
        blob = "".join(p.read_text(errors="ignore") for p in Path(td).rglob("*") if p.is_file())
        check("pipeline: HTML-as-.xls value reaches the corpus (sniff beats extension)",
              "Sniff Test Revenue" in blob)
        corpus_text = corpus.read_text()
        check("pipeline: manifest-approved workbook sheets and original text reach the corpus",
              "Net Debt" in corpus_text and "watch the covenant headroom" in corpus_text, corpus_text[-800:])
        check("pipeline: unchanged guarded extracts are cache-eligible",
              ep.is_fresh(td, str(_FX), str(_HERE / "extract_pool.py")) is not None)
        html_extract = next(s["extract"] for s in manifest["sources"] if s["file"] == "mislabeled.xls")
        if os.name != "nt":
            (Path(td) / html_extract).chmod(0o644)
        (Path(td) / html_extract).write_text("What I Learned This Week — stale derived output")
        check("pipeline: tampered/stale derived text invalidates the cached manifest",
              ep.is_fresh(td, str(_FX), str(_HERE / "extract_pool.py")) is None)


def test_pool_path_boundary() -> None:
    """A configured root symlink is valid; no descendant link/special file is evidence."""
    import os

    with tempfile.TemporaryDirectory() as td, tempfile.TemporaryDirectory() as out_td:
        base = Path(td)
        real_pool = base / "real-pool"
        real_pool.mkdir()
        alias_pool = base / "pool-alias"
        alias_pool.symlink_to(real_pool, target_is_directory=True)
        (real_pool / "safe.txt").write_text("safe pool evidence")
        outside_file = base / "outside-secret.txt"
        outside_file.write_text("OUTSIDE-CANARY-MUST-NOT-ENTER")
        outside_dir = base / "outside-dir"
        outside_dir.mkdir()
        (outside_dir / "nested.txt").write_text("OUTSIDE-NESTED-CANARY")
        (real_pool / "leak.txt").symlink_to(outside_file)
        (real_pool / "linked-dir").symlink_to(outside_dir, target_is_directory=True)
        fifo = real_pool / "blocking.fifo"
        if hasattr(os, "mkfifo"):
            os.mkfifo(fifo)

        corpus = Path(out_td) / "corpus.txt"
        manifest = ep.extract_pool(
            str(alias_pool), out_td, force=True, corpus_path=str(corpus), vision=False,
        )
        serialized = __import__("json").dumps(manifest) + corpus.read_text()
        check("pool boundary: configured root symlink remains supported",
              any(row.get("file") == "safe.txt" and row.get("status") == "in-place"
                  for row in manifest["sources"]), str(manifest["sources"]))
        check("pool boundary: descendant file/directory symlinks and special files are not ingested",
              "OUTSIDE-CANARY-MUST-NOT-ENTER" not in serialized
              and "OUTSIDE-NESTED-CANARY" not in serialized
              and not any(row.get("file") in {"leak.txt", "nested.txt", "blocking.fifo"}
                          for row in manifest["sources"]), serialized[-1000:])
        refused = False
        try:
            ep._read_pool_regular_bytes(str(alias_pool), "leak.txt")
        except ValueError:
            refused = True
        check("pool boundary: direct safe-reader use rejects a descendant symlink", refused)

        # A second hard-link name is a writable alias to the same inode. Even
        # when both names stay inside the pool, neither the pool reader nor the
        # canonical-pointer reader may return those bytes as settled evidence.
        hardlink_alias = real_pool / "safe-hardlink-alias.txt"
        os.link(real_pool / "safe.txt", hardlink_alias)
        pool_multilink_refused = canonical_multilink_refused = False
        try:
            ep._read_pool_regular_bytes(str(alias_pool), "safe.txt")
        except ValueError:
            pool_multilink_refused = True
        try:
            ep._read_regular_nofollow_bytes(str(real_pool / "safe.txt"))
        except ValueError:
            canonical_multilink_refused = True
        check("pool boundary: writable hard-link aliases are never accepted as settled evidence",
              pool_multilink_refused and canonical_multilink_refused)


def test_external_provenance() -> None:
    """External-data lane (frameworks/EXTERNAL_DATA.md): a `<doc>.source.json` sidecar is never a
    source row, its provenance rides on the document's row, nested files carry a pool-relative
    `path`, and the readiness entity gate ignores deliberately multi-company external docs."""
    import json as _json
    import os as _os

    with tempfile.TemporaryDirectory() as pool_td, tempfile.TemporaryDirectory() as out_td:
        pool = Path(pool_td)
        (pool / "note.txt").write_text("Amazon results commentary, top-level user note.")
        ext = pool / "external" / "yipitdata"
        ext.mkdir(parents=True)
        (ext / "panel.txt").write_text("Cloud panel: AWS growth estimate 29.3% with margin of error.")
        (ext / "panel.txt.source.json").write_text(_json.dumps({
            "provider": "YipitData", "source_type": "alt_data_panel", "tier": 5,
            "as_of": "2026-03-31", "tickers": ["AMZN", "MSFT", "GOOGL"]}))
        (ext / "note.txt").write_text("external doc sharing a basename with a top-level file")
        tegus = pool / "external" / "tegus"
        tegus.mkdir(parents=True)
        (tegus / "call.txt").write_text("direct drop with NO sidecar — path-derived provenance")

        manifest = ep.extract_pool(str(pool), out_td, vision=False)
        files = [s["file"] for s in manifest["sources"]]
        check("external: sidecar is not a source row", "panel.txt.source.json" not in files, str(files))
        panel = next((s for s in manifest["sources"] if s["file"] == "panel.txt"), {})
        check("external: doc flagged external", panel.get("external") is True, str(panel))
        check("external: provenance attached from sidecar",
              (panel.get("provenance") or {}).get("provider") == "YipitData", str(panel))
        check("external: nested path recorded",
              panel.get("path") == "external/yipitdata/panel.txt", str(panel))
        nested_note = [s for s in manifest["sources"] if s["file"] == "note.txt"]
        check("external: duplicate basenames distinguishable via path",
              sorted(s.get("path", "") for s in nested_note) == ["", "external/yipitdata/note.txt"],
              str(nested_note))
        md = (Path(out_td) / "manifest.md").read_text()
        check("external: manifest.md carries the provenance summary",
              "external: YipitData · alt_data_panel · tier 5 · as-of 2026-03-31" in md, md[-500:])
        # a direct drop with no sidecar still gets path-derived provenance (provider = folder,
        # conservative tier 9) — never `unknown provider · unclassified` (PR #210 review)
        call = next((s for s in manifest["sources"] if s["file"] == "call.txt"), {})
        fallback = call.get("provenance") or {}
        check("external: sidecar-less drop gets path-derived provenance",
              fallback.get("provider") == "tegus" and fallback.get("tier") == 9
              and fallback.get("source_type") == "external_other", str(call))
        check("external: manifest.md shows the fallback provider/tier",
              "external: tegus · external_other · tier 9" in md, md[-500:])
        # sidecar edits invalidate the mtime freshness check (a provenance fix must rebuild)
        future = __import__("time").time() + 60
        _os.utime(str(ext / "panel.txt.source.json"), (future, future))
        check("external: sidecar edit breaks is_fresh (manifest rebuilds)",
              ep.is_fresh(out_td, str(pool), str(_HERE / "extract_pool.py")) is None)

    # entity gate: two same-name foreign-company files under external/ must NOT trip the
    # contamination blocker (multi-company external docs are normal)…
    with tempfile.TemporaryDirectory() as pool_td, tempfile.TemporaryDirectory() as out_td:
        pool = Path(pool_td)
        (pool / "Amazon com Inc Annual Report.txt").write_text("Amazon com Inc. filing text.")
        (pool / "Amazon com Inc Profile.txt").write_text("Amazon com Inc. profile text.")
        ext = pool / "external" / "somepanel"
        ext.mkdir(parents=True)
        (ext / "Microsoft Corporation Panel A.txt").write_text("Azure spend text")
        (ext / "Microsoft Corporation Panel B.txt").write_text("Azure token text")
        summary = ep.readiness_summary(str(pool), out_td)
        codes = [i["code"] for i in summary["issues"]]
        check("external: entity gate ignores external/ files", "entity_disagreement" not in codes, str(codes))
    # …while the SAME files at top level still do (the skip, not a broken gate, is what saved it)
    with tempfile.TemporaryDirectory() as pool_td, tempfile.TemporaryDirectory() as out_td:
        pool = Path(pool_td)
        (pool / "Amazon com Inc Annual Report.txt").write_text("Amazon com Inc. filing text.")
        (pool / "Amazon com Inc Profile.txt").write_text("Amazon com Inc. profile text.")
        (pool / "Microsoft Corporation Panel A.txt").write_text("Azure spend text")
        (pool / "Microsoft Corporation Panel B.txt").write_text("Azure token text")
        summary = ep.readiness_summary(str(pool), out_td)
        codes = [i["code"] for i in summary["issues"]]
        check("external: same foreign files at top level DO trip the gate",
              "entity_disagreement" in codes, str(codes))


def test_external_tier_ceiling() -> None:
    """§4/§5 masquerade guard (EXTERNAL_DATA.md §4): a sidecar can never fold in stamped at a tier MORE
    trusted than its source_type earns. An over-claim is clamped DOWN to the ceiling and flagged; a missing
    tier is derived from the source_type; a MORE conservative tier is left as-is."""
    import json as _json

    with tempfile.TemporaryDirectory() as pool_td, tempfile.TemporaryDirectory() as out_td:
        pool = Path(pool_td)
        ext = pool / "external" / "acme"
        ext.mkdir(parents=True)
        # a channel check (ceiling 9) that LIES it is tier 5 → must clamp to 9 + flag
        (ext / "liar.txt").write_text("a channel check masquerading as vendor-grade")
        (ext / "liar.txt.source.json").write_text(_json.dumps({
            "provider": "Acme", "source_type": "channel_check", "tier": 5, "as_of": "2026-07-01"}))
        # a broker note (ceiling 7) claiming tier 5 → clamp to 7 + flag
        (ext / "broker.txt").write_text("sell-side initiation")
        (ext / "broker.txt.source.json").write_text(_json.dumps({
            "provider": "BankCo", "source_type": "broker_research", "tier": 5}))
        # a legit alt-data panel at its ceiling (5) → unchanged, no flag
        (ext / "panel.txt").write_text("licensed panel estimate")
        (ext / "panel.txt.source.json").write_text(_json.dumps({
            "provider": "Yip", "source_type": "alt_data_panel", "tier": 5}))
        # an expert call with NO tier → derived from the source_type (9)
        (ext / "call.txt").write_text("expert network call")
        (ext / "call.txt.source.json").write_text(_json.dumps({
            "provider": "GLG", "source_type": "expert_call"}))
        # an alt-data panel voluntarily MORE conservative (9) → left as-is (conservative is always allowed)
        (ext / "cons.txt").write_text("panel cited conservatively")
        (ext / "cons.txt.source.json").write_text(_json.dumps({
            "provider": "Yip", "source_type": "alt_data_panel", "tier": 9}))
        # an OFF-LIST source_type (not in the trust table) claiming tier 1 → must FAIL CLOSED: clamp to the
        # conservative external_other ceiling (9) + flag. An unclassified sidecar can't buy a filing-grade tier.
        (ext / "scrape.txt").write_text("a web scrape with a made-up source_type")
        (ext / "scrape.txt.source.json").write_text(_json.dumps({
            "provider": "Reddit", "source_type": "social_scrape", "tier": 1}))
        # a sidecar with NO source_type at all, claiming tier 1 → same fail-closed clamp to 9 + flag.
        (ext / "notype.txt").write_text("sidecar missing its source_type")
        (ext / "notype.txt.source.json").write_text(_json.dumps({
            "provider": "Mystery", "tier": 1}))
        # a FLOAT over-claim (3.0) on a panel (ceiling 5) → floats are numeric tiers: clamp to 5 + flag.
        (ext / "flt.txt").write_text("panel with a float tier")
        (ext / "flt.txt.source.json").write_text(_json.dumps({
            "provider": "Yip", "source_type": "alt_data_panel", "tier": 3.0}))
        # a peer_transcript (a competitor's own call, ceiling 6) declaring tier 6 → accepted, no flag.
        (ext / "peer.txt").write_text("competitor earnings call transcript")
        (ext / "peer.txt.source.json").write_text(_json.dumps({
            "provider": "CapitalIQ", "source_type": "peer_transcript", "tier": 6}))
        # a peer_transcript over-claiming tier 5 (more trusted than a transcript earns) → clamp to 6 + flag.
        (ext / "peerlie.txt").write_text("competitor call mislabelled as vendor-grade")
        (ext / "peerlie.txt.source.json").write_text(_json.dumps({
            "provider": "CapitalIQ", "source_type": "peer_transcript", "tier": 5}))

        manifest = ep.extract_pool(str(pool), out_td, vision=False)
        prov = {s["file"]: (s.get("provenance") or {}) for s in manifest["sources"] if s.get("external")}

        liar = prov.get("liar.txt", {})
        check("tier-ceiling: channel_check over-claim clamped 5→9 + flagged",
              liar.get("tier") == 9 and (liar.get("tier_corrected") or {}).get("declared") == 5, str(liar))
        broker = prov.get("broker.txt", {})
        check("tier-ceiling: broker_research over-claim clamped 5→7",
              broker.get("tier") == 7 and "tier_corrected" in broker, str(broker))
        check("tier-ceiling: legit alt_data_panel tier 5 unchanged (no flag)",
              prov.get("panel.txt", {}).get("tier") == 5 and "tier_corrected" not in prov.get("panel.txt", {}),
              str(prov.get("panel.txt")))
        check("tier-ceiling: missing tier derived from source_type (expert_call → 9)",
              prov.get("call.txt", {}).get("tier") == 9, str(prov.get("call.txt")))
        check("tier-ceiling: a MORE conservative tier is left as-is (panel voluntarily tier 9)",
              prov.get("cons.txt", {}).get("tier") == 9 and "tier_corrected" not in prov.get("cons.txt", {}),
              str(prov.get("cons.txt")))
        scrape = prov.get("scrape.txt", {})
        check("tier-ceiling: off-list source_type fails closed (tier 1 → 9 + flag)",
              scrape.get("tier") == 9 and (scrape.get("tier_corrected") or {}).get("declared") == 1, str(scrape))
        notype = prov.get("notype.txt", {})
        check("tier-ceiling: sidecar with no source_type fails closed (tier 1 → 9 + flag)",
              notype.get("tier") == 9 and "tier_corrected" in notype, str(notype))
        flt = prov.get("flt.txt", {})
        check("tier-ceiling: float over-claim clamped (3.0 → 5 + flag)",
              flt.get("tier") == 5 and "tier_corrected" in flt, str(flt))
        peer = prov.get("peer.txt", {})
        check("tier-ceiling: peer_transcript at its ceiling (6) unchanged (no flag)",
              peer.get("tier") == 6 and "tier_corrected" not in peer, str(peer))
        peerlie = prov.get("peerlie.txt", {})
        check("tier-ceiling: peer_transcript over-claim clamped 5→6 + flagged",
              peerlie.get("tier") == 6 and (peerlie.get("tier_corrected") or {}).get("declared") == 5, str(peerlie))
        md = (Path(out_td) / "manifest.md").read_text()
        check("tier-ceiling: manifest.md flags the over-claim", "⚠ tier corrected" in md, md[-800:])


def test_malformed_sidecar() -> None:
    """A `<doc>.source.json` sidecar that is NOT a JSON object — a bare array/scalar, or a dict whose
    `tier_corrected` field is itself not an object — must never crash the fold. A non-object sidecar
    degrades to path-derived provenance (exactly like no sidecar at all); a non-object `tier_corrected`
    is ignored, not rendered. A hand-edited or auto-connector-written sidecar is precisely the untrusted
    input EXTERNAL_DATA.md §4 guards against, so it must fail CLOSED (path-derived / ignored), never raise."""
    import json as _json

    with tempfile.TemporaryDirectory() as pool_td, tempfile.TemporaryDirectory() as out_td:
        pool = Path(pool_td)
        ext = pool / "external" / "acme"
        ext.mkdir(parents=True)
        # sidecar is a valid-JSON ARRAY, not an object → the loader stored it verbatim and the fold called
        # .get() on a list → AttributeError, crashing the whole pool extract. Must degrade to path-derived.
        (ext / "arr.txt").write_text("doc whose sidecar is a bare JSON array")
        (ext / "arr.txt.source.json").write_text(_json.dumps(["not", "an", "object"]))
        # sidecar is a valid object but pre-declares tier_corrected as a STRING (not a dict) → the manifest
        # summary called tc.get('declared') on a str → AttributeError. Must be ignored, not rendered.
        (ext / "badtc.txt").write_text("doc whose sidecar pre-declares a non-object tier_corrected")
        (ext / "badtc.txt.source.json").write_text(_json.dumps({
            "provider": "Acme", "source_type": "alt_data_panel", "tier": 5, "tier_corrected": "boom"}))

        manifest = ep.extract_pool(str(pool), out_td, vision=False)  # must NOT raise
        prov = {s["file"]: (s.get("provenance") or {}) for s in manifest["sources"] if s.get("external")}

        arr = prov.get("arr.txt", {})
        check("malformed-sidecar: non-object sidecar degrades to path-derived (provider=folder, tier 9)",
              arr.get("provider") == "acme" and arr.get("tier") == 9
              and arr.get("source_type") == "external_other", str(arr))
        badtc = prov.get("badtc.txt", {})
        check("malformed-sidecar: object sidecar with non-dict tier_corrected still folds (tier 5 kept)",
              badtc.get("tier") == 5, str(badtc))
        md = (Path(out_td) / "manifest.md").read_text()  # building the summary must not raise
        check("malformed-sidecar: manifest.md renders, non-object tier_corrected not shown as a flag",
              "boom" not in md, md[-400:])


def test_wiltw_gold_runtime_exclusion() -> None:
    """Golden boundary: WILTW is a methodology source, never GOLD runtime evidence.

    Exercise all deterministic identities: the shipped filename family, the
    expanded title in renamed content and post-OCR image text, and the explicit
    sidecar marker.  A normal lawfully-provenanced research report (including a
    scanned image) in the same folder must remain usable, proving this is not a
    blanket broker/research-report or visual-source ban.
    """
    import base64 as _base64
    import json as _json

    with tempfile.TemporaryDirectory() as root_td, tempfile.TemporaryDirectory() as out_td:
        gold = Path(root_td) / "data" / "GOLD"
        ext = gold / "external" / "weeklydesk"
        ext.mkdir(parents=True)

        named = ext / "WILTW_2026-07-30 (1).pdf"
        named.write_text("FORBIDDEN_NAMED_GOLD_ASSERTION=5597")
        (ext / f"{named.name}.source.json").write_text(_json.dumps({
            "provider": "Weekly Desk", "source_type": "broker_research", "tier": 7,
            "origin": named.name,
        }))

        renamed = ext / "renamed-metals-note.txt"
        renamed.write_text("What I Learned This Week\nFORBIDDEN_RENAMED_GOLD_ASSERTION=4192")

        marked = ext / "methods-only-input.txt"
        marked.write_text("FORBIDDEN_MARKED_GOLD_ASSERTION=1405")
        (ext / f"{marked.name}.source.json").write_text(_json.dumps({
            "provider": "Research Methods", "source_type": "external_other", "tier": 9,
            "methodology_only": True,
        }))

        # A real PNG path has no text for the bounded pre-sniff.  Stub only the
        # fragile OCR engine's deterministic return, so the test still drives
        # format sniffing and the complete standalone-image extraction branch.
        one_pixel_png = _base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk"
            "+A8AAQUBAScY42YAAAAASUVORK5CYII="
        )
        renamed_scan = ext / "renamed-metals-scan.png"
        renamed_scan.write_bytes(one_pixel_png)
        lawful_scan = ext / "lawful-market-scan.png"
        lawful_scan.write_bytes(one_pixel_png)
        for image_path in (renamed_scan, lawful_scan):
            (ext / f"{image_path.name}.source.json").write_text(_json.dumps({
                "provider": "Lawful Scanned Research", "source_type": "broker_research", "tier": 7,
                "as_of": "2026-07-30", "license": "subscriber-only",
            }))

        lawful = ext / "lawful-gold-research-report.txt"
        lawful.write_text("LAWFUL_GOLD_SOURCE=official-provider-observation")
        (ext / f"{lawful.name}.source.json").write_text(_json.dumps({
            "provider": "Lawful Research", "source_type": "broker_research", "tier": 7,
            "as_of": "2026-07-30", "license": "subscriber-only",
        }))

        corpus = Path(root_td) / "gold-corpus.txt"
        real_image_reader = ep._read_image_file

        def fixture_image_reader(path):
            if Path(path).name == renamed_scan.name:
                return ("What I Learned This Week\nFORBIDDEN_SCANNED_GOLD_ASSERTION=7000",
                        "OCR'd image (fixture)", None)
            if Path(path).name == lawful_scan.name:
                return ("LAWFUL_SCANNED_GOLD_SOURCE=primary-market-observation",
                        "OCR'd image (fixture)", None)
            return real_image_reader(path)
        ep._read_image_file = fixture_image_reader
        try:
            manifest = ep.extract_pool(
                str(gold), out_td, force=True, corpus_path=str(corpus), vision=False,
            )
        finally:
            ep._read_image_file = real_image_reader
        by = {source["file"]: source for source in manifest["sources"]}
        forbidden = [by[named.name], by[renamed.name], by[marked.name], by[renamed_scan.name]]
        check("WILTW filename, expanded title, post-OCR scan, and explicit marker all fail GOLD extraction",
              all(row.get("status") == "fail" and row.get("kind") == "methodology-only"
                  and ep.METHODOLOGY_ONLY_ERROR in row.get("error", "") for row in forbidden),
              str(forbidden))
        check("rejected WILTW rows expose no citable report provenance",
              all(row.get("provenance") == {"integrity_status": "failed", "usable": False}
                  for row in forbidden), str(forbidden))
        check("ordinary lawful GOLD research remains usable with its provenance",
              by[lawful.name].get("status") == "in-place"
              and (by[lawful.name].get("provenance") or {}).get("provider") == "Lawful Research",
              str(by[lawful.name]))
        check("ordinary lawful scanned GOLD research remains usable after the post-OCR gate",
              by[lawful_scan.name].get("status") == "ok"
              and (by[lawful_scan.name].get("provenance") or {}).get("provider") == "Lawful Scanned Research"
              and by[lawful_scan.name].get("extract"), str(by[lawful_scan.name]))
        check("post-OCR rejected scan writes no manifest-approved extract",
              not by[renamed_scan.name].get("extract"), str(by[renamed_scan.name]))
        corpus_text = corpus.read_text()
        check("GOLD corpus contains the lawful report but no WILTW/report-derived assertions",
              "LAWFUL_GOLD_SOURCE" in corpus_text
              and "LAWFUL_SCANNED_GOLD_SOURCE" in corpus_text
              and "FORBIDDEN_NAMED_GOLD_ASSERTION" not in corpus_text
              and "FORBIDDEN_RENAMED_GOLD_ASSERTION" not in corpus_text
              and "FORBIDDEN_MARKED_GOLD_ASSERTION" not in corpus_text
              and "FORBIDDEN_SCANNED_GOLD_ASSERTION" not in corpus_text,
              corpus_text)

    # A visual source can be unreadable at pre-flight and become identifiable
    # later when OCR/vision finishes.  Adding that full-text cache must break
    # manifest freshness and drive the post-reader quarantine on the next call.
    with tempfile.TemporaryDirectory() as root_td, tempfile.TemporaryDirectory() as out_td:
        gold = Path(root_td) / "data" / "GOLD"; gold.mkdir(parents=True)
        scan = gold / "renamed-weekly-scan.png"
        scan.write_bytes(_base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk"
            "+A8AAQUBAScY42YAAAAASUVORK5CYII="
        ))
        real_image_reader = ep._read_image_file
        ep._read_image_file = lambda _path: ("", None, "fixture OCR not ready")
        try:
            first = ep.extract_pool(str(gold), out_td, force=True, vision=False)
        finally:
            ep._read_image_file = real_image_reader
        check("visual cache: initially unreadable renamed scan is cached only as a failed source",
              first["sources"][0].get("status") == "fail", str(first["sources"]))
        cache_path = Path(ep._visual_cache_path(str(scan), "tesseract"))
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(
            "What I Learned This Week\nFORBIDDEN_LATE_OCR_GOLD_ASSERTION=8000",
        )
        check("visual cache: newly available OCR identity invalidates prior manifest freshness",
              ep.is_fresh(out_td, str(gold), str(_HERE / "extract_pool.py")) is None)
        rebuilt = ep.extract_pool(str(gold), out_td, vision=False)
        row = rebuilt["sources"][0]
        check("visual cache: rebuilt manifest quarantines late-discovered WILTW content",
              row.get("kind") == "methodology-only" and row.get("status") == "fail"
              and "FORBIDDEN_LATE_OCR_GOLD_ASSERTION" not in "".join(
                  p.read_text(errors="ignore") for p in Path(out_td).glob("*.txt")
              ), str(row))
        cache_path.unlink(missing_ok=True)


def test_connector_projection_integrity() -> None:
    """A canonical connector sidecar seals the projected JSON; partial/mismatched pairs are unusable."""
    import hashlib as _hashlib
    import json as _json
    import sys as _sys
    if ep.SCRIPTS_DIR not in _sys.path:
        _sys.path.insert(0, ep.SCRIPTS_DIR)
    from connector_contract import canonical_json_bytes as _connector_json_bytes

    with tempfile.TemporaryDirectory() as pool_td, tempfile.TemporaryDirectory() as out_td:
        ext = Path(pool_td) / "external" / "official"
        ext.mkdir(parents=True)
        payload = {"series": "sealed", "as_of": "2026-08-01", "value": 1.0}
        doc = ext / "sealed.json"
        canonical = _connector_json_bytes(payload)
        doc.write_bytes(canonical)
        sidecar = {"provider": "Official", "source_type": "official_data", "tier": 5,
                   "as_of": "2026-08-01", "content_sha256": "0" * 64}
        (ext / "sealed.json.source.json").write_text(_json.dumps(sidecar))
        bad = ep.extract_pool(pool_td, out_td, force=True, vision=False)
        row = next(s for s in bad["sources"] if s["file"] == "sealed.json")
        check("connector projection: mismatched payload/sidecar hash is rejected as bad extraction",
              row.get("status") == "fail" and "content_sha256 mismatch" in row.get("error", ""), str(row))

        sidecar["content_sha256"] = _hashlib.sha256(canonical).hexdigest()
        (ext / "sealed.json.source.json").write_text(_json.dumps(sidecar))
        good = ep.extract_pool(pool_td, out_td, force=True, vision=False)
        row = next(s for s in good["sources"] if s["file"] == "sealed.json")
        check("connector projection: matching canonical payload/sidecar pair is usable",
              row.get("status") == "in-place", str(row))


def test_routed_raw_hash_binding() -> None:
    """The inbox router's raw-byte hash is rechecked at consumption time."""
    import hashlib as _hashlib
    import json as _json

    with tempfile.TemporaryDirectory() as root_td, tempfile.TemporaryDirectory() as out_td:
        pool = Path(root_td) / "AAA"
        ext = pool / "external" / "vendor"
        ext.mkdir(parents=True)
        doc = ext / "routed-note.txt"
        original = b"lawful original channel-check bytes\n"
        doc.write_bytes(original)
        sidecar = {
            "provider": "Vendor", "source_type": "channel_check", "tier": 9,
            "as_of": "2026-08-01", "license": "user-supplied",
            "routed_by": "ingest_external.py", "sha256": _hashlib.sha256(original).hexdigest(),
        }
        (ext / "routed-note.txt.source.json").write_text(_json.dumps(sidecar))
        good = ep.extract_pool(str(pool), out_td, force=True, vision=False)
        good_row = next(row for row in good["sources"] if row["file"] == "routed-note.txt")
        doc.write_bytes(b"mutated after ingest\n")
        bad = ep.extract_pool(str(pool), out_td, force=True, vision=False)
        bad_row = next(row for row in bad["sources"] if row["file"] == "routed-note.txt")
        check("ordinary routed bytes are usable only while their ingest sha256 still matches",
              good_row.get("status") != "fail"
              and bad_row.get("status") == "fail"
              and "sha256 does not match" in bad_row.get("error", ""), str(bad_row))


def test_v2_projection_is_anchored_to_current() -> None:
    """A self-consistent sidecar cannot impersonate a different canonical current."""
    import json as _json
    import sys as _sys
    from datetime import datetime as _datetime, timezone as _timezone

    if str(_HERE) not in _sys.path:
        _sys.path.insert(0, str(_HERE))
    import run_connectors as _runner

    with tempfile.TemporaryDirectory() as root_td, tempfile.TemporaryDirectory() as out_td:
        root = Path(root_td); data = root / "data"; pool = data / "AAA"; pool.mkdir(parents=True)
        croot = root / ".claude" / "connectors"; cdir = croot / "anchored"; cdir.mkdir(parents=True)
        manifest = {
            "manifest_version": 2, "schema_version": 1, "id": "anchored",
            "dataset_id": "test.anchored", "series_id": "test.anchored", "series": "Anchored series",
            "satisfies": ["anchored"], "subjects": ["AAA"], "provider": "Official",
            "authority_class": "government_official", "provider_priority": 100,
            "acquisition": "official_api", "source_type": "official_data", "tier": 5,
            "license": "test", "licensing": {"access": "public", "use": "allowed",
                "redistribution": "allowed", "terms_url": "https://example.test/terms"},
            "host_allowlist": ["example.test"], "credential_env": [],
            "release": {"cadence": "daily", "timezone": "UTC", "expected_lag_days": 0,
                "grace_days": 10, "revision_policy": "revisable"},
            "entry": "fetch.py", "verify": "fetch.py --verify",
            "output_path": "data/<SUBJECT>/external/official/sealed_<as_of>.json",
            "output_schema": {"series": "string", "as_of": "date", "value": "float"},
            "units": {"value": "index"}, "minimum_history": {"observations": 1},
        }
        (cdir / "connector.json").write_text(_json.dumps(manifest)); (cdir / "fetch.py").write_text("# fixture\n")
        payload = {"series": manifest["series"], "as_of": "2026-08-01", "value": 1.0}
        fetched = {"payload": payload, "as_of": payload["as_of"], "sidecar": {
            "provider": manifest["provider"], "source_type": manifest["source_type"], "tier": 5,
            "license": manifest["license"], "licensing": manifest["licensing"], "connector_id": manifest["id"],
            "dataset_id": manifest["dataset_id"], "series_id": manifest["series_id"], "schema_version": 1,
            "as_of": payload["as_of"], "source_url": "https://example.test/source",
        }}
        _runner.publish_validated(manifest, "AAA", str(data), fetched,
                                  _datetime(2026, 8, 2, tzinfo=_timezone.utc),
                                  connector_hash=_runner.connector_fingerprint(str(cdir)), commit="fixture")
        eligible_now = _datetime(2026, 8, 4, tzinfo=_timezone.utc)
        previous_registry = ep.CONNECTOR_REGISTRY_ROOT; ep.CONNECTOR_REGISTRY_ROOT = str(croot)
        try:
            good = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            row = next(source for source in good["sources"] if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: verified current payload + exact provenance is usable",
                  row.get("status") == "in-place", str(row))
            payload_path = pool / "external" / "official" / "sealed_2026-08-01.json"
            original_payload = payload_path.read_bytes()

            # Deterministically replace the live projection after sidecar/current
            # verification but before extract_pool snapshots and parses it. The
            # earlier provenance must never authenticate these later bytes.
            raced_payload = _runner.canonical_json_bytes({**payload, "value": 999.0})
            real_collect_sidecars = ep._collect_sidecars
            def collect_then_replace(*args, **kwargs):
                verified = real_collect_sidecars(*args, **kwargs)
                payload_path.write_bytes(raced_payload)
                return verified
            ep._collect_sidecars = collect_then_replace
            try:
                raced = ep.extract_pool(
                    str(pool), out_td, force=True, vision=False, now=eligible_now,
                )
            finally:
                ep._collect_sidecars = real_collect_sidecars
                payload_path.write_bytes(original_payload)
            raced_row = next(source for source in raced["sources"]
                             if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: a post-verification race never parses under old provenance",
                  raced_row.get("status") == "fail"
                  and raced_row.get("provenance") == {"integrity_status": "failed", "usable": False}
                  and any(reason in raced_row.get("error", "") for reason in (
                      "changed after provenance verification",
                      "does not match sidecar content_sha256",
                  )),
                  str(raced_row))
            # Restore the clean manifest/cache baseline so the following cache
            # invalidation checks still test their named condition independently.
            ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            check("v2 projection: unchanged canonical state is cache-eligible",
                  ep.is_fresh(
                      out_td, str(pool), str(_HERE / "extract_pool.py"), now=eligible_now,
                  ) is not None)
            # is_fresh mtime-checks extract_pool.py alone, but the verdict also depends on policy imported
            # at run time from the shared modules. Tightening one of those (e.g. a new methodology-only
            # rule) previously left every cached manifest valid, so evidence that had just become forbidden
            # kept being served as usable until something unrelated touched the pool. Asserted on the guard
            # itself rather than through is_fresh, because file identity includes mtime/ctime: restoring the
            # bytes cannot restore the identity, so an is_fresh round-trip could not isolate this rule.
            _policy_rels = {
                "scripts/connector_contract.py",
                "scripts/connector_vintages.py",
                ".claude/tools/run_connectors.py",
            }
            _guard_now = ep._cache_guard_snapshot(str(pool), out_td, {})
            check("cache guard: the shared policy modules are part of the cache identity",
                  _policy_rels <= set((_guard_now.get("policy_modules") or {}).keys()),
                  str(sorted((_guard_now.get("policy_modules") or {}).keys())))
            _policy_src = _HERE.parent.parent / "scripts" / "connector_contract.py"
            _policy_before = _policy_src.read_bytes()
            try:
                _policy_src.write_bytes(_policy_before + b"\n# policy tightened\n")
                _guard_after = ep._cache_guard_snapshot(str(pool), out_td, {})
            finally:
                _policy_src.write_bytes(_policy_before)
            check("cache guard: tightening a shared policy changes the guard, forcing one rebuild",
                  _guard_after != _guard_now
                  and _guard_after.get("policy_modules") != _guard_now.get("policy_modules"))
            # A projection can be individually perfect — canonical bytes, exact provenance, in date — and
            # still be one half of a contradiction: run_connectors records provider_disagreement only after
            # BOTH providers have published, so integrity and expiry alone cannot catch it. Detection of the
            # disagreement itself is covered in test_run_connectors; what is pinned here is that extraction
            # actually re-asks at decision_at and refuses to serve a disputed series as citable evidence.
            _real_disagreement = _runner._point_in_time_disagreement
            _runner._point_in_time_disagreement = (
                lambda data_root, man, subject, cutoff=None: {"kind": "provider_disagreement"}
            )
            try:
                disputed = ep.extract_pool(
                    str(pool), out_td, force=True, vision=False, now=eligible_now,
                )
            finally:
                _runner._point_in_time_disagreement = _real_disagreement
            disputed_row = next(source for source in disputed["sources"]
                                if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: a disputed series is visible but never citable evidence",
                  disputed_row.get("status") == "skipped"
                  and disputed_row.get("provenance") == {
                      "integrity_status": "disputed", "usable": False,
                  }
                  and "disputed connector series" in disputed_row.get("error", "")
                  and disputed["totals"]["failures"] == 0, str(disputed_row))
            check("v2 projection: a disputed series cannot count as a usable source",
                  not any(source.get("status") in ep.USABLE_STATUSES
                          for source in disputed["sources"]), str(disputed["sources"]))
            current_path = Path(_runner.connector_storage_paths(
                str(data), {**manifest, "_dir": str(cdir)}, "AAA",
            )["current"])
            current_bytes = current_path.read_bytes()
            current_path.write_text("{corrupt")
            check("v2 projection: canonical corruption outside the subject pool invalidates cached extraction",
                  ep.is_fresh(
                      out_td, str(pool), str(_HERE / "extract_pool.py"), now=eligible_now,
                  ) is None)
            current_path.write_bytes(current_bytes)
            sidecar_path = pool / "external" / "official" / "sealed_2026-08-01.json.source.json"
            original_sidecar = sidecar_path.read_text()
            sidecar_path.unlink()
            missing = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            row = next(source for source in missing["sources"] if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: missing sidecar fails extraction, never degrades to an ordinary tier-9 drop",
                  row.get("status") == "fail" and "missing sidecar" in row.get("error", "")
                  and row.get("provenance") == {"integrity_status": "failed", "usable": False}, str(row))
            sidecar_path.write_text("{not-json")
            corrupt = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            row = next(source for source in corrupt["sources"] if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: corrupt sidecar fails extraction, never degrades to path-derived provenance",
                  row.get("status") == "fail" and "sidecar is unreadable" in row.get("error", "")
                  and "provenance_basis" not in (row.get("provenance") or {}), str(row))
            sidecar_path.write_text(original_sidecar)
            def duplicate_first_field(raw):
                text = raw.decode("utf-8"); comma = text.find(",")
                return ("{" + text[1:comma] + "," + text[1:]).encode("utf-8")
            payload_path.write_bytes(duplicate_first_field(original_payload))
            duplicate_payload = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            row = next(source for source in duplicate_payload["sources"]
                       if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: duplicate-key payload bytes fail exact canonical binding",
                  row.get("status") == "fail" and "not canonical" in row.get("error", ""), str(row))
            payload_path.write_bytes(original_payload)
            sidecar_path.write_bytes(duplicate_first_field(original_sidecar.encode("utf-8")))
            duplicate_sidecar = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            row = next(source for source in duplicate_sidecar["sources"]
                       if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: duplicate-key sidecar bytes fail exact canonical binding",
                  row.get("status") == "fail" and "not canonical" in row.get("error", ""), str(row))
            sidecar_path.write_text(original_sidecar)
            (cdir / "fetch.py").write_text("# changed transform\n")
            drifted = ep.extract_pool(str(pool), out_td, vision=False, now=eligible_now)
            row = next(source for source in drifted["sources"] if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: live connector-transform drift is rejected until a new retrieval",
                  row.get("status") == "fail" and "different connector transform" in row.get("error", ""), str(row))
            (cdir / "fetch.py").write_text("# fixture\n")
            forged = _json.loads(sidecar_path.read_text()); forged["provider"] = "Forged"
            sidecar_path.write_bytes(_runner.canonical_json_bytes(forged))
            bad = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            row = next(source for source in bad["sources"] if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: self-consistent payload hash cannot bypass canonical-current provenance",
                  row.get("status") == "fail" and "exactly match canonical current" in row.get("error", ""), str(row))

            # A dated output template intentionally leaves prior projections in
            # the pool. Once the next commit becomes current, the exact older
            # pair is audit/replay material: valid but not citable, not a failed
            # extraction, and never copied into the research corpus.
            sidecar_path.write_text(original_sidecar)
            payload2 = {"series": manifest["series"], "as_of": "2026-08-02", "value": 2.0}
            fetched2 = {"payload": payload2, "as_of": payload2["as_of"], "sidecar": {
                "provider": manifest["provider"], "source_type": manifest["source_type"], "tier": 5,
                "license": manifest["license"], "licensing": manifest["licensing"],
                "connector_id": manifest["id"], "dataset_id": manifest["dataset_id"],
                "series_id": manifest["series_id"], "schema_version": 1,
                "as_of": payload2["as_of"], "source_url": "https://example.test/source",
            }}
            _runner.publish_validated(manifest, "AAA", str(data), fetched2,
                                      _datetime(2026, 8, 3, tzinfo=_timezone.utc),
                                      connector_hash=_runner.connector_fingerprint(str(cdir)), commit="fixture")
            corpus = Path(out_td) / "corpus.txt"
            superseded = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, corpus_path=str(corpus),
                now=eligible_now,
            )
            old_row = next(source for source in superseded["sources"]
                           if source["file"] == "sealed_2026-08-01.json")
            new_row = next(source for source in superseded["sources"]
                           if source["file"] == "sealed_2026-08-02.json")
            corpus_text = corpus.read_text()
            check("v2 projection: an exact older committed projection is non-citable, not a failure",
                  old_row.get("status") == "skipped"
                  and old_row.get("provenance") == {"integrity_status": "superseded", "usable": False}
                  and new_row.get("status") == "in-place"
                  and superseded["totals"]["failures"] == 0, str(superseded["sources"]))
            check("v2 projection: superseded payload is excluded from the corpus",
                  '"value": 1.0' not in corpus_text, corpus_text)

            # File mtimes and canonical integrity are unchanged at the release
            # boundary. The decision clock alone must invalidate the formerly
            # usable cache and make the latest projection non-citable.
            expired_now = _datetime(2026, 8, 14, tzinfo=_timezone.utc)
            check("v2 projection: crossing the frozen release deadline invalidates an eligible cache",
                  ep.is_fresh(
                      out_td, str(pool), str(_HERE / "extract_pool.py"), now=expired_now,
                  ) is None)
            expired_corpus = Path(out_td) / "expired-corpus.txt"
            expired = ep.extract_pool(
                str(pool), out_td, vision=False, corpus_path=str(expired_corpus),
                now=expired_now,
            )
            expired_row = next(source for source in expired["sources"]
                               if source["file"] == "sealed_2026-08-02.json")
            check("v2 projection: latest-but-expired current is visible but unusable evidence",
                  expired_row.get("status") == "skipped"
                  and expired_row.get("provenance") == {
                      "eligibility_status": "expired", "usable": False,
                  }
                  and "expired connector projection" in expired_row.get("error", "")
                  and expired["totals"]["failures"] == 0, str(expired_row))
            check("v2 projection: expired current cannot enter corpus or usable source count",
                  '"value": 2.0' not in expired_corpus.read_text()
                  and not any(source.get("status") in ep.USABLE_STATUSES
                              for source in expired["sources"]), str(expired["sources"]))
            check("v2 projection: an unchanged expired manifest remains cache-eligible as unusable",
                  ep.is_fresh(
                      out_td, str(pool), str(_HERE / "extract_pool.py"), now=expired_now,
                  ) is not None)

            old_payload_path = pool / "external" / "official" / "sealed_2026-08-01.json"
            old_payload_path.write_bytes(_runner.canonical_json_bytes({**payload, "value": 999.0}))
            tampered_old = ep.extract_pool(
                str(pool), out_td, force=True, vision=False, now=eligible_now,
            )
            tampered_old_row = next(source for source in tampered_old["sources"]
                                    if source["file"] == "sealed_2026-08-01.json")
            check("v2 projection: only an exact superseded pair is ignored; mutation fails closed",
                  tampered_old_row.get("status") == "fail"
                  and "payload does not match sidecar" in tampered_old_row.get("error", "")
                  and tampered_old["totals"]["failures"] == 1, str(tampered_old_row))
        finally:
            ep.CONNECTOR_REGISTRY_ROOT = previous_registry


def test_snapshot_bound_to_attested_digest() -> None:
    """A projection that changes AFTER its provenance was verified must not be parsed under it.

    _collect_sidecars verifies a projection's bytes against content_sha256 (and, for a v2 projection,
    against canonical current / the committed vintage) strictly before _snapshot_pool_file reads them.
    Without binding the snapshot to that attested digest, a Drive projection re-synced or tampered with
    in between is parsed and emitted into the manifest under the earlier trusted provenance — the sealed
    source's attribution applied to bytes it never attested (Codex review on PR #407).
    """
    import hashlib

    verified = b'{"series":"gold","value":1}'
    tampered = b'{"series":"gold","value":9}'
    attested = hashlib.sha256(verified).hexdigest()
    rel = "external/acme/projection.json"

    with tempfile.TemporaryDirectory() as pool, tempfile.TemporaryDirectory() as snap:
        doc = Path(pool) / rel
        doc.parent.mkdir(parents=True, exist_ok=True)
        doc.write_bytes(verified)
        snapshot = ep._snapshot_pool_file(pool, rel, snap, attested)
        check("unchanged projection snapshots under its attested digest",
              Path(snapshot).read_bytes() == verified)

    with tempfile.TemporaryDirectory() as pool, tempfile.TemporaryDirectory() as snap:
        doc = Path(pool) / rel
        doc.parent.mkdir(parents=True, exist_ok=True)
        doc.write_bytes(verified)          # what verification attested
        doc.write_bytes(tampered)          # re-synced/tampered before the snapshot read
        try:
            ep._snapshot_pool_file(pool, rel, snap, attested)
            changed_rejected = False
            detail = "tampered projection was snapshotted under the verified provenance"
        except ValueError as exc:
            changed_rejected = "changed after provenance verification" in str(exc)
            detail = str(exc)
        check("projection changed after verification fails closed", changed_rejected, detail)

    with tempfile.TemporaryDirectory() as pool, tempfile.TemporaryDirectory() as snap:
        plain = Path(pool) / "ordinary.txt"
        plain.write_bytes(b"hello")
        snapshot = ep._snapshot_pool_file(pool, "ordinary.txt", snap)
        check("a file with no attested digest still snapshots (backward compatible)",
              Path(snapshot).read_bytes() == b"hello")


def test_cloud_sync_metadata_churn() -> None:
    """A metadata-only touch during a read must NOT reject a file whose bytes never moved.

    The data pool is a Google Drive for Desktop mount. Drive writes its `com.google.drivefs.item-id`
    xattr — and macOS its `com.apple.lastuseddate#PS` — onto pool files independently of content.
    That bumps st_ctime_ns and NOTHING else. The readers used to compare ctime across the read and
    reject any delta, so one sync pass landing mid-extraction turned a whole 87-file evidence pool
    into `unsafe-input` / "pool input rejected" rows and left the readiness gate with nothing usable.

    os.chmod is the portable stand-in for that touch: it moves ctime while leaving content, size and
    mtime untouched, so this test reproduces the exact mechanism on Linux CI and macOS alike.
    """
    import hashlib as _hashlib
    import os as _os

    payload = bytes(range(256)) * 8192            # 2 MiB, wide enough to race the read window
    digest = _hashlib.sha256(payload).hexdigest()

    # (1) ctime moved BEFORE the read: must read clean.
    with tempfile.TemporaryDirectory() as pool:
        target = Path(pool) / "filing.pdf"
        target.write_bytes(payload)
        _os.chmod(target, 0o644)
        check("cloud-sync: a ctime-only touch before the read is not a failure",
              ep._read_pool_regular_bytes(pool, "filing.pdf") == payload)

    # (2) ctime moved DURING the read — the reported failure. The reader must still return the
    #     correct bytes (it re-reads the pinned fd and compares digests rather than trusting ctime).
    with tempfile.TemporaryDirectory() as pool:
        target = Path(pool) / "filing.pdf"
        target.write_bytes(payload)
        real_read, calls = _os.read, {"n": 0}

        def touching_read(descriptor, size):
            chunk = real_read(descriptor, size)
            calls["n"] += 1
            if calls["n"] == 1:                   # a sync pass lands mid-read: metadata only
                _os.chmod(target, 0o600 if calls["n"] % 2 else 0o644)
            return chunk

        _os.read = touching_read
        try:
            got = ep._read_pool_regular_bytes(pool, "filing.pdf")
        except Exception as exc:                  # noqa: BLE001 — any raise is the regression
            got = f"raised {type(exc).__name__}: {exc}"
        finally:
            _os.read = real_read
        check("cloud-sync: a ctime-only touch DURING the read returns the correct bytes",
              got == payload, str(got)[:200])
        check("cloud-sync: those bytes hash to the untouched content",
              isinstance(got, bytes) and _hashlib.sha256(got).hexdigest() == digest)

    # (3) the same touch must not silently re-cost the vision/OCR cache. The key is a content
    #     digest; when a touch landed mid-read the identity fell through to `unreadable:<path>`,
    #     which scopes the key to a pathname and MISSES the cache — re-paying Claude vision token
    #     spend for a file whose bytes never moved, against the module's "paid once per file, ever".
    with tempfile.TemporaryDirectory() as pool:
        target = Path(pool) / "scan.pdf"
        target.write_bytes(payload)
        settled_key = ep._visual_source_identity(str(target))
        real_read, calls = _os.read, {"n": 0}

        def touching_read(descriptor, size):
            chunk = real_read(descriptor, size)
            calls["n"] += 1
            if calls["n"] == 1:
                _os.chmod(target, 0o644)
            return chunk

        _os.read = touching_read
        try:
            raced_key = ep._visual_source_identity(str(target))
        finally:
            _os.read = real_read
        check("cloud-sync: a metadata touch mid-read keeps the vision/OCR cache key stable",
              raced_key == settled_key and settled_key.startswith("sha256:"),
              f"{settled_key} -> {raced_key}")

    # (4) the security invariant the ctime check was standing in for must still hold: a genuine
    #     mid-read CONTENT change is never returned as settled evidence under an earlier digest.
    with tempfile.TemporaryDirectory() as pool, tempfile.TemporaryDirectory() as snap:
        rel = "sealed.json"
        target = Path(pool) / rel
        target.write_bytes(b'{"v":1}')
        attested = _hashlib.sha256(b'{"v":1}').hexdigest()
        target.write_bytes(b'{"v":9}')            # re-synced/tampered after verification
        rejected = False
        try:
            ep._snapshot_pool_file(pool, rel, snap, attested)
        except ValueError as exc:
            rejected = "changed after provenance verification" in str(exc)
        check("cloud-sync: tolerating metadata churn did not loosen the attested-digest binding",
              rejected)


def test_cache_guard_survives_metadata_touch() -> None:
    """One Drive xattr touch must not discard the whole cached manifest.

    `_file_guard_identity` fed ctime_ns into the cache-freshness guard, which `is_fresh` compares
    whole across every pool file. Measured on the live 85-file INDIAMART pool: exactly ONE entry
    differed, in ctime_ns alone, with size and mtime_ns byte-identical — turning a ~1.3s cache hit
    into a ~24s full re-extraction. On a Drive mount that fires on essentially every run.
    """
    import os as _os

    with tempfile.TemporaryDirectory() as pool, tempfile.TemporaryDirectory() as out:
        (Path(pool) / "a.txt").write_text("audited annual report extract")
        (Path(pool) / "b.txt").write_text("second filing")
        manifest = ep.extract_pool(pool, out, force=True, vision=False)
        check("cache guard: a freshly built manifest is fresh",
              ep.is_fresh(out, pool, str(_HERE / "extract_pool.py")) is not None)

        _os.chmod(Path(pool) / "a.txt", 0o644)      # ctime-only touch, content untouched
        check("cache guard: a metadata-only touch does NOT force a full re-extraction",
              ep.is_fresh(out, pool, str(_HERE / "extract_pool.py")) is not None)

        # A real content change must still invalidate it — the guard's actual job.
        (Path(pool) / "a.txt").write_text("audited annual report extract — REVISED")
        check("cache guard: a real content change still invalidates the cache",
              ep.is_fresh(out, pool, str(_HERE / "extract_pool.py")) is None)
        check("cache guard: the manifest it guards is the one just built",
              isinstance(manifest, dict) and manifest.get("cache_guard", {}).get("version") == ep._CACHE_GUARD_VERSION)


def test_transient_cloud_filesystem_errors() -> None:
    """Drive hydrating a streamed placeholder raises ETIMEDOUT; that must be retried, not fatal.

    The engine runs with MaterializeDatalessFiles=true against a Drive *Stream*-mode pool, so pool
    files are dataless placeholders that download on first read. A slow hydration surfaced as
    `pool input rejected: [Errno 60] Operation timed out` and permanently failed the row.
    """
    import errno as _errno
    import os as _os

    payload = b"audited annual report text" * 4096
    with tempfile.TemporaryDirectory() as pool:
        (Path(pool) / "filing.pdf").write_bytes(payload)
        real_read, calls = _os.read, {"n": 0}

        def flaky_read(descriptor, size):
            calls["n"] += 1
            if calls["n"] == 1:                   # first touch blocks while Drive hydrates
                raise OSError(_errno.ETIMEDOUT, "Operation timed out")
            return real_read(descriptor, size)

        _os.read = flaky_read
        try:
            got = ep._read_pool_regular_bytes(pool, "filing.pdf")
        except Exception as exc:                  # noqa: BLE001
            got = f"raised {type(exc).__name__}: {exc}"
        finally:
            _os.read = real_read
        check("streamed pool: a transient ETIMEDOUT is retried, not a permanent failure",
              got == payload, str(got)[:200])

    # A non-transient OSError must still fail immediately — retry is for blips, not for real errors.
    with tempfile.TemporaryDirectory() as pool:
        (Path(pool) / "filing.pdf").write_bytes(payload)
        real_read = _os.read

        def refusing_read(descriptor, size):
            raise OSError(_errno.EACCES, "Permission denied")

        _os.read = refusing_read
        try:
            ep._read_pool_regular_bytes(pool, "filing.pdf")
            surfaced = "no error"
        except OSError as exc:
            surfaced = exc.errno
        except Exception as exc:                  # noqa: BLE001
            surfaced = f"{type(exc).__name__}"
        finally:
            _os.read = real_read
        check("streamed pool: a non-transient OSError still fails closed", surfaced == _errno.EACCES,
              str(surfaced))


def test_entity_addressee_is_not_the_registrant() -> None:
    """An Indian filing is ADDRESSED to the exchanges and SIGNED by the issuer.

    A real INDIAMART cover letter flattens to a two-column addressee line in the PDF text layer:
        "BSE Limited                     National Stock Exchange of India Limited"
    The CIQ-header pattern allowed `\\s*` (which matches newlines) between the name and its
    (EXCH:TICKER) tag, so it spanned the line break and slid its start forward until the span fit —
    emitting the left-truncated garbage names "ited National Stock Exchange of India Limited",
    "ed National Stock Exchange…" and "d National Stock Exchange…". Three fake companies from one
    line, which then read as a mixed-entity pool and HARD-BLOCKED the run on a clean pool.
    """
    cover = (
        "April 29, 2025\n\nTo,\n"
        "BSE Limited                                     National Stock Exchange of India Limited\n"
        "(BSE: 542726)                                   (NSE: INDIAMART)\n\n"
        " Subject:         Audited (Standalone and Consolidated) Financial Statements\n\n"
        " Dear Sir/Ma'am,\n\n Please find enclosed herewith the copy of Audited Financial Statements.\n\n"
        " Yours faithfully,\n For IndiaMART InterMESH Limited\n\n"
    )
    got = ep.entity_from_header(cover)
    check("entity: an Indian cover letter reads its SIGNATORY as the registrant",
          got == "IndiaMART InterMESH Limited", repr(got))
    check("entity: the exchange the letter is addressed TO is never the registrant",
          "Stock Exchange" not in got, repr(got))
    check("entity: no left-truncated mid-word name survives",
          not got.startswith(("ited", "ed ", "d ")), repr(got))

    # The two-column line alone (no signature) must yield nothing rather than a sliced fake name.
    unsigned = (
        "To,\nBSE Limited                                     National Stock Exchange of India Limited\n"
        "(BSE: 542726)                                   (NSE: INDIAMART)\n\n Dear Sir,\n"
    )
    got = ep.entity_from_header(unsigned)
    check("entity: an addressee block with no signatory yields no registrant", got == "", repr(got))

    # An exchange that is ITSELF the subject must still be readable from its own title page.
    own = "BSE Limited\n(Formerly Bombay Stock Exchange)\nAnnual Report 2025\n"
    check("entity: an exchange analysed as the SUBJECT is still read from its own cover page",
          ep.entity_from_header(own) == "BSE Limited", repr(ep.entity_from_header(own)))

    # A genuine CIQ export header still resolves — the tightened pattern must not break the good case.
    ciq = "IndiaMART InterMESH Limited (NSEI:INDIAMART) > Financials > Key Stats\nAs of Aug-13-2026\n"
    check("entity: a genuine one-line CIQ export header still resolves",
          ep.entity_from_header(ciq) == "IndiaMART InterMESH Limited", repr(ep.entity_from_header(ciq)))

    # The signatory pattern must never OVERRIDE a document that names its registrant outright, and
    # must not fire on capitalised boilerplate. "For Further Information Contact Investor Relations
    # Group" ends in a _CORP_SUFFIX ("Group"), so an un-cued "For <Name>" rule invented a company
    # from it — and, checked first, replaced the real registrant on US and data-vendor documents.
    us_10k = (
        "Acme Robotics Holdings\n(Exact name of registrant as specified in its charter)\n\n"
        "Title of each class   Trading Symbol(s)   Name of each exchange on which registered\n"
        "Common stock          ACME                NasdaqGS\n\n"
        "For Further Information Contact Investor Relations Group\n"
    )
    got = ep.entity_from_header(us_10k)
    check("entity: a US 10-K keeps its charter registrant, not IR boilerplate",
          got == "Acme Robotics Holdings", repr(got))

    vendor = ("Tata Elxsi Limited (NSEI:TATAELXSI) > Financials\nTrading Symbol: TATAELXSI\n"
              "For Further Information Contact Investor Relations Group\n")
    got = ep.entity_from_header(vendor)
    check("entity: a data-vendor export keeps its subject, not IR boilerplate",
          got == "Tata Elxsi Limited", repr(got))

    prose = ("The group continues\nto, among other things, expand capacity.\n"
             "For Further Information Contact Investor Relations Group\n")
    got = ep.entity_from_header(prose)
    check("entity: capitalised boilerplate is never read as a company",
          got == "", repr(got))

    sec = "Amazon.com, Inc.\n(Exact name of registrant as specified in its charter)\n"
    got = ep.entity_from_header(sec)
    check("entity: the SEC charter-registrant pattern is unaffected",
          got == "Amazon.com, Inc", repr(got))


def main() -> int:
    # Keep generated fixtures/results inside this checkout by default. macOS
    # supplies TMPDIR even when the user selected no output location; preserve
    # an explicit override that differs from that operating-system default.
    configured_tmp = os.environ.get("TMPDIR")
    default_tmp = None
    if sys.platform == "darwin":
        try:
            default_tmp = subprocess.check_output(["getconf", "DARWIN_USER_TEMP_DIR"], text=True).strip()
        except (OSError, subprocess.CalledProcessError):
            pass
    if not configured_tmp or (default_tmp and os.path.realpath(configured_tmp) == os.path.realpath(default_tmp)):
        scratch = _HERE.parents[1] / ".cache" / "extract-tests-temp"
        scratch.mkdir(parents=True, exist_ok=True)
        tempfile.tempdir = str(scratch)
    import hashlib
    print("EXTRACTOR_SUITE_REVISION=" + json.dumps({
        path.name: hashlib.sha256(path.read_bytes()).hexdigest()
        for path in (_HERE / "extract_pool.py", Path(__file__).resolve())
    }, sort_keys=True), flush=True)
    print("== sniff: content beats extension ==")
    test_sniff()
    print("== deterministic readers (per physical form) ==")
    test_readers()
    print("== machine JSON protocol stays clean under noisy parsers ==")
    test_machine_json_stdout_contract()
    print("== concurrent module gates share one atomic extraction cache ==")
    test_concurrent_shared_output()
    print("== transactional inventory + immutable frozen generation ==")
    test_transactional_inventory_and_frozen_generation()
    print("== provenance is resolved from the captured snapshot ==")
    test_provenance_is_parsed_from_the_captured_snapshot()
    print("== readiness freezes only complete provider-neutral OCR ==")
    test_readiness_replaces_partial_ocr_before_freezing()
    print("== physical PDF page coverage and diagnostic-only partial reads ==")
    test_pdf_aes_coverage()
    test_pdf_physical_page_coverage()
    test_pdf_visual_completeness()
    test_pdf_old_generation_coverage()
    print("== source-local numeric uncertainty and immutable generation upgrade ==")
    test_numeric_reading_advisories()
    test_numeric_reading_generation_upgrade()
    print("== extraction output lease is bounded and cancellable ==")
    test_output_lease_is_bounded_and_cancellable()
    print("== supply-chain relationship graph crosses the cache/deployment boundary ==")
    test_durable_relationship_artifact()
    print("== full extract_pool pipeline (statuses + corpus) ==")
    test_pipeline()
    print("== pool filesystem boundary (root alias allowed; descendants pinned) ==")
    test_pool_path_boundary()
    print("== external-data provenance (sidecars, paths, entity-gate skip) ==")
    test_external_provenance()
    print("== external tier-ceiling masquerade guard (§4/§5) ==")
    test_external_tier_ceiling()
    print("== malformed sidecar fails closed (non-object / non-dict tier_corrected) ==")
    test_malformed_sidecar()
    print("== GOLD methodology-only WILTW runtime exclusion ==")
    test_wiltw_gold_runtime_exclusion()
    print("== connector projection integrity (canonical content hash) ==")
    test_connector_projection_integrity()
    print("== ordinary ingest raw-byte hash binding ==")
    test_routed_raw_hash_binding()
    print("== v2 connector projection anchored to canonical current ==")
    test_v2_projection_is_anchored_to_current()
    print("== snapshot bound to the attested projection digest ==")
    test_snapshot_bound_to_attested_digest()
    print("== cloud-sync metadata churn does not reject unchanged bytes ==")
    test_cloud_sync_metadata_churn()
    print("== cache guard survives a Drive metadata touch ==")
    test_cache_guard_survives_metadata_touch()
    print("== transient cloud-filesystem errors are retried ==")
    test_transient_cloud_filesystem_errors()
    print("== entity: addressee exchange is never the registrant ==")
    test_entity_addressee_is_not_the_registrant()
    print(f"\n{_passed} passed, {_failed} failed, {_skipped} skipped")
    return 1 if _failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
