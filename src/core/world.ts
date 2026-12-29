// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Main simulation World: robots, multi-side waves, corner workshop instant upgrades,
// bosses, pickups, EMP pulses, co-op revives, and deterministic event emission.

import {
  ARENA,
  DEFAULT_SHOP_BREAK_SEC,
  ENGINEER_HOMES,
  MAX_EMP_CHARGES,
  PARK_AFTER,
  READY_PAD,
  REVIVE_RADIUS,
  REVIVE_TIME,
  SHOP_RADIUS,
  SHOP_REBUY_COOLDOWN,
  W,
  H,
  wrapAngle,
} from './const.ts';
import { DIFFICULTIES } from './difficulty.ts';
import type { DifficultySpec } from './difficulty.ts';
import { ALL_SIDES, BOSSES, gateSpawnPoint, MONSTERS } from './enemies.ts';
import { clamp, dist, makeRng } from './rng.ts';
import type { Rng } from './rng.ts';
import type {
  Boss,
  BossKind,
  Bullet,
  Difficulty,
  EngineerState,
  GamePhase,
  HostileShot,
  Monster,
  MonsterKind,
  Participant,
  Pickup,
  PilotInput,
  Robot,
  SimEvent,
  SpawnTelegraph,
  UpgradeKey,
} from './types.ts';
import {
  canAffordUpgrade,
  robotBarrelCount,
  robotDamageMult,
  robotFireInterval,
  robotMagnetRadius,
  robotMaxHull,
  robotMaxShield,
  robotMoveSpeed,
  totalUpgradeLevels,
  UPGRADE_KEYS,
  UPGRADES,
  upgradeCost,
} from './upgrades.ts';
import { buildWaveDef, CAMPAIGN_WAVES } from './waves.ts';
import type { WaveDef } from './waves.ts';

interface PendingCluster {
  triggerTime: number;
  side: 'north' | 'south' | 'west' | 'east' | 'all';
  kind: MonsterKind;
  count: number;
}

export interface WorldOptions {
  seed?: number;
  difficulty?: Difficulty;
  endless?: boolean;
  startWave?: number;
  shopBreakDuration?: number;
}

export class World {
  readonly difficulty: Difficulty;
  readonly diffSpec: DifficultySpec;
  readonly endless: boolean;
  readonly shopBreakDuration: number;
  private rng: Rng;
  private nextId = 1;

  time = 0;
  wave = 1;
  waveTitle = '';
  waveTime = 0;
  phase: GamePhase = 'wave';
  breakTimer = 0;
  readyTimer = 0;
  reserves: number;

  robots: Robot[] = [];
  monsters: Monster[] = [];
  boss: Boss | null = null;
  bullets: Bullet[] = [];
  hostiles: HostileShot[] = [];
  pickups: Pickup[] = [];
  telegraphs: SpawnTelegraph[] = [];
  events: SimEvent[] = [];

  engineers: { left: EngineerState; right: EngineerState };
  private pendingClusters: PendingCluster[] = [];
  private currentWaveDef: WaveDef = buildWaveDef(1);
  private bossSpawnedForWave = false;
  private waveBannerUntil = 0;
  bannerText = '';
  bannerSub = '';
  bannerUntil = 0;
  killFeed: { text: string; until: number } | null = null;

  constructor(participants: Participant[], opts: WorldOptions = {}) {
    this.difficulty = opts.difficulty ?? 'pilot';
    this.diffSpec = DIFFICULTIES[this.difficulty];
    this.endless = opts.endless ?? false;
    this.shopBreakDuration = opts.shopBreakDuration ?? DEFAULT_SHOP_BREAK_SEC;
    this.rng = makeRng(opts.seed ?? 1);

    const count = Math.max(1, participants.length);
    this.reserves = Math.max(1, 3 + count * 2 + this.diffSpec.reservesBonus);

    const startPositions = this.spawnFormation(count);
    this.robots = participants.map((p, idx) => {
      const loadout = { ...p.loadout };
      const maxHull = robotMaxHull(loadout);
      const maxShield = robotMaxShield(loadout);
      return {
        slot: p.slot,
        callsign: p.callsign,
        chassis: p.chassis,
        paint: p.paint,
        crest: p.crest,
        x: startPositions[idx].x,
        y: startPositions[idx].y,
        vx: 0,
        vy: 0,
        aim: 0,
        piece: false,
        hull: maxHull,
        maxHull,
        shield: maxShield,
        maxShield,
        shieldRegenT: 0,
        invuln: 2.0,
        alive: true,
        downed: false,
        downTimer: 0,
        reviveProgress: 0,
        respawnTimer: 0,
        parked: false,
        idleTime: 0,
        loadout,
        scrap: p.scrap,
        emp: Math.max(1, Math.min(MAX_EMP_CHARGES, p.emp)),
        empCooldown: 0,
        fireCooldown: 0.25,
        missileCooldown: 1.2,
        muzzleFlash: 0,
        hitFlash: 0,
        score: p.score,
        kills: 0,
        shotsFired: 0,
        shotsHit: 0,
        upgradesBought: 0,
        damageDealt: 0,
        shopCooldowns: {},
        activePad: null,
        lastPadNoticeUntil: 0,
      };
    });

    this.engineers = {
      left: {
        corner: 'left',
        x: ENGINEER_HOMES.left.x,
        y: ENGINEER_HOMES.left.y,
        homeX: ENGINEER_HOMES.left.x,
        homeY: ENGINEER_HOMES.left.y,
        targetX: ENGINEER_HOMES.left.x,
        targetY: ENGINEER_HOMES.left.y,
        weldTimer: 0,
        weldRobotSlot: null,
        callout: '',
        calloutUntil: 0,
      },
      right: {
        corner: 'right',
        x: ENGINEER_HOMES.right.x,
        y: ENGINEER_HOMES.right.y,
        homeX: ENGINEER_HOMES.right.x,
        homeY: ENGINEER_HOMES.right.y,
        targetX: ENGINEER_HOMES.right.x,
        targetY: ENGINEER_HOMES.right.y,
        weldTimer: 0,
        weldRobotSlot: null,
        callout: '',
        calloutUntil: 0,
      },
    };

    const startWave = Math.max(1, opts.startWave ?? 1);
    this.beginWave(startWave);
  }

