import { mostPhotoBytes, recipeRequest, type RecipeProblem, type RecipeReply } from "@/features/recipe/try-limits";
import { tryRecipe } from "@/features/recipe/try";
import { reserveVisit } from "@/features/sample/reserve";
import { supabaseIsSet } from "@/lib/env";
import { readUpTo } from "@/lib/read-up-to";
import { sarvamClient } from "@/lib/sarvam/client";

export const maxDuration = 200;

const statuses: Record<RecipeProblem, number> = { closed: 503, full: 429, slow: 429, busy: 503, unread: 422, refused: 400, too_big: 413 };
const answer = (reply: RecipeReply) => Response.json(reply, { status: reply.ok ? 200 : statuses[reply.problem], headers: { "cache-control": "no-store" } });
const no = (problem: RecipeProblem) => answer({ ok: false, problem });

/** A visitor's photo of a recipe to cards, without an account. The photo is the body. Nothing is kept. */
export async function POST(request: Request) {
  // Another website must not be able to spend the visitors' pot. No header (an older browser) is let through.
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return no("refused");
  // Checked first, so that a missing key doesn't use up the visitors' pot.
  if (!process.env.SARVAM_API_KEY || !supabaseIsSet) return no("closed");
  const asked = recipeRequest.safeParse({ language: new URL(request.url).searchParams.get("language"), type: request.headers.get("content-type") });
  if (!asked.success) return no("refused");

  try {
    const bytes = await readUpTo(request.body, mostPhotoBytes);
    if (!bytes) return no("too_big");
    if (!bytes.size) return no("refused");
    return answer(await tryRecipe({ photo: new Blob([bytes], { type: asked.data.type }), language: asked.data.language, reserve: () => reserveVisit("recipe", request), sarvam: sarvamClient() }));
  } catch (error) {
    // Only the kind of error. Its text could hold something from the paper.
    console.error(JSON.stringify({ event: "visitor_recipe_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return no("closed");
  }
}
