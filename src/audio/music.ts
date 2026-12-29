// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Seamless procedural musical tracks for Menu, Combat, Corner Shop Break, and Boss battles.

export const MUSIC_RATE = 22050;

export type TrackName = 'menu' | 'combat' | 'shop' | 'boss';

const midiToHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

interface TrackSpec {
  bpm: number;
  bass: number[];
  lead: number[];
  pad: number[];
  drive: number;
}

const TRACKS: Record<TrackName, TrackSpec> = {
  menu: {
    bpm: 104,
    bass: [45, 0, 45, 0, 48, 0, 48, 0, 43, 0, 43, 0, 40, 0, 43, 0],
    lead: [69, 0, 72, 76, 0, 74, 72, 0, 67, 0, 71, 74, 0, 72, 69, 0],
    pad: [57, 60, 64, 55, 59, 62, 53, 57],
    drive: 0.35,
  },
  combat: {
    bpm: 132,
    bass: [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 43, 47, 50, 43],
    lead: [64, 67, 71, 76, 71, 67, 64, 0, 67, 71, 74, 79, 74, 71, 69, 67],
    pad: [52, 59, 55, 62, 57, 64, 55, 62],
    drive: 0.65,
  },
  shop: {
    bpm: 114,
    bass: [48, 0, 55, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 50, 0],
    lead: [72, 76, 79, 0, 76, 72, 69, 0, 72, 74, 76, 79, 74, 72, 71, 0],
    pad: [60, 64, 57, 60, 53, 57, 55, 59],
    drive: 0.28,
  },
  boss: {
    bpm: 146,
    bass: [38, 38, 50, 38, 38, 38, 50, 41, 43, 43, 55, 43, 41, 41, 53, 40],
    lead: [62, 65, 69, 74, 69, 65, 62, 69, 67, 70, 74, 79, 74, 70, 68, 65],
    pad: [50, 57, 53, 60, 55, 62, 53, 58],
    drive: 0.8,
  },
};

export function renderTrack(name: TrackName): Float32Array {
  const spec = TRACKS[name];
  const stepSec = 60 / spec.bpm / 2; // eighth-note steps
  const bars = 4;
  const totalSteps = 16 * bars;
  const totalSamples = Math.round(totalSteps * stepSec * MUSIC_RATE);
  const out = new Float32Array(totalSamples);

  const stepSamples = totalSamples / totalSteps;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / MUSIC_RATE;
    const stepPos = i / stepSamples;
    const stepIdx = Math.floor(stepPos) % 16;
    const localStep = stepPos - Math.floor(stepPos);

    let sum = 0;

    // Bass synth
    const bMidi = spec.bass[stepIdx];
    if (bMidi > 0) {
      const bf = midiToHz(bMidi);
      const env = Math.exp(-localStep * 4.5);
      const saw = ((bf * t) % 1) * 2 - 1;
      sum += (Math.sin(Math.PI * 2 * bf * t) * 0.6 + saw * 0.25 * spec.drive) * 0.24 * env;
    }

    // Lead arp
    const lMidi = spec.lead[(stepIdx + Math.floor(stepPos / 16) * 2) % spec.lead.length];
    if (lMidi > 0) {
      const lf = midiToHz(lMidi);
      const env = Math.exp(-localStep * 5.2);
      sum += Math.sin(Math.PI * 2 * lf * t) * 0.16 * env;
    }

    // Warm harmonic pad
    const pIdx = Math.floor(stepPos / 8) % spec.pad.length;
    const pf = midiToHz(spec.pad[pIdx]);
    sum += Math.sin(Math.PI * 2 * pf * t) * 0.08;

    // Light kick/hat pulse
    if (stepIdx % 2 === 0 && localStep < 0.35) {
      const kickF = 115 * Math.exp(-localStep * 18) + 42;
      sum += Math.sin(Math.PI * 2 * kickF * (localStep * stepSec)) * 0.22 * spec.drive * Math.exp(-localStep * 12);
    }

    out[i] = Math.tanh(sum * 0.85);
  }

  // Smooth loop join cross-fade at ends (128 samples) so loops never click.
  const cross = Math.min(128, Math.floor(totalSamples / 16));
  for (let i = 0; i < cross; i++) {
    const a = i / cross;
    const head = out[i];
    const tail = out[totalSamples - cross + i];
    const blended = head * a + tail * (1 - a);
    out[i] = blended * a;
    out[totalSamples - cross + i] = blended * (1 - a);
  }

  return out;
}
