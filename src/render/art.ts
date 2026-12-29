// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Custom game art loader with per-sprite readiness tracking.

import arenaFloorUrl from '../assets/arena_floor.webp';
import titleBackdropUrl from '../assets/title_backdrop.webp';
import robotStrikerUrl from '../assets/robot_striker.webp';
import robotVanguardUrl from '../assets/robot_vanguard.webp';
import robotSentinelUrl from '../assets/robot_sentinel.webp';
import robotTitanUrl from '../assets/robot_titan.webp';
import engineerOffenseUrl from '../assets/engineer_offense.webp';
import engineerTechUrl from '../assets/engineer_tech.webp';
import monsterCrawlerUrl from '../assets/monster_crawler.webp';
import monsterSpitterUrl from '../assets/monster_spitter.webp';
import monsterBruteUrl from '../assets/monster_brute.webp';
import monsterSplitterUrl from '../assets/monster_splitter.webp';
import monsterSniperUrl from '../assets/monster_sniper.webp';
import monsterSapperUrl from '../assets/monster_sapper.webp';
import bossBroodmotherUrl from '../assets/boss_broodmother.webp';
import bossBehemothUrl from '../assets/boss_behemoth.webp';

function loadImg(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = url;
  return img;
}

export interface ArtAtlas {
  arenaFloor: HTMLImageElement | null;
  titleBackdrop: HTMLImageElement | null;
  robots: (HTMLImageElement | null)[];
  engineers: { left: HTMLImageElement | null; right: HTMLImageElement | null };
  monsters: Record<string, HTMLImageElement | null>;
  bosses: Record<string, HTMLImageElement | null>;
}

export function createArtAtlas(): ArtAtlas {
  const crawler = loadImg(monsterCrawlerUrl);
  const brood = loadImg(bossBroodmotherUrl);
  const behemoth = loadImg(bossBehemothUrl);
  return {
    arenaFloor: loadImg(arenaFloorUrl),
    titleBackdrop: loadImg(titleBackdropUrl),
    robots: [
      loadImg(robotStrikerUrl),
      loadImg(robotVanguardUrl),
      loadImg(robotSentinelUrl),
      loadImg(robotTitanUrl),
    ],
    engineers: {
      left: loadImg(engineerOffenseUrl),
      right: loadImg(engineerTechUrl),
    },
    monsters: {
      crawler,
      mite: crawler,
      spitter: loadImg(monsterSpitterUrl),
      brute: loadImg(monsterBruteUrl),
      splitter: loadImg(monsterSplitterUrl),
      sniper: loadImg(monsterSniperUrl),
      sapper: loadImg(monsterSapperUrl),
    },
    bosses: {
      broodmother: brood,
      behemoth,
      overlord: behemoth,
    },
  };
}

export function imgReady(img: HTMLImageElement | null | undefined): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}
