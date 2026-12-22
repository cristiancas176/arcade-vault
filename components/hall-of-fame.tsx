"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/games";
import { seededScores } from "@/lib/scores";

export function HallOfFame({ games }: { games: Game[] }) {
  const { user } = useSession();
  const [gameId, setGameId] = useState(games[0].id);
  const game = games.find((option) => option.id === gameId) ?? games[0];

  const rows = seededScores(game.id.length * 23 + 7, 12);
  const [first, second, third] = rows;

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
          <div className="name">{second.name}</div>
          <div className="score">{second.score.toLocaleString("es-ES")}</div>
          <div className="date">{second.date}</div>
        </div>
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em] text-gold">
            CAMPEÓN
          </div>
          <div className="rank-num mt-1 text-[36px]">01</div>
          <div className="name">{first.name}</div>
          <div className="score text-[20px]">
            {first.score.toLocaleString("es-ES")}
          </div>
          <div className="date">{first.date}</div>
        </div>
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <div className="name">{third.name}</div>
          <div className="score">{third.score.toLocaleString("es-ES")}</div>
          <div className="date">{third.date}</div>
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
        {user && (
          <>
            {/* Sample values from the template: they do not have to fit the table */}
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div
              className="tr you"
              style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
            >
              <div className="rk text-yellow">
                #{String(8 + (game.id.length % 4)).padStart(2, "0")}
              </div>
              <div className="pl text-yellow">{user.name}</div>
              <div className="sc text-yellow text-shadow-[0_0_6px_rgba(245,255,0,0.5)]">
                {(rows[5].score - 2400).toLocaleString("es-ES")}
              </div>
              <div className="dt">11/05/2026</div>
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
