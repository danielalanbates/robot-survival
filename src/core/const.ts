// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Core spatial constants, color palettes, shop geometry, and breach gates.

export const W = 1920;
export const H = 1080;
export const STEP = 1 / 60;
export const MAX_PLAYERS = 4;

export const ARENA = {
  left: 96,
  top: 86,
  right: W - 96,
  bottom: H - 104,
} as const;

export const CHASSIS_NAMES = ['Striker', 'Vanguard', 'Sentinel', 'Titan'] as const;
export const PAINT_NAMES = ['Factory', 'Hazard', 'Cobalt', 'Apex', 'Stealth', 'Reactor'] as const;
export const CREST_NAMES = ['Plasma', 'Cobalt', 'Solar', 'Ion', 'Emerald', 'Nova'] as const;
export const CREST_MOTTO = [
  'Hold the Line',
  'Zero Retreat',
  'Core Overdrive',
  'First to Breach',
  'Iron Squad',
  'Last Bot Standing',
] as const;
export const CALLSIGNS = [
  'BOLT', 'SPARK', 'APEX', 'PULSE', 'TORQUE', 'SERVO', 'AEGIS', 'NOVA',
  'VECTOR', 'VOLT', 'ANVIL', 'RIVET', 'ATLAS', 'STRIKER', 'VANGUARD', 'TITAN',
] as const;

export const PLAYER_PALETTES = [
  ['#ff5a52', '#3ebeff', '#ffd046', '#46e682'],
  ['#ff8828', '#3ebeff', '#ffe052', '#a984ff'],
  ['#ffb030', '#48c8ff', '#fff078', '#68f0b8'],
  ['#ff5a62', '#38e8d8', '#ffc668', '#ff80d8'],
] as const;

export let PLAYER_COLORS: readonly string[] = PLAYER_PALETTES[0];

export function setPlayerPalette(idx: number): void {
  PLAYER_COLORS = PLAYER_PALETTES[((idx % PLAYER_PALETTES.length) + PLAYER_PALETTES.length) % PLAYER_PALETTES.length];
}

export const SHOP_RADIUS = 50;
export const READY_PAD = { x: W / 2, y: 210, r: 52 } as const;

export const ENGINEER_HOMES = {
  left: { x: 76, y: 136, corner: 'left' as const, name: 'Wren', title: 'Offense Bay', color: '#ff9e3b' },
  right: { x: W - 76, y: 136, corner: 'right' as const, name: 'Bolt', title: 'Tech Bay', color: '#38dcff' },
} as const;

export const DEFAULT_SHOP_BREAK_SEC = 18;
export const SHOP_REBUY_COOLDOWN = 0.65;
export const MAX_EMP_CHARGES = 5;
export const REVIVE_RADIUS = 96;
export const REVIVE_TIME = 1.2;
export const PARK_AFTER = 2.4;

export function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}
