"use server";

import { updateTag } from "next/cache";
import { getGame } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";

// The same limit as the scores table
const MAX_SCORE = 10_000_000;

/** Stores one finished game of the signed-in player. */
export async function saveScore(input: {
  gameId: string;
  score: number;
}): Promise<{ ok: boolean }> {
  // A Server Action can be called with anything, whatever its type says
  const { gameId, score } = input;

  if (
    typeof gameId !== "string" ||
    !Number.isInteger(score) ||
    score < 1 ||
    score > MAX_SCORE
  ) {
    return { ok: false };
  }

  try {
    const game = await getGame(gameId);
    if (!game?.playable) return { ok: false };

    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return { ok: false };

    // The database sets user_id from the session
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, score });

    if (error) {
      console.error("Save score: Supabase rejected the insert", error);
      return { ok: false };
    }
  } catch (error) {
    console.error("Save score: could not reach Supabase", error);
    return { ok: false };
  }

  updateTag("scores");
  return { ok: true };
}