  private spawnFormation(count: number): { x: number; y: number }[] {
    const cx = W / 2;
    const cy = H / 2 + 20;
    if (count === 1) return [{ x: cx, y: cy }];
    if (count === 2) return [{ x: cx - 150, y: cy }, { x: cx + 150, y: cy }];
    if (count === 3) return [{ x: cx, y: cy - 100 }, { x: cx - 160, y: cy + 85 }, { x: cx + 160, y: cy + 85 }];
    return [
      { x: cx - 165, y: cy - 95 },
      { x: cx + 165, y: cy - 95 },
      { x: cx - 165, y: cy + 95 },
      { x: cx + 165, y: cy + 95 },
    ];
  }

  robot(slot: number): Robot | undefined {
    return this.robots.find((r) => r.slot === slot);
  }

  beginWave(waveNum: number): void {
    this.wave = waveNum;
    this.waveTime = 0;
    this.currentWaveDef = buildWaveDef(waveNum);
    this.waveTitle = this.currentWaveDef.title;
    this.phase = this.currentWaveDef.boss ? 'boss' : 'wave';
    this.bossSpawnedForWave = false;
    this.readyTimer = 0;
    this.hostiles = [];
    this.telegraphs = [];

    const playerScale = 1 + (this.robots.length - 1) * 0.35;
    this.pendingClusters = this.currentWaveDef.clusters.map((c) => ({
      triggerTime: c.delay,
      side: c.side,
      kind: c.kind,
      count: Math.max(1, Math.round(c.count * playerScale)),
    }));

    this.bannerText = `WAVE ${waveNum}`;
    this.bannerSub = this.currentWaveDef.title;
    this.bannerUntil = this.time + 2.6;
    this.waveBannerUntil = this.time + 2.6;
    this.events.push({ t: 'waveStart', wave: waveNum, boss: !!this.currentWaveDef.boss });

    if (this.currentWaveDef.boss) {
      this.spawnBoss(this.currentWaveDef.boss);
      this.bossSpawnedForWave = true;
    }
  }

  private spawnBoss(kind: BossKind): void {
    const spec = BOSSES[kind];
    const pCount = this.robots.length;
    const avgUp =
      this.robots.reduce((sum, r) => sum + totalUpgradeLevels(r.loadout), 0) / Math.max(1, pCount);
    const waveTier = Math.max(0, Math.floor((this.wave - 5) / 5));
    const hp = Math.round(
      spec.baseHp *
        (1 + 0.58 * (pCount - 1)) *
        (1 + 0.045 * avgUp) *
        (1 + 0.28 * waveTier) *
        this.diffSpec.bossHp,
    );
    this.boss = {
      id: this.nextId++,
      kind,
      name: spec.name,
      x: W / 2,
      y: ARENA.top - 90,
      vx: 0,
      vy: 0,
      angle: Math.PI,
      hp,
      maxHp: hp,
      radius: spec.radius,
      phase: 1,
      entering: true,
      attackTimer: 1.6,
      summonTimer: 9.0,
      laserAngle: Math.PI / 2,
      laserTelegraph: 0,
      laserFireTimer: 0,
      hitFlash: 0,
      age: 0,
      lastDamagedBy: 0,
    };
  }

  private queueClusterTelegraphs(cluster: PendingCluster): void {
    const sides = cluster.side === 'all' ? ALL_SIDES : [cluster.side];
    for (let i = 0; i < cluster.count; i++) {
      const side = sides[i % sides.length];
      const u = 0.14 + this.rng() * 0.72;
      const pt = gateSpawnPoint(side, u);
      this.telegraphs.push({
        id: this.nextId++,
        side,
        x: pt.x,
        y: pt.y,
        kind: cluster.kind,
        timer: 1.05 + (i % 3) * 0.18,
        maxTimer: 1.25,
      });
    }
  }

  private spawnMonster(kind: MonsterKind, x: number, y: number): void {
    const spec = MONSTERS[kind];
    const pScale = 1 + (this.robots.length - 1) * 0.18;
    const waveScale = 1 + (this.wave - 1) * 0.11;
    const hp = Math.round(spec.hp * pScale * waveScale * this.diffSpec.enemyHp);
    const speed = spec.speed * (1 + Math.min(0.35, (this.wave - 1) * 0.02)) * this.diffSpec.enemySpeed;

    this.monsters.push({
      id: this.nextId++,
      kind,
      x: clamp(x, ARENA.left + 8, ARENA.right - 8),
      y: clamp(y, ARENA.top + 8, ARENA.bottom - 8),
      vx: 0,
      vy: 0,
      angle: 0,
      hp,
      maxHp: hp,
      radius: spec.radius,
      speed,
      damage: spec.damage,
      scrapValue: Math.max(2, Math.round(spec.scrap * this.diffSpec.scrapMult)),
      scoreValue: Math.round(spec.score * this.diffSpec.scoreMult),
      fireCooldown: spec.fireCooldown > 0 ? (0.8 + this.rng() * spec.fireCooldown) * this.diffSpec.enemyFireCooldown : 0,
      chargeTimer: kind === 'brute' ? 2.4 + this.rng() * 1.4 : 0,
      chargeDirX: 0,
      chargeDirY: 0,
      laserTargetX: 0,
      laserTargetY: 0,
      laserTelegraph: 0,
      stunTimer: 0,
      hitFlash: 0,
      age: 0,
      lastDamagedBy: 0,
    });
  }

