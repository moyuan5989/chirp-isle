#!/bin/zsh
cd "$(dirname "$0")/.."
[ -f logs/decider.pid ] && kill "$(cat logs/decider.pid)" 2>/dev/null && rm logs/decider.pid
pkill -f "decider/server.py" 2>/dev/null
echo "decider stopped"
