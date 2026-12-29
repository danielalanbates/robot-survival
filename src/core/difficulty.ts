// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Difficulty tuning parameters for Cadet, Pilot, and Ace modes.

import type { Difficulty } from './types.ts';

export interface DifficultySpec {
  id: Difficulty;
  label: string;
  blurb: string;
  enemyHp: number;
  enemySpeed: number;
  enemyFireCooldown: number;
  bossHp: number;
  reservesBonus: number;
  scrapMult: number;
  scoreMult: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultySpec> = {
  cadet: {
    id: 'cadet',
    label: 'Cadet',
    blurb: 'Gentler monsters, generous reserves, extra scrap',
    enemyHp: 0.82,
    enemySpeed: 0.9,
    enemyFireCooldown: 1.25,
    bossHp: 0.82,
    reservesBonus: 3,
    scrapMult: 1.2,
    scoreMult: 0.85,
  },
  pilot: {
    id: 'pilot',
    label: 'Pilot',
    blurb: 'Designed tabletop balance',
    enemyHp: 1,
    enemySpeed: 1,
    enemyFireCooldown: 1,
    bossHp: 1,
    reservesBonus: 0,
    scrapMult: 1,
    scoreMult: 1,
  },
  ace: {
    id: 'ace',
    label: 'Ace',
    blurb: 'Relentless swarms, tougher bosses, 1.5x score',
    enemyHp: 1.22,
    enemySpeed: 1.12,
    enemyFireCooldown: 0.84,
    bossHp: 1.24,
    reservesBonus: -1,
    scrapMult: 1,
    scoreMult: 1.5,
  },
};

export function nextDifficulty(d: Difficulty): Difficulty {
  return d === 'cadet' ? 'pilot' : d === 'pilot' ? 'ace' : 'cadet';
}