  step(dt: number, inputs: (PilotInput | undefined)[]): void {
    this.events = [];
    if (this.phase === 'cleared' || this.phase === 'failed') return;

    this.time += dt;
    this.waveTime += dt;

    const bySlot = new Map<number, PilotInput>();
    for (let i = 0; i < this.robots.length; i++) {
      const inp = inputs[i];
      if (inp) bySlot.set(this.robots[i].slot, inp);
    }

    this.updateRobots(dt, bySlot);
    this.updateEngineers(dt);

    if (this.phase === 'break') {
      this.stepBreak(dt);
      this.updatePickups(dt);
      return;
    }

    // Active combat wave or boss phase.
    this.stepSpawns(dt);
    this.updateMonsters(dt);
    if (this.boss) this.updateBoss(dt);
    this.updateBullets(dt);
    this.updateHostiles(dt);
    this.updatePickups(dt);

    // Check failure: all robots downed/dead and no reserves remain.
    const anyActive = this.robots.some((r) => r.alive);
    if (!anyActive && this.reserves <= 0 && this.robots.every((r) => r.respawnTimer <= 0 && !r.downed)) {
      this.phase = 'failed';
      this.bannerText = 'SQUAD OVERRUN';
      this.bannerSub = `Fell on Wave ${this.wave}`;
      this.bannerUntil = this.time + 5;
      return;
    }

    // Check wave completion.
    const waveClear =
      this.pendingClusters.length === 0 &&
      this.telegraphs.length === 0 &&
      this.monsters.length === 0 &&
      !this.boss &&
      (!this.currentWaveDef.boss || this.bossSpawnedForWave);

    if (waveClear) {
      this.events.push({ t: 'waveClear', wave: this.wave });
      if (!this.endless && this.wave >= CAMPAIGN_WAVES) {
        this.phase = 'cleared';
        this.bannerText = 'SECTOR SECURED';
        this.bannerSub = 'All 15 Waves Cleared';
        this.bannerUntil = this.time + 10;
        return;
      }
      this.enterShopBreak();
    }
  }

  private enterShopBreak(): void {
    this.phase = 'break';
    this.breakTimer = this.shopBreakDuration;
    this.readyTimer = 0;
    this.hostiles = [];
    this.bullets = [];

    const bonus = Math.round(this.currentWaveDef.clearScrapBonus * this.diffSpec.scrapMult);
    for (const r of this.robots) {
      r.scrap += bonus;
      // Revive downed robots freely on wave clear and restore 1 hull pip.
      if (!r.alive) {
        r.alive = true;
        r.downed = false;
        r.hull = Math.max(2, Math.ceil(r.maxHull * 0.5));
        r.shield = r.maxShield;
        r.invuln = 1.5;
      } else {
        r.hull = Math.min(r.maxHull, r.hull + 1);
        r.shield = r.maxShield;
      }
      r.shopCooldowns = {};
      r.activePad = null;
    }

    this.engineers.left.callout = 'OFFENSE BAY OPEN!';
    this.engineers.left.calloutUntil = this.time + 3.0;
    this.engineers.right.callout = 'TECH BAY OPEN!';
    this.engineers.right.calloutUntil = this.time + 3.0;

    this.bannerText = `WAVE ${this.wave} CLEARED`;
    this.bannerSub = `Visit Top-Left & Top-Right Shops (+${bonus} Scrap)`;
    this.bannerUntil = this.time + 3.2;
  }

  private stepBreak(dt: number): void {
    this.breakTimer = Math.max(0, this.breakTimer - dt);

    // Check Upgrade Circles for every living robot — instant engineer upgrade on contact!
    for (const r of this.robots) {
      if (!r.alive) continue;
      for (const k of UPGRADE_KEYS) {
        const cd = r.shopCooldowns[k] ?? 0;
        if (cd > 0) r.shopCooldowns[k] = Math.max(0, cd - dt);
      }

      let standingPad: UpgradeKey | null = null;
      for (const key of UPGRADE_KEYS) {
        const pad = UPGRADES[key];
        if (dist(r.x, r.y, pad.x, pad.y) <= SHOP_RADIUS) {
          standingPad = key;
          break;
        }
      }
      r.activePad = standingPad;

      if (standingPad) {
        const cd = r.shopCooldowns[standingPad] ?? 0;
        if (cd <= 0) {
          this.tryInstantUpgrade(r, standingPad);
        }
      }
    }

    // Center Ready Pad lets all living players launch next wave early when standing on it.
    const aliveRobots = this.robots.filter((r) => r.alive);
    const allReady =
      aliveRobots.length > 0 &&
      aliveRobots.every((r) => dist(r.x, r.y, READY_PAD.x, READY_PAD.y) <= READY_PAD.r + 12);

    if (allReady) {
      this.readyTimer += dt;
      if (this.readyTimer >= 0.9) {
        this.beginWave(this.wave + 1);
        return;
      }
    } else {
      this.readyTimer = Math.max(0, this.readyTimer - dt * 2);
    }

    if (this.breakTimer <= 0) {
      this.beginWave(this.wave + 1);
    }
  }

  private tryInstantUpgrade(r: Robot, key: UpgradeKey): void {
    const spec = UPGRADES[key];
    const current = r.loadout[key];
    const cost = upgradeCost(key, current);
    const eng = this.engineers[spec.corner];

    if (key !== 'repair' && current >= spec.maxLevel) {
      if (this.time > r.lastPadNoticeUntil) {
        r.lastPadNoticeUntil = this.time + 1.0;
        eng.callout = `${spec.shortName} MAXED`;
        eng.calloutUntil = this.time + 1.4;
        this.events.push({ t: 'shopDenied', slot: r.slot, key, reason: 'max', x: spec.x, y: spec.y, corner: spec.corner });
      }
      return;
    }

    if (!canAffordUpgrade(r, key)) {
      if (this.time > r.lastPadNoticeUntil) {
        r.lastPadNoticeUntil = this.time + 0.9;
        if (key === 'repair' && r.hull >= r.maxHull && r.shield >= r.maxShield && r.emp >= MAX_EMP_CHARGES) {
          eng.callout = 'ALL SYSTEMS FULL';
        } else {
          eng.callout = `NEED ${cost} SCRAP`;
          this.events.push({ t: 'shopDenied', slot: r.slot, key, reason: 'cost', x: spec.x, y: spec.y, corner: spec.corner });
        }
        eng.calloutUntil = this.time + 1.3;
      }
      return;
    }

    // Instant upgrade executed by corner engineer!
    r.scrap -= cost;
    r.loadout[key] = current + 1;
    r.upgradesBought++;
    r.shopCooldowns[key] = SHOP_REBUY_COOLDOWN;

    if (key === 'armor') {
      r.maxHull = robotMaxHull(r.loadout);
      r.hull = Math.min(r.maxHull, r.hull + 2);
    } else if (key === 'shield') {
      r.maxShield = robotMaxShield(r.loadout);
      r.shield = r.maxShield;
    } else if (key === 'repair') {
      r.hull = r.maxHull;
      r.shield = r.maxShield;
      r.emp = Math.min(MAX_EMP_CHARGES, r.emp + 1);
    }

    eng.targetX = clamp(spec.x + (spec.corner === 'left' ? -52 : 52), ARENA.left + 20, ARENA.right - 20);
    eng.targetY = clamp(spec.y - 46, ARENA.top + 20, ARENA.bottom - 20);
    eng.weldTimer = 0.48;
    eng.weldRobotSlot = r.slot;
    eng.callout = key === 'repair' ? 'REPAIRED +1 EMP' : `WELDED ${spec.shortName}`;
    eng.calloutUntil = this.time + 1.4;

    this.events.push({
      t: 'upgrade',
      slot: r.slot,
      key,
      level: r.loadout[key],
      x: r.x,
      y: r.y,
      corner: spec.corner,
      engineerX: eng.x,
      engineerY: eng.y,
    });
  }

