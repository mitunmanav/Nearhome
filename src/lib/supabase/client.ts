import { createBrowserClient } from "@supabase/ssr";

import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "./types";

/** Client for code that runs in the browser. It always acts as the signed-in person. */
export function browserClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseKey);
}
