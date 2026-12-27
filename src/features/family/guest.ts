import { browserClient } from "@/lib/supabase/client";

/**
 * Gives this browser a session without an email or password, unless it already has one.
 * Returns nothing when it worked, or a short code for what went wrong.
 */
export async function enterAsGuest(): Promise<string | null> {
  try {
    const { auth } = browserClient();
    const { data } = await auth.getSession();
    if (data.session) return null;
    const { error } = await auth.signInAnonymously();
    return error ? (error.code ?? "network") : null;
  } catch {
    return "network";
  }
}