  private updateEngineers(dt: number): void {
    for (const corner of ['left', 'right'] as const) {
      const eng = this.engineers[corner];
      if (eng.weldTimer > 0) {
        eng.weldTimer = Math.max(0, eng.weldTimer - dt);
        if (eng.weldTimer <= 0) {
          eng.weldRobotSlot = null;
          eng.targetX = eng.homeX;
          eng.targetY = eng.homeY;
        }
      } else {
        eng.targetX = eng.homeX;
        eng.targetY = eng.homeY;
      }
      const lerp = 1 - Math.exp(-14 * dt);
      eng.x += (eng.targetX - eng.x) * lerp;
      eng.y += (eng.targetY - eng.y) * lerp;
    }
  }

  private stepSpawns(dt: number): void {
    while (this.pendingClusters.length > 0 && this.waveTime >= this.pendingClusters[0].triggerTime) {
      const next = this.pendingClusters.shift()!;
      this.queueClusterTelegraphs(next);
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.timer -= dt;
      if (t.timer <= 0) {
        this.telegraphs.splice(i, 1);
        this.spawnMonster(t.kind, t.x, t.y);
      }
    }
  }

  private updateRobots(dt: number, inputs: Map<number, PilotInput>): void {
    for (const r of this.robots) {
      r.muzzleFlash = Math.max(0, r.muzzleFlash - dt * 8);
      r.hitFlash = Math.max(0, r.hitFlash - dt * 5);
      r.invuln = Math.max(0, r.invuln - dt);
      r.empCooldown = Math.max(0, r.empCooldown - dt);

      if (!r.alive) {
        if (r.downed) {
          r.downTimer -= dt;
          if (r.downTimer <= 0) {
            r.downed = false;
            if (this.reserves > 0) r.respawnTimer = 2.0;
          }
        } else if (r.respawnTimer > 0) {
          r.respawnTimer -= dt;
          if (r.respawnTimer <= 0 && this.reserves > 0) {
            this.reserves--;
            r.alive = true;
            r.hull = r.maxHull;
            r.shield = r.maxShield;
            r.invuln = 2.5;
            this.events.push({ t: 'revive', slot: r.slot, x: r.x, y: r.y });
          }
        }
        continue;
      }

      // Shield recharge when undamaged for a few seconds.
      if (r.shield < r.maxShield) {
        r.shieldRegenT -= dt;
        if (r.shieldRegenT <= 0) {
          r.shield++;
          r.shieldRegenT = Math.max(1.4, 4.2 - r.loadout.shield * 0.45);
        }
      }

      const inp = inputs.get(r.slot);
      if (inp) {
        r.piece = !!inp.piece;
        if (inp.present) {
          r.idleTime = 0;
          r.parked = false;
        } else {
          r.idleTime += dt;
          if (r.idleTime >= PARK_AFTER) r.parked = true;
        }

        const speed = robotMoveSpeed(r.loadout);
        if (inp.x !== undefined && inp.y !== undefined) {
          const tx = clamp(inp.x, ARENA.left, ARENA.right);
          const ty = clamp(inp.y, ARENA.top, ARENA.bottom);
          const d = dist(r.x, r.y, tx, ty);
          if (r.piece) {
            // Physical piece tracks swiftly under the hand while staying smooth.
            const step = Math.min(d, Math.max(960 * dt, d * 18 * dt));
            if (d > 0.5) {
              r.vx = ((tx - r.x) / d) * (step / Math.max(dt, 0.001));
              r.vy = ((ty - r.y) / d) * (step / Math.max(dt, 0.001));
              r.x += ((tx - r.x) / d) * step;
              r.y += ((ty - r.y) / d) * step;
            } else {
              r.vx = 0;
              r.vy = 0;
            }
          } else {
            const maxStep = speed * 1.35 * dt;
            if (d > 2) {
              const step = Math.min(d, maxStep);
              r.vx = ((tx - r.x) / d) * (step / Math.max(dt, 0.001));
              r.vy = ((ty - r.y) / d) * (step / Math.max(dt, 0.001));
              r.x += ((tx - r.x) / d) * step;
              r.y += ((ty - r.y) / d) * step;
            } else {
              r.vx = 0;
              r.vy = 0;
            }
          }
        } else if (inp.dx || inp.dy) {
          const mag = Math.hypot(inp.dx ?? 0, inp.dy ?? 0);
          const nx = mag > 1 ? (inp.dx ?? 0) / mag : inp.dx ?? 0;
          const ny = mag > 1 ? (inp.dy ?? 0) / mag : inp.dy ?? 0;
          r.vx = nx * speed;
          r.vy = ny * speed;
          r.x = clamp(r.x + r.vx * dt, ARENA.left, ARENA.right);
          r.y = clamp(r.y + r.vy * dt, ARENA.top, ARENA.bottom);
        } else {
          r.vx *= 0.8;
          r.vy *= 0.8;
        }

        // Aim turret.
        if (inp.aimAtX !== undefined && inp.aimAtY !== undefined) {
          const dx = inp.aimAtX - r.x;
          const dy = inp.aimAtY - r.y;
          if (Math.hypot(dx, dy) > 8) {
            r.aim = Math.atan2(dx, -dy);
          }
        } else if (inp.aim !== undefined) {
          r.aim = wrapAngle(inp.aim);
        }

        if (inp.assist && this.phase !== 'break') {
          const target = this.nearestThreat(r.x, r.y);
          if (target) {
            const desired = Math.atan2(target.x - r.x, -(target.y - r.y));
            const diff = wrapAngle(desired - r.aim);
            if (Math.abs(diff) < 0.7 || inp.aim === undefined) {
              r.aim = wrapAngle(r.aim + diff * Math.min(1, dt * 10));
            }
          }
        }

        if (inp.emp && this.phase !== 'break') {
          this.triggerEmp(r);
        }
      }

      // Co-op Field Revive check: standing near a downed teammate revives them!
      for (const ally of this.robots) {
        if (ally === r || !ally.downed) continue;
        if (dist(r.x, r.y, ally.x, ally.y) <= REVIVE_RADIUS) {
          ally.reviveProgress += dt;
          if (ally.reviveProgress >= REVIVE_TIME) {
            ally.downed = false;
            ally.alive = true;
            ally.reviveProgress = 0;
            ally.hull = Math.max(2, Math.ceil(ally.maxHull * 0.55));
            ally.shield = ally.maxShield;
            ally.invuln = 2.4;
            r.score += 150;
            this.events.push({ t: 'revive', slot: ally.slot, x: ally.x, y: ally.y });
          }
        } else {
          ally.reviveProgress = Math.max(0, ally.reviveProgress - dt * 0.5);
        }
      }

      // Weapons fire automatically during active waves/bosses when threats exist.
      if (this.phase !== 'break' && (this.monsters.length > 0 || this.boss)) {
        this.fireWeapons(r, dt);
      }
    }
  }

