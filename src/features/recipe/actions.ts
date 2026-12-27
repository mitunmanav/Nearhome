"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { recordingUrl } from "@/features/story/files";
import { recipeReasonFor } from "@/features/story/status";
import { SarvamError, sarvamClient } from "@/lib/sarvam/client";
import { serverClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { LimitReached, reserveUsage } from "@/lib/usage";

import { mostRecipeLetters, translateCards } from "./pipeline";

/** As in story/actions: a problem to show, or nothing when it worked. The database decides who may do what. */
type Result = Promise<string | undefined>;

const tryAgain = "That wasn't saved. Try again.";
const uuid = z.uuid();

const refresh = () => ["/home", "/kid", "/recipes"].forEach((page) => revalidatePath(page, "layout"));

export async function approveRecipe(id: string): Result {
  if (!uuid.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const { data, error } = await db.from("stories").update({ approved_at: new Date().toISOString() }).eq("id", id).eq("kind", "recipe").select("id");
  if (error?.message.includes("open questions")) return "Some parts were hard to read. Answer those questions first.";
  if (error || !data.length) return tryAgain;
  refresh();
}

/** What a grown-up read on the paper. It also answers the card's questions. */
export async function saveCard(cardId: string, text: string): Result {
  const input = z.object({ cardId: uuid, text: z.string().trim().min(1).max(mostRecipeLetters) }).safeParse({ cardId, text });
  if (!input.success) return "A card needs some words, but not a whole book.";
  const db = await serverClient();
  const { error } = await db.rpc("save_recipe_card", { card: input.data.cardId, new_text: input.data.text });
  if (error?.message.includes("recipe_too_long")) return "The recipe is too long now. Make this card shorter.";
  if (error) return tryAgain;
  refresh();
}

/** English for every clear card that has none. It counts as one more try for this recipe. */
export async function addEnglish(id: string): Result {
  if (!uuid.safeParse(id).success) return tryAgain;
  if (!process.env.SARVAM_API_KEY) return "Sarvam isn't connected yet. The cards work without English too.";
  const db = await serverClient();
  const [{ data: recipe }, { data: cards }] = await Promise.all([
    db.from("stories").select("language").eq("id", id).eq("kind", "recipe").eq("status", "ready").is("approved_at", null).maybeSingle(),
    db.from("cards").select("id, position, text_original, unclear").eq("story_id", id).is("text_english", null).order("position"),
  ]);
  const open = (cards ?? []).filter((card) => !card.unclear.length);
  if (!recipe) return tryAgain;
  if (!open.length) return;

  try {
    await reserveUsage(db, id, "recipe");
    const english = await translateCards(sarvamClient(), open, recipe.language);
    const rows = open.flatMap((card) => (english.has(card.id) ? [{ id: card.id, text_original: card.text_original, text_english: english.get(card.id) }] : []));
    const { error } = await db.rpc("save_recipe_english", { target_story: id, card_rows: rows as unknown as Json });
    if (error) return tryAgain;
    refresh();
    if (rows.length < open.length) return "Some English was left out, because its numbers didn't match the paper.";
  } catch (error) {
    if (error instanceof LimitReached) return recipeReasonFor(error.code) ?? tryAgain;
    if (error instanceof SarvamError) return "The English wasn't made this time. The cards work without it too.";
    return tryAgain;
  }
}

/** A new address, for a page that stayed open until the old one stopped working. */
export async function freshPhoto(id: string): Promise<string | null> {
  if (!uuid.safeParse(id).success) return null;
  const db = await serverClient();
  const { data } = await db.from("stories").select("photo_path").eq("id", id).eq("kind", "recipe").maybeSingle();
  return recordingUrl(db, data?.photo_path ?? null);
}
