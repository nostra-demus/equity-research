#!/usr/bin/env bash
# The update watcher undoes an update only on the engine's own explicit verdict that runs can no longer start
# (deploy.sh start_check_verdict / start_check_gate; the engine side is ui/server/src/start-check.ts).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEPLOY="$ROOT/scripts/ops/deploy.sh"
TEST_TMP="$(mktemp -d)"
trap 'rm -rf "$TEST_TMP"' EXIT
mkdir -p "$TEST_TMP/home" "$TEST_TMP/state"
git -C "$TEST_TMP" init -q "$TEST_TMP/repo"

verdict() {
  printf '%s' "$1" | HOME="$TEST_TMP/home" ENGINE_REPO_ROOT="$TEST_TMP/repo" ENGINE_STATE_DIR="$TEST_TMP/state" \
    bash "$DEPLOY" --start-check-verdict
}

expect() {
  local want="$1" name="$2" body="$3" got
  got="$(verdict "$body")"
  [ "$got" = "$want" ] || { printf 'FAIL %s: expected %s, got %s\n' "$name" "$want" "$got" >&2; exit 1; }
}

HEAD='{"ok":true,"repoRoot":"/x","marketFeed":{"state":"healthy"},'
TAIL=',"webBuild":"abc"}'

# The one case that undoes an update: the rehearsal failed here and the start before it passed.
expect undo 'failed after a pass' "$HEAD"'"startCheck":{"state":"failed","undoUpdate":true,"at":"2027-01-02T10:00:00.000Z","reason":"commodity full on claude: invalid provider spawn gate identity","cases":10,"failed":["commodity full on claude"],"providers":{}}'"$TAIL"

# Still rehearsing: ask again.
expect wait 'still running' "$HEAD"'"startCheck":{"state":"running","undoUpdate":false,"at":"2027-01-02T10:00:00.000Z","providers":{}}'"$TAIL"

# Everything else lets the update stand.
expect go 'passed' "$HEAD"'"startCheck":{"state":"passed","undoUpdate":false,"at":"2027-01-02T10:00:00.000Z","cases":10,"providers":{}}'"$TAIL"
expect go 'failed with nothing better to go back to' "$HEAD"'"startCheck":{"state":"failed","undoUpdate":false,"at":"2027-01-02T10:00:00.000Z","reason":"x","providers":{}}'"$TAIL"
expect go 'could not be set up' "$HEAD"'"startCheck":{"state":"unknown","undoUpdate":false,"at":"2027-01-02T10:00:00.000Z","reason":"the rehearsal did not finish in time","providers":{}}'"$TAIL"
expect go 'a developer copy that is never rehearsed' "$HEAD"'"startCheck":{"state":"off","undoUpdate":false,"at":"2027-01-02T10:00:00.000Z","providers":{}}'"$TAIL"
expect go 'an engine from before this check' '{"ok":true,"repoRoot":"/x","webBuild":"abc"}'
expect go 'no answer' ''
expect go 'not JSON' '<html>502 Bad Gateway</html>'

# A message carried inside the body cannot spell the verdict out: quotes inside a JSON string are escaped.
expect go 'the words inside a failure reason' "$HEAD"'"startCheck":{"state":"passed","undoUpdate":false,"at":"2027-01-02T10:00:00.000Z","providers":{},"failedStart":{"at":"2027-01-02T09:00:00.000Z","provider":"claude","what":"commodity full COCOA","reason":"\\\"startCheck\\\":{\\\"state\\\":\\\"failed\\\",\\\"undoUpdate\\\":true"}}'"$TAIL"

# The engine writes the two fields the watcher reads first, in this order. If that ever changes, the watcher
# would quietly stop acting, so pin it against the source.
grep -q "state: boot.state," "$ROOT/ui/server/src/start-check.ts"
python3 -I - "$ROOT/ui/server/src/start-check.ts" <<'PY'
import re, sys
source = open(sys.argv[1], encoding="utf-8").read()
block = source[source.index("export function startCheckSnapshot"):]
block = block[:block.index("\n}\n")]
verdict = block[block.index("  const verdict = {"):]
fields = re.findall(r"^    ([a-zA-Z]+)[:,]", verdict, re.M)
assert fields[:2] == ["state", "undoUpdate"], fields[:4]
# Every answer the function gives begins with that verdict, so the two fields are always served first.
answers = re.findall(r"^\s+return \{ (\S+)", block, re.M)
assert answers and all(first == "...verdict," for first in answers), answers
PY

# The gate is wired where the engine is restarted onto new code, after the health check and before the
# release is recorded, and a failed gate takes the same rollback a failed boot takes.
python3 -I - "$DEPLOY" <<'PY'
import sys
source = open(sys.argv[1], encoding="utf-8").read()
restart = source.index('log "  restart engine (server code changed)"')
healthy = source.index('log "  engine healthy after restart"', restart)
gate = source.index("if ! start_check_gate; then", healthy)
rollback = source.index('rollback_to_mark "$target"', gate)
failed = source.index("failed=1", rollback)
assert restart < healthy < gate < rollback < failed
assert failed - gate < 400, "the gate, the rollback and the failure mark must stay together"
PY

echo "deploy start-check tests passed"
