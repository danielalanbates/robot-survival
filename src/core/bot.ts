// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Autonomous computer pilot AI for demo mode, bot-fill teammates, and balance tests.

import { ARENA, READY_PAD, REVIVE_RADIUS } from './const.ts';
import { clamp, dist } from './rng.ts';
import type { PilotInput, Robot, UpgradeKey } from './types.ts';
import { canAffordUpgrade, UPGRADES, upgradeCost } from './upgrades.ts';
import type { World } from './world.ts';

const SHOP_PRIORITY: readonly UpgradeKey[] = [
  'repair',
  'barrels',
  'damage',
  'armor',
  'firerate',
  'shield',
  'missiles',
  'turbo',
];

export function botInput(world: World, slot: number): PilotInput {
  const r = world.robot(slot);
  if (!r) return { present: false };
  if (!r.alive) return { present: true, dx: 0, dy: 0, aim: r.aim };

  if (world.phase === 'break') {
    return shopBotInput(world, r);
  }
  return combatBotInput(world, r);
}

function shopBotInput(world: World, r: Robot): PilotInput {
  // Prioritize repair if hurt, then balanced offense/defense upgrades.
  let bestKey: UpgradeKey | null = null;
  for (const key of SHOP_PRIORITY) {
    if (key === 'repair' && r.hull > r.maxHull * 0.55 && r.emp >= 2) continue;
    if (canAffordUpgrade(r, key) && (r.shopCooldowns[key] ?? 0) <= 0) {
      bestKey = key;
      break;
    }
  }

  // If no priority upgrade affordable yet, check any affordable upgrade before ready pad.
  if (!bestKey) {
    for (const key of SHOP_PRIORITY) {
      if (key === 'repair' && r.hull >= r.maxHull && r.emp >= 3) continue;
      const cost = upgradeCost(key, r.loadout[key]);
      if (r.scrap >= cost && canAffordUpgrade(r, key)) {
        bestKey = key;
        break;
      }
    }
  }

  const target = bestKey ? UPGRADES[bestKey] : READY_PAD;
  const dx = target.x - r.x;
  const dy = target.y - r.y;
  const d = Math.hypot(dx, dy);
  return {
    present: true,
    dx: d > 8 ? dx / d : 0,
    dy: d > 8 ? dy / d : 0,
    aim: d > 8 ? Math.atan2(dx, -dy) : 0,
  };
}

function combatBotInput(world: World, r: Robot): PilotInput {
  let steerX = 0;
  let steerY = 0;

  // 1. Revive nearby downed teammate if reasonably safe.
  const downedAlly = world.robots.find((a) => a !== r && a.downed);
  if (downedAlly && dist(r.x, r.y, downedAlly.x, downedAlly.y) < 420) {
    const dx = downedAlly.x - r.x;
    const dy = downedAlly.y - r.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    if (d > REVIVE_RADIUS * 0.5) {
      steerX += (dx / d) * 1.4;
      steerY += (dy / d) * 1.4;
    }
  }

  // 2. Evade hostile projectiles and close monsters.
  let closeDangerCount = 0;
  for (const h of world.hostiles) {
    const d = dist(r.x, r.y, h.x, h.y);
    if (d < 170) {
      const rx = r.x - h.x;
      const ry = r.y - h.y;
      const mag = Math.max(1, Math.hypot(rx, ry));
      const w = (170 - d) / 60;
      steerX += (rx / mag) * w;
      steerY += (ry / mag) * w;
    }
  }

  let target: { x: number; y: number } | null = null;
  let bestThreatDist = Infinity;

  for (const m of world.monsters) {
    const d = dist(r.x, r.y, m.x, m.y);
    if (d < 180) closeDangerCount++;
    if (d < bestThreatDist) {
      bestThreatDist = d;
      target = m;
    }
    const safeR = m.kind === 'sapper' || m.kind === 'brute' ? 230 : 175;
    if (d < safeR) {
      const rx = r.x - m.x;
      const ry = r.y - m.y;
      const mag = Math.max(1, Math.hypot(rx, ry));
      const w = ((safeR - d) / safeR) * 2.2;
      steerX += (rx / mag) * w;
      steerY += (ry / mag) * w;
    }
  }

  if (world.boss) {
    const d = dist(r.x, r.y, world.boss.x, world.boss.y);
    if (!target || d < bestThreatDist * 1.15) target = world.boss;
    if (d < 300) {
      const rx = r.x - world.boss.x;
      const ry = r.y - world.boss.y;
      const mag = Math.max(1, Math.hypot(rx, ry));
      steerX += (rx / mag) * 2.0;
      steerY += (ry / mag) * 2.0;
    }
  }

  // 3. Collect nearby pickups when not threatened.
  if (closeDangerCount === 0 && world.pickups.length > 0) {
    let bestP = world.pickups[0];
    let pd = dist(r.x, r.y, bestP.x, bestP.y);
    for (let i = 1; i < world.pickups.length; i++) {
      const d = dist(r.x, r.y, world.pickups[i].x, world.pickups[i].y);
      if (d < pd) {
        pd = d;
        bestP = world.pickups[i];
      }
    }
    if (pd < 500) {
      const dx = bestP.x - r.x;
      const dy = bestP.y - r.y;
      const mag = Math.max(1, Math.hypot(dx, dy));
      steerX += (dx / mag) * 0.85;
      steerY += (dy / mag) * 0.85;
    }
  }

  // Keep clean tactical spacing from allied bots so squad fires in crossfire formation.
  for (const ally of world.robots) {
    if (ally === r || !ally.alive) continue;
    const ad = dist(r.x, r.y, ally.x, ally.y);
    if (ad < 125 && ad > 0.5) {
      const push = ((125 - ad) / 125) * 1.4;
      steerX += ((r.x - ally.x) / ad) * push;
      steerY += ((r.y - ally.y) / ad) * push;
    }
  }

  // 4. Gently gravitate away from hard corners/edges so monsters don't pin the bot.
  const cx = (ARENA.left + ARENA.right) / 2;
  const cy = (ARENA.top + ARENA.bottom) / 2;
  const edgePull = 0.0018;
  steerX += clamp((cx - r.x) * edgePull, -0.7, 0.7);
  steerY += clamp((cy - r.y) * edgePull, -0.7, 0.7);

  // Strafe tangentially around target for smooth arena kiting.
  if (target && Math.hypot(steerX, steerY) < 0.35) {
    const tx = target.x - r.x;
    const ty = target.y - r.y;
    const td = Math.max(1, Math.hypot(tx, ty));
    const dir = r.slot % 2 === 0 ? 1 : -1;
    steerX += (-ty / td) * 0.7 * dir;
    steerY += (tx / td) * 0.7 * dir;
  }

  const sm = Math.hypot(steerX, steerY);
  const dx = sm > 0.05 ? steerX / sm : 0;
  const dy = sm > 0.05 ? steerY / sm : 0;

  const aim = target ? Math.atan2(target.x - r.x, -(target.y - r.y)) : r.aim;
  const emp = closeDangerCount >= 4 || (r.hull <= 2 && closeDangerCount >= 2);

  return { present: true, dx, dy, aim, emp };
}
