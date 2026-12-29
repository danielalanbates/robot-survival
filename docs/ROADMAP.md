# Roadmap & Pathways

Current state: v1.0.0 ready for browser release and Board device testing.

## Pathway 1: Board Console Hardware Verification (Next Priority)

1. Run `npm run push:board` when the Board console is awake on the LAN.
2. Open **Board Piece Test** from the Title screen, place all four physical Robot Pieces, and record their exact `glyphId` values and physical facing angle vs `orientation`.
3. Adjust `angleOffsetDeg` default in `src/input/manager.ts` if the physical Robot figurine's nose differs from the default `+90 deg` offset.
4. Playtest a 4-player session on the 23.8-inch tabletop glass to confirm pad circle spacing, lift-to-EMP feel, and speaker volume mix.
5. Promote the GitHub Release from pre-release to full release once verified on device.

## Pathway 2: Gameplay & Content Expansion

- Add an additional Boss archetype sprite (`Omega Overlord` bespoke top-down sprite) and extra elite monster variants (e.g., Shield Drone, Teleporter).
- Add unlockable Arena Layouts (Reactor Core, Foundry Bridge, Orbital Deck) with varied obstacle pillars.
- Add per-player end-of-wave Shop stats and custom Engineer dialogue variety.

## Pathway 3: Platform Reach

- Verify iPad/tablet multi-touch responsiveness alongside 4-finger tabletop play.
- Add Board OS session player profiles & avatar badges (`Board.session.getPlayers()`, `Board.avatar.forPlayer()`).
