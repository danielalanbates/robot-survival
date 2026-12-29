// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Unified input manager mapping Board physical Robot Pieces, touch, mouse, keyboards, and gamepads.

import { ARENA, H, MAX_PLAYERS, W, wrapAngle } from '../core/const.ts';
import { clamp } from '../core/rng.ts';
import type { PilotInput } from '../core/types.ts';

export type Source = 'piece' | 'touch' | 'mouse' | 'keys1' | 'keys2' | 'pad';

export interface Seat {
  slot: number;
  source: Source;
  x: number;
  y: number;
  dx: number;
  dy: number;
  aim: number;
  aimAtX?: number;
  aimAtY?: number;
  emp: boolean;
  contactId: number | null;
  glyph: number | null;
  angleOffsetDeg: number;
  padIndex: number;
  pointer: string | null;
  gone: number;
  rawGone: number;
  liftX: number;
  liftY: number;
  lastAngle: number;
  liftAngle: number;
  isTouched: boolean;
}

export const PIECE_GRACE = 0.85;
export const REBIND_R = 920;

export interface Piece {
  id: number;
  x: number;
  y: number;
  angle: number;
  glyph: number;
  isTouched: boolean;
  age: number;
}

export interface Tap {
  x: number;
  y: number;
  mouse: boolean;
}

export interface Nav {
  type: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause';
  device: 'keys1' | 'keys2' | 'pad';
  padIndex: number;
}

const KEYS = {
  keys1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', ok: 'Space', aimL: 'KeyQ', aimR: 'KeyE', emp: 'KeyF' },
  keys2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', aimL: 'Comma', aimR: 'Period', emp: 'Slash' },
} as const;

const wrapDeg = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

export class InputManager {
  seats = new Map<number, Seat>();
  pieces = new Map<number, Piece>();
  private pointers = new Map<string, { x: number; y: number }>();
  private mouse = { x: W / 2, y: H / 2 };
  private keys = new Set<string>();
  private taps: Tap[] = [];
  private navs: Nav[] = [];
  private padPrev = new Map<number, boolean[]>();

  bombGestureMax = 0.58;
  smartAssist = true;
  aimSens = 1;
  fingerGain = 1.15;
  padDeadVal = 0.18;
  liftCount = 0;

  pads = (): Gamepad[] =>
    typeof navigator !== 'undefined' && navigator.getGamepads ? (navigator.getGamepads() as Gamepad[]) : [];

  seatFor(source: Source, padIndex = -1): Seat | undefined {
    for (const s of this.seats.values()) {
      if (s.source === source && (source !== 'pad' || s.padIndex === padIndex)) return s;
    }
    return undefined;
  }

