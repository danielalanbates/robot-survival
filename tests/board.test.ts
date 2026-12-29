// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { App } from '../src/app/app.ts';
import { Audio } from '../src/audio/audio.ts';
import { newCampaign } from '../src/core/campaign.ts';
import { InputManager } from '../src/input/manager.ts';
import type { Platform } from '../src/input/platform.ts';
import type { Renderer } from '../src/render/renderer.ts';

function fakeRenderer(): Renderer {
  return {
    fx: { clear() {}, handle() {}, update() {}, draw() {} },
    draw() {},
    resize() {},
    toGame: (x: number, y: number) => ({ x, y }),
  } as unknown as Renderer;
}

test('board platform refuses overwrite when load failed and persists normally otherwise', async () => {
  let saved = '';
  let failLoad = false;
  const platform: Platform = {
    onContacts() {},
    setPauseMenu() {},
    onPauseResult() {},
    onPause() {},
    onResume() {},
    async load() {
      return null;
    },
    loadFailed: () => failLoad,
    async save(text: string) {
      if (!failLoad) saved = text;
    },
    quit() {},
  };

  const app = new App(new InputManager(), fakeRenderer(), new Audio(), platform, (t) => {
    void platform.save(t);
  });
  app.setCampaign(newCampaign());
  (app as unknown as { activate: (id: string) => void }).activate('vol+');
  assert.ok(saved.includes('"volume"'));

  saved = '';
  failLoad = true;
  (app as unknown as { activate: (id: string) => void }).activate('vol-');
  assert.equal(saved, '');
});
