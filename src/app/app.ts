// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Application state machine: title, squad lobby, live waves, shop breaks, pause, victory, and Board lifecycle.

import { CALLSIGNS, CHASSIS_NAMES, MAX_PLAYERS, setPlayerPalette, STEP, W, H } from '../core/const.ts';
import { botInput } from '../core/bot.ts';
import {
  AIM_SENS,
  FINGER_GAINS,
  newCampaign,
  PAD_DEADS,
  participant,
  recordWorldResult,
  serialize,
  SHOP_BREAK_OPTIONS,
} from '../core/campaign.ts';
import type { CampaignSave } from '../core/campaign.ts';
import { DIFFICULTIES, nextDifficulty } from '../core/difficulty.ts';
import type { PilotInput } from '../core/types.ts';
import { World } from '../core/world.ts';
import type { Audio } from '../audio/audio.ts';
import { InputManager } from '../input/manager.ts';
import type { Nav, Seat } from '../input/manager.ts';
import type { Platform, PlatformPauseResult } from '../input/platform.ts';
import { PAUSE_BTN } from '../render/hud.ts';
import type { Renderer } from '../render/renderer.ts';
import type { ScreenName, View, Widget } from './view.ts';

const PAD_DWELL = 0.18;
const DROP_IN = 0.75;
const MENU_DWELL = 0.85;

const inside = (x: number, y: number, r: { x: number; y: number; w: number; h: number }, margin = 0): boolean =>
  x >= r.x - margin && x <= r.x + r.w + margin && y >= r.y - margin && y <= r.y + r.h + margin;

export class App {
  screen: ScreenName = 'title';
  world: World | null = null;
  campaign: CampaignSave = newCampaign();

  private time = 0;
  private screenTime = 0;
  private acc = 0;
  private widgets: Widget[] = [];
  private focusId: string | null = null;
  private dwell = new Map<number, { id: string; t: number; fired: boolean; miss: number }>();
  private fresh = true;
  private joining = new Map<number, number>();
  private joiningMiss = new Map<number, number>();
  private codexPage = 0;
  private codexReturn: ScreenName = 'title';
  private settingsReturn: ScreenName = 'title';
  private endlessMode = false;
  private bots = 0;
  private own: CampaignSave | null = null;
  private noticeMsg = '';
  private returning = false;
  private lifted = new Map<number, number>();
  private resultRecorded = false;

  private input: InputManager;
  private renderer: Renderer;
  private audio: Audio;
  private platform: Platform | null;
  private persist: (text: string) => void;

  constructor(
    input: InputManager,
    renderer: Renderer,
    audio: Audio,
    platform: Platform | null,
    persist: (text: string) => void,
  ) {
    this.input = input;
    this.renderer = renderer;
    this.audio = audio;
    this.platform = platform;
    this.persist = persist;
  }

  setCampaign(c: CampaignSave): void {
    this.campaign = c;
    this.applySettings();
  }

  private applySettings(): void {
    const s = this.campaign.settings;
    this.audio.setVolume(s.volume);
    this.audio.setMusic(s.music);
    this.platform?.setPauseMenu(s.volume);
    setPlayerPalette(s.colourIdx);
    this.input.smartAssist = s.smartAssist;
    this.input.bombGestureMax = [0.35, 0.58, 0.85][s.bombWindow] ?? 0.58;
    this.input.aimSens = AIM_SENS[s.aimSensIdx] ?? 1;
    this.input.fingerGain = FINGER_GAINS[s.fingerIdx] ?? 1.15;
    this.input.padDeadVal = PAD_DEADS[s.padDeadIdx] ?? 0.18;
  }

  setCrashNotice(msg: string): void {
    this.noticeMsg = msg;
  }

  private save(): void {
    if (this.bots > 0) return;
    this.persist(serialize(this.campaign));
  }

  private go(screen: ScreenName): void {
    this.screen = screen;
    this.screenTime = 0;
    this.fresh = true;
    this.focusId = null;
    this.dwell.clear();
    this.joining.clear();
  }

