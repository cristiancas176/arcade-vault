import { unstable_rethrow } from "next/navigation";

/**
 * For data a page can do without, like the scores: a failure gives null and is
 * logged. It is caught here, outside `use cache`, so it is never cached.
 */
export async function orNull<T>(query: Promise<T>): Promise<T | null> {
  try {
    return await query;
  } catch (error) {
    // Next.js uses some thrown errors to control rendering: let them through
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
}
