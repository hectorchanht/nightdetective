#!/bin/bash
# suite-online.sh [log file] — the full suite, for a machine whose uplink stalls in bursts (the tests load the shared
# Dawn libs from the network). Waits until the libs answer 3 rounds running, takes the host suite lock, runs `npm test`.
# A red run is repeated only if a lib also failed to answer while it ran; red on a good network is a real failure.
# Env: SUITE_TRIES (6), SUITE_POLL_S (30), SUITE_LOCK_WAIT_MS (21600000), SUITE_CMD (for a check of this script).
HERE=$(cd "$(dirname "$0")" && pwd); LOG=${1:-$(mktemp -t nightdetective-suite)}; F=$(mktemp -d)
LIB=https://dawnstudio.app/lib
URLS="$LIB/dawn-glyph/v1/dawn-glyph.js $LIB/dawn-focus-lock/v1/dawn-focus-lock.js $LIB/dawn-game-settings/v1/dawn-game-settings.js"
export RUNNING=$F/running HERE
trap '[ -n "$S" ] && kill $S 2>/dev/null; rm -r "$F"' EXIT
round() { local p=() x rc=0; for x in $URLS; do curl -sf -o /dev/null -m 8 "$x" & p+=($!); done; for x in "${p[@]}"; do wait "$x" || rc=1; done; return $rc; }
echo "log: $LOG"
for n in $(seq "${SUITE_TRIES:-6}"); do
  until round && round && round; do sleep "${SUITE_POLL_S:-30}"; done
  rm -f "$F/red"
  (while :; do [ -e "$RUNNING" ] && { round || touch "$F/red"; }; sleep 5; done) & S=$!
  node ~/agent-board/tools/suite-lock/suite-lock.js --label nightdetective --wait-ms "${SUITE_LOCK_WAIT_MS:-21600000}" -- \
    sh -c 'touch "$RUNNING"; '"${SUITE_CMD:-npm --prefix \"\$HERE\" test}" > "$LOG" 2>&1; rc=$?
  kill $S; wait $S 2>/dev/null; S=; rm -f "$RUNNING"
  echo "try $n $(date +%T): exit $rc, network $([ -e "$F/red" ] && echo failed || echo good)"
  [ $rc = 0 ] && exit 0
  [ -e "$F/red" ] || exit $rc
done
exit 1
