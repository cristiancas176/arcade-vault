import { FeatureIcon, type FeatureIconKind } from "@/components/feature-icon";
import { Reveal } from "@/components/reveal";
import { SectionHead } from "@/components/section-head";
import type { GameColor } from "@/lib/games";

const FEATURES: {
  icon: FeatureIconKind;
  title: string;
  description: string;
  color: GameColor;
}[] = [
  {
    icon: "gamepad",
    title: "JUEGOS CLÁSICOS",
    description:
      "Arkanoid, Tetris, Snake y muchos más. Los mejores arcades de todos los tiempos en un solo lugar.",
    color: "cyan",
  },
  {
    icon: "free",
    title: "100% GRATIS",
    description:
      "Sin suscripciones, sin pagos ocultos. Todos los juegos disponibles de forma gratuita.",
    color: "yellow",
  },
  {
    icon: "trophy",
    title: "LADDER BOARDS",
    description:
      "Compite con jugadores de todo el mundo. Escala el ranking y demuestra quién es el mejor.",
    color: "magenta",
  },
  {
    icon: "rocket",
    title: "SIEMPRE CRECIENDO",
    description:
      "Agregamos nuevos juegos constantemente. Vuelve seguido, siempre habrá algo nuevo que jugar.",
    color: "green",
  },
];

export function HomeFeatures() {
  return (
    <Reveal className="home-section">
      <SectionHead number="01" title="¿POR QUÉ ARCADE VAULT?" color="magenta" />
      <div className="feature-grid">
        {FEATURES.map(({ icon, title, description, color }, i) => (
          <div
            key={icon}
            className={`feature-card ${color}`}
            style={{ transitionDelay: `${i * 80}ms` }}
          >
            <FeatureIcon kind={icon} />
            <div className="ft-title pixel">{title}</div>
            <div className="ft-desc">{description}</div>
          </div>
        ))}
      </div>
    </Reveal>
  );
}
