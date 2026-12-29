// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Runs simulated 15-wave campaigns across 1-4 bot players and prints duration & upgrade metrics.
import { botInput } from '../src/core/bot.ts';
import { newCampaign, participant } from '../src/core/campaign.ts';
import { STEP } from '../src/core/const.ts';
import { World } from '../src/core/world.ts';

const seeds = Math.max(1, Number(process.argv[2] ?? 2));
const campaign = newCampaign();

for (const players of [1, 2, 3, 4]) {
  let clears = 0;
  let totalMinutes = 0;
  let totalUpgrades = 0;
  for (let s = 1; s <= seeds; s++) {
    const world = new World(
      Array.from({ length: players }, (_, i) => participant(campaign, i)),
      { seed: 500 + s * 17 + players, difficulty: 'pilot', shopBreakDuration: 10 },
    );
    let steps = 0;
    while ((world.phase === 'wave' || world.phase === 'break' || world.phase === 'boss') && steps < 60 * 60 * 15) {
      const inputs = world.robots.map((r) => botInput(world, r.slot));
      world.step(STEP, inputs);
      steps++;
    }
    if (world.phase === 'cleared') clears++;
    totalMinutes += world.time / 60;
    totalUpgrades += world.robots.reduce((sum, r) => sum + r.upgradesBought, 0);
  }
  console.log(
    `${players}P: ${clears}/${seeds} cleared · avg ${(totalMinutes / seeds).toFixed(1)} min · avg ${(totalUpgrades / seeds).toFixed(1)} upgrades`,
  );
}
