import type { NextRequest } from "next/server";

import { refreshSession } from "@/lib/supabase/session";

export function proxy(request: NextRequest) {
  return refreshSession(request);
}

export const config = {
  matcher: ["/start/:path*", "/password", "/home/:path*", "/j/:path*", "/tell/:path*", "/kid/:path*", "/recipes/:path*", "/call", "/book", "/api/:path*"],
};
