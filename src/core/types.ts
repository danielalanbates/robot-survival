// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Core simulation data structures shared across rules, renderer, audio, and app.

export type Difficulty = 'cadet' | 'pilot' | 'ace';

export type UpgradeKey =
  | 'barrels'
  | 'damage'
  | 'firerate'
  | 'missiles'
  | 'armor'
  | 'shield'
  | 'turbo'
  | 'repair';

export type ShopCorner = 'left' | 'right';

export interface UpgradeSpec {
  key: UpgradeKey;
  corner: ShopCorner;
  x: number;
  y: number;
  name: string;
  shortName: string;
  blurb: string;
  maxLevel: number;
  baseCost: number;
  stepCost: number;
}

export type Loadout = Record<UpgradeKey, number>;

export type MonsterKind =
  | 'crawler'
  | 'spitter'
  | 'brute'
  | 'splitter'
  | 'sniper'
  | 'sapper'
  | 'mite';

export type BossKind = 'broodmother' | 'behemoth' | 'overlord';

export type GateSide = 'north' | 'south' | 'west' | 'east';

export interface Participant {
  slot: number;
  callsign: string;
  chassis: number;
  paint: number;
  crest: number;
  loadout: Loadout;
  scrap: number;
  emp: number;
  score: number;
}

export interface PilotInput {
  present: boolean;
  /** Target absolute coordinates when driven by Board Piece or pointer. */
  x?: number;
  y?: number;
  /** Delta movement when driven by keyboard, gamepad, or relative touch. */
  dx?: number;
  dy?: number;
  /** Aim angle in radians (0 = straight up/north). */
  aim?: number;
  /** Explicit point-to-aim target in arena coordinates (mouse twin-stick). */
  aimAtX?: number;
  aimAtY?: number;
  /** Trigger EMP shockwave this tick. */
  emp?: boolean;
  /** True when piloted via a physical Board Piece. */
  piece?: boolean;
  /** Auto-aim assist toward nearby threats when no manual turn is active. */
  assist?: boolean;
}

export interface Robot {
  slot: number;
  callsign: string;
  chassis: number;
  paint: number;
  crest: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aim: number;
  piece: boolean;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  shieldRegenT: number;
  invuln: number;
  alive: boolean;
  downed: boolean;
  downTimer: number;
  reviveProgress: number;
  respawnTimer: number;
  parked: boolean;
  idleTime: number;
  loadout: Loadout;
  scrap: number;
  emp: number;
  empCooldown: number;
  fireCooldown: number;
  missileCooldown: number;
  muzzleFlash: number;
  hitFlash: number;
  score: number;
  kills: number;
  shotsFired: number;
  shotsHit: number;
  upgradesBought: number;
  damageDealt: number;
  shopCooldowns: Partial<Record<UpgradeKey, number>>;
  activePad: UpgradeKey | null;
  lastPadNoticeUntil: number;
}

export interface Monster {
  id: number;
  kind: MonsterKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  damage: number;
  scrapValue: number;
  scoreValue: number;
  fireCooldown: number;
  chargeTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  laserTargetX: number;
  laserTargetY: number;
  laserTelegraph: number;
  stunTimer: number;
  hitFlash: number;
  age: number;
  lastDamagedBy: number;
}

export interface Boss {
  id: number;
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  radius: number;
  phase: 1 | 2 | 3;
  entering: boolean;
  attackTimer: number;
  summonTimer: number;
  laserAngle: number;
  laserTelegraph: number;
  laserFireTimer: number;
  hitFlash: number;
  age: number;
  lastDamagedBy: number;
}

export interface Bullet {
  id: number;
  owner: number;
  kind: 'plasma' | 'missile';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  life: number;
  pierce: number;
  targetId?: number;
}

export interface HostileShot {
  id: number;
  kind: 'acid' | 'orb' | 'sniper' | 'wave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  life: number;
}

export interface Pickup {
  id: number;
  kind: 'scrap' | 'repair' | 'overcharge';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  age: number;
  ttl: number;
}

export interface SpawnTelegraph {
  id: number;
  side: GateSide;
  x: number;
  y: number;
  kind: MonsterKind;
  timer: number;
  maxTimer: number;
}

export interface EngineerState {
  corner: ShopCorner;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  weldTimer: number;
  weldRobotSlot: number | null;
  callout: string;
  calloutUntil: number;
}

export type GamePhase = 'wave' | 'break' | 'boss' | 'cleared' | 'failed';

export type SimEvent =
  | { t: 'shoot'; slot: number; x: number; y: number; kind: 'plasma' | 'missile' }
  | { t: 'hit'; x: number; y: number; damage: number; boss?: boolean }
  | { t: 'kill'; x: number; y: number; kind: MonsterKind | BossKind; slot: number; score: number }
  | { t: 'explosion'; x: number; y: number; size: 'small' | 'med' | 'large' | 'huge'; color?: string }
  | { t: 'playerHit'; slot: number; x: number; y: number; shield: boolean }
  | { t: 'downed'; slot: number; x: number; y: number }
  | { t: 'revive'; slot: number; x: number; y: number }
  | { t: 'emp'; slot: number; x: number; y: number; radius: number }
  | { t: 'pickup'; slot: number; x: number; y: number; kind: Pickup['kind']; value: number }
  | { t: 'upgrade'; slot: number; key: UpgradeKey; level: number; x: number; y: number; corner: ShopCorner; engineerX: number; engineerY: number }
  | { t: 'shopDenied'; slot: number; key: UpgradeKey; reason: 'cost' | 'max'; x: number; y: number; corner: ShopCorner }
  | { t: 'waveStart'; wave: number; boss: boolean }
  | { t: 'waveClear'; wave: number }
  | { t: 'bossPhase'; phase: number; name: string }
  | { t: 'laser'; x1: number; y1: number; x2: number; y2: number };
