#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
DEPLOY="$HERE/deploy.sh"
BARRIER="$ROOT/ui/server/src/deploy-barrier.ts"
INSTALLER="$HERE/install-services.sh"

bash -n "$DEPLOY"

python3 -I - "$DEPLOY" "$BARRIER" "$INSTALLER" <<'PY'
from pathlib import Path
import re
import sys

deploy = Path(sys.argv[1]).read_text(encoding="utf-8")
barrier = Path(sys.argv[2]).read_text(encoding="utf-8")
installer = Path(sys.argv[3]).read_text(encoding="utf-8")

assert 'DEPLOY_INTENT="$RUN_BARRIER_DIR/provider-deploy-pending"' in deploy
assert 'DEPLOY_AUTHORIZATION_DIR="${NOSTRA_DEPLOY_AUTHORIZATION_DIR:-$OPS/deploy-authorizations}"' in deploy
assert 'DEPLOY_AUTHORIZATION_HELPER="${NOSTRA_DEPLOY_AUTHORIZATION_HELPER:-$OPS/deploy-authorization.py}"' in deploy
assert 'DEPLOY_TOKEN_COMMAND="${NOSTRA_DEPLOY_TOKEN_COMMAND:-$OPS/gh-app-token.sh}"' in deploy
assert 'DEPLOY_AUDIT_LEDGER="${NOSTRA_DEPLOY_AUDIT_LEDGER:-$OPS/deploy-audit/events.jsonl}"' in deploy
assert 'DEPLOY_AUDIT_PENDING="$OPS/.deploy.audit-pending"' in deploy
assert 'deploy-authorization.py gh-app-token.sh housekeeping.sh' in installer
assert 'deploy-authorization.py gh-app-token.sh housekeeping.sh' in deploy

# install-services.sh stages EVERY ops wrapper script it installs (its `for s in ...` list); deploy.sh's
# automatic self-update loop (its `for opsscript in ...` list) must carry the SAME set, or a wrapper
# edited on main keeps running its stale installed copy under launchd until an operator reruns
# install-services.sh by hand — exactly the market-feed-local.sh gap PR #706's review caught. The two
# loops are allowed to differ in order but never in membership.
installer_scripts = set(re.search(r'for s in ([^;]+); do', installer).group(1).split())
deploy_scripts = set(re.search(r'for opsscript in ([^;]+); do', deploy).group(1).split())
missing_from_deploy = installer_scripts - deploy_scripts
assert not missing_from_deploy, f"deploy.sh self-update never picks up: {sorted(missing_from_deploy)}"
assert 'market-feed-local.sh' in deploy_scripts
assert 'calibrate-local.sh' in deploy_scripts

assert "PROVIDER_DEPLOY_INTENT_FILE = 'provider-deploy-pending'" in barrier
assert 'DEBOUNCE_SECS="${DEPLOY_DEBOUNCE_SECS:-0}"' in deploy

dirty_before_token = deploy.index('BLOCKED reviewed deployment ${REMOTE_HINT:0:9} before authorization')
authorization = deploy.index('HINT_AUTHORIZED_COMMIT="$(ensure_deploy_authorization "$REMOTE_HINT")"')
dirty_preflight = deploy.index('BLOCKED reviewed deployment ${REMOTE_HINT:0:9} before admission pause')
publish = deploy.index('set_deploy_intent "$REMOTE_HINT"')
exclusive = deploy.index('exec 10>>"$RUN_BARRIER_LOCK"')
busy = deploy.index('if [ "$barrier_rc" -ne 0 ]')
admitted = deploy.index('CLEAR_DEPLOY_INTENT_ON_EXIT=1', busy)
locked_authorization = deploy.index('AUTHORIZED_CODE_COMMIT="$(ensure_deploy_authorization "$REMOTE")"', admitted)
fast_forward = deploy.index('"$GIT" merge --ff-only "$REMOTE"', locked_authorization)
assert dirty_before_token < authorization < dirty_preflight < publish < exclusive < busy < admitted < locked_authorization < fast_forward

