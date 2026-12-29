// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Renders perimeter breach telegraphs, pickups, bullets, monsters, bosses, and upgraded robots.

import { PLAYER_COLORS, REVIVE_RADIUS, REVIVE_TIME } from '../core/const.ts';
import type { Boss, Monster, Robot } from '../core/types.ts';
import type { World } from '../core/world.ts';
import type { ArtAtlas } from './art.ts';
import { imgReady } from './art.ts';
import { outlined, setFont } from './draw.ts';
import type { Ctx } from './draw.ts';

export function drawTelegraphs(g: Ctx, world: World, t: number): void {
  for (const tel of world.telegraphs) {
    const pulse = 0.55 + 0.45 * Math.sin(t * 18);
    const frac = 1 - tel.timer / tel.maxTimer;
    g.save();
    g.translate(tel.x, tel.y);
    g.globalAlpha = 0.5 + 0.45 * pulse;

    g.beginPath();
    g.arc(0, 0, 26 + (1 - frac) * 16, 0, Math.PI * 2);
    g.strokeStyle = '#ff445a';
    g.lineWidth = 3;
    g.stroke();

    // Directional inward arrow
    const ang =
      tel.side === 'north'
        ? Math.PI
        : tel.side === 'south'
          ? 0
          : tel.side === 'west'
            ? Math.PI / 2
            : -Math.PI / 2;
    g.rotate(ang);
    g.beginPath();
    g.moveTo(0, -16);
    g.lineTo(12, 6);
    g.lineTo(0, 0);
    g.lineTo(-12, 6);
    g.closePath();
    g.fillStyle = '#ff6072';
    g.fill();
    g.restore();
  }
}

export function drawPickups(g: Ctx, world: World, t: number): void {
  for (const p of world.pickups) {
    const blink = p.age > p.ttl - 3 && Math.floor(p.age * 8) % 2 === 0;
    if (blink) continue;
    const bob = Math.sin(t * 5 + p.id) * 3;
    g.save();
    g.translate(p.x, p.y + bob);

    if (p.kind === 'scrap') {
      g.rotate(t * 1.8 + p.id);
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 13;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = '#ffd24d';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#1b1408';
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 4.5, 0, Math.PI * 2);
      g.fillStyle = '#fff9d6';
      g.fill();
    } else if (p.kind === 'repair') {
      g.beginPath();
      g.arc(0, 0, 16, 0, Math.PI * 2);
      g.fillStyle = '#103422';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#52ff9a';
      g.stroke();
      g.fillStyle = '#62ffaa';
      g.fillRect(-3.5, -10, 7, 20);
      g.fillRect(-10, -3.5, 20, 7);
    } else {
      g.beginPath();
      g.arc(0, 0, 15, 0, Math.PI * 2);
      g.fillStyle = '#38dcff';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#ffffff';
      g.stroke();
    }
    g.restore();
  }
}

