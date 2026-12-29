// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Tabletop-friendly HUD: top-center wave/shop/boss banner and bottom 4-player status dock.

import { MAX_EMP_CHARGES, PLAYER_COLORS, W, H } from '../core/const.ts';
import type { World } from '../core/world.ts';
import { chamferPanel, outlined, roundRect, setFont } from './draw.ts';
import type { Ctx } from './draw.ts';

export const PAUSE_BTN = { x: W / 2 + 340, y: 18, w: 112, h: 46 } as const;

export function drawHud(
  g: Ctx,
  world: World,
  sources: Map<number, string>,
  fps: number,
  showFps: boolean,
  onBoard = false,
): void {
  // 1. Top-Center Wave / Shop Break / Boss Banner (keeps top-left & top-right corners 100% open!)
  const bx = W / 2 - 310;
  const by = 14;
  const bw = 620;
  const bh = world.boss ? 92 : 76;

  g.save();
  chamferPanel(g, bx, by, bw, bh, 14);
  g.fillStyle = 'rgba(8, 14, 28, 0.88)';
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = world.phase === 'break' ? '#58f0a4' : world.boss ? '#ff5268' : '#3a78b8';
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';

  if (world.phase === 'break') {
    setFont(g, 24, 800);
    outlined(g, `SHOP BREAK — ${Math.ceil(world.breakTimer)}s`, W / 2, by + 26, '#64ffaf');
    setFont(g, 15, 700);
    outlined(
      g,
      `WAVE ${world.wave} CLEARED · PLACE ROBOTS ON TOP-LEFT OR TOP-RIGHT CIRCLES`,
      W / 2,
      by + 54,
      '#dce9fa',
    );
  } else if (world.boss) {
    setFont(g, 21, 800);
    outlined(g, `WAVE ${world.wave} BOSS — ${world.boss.name.toUpperCase()}`, W / 2, by + 22, '#ff7282');

    // Boss HP bar with phase markers
    const barX = bx + 36;
    const barY = by + 42;
    const barW = bw - 72;
    const barH = 18;
    roundRect(g, barX, barY, barW, barH, 6);
    g.fillStyle = 'rgba(22, 12, 20, 0.92)';
    g.fill();
    const frac = Math.max(0, world.boss.hp / world.boss.maxHp);
    if (frac > 0) {
      roundRect(g, barX + 2, barY + 2, Math.max(8, (barW - 4) * frac), barH - 4, 4);
      g.fillStyle = world.boss.phase === 3 ? '#ff3a54' : world.boss.phase === 2 ? '#ff8b38' : '#f04272';
      g.fill();
    }
    g.strokeStyle = '#ff9aa8';
    g.lineWidth = 1.5;
    roundRect(g, barX, barY, barW, barH, 6);
    g.stroke();

    // Phase notch marks at 33% and 67%
    g.fillStyle = 'rgba(255, 255, 255, 0.65)';
    g.fillRect(barX + barW * 0.34, barY, 2, barH);
    g.fillRect(barX + barW * 0.67, barY, 2, barH);

    setFont(g, 13, 700);
    outlined(g, `RESERVES: ${world.reserves}   ·   HOSTILES: ${world.monsters.length}`, W / 2, by + 76, '#cddcf4');
  } else {
    setFont(g, 22, 800);
    outlined(g, `WAVE ${world.wave}${world.endless ? ' (ENDLESS)' : ' / 15'} — ${world.waveTitle.toUpperCase()}`, W / 2, by + 26, '#ffffff');
    setFont(g, 15, 700);
    const activeCount = world.monsters.length + world.telegraphs.length;
    outlined(g, `MONSTERS: ${activeCount}   ·   SQUAD RESERVES: ${world.reserves}`, W / 2, by + 54, '#cddcf4');
  }

  // Pause button right next to center HUD (hidden on Board console where OS provides top-right menu button)
  if (!onBoard) {
    chamferPanel(g, PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, PAUSE_BTN.h, 10);
    g.fillStyle = 'rgba(12, 20, 36, 0.88)';
    g.fill();
    g.strokeStyle = '#4f6d96';
    g.lineWidth = 2;
    g.stroke();
    setFont(g, 15, 800);
    outlined(g, 'PAUSE', PAUSE_BTN.x + PAUSE_BTN.w / 2, PAUSE_BTN.y + PAUSE_BTN.h / 2 + 1, '#e6f0ff');
  }

  if (showFps) {
    g.textAlign = 'left';
    setFont(g, 14, 700, true);
    outlined(g, `${Math.round(fps)} FPS`, W / 2 - 420, 34, '#92b2d8');
  }

  // Center dramatic wave / phase announcement banner
  if (world.time < world.bannerUntil && world.bannerText) {
    const rem = world.bannerUntil - world.time;
    const alpha = Math.min(1, rem * 2);
    g.save();
    g.globalAlpha = alpha;
    chamferPanel(g, W / 2 - 270, 290, 540, world.bannerSub ? 96 : 64, 14);
    g.fillStyle = 'rgba(8, 14, 28, 0.78)';
    g.fill();
    g.strokeStyle = world.phase === 'break' ? 'rgba(98, 255, 170, 0.65)' : 'rgba(82, 224, 255, 0.55)';
    g.lineWidth = 2;
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 38, 900);
    outlined(g, world.bannerText, W / 2, 324, world.phase === 'break' ? '#62ffaa' : '#ffffff', 'rgba(4,8,16,0.95)', 6);
    if (world.bannerSub) {
      setFont(g, 18, 700);
      outlined(g, world.bannerSub, W / 2, 364, '#ffd778', 'rgba(4,8,16,0.95)', 4);
    }
    g.restore();
  }

  // 2. Bottom 4-Player Status Dock (slim, clean, centered across bottom edge)
  const n = world.robots.length;
  const cardW = 356;
  const gap = 22;
  const totalW = n * cardW + (n - 1) * gap;
  const startX = (W - totalW) / 2;
  const cardY = H - 82;
  const cardH = 70;

  for (let i = 0; i < n; i++) {
    const r = world.robots[i];
    const col = PLAYER_COLORS[r.slot % PLAYER_COLORS.length];
    const cx = startX + i * (cardW + gap);

    chamferPanel(g, cx, cardY, cardW, cardH, 10);
    g.fillStyle = 'rgba(8, 14, 28, 0.90)';
    g.fill();
    g.lineWidth = r.downed ? 3 : 2;
    g.strokeStyle = r.downed ? '#ff4e62' : col;
    g.stroke();

    // Accent stripe
    g.fillStyle = col;
    g.fillRect(cx + 10, cardY + 10, 6, cardH - 20);

    // Callsign + source + Scrap
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    setFont(g, 16, 800);
    outlined(g, `${r.callsign}`, cx + 26, cardY + 20, col, 'rgba(4,8,16,0.95)', 3);

    const src = sources.get(r.slot) ?? '';
    if (src) {
      setFont(g, 11, 700);
      g.fillStyle = '#92adc8';
      g.fillText(src, cx + 122, cardY + 20);
    }

    g.textAlign = 'right';
    setFont(g, 16, 800);
    outlined(g, `${r.scrap} SCRAP`, cx + cardW - 16, cardY + 20, '#ffd85e', 'rgba(4,8,16,0.95)', 3);

    // Hull & Shield pips
    const pipW = 11;
    const pipH = 12;
    let px = cx + 26;
    const py = cardY + 38;
    const maxShowHull = Math.min(14, r.maxHull);
    for (let h = 0; h < maxShowHull; h++) {
      g.fillStyle = h < r.hull ? '#52f090' : 'rgba(50, 65, 90, 0.7)';
      g.fillRect(px, py, pipW - 2, pipH);
      px += pipW;
    }
    if (r.maxShield > 0) {
      px += 6;
      const maxSh = Math.min(8, r.maxShield);
      for (let s = 0; s < maxSh; s++) {
        g.fillStyle = s < r.shield ? '#46dcff' : 'rgba(40, 75, 100, 0.6)';
        g.fillRect(px, py, 9, pipH);
        px += 10;
      }
    }

    // EMP pips bottom-right
    g.textAlign = 'right';
    setFont(g, 12, 800);
    g.fillStyle = r.emp > 0 ? '#6ae8ff' : '#5e7088';
    g.fillText(`EMP ${r.emp}/${MAX_EMP_CHARGES}`, cx + cardW - 16, cardY + 46);

    // Compact upgrade level strip
    g.textAlign = 'left';
    setFont(g, 11, 700);
    g.fillStyle = '#9bb2cc';
    g.fillText(
      `BRL ${r.loadout.barrels} · DMG ${r.loadout.damage} · SPD ${r.loadout.firerate} · RKT ${r.loadout.missiles}`,
      cx + 26,
      cardY + 59,
    );
  }

  g.restore();
}
