import type { ScoreRow } from "@/lib/scores";

export function Leaderboard({ rows }: { rows: ScoreRow[] }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {rows.map(({ rank, name, score, date }) => (
        <div key={name} className={`lb-row${rank <= 3 ? ` top${rank}` : ""}`}>
          <div className="rk">#{String(rank).padStart(2, "0")}</div>
          <div className="pl">
            {name}
            <div className="text-[10px] tracking-[0.1em] text-ink-faint">
              {date}
            </div>
          </div>
          <div className="sc">{score.toLocaleString("es-ES")}</div>
        </div>
      ))}
    </div>
  );
}
