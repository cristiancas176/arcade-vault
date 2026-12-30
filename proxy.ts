import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

/**
 * Keeps the Supabase session fresh: Server Components cannot write cookies, so
 * an expired token is renewed here. It never redirects, because guests can use
 * every page; whatever needs an account checks it where it runs.
 */
export async function proxy(request: NextRequest) {
  const { url, publishableKey } = supabaseEnv();
  let response = NextResponse.next({ request });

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
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Everything except the build output and the static files
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|mp3)$).*)",
  ],
};
