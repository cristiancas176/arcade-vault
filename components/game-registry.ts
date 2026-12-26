// The only place that knows which component runs each playable game. A game is
// real when it is `playable` in the catalog and also has an entry here.

import type { ComponentType } from "react";
import { AsteroidsGame } from "@/components/asteroids-game";
import { BloqueBusterGame } from "@/components/bloque-buster-game";
import { CaidaGame } from "@/components/caida-game";
import type { GameProps, PlayStats } from "@/components/game-contract";
import { SerpentinaGame } from "@/components/serpentina-game";

export type GameEntry = {
  component: ComponentType<GameProps>;
  /** HUD figures before the first game; they also decide which ones show */
  initialStats: PlayStats;
  /** The game draws every `GameSkin`, so the player offers the selector */
  skins?: boolean;
};

export const GAME_REGISTRY: Partial<Record<string, GameEntry>> = {
  asteroides: {
    component: AsteroidsGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: true,
  },
  caida: {
    component: CaidaGame,
    initialStats: { score: 0, lines: 0, level: 1 },
  },
  "bloque-buster": {
    component: BloqueBusterGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: true,
  },
  serpentina: {
    component: SerpentinaGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: true,
  },
};
