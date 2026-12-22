import { cacheLife, cacheTag } from "next/cache";
import type { Game, GameCategory, GameColor } from "@/lib/games";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/public";

// Server only. The errors are thrown so that a failure is never cached.

function toGame(row: Tables<"games">): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short_description,
    long: row.long_description,
    // the check constraints of the table guarantee both values
    cat: row.category as GameCategory,
    cover: row.cover,
    color: row.color as GameColor,
    playable: row.playable,
  };
}

/** The whole catalog, ordered by position. */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games");
  cacheLife("hours");

  const { data, error } = await createClient()
    .from("games")
    .select("*")
    .order("position");

  if (error) {
    throw new Error(`Could not load the games: ${error.message}`);
  }

  return data.map(toGame);
}

export async function getGame(id: string): Promise<Game | undefined> {
  const games = await getGames();
  return games.find((game) => game.id === id);
}
