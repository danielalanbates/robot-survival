// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Accessibility check verifying WCAG contrast ratios across all player palettes and HUD panels.
import { PLAYER_PALETTES } from '../src/core/const.ts';

const lum = (hex) => {
  const c = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PANEL = '#080e1c';
const ARENA = '#141c2b';
const pairs = [];
PLAYER_PALETTES.forEach((pal, pi) => {
  pal.forEach((c, slot) => {
    pairs.push([`palette ${pi} robot ${slot + 1} vs panel`, c, PANEL, 4.5]);
    pairs.push([`palette ${pi} robot ${slot + 1} vs arena`, c, ARENA, 3.0]);
  });
});
pairs.push(['white text vs panel', '#ffffff', PANEL, 4.5]);
pairs.push(['shop green vs panel', '#64ffaf', PANEL, 4.5]);
pairs.push(['amber warning vs panel', '#ffaa3b', PANEL, 4.5]);

let failed = false;
for (const [name, fg, bg, min] of pairs) {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failed = true;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.toFixed(2)} (needs ${min})`);
}
console.log(failed ? 'contrast-check: FAIL' : 'contrast-check: PASS');
process.exit(failed ? 1 : 0);
