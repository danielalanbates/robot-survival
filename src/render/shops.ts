// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Renders the Top-Left Offense Workshop, Top-Right Tech Workshop, circular upgrade pads,
// live animated corner Engineers, instant welding arcs, and the early-launch Ready pad.

import { ENGINEER_HOMES, PLAYER_COLORS, READY_PAD, SHOP_RADIUS, SHOP_REBUY_COOLDOWN } from '../core/const.ts';
import type { UpgradeKey } from '../core/types.ts';
import { canAffordUpgrade, UPGRADE_KEYS, UPGRADES, upgradeCost } from '../core/upgrades.ts';
import type { World } from '../core/world.ts';
import type { ArtAtlas } from './art.ts';
import { imgReady } from './art.ts';
import { chamferPanel, outlined, setFont } from './draw.ts';
import type { Ctx } from './draw.ts';

function drawUpgradeIcon(g: Ctx, key: UpgradeKey, x: number, y: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  switch (key) {
    case 'barrels':
      // Triple cannon barrels
      for (const ox of [-9, 0, 9]) {
        g.fillRect(ox - 2.2, -13, 4.4, 22);
      }
      g.fillRect(-13, 6, 26, 7);
      break;
    case 'damage':
      // Lightning / high-energy plasma core bolt
      g.beginPath();
      g.moveTo(3, -15);
      g.lineTo(-9, 1);
      g.lineTo(-1, 1);
      g.lineTo(-4, 15);
      g.lineTo(10, -2);
      g.lineTo(2, -2);
      g.closePath();
      g.fill();
      break;
    case 'firerate':
      // Twin forward chevrons for rapid cycling
      for (const oy of [-5, 6]) {
        g.beginPath();
        g.moveTo(-11, oy + 5);
        g.lineTo(0, oy - 7);
        g.lineTo(11, oy + 5);
        g.stroke();
      }
      break;
    case 'missiles':
      // Rocket silhouette
      g.beginPath();
      g.moveTo(0, -15);
      g.lineTo(7, -3);
      g.lineTo(7, 9);
      g.lineTo(12, 14);
      g.lineTo(4, 11);
      g.lineTo(-4, 11);
      g.lineTo(-12, 14);
      g.lineTo(-7, 9);
      g.lineTo(-7, -3);
      g.closePath();
      g.fill();
      break;
    case 'armor':
      // Heavy hexagonal armor plate
      g.beginPath();
      g.moveTo(0, -14);
      g.lineTo(12, -7);
      g.lineTo(12, 5);
      g.lineTo(0, 14);
      g.lineTo(-12, 5);
      g.lineTo(-12, -7);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 4.5, 0, Math.PI * 2);
      g.fill();
      break;
    case 'shield':
      // Curved energy barrier arcs
      for (const r of [14, 8]) {
        g.beginPath();
        g.arc(0, 2, r, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      }
      g.beginPath();
      g.arc(0, 6, 3.5, 0, Math.PI * 2);
      g.fill();
      break;
    case 'turbo':
      // Twin thruster arrows / speed lines
      g.beginPath();
      g.moveTo(-9, 10);
      g.lineTo(-9, -10);
      g.lineTo(-14, -4);
      g.moveTo(-9, -10);
      g.lineTo(-4, -4);
      g.moveTo(8, 10);
      g.lineTo(8, -10);
      g.lineTo(3, -4);
      g.moveTo(8, -10);
      g.lineTo(13, -4);
      g.stroke();
      break;
    case 'repair':
      // Clean tactical repair cross
      g.fillRect(-4, -13, 8, 26);
      g.fillRect(-13, -4, 26, 8);
      break;
  }
  g.restore();
}

