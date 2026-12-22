import { cacheLife, cacheTag } from "next/cache";
import type { Game, GameCategory, GameColor } from "@/lib/games";
import { orNull } from "@/lib/or-null";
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

/**
 * For generateStaticParams, where a thrown error skips app/error.tsx. Without
 * catalog it returns a made-up id, because Cache Components needs at least one:
 * the page then fails by itself, at runtime and also in the build.
 */
export async function getGameParams(): Promise<{ id: string }[]> {
  const games = await orNull(getGames());
  return games?.map(({ id }) => ({ id })) ?? [{ id: "sin-catalogo" }];
}
