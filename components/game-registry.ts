// The only place that knows which component runs each playable game. A game is
// real when it is `playable` in the catalog and also has an entry here.

import type { ComponentType } from "react";
import { AsteroidsGame } from "@/components/asteroids-game";
import { BloqueBusterGame } from "@/components/bloque-buster-game";
import { CaidaGame } from "@/components/caida-game";
import type { GameKey, GameProps, PlayStats } from "@/components/game-contract";
import { RanariaGame } from "@/components/ranaria-game";
import { SerpentinaGame } from "@/components/serpentina-game";

export type TouchButton = {
  key: GameKey;
  label: string;
  /** Holding it sends repeated presses */
  repeat?: boolean;
  /** Only active before the game starts */
  startOnly?: boolean;
};

// U+FE0E keeps the arrows from being shown as emoji
const LEFT: TouchButton = { key: "ArrowLeft", label: "◀\uFE0E" };
const RIGHT: TouchButton = { key: "ArrowRight", label: "▶\uFE0E" };
const UP: TouchButton = { key: "ArrowUp", label: "▲\uFE0E" };
const DOWN: TouchButton = { key: "ArrowDown", label: "▼\uFE0E" };

export type GameEntry = {
  component: ComponentType<GameProps>;
  /** HUD figures before the first game; they also decide which ones show */
  initialStats: PlayStats;
  /** The game draws every `GameSkin`, so the player offers the selector */
  skins?: boolean;
  /** Buttons of touch devices: directions on the left, actions on the right */
  touch: {
    directions: TouchButton[];
    actions: TouchButton[];
  };
};

export const GAME_REGISTRY: Partial<Record<string, GameEntry>> = {
  asteroides: {
    component: AsteroidsGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: true,
    touch: {
      directions: [LEFT, UP, RIGHT],
      actions: [{ key: "Space", label: "DISPARO" }],
    },
  },
  caida: {
    component: CaidaGame,
    initialStats: { score: 0, lines: 0, level: 1 },
    touch: {
      directions: [
        { ...LEFT, repeat: true },
        { ...DOWN, repeat: true },
        { ...RIGHT, repeat: true },
      ],
      actions: [
        { key: "ArrowUp", label: "GIRAR" },
        { key: "Space", label: "CAER" },
      ],
    },
  },
  "bloque-buster": {
    component: BloqueBusterGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: true,
    touch: {
      directions: [LEFT, RIGHT],
      actions: [{ key: "Space", label: "SACAR" }],
    },
  },
  serpentina: {
    component: SerpentinaGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    skins: true,
    touch: {
      directions: [UP, DOWN, LEFT, RIGHT],
      actions: [{ key: "Space", label: "EMPEZAR", startOnly: true }],
    },
  },
  ranaria: {
    component: RanariaGame,
    initialStats: { score: 0, lives: 3, level: 1 },
    // Touch controls are out of the scope of its first spec
    touch: { directions: [], actions: [] },
  },
};