export function drawRobot(g: Ctx, r: Robot, atlas: ArtAtlas, t: number, showTag = true): void {
  const color = PLAYER_COLORS[r.slot % PLAYER_COLORS.length];

  if (!r.alive) {
    if (!r.downed && r.respawnTimer <= 0) return;
    g.save();
    g.translate(r.x, r.y);
    g.beginPath();
    g.arc(0, 0, REVIVE_RADIUS, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 70, 82, 0.08)';
    g.fill();
    g.setLineDash([10, 8]);
    g.lineWidth = 3;
    g.strokeStyle = color;
    g.stroke();
    g.setLineDash([]);

    if (r.downed && r.reviveProgress > 0) {
      const frac = Math.min(1, r.reviveProgress / REVIVE_TIME);
      g.beginPath();
      g.arc(0, 0, REVIVE_RADIUS - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      g.strokeStyle = '#5effa6';
      g.lineWidth = 6;
      g.stroke();
    }

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 15, 800);
    outlined(g, r.downed ? `REBOOT ${r.callsign}` : `DEPLOY ${Math.ceil(r.respawnTimer)}s`, 0, -4, '#ffffff');
    setFont(g, 12, 700);
    outlined(g, r.downed ? 'STAND INSIDE CIRCLE' : 'RESPAWNING', 0, 16, color);
    g.restore();
    return;
  }

  const blink = r.invuln > 0 && Math.floor(t * 16) % 2 === 0;
  const scale = r.piece ? 1.24 : 1.0;

  g.save();
  g.translate(r.x, r.y);

  // Player-colored glowing under-ring so physical Pieces and robots stand out unmistakably
  g.beginPath();
  g.arc(0, 0, 42 * scale, 0, Math.PI * 2);
  g.fillStyle = 'rgba(8, 14, 26, 0.42)';
  g.fill();
  g.lineWidth = 3.5;
  g.strokeStyle = color;
  g.stroke();

  // Energy shield rings around the robot
  if (r.shield > 0) {
    g.save();
    g.rotate(t * 1.4);
    g.strokeStyle = '#56e8ff';
    g.lineWidth = 3;
    const arcs = Math.min(4, Math.ceil(r.shield / 2));
    for (let i = 0; i < arcs; i++) {
      const a0 = (i / arcs) * Math.PI * 2 + 0.18;
      const a1 = ((i + 1) / arcs) * Math.PI * 2 - 0.18;
      g.beginPath();
      g.arc(0, 0, 48 * scale, a0, a1);
      g.stroke();
    }
    g.restore();
  }

  // Subtle laser turret aim sight line
  g.save();
  g.rotate(r.aim);
  const sightGrad = g.createLinearGradient(0, -28 * scale, 0, -140 * scale);
  sightGrad.addColorStop(0, color);
  sightGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.strokeStyle = sightGrad;
  g.globalAlpha = 0.36;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -28 * scale);
  g.lineTo(0, -140 * scale);
  g.stroke();
  g.restore();

  if (true) {
    g.save();
    g.globalAlpha = blink ? 0.56 : 1;
    g.rotate(r.aim);
    g.scale(scale, scale);

    // Thruster flames behind chassis (grow with Turbo upgrade!)
    const speedMag = Math.hypot(r.vx, r.vy);
    if (speedMag > 40 || r.loadout.turbo > 0) {
      const flameLen = 12 + r.loadout.turbo * 3 + Math.sin(t * 36) * 4;
      for (const ox of [-14, 14]) {
        g.beginPath();
        g.moveTo(ox - 5, 24);
        g.lineTo(ox, 24 + flameLen);
        g.lineTo(ox + 5, 24);
        g.closePath();
        g.fillStyle = color;
        g.fill();
      }
    }

    // Visual upgrade hardware mounted cleanly onto the robot chassis!
    if (r.loadout.armor > 0) {
      g.fillStyle = color;
      g.strokeStyle = '#0c1424';
      g.lineWidth = 2;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.roundRect(s * 24 - 6, -16, 12, 32, 4);
        g.fill();
        g.stroke();
      }
    }
    if (r.loadout.missiles > 0) {
      g.fillStyle = '#ff9d3b';
      g.strokeStyle = '#121826';
      g.lineWidth = 2;
      for (const s of [-1, 1]) {
        g.fillRect(s * 28 - 4, -8, 8, 18);
        g.strokeRect(s * 28 - 4, -8, 8, 18);
      }
    }
    if (r.loadout.barrels > 0) {
      g.fillStyle = '#e4f2ff';
      g.strokeStyle = '#101828';
      g.lineWidth = 1.5;
      const extra = Math.min(4, r.loadout.barrels);
      for (let b = 0; b < extra; b++) {
        const ox = (b % 2 === 0 ? -1 : 1) * (10 + Math.floor(b / 2) * 7);
        g.fillRect(ox - 2, -40, 4, 16);
        g.strokeRect(ox - 2, -40, 4, 16);
      }
    }

    // Nano Banana custom robot sprite
    const spr = atlas.robots[r.chassis % atlas.robots.length];
    if (imgReady(spr)) {
      g.drawImage(spr, -36, -36, 72, 72);
    } else {
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fillStyle = '#cfdced';
      g.fill();
    }

    // Player color accent crest on chest/shoulder
    g.beginPath();
    g.arc(0, 4, 7, 0, Math.PI * 2);
    g.fillStyle = r.hitFlash > 0.2 ? '#ffffff' : color;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#08101e';
    g.stroke();

    // Muzzle flash
    if (r.muzzleFlash > 0.1) {
      g.beginPath();
      g.arc(0, -38, 8 * r.muzzleFlash, 0, Math.PI * 2);
      g.fillStyle = '#fff5bd';
      g.fill();
    }

    g.restore();
  }

  // Callsign + compact micro-health bar floating neatly beneath robot
  if (showTag) {
    g.textAlign = 'center';
    g.textBaseline = 'top';
    setFont(g, 13, 800);
    outlined(g, r.parked ? `${r.callsign} (PARKED)` : r.callsign, 0, 46 * scale, color, 'rgba(4,8,16,0.95)', 3);
  }
  g.restore();
}