export function drawWorkshops(g: Ctx, world: World, atlas: ArtAtlas, t: number): void {
  const isBreak = world.phase === 'break';

  // Subtle corner bay header badges & illumination during break.
  for (const corner of ['left', 'right'] as const) {
    const home = ENGINEER_HOMES[corner];
    const isLeft = corner === 'left';
    const bx = isLeft ? 22 : 1920 - 382;
    const by = 18;

    g.save();
    if (isBreak) {
      const grad = g.createRadialGradient(
        isLeft ? 195 : 1920 - 195,
        220,
        20,
        isLeft ? 195 : 1920 - 195,
        220,
        300,
      );
      grad.addColorStop(0, isLeft ? 'rgba(255, 165, 52, 0.20)' : 'rgba(56, 220, 255, 0.20)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad;
      g.fillRect(isLeft ? 0 : 1920 - 480, 0, 480, 460);
    }

    // Workshop placard bar tucked cleanly at the corner edge.
    g.globalAlpha = isBreak ? 0.96 : 0.45;
    chamferPanel(g, bx + (isLeft ? 94 : 0), by, 266, 44, 10);
    g.fillStyle = 'rgba(10, 16, 28, 0.88)';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = home.color;
    g.stroke();

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 16, 800);
    outlined(
      g,
      isBreak ? `${home.title.toUpperCase()} — OPEN` : home.title.toUpperCase(),
      bx + (isLeft ? 94 : 0) + 133,
      by + 23,
      home.color,
    );
    g.restore();
  }

  // Draw the 8 circular Upgrade Pads (4 Top-Left, 4 Top-Right).
  for (const key of UPGRADE_KEYS) {
    const pad = UPGRADES[key];
    const accent = pad.corner === 'left' ? '#ffaa3b' : '#40dcff';
    const anyAffordable = isBreak && world.robots.some((r) => r.alive && canAffordUpgrade(r, key));
    const minLevel = Math.min(...world.robots.map((r) => r.loadout[key]));
    const maxLevel = Math.max(...world.robots.map((r) => r.loadout[key]));
    const allMaxed = key !== 'repair' && minLevel >= pad.maxLevel;
    const minCost = Math.min(...world.robots.map((r) => upgradeCost(key, r.loadout[key])));

    g.save();
    g.globalAlpha = isBreak ? 1 : 0.28;

    // Outer rotating dash ring when active & affordable.
    if (isBreak) {
      g.save();
      g.translate(pad.x, pad.y);
      g.rotate((pad.corner === 'left' ? 1 : -1) * t * (anyAffordable ? 0.9 : 0.25));
      g.strokeStyle = allMaxed ? '#788ca6' : anyAffordable ? accent : 'rgba(140, 165, 195, 0.45)';
      g.lineWidth = anyAffordable ? 3 : 2;
      g.setLineDash([12, 8]);
      g.beginPath();
      g.arc(0, 0, SHOP_RADIUS + 5, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // Pad floor circle
    g.beginPath();
    g.arc(pad.x, pad.y, SHOP_RADIUS, 0, Math.PI * 2);
    g.fillStyle = isBreak
      ? anyAffordable
        ? 'rgba(14, 24, 42, 0.88)'
        : 'rgba(12, 18, 30, 0.78)'
      : 'rgba(10, 14, 24, 0.52)';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = allMaxed ? '#687990' : anyAffordable ? accent : 'rgba(120, 145, 175, 0.5)';
    g.stroke();

    // Per-player standing / re-buy cooldown ring inside the circle
    if (isBreak) {
      for (const r of world.robots) {
        if (r.activePad !== key) continue;
        const pCol = PLAYER_COLORS[r.slot % PLAYER_COLORS.length];
        const cd = r.shopCooldowns[key] ?? 0;
        const frac = cd > 0 ? 1 - cd / SHOP_REBUY_COOLDOWN : 1;
        g.beginPath();
        g.arc(pad.x, pad.y, SHOP_RADIUS - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        g.strokeStyle = pCol;
        g.lineWidth = 4;
        g.stroke();
      }
    }

    // Icon & labels
    drawUpgradeIcon(g, key, pad.x, pad.y - 16, allMaxed ? '#7e90a8' : anyAffordable ? '#ffffff' : '#94a7bf');

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 13, 800);
    outlined(g, pad.shortName, pad.x, pad.y + 11, allMaxed ? '#8fa0b5' : '#f2f7ff', 'rgba(4,8,16,0.95)', 3);

    if (isBreak) {
      setFont(g, 13, 800);
      const costText = allMaxed
        ? 'MAX'
        : world.robots.length === 1
          ? `${minCost} SCRAP · LV ${maxLevel}`
          : `${minCost}+ SCRAP`;
      const costColor = allMaxed ? '#9db0c8' : anyAffordable ? '#66ff9e' : '#ff9878';
      outlined(g, costText, pad.x, pad.y + 30, costColor, 'rgba(4,8,16,0.95)', 3);
    }

    g.restore();
  }

  // Center Ready-Early pad during shop break
  if (isBreak) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    g.save();
    g.beginPath();
    g.arc(READY_PAD.x, READY_PAD.y, READY_PAD.r, 0, Math.PI * 2);
    g.fillStyle = `rgba(18, 36, 56, ${0.72 + pulse * 0.14})`;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#55e8a4';
    g.stroke();

    if (world.readyTimer > 0) {
      const frac = Math.min(1, world.readyTimer / 0.9);
      g.beginPath();
      g.arc(READY_PAD.x, READY_PAD.y, READY_PAD.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 5;
      g.stroke();
    }

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 14, 800);
    outlined(g, 'NEXT WAVE', READY_PAD.x, READY_PAD.y - 8, '#72ffbc');
    setFont(g, 12, 700);
    outlined(g, 'ALL READY', READY_PAD.x, READY_PAD.y + 12, '#dce9f8');
    g.restore();
  }

  // Draw the two Corner Engineers + live instant welding beams
  for (const corner of ['left', 'right'] as const) {
    const eng = world.engineers[corner];
    const home = ENGINEER_HOMES[corner];
    const spr = atlas.engineers[corner];
    const bob = Math.sin(t * (eng.weldTimer > 0 ? 18 : 3.5) + (corner === 'left' ? 0 : 2)) * 3;

    // Live instant weld beam connecting Engineer to Robot being upgraded
    if (eng.weldTimer > 0 && eng.weldRobotSlot !== null) {
      const robot = world.robot(eng.weldRobotSlot);
      if (robot) {
        g.save();
        g.strokeStyle = home.color;
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(eng.x, eng.y);
        g.lineTo(robot.x, robot.y);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2.5;
        g.stroke();
        g.restore();
      }
    }

    g.save();
    g.translate(eng.x, eng.y + bob);
    // Ground contact shadow
    g.beginPath();
    g.ellipse(0, 34, 26, 10, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(0, 0, 0, 0.45)';
    g.fill();

    if (imgReady(spr)) {
      g.drawImage(spr, -44, -44, 88, 88);
    } else {
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fillStyle = home.color;
      g.fill();
    }

    g.textAlign = 'center';
    g.textBaseline = 'top';
    setFont(g, 13, 800);
    outlined(g, home.name.toUpperCase(), 0, 38, home.color, 'rgba(4,8,16,0.95)', 3);
    g.restore();

    if (world.time < eng.calloutUntil && eng.callout) {
      const cx = corner === 'left' ? 148 : 1920 - 148;
      const cy = 192;
      g.save();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      setFont(g, 14, 800);
      outlined(g, eng.callout, cx, cy, '#ffffff', 'rgba(4,8,16,0.95)', 4);
      g.restore();
    }
  }
}
