"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import type { Game, GameColor } from "@/lib/games";

const BUTTON_COLOR: Record<GameColor, string> = {
  cyan: "",
  green: "",
  magenta: " magenta",
  yellow: " yellow",
};

function tilt(event: MouseEvent<HTMLAnchorElement>) {
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5;
  const y = (event.clientY - rect.top) / rect.height - 0.5;
  card.style.transform = `translateY(-6px) rotateX(${-y * 6}deg) rotateY(${x * 8}deg)`;
}

function resetTilt(event: MouseEvent<HTMLAnchorElement>) {
  event.currentTarget.style.transform = "";
}

export function GameCard({ game, best }: { game: Game; best?: number }) {
  return (
    <Link
      href={`/games/${game.id}`}
      className="card"
      onMouseMove={tilt}
      onMouseLeave={resetTilt}
      // Next keeps this page alive after navigating, so the tilt would still be
      // there on return: no mouseleave fires when the page gets hidden.
      onClick={resetTilt}
    >
      <div className="cover">
        <div className={`cover-bg ${game.cover}`} />
        <div className="label">{game.cat}</div>
      </div>
      <div className="meta">
        <div className="title">{game.title}</div>
        <div className="desc">{game.short}</div>
        <div className="row">
          <div className="score-badge">
            <span>MEJOR PUNTUACIÓN</span>
            <b>{best?.toLocaleString("es-ES") ?? "—"}</b>
          </div>
          <span className={`btn${BUTTON_COLOR[game.color]}`}>JUGAR</span>
        </div>
      </div>
    </Link>
  );
}
