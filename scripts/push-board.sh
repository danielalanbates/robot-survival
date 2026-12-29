#!/bin/sh
# Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
# Build, pack, install, and launch Robot Survival on a paired Board console.
set -eu
cd "$(dirname "$0")/.."

BC=$(command -v board-connect || true)
if [ -z "$BC" ] && [ -x "$HOME/.local/bin/board-connect" ]; then
  BC="$HOME/.local/bin/board-connect"
fi
if [ -z "$BC" ]; then
  echo "board-connect CLI not found. Install it from https://dev.board.fun/connect/install"
  exit 1
fi

if [ -n "${BOARD_HOST:-}" ]; then
  BOARD_FLAG="--board $BOARD_HOST"
else
  BOARD_FLAG=""
  "$BC" pair --name robot-survival-build
fi

node scripts/pack-board.mjs
ZIP=$(ls -t *.webapp.zip | head -n 1)
echo "Installing $ZIP"
if [ -n "$BOARD_FLAG" ]; then
  "$BC" --board "$BOARD_HOST" install "$ZIP" --launch
else
  "$BC" install "$ZIP" --launch
fi

mkdir -p release
cp "$ZIP" release/
sleep 4
if [ -n "$BOARD_FLAG" ]; then
  "$BC" --board "$BOARD_HOST" screenshot --out release/board-launch.png || true
else
  "$BC" screenshot --out release/board-launch.png || true
fi
echo "Done."
