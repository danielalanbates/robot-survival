// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Main Canvas 2D renderer coordinating arena floor, corner shops, entities, VFX, HUD, and UI screens.

import { H, W } from '../core/const.ts';
import type { View } from '../app/view.ts';
import { createArtAtlas, imgReady } from './art.ts';
import type { Ctx } from './draw.ts';
import { drawMonsters, drawPickups, drawProjectiles, drawRobot, drawTelegraphs } from './entities.ts';
import { Effects } from './fx.ts';
import { drawHud } from './hud.ts';
import { drawScreen } from './screens.ts';
import { drawWorkshops } from './shops.ts';

export class Renderer {
  readonly fx = new Effects();
  readonly atlas = createArtAtlas();
  private g: Ctx;
  private fpsEma = 60;

  constructor(private el: HTMLCanvasElement) {
    const g = el.getContext('2d', { alpha: false });
    if (!g) throw new Error('Canvas 2D is not available');
    this.g = g;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    this.el.style.width = `${W * scale}px`;
    this.el.style.height = `${H * scale}px`;
    this.el.width = Math.max(1, Math.round(W * scale * dpr));
    this.el.height = Math.max(1, Math.round(H * scale * dpr));
  }

  toGame(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.el.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * W,
      y: ((clientY - r.top) / Math.max(1, r.height)) * H,
    };
  }

  draw(v: View, dt: number): void {
    const g = this.g;
    if (dt > 0) this.fpsEma += (1 / dt - this.fpsEma) * 0.05;
    this.fx.update(v.screen === 'paused' ? 0 : dt);

    g.save();
    g.scale(this.el.width / W, this.el.height / H);

    if (v.screen === 'play' || (v.screen === 'paused' && v.world)) {
      const world = v.world!;
      const shakeMag = v.campaign.settings.reducedFlash ? 0 : this.fx.shake;
      if (shakeMag > 0.2 && v.screen === 'play') {
        const sx = (Math.random() - 0.5) * shakeMag;
        const sy = (Math.random() - 0.5) * shakeMag;
        g.translate(sx, sy);
      }

      if (imgReady(this.atlas.arenaFloor)) {
        g.drawImage(this.atlas.arenaFloor, 0, 0, W, H);
      } else {
        g.fillStyle = '#0c1524';
        g.fillRect(0, 0, W, H);
      }

      // Corner shops, upgrade pads, and animated engineers
      drawWorkshops(g, world, this.atlas, v.time);

      // Arena entities
      drawTelegraphs(g, world, v.time);
      drawPickups(g, world, v.time);
      drawMonsters(g, world, this.atlas, v.time);
      for (const r of world.robots) {
        drawRobot(g, r, this.atlas, v.time, true);
      }
      drawProjectiles(g, world);
      this.fx.draw(g);

      // Tabletop HUD
      drawHud(g, world, v.sources, this.fpsEma, v.campaign.settings.showFps, v.onBoard);

      if (v.screen === 'paused') {
        g.fillStyle = 'rgba(5, 9, 18, 0.72)';
        g.fillRect(0, 0, W, H);
        drawScreen(g, v, this.atlas);
      }
    } else {
      drawScreen(g, v, this.atlas);
    }

    g.restore();
  }
}
