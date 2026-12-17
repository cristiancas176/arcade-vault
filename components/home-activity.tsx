import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { SectionHead } from "@/components/section-head";
import { RECENT_SCORES, TOP_PLAYERS } from "@/lib/activity";

export function HomeActivity() {
  return (
    <Reveal className="home-section">
      <SectionHead number="03" title="ACTIVIDAD EN VIVO" color="yellow" />
      <div className="activity-grid">
        {/* min-w-0: the one-line titles would otherwise widen the page at 375px */}
        <div className="activity-card min-w-0">
          <div className="ac-head">
            <div className="ac-title pixel">▸ ÚLTIMAS PUNTUACIONES</div>
          </div>
          {/* max-h-none: rows stack on mobile, where the template's limit hides four of the seven */}
          <div className="ticker max-h-none">
            {RECENT_SCORES.map(({ player, game, score, time, color }, i) => (
              <div
                key={player}
                className="tick-row"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <span className={`tk-p neon-${color}`}>{player}</span>
                <span className="tk-mid">▸ {game}</span>
                <span className="tk-s">+{score.toLocaleString("es-ES")}</span>
                <span className="tk-t">{time}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="activity-card min-w-0">
          <div className="ac-head">
            <div className="ac-title pixel neon-magenta">▸ TOP JUGADORES · HOY</div>
            <Link href="/hall-of-fame" className="lb-link">
              VER SALÓN →
            </Link>
          </div>
          <div className="top-list">
            {TOP_PLAYERS.map(({ rank, player, score }) => (
              <div key={rank} className={`top-row${rank <= 3 ? ` top${rank}` : ""}`}>
                <span className="tp-rk">#{String(rank).padStart(2, "0")}</span>
                <span className="tp-p">{player}</span>
                <span className="tp-s">{score.toLocaleString("es-ES")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Reveal>
  );
}
