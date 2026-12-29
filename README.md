# Robot Survival

Four-player cooperative arena robot survival for the Board tabletop console and modern web browsers.

Players control battle robots defending an industrial arena against waves of biomechanical monsters emerging from all four sides. Between waves, workshops in the top-left and top-right corners open for instant upgrades: place your robot onto any circular upgrade pad and the corner engineer performs the upgrade immediately.

## Features

- **1 to 4 Players Simultaneously**: Play together on a Board tabletop console using physical Robot Pieces, or in the browser with keyboard, mouse, touch, and USB/Bluetooth gamepads.
- **Multi-Side Monster Waves & Bosses**: 15 Campaign waves plus Endless Survival against Cyber-Crawlers, Acid Spitters, Siege Brutes, Hive Pods, Laser Hunters, Volatile Sappers, and three multi-phase Bosses (Apex Broodmother, Siege Behemoth, and Omega Overlord).
- **Corner Workshops**: Between every wave, Engineer Wren (Top-Left Offense Bay) upgrades Multi-Barrel, Plasma Core Damage, Rapid Cyclers, and Rocket Pods, while Engineer Bolt (Top-Right Tech Bay) upgrades Armor Plating, Energy Shields, Overdrive Motors, and Field Repair + EMP.
- **Instant Circle Upgrades**: Stepping onto an affordable upgrade circle welds the upgrade onto your robot immediately with zero modal menus.
- **Co-Op Field Reboot**: Stand inside a downed teammate's reboot circle to revive them without spending squad reserves.

## Controls

| Input | Move | Aim | EMP Shockwave | Menu Confirm |
|---|---|---|---|---|
| Board Robot Piece | Slide Robot Piece | Rotate Robot Piece | Lift & set down | Rest on button |
| Player 1 (WASD + Mouse) | W A S D | Mouse Cursor | Space, F, or Right-Click | Click or Space |
| Mouse Only | Move Cursor | Scroll / Smart Assist | Right-Click | Left-Click |
| Player 2 (Keyboard) | Arrow Keys | , / . | / or Enter | Enter |
| Gamepads (1 to 4) | Left Stick / D-Pad | Right Stick | X or RB | A |
| Touchscreen | Drag near Robot | Smart Assist | HUD / Double Tap | Tap |

Weapons fire automatically during active waves when monsters are present.

## Build & Run

Requires Node 23.6 or newer. Run builds outside cloud-synced folders when installing `node_modules`.

```bash
npm install
npm run dev            # Start local dev server (http://localhost:5198)
npm run check          # TypeScript type check
npm test               # Unit, campaign, input, and audio test suite
npm run build          # Build self-contained dist/index.html (no Board SDK)
npm run build:board    # Build Board device bundle (dist-board/)
npm run pack:board     # Package .webapp.zip (requires local model.tflite)
npm run push:board     # Pack, install on paired Board, and launch
```

## Layout

- `src/core/` — Deterministic simulation rules, waves, upgrades, bots, and persistence (DOM-free).
- `src/input/` — Unified input mapping for Board Pieces, touch, mouse, keyboards, and gamepads.
- `src/render/` — Canvas 2D renderer, custom sprite atlas, corner workshop visuals, VFX, and HUD.
- `src/audio/` — Procedural Web Audio sound effects and adaptive music tracks.
- `src/app/` — Screen state machine and platform lifecycle.
- `tests/` — Automated rules, 1-4 player campaign, input, audio, and Board save tests.

More architectural detail: [AGENTS.md](AGENTS.md) and [docs/](docs/).

## License

PolyForm Noncommercial License 1.0.0 with a commercial-use rider. See [LICENSE](LICENSE).

Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

Contact: [batesai.org](https://batesai.org) · help@batesai.org
