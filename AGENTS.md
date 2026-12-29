# AGENTS.md

Guide for AI assistants continuing Robot Survival.

## Workspace & Build Discipline

- Source of truth lives in Google Drive `Code/robot-survival` with `origin` at `https://github.com/danielalanbates/robot-survival`.
- Never run `npm install` or keep `node_modules` inside Google Drive or iCloud. Copy sources to a throwaway local directory (such as `/tmp/robot-survival-build`), run checks/builds there, and copy `dist/` or release zips back.
- Before committing or tagging: `npm run release:check`.
- Never add GitHub Actions workflows or use GitHub compute.
- Never commit `model.tflite`, `*.webapp.zip`, personal paths, tokens, or personal emails. Public contact is `help@batesai.org` and site is `https://batesai.org`.
- Every source file begins with `// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.`
- Zero emojis anywhere in UI, assets, or docs. Public files carry no dev notes or change-logs.

## Architecture Summary

- `src/core/World` (`src/core/world.ts`) runs deterministic 60 Hz simulation steps (`step(dt, inputs)`), handling multi-side wave spawning (`waves.ts`, `enemies.ts`), between-wave Shop Breaks (`phase === 'break'`), instant corner-circle upgrades (`upgrades.ts`), boss phases, co-op revives, and `SimEvent` emission. Zero DOM imports.
- `src/input/InputManager` (`src/input/manager.ts`) maps Board physical Robot Pieces (`glyph > 0`, 360-degree orientation aiming, glyph-first rebinding on lift, lift-and-drop EMP gesture), multi-touch, mouse, dual keyboards, and up to 4 gamepads into `PilotInput` objects. `#platform` resolves to `platform-web.ts` in browser builds and `platform-board.ts` (`@board.fun/web-sdk`) in `--mode board`.
- `src/render/Renderer` (`src/render/renderer.ts`) renders 1920x1080 graphics combining custom sprite assets (`src/assets/*.webp`, manifest in `src/render/art.ts`) with dynamic Canvas 2D workshop rings, welding arcs, visual upgrade attachments, particles, and HUD.
- `src/audio/Audio` (`src/audio/audio.ts`) synthesizes SFX and 4 looping tracks (`menu`, `combat`, `shop`, `boss`) in Web Audio under a modest gain ceiling (`0.42`).
- `src/app/App` (`src/app/app.ts`) drives screens (`title`, `lobby`, `play`, `paused`, `settings`, `codex`, `test`, `victory`, `failed`), piece dwell selection, mid-wave drop-in, and save persistence.

## Preview & Automation Hooks

- `?demo=4&wave=1` launches a 4-bot automated match at Wave 1.
- `?demo=4&wave=1&break=1` jumps straight to a Shop Break with 95 Scrap per robot for inspecting corner workshops.
- `?demo=4&wave=5` or `?demo=4&wave=10` previews Boss fights.
- `?screen=lobby`, `?screen=codex`, `?screen=settings` open those screens directly for headless screenshots.
- `window.robotSurvival.app.advance(seconds)` fast-forwards simulation in browser review tools.

## Detailed Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DESIGN.md](docs/DESIGN.md)
- [docs/BOARD_DEVICE.md](docs/BOARD_DEVICE.md)
- [docs/RELEASING.md](docs/RELEASING.md)
- [docs/ROADMAP.md](docs/ROADMAP.md)
- [docs/REFERENCES.md](docs/REFERENCES.md)