export function drawMonsters(g: Ctx, world: World, atlas: ArtAtlas, t: number): void {
  for (const m of world.monsters) {
    drawOneMonster(g, m, atlas, t);
  }
  if (world.boss) {
    drawBoss(g, world.boss, atlas, t);
  }
}

function drawOneMonster(g: Ctx, m: Monster, atlas: ArtAtlas, t: number): void {
  // Sniper telegraph laser line
  if (m.kind === 'sniper' && m.laserTelegraph > 0) {
    g.save();
    g.strokeStyle = 'rgba(255, 48, 86, 0.72)';
    g.lineWidth = 2.5;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo(m.x, m.y);
    g.lineTo(m.laserTargetX, m.laserTargetY);
    g.stroke();
    g.restore();
  }

  // Brute charge telegraph lane
  if (m.kind === 'brute' && m.chargeTimer <= 0 && m.chargeTimer > -0.25) {
    g.save();
    g.strokeStyle = 'rgba(255, 140, 44, 0.65)';
    g.lineWidth = 28;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(m.x, m.y);
    g.lineTo(m.x + m.chargeDirX * 260, m.y + m.chargeDirY * 260);
    g.stroke();
    g.restore();
  }

  g.save();
  g.translate(m.x, m.y);

  // Sapper volatile aura
  if (m.kind === 'sapper') {
    const p = 0.5 + 0.5 * Math.sin(t * 14 + m.id);
    g.beginPath();
    g.arc(0, 0, m.radius + 8 + p * 5, 0, Math.PI * 2);
    g.fillStyle = `rgba(255, 175, 42, ${0.14 + p * 0.12})`;
    g.fill();
  }

  // Ground shadow
  g.beginPath();
  g.ellipse(0, 8, m.radius * 0.9, m.radius * 0.7, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0, 0, 0, 0.4)';
  g.fill();

  g.rotate(m.angle);
  const spr = atlas.monsters[m.kind];
  const drawSize = m.radius * 2.55;
  if (imgReady(spr)) {
    g.drawImage(spr, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    g.beginPath();
    g.arc(0, 0, m.radius, 0, Math.PI * 2);
    g.fillStyle = '#e84855';
    g.fill();
  }

  if (m.hitFlash > 0.15) {
    g.beginPath();
    g.arc(0, 0, m.radius * 0.95, 0, Math.PI * 2);
    g.fillStyle = `rgba(255, 255, 255, ${m.hitFlash * 0.6})`;
    g.fill();
  }
  g.restore();

  // Compact HP bar above damaged monsters
  if (m.hp < m.maxHp) {
    const bw = Math.max(34, m.radius * 1.5);
    const bx = m.x - bw / 2;
    const by = m.y - m.radius - 14;
    g.fillStyle = 'rgba(8, 12, 22, 0.85)';
    g.fillRect(bx - 1, by - 1, bw + 2, 6);
    g.fillStyle = '#ff5464';
    g.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 4);
  }
}

