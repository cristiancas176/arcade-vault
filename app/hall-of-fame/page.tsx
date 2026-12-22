import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/catalog";
import { getLeaderboard } from "@/lib/score-queries";

export default async function HallOfFamePage() {
  const games = await getGames();
  const boards = Object.fromEntries(
    await Promise.all(
      games.map(async ({ id }) => [id, await getLeaderboard(id, 12)] as const),
    ),
  );

  return <HallOfFame games={games} boards={boards} />;
}
