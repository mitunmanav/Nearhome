import "server-only";

import { gateKey, visitorKey } from "@/lib/gate";
import type { Db } from "@/lib/supabase/server";
import { serverClient } from "@/lib/supabase/server";

import { PotEmpty, TooSoon } from "./try";

export type VisitProduct = "try" | "recipe" | "voice" | "questions" | "practice";

const oldFunction = {
  try: "reserve_visitor_try",
  recipe: "reserve_visitor_recipe",
  voice: "reserve_visitor_voice",
  questions: "reserve_visitor_questions",
  practice: "reserve_visitor_practice",
} as const;

const fullWords = new Set(["limit_visitors", "limit_app", "limit_budget"]);

const functionMissing = (error: { message?: string; code?: string }) =>
  error.code === "PGRST202" ||
  /(?:function.*(?:not found|does not exist)|could not find the function)/i.test(error.message ?? "");

/**
 * Notes one visitor's paid use. The new database function guards bursts and the budget; if it
 * isn't applied yet, the old function for this product is used so deploy order doesn't matter.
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
    if (functionMissing(error)) return reserveOld(db, product);
    console.error(JSON.stringify({ event: `visitor_${product}_not_reserved`, code: error.code }));
    throw new Error("not reserved");
  }
  if (data === "ok") return;
  if (typeof data === "string" && fullWords.has(data)) throw new PotEmpty(data);
  if (data === "limit_pause") throw new TooSoon();
  console.error(JSON.stringify({ event: `visitor_${product}_not_reserved`, code: typeof data === "string" ? data.slice(0, 40) : "no_data" }));
  throw new Error("not reserved");
}

async function reserveOld(db: Db, product: VisitProduct): Promise<void> {
  const { error } = await db.rpc(oldFunction[product]);
  if (!error) return;
  if (error.message === "limit_visitors" || error.message === "limit_app") throw new PotEmpty(error.message);
  // For example when the database change isn't applied yet.
  console.error(JSON.stringify({ event: `visitor_${product}_not_reserved`, code: error.code }));
  throw new Error("not reserved");
}
