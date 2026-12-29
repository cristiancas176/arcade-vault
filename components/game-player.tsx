"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  GAME_SKINS,
  type GameControls,
  type GamePhase,
  type GameSkin,
  type PlayStats,
} from "@/components/game-contract";
import { GameOverModal } from "@/components/game-over-modal";
import { GAME_REGISTRY } from "@/components/game-registry";
import { useSession } from "@/components/session-provider";
import { TouchControls } from "@/components/touch-controls";
import type { Game } from "@/lib/games";

const MOCK_STATS: PlayStats = { score: 0, lives: 3, level: 1 };

// ── Skin preference ──────────────────────────────────────────────────────────
// One for every game, kept in localStorage
const SKIN_KEY = "arcade-vault:skin";
const SKIN_LABELS: Record<GameSkin, string> = {
  clasico: "CLÁSICO",
  neon: "NEÓN",
  retro: "RETRO",
};

const skinListeners = new Set<() => void>();
/** The choice that could not be stored; it lasts until the page is reloaded */
let unsavedSkin: GameSkin | null = null;

function readSkin(): GameSkin {
  if (unsavedSkin) return unsavedSkin;
  try {
    const stored = window.localStorage.getItem(SKIN_KEY);
    return GAME_SKINS.find((skin) => skin === stored) ?? "clasico";
  } catch {
    return "clasico";
  }
}

/** The server does not know the preference: it renders the default one */
const serverSkin = (): GameSkin => "clasico";

function saveSkin(skin: GameSkin) {
  try {
    window.localStorage.setItem(SKIN_KEY, skin);
    unsavedSkin = null;
  } catch {
    unsavedSkin = skin;
  }
  skinListeners.forEach((listener) => listener());
}

function subscribeSkin(listener: () => void) {
  skinListeners.add(listener);
  // Changes made in other tabs
  window.addEventListener("storage", listener);
  return () => {
    skinListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const formatLives = (lives: number) =>
  lives > 0 ? Array.from({ length: lives }, () => "♥").join(" ") : "\u00a0";
const formatLevel = (level: number) => String(level).padStart(2, "0");

/** Games with `playable` and a registry entry run for real; the rest keep the static mock-up. */
export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const entry = game.playable ? GAME_REGISTRY[game.id] : undefined;
  const GameCanvas = entry?.component;
  const playable = entry !== undefined;
  const initialStats = entry?.initialStats ?? MOCK_STATS;
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [phase, setPhase] = useState<GamePhase>("idle");
  const [finalScore, setFinalScore] = useState(0);
  const controlsRef = useRef<GameControls>(null);
  // The figures are written straight to the DOM: a new score renders nothing
  const scoreRef = useRef<HTMLDivElement>(null);
  const livesRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef<HTMLDivElement>(null);
  const skin = useSyncExternalStore(subscribeSkin, readSkin, serverSkin);
  const playerName = user?.name ?? "INVITADO";
  // The mock-ups have no phases: their buttons are always active
  const canAct = !playable || phase === "playing";

  const writeStats = useCallback(
    ({ score, lives, lines, level }: PlayStats) => {
      const write = (node: HTMLElement | null, text: string) => {
        if (node) node.textContent = text;
      };
      write(scoreRef.current, String(score));
      if (lives !== undefined) write(livesRef.current, formatLives(lives));
      if (lines !== undefined) write(linesRef.current, String(lines));
      write(levelRef.current, formatLevel(level));
    },
    [],
  );

  // Routes are hidden instead of unmounted, so the state is reset on the way out
  useLayoutEffect(() => {
    return () => {
      setPaused(false);
      setOver(false);
      writeStats(initialStats);
      setPhase("idle");
      setFinalScore(0);
    };
  }, [initialStats, writeStats]);

  // Pause shortcuts. Effects are cleaned up when the route is hidden, so they
  // only listen while the player is visible.
  useEffect(() => {
    if (!playable || phase !== "playing") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "KeyP" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.matches("input, textarea, select")
      )
        return;
      setPaused((value) => !value);
    };
    // Switching tabs pauses the game: it is still paused when the user returns
    const onVisibilityChange = () => {
      if (document.hidden) setPaused(true);
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [playable, phase]);

  const restart = () => {
    setPaused(false);
    setOver(false);
    controlsRef.current?.restart();
  };

  const finish = () => {
    if (playable) controlsRef.current?.end();
    else setOver(true);
  };

  // Stable, like `writeStats`, so that the memoized games do not render again
  const handleGameOver = useCallback((score: number) => {
    setFinalScore(score);
    setPaused(false);
    setOver(true);
  }, []);

  return (
    <div className="av-player fade-in">
      <div className="player-hud" inert={over}>
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-ink">{playerName}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v" ref={scoreRef}>
              {initialStats.score}
            </div>
          </div>
          {initialStats.lives !== undefined && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v" ref={livesRef}>
                {formatLives(initialStats.lives)}
              </div>
            </div>
          )}
          {initialStats.lines !== undefined && (
            <div className="hud-stat">
              <div className="l">Líneas</div>
              <div className="v" ref={linesRef}>
                {initialStats.lines}
              </div>
            </div>
          )}
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v" ref={levelRef}>
              {formatLevel(initialStats.level)}
            </div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            disabled={!canAct}
            onClick={(event) => {
              // Otherwise the button keeps the focus and Space would toggle it again
              event.currentTarget.blur();
              setPaused((value) => !value);
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            disabled={!canAct}
            onClick={finish}
          >
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost text-center">
            SALIR
          </Link>
        </div>
        {entry?.skins && (
          <div
            role="group"
            aria-label="Skin"
            className="flex w-full flex-wrap items-center gap-2"
          >
            <span className="mono mr-1 text-[10px] tracking-[0.14em] text-ink-faint uppercase max-sm:w-full">
              Skin
            </span>
            {GAME_SKINS.map((option) => (
              <button
                key={option}
                type="button"
                className={option === skin ? "chip active" : "chip"}
                aria-pressed={option === skin}
                onClick={(event) => {
                  // Same as PAUSA: Space must reach the game, not this button
                  event.currentTarget.blur();
                  saveSkin(option);
                }}
              >
                {SKIN_LABELS[option]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="crt">
        <div className="crt-screen">
          {GameCanvas ? (
            <GameCanvas
              ref={controlsRef}
              paused={paused}
              skin={skin}
              onStats={writeStats}
              onPhase={setPhase}
              onGameOver={handleGameOver}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {entry && (
        <TouchControls
          touch={entry.touch}
          controlsRef={controlsRef}
          phase={phase}
          over={over}
        />
      )}

      {over && (
        <GameOverModal
          gameId={game.id}
          canSave={playable && finalScore > 0}
          userName={user?.name}
          score={playable ? finalScore : 0}
          onRestart={restart}
        />
      )}
    </div>
  );
}
