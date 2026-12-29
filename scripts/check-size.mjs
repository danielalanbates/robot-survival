// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Verifies single-file web build stays within size budget.
import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const budgetKb = Number(process.env.BUDGET_KB ?? 1200);
const budgetGzipKb = Number(process.env.BUDGET_GZIP_KB ?? 850);
const file = 'dist/index.html';

if (!existsSync(file)) {
  console.error('FAIL dist/index.html missing');
  process.exit(1);
}
const html = readFileSync(file);
const kb = html.length / 1024;
const gzipKb = gzipSync(html).length / 1024;
console.log(`dist/index.html ${kb.toFixed(1)} KB raw, ${gzipKb.toFixed(1)} KB gzip (budgets ${budgetKb}/${budgetGzipKb} KB)`);

let failed = false;
if (kb > budgetKb) {
  console.error(`FAIL raw size ${kb.toFixed(1)} KB over ${budgetKb}`);
  failed = true;
}
if (gzipKb > budgetGzipKb) {
  console.error(`FAIL gzip size ${gzipKb.toFixed(1)} KB over ${budgetGzipKb}`);
  failed = true;
}
console.log(failed ? 'check-size: FAIL' : 'check-size: PASS');
process.exit(failed ? 1 : 0);