  private layout(): Widget[] {
    const s = this.campaign.settings;
    const btn = (
      id: string,
      label: string,
      x: number,
      y: number,
      w: number,
      h: number,
      style: Widget['style'] = 'button',
      sub?: string,
    ): Widget => ({ id, label, sub, style, x, y, w, h });

    switch (this.screen) {
      case 'title': {
        const list: Widget[] = [
          btn('play-campaign', 'Play Campaign', 76, 480, 440, 74, 'primary', '15 Waves · 3 Bosses · Corner Workshops'),
          btn('play-endless', 'Endless Mode', 76, 568, 440, 66, 'button', 'Infinite Waves · Push for High Score'),
          btn('codex', 'Field Guide', 76, 648, 440, 62),
          btn('settings', 'Settings', 76, 724, 440, 62),
          btn('test', 'Board Piece Test', 76, 800, 440, 62),
        ];
        if (this.platform) list.push(btn('quit', 'Exit', 40, 40, 150, 58, 'small'));
        return list;
      }

      case 'lobby': {
        const list: Widget[] = [btn('back', 'Back', 44, 40, 160, 62, 'small')];
        const names: Record<Seat['source'], string> = {
          piece: 'ROBOT PIECE READY',
          touch: 'TOUCH CONTROL',
          mouse: 'MOUSE CONTROL',
          keys1: 'WASD + MOUSE AIM',
          keys2: 'ARROW KEYS',
          pad: 'GAMEPAD READY',
        };
        const padW = 360;
        const gap = 40;
        const startX = (W - (MAX_PLAYERS * padW + (MAX_PLAYERS - 1) * gap)) / 2;
        for (let slot = 0; slot < MAX_PLAYERS; slot++) {
          const seat = this.input.seats.get(slot);
          const prof = this.campaign.profiles[slot];
          const px = startX + slot * (padW + gap);
          list.push({
            id: `pad:${slot}`,
            label: `${slot + 1}`,
            sub: seat ? names[seat.source] : 'OPEN',
            style: 'pad',
            owner: slot,
            selected: !!seat,
            x: px,
            y: 220,
            w: padW,
            h: 310,
          });
          if (seat) {
            list.push(btn(`cust-name:${slot}`, `Name: ${prof.callsign}`, px, 548, 174, 46, 'chip'));
            list.push(btn(`cust-chassis:${slot}`, CHASSIS_NAMES[prof.chassis % 4], px + 186, 548, 174, 46, 'chip'));
            if (seat.source === 'piece') {
              list.push(
                btn(
                  `cust-rot:${slot}`,
                  `Turret Offset: ${seat.angleOffsetDeg} deg`,
                  px,
                  604,
                  padW,
                  44,
                  'chip',
                ),
              );
            } else if (seat.source === 'mouse' || seat.source === 'keys1') {
              list.push(
                btn(
                  `cust-ctrl:${slot}`,
                  seat.source === 'mouse' ? 'Mode: Mouse Only (Click to Switch)' : 'Mode: WASD + Mouse Aim',
                  px,
                  604,
                  padW,
                  44,
                  'chip',
                ),
              );
            }
          }
        }

        const rowY = 718;
        list.push(btn('lobby-diff', `Difficulty: ${DIFFICULTIES[s.difficulty].label}`, W / 2 - 430, rowY, 270, 62, 'button', DIFFICULTIES[s.difficulty].blurb));
        list.push(btn('lobby-bots', `Fill Bots: ${s.fillBots ? 'On' : 'Off'}`, W / 2 - 140, rowY, 270, 62, 'button', 'Add AI teammates to empty slots'));
        list.push(btn('lobby-mode', `Mode: ${this.endlessMode ? 'Endless' : 'Campaign'}`, W / 2 + 150, rowY, 270, 62, 'button', this.endlessMode ? 'Survive forever' : '15 waves + 3 bosses'));

        const canLaunch = this.input.seats.size > 0;
        list.push({
          ...btn('launch', 'DEPLOY SQUAD', W / 2 - 240, 824, 480, 78, 'primary'),
          dimmed: !canLaunch,
        });
        return list;
      }

      case 'settings': {
        const col1X = W / 2 - 450;
        const col2X = W / 2 + 30;
        const bw = 420;
        const bh = 64;
        return [
          btn('back', 'Back', 44, 40, 160, 62, 'small'),
          btn('vol-', 'Volume -', col1X, 230, 204, bh),
          btn('vol+', 'Volume +', col1X + 216, 230, 204, bh),
          btn('music', `Music: ${s.music ? 'On' : 'Off'}`, col1X, 310, bw, bh),
          btn('difficulty', `Difficulty: ${DIFFICULTIES[s.difficulty].label}`, col1X, 390, bw, bh),
          btn('breaktime', `Shop Break: ${s.shopBreakSec}s`, col1X, 470, bw, bh),
          btn('assist', `Smart Aim Assist: ${s.smartAssist ? 'On' : 'Off'}`, col1X, 550, bw, bh),

          btn('colour', `Colours: ${['Standard', 'Red-Green', 'Red-Blind', 'Blue-Blind'][s.colourIdx]}`, col2X, 230, bw, bh),
          btn('shake', `Screen Shake: ${Math.round(s.shake * 100)}%`, col2X, 310, bw, bh),
          btn('fillbots', `Fill Bots: ${s.fillBots ? 'On' : 'Off'}`, col2X, 390, bw, bh),
          btn('dmgnum', `Damage Popups: ${s.showDamage ? 'On' : 'Off'}`, col2X, 470, bw, bh),
          btn('fps', `FPS Counter: ${s.showFps ? 'On' : 'Off'}`, col2X, 550, bw, bh),

          btn('calmfx', `Reduce Flash: ${s.reducedFlash ? 'On' : 'Off'}`, W / 2 - 210, 646, 420, bh),
        ];
      }

      case 'codex':
        return [
          btn('back', 'Back', 44, 40, 160, 62, 'small'),
          btn('codex-prev', 'Shops & Controls', W / 2 - 310, 960, 290, 64, this.codexPage === 0 ? 'primary' : 'button'),
          btn('codex-next', 'Monster Roster', W / 2 + 20, 960, 290, 64, this.codexPage === 1 ? 'primary' : 'button'),
        ];

      case 'test':
        return [btn('back', 'Back', 44, 40, 160, 62, 'small')];

      case 'paused':
        return [
          btn('resume', 'Resume Mission', W / 2 - 230, 360, 460, 72, 'primary'),
          btn('retry', 'Restart Wave 1', W / 2 - 230, 452, 460, 64),
          btn('music', `Music: ${s.music ? 'On' : 'Off'}`, W / 2 - 230, 532, 222, 62),
          btn('settings', 'Settings', W / 2 + 8, 532, 222, 62),
          btn('codex', 'Field Guide', W / 2 - 230, 610, 222, 62),
          btn('title', 'Main Menu', W / 2 + 8, 610, 222, 62),
        ];

      case 'victory':
        return [
          btn('continue-endless', 'Continue Endless (Wave 16)', W / 2 - 250, 730, 500, 74, 'primary'),
          btn('retry', 'Play Again', W / 2 - 250, 822, 240, 64),
          btn('title', 'Main Menu', W / 2 + 10, 822, 240, 64),
        ];

      case 'failed':
        return [
          btn('retry', 'Try Again', W / 2 - 240, 730, 480, 74, 'primary'),
          btn('watch', 'Watch Demo Squad', W / 2 - 240, 822, 232, 64),
          btn('title', 'Main Menu', W / 2 + 8, 822, 232, 64),
        ];

      default:
        return [];
    }
  }

