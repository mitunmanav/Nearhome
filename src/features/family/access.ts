import type { MemberRole } from "@/lib/supabase/types";

export type Visitor = { signedIn: boolean; role: MemberRole | null };

/**
 * Where a visitor goes when a screen is not theirs. Null means it may open.
 * A logged-out visitor goes to the given sample or explanation, never to a sign-in. For a parent's page that is
 * the front page, where the sample family is.
 */
export function roleGate(visitor: Visitor, roles: MemberRole[], guest: string, elsewhere = "/open"): string | null {
  if (!visitor.role) return visitor.signedIn ? "/open" : guest;
  return roles.includes(visitor.role) ? null : elsewhere;
}
