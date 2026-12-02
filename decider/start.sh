#!/bin/zsh
# Start the local decision service in the background (auto-restart). Reads DECIDER_* from ../.env.
cd "$(dirname "$0")/.."
envget() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- | sed -E 's/[[:space:]]+#.*$//; s/^["'\'']//; s/["'\'']$//; s|^~/|'"$HOME"'/|'; }
PY=${DECIDER_PYTHON:-$(envget DECIDER_PYTHON)}
MODEL=${DECIDER_MODEL:-$(envget DECIDER_MODEL)}; MODEL=${MODEL:-morriszjm/Tacit-1.7B}
ADAPTER=${DECIDER_ADAPTER:-$(envget DECIDER_ADAPTER)}
URL=${DECIDER_URL:-$(envget DECIDER_URL)}; PORT=${URL##*:}; PORT=${PORT%%/*}; PORT=${PORT:-4581}
[ -z "$PY" ] && { echo "decider: DECIDER_PYTHON not set, skipping (chat falls back to Haiku)"; exit 0; }
mkdir -p logs
if [ -f logs/decider.pid ] && kill -0 "$(cat logs/decider.pid)" 2>/dev/null; then echo "decider already running"; exit 0; fi
ARGS=(decider/server.py --model "$MODEL" --port "$PORT"); [ -n "$ADAPTER" ] && ARGS+=(--adapter "$ADAPTER")
nohup zsh -c 'while true; do "$0" "$@" >> logs/decider.log 2>&1; echo "[supervisor] decider exited $? at $(date)" >> logs/decider.log; sleep 5; done' "$PY" "${ARGS[@]}" > /dev/null 2>&1 &
echo $! > logs/decider.pid
for i in {1..60}; do curl -s "localhost:$PORT/health" >/dev/null && break; sleep 1; done
curl -s "localhost:$PORT/health" >/dev/null && echo "decider running on :$PORT ($MODEL${ADAPTER:+ + $(basename $ADAPTER)})" || echo "decider still loading, see logs/decider.log"