reconcile = deploy.index('reconcile_build() {')
audit = deploy.index('record_deploy_audit "$target" "$AUTHORIZED_CODE_COMMIT" "$DEPLOY_STARTED_AT"', reconcile)
marker = deploy.index('printf \'%s\\n\' "$target" > "$MARK.tmp"', audit)
consume = deploy.index('consume_deploy_authorization "$REMOTE" "$AUTHORIZED_CODE_COMMIT"', marker)
assert audit < marker < consume
assert 'only the audit append will retry (no rebuild/restart)' in deploy
assert 'retry_pending_deploy_audit' in deploy

busy_block = deploy[busy:admitted]
assert 'new provider admissions remain paused' in busy_block
assert 'clear_deploy_intent' not in busy_block
assert re.search(r'trap deploy_cleanup EXIT', deploy)
assert '[ "$CLEAR_DEPLOY_INTENT_ON_EXIT" = 1 ] && clear_deploy_intent' in deploy

precheck = barrier.index('if (intentPending()) throw deploymentInProgressError()')
shared = barrier.index('mode: \'shared\'')
postcheck = barrier.index('if (intentPending()) {', shared)
release = barrier.index('releaseRetainedFlock(descriptor)', postcheck)
assert precheck < shared < postcheck < release

print('test-deploy-priority.sh: only an exact green push drains readers and receives writer priority')
PY

# The self-update loop's actual behaviour, not just its membership list: extract it verbatim (so this
# tracks the shipped code) and run it against a bootstrap scenario where $changed is EMPTY — exactly what
# the CURRENTLY RUNNING (old-inode) deploy.sh process sees on the very first deploy of a commit that adds
# a name to this list, since that process's own git-diff-derived $changed was computed before this loop
# ever iterated the new name (PR #706 review, "Bootstrap newly enrolled ops wrappers during this
# deployment"). Before the fix (gated on `case "$changed" in *scripts/ops/$opsscript*)`), an empty
# $changed matches nothing and the installed copy is never touched. After the fix (gated on `cmp -s`
# against the checked-out source), a differing installed copy is refreshed regardless of $changed.
python3 -I - "$DEPLOY" <<'PY2'
from pathlib import Path
import subprocess
import sys
import tempfile

deploy = Path(sys.argv[1]).read_text(encoding="utf-8")
# "for opsscript in" alone also matches this PR's own prose comment describing the loop — anchor on the
# actual code line (the literal script-name list) so this extracts the real loop, not a sentence about it.
start = deploy.index("for opsscript in watchdog.sh")
end = deploy.index("\n  done", start) + len("\n  done")
loop = deploy[start:end]
assert "market-feed-local.sh" in loop

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    prod, ops = root / "prod" / "scripts" / "ops", root / "ops"
    prod.mkdir(parents=True)
    ops.mkdir(parents=True)
    (prod / "market-feed-local.sh").write_text("#!/usr/bin/env bash\necho NEW\n")
    (ops / "market-feed-local.sh").write_text("#!/usr/bin/env bash\necho OLD\n")  # the stale installed copy
    driver = f"""#!/usr/bin/env bash
set -uo pipefail
PROD="{root / 'prod'}"
OPS="{ops}"
changed=""
failed=0
log() {{ :; }}
{loop}
printf '%s' "$failed"
"""
    result = subprocess.run(["/bin/bash", "-c", driver], capture_output=True, text=True, timeout=15)
    assert result.returncode == 0, result.stderr
    installed = (ops / "market-feed-local.sh").read_text(encoding="utf-8")
    assert "NEW" in installed, (
        "the newly-enrolled wrapper's stale installed copy was never refreshed with an empty $changed "
        f"(the exact bootstrap gap): {installed!r}"
    )
    assert result.stdout.strip() == "0", f"self-update must not report failed for a normal content sync: {result.stdout!r}"

print('test-deploy-priority.sh: a wrapper newly enrolled in the self-update list heals on an empty $changed')
PY2

# A ready release must not lose its turn: the tick waits for the work it asked to stop, and a merge that lands
# meanwhile does not replace the release this tick has already proven.
python3 -I - "$DEPLOY" <<'PY3'
from pathlib import Path
import fcntl
import re
import subprocess
import sys
import tempfile
import threading
import time

deploy = Path(sys.argv[1]).read_text(encoding="utf-8")

