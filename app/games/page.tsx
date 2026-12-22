import { Library } from "@/components/library";
import { getGames } from "@/lib/catalog";
import { getGameStats } from "@/lib/score-queries";

export default async function GamesPage() {
  const [games, stats] = await Promise.all([getGames(), getGameStats()]);

  return <Library games={games} stats={stats} />;
}
