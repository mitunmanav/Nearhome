import type { Db } from "@/lib/supabase/server";
import type { Product } from "@/lib/supabase/types";

/** Why the database said no before money was spent. */
const limitCodes = ["limit_family", "limit_app", "limit_story", "limit_setup", "no_consent"] as const;
export type LimitCode = (typeof limitCodes)[number];

export const isLimit = (code: string | undefined): code is LimitCode => limitCodes.some((limit) => limit === code);

export class LimitReached extends Error {
  constructor(readonly code: LimitCode) {
    super(code);
    this.name = "LimitReached";
  }
}

/** Asked before every paid run. The database works out the cost, checks the limits and counts the tries. */
export async function reserveUsage(db: Db, item: string, product: Product): Promise<void> {
  const { error } = await db.rpc("reserve_usage", { item, product_name: product });
  if (!error) return;
  throw isLimit(error.message) ? new LimitReached(error.message) : error;
}
