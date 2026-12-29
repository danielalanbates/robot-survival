// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Performance gate: 4-player Boss Wave 15 must step cleanly well inside a 16.7ms frame budget.
import { botInput } from '../src/core/bot.ts';
import { newCampaign, participant } from '../src/core/campaign.ts';
import { STEP } from '../src/core/const.ts';
import { World } from '../src/core/world.ts';

const budgetMs = Number(process.env.PERF_STEP_MS ?? 6);
const campaign = newCampaign();
const world = new World(
  [0, 1, 2, 3].map((i) => {
    const p = participant(campaign, i);
    p.loadout = { barrels: 3, damage: 4, firerate: 4, missiles: 3, armor: 4, shield: 3, turbo: 3, repair: 0 };
    return p;
  }),
  { seed: 77, startWave: 15, difficulty: 'pilot' },
);

let guard = 0;
while (world.boss?.entering && guard++ < 60 * 15) world.step(STEP, []);

const steps = 60 * 30;
let ran = 0;
const start = performance.now();
for (let i = 0; i < steps && (world.phase === 'wave' || world.phase === 'boss'); i++) {
  const inputs = world.robots.map((r) => botInput(world, r.slot));
  world.step(STEP, inputs);
  ran++;
}
const elapsed = performance.now() - start;
const perStep = elapsed / Math.max(1, ran);
console.log(`wave 15 boss, 4 bots: ${perStep.toFixed(3)} ms/step over ${ran} steps (budget ${budgetMs} ms)`);
const fail = perStep > budgetMs || world.phase === 'failed';
console.log(fail ? 'perf-gate: FAIL' : 'perf-gate: PASS');
process.exit(fail ? 1 : 0);
