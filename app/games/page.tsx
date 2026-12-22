import { Library } from "@/components/library";
import { getGameStats } from "@/lib/score-queries";

export default async function GamesPage() {
  const stats = await getGameStats();

  return <Library stats={stats} />;
}
