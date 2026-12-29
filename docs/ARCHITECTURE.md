# Architecture

## Layer Boundaries

| Layer | Directory | Dependencies | Responsibility |
|---|---|---|---|
| Simulation | `src/core/` | None | Pure rules, wave scheduler, corner shop logic, bot AI, persistence |
| Input | `src/input/` | `core/const`, `core/rng`, `core/types` | Board Pieces, touch, mouse, keyboards, gamepads, platform SDK bridge |
| Render | `src/render/` | `core`, `app/view` | 1920x1080 Canvas 2D renderer, sprite atlas, corner shops, HUD, screens |
| Audio | `src/audio/` | `core/const`, `core/types`, `core/world` | Procedural SFX (`32 kHz`) and adaptive music (`22.05 kHz`) |
| App | `src/app/` | All above | Screen state machine, lobby joining, pause/resume, save orchestration |
| Entry | `src/main.ts` | All above | Event listeners, Board SDK contact frame bridge, RAF loop |

## Corner Workshop Flow

1. When all monsters, telegraphs, and active bosses in a wave are defeated, `World.enterShopBreak()` sets `phase = 'break'`, awards wave-clear Scrap, restores 1 hull pip (and revives downed allies), and activates both Corner Engineers (`engineers.left` Wren, `engineers.right` Bolt).
2. Eight circular pads (`SHOP_RADIUS = 56`, spaced >= 144 px center-to-center) sit in the Top-Left Offense Bay (`barrels`, `damage`, `firerate`, `missiles`) and Top-Right Defense & Tech Bay (`armor`, `shield`, `turbo`, `repair`).
3. When any alive robot enters a pad radius and its per-pad repeat cooldown (`0.65s`) is zero, `World.tryInstantUpgrade()` deducts Scrap, increments `loadout[key]`, animates the corresponding Engineer across to weld with a live plasma beam, emits a `upgrade` `SimEvent`, and triggers audio/particles immediately.
4. Standing all active robots on the center-top `READY_PAD` (`960, 210`) for `0.9s` launches the next wave early; otherwise the timer starts the next wave automatically when it reaches zero.

## Custom Art Pipeline

All artwork in `src/assets/` (`arena_floor.webp`, `title_backdrop.webp`, 4 hero robot chassis, 2 workshop engineers, 6 monster types, and 2 boss sprites) and `assets/icon-512.png` was custom-generated with Nano Banana and clean-extracted into transparent RGBA assets. `vite.config.ts` sets `assetsInlineLimit` high enough to bundle all assets directly into the single-file `dist/index.html`.
