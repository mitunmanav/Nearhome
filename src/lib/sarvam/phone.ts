import "server-only";

import { gateKey } from "@/lib/gate";

/**
 * The number that anybody may ring to talk to Asha, or nothing. Without a proper number and the server's secret
 * there is no phone at all: no page speaks of one, and the routes for Asha refuse everybody.
 */
export function helperNumber(): string | null {
  const number = process.env.SARVAM_PHONE_NUMBER?.trim() ?? "";
  return gateKey() && /^\+91[1-9]\d{9}$/.test(number) ? number : null;
}
