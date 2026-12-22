import Link from "next/link";
import { notFound } from "next/navigation";
import { Leaderboard } from "@/components/leaderboard";
import { getGame, getGameParams } from "@/lib/catalog";
import { orNull } from "@/lib/or-null";
import { getGameStats, getLeaderboard } from "@/lib/score-queries";

// The whole page depends on the id, so there is no shared shell to show first.
export const instant = false;

export function generateStaticParams() {
  return getGameParams();
}

export default async function GamePage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  const [allStats, rows] = await Promise.all([
    orNull(getGameStats()),
    orNull(getLeaderboard(game.id, 10)),
  ]);
  const stats = allStats?.[game.id];
  // no saved plays is 0; unknown, because the query failed, is a dash
  const plays = allStats ? (stats?.plays ?? 0).toLocaleString("es-ES") : "—";

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={`cover-bg ${game.cover}`} />
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v text-magenta text-shadow-[0_0_6px_rgba(255,0,110,0.5)]">
                {stats?.best.toLocaleString("es-ES") ?? "—"}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v text-yellow text-shadow-[0_0_6px_rgba(245,255,0,0.5)]">
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link
              href={`/games/${game.id}/play`}
              className="btn xl pulse text-center"
            >
              ▶ JUGAR AHORA
            </Link>
            <Link href="/games" className="btn ghost lg text-center">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <Leaderboard rows={rows} />
      </aside>
    </div>
  );
}
