#!/bin/zsh
cd "$(dirname "$0")"
[ -f logs/supervisor.pid ] && kill "$(cat logs/supervisor.pid)" 2>/dev/null && rm logs/supervisor.pid
pkill -f "tsx server/index.ts" 2>/dev/null
./decider/stop.sh >/dev/null
echo "stopped"