function drawBoss(g: Ctx, b: Boss, atlas: ArtAtlas, t: number): void {
  g.save();
  g.translate(b.x, b.y);

  // Boss menace aura
  const aura = g.createRadialGradient(0, 0, 20, 0, 0, b.radius * 1.6);
  const auraColor =
    b.kind === 'overlord'
      ? 'rgba(130, 82, 255, 0.34)'
      : b.kind === 'behemoth'
        ? 'rgba(255, 118, 38, 0.3)'
        : 'rgba(255, 58, 146, 0.3)';
  aura.addColorStop(0, auraColor);
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = aura;
  g.beginPath();
  g.arc(0, 0, b.radius * 1.6, 0, Math.PI * 2);
  g.fill();

  if (b.kind === 'overlord') {
    g.save();
    g.rotate(t * 0.8);
    g.strokeStyle = '#62e8ff';
    g.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * Math.PI * 2 + 0.2;
      g.beginPath();
      g.arc(0, 0, b.radius + 14, a0, a0 + 0.9);
      g.stroke();
    }
    g.restore();
  }

  g.rotate(b.angle - Math.PI);
  const spr = atlas.bosses[b.kind];
  const sz = b.radius * 2.55;
  if (imgReady(spr)) {
    g.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
  } else {
    g.beginPath();
    g.arc(0, 0, b.radius, 0, Math.PI * 2);
    g.fillStyle = '#c43256';
    g.fill();
  }

  if (b.hitFlash > 0.1) {
    g.beginPath();
    g.arc(0, 0, b.radius * 0.9, 0, Math.PI * 2);
    g.fillStyle = `rgba(255, 255, 255, ${b.hitFlash * 0.45})`;
    g.fill();
  }
  g.restore();
}

export function drawProjectiles(g: Ctx, world: World): void {
  // Player plasma shots & missiles
  for (const b of world.bullets) {
    const col = PLAYER_COLORS[b.owner % PLAYER_COLORS.length];
    g.save();
    g.translate(b.x, b.y);
    const ang = Math.atan2(b.vx, -b.vy);
    g.rotate(ang);

    if (b.kind === 'missile') {
      g.fillStyle = '#ffaa3b';
      g.beginPath();
      g.arc(0, 11, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.strokeStyle = col;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -12);
      g.lineTo(5, 6);
      g.lineTo(-5, 6);
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(-4.5, -11, 9, 22, 4);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.roundRect(-2, -8, 4, 14, 2);
      g.fill();
    }
    g.restore();
  }

  // Hostile monster shots
  for (const h of world.hostiles) {
    g.save();
    g.translate(h.x, h.y);
    if (h.kind === 'sniper') {
      g.rotate(Math.atan2(h.vx, -h.vy));
      g.fillStyle = '#ff3658';
      g.fillRect(-3.5, -15, 7, 30);
      g.fillStyle = '#ffffff';
      g.fillRect(-1.5, -12, 3, 24);
    } else {
      const fill = h.kind === 'acid' ? '#8cff3b' : h.kind === 'wave' ? '#ff9436' : '#ff4ea6';
      g.beginPath();
      g.arc(0, 0, h.radius + 2, 0, Math.PI * 2);
      g.fillStyle = 'rgba(8, 10, 18, 0.88)';
      g.fill();
      g.beginPath();
      g.arc(0, 0, h.radius, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
      g.beginPath();
      g.arc(0, 0, h.radius * 0.45, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
    }
    g.restore();
  }
}
