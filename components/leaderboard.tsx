import type { ScoreRow } from "@/lib/scores";

export function Leaderboard({ rows }: { rows: ScoreRow[] }) {
  return (
    <div className="leaderboard">
      <h3>MEJORES PUNTUACIONES</h3>
      {rows.length === 0 && (
        <p className="m-0 px-4 py-8 text-center text-[13px] text-ink-faint">
          Sé el primero en entrar al salón de la fama
        </p>
      )}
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
