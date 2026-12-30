"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/games";
import { formatDate } from "@/lib/format-date";
import type { ScoreRow } from "@/lib/scores";
import { createClient } from "@/lib/supabase/client";

/** The signed-in player's mark, with the key of the game and account it belongs to. */
type BestMark = { key: string; rank: number; score: number; date: string };

// Stable reference: rows is a dependency of an effect
const NO_ROWS: ScoreRow[] = [];

export function HallOfFame({
  games,
  boards,
}: {
  games: Game[];
  /** Top rows by game id; null = they could not be loaded */
  boards: Record<string, ScoreRow[] | null>;
}) {
  const { user } = useSession();
  const [gameId, setGameId] = useState(games[0].id);
  const game = games.find((option) => option.id === gameId) ?? games[0];

  const board = boards[game.id];
  const rows = board ?? NO_ROWS;
  const [first, second, third] = rows;

  const userId = user?.id;
  const markKey = `${game.id}/${userId}`;
  const [mark, setMark] = useState<BestMark | null>(null);
  // Ignores the mark of the previous tab or player while the new one loads
  const bestMark = mark?.key === markKey ? mark : null;

  // Asked from the browser because the session only exists here. It runs again
  // when the rows change and when the route is shown again.
  useEffect(() => {
    if (!userId) return;
    let ignore = false;

    const load = async () => {
      const { data, error } = await createClient()
        .from("leaderboard")
        .select("rank, score, created_at")
        .eq("game_id", game.id)
        .eq("user_id", userId)
        .maybeSingle();
      if (ignore) return;
      if (error) console.warn("Could not load the best mark", error);
      // the columns of a view are typed as nullable, but these never are
      setMark(
        data && {
          key: markKey,
          rank: data.rank!,
          score: data.score!,
          date: formatDate(data.created_at!),
        },
      );
    };
    load();

    return () => {
      ignore = true;
    };
  }, [userId, game.id, markKey, rows]);

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`chip${option.id === game.id ? " active" : ""}`}
            aria-pressed={option.id === game.id}
            onClick={() => setGameId(option.id)}
          >
            {option.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <div className="podium-slot silver">
          <div className="rank-num">02</div>
          <div className="name">{second?.name ?? "---"}</div>
          <div className="score">
            {second?.score.toLocaleString("es-ES") ?? "---"}
          </div>
          <div className="date">{second?.date ?? "---"}</div>
        </div>
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em] text-gold">
            CAMPEÓN
          </div>
          <div className="rank-num mt-1 text-[36px]">01</div>
          <div className="name">{first?.name ?? "---"}</div>
          <div className="score text-[20px]">
            {first?.score.toLocaleString("es-ES") ?? "---"}
          </div>
          <div className="date">{first?.date ?? "---"}</div>
        </div>
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <div className="name">{third?.name ?? "---"}</div>
          <div className="score">
            {third?.score.toLocaleString("es-ES") ?? "---"}
          </div>
          <div className="date">{third?.date ?? "---"}</div>
        </div>
      </div>

      <div className="hall-table">
        {/* Smaller than the template on mobile, where the headings overlap and overflow */}
        <div className="th max-[721px]:text-[8px] max-[721px]:tracking-normal">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {board === null && (
          <p
            className="m-0 px-4 py-8 text-center text-[13px] text-magenta"
            role="alert"
          >
            No se pudieron cargar las puntuaciones
          </p>
        )}
        {board?.length === 0 && (
          <p className="m-0 px-4 py-8 text-center text-[13px] text-ink-faint">
            Sé el primero en entrar al salón de la fama
          </p>
        )}
        {rows.map(({ rank, name, score, date }, i) => (
          <div
            key={`${name}-${rank}`}
            className={`tr${rank <= 3 ? ` top${rank}` : ""}`}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(rank).padStart(2, "0")}</div>
            <div className="pl">{name}</div>
            <div className="sc">{score.toLocaleString("es-ES")}</div>
            <div className="dt">{date}</div>
          </div>
        ))}
        {bestMark && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              className="tr you"
              style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow">
                #{String(bestMark.rank).padStart(2, "0")}
              </div>
              <div className="pl text-yellow">{user?.name}</div>
              <div className="sc text-yellow text-shadow-[0_0_6px_rgba(245,255,0,0.5)]">
                {bestMark.score.toLocaleString("es-ES")}
              </div>
              <div className="dt">{bestMark.date}</div>
            </div>
          </>
        )}
      </div>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg text-center">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
