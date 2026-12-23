// What the player and every playable game agree on. The game knows nothing about
// the platform: it is driven through `ref` and `paused`, and reports back.

export type GamePhase = "idle" | "playing" | "gameover";

/** HUD figures. The player only shows `lives` and `lines` when present. */
export type PlayStats = {
  score: number;
  level: number;
  lives?: number;
  lines?: number;
};

/** Imperative control, exposed through the `ref` prop */
export type GameControls = {
  /** idle → playing */
  start(): void;
  /** New game, straight to playing */
  restart(): void;
  /** playing → gameover (FIN button) */
  end(): void;
};

export type GameProps = {
  ref: React.Ref<GameControls>;
  paused: boolean;
  /** Called when any value changes */
  onStats: (stats: PlayStats) => void;
  /** Called when the phase changes */
  onPhase: (phase: GamePhase) => void;
  /** Called once per game */
  onGameOver: (finalScore: number) => void;
};
