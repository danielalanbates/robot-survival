# Game Design

## Core Loop

1. **Wave Defense**: Monsters breach from perimeter gates on all four sides (North-Center, South, West-Mid/Low, East-Mid/Low) with `1.05s` directional telegraph arrows before entry. Perimeter gates stay clear of the Top-Left and Top-Right shop zones.
2. **Collect Scrap**: Defeated monsters drop golden Scrap bolts and occasional green Repair Cells. Scrap shares a partial cooperative bonus across the squad so shopping stays rewarding for every teammate.
3. **Shop Break**: Between waves, combat pauses for `18s` (configurable `14s / 18s / 24s`). Players move their robots into the Top-Left and Top-Right workshop circles for instant Engineer upgrades.
4. **Boss Encounters**: Waves 5 (`Apex Broodmother`), 10 (`Siege Behemoth`), and 15 (`Omega Overlord`) feature multi-phase bosses with phase transitions at 67% and 34% HP.
5. **Victory & Endless**: Clearing Wave 15 secures the sector; players may immediately continue into Endless Wave 16+ carrying all upgrades or start a fresh run.

## Upgrades

| Corner Bay | Pad | Effect | Max Rank | Base / Step Cost |
|---|---|---|---|---|
| Top-Left (Wren) | Multi-Barrel | +1 spread barrel | 5 | 26 / +18 |
| Top-Left (Wren) | Plasma Core | +25% weapon damage | 8 | 18 / +12 |
| Top-Left (Wren) | Rapid Cyclers | +20% fire rate | 8 | 18 / +12 |
| Top-Left (Wren) | Rocket Pods | +1 homing missile per volley | 6 | 28 / +16 |
| Top-Right (Bolt) | Armor Plating | +2 Max Hull & +2 instant heal | 8 | 18 / +12 |
| Top-Right (Bolt) | Energy Shield | +2 Shield pips & faster regen | 6 | 22 / +15 |
| Top-Right (Bolt) | Overdrive Motors | +12% move speed & +55px pull | 6 | 16 / +11 |
| Top-Right (Bolt) | Field Repair | Full hull + shield & +1 EMP | Repeatable | 16 / +6 |

## Co-Op Mechanics

- **Shared Squad Reserves**: `3 + 2 * players + difficulty bonus`.
- **Field Reboot**: When a robot falls to 0 Hull, it enters a `10s` downed state with a `96px` reboot ring. Any teammate holding inside that ring for `1.2s` revives the robot at 55% Hull without spending a reserve.
- **Co-Op Scaling**: Wave monster counts scale by `+35%` per extra player; monster HP scales by `+18%` per extra player; Boss HP scales by `+58%` per extra player plus `+4.5%` per average squad upgrade level.