waiter = deploy.split("<<'PYRUNBARRIER'\n", 1)[1].split("\nPYRUNBARRIER\n", 1)[0]
with tempfile.TemporaryDirectory() as tmp:
    lock = Path(tmp) / "barrier.lock"
    lock.touch(mode=0o600)

    def tick(wait: str, release_after: "float | None") -> "tuple[int, float]":
        holder = lock.open("r+")
        fcntl.flock(holder, fcntl.LOCK_SH)
        timer = threading.Timer(release_after, holder.close) if release_after is not None else None
        if timer:
            timer.start()
        started = time.monotonic()
        code = subprocess.run(
            ["/bin/bash", "-c", 'exec 10>>"$1"; "$2" -I -c "$3" "$1" "$4" 10<&10', "tick", str(lock), sys.executable, waiter, wait],
            timeout=30,
        ).returncode
        took = time.monotonic() - started
        if timer:
            timer.join()
        holder.close()
        return code, took

    code, took = tick("20", 1.0)
    assert code == 0 and took < 5, f"a holder that lets go within the wait must not cost the tick: rc={code} {took:.1f}s"
    code, took = tick("1", None)
    assert code == 3 and took < 5, f"a holder that keeps going still defers the release: rc={code} {took:.1f}s"
    code, took = tick("0", None)
    assert code == 3 and took < 5, f"without a published intent the tick never waits: rc={code} {took:.1f}s"
    for malformed in ("soon", "nan", ""):
        assert tick(malformed, None)[0] == 4, f"a malformed wait fails closed: {malformed!r}"
assert '[ ! -f "$DEPLOY_INTENT" ] || drain_wait="$DRAIN_WAIT_SECS"' in deploy


def function(name: str) -> str:
    return re.search(rf"^{name}\(\) {{(?:[^\n]*}}$|\n.*?^}}$)", deploy, re.M | re.S).group(0)


with tempfile.TemporaryDirectory() as tmp:
    repo = Path(tmp) / "repo"
    repo.mkdir()

    def git(*args: str) -> str:
        return subprocess.run(["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t@example.com", *args],
                              check=True, capture_output=True, text=True).stdout.strip()

    def commit(path: str, text: str) -> str:
        (repo / path).parent.mkdir(parents=True, exist_ok=True)
        (repo / path).write_text(text)
        git("add", "-A")
        git("commit", "-qm", text)
        return git("rev-parse", "HEAD")

    git("init", "-q", "-b", "main")
    live = commit("ui/app.ts", "live")
    proven = commit("ui/app.ts", "proven")
    data = commit("screener/board.json", "data")
    newer = commit("ui/app.ts", "newer")
    git("checkout", "-q", "-b", "rewritten", live)
    rewritten = commit("ui/app.ts", "rewritten")

    def target(head: str, hint: str, remote: str) -> str:
        driver = "\n".join([
            f'git_repo() {{ git -C "{repo}" "$@"; }}', "GIT=git_repo", f'PYTHON="{sys.executable}"', f'OPS="{tmp}"',
            function("valid_git_sha"), function("provider_barrier_delta_required"), function("release_target"),
            f'release_target "{head}" "{hint}" "{remote}"',
        ])
        return subprocess.run(["/bin/bash", "-c", driver], check=True, capture_output=True, text=True).stdout.strip()

    assert target(live, proven, newer) == proven, "newer unproven code must not replace the proven release"
    assert target(proven, proven, newer) == proven, "the same when the checkout already holds the proven source"
    assert target(live, proven, data) == data, "research data on top of the proven program is taken along"
    assert target(live, proven, proven) == proven
    assert target(data, proven, newer) == newer, "never move the checkout backwards"
    assert target(live, proven, rewritten) == rewritten, "a commit no longer in main is never installed"
    assert target(live, "", newer) == newer, "nothing was proven, so nothing is kept"

pin = deploy.index('REMOTE="$(release_target "$LOCAL" "$REMOTE_HINT" "$ORIGIN_TIP")"')
assert pin < deploy.index('AUTHORIZED_CODE_COMMIT="$(ensure_deploy_authorization "$REMOTE")"'), "the kept release is authorized again"

print("test-deploy-priority.sh: a ready release waits out the drain and survives a merge that lands meanwhile")
PY3
