"use server";

import { updateTag } from "next/cache";
import { getGame } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";

// The same limits as the scores table
const MAX_NAME = 10;
const MAX_SCORE = 10_000_000;

/** Stores one finished game. The session is simulated, so it cannot be checked. */
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ ok: boolean }> {
  // A Server Action can be called with anything, whatever its type says
  const { gameId, name, score } = input;

  if (
    typeof gameId !== "string" ||
    typeof name !== "string" ||
    name !== name.trim() ||
    name.length < 1 ||
    name.length > MAX_NAME ||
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
    const { error } = await supabase
      .from("scores")
      .insert({ game_id: gameId, player_name: name, score });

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
