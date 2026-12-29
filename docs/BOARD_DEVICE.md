# Board Device Integration

## Hardware Target

- **Console**: Board tabletop display (`1920x1080`, 23.8-inch capacitive multi-touch + PieceSense recognition).
- **Web SDK**: `@board.fun/web-sdk@1.0.0-beta.6.1`, `@board.fun/web-pack@1.0.0-beta.3`.
- **Piece Set Model**: Board Arcade (`model.tflite`, gitignored, obtained from https://dev.board.fun).

## Robot Piece Mapping

- `BoardContact.glyphId === 0` identifies finger touches; `glyphId > 0` identifies physical Pieces.
- Any physical Piece placed onto a Lobby pad (`ROBOT 1..4`) binds that Piece's `glyphId` to that slot (`seat.glyph`).
- If a Robot Piece is lifted (flicker during fast tabletop play, carrying to a corner shop circle, or lift-and-drop EMP gesture), `InputManager` preserves the robot for `0.85s` (`PIECE_GRACE`) and rebinds returning contacts by `glyphId` first, then nearest distance within `920px`.
- Lifting and setting down a Piece within `190px` (between `0.22s` and `0.58s`, or rotating >75 deg while lifted) triggers an **EMP Shockwave**.
- Board orientation (`0 deg = +X`) maps directly to turret aim (`aim = (angle + angleOffsetDeg) * PI / 180`), with a per-slot `Turret Offset (+90 deg)` toggle in the Lobby so players seated on any side of the table can align their physical Robot's facing effortlessly.

## Verification Checklist on Hardware

1. Pack with `npm run pack:board` and install with `npm run push:board` (`board-connect`).
2. Confirm physical Robot Pieces join Lobby pads cleanly and `Input Test` reports expected `glyphId` and `orientation`.
3. Confirm turret facing matches physical Robot Piece direction (adjust default `angleOffsetDeg` in `src/input/manager.ts` if hardware glyph offset differs).
4. Confirm sliding robots onto Top-Left and Top-Right circles triggers instant Engineer upgrades cleanly.
5. Verify 60 fps performance at `1920x1080` and modest speaker audio balance.
6. Verify OS Pause menu (`Restart Wave 1`, volume slider, Quit).