  private activate(id: string, byMouse = false): void {
    const s = this.campaign.settings;

    if (id.startsWith('pad:')) {
      const slot = Number(id.slice(4));
      if (this.input.seats.has(slot)) {
        this.input.leave(slot);
        this.audio.play('click');
      } else {
        if (byMouse) {
          const oldMouse = this.input.seatFor('mouse');
          if (oldMouse) this.input.leave(oldMouse.slot);
        }
        this.input.join(slot, byMouse ? 'mouse' : 'touch');
        this.audio.play('join');
      }
      return;
    }

    if (id.startsWith('cust-name:')) {
      const slot = Number(id.split(':')[1]);
      const prof = this.campaign.profiles[slot];
      const idx = CALLSIGNS.indexOf(prof.callsign as (typeof CALLSIGNS)[number]);
      prof.callsign = CALLSIGNS[(idx + 1) % CALLSIGNS.length];
      this.audio.play('click');
      this.save();
      return;
    }
    if (id.startsWith('cust-chassis:')) {
      const slot = Number(id.split(':')[1]);
      const prof = this.campaign.profiles[slot];
      prof.chassis = (prof.chassis + 1) % 4;
      this.audio.play('click');
      this.save();
      return;
    }
    if (id.startsWith('cust-rot:')) {
      const slot = Number(id.split(':')[1]);
      const seat = this.input.seats.get(slot);
      if (seat) {
        seat.angleOffsetDeg = (seat.angleOffsetDeg + 90) % 360;
        this.audio.play('click');
      }
      return;
    }
    if (id.startsWith('cust-ctrl:')) {
      const slot = Number(id.split(':')[1]);
      const seat = this.input.seats.get(slot);
      if (seat) {
        seat.source = seat.source === 'mouse' ? 'keys1' : 'mouse';
        this.audio.play('click');
      }
      return;
    }

    if (id === 'launch' && this.input.seats.size === 0) return;
    this.audio.play('click');

    switch (id) {
      case 'play-campaign':
        this.endlessMode = false;
        this.input.reset();
        this.go('lobby');
        break;
      case 'play-endless':
        this.endlessMode = true;
        this.input.reset();
        this.go('lobby');
        break;
      case 'codex':
        this.codexReturn = this.screen;
        this.codexPage = 0;
        this.go('codex');
        break;
      case 'codex-prev':
        this.codexPage = 0;
        break;
      case 'codex-next':
        this.codexPage = 1;
        break;
      case 'settings':
        this.settingsReturn = this.screen;
        this.go('settings');
        break;
      case 'test':
        this.go('test');
        break;
      case 'back':
        if (this.screen === 'codex') this.go(this.codexReturn);
        else if (this.screen === 'settings') this.go(this.settingsReturn);
        else {
          this.input.reset();
          this.go('title');
        }
        break;
      case 'quit':
        this.platform?.quit();
        break;
      case 'lobby-diff':
      case 'difficulty':
        s.difficulty = nextDifficulty(s.difficulty);
        this.save();
        break;
      case 'lobby-bots':
      case 'fillbots':
        s.fillBots = !s.fillBots;
        this.save();
        break;
      case 'lobby-mode':
        this.endlessMode = !this.endlessMode;
        break;
      case 'launch':
        this.launch();
        break;
      case 'resume':
        this.go('play');
        this.audio.resume();
        break;
      case 'retry':
        this.launch();
        this.audio.resume();
        break;
      case 'continue-endless':
        this.continueEndless();
        break;
      case 'watch':
        this.demo(Math.max(1, this.world?.robots.length ?? 2), this.world?.wave ?? 1);
        break;
      case 'title':
        if (this.own) {
          this.campaign = this.own;
          this.own = null;
          this.bots = 0;
        }
        this.world = null;
        this.input.reset();
        this.renderer.fx.clear();
        this.audio.cue('menu');
        this.go('title');
        break;
      case 'vol-':
      case 'vol+':
        s.volume = Math.max(0, Math.min(1, Math.round((s.volume + (id === 'vol+' ? 0.1 : -0.1)) * 10) / 10));
        this.applySettings();
        this.audio.play('pickup');
        this.save();
        break;
      case 'music':
        s.music = !s.music;
        this.applySettings();
        this.save();
        break;
      case 'breaktime': {
        const idx = SHOP_BREAK_OPTIONS.indexOf(s.shopBreakSec as (typeof SHOP_BREAK_OPTIONS)[number]);
        s.shopBreakSec = SHOP_BREAK_OPTIONS[(idx + 1) % SHOP_BREAK_OPTIONS.length];
        this.save();
        break;
      }
      case 'assist':
        s.smartAssist = !s.smartAssist;
        this.applySettings();
        this.save();
        break;
      case 'colour':
        s.colourIdx = (s.colourIdx + 1) % 4;
        this.applySettings();
        this.save();
        break;
      case 'shake':
        s.shake = s.shake >= 1 ? 0.5 : s.shake > 0 ? 0 : 1;
        this.save();
        break;
      case 'dmgnum':
        s.showDamage = !s.showDamage;
        this.save();
        break;
      case 'fps':
        s.showFps = !s.showFps;
        this.save();
        break;
      case 'calmfx':
        s.reducedFlash = !s.reducedFlash;
        this.save();
        break;
    }
  }

