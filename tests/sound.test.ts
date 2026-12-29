// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderTrack } from '../src/audio/music.ts';
import { SOUNDS } from '../src/audio/synth.ts';

test('all sound effects are audible and strictly bounded without clipping', () => {
  for (const [name, fn] of Object.entries(SOUNDS)) {
    const buf = fn();
    assert.ok(buf.length > 0, `${name} is empty`);
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = Math.abs(buf[i]);
      assert.ok(Number.isFinite(v), `${name} has non-finite sample`);
      if (v > peak) peak = v;
    }
    assert.ok(peak > 0.02, `${name} is too quiet (${peak})`);
    assert.ok(peak <= 0.96, `${name} clips (${peak})`);
  }
});

test('all music tracks render cleanly and join seamlessly at zero-crossings', () => {
  for (const name of ['menu', 'combat', 'shop', 'boss'] as const) {
    const buf = renderTrack(name);
    assert.ok(buf.length > 22050, `${name} track too short`);
    assert.ok(Math.abs(buf[0]) < 0.05, `${name} start sample non-zero (${buf[0]})`);
    assert.ok(Math.abs(buf[buf.length - 1]) < 0.05, `${name} end sample non-zero (${buf[buf.length - 1]})`);
  }
});
