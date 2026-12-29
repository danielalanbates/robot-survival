// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Shared view model bridging App state and Renderer screens.

import type { CampaignSave } from '../core/campaign.ts';
import type { World } from '../core/world.ts';
import type { Piece, Seat } from '../input/manager.ts';

export type ScreenName =
  | 'title'
  | 'lobby'
  | 'play'
  | 'paused'
  | 'settings'
  | 'codex'
  | 'test'
  | 'victory'
  | 'failed';

export interface Widget {
  id: string;
  label: string;
  sub?: string;
  style: 'primary' | 'button' | 'small' | 'pad' | 'chip';
  x: number;
  y: number;
  w: number;
  h: number;
  owner?: number;
  selected?: boolean;
  dimmed?: boolean;
}

export interface View {
  screen: ScreenName;
  time: number;
  screenTime: number;
  world: World | null;
  campaign: CampaignSave;
  widgets: Widget[];
  pieces: ReadonlyMap<number, Piece>;
  seats: ReadonlyMap<number, Seat>;
  dwell: ReadonlyMap<number, { id: string; t: number }>;
  focusId: string | null;
  codexPage: number;
  endlessMode: boolean;
  sources: Map<number, string>;
  demoBots: boolean;
  onBoard: boolean;
  noticeMsg: string;
}