  private launch(startWave = 1, forceBreak = false): void {
    const s = this.campaign.settings;
    let slots = [...this.input.seats.keys()].sort();
    if (!slots.length) return;
    for (const seat of this.input.seats.values()) {
      if (seat.source === 'piece') this.campaign.profiles[seat.slot].glyph = seat.glyph;
    }
    if (s.fillBots) slots = [0, 1, 2, 3];

    this.world = new World(
      slots.map((slot) => participant(this.campaign, slot)),
      {
        seed: (Date.now() % 100000) + 1,
        difficulty: s.difficulty,
        endless: this.endlessMode,
        startWave,
        shopBreakDuration: s.shopBreakSec,
      },
    );

    if (forceBreak) {
      // Clear wave monsters & trigger instant corner shop break (used for ?demo=4&break=1 preview)
      this.world.monsters = [];
      this.world.telegraphs = [];
      for (const r of this.world.robots) r.scrap = 95;
      (this.world as unknown as { pendingClusters: unknown[] }).pendingClusters = [];
      this.world.step(STEP, []);
    }

    for (const seat of this.input.seats.values()) {
      const r = this.world.robot(seat.slot);
      if (r && seat.source !== 'piece' && seat.source !== 'mouse') {
        seat.x = r.x;
        seat.y = r.y;
      }
      seat.emp = false;
    }

    this.renderer.fx.clear();
    this.lifted.clear();
    this.resultRecorded = false;
    this.acc = 0;
    this.go('play');
    this.audio.cue(this.world.boss ? 'boss' : this.world.phase === 'break' ? 'shop' : 'combat');
  }

