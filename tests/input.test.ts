// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { InputManager } from '../src/input/manager.ts';

test('board robot piece joins by glyphId, rotates 360 deg, and rebinds after lift', () => {
  const input = new InputManager();
  input.setPieces([{ id: 10, x: 400, y: 500, angle: 0, glyph: 5, isTouched: true }]);
  const seat = input.joinPiece(0, input.pieces.get(10)!);
  assert.equal(seat.glyph, 5);

  input.update(1 / 60);
  const first = input.read(0);
  assert.equal(first?.present, true);
  assert.equal(first?.piece, true);

  // Lift the piece
  input.setPieces([]);
  for (let i = 0; i < 20; i++) input.update(1 / 60); // ~0.33s

  // Set back down nearby with new contactId -> triggers EMP lift-and-drop & rebinds by glyphId
  input.setPieces([{ id: 22, x: 420, y: 515, angle: 90, glyph: 5, isTouched: false }]);
  input.update(1 / 60);
  const rebound = input.read(0);
  assert.equal(rebound?.present, true);
  assert.equal(rebound?.emp, true);
  assert.equal(input.seats.get(0)?.contactId, 22);
});

test('touch drags stay relative without teleporting', () => {
  const input = new InputManager();
  const s = input.join(0, 'touch', { x: 800, y: 500 });
  input.pointerDown('f1', 200, 200);
  input.pointerMove('f1', 250, 240);
  assert.ok(Math.abs(s.x - 857.5) < 1);
  assert.ok(Math.abs(s.y - 546) < 1);
  input.pointerUp('f1');
});

test('keyboard and gamepad slots fire EMP and move independently', () => {
  const input = new InputManager();
  input.join(0, 'keys1');
  input.join(1, 'keys2');
  input.keyDown('KeyD', false);
  input.keyDown('Slash', false);
  input.update(1 / 60);

  const p0 = input.read(0);
  const p1 = input.read(1);
  assert.equal(p0?.dx, 1);
  assert.equal(p1?.emp, true);
});
