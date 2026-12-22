import Link from "next/link";
import { MiniGameCard } from "@/components/mini-game-card";
import { Reveal } from "@/components/reveal";
import { SectionHead } from "@/components/section-head";
import { getGames } from "@/lib/catalog";

export async function HomeGames() {
  const games = await getGames();

  return (
    <Reveal className="home-section">
      <SectionHead number="02" title="JUEGOS DISPONIBLES AHORA" color="cyan" />
      <div className="mini-rail">
        {games.slice(0, 6).map((game) => (
          <MiniGameCard key={game.id} game={game} />
        ))}
      </div>
      <div className="mt-6 text-center">
        <Link href="/games" className="btn lg text-center">
          VER TODOS LOS JUEGOS →
        </Link>
      </div>
    </Reveal>
  );
}