  private continueEndless(): void {
    if (!this.world) return;
    const parts = this.world.robots.map((r) => ({
      slot: r.slot,
      callsign: r.callsign,
      chassis: r.chassis,
      paint: r.paint,
      crest: r.crest,
      loadout: { ...r.loadout },
      scrap: r.scrap,
      emp: r.emp,
      score: r.score,
    }));
    this.endlessMode = true;
    this.world = new World(parts, {
      seed: (Date.now() % 100000) + 1,
      difficulty: this.campaign.settings.difficulty,
      endless: true,
      startWave: 16,
      shopBreakDuration: this.campaign.settings.shopBreakSec,
    });
    this.resultRecorded = false;
    this.go('play');
  }

  demo(players = 4, wave = 1, forceBreak = false): void {
    if (!this.own) this.own = this.campaign;
    this.campaign = newCampaign();
    this.applySettings();
    this.bots = Math.max(1, Math.min(MAX_PLAYERS, players));
    this.input.reset();
    for (let i = 0; i < this.bots; i++) this.input.join(i, 'keys1');
    this.launch(wave, forceBreak);
    this.input.reset();
  }

  advance(seconds: number): void {
    if (!this.world) return;
    const steps = Math.max(0, Math.round(seconds / STEP));
    for (let i = 0; i < steps && (this.world.phase === 'wave' || this.world.phase === 'break' || this.world.phase === 'boss'); i++) {
      const inputs = this.world.robots.map((r) => botInput(this.world!, r.slot));
      this.world.step(STEP, inputs);
    }
  }

  pause(): void {
    if (this.screen === 'play') this.go('paused');
  }

  systemPause(): void {
    this.returning = true;
    if (this.screen === 'play') this.go('paused');
    this.audio.suspend();
  }

