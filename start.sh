#!/bin/zsh
# Start Chirp Isle in the background (auto-restarts on crash, keeps the Mac awake while running).
cd "$(dirname "$0")"
mkdir -p data logs
if [ ! -d dist ] || [ -n "$(find src shared index.html -newer dist -type f 2>/dev/null | head -1)" ]; then
  echo "building client…"; npx vite build >/dev/null || exit 1
fi
./decider/start.sh   # optional local decision model; no-op unless DECIDER_PYTHON is set in .env
if [ -f logs/supervisor.pid ] && kill -0 "$(cat logs/supervisor.pid)" 2>/dev/null; then
  echo "already running (pid $(cat logs/supervisor.pid)). use ./stop.sh first"; exit 0
fi
nohup zsh -c '
  while true; do
    npx tsx server/index.ts >> logs/server.log 2>&1
    echo "[supervisor] server exited $? at $(date), restarting in 2s" >> logs/server.log
    sleep 2
  done' > /dev/null 2>&1 &
echo $! > logs/supervisor.pid
nohup caffeinate -i -w $! > /dev/null 2>&1 &
for i in {1..20}; do curl -s localhost:${PORT:-4580}/api/health >/dev/null && break; sleep 1; done
echo "Chirp Isle running → http://127.0.0.1:4580  (log: logs/server.log)"
