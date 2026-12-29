// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Renders all UI screens: Title, Squad Lobby, Field Guide, Settings, Pause, Victory, Game Over, Input Test.

import type { View, Widget } from '../app/view.ts';
import { CHASSIS_NAMES, H, MAX_PLAYERS, PLAYER_COLORS, W } from '../core/const.ts';
import { BOSSES, MONSTERS } from '../core/enemies.ts';
import { UPGRADE_KEYS, UPGRADES } from '../core/upgrades.ts';
import type { ArtAtlas } from './art.ts';
import { imgReady } from './art.ts';
import { chamferPanel, outlined, roundRect, setFont } from './draw.ts';
import type { Ctx } from './draw.ts';

function drawWidget(g: Ctx, w: Widget, focused: boolean, dwellFrac: number, atlas: ArtAtlas, v: View): void {
  const accent = w.owner !== undefined ? PLAYER_COLORS[w.owner % PLAYER_COLORS.length] : '#38dcff';

  if (w.style === 'pad') {
    const slot = w.owner ?? 0;
    const prof = v.campaign.profiles[slot];
    const seat = v.seats.get(slot);
    const col = PLAYER_COLORS[slot % PLAYER_COLORS.length];

    g.save();
    chamferPanel(g, w.x, w.y, w.w, w.h, 18);
    g.fillStyle = seat ? 'rgba(14, 24, 44, 0.92)' : 'rgba(10, 16, 30, 0.78)';
    g.fill();
    g.lineWidth = seat ? 4 : 2.5;
    g.strokeStyle = seat ? col : focused ? '#ffffff' : 'rgba(110, 145, 190, 0.45)';
    g.stroke();

    // Header band
    g.fillStyle = seat ? col : 'rgba(56, 78, 112, 0.45)';
    g.fillRect(w.x + 20, w.y + 18, w.w - 40, 6);

    const cx = w.x + w.w / 2;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 20, 800);
    outlined(g, `ROBOT ${slot + 1}`, cx, w.y + 48, seat ? col : '#92adc8');

    if (seat && prof) {
      const spr = atlas.robots[prof.chassis % atlas.robots.length];
      const rx = cx;
      const ry = w.y + 158;
      const angle = seat.source === 'piece' ? seat.aim : Math.sin(v.time * 1.4 + slot) * 0.25;

      g.beginPath();
      g.arc(rx, ry, 62, 0, Math.PI * 2);
      g.fillStyle = 'rgba(8, 14, 26, 0.7)';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = col;
      g.stroke();

      g.save();
      g.translate(rx, ry);
      g.rotate(angle);
      // Aim sight preview
      g.strokeStyle = col;
      g.globalAlpha = 0.65;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -34);
      g.lineTo(0, -80);
      g.stroke();
      g.globalAlpha = 1;
      if (imgReady(spr)) {
        g.drawImage(spr, -48, -48, 96, 96);
      }
      g.restore();

      setFont(g, 19, 800);
      outlined(g, prof.callsign, cx, w.y + 244, '#ffffff');
      setFont(g, 14, 700);
      outlined(g, w.sub ?? 'READY', cx, w.y + 272, '#9ec0e6');
    } else {
      g.beginPath();
      g.arc(cx, w.y + 158, 54, 0, Math.PI * 2);
      g.setLineDash([8, 8]);
      g.lineWidth = 2.5;
      g.strokeStyle = 'rgba(130, 160, 200, 0.45)';
      g.stroke();
      g.setLineDash([]);

      setFont(g, 16, 700);
      outlined(g, 'PLACE ROBOT PIECE', cx, w.y + 150, '#b8cce4');
      setFont(g, 14, 700);
      outlined(g, 'OR TAP / CLICK TO JOIN', cx, w.y + 174, '#7d98b8');
    }
    g.restore();
    return;
  }

  g.save();
  g.globalAlpha = w.dimmed ? 0.45 : 1;
  chamferPanel(g, w.x, w.y, w.w, w.h, w.style === 'chip' ? 8 : 12);

  if (w.style === 'primary') {
    const grad = g.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
    grad.addColorStop(0, '#124a78');
    grad.addColorStop(1, '#0d3156');
    g.fillStyle = grad;
  } else if (w.style === 'chip') {
    g.fillStyle = 'rgba(16, 28, 48, 0.92)';
  } else {
    g.fillStyle = 'rgba(12, 20, 38, 0.88)';
  }
  g.fill();

  g.lineWidth = focused || w.selected ? 3.5 : 2;
  g.strokeStyle = focused ? '#ffffff' : w.selected ? accent : w.style === 'primary' ? '#4de2ff' : '#436088';
  g.stroke();

  if (dwellFrac > 0) {
    g.fillStyle = 'rgba(72, 224, 255, 0.25)';
    g.fillRect(w.x + 4, w.y + w.h - 8, (w.w - 8) * Math.min(1, dwellFrac), 4);
  }

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fontSize = w.style === 'chip' ? 14 : w.style === 'small' ? 17 : w.style === 'primary' ? 24 : 20;
  setFont(g, fontSize, 800);
  const ty = w.sub ? w.y + w.h / 2 - 11 : w.y + w.h / 2;
  outlined(g, w.label, w.x + w.w / 2, ty, w.style === 'primary' ? '#ffffff' : '#e4efff');

  if (w.sub) {
    setFont(g, 13, 700);
    outlined(g, w.sub, w.x + w.w / 2, w.y + w.h / 2 + 14, '#9ec2e8');
  }
  g.restore();
}