  systemResume(): void {
    this.audio.resume();
  }

  pauseResult(r: PlatformPauseResult): void {
    if (typeof r.volume === 'number') {
      this.campaign.settings.volume = Math.max(0, Math.min(1, r.volume));
      this.applySettings();
      this.save();
    }
    if (r.action === 'resume' && this.screen === 'paused') this.go('play');
    else if (r.action === 'custom_button' && r.button === 'restart') this.launch();
    else if (r.action === 'quit' || r.action === 'save_and_quit') {
      this.save();
      this.platform?.quit();
    }
  }

  frame(dt: number): void {
    this.time += dt;
    this.screenTime += dt;
    this.input.update(dt);

    if (this.returning && this.input.pieces.size > 0) this.returning = false;
    this.widgets = this.layout();

    this.handleNavigation();
    this.handleTaps();
    this.handlePieceMenus(dt);

    if (this.screen === 'lobby') this.handleLobbyPads(dt);
    if (this.screen === 'play') this.stepWorld(dt);

    if (this.screen === 'title' || this.screen === 'lobby') {
      this.audio.cue('menu');
    }

    const sources = new Map<number, string>();
    if (this.world) {
      for (const r of this.world.robots) {
        const seat = this.input.seats.get(r.slot);
        if (!seat) sources.set(r.slot, 'BOT');
        else if (seat.source === 'piece') sources.set(r.slot, 'ROBOT');
        else if (seat.source === 'keys1') sources.set(r.slot, 'WASD');
        else if (seat.source === 'keys2') sources.set(r.slot, 'ARROWS');
        else if (seat.source === 'mouse') sources.set(r.slot, 'MOUSE');
        else if (seat.source === 'touch') sources.set(r.slot, 'TOUCH');
        else if (seat.source === 'pad') sources.set(r.slot, 'PAD');
      }
    }

    const view: View = {
      screen: this.screen,
      time: this.time,
      screenTime: this.screenTime,
      world: this.world,
      campaign: this.campaign,
      widgets: this.widgets,
      pieces: this.input.pieces,
      seats: this.input.seats,
      dwell: this.dwell,
      focusId: this.focusId,
      codexPage: this.codexPage,
      endlessMode: this.endlessMode,
      sources,
      demoBots: this.bots > 0,
      onBoard: !!this.platform,
      noticeMsg: this.noticeMsg,
    };

    this.renderer.draw(view, dt);
  }

  private handleNavigation(): void {
    const navs: Nav[] = this.input.takeNav();
    for (const nav of navs) {
      if (nav.type === 'pause' || (nav.type === 'back' && this.screen === 'play')) {
        if (this.screen === 'play') this.go('paused');
        else if (this.screen === 'paused') this.go('play');
        continue;
      }
      if (nav.type === 'back') {
        if (this.widgets.some((w) => w.id === 'back')) this.activate('back');
        continue;
      }

      if (this.screen === 'lobby') {
        const slot =
          nav.device === 'keys1'
            ? this.input.seatFor('keys1')?.slot
            : nav.device === 'keys2'
              ? this.input.seatFor('keys2')?.slot
              : this.input.seatFor('pad', nav.padIndex)?.slot;

        if (slot === undefined && (nav.type === 'ok' || nav.type === 'up' || nav.type === 'down' || nav.type === 'left' || nav.type === 'right')) {
          // If a mouse seat exists and player started pressing WASD, upgrade that seat smoothly or join a new open slot!
          const loneMouse = nav.device === 'keys1' ? this.input.seatFor('mouse') : undefined;
          if (loneMouse && this.input.seats.size === 1) {
            loneMouse.source = 'keys1';
            this.audio.play('join');
          } else {
            const free = this.input.freeSlot();
            if (free !== null) {
              this.input.join(free, nav.device, { padIndex: nav.padIndex });
              this.audio.play('join');
            }
          }
          continue;
        }
        if (nav.type === 'ok' && slot !== undefined && this.input.seats.size > 0) {
          this.activate('launch');
          continue;
        }
      }

      // Auto-upgrade lone mouse seat to WASD+Mouse twin-stick if WASD is pressed during active play
      if (this.screen === 'play' && nav.device === 'keys1' && !this.input.seatFor('keys1')) {
        const loneMouse = this.input.seatFor('mouse');
        if (loneMouse) loneMouse.source = 'keys1';
      }

      if (!this.widgets.length) continue;
      if (nav.type === 'ok') {
        const id = this.focusId ?? this.widgets[0]?.id;
        if (id) this.activate(id);
        continue;
      }
      const curIdx = this.widgets.findIndex((w) => w.id === this.focusId);
      if (curIdx < 0) {
        this.focusId = this.widgets[0].id;
      } else if (nav.type === 'down' || nav.type === 'right') {
        this.focusId = this.widgets[(curIdx + 1) % this.widgets.length].id;
      } else if (nav.type === 'up' || nav.type === 'left') {
        this.focusId = this.widgets[(curIdx - 1 + this.widgets.length) % this.widgets.length].id;
      }
    }
  }

