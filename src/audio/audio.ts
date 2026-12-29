// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Modest-volume Web Audio mixer, stereo panning, and adaptive track switching.

import { W } from '../core/const.ts';
import type { SimEvent } from '../core/types.ts';
import type { World } from '../core/world.ts';
import { MUSIC_RATE, renderTrack } from './music.ts';
import type { TrackName } from './music.ts';
import { RATE, SOUNDS } from './synth.ts';
import type { SoundName } from './synth.ts';

/** Modest maximum output gain ceiling to protect tabletop console speakers and ears. */
const CEILING = 0.42;
const MUSIC_LEVEL = 0.3;

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundName, AudioBuffer>();
  private songs = new Map<TrackName, AudioBuffer>();
  private currentTrack: { name: TrackName; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private last = new Map<SoundName, number>();
  private volume = 0.5;
  private musicOn = true;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && typeof document !== 'undefined' && !document.hidden) {
        void this.ctx.resume();
      }
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume * CEILING;
    this.master.connect(comp).connect(this.ctx.destination);
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume * CEILING, this.ctx.currentTime, 0.03);
    }
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    if (this.currentTrack && this.ctx) {
      this.currentTrack.gain.gain.setTargetAtTime(on ? MUSIC_LEVEL : 0, this.ctx.currentTime, 0.12);
    }
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  cue(name: TrackName): void {
    if (!this.ctx || !this.master) return;
    if (this.currentTrack?.name === name) return;
    if (this.currentTrack) {
      try {
        this.currentTrack.src.stop();
      } catch {
        // Ignore already-stopped source.
      }
      this.currentTrack = null;
    }
    let buf = this.songs.get(name);
    if (!buf) {
      const data = renderTrack(name);
      buf = this.ctx.createBuffer(1, data.length, MUSIC_RATE);
      buf.getChannelData(0).set(data);
      this.songs.set(name, buf);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = this.musicOn ? MUSIC_LEVEL : 0;
    src.connect(gain).connect(this.master);
    src.start();
    this.currentTrack = { name, src, gain };
  }

  play(name: SoundName, x = W / 2, gainScale = 1): void {
    if (!this.ctx || !this.master || this.volume <= 0) return;
    const now = this.ctx.currentTime;
    const minGap = name === 'shoot' || name === 'hit' ? 0.045 : 0.03;
    const prev = this.last.get(name) ?? -1;
    if (now - prev < minGap) return;
    this.last.set(name, now);

    let buf = this.buffers.get(name);
    if (!buf) {
      const data = SOUNDS[name]();
      buf = this.ctx.createBuffer(1, data.length, RATE);
      buf.getChannelData(0).set(data);
      this.buffers.set(name, buf);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = gainScale;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.85, Math.min(0.85, (x / W) * 2 - 1));
    src.connect(gain).connect(pan).connect(this.master);
    src.start();
  }

  handle(events: SimEvent[], world: World): void {
    if (world.phase === 'break') this.cue('shop');
    else if (world.boss) this.cue('boss');
    else if (world.phase === 'wave') this.cue('combat');

    for (const e of events) {
      switch (e.t) {
        case 'shoot':
          this.play(e.kind === 'missile' ? 'missile' : 'shoot', e.x, e.kind === 'missile' ? 0.75 : 0.45);
          break;
        case 'hit':
          this.play('hit', e.x, 0.35);
          break;
        case 'kill':
          this.play('kill', e.x, 0.65);
          break;
        case 'explosion':
          this.play('explosion', e.x, e.size === 'huge' ? 1 : 0.75);
          break;
        case 'emp':
          this.play('emp', e.x, 0.95);
          break;
        case 'pickup':
          this.play('pickup', e.x, 0.55);
          break;
        case 'upgrade':
          this.play('upgrade', e.x, 0.9);
          break;
        case 'shopDenied':
          this.play('denied', e.x, 0.55);
          break;
        case 'playerHit':
          this.play('playerHit', e.x, 0.8);
          break;
        case 'revive':
          this.play('revive', e.x, 0.85);
          break;
        case 'waveStart':
          this.play(e.boss ? 'bossWarn' : 'waveStart', W / 2, 0.9);
          break;
        case 'waveClear':
          this.play('waveClear', W / 2, 0.85);
          break;
      }
    }
  }
}
