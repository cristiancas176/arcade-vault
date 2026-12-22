"use client";

import { useState } from "react";
import { GameCard } from "@/components/game-card";
import { CATEGORIES, type Game } from "@/lib/games";
import type { GameStats } from "@/lib/scores";

export function Library({
  games,
  stats,
}: {
  games: Game[];
  /** null = the scores could not be loaded */
  stats: Record<string, GameStats> | null;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);

  const results = games.filter(
    (game) =>
      (category === "TODOS" || game.cat === category) &&
      game.title.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>

      <div className="av-filters">
        <div className="av-search">
          <span className="ico" aria-hidden="true">
            ⌕
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar un juego por nombre…"
            aria-label="Buscar un juego por nombre"
          />
        </div>
        <div className="av-chips">
          {CATEGORIES.map((name) => (
            <button
              key={name}
              type="button"
              className={`chip${category === name ? " active" : ""}`}
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="av-grid">
        {results.map((game) => (
          <GameCard key={game.id} game={game} best={stats?.[game.id]?.best} />
        ))}
        {results.length === 0 && (
          <div className="col-span-full p-20 text-center text-ink-faint">
            <div className="pixel mb-3 text-[14px] text-magenta">
              NO HAY RESULTADOS
            </div>
            <div>Intenta otra búsqueda o categoría.</div>
          </div>
        )}
      </div>
    </div>
  );
}
