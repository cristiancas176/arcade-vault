import { Reveal } from "@/components/reveal";

const STATS = [
  { value: "12+", unit: "JUEGOS", note: "Y CONTANDO" },
  { value: "MILES", unit: "DE PARTIDAS", note: "JUGADAS CADA DÍA" },
  { value: "GLOBAL", unit: "RANKING", note: "COMPITE CON EL MUNDO" },
];

export function HomeStats() {
  return (
    <Reveal className="home-stats">
      <div className="stats-inner">
        {/* The template also sets a transition delay here, but .stat-block has no transition */}
        {STATS.map(({ value, unit, note }) => (
          <div key={value} className="stat-block">
            <div className="stat-n neon-yellow">{value}</div>
            <div className="stat-u pixel">{unit}</div>
            <div className="stat-s">{note}</div>
          </div>
        ))}
      </div>
    </Reveal>
  );
}