  private handleTaps(): void {
    for (const tap of this.input.takeTaps()) {
      if (this.screen === 'play') {
        if (inside(tap.x, tap.y, PAUSE_BTN)) {
          this.go('paused');
          this.audio.play('click');
        }
        continue;
      }
      for (const w of this.widgets) {
        if (inside(tap.x, tap.y, w)) {
          this.focusId = w.id;
          this.activate(w.id, tap.mouse);
          break;
        }
      }
    }
  }

  private handlePieceMenus(dt: number): void {
    if (this.screen === 'play' || this.screen === 'lobby') return;
    if (this.fresh) {
      if (this.input.pieces.size === 0 || this.screenTime > 0.4) this.fresh = false;
      return;
    }

    const seen = new Set<number>();
    for (const p of this.input.pieces.values()) {
      seen.add(p.id);
      if (p.age < 0.2) continue;
      const hit = this.widgets.find((w) => inside(p.x, p.y, w) && !w.dimmed);
      if (!hit) {
        const prev = this.dwell.get(p.id);
        if (prev) {
          prev.miss += dt;
          if (prev.miss > 0.35) this.dwell.delete(p.id);
        }
        continue;
      }
      const prev = this.dwell.get(p.id);
      if (prev && prev.id === hit.id) {
        prev.miss = 0;
        prev.t += dt;
        if (prev.t >= MENU_DWELL && !prev.fired) {
          prev.fired = true;
          this.activate(hit.id, false);
        }
      } else {
        this.dwell.set(p.id, { id: hit.id, t: dt, fired: false, miss: 0 });
      }
    }
    for (const id of [...this.dwell.keys()]) {
      if (!seen.has(id)) this.dwell.delete(id);
    }
  }

  private handleLobbyPads(dt: number): void {
    const padWidgets = this.widgets.filter((w) => w.style === 'pad');
    const remembered = this.campaign.profiles.map((p) => p.glyph);

    for (const p of this.input.pieces.values()) {
      if (this.input.claimed(p.id)) continue;
      const pad = padWidgets.find((w) => inside(p.x, p.y, w, 28));
      if (!pad || pad.owner === undefined) continue;
      const slot = pad.owner;
      const existing = this.input.seats.get(slot);
      if (existing) continue;

      const t = (this.joining.get(p.id) ?? 0) + dt;
      this.joining.set(p.id, t);
      if (t >= PAD_DWELL) {
        this.joining.delete(p.id);
        this.input.joinPiece(slot, p);
        this.campaign.profiles[slot].glyph = p.glyph;
        this.audio.play('join', p.x);
      }
    }

    // Also allow physical Pieces resting on non-pad lobby buttons (like DEPLOY SQUAD or Difficulty)
    const buttons = this.widgets.filter((w) => w.style !== 'pad' && !w.dimmed);
    for (const p of this.input.pieces.values()) {
      if (this.input.claimed(p.id)) continue;
      const btn = buttons.find((w) => inside(p.x, p.y, w));
      if (!btn) continue;
      const prev = this.dwell.get(p.id);
      if (prev && prev.id === btn.id) {
        prev.t += dt;
        if (prev.t >= MENU_DWELL && !prev.fired) {
          prev.fired = true;
          this.activate(btn.id, false);
        }
      } else {
        this.dwell.set(p.id, { id: btn.id, t: dt, fired: false, miss: 0 });
      }
    }

    // Clean up departed lobby pieces
    for (const id of [...this.joining.keys()]) {
      if (!this.input.pieces.has(id)) {
        const miss = (this.joiningMiss.get(id) ?? 0) + dt;
        if (miss > 0.35) {
          this.joining.delete(id);
          this.joiningMiss.delete(id);
        } else {
          this.joiningMiss.set(id, miss);
        }
      } else {
        this.joiningMiss.delete(id);
      }
    }

    // Reclaim remembered slot if dropped straight onto lobby anywhere
    for (const p of this.input.pieces.values()) {
      if (this.input.claimed(p.id)) continue;
      const rememberedSlot = remembered.indexOf(p.glyph);
      if (rememberedSlot >= 0 && !this.input.seats.has(rememberedSlot) && p.age > 0.4 && !padWidgets.some((w) => inside(p.x, p.y, w))) {
        this.input.joinPiece(rememberedSlot, p);
        this.audio.play('join', p.x);
      }
    }
  }

