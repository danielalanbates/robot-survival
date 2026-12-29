// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Visual effects manager: particles, shockwave rings, welding arcs, floating callouts, and screen shake.

import { PLAYER_COLORS } from '../core/const.ts';
import type { SimEvent } from '../core/types.ts';
import { outlined, setFont } from './draw.ts';
import type { Ctx } from './draw.ts';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface Label {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface WeldArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export class Effects {
  particles: Particle[] = [];
  rings: Ring[] = [];
  labels: Label[] = [];
  arcs: WeldArc[] = [];
  shake = 0;
  private rngState = 42;

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  clear(): void {
    this.particles = [];
    this.rings = [];
    this.labels = [];
    this.arcs = [];
    this.shake = 0;
  }

  burst(x: number, y: number, count: number, color: string, speed = 260, size = 4, life = 0.45): void {
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = (0.3 + this.rand() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life * (0.7 + this.rand() * 0.5),
        size: size * (0.7 + this.rand() * 0.6),
        color,
      });
    }
  }

  addLabel(x: number, y: number, text: string, color: string, size = 20, life = 1.0): void {
    this.labels.push({ x, y, vy: -52, text, color, life, maxLife: life, size });
  }

  handle(events: SimEvent[], showDamage: boolean, shakeScale = 1): void {
    for (const e of events) {
      switch (e.t) {
        case 'hit':
          this.burst(e.x, e.y, 4, e.boss ? '#ffb347' : '#ffffff', 180, 3, 0.24);
          if (showDamage && e.damage >= 18) {
            this.addLabel(e.x + (this.rand() - 0.5) * 18, e.y - 14, `${e.damage}`, '#ffe89a', 17, 0.55);
          }
          break;
        case 'explosion': {
          const cnt = e.size === 'huge' ? 44 : e.size === 'large' ? 24 : 14;
          const r = e.size === 'huge' ? 220 : e.size === 'large' ? 120 : 64;
          this.burst(e.x, e.y, cnt, e.color ?? '#ff8836', e.size === 'huge' ? 420 : 280, e.size === 'huge' ? 6 : 4, 0.55);
          this.burst(e.x, e.y, Math.floor(cnt / 2), '#fff4d2', 200, 3, 0.35);
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 10,
            maxR: r,
            life: 0.38,
            maxLife: 0.38,
            color: e.color ?? '#ff9e3b',
            width: e.size === 'huge' ? 8 : 5,
          });
          this.shake = Math.min(26, this.shake + (e.size === 'huge' ? 18 : e.size === 'large' ? 9 : 4) * shakeScale);
          break;
        }
        case 'emp':
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 18,
            maxR: e.radius,
            life: 0.45,
            maxLife: 0.45,
            color: '#52e6ff',
            width: 8,
          });
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 10,
            maxR: e.radius * 0.72,
            life: 0.35,
            maxLife: 0.35,
            color: '#ffffff',
            width: 4,
          });
          this.burst(e.x, e.y, 26, '#6ae8ff', 420, 4.5, 0.5);
          this.shake = Math.min(24, this.shake + 12 * shakeScale);
          break;
        case 'upgrade': {
          const pColor = PLAYER_COLORS[e.slot % PLAYER_COLORS.length];
          const beamColor = e.corner === 'left' ? '#ffae38' : '#40e2ff';
          this.arcs.push({
            x1: e.engineerX,
            y1: e.engineerY,
            x2: e.x,
            y2: e.y,
            color: beamColor,
            life: 0.42,
            maxLife: 0.42,
          });
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 14,
            maxR: 92,
            life: 0.45,
            maxLife: 0.45,
            color: beamColor,
            width: 5,
          });
          this.burst(e.x, e.y, 22, beamColor, 280, 4, 0.48);
          this.burst(e.x, e.y, 12, '#ffffff', 220, 3, 0.35);
          this.addLabel(
            e.x,
            e.y - 46,
            e.key === 'repair' ? 'REPAIRED +1 EMP' : `+1 ${e.key.toUpperCase()} (LV ${e.level})`,
            pColor,
            22,
            1.25,
          );
          break;
        }
        case 'pickup':
          this.burst(e.x, e.y, 7, e.kind === 'repair' ? '#4cff8a' : '#ffd859', 150, 3, 0.32);
          if (e.kind === 'repair') this.addLabel(e.x, e.y - 24, '+HULL', '#60ff9e', 18, 0.85);
          break;
        case 'playerHit':
          this.burst(e.x, e.y, 14, e.shield ? '#46d8ff' : '#ff4e50', 260, 4, 0.4);
          this.shake = Math.min(24, this.shake + 8 * shakeScale);
          break;
        case 'revive':
          this.rings.push({
            x: e.x,
            y: e.y,
            r: 16,
            maxR: 110,
            life: 0.5,
            maxLife: 0.5,
            color: PLAYER_COLORS[e.slot % PLAYER_COLORS.length],
            width: 6,
          });
          this.addLabel(e.x, e.y - 42, 'REBOOTED!', '#ffffff', 22, 1.1);
          break;
        case 'laser':
          this.arcs.push({
            x1: e.x1,
            y1: e.y1,
            x2: e.x2,
            y2: e.y2,
            color: '#ff3c62',
            life: 0.18,
            maxLife: 0.18,
          });
          break;
        case 'bossPhase':
          this.rings.push({
            x: 960,
            y: 360,
            r: 40,
            maxR: 460,
            life: 0.65,
            maxLife: 0.65,
            color: '#ff5268',
            width: 8,
          });
          break;
      }
    }
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 36);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.r = r.maxR * (0.15 + 0.85 * (1 - (1 - t) ** 2));
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i];
      l.life -= dt;
      l.y += l.vy * dt;
      if (l.life <= 0) this.labels.splice(i, 1);
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
  }

  draw(g: Ctx): void {
    for (const r of this.rings) {
      const a = Math.max(0, r.life / r.maxLife);
      g.save();
      g.globalAlpha = a;
      g.strokeStyle = r.color;
      g.lineWidth = Math.max(1.5, r.width * a);
      g.beginPath();
      g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    for (const arc of this.arcs) {
      const a = Math.max(0, arc.life / arc.maxLife);
      g.save();
      g.globalAlpha = a;
      g.strokeStyle = arc.color;
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      const segs = 7;
      g.moveTo(arc.x1, arc.y1);
      for (let s = 1; s < segs; s++) {
        const u = s / segs;
        const j = (this.rand() - 0.5) * 18;
        g.lineTo(arc.x1 + (arc.x2 - arc.x1) * u + j, arc.y1 + (arc.y2 - arc.y1) * u + j);
      }
      g.lineTo(arc.x2, arc.y2);
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
    }

    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, Math.max(1, p.size * a), 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    for (const l of this.labels) {
      const a = Math.min(1, (l.life / l.maxLife) * 1.4);
      g.save();
      g.globalAlpha = a;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      setFont(g, l.size, 800);
      outlined(g, l.text, l.x, l.y, l.color);
      g.restore();
    }
  }
}
