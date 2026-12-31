import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUsername } from "@/lib/username";

/**
 * The link of the confirmation email. It signs the player in and creates the
 * profile with the username chosen at sign-up.
 */
export async function GET(request: NextRequest) {
  const goTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.url));
    // It can carry the session cookies: no cache may keep it
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };

  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (!tokenHash) return goTo("/auth?error=enlace");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    type: "email",
    token_hash: tokenHash,
  });
  if (error || !data.user) return goTo("/auth?error=enlace");

  const { id, user_metadata } = data.user;
  // The metadata is written by the browser, so it is checked again
  if (isUsername(user_metadata.username)) {
    const { error: insertError } = await supabase
      .from("profiles")
      .insert({ id, username: user_metadata.username });
    if (!insertError) return goTo("/games");
  }

  // No username, or someone else took it first: the player chooses another one
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  return goTo(profile ? "/games" : "/auth/username");
}