  private nearestThreat(x: number, y: number): { x: number; y: number; id: number } | null {
    let best: { x: number; y: number; id: number } | null = null;
    let bd = Infinity;
    for (const m of this.monsters) {
      const d = dist(x, y, m.x, m.y);
      if (d < bd) {
        bd = d;
        best = m;
      }
    }
    if (this.boss) {
      const d = dist(x, y, this.boss.x, this.boss.y);
      if (d < bd) best = this.boss;
    }
    return best;
  }

  private fireWeapons(r: Robot, dt: number): void {
    r.fireCooldown -= dt;
    if (r.fireCooldown <= 0) {
      r.fireCooldown = robotFireInterval(r.loadout);
      const barrels = robotBarrelCount(r.loadout);
      const dmg = Math.round(14 * robotDamageMult(r.loadout));
      const spreadStep = 0.085;
      const baseAngle = r.aim;

      for (let i = 0; i < barrels; i++) {
        const offset = (i - (barrels - 1) / 2) * spreadStep;
        const a = baseAngle + offset;
        const dirX = Math.sin(a);
        const dirY = -Math.cos(a);
        const muzzleX = r.x + dirX * 26;
        const muzzleY = r.y + dirY * 26;
        const speed = 940;
        this.bullets.push({
          id: this.nextId++,
          owner: r.slot,
          kind: 'plasma',
          x: muzzleX,
          y: muzzleY,
          vx: dirX * speed,
          vy: dirY * speed,
          damage: dmg,
          radius: 7 + Math.min(4, r.loadout.damage * 0.5),
          life: 1.45,
          pierce: r.loadout.damage >= 4 ? 1 : 0,
        });
        r.shotsFired++;
      }
      r.muzzleFlash = 1;
      this.events.push({ t: 'shoot', slot: r.slot, x: r.x, y: r.y, kind: 'plasma' });
    }

    if (r.loadout.missiles > 0) {
      r.missileCooldown -= dt;
      if (r.missileCooldown <= 0) {
        r.missileCooldown = Math.max(0.7, 1.8 - r.loadout.firerate * 0.08);
        const count = r.loadout.missiles;
        const dmg = Math.round(28 * robotDamageMult(r.loadout));
        for (let i = 0; i < count; i++) {
          const fan = (i - (count - 1) / 2) * 0.25;
          const a = r.aim + fan;
          const target = this.nearestThreat(r.x, r.y);
          this.bullets.push({
            id: this.nextId++,
            owner: r.slot,
            kind: 'missile',
            x: r.x + Math.sin(a) * 20,
            y: r.y - Math.cos(a) * 20,
            vx: Math.sin(a) * 560,
            vy: -Math.cos(a) * 560,
            damage: dmg,
            radius: 10,
            life: 2.6,
            pierce: 0,
            targetId: target?.id,
          });
          r.shotsFired++;
        }
        this.events.push({ t: 'shoot', slot: r.slot, x: r.x, y: r.y, kind: 'missile' });
      }
    }
  }

  triggerEmp(r: Robot): boolean {
    if (!r.alive || r.emp <= 0 || r.empCooldown > 0) return false;
    r.emp--;
    r.empCooldown = 0.65;
    r.invuln = Math.max(r.invuln, 0.9);
    const radius = 340;
    this.events.push({ t: 'emp', slot: r.slot, x: r.x, y: r.y, radius });

    // Clear enemy shots in radius.
    this.hostiles = this.hostiles.filter((h) => dist(r.x, r.y, h.x, h.y) > radius);

    // Damage & stun nearby monsters safely against recursive chain-detonations/splits.
    const empVictims = this.monsters.filter((m) => dist(r.x, r.y, m.x, m.y) <= radius);
    for (const m of empVictims) {
      const idx = this.monsters.indexOf(m);
      if (idx < 0) continue;
      const d = dist(r.x, r.y, m.x, m.y);
      m.stunTimer = Math.max(m.stunTimer, 1.3);
      const push = d > 1 ? 120 / d : 1;
      m.x = clamp(m.x + (m.x - r.x) * push, ARENA.left, ARENA.right);
      m.y = clamp(m.y + (m.y - r.y) * push, ARENA.top, ARENA.bottom);
      this.damageMonster(m, idx, 75 + r.loadout.damage * 14, r.slot);
    }
    if (this.boss && dist(r.x, r.y, this.boss.x, this.boss.y) <= radius + this.boss.radius) {
      this.damageBoss(95 + r.loadout.damage * 16, r.slot);
    }
    return true;
  }

