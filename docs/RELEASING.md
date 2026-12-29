# Releasing

## Automated Verification Gates

Run `npm run release:check` in a clean build copy outside cloud-synced folders. It runs:

1. `npm run check` (`tsc --noEmit`)
2. `npm test` (simulation rules, 1-4 player campaign clears, input rebinding, audio zero-clip/zero-click, Board save fallback)
3. `npm run build` (single-file `dist/index.html`)
4. `npm run build:board` (`dist-board/`)
5. `node scripts/check-dist.mjs` (verifies web build contains zero `@board.fun` SDK code)
6. `node scripts/check-size.mjs` (size budget guard)
7. `node scripts/contrast-check.mjs` (WCAG color contrast across all 4 palettes)
8. `node scripts/perf-gate.mjs` (4-player Wave 15 Boss simulation budget)
9. `node scripts/balance.ts 1` (1-4 player campaign balance verification)
10. `node scripts/pack-board.mjs --dry-run` (verifies Board bundle + `model.tflite`)

## Publishing Targets

1. **GitHub Releases**: Attach `robot-survival-web-X.Y.Z.zip` (containing `dist/index.html`) and `robot-survival-board-X.Y.Z.webapp.zip` (when packed cleanly). Mark pre-release until Board hardware checks in `docs/BOARD_DEVICE.md` complete on a live console.
2. **batesai.org**: Copy `dist/index.html` to `public/robot-survival/index.html` in `danielalanbates/website`, add a product card and `/robot-survival/` sitemap entry, and open a PR.
3. **macOS App**: Update `/Applications/Robot Survival.app` with the latest self-contained `dist/index.html` and `icon-1024.png`.