  freeSlot(preferGlyph: number | null = null, remembered: (number | null)[] = []): number | null {
    if (preferGlyph !== null) {
      const idx = remembered.findIndex((g, slot) => g === preferGlyph && !this.seats.has(slot));
      if (idx >= 0) return idx;
    }
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if (!this.seats.has(i)) return i;
    }
    return null;
  }

  join(slot: number, source: Source, extra: Partial<Seat> = {}): Seat {
    const startX = W / 2 + (slot - 1.5) * 140;
    const startY = H / 2 + 40;
    const seat: Seat = {
      slot,
      source,
      x: startX,
      y: startY,
      dx: 0,
      dy: 0,
      aim: 0,
      emp: false,
      contactId: null,
      glyph: null,
      angleOffsetDeg: 90,
      padIndex: -1,
      pointer: null,
      gone: 0,
      rawGone: 0,
      liftX: startX,
      liftY: startY,
      lastAngle: 0,
      liftAngle: 0,
      isTouched: false,
      ...extra,
    };
    this.seats.set(slot, seat);
    return seat;
  }

  joinPiece(slot: number, piece: Piece): Seat {
    const x = clamp(piece.x, ARENA.left, ARENA.right);
    const y = clamp(piece.y, ARENA.top, ARENA.bottom);
    return this.join(slot, 'piece', {
      contactId: piece.id,
      glyph: piece.glyph,
      x,
      y,
      liftX: x,
      liftY: y,
      lastAngle: piece.angle,
      liftAngle: piece.angle,
      isTouched: piece.isTouched,
    });
  }

  leave(slot: number): void {
    this.seats.delete(slot);
  }

  reset(): void {
    this.seats.clear();
  }

  seatByGlyph(glyph: number): Seat | undefined {
    for (const s of this.seats.values()) {
      if (s.source === 'piece' && s.glyph === glyph) return s;
    }
    return undefined;
  }

  claimed(contactId: number): Seat | undefined {
    for (const s of this.seats.values()) {
      if (s.contactId === contactId) return s;
    }
    return undefined;
  }

  setPieces(list: Omit<Piece, 'age'>[]): void {
    const next = new Map<number, Piece>();
    for (const p of list) {
      next.set(p.id, { ...p, age: this.pieces.get(p.id)?.age ?? 0 });
    }
    this.pieces = next;
  }

  pointerDown(id: string, x: number, y: number): void {
    this.pointers.set(id, { x, y });
    this.taps.push({ x, y, mouse: false });

    let best: Seat | null = null;
    let bd = Infinity;
    for (const s of this.seats.values()) {
      if (s.source !== 'touch' || s.pointer) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    const touchSeats = [...this.seats.values()].filter((s) => s.source === 'touch');
    if (best && (bd < 380 || touchSeats.length === 1)) {
      best.pointer = id;
    }
  }

  pointerMove(id: string, x: number, y: number): void {
    const prev = this.pointers.get(id);
    if (!prev) return;
    for (const s of this.seats.values()) {
      if (s.pointer !== id) continue;
      const ddx = (x - prev.x) * this.fingerGain;
      const ddy = (y - prev.y) * this.fingerGain;
      s.x = clamp(s.x + ddx, ARENA.left, ARENA.right);
      s.y = clamp(s.y + ddy, ARENA.top, ARENA.bottom);
      if (Math.hypot(ddx, ddy) > 1.5 && !this.smartAssist) {
        s.aim = Math.atan2(ddx, -ddy);
      }
    }
    prev.x = x;
    prev.y = y;
  }

  pointerUp(id: string): void {
    this.pointers.delete(id);
    for (const s of this.seats.values()) {
      if (s.pointer === id) s.pointer = null;
    }
  }

  mouseMove(x: number, y: number): void {
    this.mouse = { x, y };
  }

  mouseDown(x: number, y: number, button: number): void {
    this.mouse = { x, y };
    if (button === 2) {
      const target = this.seatFor('mouse') ?? this.seatFor('keys1');
      if (target) target.emp = true;
    } else if (button === 0) {
      this.taps.push({ x, y, mouse: true });
    }
  }

  wheel(delta: number): void {
    const seat = this.seatFor('mouse');
    if (seat) seat.aim = wrapAngle(seat.aim + clamp(delta * 0.0025, -0.18, 0.18));
  }

  keyDown(code: string, repeat: boolean): boolean {
    this.keys.add(code);
    let used = false;
    for (const device of ['keys1', 'keys2'] as const) {
      const map = KEYS[device];
      for (const type of ['up', 'down', 'left', 'right', 'ok'] as const) {
        if (map[type] !== code) continue;
        used = true;
        if (!repeat) this.navs.push({ type, device, padIndex: -1 });
      }
      if (map.emp === code || (device === 'keys1' && code === 'Space')) {
        used = true;
        if (!repeat) {
          const s = this.seatFor(device) ?? (device === 'keys1' ? this.seatFor('mouse') : undefined);
          if (s) s.emp = true;
        }
      }
    }
    if (code === 'Escape' && !repeat) this.navs.push({ type: 'back', device: 'keys1', padIndex: -1 });
    if (code === 'KeyP' && !repeat) this.navs.push({ type: 'pause', device: 'keys1', padIndex: -1 });
    return used;
  }

  keyUp(code: string): void {
    this.keys.delete(code);
  }

  releaseAll(): void {
    this.keys.clear();
    this.pointers.clear();
    for (const s of this.seats.values()) s.pointer = null;
  }

  queueEmp(slot: number): void {
    const s = this.seats.get(slot);
    if (s) s.emp = true;
  }

  takeTaps(): Tap[] {
    return this.taps.splice(0);
  }

  takeNav(): Nav[] {
    return this.navs.splice(0);
  }

  private pollPads(): Map<number, Gamepad> {
    const out = new Map<number, Gamepad>();
    for (const pad of this.pads()) {
      if (!pad || !pad.connected) continue;
      out.set(pad.index, pad);
      const prev = this.padPrev.get(pad.index) ?? [];
      const x = pad.axes[0] ?? 0;
      const y = pad.axes[1] ?? 0;
      const now = [
        !!pad.buttons[0]?.pressed,
        !!pad.buttons[1]?.pressed,
        !!pad.buttons[9]?.pressed,
        !!pad.buttons[12]?.pressed || y < -0.6,
        !!pad.buttons[13]?.pressed || y > 0.6,
        !!pad.buttons[14]?.pressed || x < -0.6,
        !!pad.buttons[15]?.pressed || x > 0.6,
        !!pad.buttons[2]?.pressed || !!pad.buttons[5]?.pressed,
      ];
      if (now[7] && !prev[7]) {
        const s = this.seatFor('pad', pad.index);
        if (s) s.emp = true;
      }
      (['ok', 'back', 'pause', 'up', 'down', 'left', 'right'] as const).forEach((type, i) => {
        if (now[i] && !prev[i]) this.navs.push({ type, device: 'pad', padIndex: pad.index });
      });
      this.padPrev.set(pad.index, now);
    }
    return out;
  }

  update(dt: number): void {
    for (const p of this.pieces.values()) p.age += dt;
    const pads = this.pollPads();

    // Reclaim orphaned piece contacts or bind returning Pieces by glyph first, then proximity.
    for (const seat of this.seats.values()) {
      if (seat.source !== 'piece' || seat.contactId === null) continue;
      const p = this.pieces.get(seat.contactId);
      if (p && p.glyph !== seat.glyph && (Math.hypot(p.x - seat.x, p.y - seat.y) > REBIND_R || seat.rawGone > 0)) {
        seat.contactId = null;
      }
    }

    for (const p of this.pieces.values()) {
      if (this.claimed(p.id)) continue;
      const seat = this.seatByGlyph(p.glyph);
      if (!seat) continue;
      if (seat.contactId !== null && this.pieces.has(seat.contactId)) continue;
      seat.contactId = p.id;
    }

    for (const seat of this.seats.values()) {
      if (seat.source !== 'piece' || (seat.contactId !== null && this.pieces.has(seat.contactId))) continue;
      let best: Piece | null = null;
      let bd = Infinity;
      for (const p of this.pieces.values()) {
        if (this.claimed(p.id)) continue;
        if (this.seatByGlyph(p.glyph)) continue;
        const d = Math.hypot(p.x - seat.x, p.y - seat.y);
        if (d > REBIND_R) continue;
        const score = d + (p.glyph === seat.glyph ? 0 : 400);
        if (score < bd) {
          bd = score;
          best = p;
        }
      }
      if (best) {
        seat.contactId = best.id;
        seat.glyph = best.glyph;
      }
    }

    for (const seat of this.seats.values()) {
      if (seat.source === 'piece') {
        const p = seat.contactId !== null ? this.pieces.get(seat.contactId) : undefined;
        if (p) {
          const nearLift = Math.hypot(p.x - seat.liftX, p.y - seat.liftY) < 190;
          const twisted = Math.abs(wrapDeg(p.angle - seat.liftAngle)) > 75;
          if (seat.rawGone >= 0.22 && seat.rawGone <= 1.2 && nearLift && (twisted || seat.rawGone <= this.bombGestureMax)) {
            seat.emp = true;
          }
          seat.rawGone = 0;
          seat.gone = 0;
          seat.lastAngle = p.angle;
          seat.isTouched = p.isTouched;
          seat.x = clamp(p.x, ARENA.left, ARENA.right);
          seat.y = clamp(p.y, ARENA.top, ARENA.bottom);

          // Map Board orientation (0 deg = +X) to game aim (0 rad = -Y / north).
          const targetAim = ((p.angle + seat.angleOffsetDeg) * Math.PI) / 180;
          seat.aim = wrapAngle(seat.aim + wrapAngle(targetAim - seat.aim) * 0.55);
        } else {
          if (seat.rawGone === 0) {
            seat.liftX = seat.x;
            seat.liftY = seat.y;
            seat.liftAngle = seat.lastAngle;
            seat.isTouched = false;
            this.liftCount++;
          }
          seat.rawGone += dt;
          seat.gone += dt;
        }
      } else if (seat.source === 'mouse') {
        seat.x = clamp(this.mouse.x, ARENA.left, ARENA.right);
        seat.y = clamp(this.mouse.y, ARENA.top, ARENA.bottom);
        seat.dx = 0;
        seat.dy = 0;
      } else if (seat.source === 'keys1' || seat.source === 'keys2') {
        const map = KEYS[seat.source];
        seat.dx = (this.keys.has(map.right) ? 1 : 0) - (this.keys.has(map.left) ? 1 : 0);
        seat.dy = (this.keys.has(map.down) ? 1 : 0) - (this.keys.has(map.up) ? 1 : 0);
        const turn = (this.keys.has(map.aimR) ? 1 : 0) - (this.keys.has(map.aimL) ? 1 : 0);
        if (turn !== 0) {
          seat.aim = wrapAngle(seat.aim + turn * 3.8 * this.aimSens * dt);
          seat.aimAtX = undefined;
          seat.aimAtY = undefined;
        } else if (seat.source === 'keys1' && !this.seatFor('mouse')) {
          // Player 1 with keyboard + mouse gets twin-stick cursor aiming automatically.
          seat.aimAtX = this.mouse.x;
          seat.aimAtY = this.mouse.y;
        }
      } else if (seat.source === 'pad') {
        const pad = pads.get(seat.padIndex);
        if (!pad) continue;
        const dead = (v: number) => (Math.abs(v) < this.padDeadVal ? 0 : v);
        seat.dx = dead(pad.axes[0] ?? 0);
        seat.dy = dead(pad.axes[1] ?? 0);
        const rx = dead(pad.axes[2] ?? 0);
        const ry = dead(pad.axes[3] ?? 0);
        if (Math.hypot(rx, ry) > 0.25) {
          seat.aim = Math.atan2(rx, -ry);
        }
      }
    }
  }

  present(seat: Seat): boolean {
    if (seat.source === 'piece') {
      return seat.contactId !== null && (this.pieces.has(seat.contactId) || seat.gone < PIECE_GRACE);
    }
    return true;
  }

  read(slot: number): PilotInput | undefined {
    const s = this.seats.get(slot);
    if (!s) return undefined;
    const emp = s.emp;
    s.emp = false;
    const piece = s.source === 'piece';
    const usePos = piece || s.source === 'mouse' || s.source === 'touch';
    return {
      present: this.present(s),
      x: usePos ? s.x : undefined,
      y: usePos ? s.y : undefined,
      dx: usePos ? undefined : s.dx,
      dy: usePos ? undefined : s.dy,
      aim: s.aim,
      aimAtX: s.aimAtX,
      aimAtY: s.aimAtY,
      emp,
      piece,
      assist: this.smartAssist,
    };
  }
}
