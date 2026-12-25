import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "./types";

export type Db = Awaited<ReturnType<typeof serverClient>>;

/**
 * Client for pages, actions and routes. It acts as the signed-in person, so the
 * database rules decide what it can see. No admin key exists anywhere in this app.
 */
export async function serverClient() {
  const jar = await cookies();
  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Pages cannot set cookies. The proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in person, checked against their signed token. Runs once per request. */
export const currentUser = cache(async () => {
  const db = await serverClient();
  const { data } = await db.auth.getClaims();
  if (!data) return null;
  return { id: data.claims.sub, isGuest: data.claims.is_anonymous === true };
});
