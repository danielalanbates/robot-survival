#!/bin/sh
# Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
# Build, pack, install, and launch Robot Survival on a paired Board console.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BC=$(command -v board-connect || true)
if [ -z "$BC" ] && [ -x "$HOME/.local/bin/board-connect" ]; then
  BC="$HOME/.local/bin/board-connect"
fi
if [ -z "$BC" ]; then
  echo "board-connect CLI not found. Install it from https://dev.board.fun/connect/install"
  exit 1
fi

ZIP=""
if [ "${REBUILD:-0}" != "1" ] && [ -d "$ROOT/release" ]; then
  ZIP=$(ls -t "$ROOT"/release/*.webapp.zip 2>/dev/null | head -n 1 || true)
fi

if [ -z "$ZIP" ]; then
  if [ -d "$ROOT/node_modules" ]; then
    node scripts/pack-board.mjs
    ZIP=$(ls -t *.webapp.zip | head -n 1)
  else
    TMP="/tmp/robot-survival-push-build"
    rm -rf "$TMP"
    mkdir -p "$TMP"
    tar -cf - --exclude=node_modules --exclude=.git --exclude=dist --exclude=dist-board --exclude=shots . | tar -xf - -C "$TMP"
    (
      cd "$TMP"
      npm install --no-audit --no-fund
      node scripts/pack-board.mjs
    )
    mkdir -p "$ROOT/release"
    BUILT=$(ls -t "$TMP"/*.webapp.zip | head -n 1)
    ZIP="$ROOT/release/robot-survival-board.webapp.zip"
    cp "$BUILT" "$ZIP"
    rm -rf "$TMP"
  fi
fi

if [ -n "${BOARD_HOST:-}" ]; then
  BOARD_FLAG="--board $BOARD_HOST"
else
  BOARD_FLAG=""
  "$BC" pair --name robot-survival-build
fi

echo "Installing $ZIP"
if [ -n "$BOARD_FLAG" ]; then
  "$BC" --board "$BOARD_HOST" install "$ZIP" --launch
else
  "$BC" install "$ZIP" --launch
fi

mkdir -p "$ROOT/release"
sleep 4
if [ -n "$BOARD_FLAG" ]; then
  "$BC" --board "$BOARD_HOST" screenshot --out "$ROOT/release/board-launch.png" || true
else
  "$BC" screenshot --out "$ROOT/release/board-launch.png" || true
fi
echo "Done."
