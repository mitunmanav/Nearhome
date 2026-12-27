import "server-only";

import { gateKey, visitorKey } from "@/lib/gate";
import { serverClient } from "@/lib/supabase/server";

import { PotEmpty, TooSoon } from "./try";

export type VisitProduct = "try" | "recipe" | "voice" | "questions" | "practice";

const fullWords = new Set(["limit_visitors", "limit_app", "limit_budget"]);

/**
 * Notes one visitor's paid use. The database guards bursts, the day and the budget.
 * reserve_visit answers with a word in data: only "ok" lets the work go on.
 */
export async function reserveVisit(product: VisitProduct, request: Request): Promise<void> {
  const db = await serverClient();
  const { data, error } = await db.rpc("reserve_visit", {
    product,
    visitor: visitorKey(request),
    gate: gateKey(),
  });
  if (error) {
    console.error(JSON.stringify({ event: `visitor_${product}_not_reserved`, code: error.code }));
    throw new Error("not reserved");
  }
  if (data === "ok") return;
  if (typeof data === "string" && fullWords.has(data)) throw new PotEmpty(data);
  if (data === "limit_pause") throw new TooSoon();
  console.error(JSON.stringify({ event: `visitor_${product}_not_reserved`, code: typeof data === "string" ? data.slice(0, 40) : "no_data" }));
  throw new Error("not reserved");
}
