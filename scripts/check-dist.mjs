// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Verifies the web build contains zero Board SDK code and both bundles exist.
import { existsSync, readFileSync } from 'node:fs';

const web = 'dist/index.html';
const board = 'dist-board/index.html';
let failed = false;

for (const f of [web, board]) {
  if (!existsSync(f)) {
    console.error(`FAIL missing ${f}`);
    failed = true;
  }
}

if (!failed) {
  const html = readFileSync(web, 'utf8');
  for (const needle of ['@board.fun', 'web-sdk', 'BoardContactPhase']) {
    if (html.includes(needle)) {
      console.error(`FAIL ${web} mentions ${needle}; web build must remain SDK-free`);
      failed = true;
    }
  }
  if (!html.includes('<script type="module">') || /<script[^>]+src=/.test(html)) {
    console.error('FAIL dist/index.html is not self-contained');
    failed = true;
  }
}
console.log(failed ? 'check-dist: FAIL' : 'check-dist: PASS');
process.exit(failed ? 1 : 0);
