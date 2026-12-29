// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Corner workshop upgrade catalog, costs, and robot attribute formulas.

import { W } from './const.ts';
import type { Loadout, Robot, UpgradeKey, UpgradeSpec } from './types.ts';

export const UPGRADE_KEYS: readonly UpgradeKey[] = [
  'barrels',
  'damage',
  'firerate',
  'missiles',
  'armor',
  'shield',
  'turbo',
  'repair',
];

export const UPGRADES: Record<UpgradeKey, UpgradeSpec> = {
  damage: {
    key: 'damage',
    corner: 'left',
    x: 402,
    y: 134,
    name: 'Plasma Core',
    shortName: 'DAMAGE',
    blurb: '+25% cannon & rocket damage',
    maxLevel: 8,
    baseCost: 22,
    stepCost: 18,
  },
  barrels: {
    key: 'barrels',
    corner: 'left',
    x: 346,
    y: 248,
    name: 'Multi-Barrel',
    shortName: 'BARRELS',
    blurb: '+1 spread cannon barrel',
    maxLevel: 5,
    baseCost: 30,
    stepCost: 24,
  },
  missiles: {
    key: 'missiles',
    corner: 'left',
    x: 246,
    y: 338,
    name: 'Rocket Pods',
    shortName: 'ROCKETS',
    blurb: '+1 seeking missile per volley',
    maxLevel: 6,
    baseCost: 32,
    stepCost: 22,
  },
  firerate: {
    key: 'firerate',
    corner: 'left',
    x: 136,
    y: 386,
    name: 'Rapid Cyclers',
    shortName: 'FIRE RATE',
    blurb: '+20% weapon fire speed',
    maxLevel: 8,
    baseCost: 22,
    stepCost: 18,
  },
  shield: {
    key: 'shield',
    corner: 'right',
    x: W - 402,
    y: 134,
    name: 'Energy Shield',
    shortName: 'SHIELD',
    blurb: '+2 barrier pips & faster regen',
    maxLevel: 6,
    baseCost: 26,
    stepCost: 20,
  },
  armor: {
    key: 'armor',
    corner: 'right',
    x: W - 346,
    y: 248,
    name: 'Armor Plating',
    shortName: 'ARMOR',
    blurb: '+2 max hull & instant +2 repair',
    maxLevel: 8,
    baseCost: 22,
    stepCost: 18,
  },
  repair: {
    key: 'repair',
    corner: 'right',
    x: W - 246,
    y: 338,
    name: 'Field Repair',
    shortName: 'REPAIR+EMP',
    blurb: 'Full hull + shield & +1 EMP charge',
    maxLevel: 99,
    baseCost: 18,
    stepCost: 8,
  },
  turbo: {
    key: 'turbo',
    corner: 'right',
    x: W - 136,
    y: 386,
    name: 'Overdrive Motors',
    shortName: 'TURBO',
    blurb: '+12% move speed & +55px pull',
    maxLevel: 6,
    baseCost: 20,
    stepCost: 16,
  },
};

export function emptyLoadout(): Loadout {
  return {
    barrels: 0,
    damage: 0,
    firerate: 0,
    missiles: 0,
    armor: 0,
    shield: 0,
    turbo: 0,
    repair: 0,
  };
}

export function upgradeCost(key: UpgradeKey, currentLevel: number): number {
  const spec = UPGRADES[key];
  return spec.baseCost + currentLevel * spec.stepCost;
}

export function totalUpgradeLevels(loadout: Loadout): number {
  let total = 0;
  for (const k of UPGRADE_KEYS) {
    if (k !== 'repair') total += loadout[k];
  }
  return total;
}

export function robotMaxHull(loadout: Loadout): number {
  return 6 + loadout.armor * 2;
}

export function robotMaxShield(loadout: Loadout): number {
  return loadout.shield * 2;
}

export function robotMoveSpeed(loadout: Loadout): number {
  return 430 * (1 + loadout.turbo * 0.12);
}

export function robotMagnetRadius(loadout: Loadout): number {
  return 210 + loadout.turbo * 55;
}

export function robotDamageMult(loadout: Loadout): number {
  return 1 + loadout.damage * 0.25;
}

export function robotFireInterval(loadout: Loadout): number {
  return 0.22 / (1 + loadout.firerate * 0.2);
}

export function robotBarrelCount(loadout: Loadout): number {
  return 1 + loadout.barrels;
}

export function canAffordUpgrade(robot: Robot, key: UpgradeKey): boolean {
  const spec = UPGRADES[key];
  const level = robot.loadout[key];
  if (key === 'repair') {
    const needsHeal = robot.hull < robot.maxHull || robot.shield < robot.maxShield;
    const needsEmp = robot.emp < 5;
    if (!needsHeal && !needsEmp) return false;
  } else if (level >= spec.maxLevel) {
    return false;
  }
  return robot.scrap >= upgradeCost(key, level);
}
