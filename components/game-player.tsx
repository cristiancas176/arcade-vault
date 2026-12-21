"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { AsteroidsGame } from "@/components/asteroids-game";
import { GameOverModal } from "@/components/game-over-modal";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/games";

const noop = () => {};

/** Games with `playable` run for real on a canvas; the rest keep the static mock-up. */
export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const playerName = user?.name ?? "INVITADO";

  // Routes are hidden instead of unmounted, so the state is reset on the way out
  useLayoutEffect(() => {
    return () => {
      setPaused(false);
      setOver(false);
    };
  }, []);

  const restart = () => {
    setPaused(false);
    setOver(false);
  };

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
            <div className="v">0</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">♥ ♥ ♥</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">01</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            onClick={() => setOver(true)}
          >
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost text-center">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {game.playable ? (
            <AsteroidsGame
              ref={null}
              paused={paused}
              onStats={noop}
              onPhase={noop}
              onGameOver={noop}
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

      {over && <GameOverModal defaultName={playerName} onRestart={restart} />}
    </div>
  );
}