export function drawScreen(g: Ctx, v: View, atlas: ArtAtlas): void {
  // Compute max dwell fraction per widget id (for physical Piece resting over buttons)
  const dwellByWidget = new Map<string, number>();
  for (const d of v.dwell.values()) {
    const prev = dwellByWidget.get(d.id) ?? 0;
    dwellByWidget.set(d.id, Math.max(prev, d.t / 0.85));
  }

  if (v.screen === 'title') {
    drawTitleScreen(g, v, atlas);
  } else {
    // Draw dimmed arena floor behind menu screens for crisp cohesion
    if (imgReady(atlas.arenaFloor)) {
      g.drawImage(atlas.arenaFloor, 0, 0, W, H);
    } else {
      g.fillStyle = '#09111e';
      g.fillRect(0, 0, W, H);
    }
    g.fillStyle = 'rgba(6, 11, 22, 0.78)';
    g.fillRect(0, 0, W, H);

    if (v.screen === 'lobby') drawLobbyHeader(g, v);
    else if (v.screen === 'settings') drawSettingsHeader(g, v);
    else if (v.screen === 'codex') drawCodex(g, v, atlas);
    else if (v.screen === 'paused') drawPausedHeader(g);
    else if (v.screen === 'victory' || v.screen === 'failed') drawEndSummary(g, v);
    else if (v.screen === 'test') drawInputTest(g, v, atlas);
  }

  // Draw interactive widgets
  for (const w of v.widgets) {
    drawWidget(g, w, v.focusId === w.id, dwellByWidget.get(w.id) ?? 0, atlas, v);
  }

  // Draw active Board Pieces on non-play screens so players see where their pieces sit over menus
  if (v.screen !== 'play' && v.screen !== 'test') {
    for (const p of v.pieces.values()) {
      g.save();
      g.translate(p.x, p.y);
      g.beginPath();
      g.arc(0, 0, 38, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(84, 228, 255, 0.75)';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
    }
  }

  if (v.noticeMsg) {
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    setFont(g, 16, 700);
    outlined(g, v.noticeMsg, W / 2, H - 30, '#ffd478');
    g.restore();
  }
}

function drawTitleScreen(g: Ctx, v: View, atlas: ArtAtlas): void {
  if (imgReady(atlas.titleBackdrop)) {
    g.drawImage(atlas.titleBackdrop, 0, 0, W, H);
  } else {
    g.fillStyle = '#070c18';
    g.fillRect(0, 0, W, H);
  }

  // Left-side subtle dark gradient panel for crisp menu & title readability without hiding the heroes
  const scrim = g.createLinearGradient(0, 0, 740, 0);
  scrim.addColorStop(0, 'rgba(6, 10, 20, 0.94)');
  scrim.addColorStop(0.72, 'rgba(6, 10, 20, 0.78)');
  scrim.addColorStop(1, 'rgba(6, 10, 20, 0)');
  g.fillStyle = scrim;
  g.fillRect(0, 0, 760, H);

  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'top';
  setFont(g, 64, 900);
  outlined(g, 'ROBOT', 76, 128, '#ffffff', 'rgba(4,8,18,0.95)', 8);
  outlined(g, 'SURVIVAL', 76, 198, '#46dcff', 'rgba(4,8,18,0.95)', 8);

  setFont(g, 19, 700);
  outlined(g, '4-PLAYER CO-OP ARENA DEFENSE', 78, 282, '#ffae42');
  setFont(g, 16, 600);
  outlined(g, 'Survive incoming waves from all sides.', 78, 316, '#cddcf4');
  outlined(g, 'Place robots on corner shop circles for instant upgrades.', 78, 342, '#cddcf4');

  const c = v.campaign;
  if (c.gamesPlayed > 0) {
    chamferPanel(g, 76, 392, 460, 56, 10);
    g.fillStyle = 'rgba(10, 18, 34, 0.85)';
    g.fill();
    g.strokeStyle = '#3c5a80';
    g.lineWidth = 2;
    g.stroke();
    setFont(g, 15, 700);
    g.textBaseline = 'middle';
    outlined(
      g,
      `BEST WAVE ${c.bestWave}   ·   TOP SCORE ${c.bestScore}   ·   WINS ${c.wins}`,
      76 + 230,
      392 + 28,
      '#ffd974',
    );
  }

  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  setFont(g, 13, 600);
  outlined(g, 'Board Tabletop & Web · v1.0.1 · batesai.org', 78, H - 36, '#8ea9ca');
  g.restore();
}

function drawLobbyHeader(g: Ctx, v: View): void {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  setFont(g, 42, 900);
  outlined(g, 'SQUAD DEPLOYMENT BAY', W / 2, 74, '#ffffff');
  setFont(g, 18, 700);
  outlined(
    g,
    v.endlessMode
      ? 'ENDLESS SURVIVAL — PLACE ROBOT PIECES OR SELECT PADS (1 TO 4 PLAYERS)'
      : 'CAMPAIGN (15 WAVES) — PLACE ROBOT PIECES OR SELECT PADS (1 TO 4 PLAYERS)',
    W / 2,
    124,
    '#52e4ff',
  );
  setFont(g, 15, 600);
  outlined(
    g,
    'Controls: Board Robot Pieces (rotate to aim, lift & drop for EMP) · P1 WASD+Mouse · P2 Arrows · Gamepad · Touch',
    W / 2,
    162,
    '#b8cee8',
  );
  g.restore();
}

function drawSettingsHeader(g: Ctx, v: View): void {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  setFont(g, 42, 900);
  outlined(g, 'SETTINGS', W / 2, 96, '#ffffff');
  setFont(g, 17, 700);
  outlined(
    g,
    `Audio Output: ${Math.round(v.campaign.settings.volume * 100)}% (Modest Ceiling Active) · Palette & Tabletop Options`,
    W / 2,
    144,
    '#9ec0e6',
  );
  g.restore();
}

function drawPausedHeader(g: Ctx): void {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  setFont(g, 46, 900);
  outlined(g, 'MISSION PAUSED', W / 2, 220, '#ffffff');
  setFont(g, 18, 700);
  outlined(g, 'Squad progress is held safely while paused.', W / 2, 272, '#9ec0e6');
  g.restore();
}

function drawCodex(g: Ctx, v: View, atlas: ArtAtlas): void {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  setFont(g, 40, 900);
  outlined(g, v.codexPage === 0 ? 'FIELD GUIDE — SHOPS & CONTROLS' : 'FIELD GUIDE — MONSTER ROSTER', W / 2, 82, '#ffffff');

  if (v.codexPage === 0) {
    // Left column: Top-Left & Top-Right Shops
    chamferPanel(g, 110, 150, 820, 740, 18);
    g.fillStyle = 'rgba(12, 20, 36, 0.88)';
    g.fill();
    g.strokeStyle = '#ffaa3b';
    g.lineWidth = 2.5;
    g.stroke();

    g.textAlign = 'left';
    setFont(g, 24, 800);
    outlined(g, 'CORNER WORKSHOPS (BETWEEN WAVES)', 150, 198, '#ffbe58');
    setFont(g, 16, 600);
    outlined(g, 'Between every wave, Engineers Wren (Top-Left) and Bolt (Top-Right) open their pads.', 150, 236, '#dce9f8');
    outlined(g, 'Move your robot onto any circle to upgrade that stat INSTANTLY.', 150, 262, '#64ffaf');

    let y = 316;
    for (const key of UPGRADE_KEYS) {
      const u = UPGRADES[key];
      const badgeCol = u.corner === 'left' ? '#ffaa3b' : '#40dcff';
      setFont(g, 17, 800);
      outlined(g, `${u.corner === 'left' ? 'TOP-LEFT' : 'TOP-RIGHT'} · ${u.name}`, 150, y, badgeCol);
      setFont(g, 15, 600);
      outlined(g, `${u.blurb} (Base ${u.baseCost} Scrap)`, 150, y + 24, '#cfe0f5');
      y += 66;
    }

    // Right column: Controls & Co-op Rules
    chamferPanel(g, 990, 150, 820, 740, 18);
    g.fillStyle = 'rgba(12, 20, 36, 0.88)';
    g.fill();
    g.strokeStyle = '#40dcff';
    g.lineWidth = 2.5;
    g.stroke();

    setFont(g, 24, 800);
    outlined(g, 'CONTROLS & TACTICS', 1030, 198, '#52e4ff');

    const lines: [string, string][] = [
      ['Board Robot Pieces', 'Slide Robot to move, rotate to aim turret. Lift & set down for EMP.'],
      ['Keyboard + Mouse (P1)', 'W A S D moves, Mouse aims 360 deg, Space / F / Right-Click = EMP.'],
      ['Keyboard 2 (P2)', 'Arrow keys move, , / . aim turret, / or Enter = EMP.'],
      ['Gamepads (1 to 4)', 'Left stick moves, Right stick aims, X or RB fires EMP.'],
      ['Touchscreen', 'Drag near your robot to move without jumping.'],
      ['Auto-Fire Weapons', 'Cannons and seeking rockets fire automatically at monsters.'],
      ['Co-Op Reboot', 'Stand inside a downed ally circle for 1.2s to save a Squad Reserve.'],
      ['Early Wave Launch', 'During shop break, gather all robots on the center NEXT WAVE pad.'],
    ];
    let cy = 264;
    for (const [title, desc] of lines) {
      setFont(g, 17, 800);
      outlined(g, title, 1030, cy, '#ffffff');
      setFont(g, 15, 600);
      outlined(g, desc, 1030, cy + 24, '#b8cee8');
      cy += 72;
    }
  } else {
    // Monster & Boss visual roster
    const entries: { name: string; role: string; spr: HTMLImageElement | null }[] = [
      { name: MONSTERS.crawler.name, role: MONSTERS.crawler.blurb, spr: atlas.monsters.crawler },
      { name: MONSTERS.spitter.name, role: MONSTERS.spitter.blurb, spr: atlas.monsters.spitter },
      { name: MONSTERS.brute.name, role: MONSTERS.brute.blurb, spr: atlas.monsters.brute },
      { name: MONSTERS.splitter.name, role: MONSTERS.splitter.blurb, spr: atlas.monsters.splitter },
      { name: MONSTERS.sniper.name, role: MONSTERS.sniper.blurb, spr: atlas.monsters.sniper },
      { name: MONSTERS.sapper.name, role: MONSTERS.sapper.blurb, spr: atlas.monsters.sapper },
      { name: BOSSES.broodmother.name, role: `Wave 5 Boss · ${BOSSES.broodmother.blurb}`, spr: atlas.bosses.broodmother },
      { name: BOSSES.behemoth.name, role: `Wave 10 & 15 Bosses · ${BOSSES.behemoth.blurb}`, spr: atlas.bosses.behemoth },
    ];
    entries.forEach((e, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 110 + col * 880;
      const by = 154 + row * 182;
      chamferPanel(g, bx, by, 820, 156, 14);
      g.fillStyle = 'rgba(12, 20, 36, 0.88)';
      g.fill();
      g.strokeStyle = i >= 6 ? '#ff586e' : '#3d5c84';
      g.lineWidth = 2;
      g.stroke();

      if (imgReady(e.spr)) {
        g.drawImage(e.spr, bx + 22, by + 18, 120, 120);
      }
      g.textAlign = 'left';
      setFont(g, 21, 800);
      outlined(g, e.name, bx + 166, by + 56, i >= 6 ? '#ff7c8e' : '#ffffff');
      setFont(g, 15, 600);
      outlined(g, e.role, bx + 166, by + 94, '#c4d8f0');
    });
  }
  g.restore();
}

function drawEndSummary(g: Ctx, v: View): void {
  const world = v.world;
  if (!world) return;
  const win = v.screen === 'victory';

  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  setFont(g, 54, 900);
  outlined(g, win ? 'SECTOR SECURED' : 'SQUAD OVERRUN', W / 2, 120, win ? '#64ffaf' : '#ff5e6e');
  setFont(g, 22, 700);
  outlined(
    g,
    win
      ? `All 15 Waves Cleared · Difficulty: ${world.diffSpec.label}`
      : `Reached Wave ${world.wave} (${world.waveTitle}) · Difficulty: ${world.diffSpec.label}`,
    W / 2,
    176,
    '#dce9fa',
  );

  // Per-robot breakdown cards
  const n = world.robots.length;
  const cardW = 390;
  const gap = 26;
  const startX = (W - (n * cardW + (n - 1) * gap)) / 2;

  for (let i = 0; i < n; i++) {
    const r = world.robots[i];
    const col = PLAYER_COLORS[r.slot % PLAYER_COLORS.length];
    const cx = startX + i * (cardW + gap);
    const cy = 240;

    chamferPanel(g, cx, cy, cardW, 430, 16);
    g.fillStyle = 'rgba(10, 18, 34, 0.90)';
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.stroke();

    g.textAlign = 'center';
    setFont(g, 24, 800);
    outlined(g, r.callsign, cx + cardW / 2, cy + 44, col);
    setFont(g, 14, 700);
    outlined(g, CHASSIS_NAMES[r.chassis % CHASSIS_NAMES.length].toUpperCase(), cx + cardW / 2, cy + 72, '#9bb6d6');

    const stats: [string, string][] = [
      ['SCORE', `${r.score}`],
      ['MONSTERS SLAIN', `${r.kills}`],
      ['DAMAGE DEALT', `${r.damageDealt}`],
      ['UPGRADES WELDED', `${r.upgradesBought}`],
      ['ACCURACY', r.shotsFired > 0 ? `${Math.round((r.shotsHit / r.shotsFired) * 100)}%` : '0%'],
      ['SCRAP BANKED', `${r.scrap}`],
    ];
    let sy = cy + 126;
    for (const [k, val] of stats) {
      g.textAlign = 'left';
      setFont(g, 15, 700);
      outlined(g, k, cx + 32, sy, '#9eb7d6');
      g.textAlign = 'right';
      setFont(g, 18, 800);
      outlined(g, val, cx + cardW - 32, sy, '#ffffff');
      sy += 46;
    }
  }
  g.restore();
}

function drawInputTest(g: Ctx, v: View, atlas: ArtAtlas): void {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  setFont(g, 38, 900);
  outlined(g, 'BOARD PIECE & INPUT DIAGNOSTICS', W / 2, 74, '#52e4ff');
  setFont(g, 17, 700);
  outlined(
    g,
    'Place physical Robot Pieces on the glass to verify glyphId, position, and orientation angle.',
    W / 2,
    118,
    '#d0e2f8',
  );

  // Draw live Board Pieces
  for (const p of v.pieces.values()) {
    const rad = (p.angle * Math.PI) / 180;
    g.save();
    g.translate(p.x, p.y);
    g.beginPath();
    g.arc(0, 0, 64, 0, Math.PI * 2);
    g.fillStyle = p.isTouched ? 'rgba(82, 230, 255, 0.25)' : 'rgba(255, 174, 58, 0.20)';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = p.isTouched ? '#52e6ff' : '#ffae3a';
    g.stroke();

    // Orientation tick (matches Board cos/sin convention)
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(rad) * 68, Math.sin(rad) * 68);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 4;
    g.stroke();

    const spr = atlas.robots[(p.glyph - 1 + 4) % 4];
    if (imgReady(spr)) {
      g.save();
      g.rotate(rad + Math.PI / 2);
      g.globalAlpha = 0.72;
      g.drawImage(spr, -36, -36, 72, 72);
      g.restore();
    }

    g.textAlign = 'left';
    setFont(g, 16, 800, true);
    outlined(
      g,
      `glyph ${p.glyph} · id ${p.id} · ${Math.round(p.angle)} deg · ${p.isTouched ? 'HELD' : 'PLACED'}`,
      78,
      0,
      '#ffffff',
    );
    g.restore();
  }

  // Summary box at center
  roundRect(g, W / 2 - 360, H - 200, 720, 120, 16);
  g.fillStyle = 'rgba(10, 16, 30, 0.88)';
  g.fill();
  g.strokeStyle = '#486894';
  g.lineWidth = 2;
  g.stroke();

  g.textAlign = 'center';
  setFont(g, 18, 800);
  outlined(g, `ACTIVE TRACKED PIECES: ${v.pieces.size}`, W / 2, H - 156, '#64ffaf');
  setFont(g, 15, 600);
  outlined(
    g,
    'Place any Arcade Robot Piece anywhere on screen. Lifted pieces retain their seat via glyphId.',
    W / 2,
    H - 118,
    '#b8cee8',
  );
  g.restore();
}
