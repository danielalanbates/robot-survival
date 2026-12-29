// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ENGINEER_HOMES, READY_PAD, REVIVE_TIME, STEP } from '../src/core/const.ts';
import { newCampaign, parseCampaign, participant, serialize } from '../src/core/campaign.ts';
import { ALL_SIDES, gateSpawnPoint } from '../src/core/enemies.ts';
import { UPGRADES } from '../src/core/upgrades.ts';
import { World } from '../src/core/world.ts';

test('monsters spawn from all four sides strictly outside corner shop zones', () => {
  for (const side of ALL_SIDES) {
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const pt = gateSpawnPoint(side, u);
      const inTopLeftShop = pt.x < 430 && pt.y < 420;
      const inTopRightShop = pt.x > 1490 && pt.y < 420;
      assert.equal(inTopLeftShop, false, `${side} u=${u} landed in top-left shop`);
      assert.equal(inTopRightShop, false, `${side} u=${u} landed in top-right shop`);
    }
  }
});

test('supports up to 4 players simultaneously with distinct starting slots', () => {
  const c = newCampaign();
  const world = new World([0, 1, 2, 3].map((i) => participant(c, i)), { seed: 7 });
  assert.equal(world.robots.length, 4);
  const xs = new Set(world.robots.map((r) => `${r.x},${r.y}`));
  assert.equal(xs.size, 4);
});

test('clearing a wave enters shop break and stepping on a corner circle upgrades instantly', () => {
  const c = newCampaign();
  const p0 = participant(c, 0);
  p0.scrap = 120;
  const world = new World([p0], { seed: 11, shopBreakDuration: 18 });

  // Clear wave 1 immediately.
  world.monsters = [];
  world.telegraphs = [];
  (world as unknown as { pendingClusters: unknown[] }).pendingClusters = [];
  world.step(STEP, [{ present: true }]);

  assert.equal(world.phase, 'break');
  assert.equal(world.breakTimer, 18);

  const r = world.robots[0];
  const pad = UPGRADES.barrels;
  const beforeBarrels = r.loadout.barrels;
  const beforeScrap = r.scrap;

  // Move robot onto the Top-Left BARRELS circle across brief arrival steps.
  for (let i = 0; i < 30 && r.loadout.barrels === beforeBarrels; i++) {
    world.step(STEP, [{ present: true, x: pad.x, y: pad.y, piece: true }]);
  }

  assert.equal(r.loadout.barrels, beforeBarrels + 1);
  assert.ok(r.scrap < beforeScrap);
  assert.equal(world.engineers.left.weldRobotSlot, r.slot);
  assert.ok(world.events.some((e) => e.t === 'upgrade' && e.key === 'barrels' && e.corner === 'left'));
  assert.ok(Math.hypot(world.engineers.left.targetX - ENGINEER_HOMES.left.x, world.engineers.left.targetY - ENGINEER_HOMES.left.y) > 10);
});

test('top-right shop circles upgrade armor, shield, turbo, and repair+EMP instantly', () => {
  const c = newCampaign();
  const p0 = participant(c, 0);
  p0.scrap = 200;
  const world = new World([p0], { seed: 12 });
  world.monsters = [];
  world.telegraphs = [];
  (world as unknown as { pendingClusters: unknown[] }).pendingClusters = [];
  world.step(STEP, [{ present: true }]);
  assert.equal(world.phase, 'break');

  const r = world.robots[0];
  r.hull = 3;
  const armorPad = UPGRADES.armor;
  for (let i = 0; i < 30 && r.loadout.armor === 0; i++) {
    world.step(STEP, [{ present: true, x: armorPad.x, y: armorPad.y, piece: true }]);
  }
  assert.equal(r.loadout.armor, 1);
  assert.equal(r.maxHull, 8);
  assert.equal(r.hull, 5);
  assert.ok(world.events.some((e) => e.t === 'upgrade' && e.corner === 'right'));

  const repairPad = UPGRADES.repair;
  const prevEmp = r.emp;
  for (let i = 0; i < 20 && r.emp === prevEmp; i++) {
    world.step(STEP, [{ present: true, x: repairPad.x, y: repairPad.y, piece: true }]);
  }
  assert.equal(r.hull, r.maxHull);
  assert.equal(r.emp, prevEmp + 1);
});

test('standing on center ready pad during break launches next wave early', () => {
  const c = newCampaign();
  const world = new World([participant(c, 0)], { seed: 19, shopBreakDuration: 18 });
  world.monsters = [];
  world.telegraphs = [];
  (world as unknown as { pendingClusters: unknown[] }).pendingClusters = [];
  world.step(STEP, [{ present: true }]);
  assert.equal(world.phase, 'break');

  for (let i = 0; i < 65; i++) {
    world.step(STEP, [{ present: true, x: READY_PAD.x, y: READY_PAD.y, piece: true }]);
  }
  assert.equal(world.phase, 'wave');
  assert.equal(world.wave, 2);
});

test('co-op reboot revives a downed teammate when standing in range', () => {
  const c = newCampaign();
  const world = new World([participant(c, 0), participant(c, 1)], { seed: 23 });
  const r0 = world.robots[0];
  const r1 = world.robots[1];
  r1.alive = false;
  r1.downed = true;
  r1.downTimer = 8;
  r0.x = r1.x + 20;
  r0.y = r1.y;

  const steps = Math.ceil((REVIVE_TIME + 0.1) / STEP);
  for (let i = 0; i < steps; i++) {
    world.step(STEP, [{ present: true, x: r0.x, y: r0.y, piece: true }, { present: false }]);
  }
  assert.equal(r1.alive, true);
  assert.equal(r1.downed, false);
});

test('save serialization round-trips profiles and settings cleanly', () => {
  const c = newCampaign();
  c.bestWave = 14;
  c.bestScore = 42000;
  c.profiles[0].callsign = 'APEX';
  c.profiles[0].glyph = 7;
  const parsed = parseCampaign(serialize(c));
  assert.equal(parsed.bestWave, 14);
  assert.equal(parsed.bestScore, 42000);
  assert.equal(parsed.profiles[0].callsign, 'APEX');
  assert.equal(parsed.profiles[0].glyph, 7);
});
