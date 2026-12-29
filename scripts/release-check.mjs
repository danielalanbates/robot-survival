// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Full automated verification checklist across typecheck, tests, bundles, gates, and balance.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const args = new Set(process.argv.slice(2));
const gates = [];

const run = (name, cmd) => {
  const started = Date.now();
  try {
    execFileSync(cmd[0], cmd.slice(1), { stdio: 'pipe', shell: false });
    gates.push([name, true, `${((Date.now() - started) / 1000).toFixed(1)}s`]);
  } catch (err) {
    gates.push([name, false, String(err.stderr || err.stdout || err.message).slice(-500)]);
  }
};

run('typecheck', [npm, 'run', 'check']);
run('tests', [npm, 'test']);
run('build web', [npm, 'run', 'build']);
run('build board', [npm, 'run', 'build:board']);
run('dist assertions', ['node', 'scripts/check-dist.mjs']);
run('size budget', ['node', 'scripts/check-size.mjs']);
run('contrast gate', ['node', 'scripts/contrast-check.mjs']);
run('perf gate', ['node', 'scripts/perf-gate.mjs']);
run('balance 1-4P', ['node', 'scripts/balance.ts', '1']);
if (!args.has('--skip-pack') && existsSync('model.tflite')) {
  run('board pack dry run', ['node', 'scripts/pack-board.mjs', '--dry-run']);
}

let failed = 0;
for (const [name, ok, detail] of gates) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
}
try {
  const hash = createHash('sha256').update(readFileSync('dist/index.html')).digest('hex');
  console.log(`dist/index.html sha256 ${hash}`);
} catch {
  // Missing dist already reported above.
}
process.exit(failed ? 1 : 0);
