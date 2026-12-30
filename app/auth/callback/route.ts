import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Where Google and GitHub return to, through Supabase. A first access has no
 * profile yet and goes on to choose a username.
 */
export async function GET(request: NextRequest) {
  const goTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.url));
    // It can carry the session cookies: no cache may keep it
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };

  // There is no code when the player cancels or the provider fails
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return goTo("/auth?error=social");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Auth callback: could not exchange the code", error);
    return goTo("/auth?error=social");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();
  return goTo(profile ? "/games" : "/auth/username");
}
