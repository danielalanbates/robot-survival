// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Shared Canvas 2D drawing primitives, readable outlined typography, and shapes.

export type Ctx = CanvasRenderingContext2D;

export const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export function setFont(g: Ctx, px: number, weight = 700, mono = false): void {
  g.font = `${weight} ${px}px ${mono ? MONO : FONT}`;
}

export function outlined(
  g: Ctx,
  txt: string,
  x: number,
  y: number,
  fill: string,
  stroke = 'rgba(4, 8, 18, 0.92)',
  lineWidth = 4,
): void {
  g.lineJoin = 'round';
  g.lineWidth = lineWidth;
  g.strokeStyle = stroke;
  g.strokeText(txt, x, y);
  g.fillStyle = fill;
  g.fillText(txt, x, y);
}

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

export function chamferPanel(g: Ctx, x: number, y: number, w: number, h: number, cut = 14): void {
  const c = Math.min(cut, w / 3, h / 3);
  g.beginPath();
  g.moveTo(x + c, y);
  g.lineTo(x + w - c, y);
  g.lineTo(x + w, y + c);
  g.lineTo(x + w, y + h - c);
  g.lineTo(x + w - c, y + h);
  g.lineTo(x + c, y + h);
  g.lineTo(x, y + h - c);
  g.lineTo(x, y + c);
  g.closePath();
}

export function drawBadge(
  g: Ctx,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke: string,
  lineWidth = 2.5,
): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (lineWidth > 0) {
    g.lineWidth = lineWidth;
    g.strokeStyle = stroke;
    g.stroke();
  }
}
