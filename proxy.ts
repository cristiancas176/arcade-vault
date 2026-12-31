import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

// Routes are compared exactly; any route not listed here is open to everyone
/** Sign in and sign up: someone with a session is sent away. */
const GUEST_ONLY_ROUTES = ["/auth"];
/** Without a session they lead to /auth. */
const SESSION_ROUTES = ["/auth/username"];

/**
 * Keeps the Supabase session fresh: Server Components cannot write cookies, so
 * an expired token is renewed here. It also redirects on the account routes
 * listed above. Guests can use every other page, and whatever needs an account
 * still checks it where it runs.
 */
export async function proxy(request: NextRequest) {
  const { url, publishableKey } = supabaseEnv();
  let response = NextResponse.next({ request });
  let sessionHeaders: Record<string, string> = {};

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // On the request, so that this same render reads the new token
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        sessionHeaders = headers;
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // No cache may keep a response that carries someone's session
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Renews the token if it expired. Nothing goes between the client and this
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;

  /** A redirect that keeps what the renewal of the session wrote. */
  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    for (const [key, value] of Object.entries(sessionHeaders)) {
      redirect.headers.set(key, value);
    }
    return redirect;
  };

  const { pathname } = request.nextUrl;
  const guestOnly = GUEST_ONLY_ROUTES.includes(pathname);

  if (!userId) {
    return SESSION_ROUTES.includes(pathname) ? redirectTo("/auth") : response;
  }

  // The profile is only read where the answer depends on it
  if (!guestOnly && pathname !== "/auth/username") return response;

  const profile = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (profile.error) {
    console.error("Proxy: could not read the profile", profile.error);
    return response;
  }

  if (profile.data) return redirectTo("/games");
  return guestOnly ? redirectTo("/auth/username") : response;
}

export const config = {
  matcher: [
    // Everything except the build output and the static files
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|mp3)$).*)",
  ],
};
