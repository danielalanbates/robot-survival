// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Wave pacing definitions for Campaign (15 waves + 3 bosses) and Endless play.

import type { BossKind, GateSide, MonsterKind } from './types.ts';

export interface WaveCluster {
  delay: number;
  side: GateSide | 'all';
  kind: MonsterKind;
  count: number;
}

export interface WaveDef {
  wave: number;
  title: string;
  boss?: BossKind;
  clusters: WaveCluster[];
  clearScrapBonus: number;
}

const SIDES: readonly GateSide[] = ['north', 'east', 'south', 'west'];

export const CAMPAIGN_WAVES = 15;

export function buildWaveDef(wave: number): WaveDef {
  if (wave === 5) {
    return {
      wave,
      title: 'Hive Breach: Apex Broodmother',
      boss: 'broodmother',
      clearScrapBonus: 45,
      clusters: [
        { delay: 0.4, side: 'all', kind: 'crawler', count: 4 },
        { delay: 7, side: 'west', kind: 'spitter', count: 2 },
        { delay: 7, side: 'east', kind: 'spitter', count: 2 },
      ],
    };
  }
  if (wave === 10) {
    return {
      wave,
      title: 'Iron Assault: Siege Behemoth',
      boss: 'behemoth',
      clearScrapBonus: 65,
      clusters: [
        { delay: 0.4, side: 'all', kind: 'crawler', count: 4 },
        { delay: 8, side: 'north', kind: 'sniper', count: 2 },
        { delay: 8, side: 'south', kind: 'sapper', count: 2 },
      ],
    };
  }
  if (wave % 5 === 0 && wave >= 15) {
    const tier = Math.floor((wave - 15) / 5);
    return {
      wave,
      title: wave === 15 ? 'Final Siege: Omega Overlord' : `Overlord Surge ${tier + 1}`,
      boss: 'overlord',
      clearScrapBonus: 85 + tier * 20,
      clusters: [
        { delay: 0.4, side: 'all', kind: 'crawler', count: 4 + tier },
        { delay: 9, side: 'all', kind: 'sapper', count: 4 },
        { delay: 16, side: 'west', kind: 'sniper', count: 2 },
        { delay: 16, side: 'east', kind: 'sniper', count: 2 },
      ],
    };
  }

  const s0 = SIDES[(wave - 1) % 4];
  const s1 = SIDES[wave % 4];
  const s2 = SIDES[(wave + 1) % 4];
  const s3 = SIDES[(wave + 2) % 4];

  const clusters: WaveCluster[] = [];
  if (wave === 1) {
    return {
      wave,
      title: 'Perimeter Alert',
      clearScrapBonus: 28,
      clusters: [
        { delay: 0.4, side: 'north', kind: 'crawler', count: 4 },
        { delay: 1.8, side: 'south', kind: 'crawler', count: 4 },
        { delay: 4.5, side: 'west', kind: 'crawler', count: 3 },
        { delay: 4.5, side: 'east', kind: 'crawler', count: 3 },
      ],
    };
  }
  if (wave === 2) {
    return {
      wave,
      title: 'Acid Crossfire',
      clearScrapBonus: 32,
      clusters: [
        { delay: 0.4, side: 'all', kind: 'crawler', count: 8 },
        { delay: 3.5, side: 'west', kind: 'spitter', count: 2 },
        { delay: 3.5, side: 'east', kind: 'spitter', count: 2 },
        { delay: 7.5, side: 'north', kind: 'crawler', count: 5 },
        { delay: 7.5, side: 'south', kind: 'crawler', count: 5 },
      ],
    };
  }
  if (wave === 3) {
    return {
      wave,
      title: 'Heavy Vanguard',
      clearScrapBonus: 36,
      clusters: [
        { delay: 0.4, side: 'all', kind: 'crawler', count: 8 },
        { delay: 2.5, side: 'north', kind: 'brute', count: 1 },
        { delay: 2.5, side: 'south', kind: 'brute', count: 1 },
        { delay: 6.5, side: 'west', kind: 'spitter', count: 3 },
        { delay: 6.5, side: 'east', kind: 'spitter', count: 3 },
      ],
    };
  }
  if (wave === 4) {
    return {
      wave,
      title: 'Spore Surge',
      clearScrapBonus: 40,
      clusters: [
        { delay: 0.4, side: 'all', kind: 'crawler', count: 8 },
        { delay: 2.8, side: 'west', kind: 'splitter', count: 2 },
        { delay: 2.8, side: 'east', kind: 'splitter', count: 2 },
        { delay: 6.8, side: 'north', kind: 'brute', count: 1 },
        { delay: 6.8, side: 'south', kind: 'spitter', count: 3 },
      ],
    };
  }

  // Waves 6-9, 11-14, and endless 16+: dynamic escalating multi-side waves.
  const intensity = Math.min(20, wave);
  clusters.push({ delay: 0.4, side: 'all', kind: 'crawler', count: 8 + Math.floor(intensity * 0.7) });
  clusters.push({ delay: 3.0, side: s0, kind: 'spitter', count: 2 + Math.floor(intensity / 5) });
  clusters.push({ delay: 3.2, side: s2, kind: 'spitter', count: 2 + Math.floor(intensity / 5) });
  clusters.push({ delay: 5.5, side: s1, kind: 'brute', count: 1 + Math.floor(intensity / 6) });
  clusters.push({ delay: 5.8, side: s3, kind: 'splitter', count: 1 + Math.floor(intensity / 5) });
  if (wave >= 6) {
    clusters.push({ delay: 7.5, side: s0, kind: 'sapper', count: 2 + Math.floor(intensity / 6) });
    clusters.push({ delay: 8.2, side: s2, kind: 'sniper', count: 1 + Math.floor(intensity / 7) });
  }
  if (wave >= 8) {
    clusters.push({ delay: 10.2, side: 'all', kind: 'crawler', count: 8 + Math.floor(intensity * 0.5) });
    clusters.push({ delay: 11.4, side: s1, kind: 'sniper', count: 2 });
    clusters.push({ delay: 11.8, side: s3, kind: 'brute', count: 1 + Math.floor(intensity / 7) });
  }

  return {
    wave,
    title: wave <= 9 ? `Sector Surge ${wave}` : wave <= 14 ? `Meltdown Wave ${wave}` : `Endless Wave ${wave}`,
    clearScrapBonus: 34 + wave * 4,
    clusters,
  };
}
