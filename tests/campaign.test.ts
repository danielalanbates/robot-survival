// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { botInput } from '../src/core/bot.ts';
import { newCampaign, participant } from '../src/core/campaign.ts';
import { STEP } from '../src/core/const.ts';
import { World } from '../src/core/world.ts';

for (const players of [1, 2, 3, 4]) {
  test(`computer squad of ${players} clears waves 1-15 with corner shop upgrades`, () => {
    const campaign = newCampaign();
    const world = new World(
      Array.from({ length: players }, (_, i) => participant(campaign, i)),
      { seed: 100 + players, difficulty: 'pilot', shopBreakDuration: 8 },
    );

    const maxSteps = 60 * 60 * 14; // 14 minutes sim cap
    let steps = 0;
    let sawBreak = false;
    while ((world.phase === 'wave' || world.phase === 'break' || world.phase === 'boss') && steps < maxSteps) {
      if (world.phase === 'break') sawBreak = true;
      const inputs = world.robots.map((r) => botInput(world, r.slot));
      world.step(STEP, inputs);
      steps++;
    }

    assert.equal(sawBreak, true, 'expected at least one shop break between waves');
    assert.equal(world.phase, 'cleared', `squad of ${players} ended in ${world.phase} at wave ${world.wave}`);
    const totalUpgrades = world.robots.reduce((s, r) => s + r.upgradesBought, 0);
    assert.ok(totalUpgrades >= players * 3, `expected bots to purchase shop upgrades, got ${totalUpgrades}`);
  });
}
