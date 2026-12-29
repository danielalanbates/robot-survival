// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Procedural Web Audio sound effects generated in Float32Array buffers.

export const RATE = 32000;

function makeBuffer(seconds: number, fn: (t: number, i: number, n: number) => number): Float32Array {
  const n = Math.max(1, Math.round(seconds * RATE));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = fn(i / RATE, i, n);
  }
  // Soft limiter and clean edge fade to eliminate clicks.
  const fade = Math.min(64, Math.floor(n / 8));
  for (let i = 0; i < n; i++) {
    let v = out[i];
    if (i < fade) v *= i / fade;
    if (i >= n - fade) v *= (n - 1 - i) / fade;
    out[i] = Math.tanh(v * 0.9);
  }
  return out;
}

const tri = (phase: number): number => {
  const p = phase - Math.floor(phase);
  return p < 0.25 ? p * 4 : p < 0.75 ? 2 - p * 4 : p * 4 - 4;
};

let noiseSeed = 1337;
const noise = (): number => {
  noiseSeed = (noiseSeed * 1664525 + 1013904223) >>> 0;
  return (noiseSeed / 4294967296) * 2 - 1;
};

export const SOUNDS = {
  shoot: () =>
    makeBuffer(0.08, (t) => {
      const env = Math.exp(-t * 42);
      const freq = 920 * Math.exp(-t * 14) + 180;
      return Math.sin(Math.PI * 2 * freq * t) * 0.32 * env;
    }),

  missile: () =>
    makeBuffer(0.16, (t) => {
      const env = Math.exp(-t * 15);
      const freq = 340 + t * 900;
      return (tri(freq * t) * 0.22 + noise() * 0.16) * env;
    }),

  hit: () =>
    makeBuffer(0.06, (t) => {
      const env = Math.exp(-t * 50);
      return (Math.sin(Math.PI * 2 * 240 * t) * 0.26 + noise() * 0.22) * env;
    }),

  kill: () =>
    makeBuffer(0.14, (t) => {
      const env = Math.exp(-t * 22);
      const f = 440 * Math.exp(-t * 9) + 90;
      return (Math.sin(Math.PI * 2 * f * t) * 0.32 + noise() * 0.24) * env;
    }),

  explosion: () =>
    makeBuffer(0.32, (t) => {
      const env = Math.exp(-t * 10);
      const sub = Math.sin(Math.PI * 2 * (110 * Math.exp(-t * 6) + 36) * t) * 0.45;
      return (sub + noise() * 0.42) * env;
    }),

  emp: () =>
    makeBuffer(0.45, (t) => {
      const env = Math.exp(-t * 6.5);
      const sweep = Math.sin(Math.PI * 2 * (680 * Math.exp(-t * 5) + 70) * t) * 0.45;
      const hum = Math.sin(Math.PI * 2 * 140 * t) * 0.22;
      return (sweep + hum + noise() * 0.15 * Math.exp(-t * 14)) * env;
    }),

  pickup: () =>
    makeBuffer(0.11, (t) => {
      const env = Math.exp(-t * 22);
      const f = t < 0.045 ? 660 : 990;
      return Math.sin(Math.PI * 2 * f * t) * 0.34 * env;
    }),

  upgrade: () =>
    makeBuffer(0.28, (t) => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const idx = Math.min(3, Math.floor(t / 0.06));
      const f = notes[idx];
      const weld = noise() * 0.18 * Math.exp(-t * 18);
      const env = Math.exp(-Math.max(0, t - 0.1) * 10);
      return (tri(f * t) * 0.34 + Math.sin(Math.PI * 2 * f * 2 * t) * 0.14 + weld) * env;
    }),

  denied: () =>
    makeBuffer(0.15, (t) => {
      const env = Math.exp(-t * 14);
      const f = t < 0.07 ? 210 : 165;
      return tri(f * t) * 0.28 * env;
    }),

  waveStart: () =>
    makeBuffer(0.38, (t) => {
      const notes = [330, 440, 660];
      const f = notes[Math.min(2, Math.floor(t / 0.11))];
      const env = Math.exp(-Math.max(0, t - 0.12) * 8);
      return (Math.sin(Math.PI * 2 * f * t) * 0.35 + tri(f * 0.5 * t) * 0.18) * env;
    }),

  waveClear: () =>
    makeBuffer(0.45, (t) => {
      const notes = [392, 493.88, 587.33, 783.99];
      const f = notes[Math.min(3, Math.floor(t / 0.095))];
      const env = Math.exp(-Math.max(0, t - 0.15) * 6.5);
      return (Math.sin(Math.PI * 2 * f * t) * 0.36 + Math.sin(Math.PI * 2 * f * 1.5 * t) * 0.14) * env;
    }),

  bossWarn: () =>
    makeBuffer(0.55, (t) => {
      const pulse = 0.5 + 0.5 * Math.sin(Math.PI * 2 * 5 * t);
      const f = 145 + Math.sin(Math.PI * 2 * 2.5 * t) * 35;
      return (tri(f * t) * 0.4 + Math.sin(Math.PI * 2 * f * 0.5 * t) * 0.28) * (0.35 + 0.65 * pulse) * Math.exp(-t * 2.5);
    }),

  playerHit: () =>
    makeBuffer(0.18, (t) => {
      const env = Math.exp(-t * 16);
      const f = 190 * Math.exp(-t * 8) + 65;
      return (tri(f * t) * 0.38 + noise() * 0.28) * env;
    }),

  revive: () =>
    makeBuffer(0.32, (t) => {
      const f = 440 + t * 880;
      const env = Math.exp(-Math.max(0, t - 0.08) * 9);
      return (Math.sin(Math.PI * 2 * f * t) * 0.32 + Math.sin(Math.PI * 2 * f * 1.5 * t) * 0.14) * env;
    }),

  click: () =>
    makeBuffer(0.05, (t) => Math.sin(Math.PI * 2 * 760 * t) * 0.26 * Math.exp(-t * 58)),

  join: () =>
    makeBuffer(0.18, (t) => {
      const f = t < 0.08 ? 523.25 : 783.99;
      return Math.sin(Math.PI * 2 * f * t) * 0.32 * Math.exp(-t * 14);
    }),
} as const;

export type SoundName = keyof typeof SOUNDS;
