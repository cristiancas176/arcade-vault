// What the player and every playable game agree on. The game knows nothing about
// the platform: it is driven through `ref` and `paused`, and reports back.

export type GamePhase = "idle" | "playing" | "gameover";

/** Visual only. The first one is the default */
export const GAME_SKINS = ["clasico", "neon", "retro"] as const;
export type GameSkin = (typeof GAME_SKINS)[number];

/** HUD figures. The player only shows `lives` and `lines` when present. */
export type PlayStats = {
  score: number;
  level: number;
  lives?: number;
  lines?: number;
};

/** Keys the games listen to, named as `KeyboardEvent.code` */
export type GameKey =
  "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Space";

/** Imperative control, exposed through the `ref` prop */
export type GameControls = {
  /** idle → playing */
  start(): void;
  /** New game, straight to playing */
  restart(): void;
  /** playing → gameover (FIN button) */
  end(): void;
  /** Same effect as the keydown of that key; `repeat` marks a held one */
  press(key: GameKey, repeat?: boolean): void;
  /** Same effect as its keyup */
  release(key: GameKey): void;
};

export type GameProps = {
  ref: React.Ref<GameControls>;
  paused: boolean;
  /** Can change at any moment; only games registered with `skins` use it */
  skin: GameSkin;
  /** Called when any value changes */
  onStats: (stats: PlayStats) => void;
  /** Called when the phase changes */
  onPhase: (phase: GamePhase) => void;
  /** Called once per game */
  onGameOver: (finalScore: number) => void;
};
