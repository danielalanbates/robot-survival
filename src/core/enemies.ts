// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Monster archetype stats, boss descriptors, and spawn gate positions.

import { ARENA, H, W } from './const.ts';
import type { BossKind, GateSide, MonsterKind } from './types.ts';

export interface MonsterSpec {
  kind: MonsterKind;
  name: string;
  hp: number;
  radius: number;
  speed: number;
  damage: number;
  scrap: number;
  score: number;
  fireCooldown: number;
  blurb: string;
}

export const MONSTERS: Record<MonsterKind, MonsterSpec> = {
  crawler: {
    kind: 'crawler',
    name: 'Cyber-Crawler',
    hp: 26,
    radius: 21,
    speed: 195,
    damage: 1,
    scrap: 5,
    score: 50,
    fireCooldown: 0,
    blurb: 'Fast swarm arachnid that rushes the closest robot.',
  },
  mite: {
    kind: 'mite',
    name: 'Spore Mite',
    hp: 14,
    radius: 15,
    speed: 235,
    damage: 1,
    scrap: 3,
    score: 30,
    fireCooldown: 0,
    blurb: 'Small swarmling hatched when a Hive Pod bursts.',
  },
  spitter: {
    kind: 'spitter',
    name: 'Acid Spitter',
    hp: 42,
    radius: 24,
    speed: 122,
    damage: 1,
    scrap: 8,
    score: 90,
    fireCooldown: 2.35,
    blurb: 'Keeps mid-range distance and lobs corrosive plasma globs.',
  },
  brute: {
    kind: 'brute',
    name: 'Siege Brute',
    hp: 145,
    radius: 34,
    speed: 96,
    damage: 2,
    scrap: 16,
    score: 180,
    fireCooldown: 0,
    blurb: 'Armored juggernaut that telegraphs a charge lane and bull-rushes.',
  },
  splitter: {
    kind: 'splitter',
    name: 'Hive Pod',
    hp: 86,
    radius: 30,
    speed: 108,
    damage: 1,
    scrap: 12,
    score: 140,
    fireCooldown: 3.1,
    blurb: 'Volatile pod that splits into Spore Mites on defeat.',
  },
  sniper: {
    kind: 'sniper',
    name: 'Laser Hunter',
    hp: 58,
    radius: 23,
    speed: 112,
    damage: 2,
    scrap: 13,
    score: 150,
    fireCooldown: 3.4,
    blurb: 'Paints a crimson targeting line before firing a high-velocity lance.',
  },
  sapper: {
    kind: 'sapper',
    name: 'Volatile Sapper',
    hp: 36,
    radius: 22,
    speed: 170,
    damage: 2,
    scrap: 10,
    score: 120,
    fireCooldown: 0,
    blurb: 'Detonates in a blast wave on defeat or contact; chain-damages monsters.',
  },
};

export interface BossSpec {
  kind: BossKind;
  name: string;
  baseHp: number;
  radius: number;
  speed: number;
  scrapBonus: number;
  score: number;
  blurb: string;
}

export const BOSSES: Record<BossKind, BossSpec> = {
  broodmother: {
    kind: 'broodmother',
    name: 'Apex Broodmother',
    baseHp: 1750,
    radius: 76,
    speed: 92,
    scrapBonus: 55,
    score: 1500,
    blurb: 'Armored hive matriarch firing radial bursts and hatching swarm waves.',
  },
  behemoth: {
    kind: 'behemoth',
    name: 'Siege Behemoth',
    baseHp: 2950,
    radius: 86,
    speed: 74,
    scrapBonus: 80,
    score: 2600,
    blurb: 'Twin-cannon biomech warlord with sweeping siege beams and shockwaves.',
  },
  overlord: {
    kind: 'overlord',
    name: 'Omega Overlord',
    baseHp: 4400,
    radius: 92,
    speed: 88,
    scrapBonus: 120,
    score: 4200,
    blurb: 'Apex biomechanical dreadnought combining beam sweeps, barrages, and swarms.',
  },
};

/** Computes perimeter spawn coordinates strictly outside the Top-Left and Top-Right shop alcoves. */
export function gateSpawnPoint(side: GateSide, u: number): { x: number; y: number } {
  switch (side) {
    case 'north': {
      // North breach gate centered along top wall, strictly clear of corner workshops.
      const x = 760 + u * 400;
      return { x, y: ARENA.top - 4 };
    }
    case 'south': {
      const x = 720 + u * 480;
      return { x, y: ARENA.bottom + 4 };
    }
    case 'west': {
      const y = 475 + u * 260;
      return { x: ARENA.left - 4, y };
    }
    case 'east': {
      const y = 475 + u * 260;
      return { x: ARENA.right + 4, y };
    }
  }
}

export const ALL_SIDES: readonly GateSide[] = ['north', 'south', 'west', 'east'];
