// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Headless Chrome screenshot tour capturing title, lobby, guide, settings, wave, shop break, and bosses.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const out = process.argv[2] ?? 'shots';
mkdirSync(out, { recursive: true });
const page = pathToFileURL(`${process.cwd()}/dist/index.html`).href;

const chromeCandidates = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'google-chrome',
  'chromium',
  'chromium-browser',
];
const chrome = chromeCandidates.find((c) => (c.includes('/') ? existsSync(c) : true));
if (!chrome) {
  console.error('FAIL Chrome/Chromium not found');
  process.exit(1);
}

const shots = [
  ['title', ''],
  ['lobby', '?screen=lobby'],
  ['codex', '?screen=codex'],
  ['settings', '?screen=settings'],
  ['wave1', '?demo=4&wave=1&advance=4.5'],
  ['shop-break', '?demo=4&wave=1&break=1&advance=1.5'],
  ['boss-wave5', '?demo=4&wave=5&advance=3.5'],
  ['boss-wave10', '?demo=4&wave=10&advance=3.5'],
];

for (const [name, query] of shots) {
  const file = `${out}/${name}.png`;
  try {
    execFileSync(
      chrome,
      [
        '--headless=new',
        '--mute-audio',
        '--disable-gpu-sandbox',
        '--no-sandbox',
        '--hide-scrollbars',
        '--window-size=1920,1080',
        '--virtual-time-budget=1200',
        `--screenshot=${file}`,
        `${page}${query}`,
      ],
      { stdio: 'pipe' },
    );
  } catch (err) {
    if (!existsSync(file) || statSync(file).size < 20000) throw err;
  }
  console.log(`wrote ${file}`);
}
console.log('screenshot-tour: PASS');