  private stepWorld(dt: number): void {
    const world = this.world;
    if (!world) return;

    // Mid-game physical Robot Piece drop-in for open slots
    if (!this.bots && !this.returning) {
      for (const p of this.input.pieces.values()) {
        if (this.input.claimed(p.id) || this.input.seatByGlyph(p.glyph)) continue;
        const slot = this.input.freeSlot(p.glyph, this.campaign.profiles.map((pr) => pr.glyph));
        if (slot === null) continue;
        const t = (this.joining.get(p.id) ?? 0) + dt;
        this.joining.set(p.id, t);
        if (t >= DROP_IN) {
          this.joining.delete(p.id);
          this.input.joinPiece(slot, p);
          if (!world.robot(slot)) {
            const part = participant(this.campaign, slot);
            world.robots.push({
              slot,
              callsign: part.callsign,
              chassis: part.chassis,
              paint: part.paint,
              crest: part.crest,
              x: p.x,
              y: p.y,
              vx: 0,
              vy: 0,
              aim: 0,
              piece: true,
              hull: 6,
              maxHull: 6,
              shield: 0,
              maxShield: 0,
              shieldRegenT: 0,
              invuln: 2.0,
              alive: true,
              downed: false,
              downTimer: 0,
              reviveProgress: 0,
              respawnTimer: 0,
              parked: false,
              idleTime: 0,
              loadout: part.loadout,
              scrap: part.scrap,
              emp: part.emp,
              empCooldown: 0,
              fireCooldown: 0.2,
              missileCooldown: 1,
              muzzleFlash: 0,
              hitFlash: 0,
              score: 0,
              kills: 0,
              shotsFired: 0,
              shotsHit: 0,
              upgradesBought: 0,
              damageDealt: 0,
              shopCooldowns: {},
              activePad: null,
              lastPadNoticeUntil: 0,
            });
          }
          this.audio.play('join', p.x);
        }
      }
    }

    this.acc = Math.min(0.1, this.acc + dt);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      const inputs: (PilotInput | undefined)[] = world.robots.map((r) => {
        if (this.bots > 0) return botInput(world, r.slot);
        const inp = this.input.read(r.slot);
        if (!inp && (this.campaign.settings.fillBots || this.campaign.settings.botTakeover)) {
          return botInput(world, r.slot);
        }
        return inp;
      });
      world.step(STEP, inputs);
      this.renderer.fx.handle(world.events, this.campaign.settings.showDamage, this.campaign.settings.shake);
      this.audio.handle(world.events, world);

      if ((world.phase === 'cleared' || world.phase === 'failed') && !this.resultRecorded) {
        this.resultRecorded = true;
        if (!this.bots) {
          recordWorldResult(this.campaign, world);
          this.save();
        }
        this.go(world.phase === 'cleared' ? 'victory' : 'failed');
        break;
      }
    }
  }
}
