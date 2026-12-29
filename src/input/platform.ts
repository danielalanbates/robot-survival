// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Platform abstraction layer separating browser builds from the Board console SDK.

export interface PlatformContact {
  id: number;
  x: number;
  y: number;
  /** Orientation in degrees as reported by the Board contact sensor. */
  angle: number;
  /** 0 for finger touches, 1+ for tracked physical Pieces. */
  glyph: number;
  isTouched: boolean;
  ended: boolean;
}

export interface PlatformPauseResult {
  action: string;
  button?: string;
  volume?: number;
}

export interface Platform {
  onContacts(cb: (contacts: PlatformContact[]) => void): void;
  setPauseMenu(volume: number): void;
  onPauseResult(cb: (r: PlatformPauseResult) => void): void;
  onPause(cb: () => void): void;
  onResume(cb: () => void): void;
  load(): Promise<string | null>;
  loadFailed(): boolean;
  save(text: string): Promise<void>;
  quit(): void;
  fullscreen?(): void;
}