  private updateMonsters(dt: number): void {
    const aliveRobots = this.robots.filter((r) => r.alive);

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      m.age += dt;
      m.hitFlash = Math.max(0, m.hitFlash - dt * 6);
      if (m.stunTimer > 0) {
        m.stunTimer = Math.max(0, m.stunTimer - dt);
        continue;
      }

      if (aliveRobots.length === 0) continue;
      let target = aliveRobots[0];
      let bd = dist(m.x, m.y, target.x, target.y);
      for (let j = 1; j < aliveRobots.length; j++) {
        const d = dist(m.x, m.y, aliveRobots[j].x, aliveRobots[j].y);
        if (d < bd) {
          bd = d;
          target = aliveRobots[j];
        }
      }

      const dx = target.x - m.x;
      const dy = target.y - m.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / d;
      const ny = dy / d;

      if (m.kind === 'brute') {
        m.chargeTimer -= dt;
        if (m.chargeTimer <= 0 && m.chargeTimer > -0.75) {
          if (m.chargeDirX === 0 && m.chargeDirY === 0) {
            m.chargeDirX = nx;
            m.chargeDirY = ny;
          }
          // Brief wind-up before bull charge.
          if (m.chargeTimer < -0.25) {
            m.vx = m.chargeDirX * m.speed * 3.2;
            m.vy = m.chargeDirY * m.speed * 3.2;
            m.x = clamp(m.x + m.vx * dt, ARENA.left, ARENA.right);
            m.y = clamp(m.y + m.vy * dt, ARENA.top, ARENA.bottom);
          }
        } else if (m.chargeTimer <= -0.75) {
          m.chargeTimer = 2.6;
          m.chargeDirX = 0;
          m.chargeDirY = 0;
        } else {
          m.vx = nx * m.speed;
          m.vy = ny * m.speed;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.angle = Math.atan2(nx, -ny);
        }
      } else if (m.kind === 'spitter') {
        const moveFactor = d > 370 ? 1 : d < 220 ? -0.65 : 0.25;
        const strafe = Math.sin(m.age * 1.8 + m.id) * 0.55;
        m.vx = (nx * moveFactor - ny * strafe) * m.speed;
        m.vy = (ny * moveFactor + nx * strafe) * m.speed;
        m.x = clamp(m.x + m.vx * dt, ARENA.left, ARENA.right);
        m.y = clamp(m.y + m.vy * dt, ARENA.top, ARENA.bottom);
        m.angle = Math.atan2(nx, -ny);

        m.fireCooldown -= dt;
        if (m.fireCooldown <= 0) {
          m.fireCooldown = MONSTERS.spitter.fireCooldown * this.diffSpec.enemyFireCooldown;
          this.hostiles.push({
            id: this.nextId++,
            kind: 'acid',
            x: m.x + nx * 20,
            y: m.y + ny * 20,
            vx: nx * 360,
            vy: ny * 360,
            damage: 1,
            radius: 9,
            life: 3.4,
          });
        }
      } else if (m.kind === 'sniper') {
        if (m.laserTelegraph > 0) {
          m.laserTelegraph -= dt;
          m.vx = 0;
          m.vy = 0;
          if (m.laserTelegraph <= 0) {
            const lx = m.laserTargetX - m.x;
            const ly = m.laserTargetY - m.y;
            const ld = Math.max(1, Math.hypot(lx, ly));
            this.hostiles.push({
              id: this.nextId++,
              kind: 'sniper',
              x: m.x,
              y: m.y,
              vx: (lx / ld) * 760,
              vy: (ly / ld) * 760,
              damage: 1,
              radius: 7,
              life: 2.4,
            });
            this.events.push({ t: 'laser', x1: m.x, y1: m.y, x2: m.laserTargetX, y2: m.laserTargetY });
            m.fireCooldown = MONSTERS.sniper.fireCooldown * this.diffSpec.enemyFireCooldown;
          }
        } else {
          const moveFactor = d > 540 ? 1 : d < 360 ? -0.8 : 0.2;
          m.vx = nx * m.speed * moveFactor;
          m.vy = ny * m.speed * moveFactor;
          m.x = clamp(m.x + m.vx * dt, ARENA.left, ARENA.right);
          m.y = clamp(m.y + m.vy * dt, ARENA.top, ARENA.bottom);
          m.angle = Math.atan2(nx, -ny);
          m.fireCooldown -= dt;
          if (m.fireCooldown <= 0) {
            m.laserTelegraph = 0.78;
            m.laserTargetX = target.x + target.vx * 0.12;
            m.laserTargetY = target.y + target.vy * 0.12;
          }
        }
      } else {
        // Crawler, Mite, Splitter, Sapper chase toward target.
        m.vx = nx * m.speed;
        m.vy = ny * m.speed;
        m.x = clamp(m.x + m.vx * dt, ARENA.left, ARENA.right);
        m.y = clamp(m.y + m.vy * dt, ARENA.top, ARENA.bottom);
        m.angle = Math.atan2(nx, -ny);
        if (m.kind === 'splitter') {
          m.fireCooldown -= dt;
          if (m.fireCooldown <= 0) {
            m.fireCooldown = MONSTERS.splitter.fireCooldown * this.diffSpec.enemyFireCooldown;
            this.hostiles.push({
              id: this.nextId++,
              kind: 'orb',
              x: m.x,
              y: m.y,
              vx: nx * 270,
              vy: ny * 270,
              damage: 1,
              radius: 8,
              life: 3.5,
            });
          }
        }
      }

      // Monster-vs-robot collision.
      for (const r of aliveRobots) {
        if (dist(m.x, m.y, r.x, r.y) <= m.radius + 22) {
          this.damageRobot(r, m.damage);
          if (m.kind === 'sapper') {
            this.detonateSapper(m, i, -1);
            break;
          } else {
            // Knock monster slightly back so contact doesn't chew multiple hits instantaneously.
            m.x = clamp(m.x - nx * 42, ARENA.left, ARENA.right);
            m.y = clamp(m.y - ny * 42, ARENA.top, ARENA.bottom);
            m.stunTimer = 0.25;
          }
        }
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    b.age += dt;
    b.hitFlash = Math.max(0, b.hitFlash - dt * 6);

    if (b.entering) {
      b.y += 140 * dt;
      if (b.y >= ARENA.top + 195) {
        b.y = ARENA.top + 195;
        b.entering = false;
      }
      return;
    }

    const hpFrac = b.hp / b.maxHp;
    const nextPhase: 1 | 2 | 3 = hpFrac <= 0.34 ? 3 : hpFrac <= 0.67 ? 2 : 1;
    if (nextPhase !== b.phase) {
      b.phase = nextPhase;
      this.events.push({ t: 'bossPhase', phase: nextPhase, name: b.name });
      this.bannerText = b.name.toUpperCase();
      this.bannerSub = nextPhase === 2 ? 'ARMOR BREACHED — PHASE 2' : 'CORE OVERLOAD — FINAL PHASE';
      this.bannerUntil = this.time + 2.4;
    }

    // Orbit gently through the upper-center arena while tracking players.
    const spec = BOSSES[b.kind];
    const targetX = W / 2 + Math.sin(b.age * 0.72) * 340;
    const targetY = H * 0.42 + Math.cos(b.age * 0.55) * 140;
    const dx = targetX - b.x;
    const dy = targetY - b.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const speed = spec.speed * (1 + (b.phase - 1) * 0.22);
    b.x += (dx / d) * Math.min(d, speed * dt);
    b.y += (dy / d) * Math.min(d, speed * dt);

    const alive = this.robots.filter((r) => r.alive);
    const nearest = alive[0];
    if (nearest) {
      b.angle = Math.atan2(nearest.x - b.x, -(nearest.y - b.y));
    }

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.attackTimer = Math.max(0.85, (b.kind === 'behemoth' ? 1.8 : 2.1) - (b.phase - 1) * 0.35) * this.diffSpec.enemyFireCooldown;
      const spokes = b.phase === 1 ? 8 : b.phase === 2 ? 12 : 16;
      const spin = b.age * 0.6;
      for (let k = 0; k < spokes; k++) {
        const a = spin + (k / spokes) * Math.PI * 2;
        this.hostiles.push({
          id: this.nextId++,
          kind: b.kind === 'behemoth' ? 'wave' : 'orb',
          x: b.x + Math.cos(a) * (b.radius * 0.65),
          y: b.y + Math.sin(a) * (b.radius * 0.65),
          vx: Math.cos(a) * (250 + b.phase * 25),
          vy: Math.sin(a) * (250 + b.phase * 25),
          damage: 1,
          radius: 9,
          life: 4.5,
        });
      }
    }

    b.summonTimer -= dt;
    if (b.summonTimer <= 0) {
      b.summonTimer = Math.max(5.5, 9.5 - b.phase * 1.4);
      const kind: MonsterKind = b.kind === 'broodmother' ? 'crawler' : b.phase >= 2 ? 'sapper' : 'spitter';
      this.queueClusterTelegraphs({ triggerTime: 0, side: 'all', kind, count: 2 + b.phase });
    }

    for (const r of alive) {
      if (dist(b.x, b.y, r.x, r.y) <= b.radius + 24) {
        this.damageRobot(r, 1);
      }
    }
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const blt = this.bullets[i];
      blt.life -= dt;
      if (blt.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (blt.kind === 'missile') {
        const target =
          this.monsters.find((m) => m.id === blt.targetId) ??
          (this.boss && this.boss.id === blt.targetId ? this.boss : null) ??
          this.nearestThreat(blt.x, blt.y);
        if (target) {
          blt.targetId = target.id;
          const curA = Math.atan2(blt.vy, blt.vx);
          const wantA = Math.atan2(target.y - blt.y, target.x - blt.x);
          const nextA = curA + wrapAngle(wantA - curA) * Math.min(1, dt * 6.5);
          const spd = 610;
          blt.vx = Math.cos(nextA) * spd;
          blt.vy = Math.sin(nextA) * spd;
        }
      }

      blt.x += blt.vx * dt;
      blt.y += blt.vy * dt;

      if (blt.x < -40 || blt.x > W + 40 || blt.y < -40 || blt.y > H + 40) {
        this.bullets.splice(i, 1);
        continue;
      }

      let removed = false;
      const targets = [...this.monsters];
      for (const m of targets) {
        const mIdx = this.monsters.indexOf(m);
        if (mIdx < 0) continue;
        if (dist(blt.x, blt.y, m.x, m.y) <= blt.radius + m.radius) {
          const shooter = this.robot(blt.owner);
          if (shooter) shooter.shotsHit++;
          this.damageMonster(m, mIdx, blt.damage, blt.owner);
          if (blt.pierce > 0) {
            blt.pierce--;
          } else {
            this.bullets.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;

      if (this.boss && dist(blt.x, blt.y, this.boss.x, this.boss.y) <= blt.radius + this.boss.radius) {
        const shooter = this.robot(blt.owner);
        if (shooter) shooter.shotsHit++;
        this.damageBoss(blt.damage, blt.owner);
        this.bullets.splice(i, 1);
      }
    }
  }

  private damageMonster(m: Monster, idx: number, damage: number, ownerSlot: number): void {
    m.hp -= damage;
    m.hitFlash = 1;
    if (ownerSlot >= 0) {
      m.lastDamagedBy = ownerSlot;
      const shooter = this.robot(ownerSlot);
      if (shooter) shooter.damageDealt += damage;
    }
    this.events.push({ t: 'hit', x: m.x, y: m.y, damage });

    if (m.hp <= 0) {
      const actualIdx = this.monsters[idx] === m ? idx : this.monsters.indexOf(m);
      if (actualIdx < 0) return;
      if (m.kind === 'sapper') {
        this.detonateSapper(m, actualIdx, ownerSlot);
        return;
      }
      this.monsters.splice(actualIdx, 1);
      if (m.kind === 'splitter') {
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + this.rng() * 0.5;
          this.spawnMonster('mite', m.x + Math.cos(a) * 24, m.y + Math.sin(a) * 24);
        }
      }
      const killer = this.robot(ownerSlot >= 0 ? ownerSlot : m.lastDamagedBy);
      if (killer) {
        killer.kills++;
        killer.score += m.scoreValue;
      }
      this.events.push({ t: 'kill', x: m.x, y: m.y, kind: m.kind, slot: ownerSlot, score: m.scoreValue });
      this.events.push({ t: 'explosion', x: m.x, y: m.y, size: m.kind === 'brute' ? 'large' : 'med' });

      // Drop scrap + rare repair pickup.
      this.pickups.push({
        id: this.nextId++,
        kind: 'scrap',
        x: m.x,
        y: m.y,
        vx: (this.rng() - 0.5) * 70,
        vy: (this.rng() - 0.5) * 70,
        value: m.scrapValue,
        age: 0,
        ttl: 16,
      });
      if (this.rng() < 0.085 && this.robots.some((r) => r.alive && r.hull < r.maxHull)) {
        this.pickups.push({
          id: this.nextId++,
          kind: 'repair',
          x: m.x + 12,
          y: m.y - 10,
          vx: 0,
          vy: 0,
          value: 2,
          age: 0,
          ttl: 18,
        });
      }
    }
  }

  private detonateSapper(m: Monster, idx: number, ownerSlot: number): void {
    const actualIdx = this.monsters[idx] === m ? idx : this.monsters.indexOf(m);
    if (actualIdx >= 0) this.monsters.splice(actualIdx, 1);
    const blastR = 128;
    this.events.push({ t: 'explosion', x: m.x, y: m.y, size: 'large', color: '#ffae34' });

    // Snapshot victims first so recursive sapper chains or splitter spawns never shift indices.
    const victims = this.monsters.filter((other) => dist(m.x, m.y, other.x, other.y) <= blastR + other.radius);
    for (const other of victims) {
      const curIdx = this.monsters.indexOf(other);
      if (curIdx >= 0) this.damageMonster(other, curIdx, 55, ownerSlot);
    }
    if (ownerSlot >= 0) {
      const killer = this.robot(ownerSlot);
      if (killer) {
        killer.kills++;
        killer.score += m.scoreValue;
      }
      this.pickups.push({
        id: this.nextId++,
        kind: 'scrap',
        x: m.x,
        y: m.y,
        vx: 0,
        vy: 0,
        value: m.scrapValue,
        age: 0,
        ttl: 16,
      });
    }
  }

  private damageBoss(damage: number, ownerSlot: number): void {
    const b = this.boss;
    if (!b) return;
    b.hp -= damage;
    b.hitFlash = 1;
    b.lastDamagedBy = ownerSlot;
    const shooter = this.robot(ownerSlot);
    if (shooter) shooter.damageDealt += damage;
    this.events.push({ t: 'hit', x: b.x, y: b.y, damage, boss: true });

    if (b.hp <= 0) {
      const spec = BOSSES[b.kind];
      this.events.push({ t: 'explosion', x: b.x, y: b.y, size: 'huge' });
      this.events.push({ t: 'kill', x: b.x, y: b.y, kind: b.kind, slot: ownerSlot, score: spec.score });
      for (const r of this.robots) {
        r.score += Math.round(spec.score / this.robots.length);
        r.scrap += Math.round(spec.scrapBonus * this.diffSpec.scrapMult);
      }
      if (shooter) shooter.score += 400;
      this.boss = null;
    }
  }

  private updateHostiles(dt: number): void {
    const aliveRobots = this.robots.filter((r) => r.alive);
    for (let i = this.hostiles.length - 1; i >= 0; i--) {
      const h = this.hostiles[i];
      h.life -= dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.life <= 0 || h.x < 0 || h.x > W || h.y < 0 || h.y > H) {
        this.hostiles.splice(i, 1);
        continue;
      }
      for (const r of aliveRobots) {
        if (dist(h.x, h.y, r.x, r.y) <= h.radius + 20) {
          this.damageRobot(r, h.damage);
          this.hostiles.splice(i, 1);
          break;
        }
      }
    }
  }

  private damageRobot(r: Robot, amount: number): void {
    if (!r.alive || r.invuln > 0) return;
    r.invuln = 0.65;
    r.hitFlash = 1;
    r.shieldRegenT = 4.5;

    if (r.shield > 0) {
      const absorbed = Math.min(r.shield, amount);
      r.shield -= absorbed;
      amount -= absorbed;
      this.events.push({ t: 'playerHit', slot: r.slot, x: r.x, y: r.y, shield: true });
      if (amount <= 0) return;
    }

    r.hull = Math.max(0, r.hull - amount);
    this.events.push({ t: 'playerHit', slot: r.slot, x: r.x, y: r.y, shield: false });

    if (r.hull <= 0) {
      r.alive = false;
      r.downed = true;
      r.downTimer = 10.0;
      r.reviveProgress = 0;
      this.events.push({ t: 'downed', slot: r.slot, x: r.x, y: r.y });
      this.events.push({ t: 'explosion', x: r.x, y: r.y, size: 'large' });
    }
  }

  private updatePickups(dt: number): void {
    const alive = this.robots.filter((r) => r.alive);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (p.age >= p.ttl) {
        this.pickups.splice(i, 1);
        continue;
      }
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.x = clamp(p.x + p.vx * dt, ARENA.left + 12, ARENA.right - 12);
      p.y = clamp(p.y + p.vy * dt, ARENA.top + 12, ARENA.bottom - 12);

      if (alive.length === 0) continue;
      let nearest = alive[0];
      let bd = dist(p.x, p.y, nearest.x, nearest.y);
      for (let j = 1; j < alive.length; j++) {
        const d = dist(p.x, p.y, alive[j].x, alive[j].y);
        if (d < bd) {
          bd = d;
          nearest = alive[j];
        }
      }

      const magnetR = this.phase === 'break' ? 1900 : robotMagnetRadius(nearest.loadout);
      if (bd <= magnetR && bd > 1) {
        const pull = this.phase === 'break' ? 760 : 420 * (1 - bd / (magnetR * 1.2));
        p.x += ((nearest.x - p.x) / bd) * pull * dt;
        p.y += ((nearest.y - p.y) / bd) * pull * dt;
      }

      if (dist(p.x, p.y, nearest.x, nearest.y) <= 34) {
        if (p.kind === 'scrap') {
          // Share a partial team boost while keeping choices meaningful across all 15 waves.
          nearest.scrap += p.value;
          for (const ally of this.robots) {
            if (ally !== nearest) ally.scrap += Math.max(1, Math.floor(p.value * 0.2));
          }
          nearest.score += p.value * 4;
        } else if (p.kind === 'repair') {
          nearest.hull = Math.min(nearest.maxHull, nearest.hull + p.value);
        } else if (p.kind === 'overcharge') {
          nearest.emp = Math.min(MAX_EMP_CHARGES, nearest.emp + 1);
        }
        this.events.push({ t: 'pickup', slot: nearest.slot, x: p.x, y: p.y, kind: p.kind, value: p.value });
        this.pickups.splice(i, 1);
      }
    }
  }
}
