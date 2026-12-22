#!/bin/bash
# Double-click to play GUMPLE on this Mac as often as you like. Nothing reaches the live site.
cd "$(dirname "$0")" || exit 1
export PATH="$PWD/../.tools/node/bin:$PATH"
unset POSTGRES_URL DATABASE_URL VERCEL
export GUMPLE_PRACTICE=1
ADDRESS=http://localhost:3100/

if curl -s -o /dev/null "$ADDRESS"; then
  echo "The practice version is already running."
  [ "$1" = "--no-open" ] || open "$ADDRESS"
  exit 0
fi
rm -rf .data/practice # Start clean, with the latest questions.
if [ "$1" != "--no-open" ]; then
  (for _ in $(seq 60); do sleep 1; curl -s -o /dev/null "$ADDRESS" && open "$ADDRESS" && break; done) &
  echo "Starting GUMPLE. Your browser will open in a moment."
  echo "Leave this window open while you play. Close it to stop."
fi
exec node node_modules/next/dist/bin/next dev -p 3100
