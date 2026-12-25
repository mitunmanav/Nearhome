import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { supabaseIsSet, supabaseKey, supabaseUrl } from "@/lib/env";

/** Renews an old session before the page runs, and passes new cookies both ways. */
export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!supabaseIsSet) return response;

  const db = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Must be the first call after the client is made, or people get signed out at random.
  await db.auth.getClaims();
  return response;
}
