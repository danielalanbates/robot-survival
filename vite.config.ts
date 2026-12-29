// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The Board console SDK is only bundled under `--mode board`; browser builds remain standalone.
export default defineConfig(({ mode }) => ({
  base: './',
  resolve: {
    alias: {
      '#platform': fileURLToPath(
        new URL(mode === 'board' ? './src/input/platform-board.ts' : './src/input/platform-web.ts', import.meta.url),
      ),
    },
  },
  build: {
    outDir: mode === 'board' ? 'dist-board' : 'dist',
    target: 'es2022',
    modulePreload: false,
    assetsInlineLimit: 1024 * 1024 * 10,
  },
  server: { port: 5198, strictPort: true, open: false },
  preview: { port: 5198, strictPort: true, open: false },
}));
