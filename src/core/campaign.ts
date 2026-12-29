// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Persistent player customization, settings, best scores, and save serialization.

import { CALLSIGNS, MAX_PLAYERS } from './const.ts';
import type { Difficulty, Loadout, Participant } from './types.ts';
import { emptyLoadout } from './upgrades.ts';
import type { World } from './world.ts';

export interface RobotProfile {
  slot: number;
  glyph: number | null;
  callsign: string;
  chassis: number;
  paint: number;
  crest: number;
}

export interface Settings {
  volume: number;
  music: boolean;
  shake: number;
  difficulty: Difficulty;
  colourIdx: number;
  shopBreakSec: number;
  smartAssist: boolean;
  fillBots: boolean;
  botTakeover: boolean;
  showDamage: boolean;
  showFps: boolean;
  reducedFlash: boolean;
  bombWindow: number;
  aimSensIdx: number;
  fingerIdx: number;
  padDeadIdx: number;
  rumble: boolean;
}

export const SHOP_BREAK_OPTIONS = [14, 18, 24] as const;
export const AIM_SENS = [0.75, 1, 1.35] as const;
export const FINGER_GAINS = [0.85, 1.15, 1.5] as const;
export const PAD_DEADS = [0.1, 0.18, 0.28] as const;

export interface CampaignSave {
  version: number;
  profiles: RobotProfile[];
  settings: Settings;
  bestWave: number;
  bestScore: number;
  endlessBestWave: number;
  wins: number;
  gamesPlayed: number;
}

const DEFAULT_CALLSIGNS = ['BOLT', 'SPARK', 'APEX', 'TITAN'];

export function newCampaign(): CampaignSave {
  return {
    version: 1,
    profiles: Array.from({ length: MAX_PLAYERS }, (_, slot) => ({
      slot,
      glyph: null,
      callsign: DEFAULT_CALLSIGNS[slot] ?? CALLSIGNS[slot],
      chassis: slot,
      paint: slot,
      crest: slot,
    })),
    settings: {
      volume: 0.5,
      music: true,
      shake: 0.85,
      difficulty: 'pilot',
      colourIdx: 0,
      shopBreakSec: 18,
      smartAssist: true,
      fillBots: false,
      botTakeover: false,
      showDamage: true,
      showFps: false,
      reducedFlash: false,
      bombWindow: 1,
      aimSensIdx: 1,
      fingerIdx: 1,
      padDeadIdx: 1,
      rumble: true,
    },
    bestWave: 0,
    bestScore: 0,
    endlessBestWave: 0,
    wins: 0,
    gamesPlayed: 0,
  };
}

export function participant(save: CampaignSave, slot: number, initialLoadout?: Loadout): Participant {
  const prof = save.profiles[slot] ?? {
    slot,
    glyph: null,
    callsign: DEFAULT_CALLSIGNS[slot] ?? 'BOLT',
    chassis: slot % 4,
    paint: slot % 6,
    crest: slot % 6,
  };
  return {
    slot,
    callsign: prof.callsign,
    chassis: prof.chassis,
    paint: prof.paint,
    crest: prof.crest,
    loadout: initialLoadout ? { ...initialLoadout } : emptyLoadout(),
    scrap: 24,
    emp: 2,
    score: 0,
  };
}

export function recordWorldResult(save: CampaignSave, world: World): void {
  save.gamesPlayed++;
  save.bestWave = Math.max(save.bestWave, world.wave);
  if (world.endless) save.endlessBestWave = Math.max(save.endlessBestWave, world.wave);
  const totalScore = world.robots.reduce((sum, r) => sum + r.score, 0);
  save.bestScore = Math.max(save.bestScore, totalScore);
  if (world.phase === 'cleared') save.wins++;
}

export function serialize(save: CampaignSave): string {
  return JSON.stringify(save);
}

export function parseCampaign(raw: string | null): CampaignSave {
  const base = newCampaign();
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Partial<CampaignSave>;
    if (typeof data !== 'object' || !data) return base;
    if (Array.isArray(data.profiles)) {
      for (let i = 0; i < MAX_PLAYERS; i++) {
        const p = data.profiles[i];
        if (!p || typeof p !== 'object') continue;
        base.profiles[i] = {
          slot: i,
          glyph: typeof p.glyph === 'number' ? p.glyph : null,
          callsign: typeof p.callsign === 'string' && p.callsign.length > 0 ? p.callsign.slice(0, 12) : base.profiles[i].callsign,
          chassis: typeof p.chassis === 'number' ? Math.abs(Math.floor(p.chassis)) % 4 : i,
          paint: typeof p.paint === 'number' ? Math.abs(Math.floor(p.paint)) % 6 : i,
          crest: typeof p.crest === 'number' ? Math.abs(Math.floor(p.crest)) % 6 : i,
        };
      }
    }
    if (data.settings && typeof data.settings === 'object') {
      base.settings = { ...base.settings, ...data.settings };
      base.settings.volume = Math.max(0, Math.min(1, Number(base.settings.volume) || 0.5));
      base.settings.shake = Math.max(0, Math.min(1, Number(base.settings.shake) ?? 0.85));
    }
    if (typeof data.bestWave === 'number') base.bestWave = Math.max(0, Math.floor(data.bestWave));
    if (typeof data.bestScore === 'number') base.bestScore = Math.max(0, Math.floor(data.bestScore));
    if (typeof data.endlessBestWave === 'number') base.endlessBestWave = Math.max(0, Math.floor(data.endlessBestWave));
    if (typeof data.wins === 'number') base.wins = Math.max(0, Math.floor(data.wins));
    if (typeof data.gamesPlayed === 'number') base.gamesPlayed = Math.max(0, Math.floor(data.gamesPlayed));
    return base;
  } catch {
    return base;
  }
}

export function loadWithBackup(primary: string | null, backup: string | null): CampaignSave {
  if (primary) {
    const parsed = parseCampaign(primary);
    if (parsed.gamesPlayed > 0 || parsed.bestScore > 0 || primary.includes('"profiles"')) return parsed;
  }
  return parseCampaign(backup);
}
