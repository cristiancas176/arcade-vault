/**
 * Supabase settings, read on each call so that a missing variable fails where
 * the client is created and not when the module is imported.
 */
export function supabaseEnv(): { url: string; publishableKey: string } {
  // Literal names: Next.js only inlines NEXT_PUBLIC_ variables written this way
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url) {
    throw new Error("Missing environment variable NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!publishableKey) {
    throw new Error(
      "Missing environment variable NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
  }

  return { url, publishableKey };
}
