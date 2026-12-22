import { Library } from "@/components/library";
import { getGames } from "@/lib/catalog";
import { orNull } from "@/lib/or-null";
import { getGameStats } from "@/lib/score-queries";

export default async function GamesPage() {
  const [games, stats] = await Promise.all([
    getGames(),
    orNull(getGameStats()),
  ]);

  return <Library games={games} stats={stats} />;
}
