import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGames } from "@/lib/catalog";

// The whole page depends on the id, so there is no shared shell to show first.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map(({ id }) => ({ id }));
}

export default async function PlayPage({
  params,
}: PageProps<"/games/[id]/play">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
