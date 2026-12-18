import type { GameColor } from "@/lib/games";

export function SectionHead({
  number,
  title,
  color,
}: {
  /** Two digits, as shown: "01" */
  number: string;
  title: string;
  color: GameColor;
}) {
  return (
    <div className="section-head">
      <div className={`kicker pixel neon-${color}`}>{`// ${number}`}</div>
      <h2 className="section-title">{title}</h2>
      <div className="section-rule" />
    </div>
  );
}
