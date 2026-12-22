import { cacheLife, cacheTag } from "next/cache";
import type { GameStats, ScoreRow } from "@/lib/scores";
import { createClient } from "@/lib/supabase/public";

// Server only. The errors are thrown so that a failure is never cached.
// Postgres marks every column of a view as nullable, but these never are:
// they come from not null columns, so the queries assert them with "!".

/** DD/MM/AAAA in UTC, the same on the server and on the client. */
function formatDate(timestamp: string): string {
  const date = new Date(timestamp);
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getUTCFullYear()}`;
}

/** Best mark of each name in a game, from first place down. */
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createClient()
    .from("leaderboard")
    .select("rank, player_name, score, created_at")
    .eq("game_id", gameId)
    .order("rank")
    .limit(limit);

  if (error) {
    throw new Error(`Could not load the leaderboard: ${error.message}`);
  }

  return data.map((row) => ({
    rank: row.rank!,
    name: row.player_name!,
    score: row.score!,
    date: formatDate(row.created_at!),
  }));
}

/** Best score and saved plays by game id. Games without scores are missing. */
export async function getGameStats(): Promise<Record<string, GameStats>> {
  "use cache";
  cacheTag("scores");
  cacheLife("minutes");

  const { data, error } = await createClient()
    .from("game_stats")
    .select("game_id, best, plays");

  if (error) {
    throw new Error(`Could not load the game stats: ${error.message}`);
  }

  return Object.fromEntries(
    data.map((row) => [row.game_id!, { best: row.best!, plays: row.plays! }]),
  );
}
