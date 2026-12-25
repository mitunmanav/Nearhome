import { findLanguage } from "@/lib/languages";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { readPageJob, startPageJob, type PageBlock } from "@/lib/sarvam/document";
import { translate } from "@/lib/sarvam/translate";
import type { Card, Story } from "@/lib/supabase/types";
import { LimitReached } from "@/lib/usage";

import { plainRecipe, sameNumbers, toRecipeCards, type RecipeCardDraft } from "./cards";
import { readLines } from "./lines";
import { planRecipe } from "./plan";

/** uploaded, transcribing, ready. A recipe goes the way of a story, with a photo instead of a sound. */

export type RecipeStore = {
  claim(): Promise<Story | null>;
  release(): Promise<void>;
  readPhoto(story: Story): Promise<Blob>;
  reserve(): Promise<void>;
  saveJob(jobId: string): Promise<void>;
  saveCards(result: { title: string | null; cards: (RecipeCardDraft & { text_english: string | null })[] }): Promise<void>;
  fail(code: string): Promise<void>;
  wait(code: string): Promise<void>;
};

type Tools = { store: RecipeStore; sarvam: SarvamRequest; budgetMs?: number; now?: () => number; sleep?: (ms: number) => Promise<unknown> };

/** One page of handwriting has far less. The database counts on it for the cost, and refuses more. */
export const mostRecipeLetters = 1500;
const mostTitleLetters = 80;

export async function workOnRecipe({ store, sarvam, budgetMs = 200_000, now = Date.now, sleep = wait }: Tools): Promise<void> {
  const finishBy = now() + budgetMs;
  const recipe = await store.claim();
  if (!recipe) return;

  try {
    let jobId = recipe.speech_job_id;
    let reserved = false;
    if (recipe.status === "uploaded") {
      await store.reserve();
      reserved = true;
      jobId = await startPageJob(sarvam, { data: await store.readPhoto(recipe), fileName: "recipe.jpg", language: recipe.language });
      await store.saveJob(jobId);
    } else if (recipe.status !== "transcribing") {
      return await store.release();
    }
    if (!jobId) return await store.fail("photo_failed");

    let job = await readPageJob(sarvam, jobId);
    while (job.state === "running") {
      if (now() + 4_000 > finishBy) return await store.release();
      await sleep(4_000);
      job = await readPageJob(sarvam, jobId);
    }
    if (job.state === "failed") return await store.fail("photo_failed");

    // Sorting and translating cost money too, so a run that only does these also counts as a try.
    if (!reserved) await store.reserve();
    const made = await makeRecipe(sarvam, job.blocks, recipe.language);
    if (typeof made === "string") return await store.fail(made);
    await store.saveCards(made);
  } catch (error) {
    if (error instanceof LimitReached) return await store.wait(error.code);
    if (error instanceof SarvamError) return error.code === "refused" ? await store.fail("photo_failed") : await store.wait(`sarvam_${error.code}`);
    await store.wait("unexpected");
    throw error;
  }
}

/** Cards from what was read, or a short code that says why there are none. */
export async function makeRecipe(sarvam: SarvamRequest, blocks: PageBlock[], languageCode: string) {
  const lines = readLines(blocks);
  if (!lines.length) return "nothing_read";
  if (lines.reduce((sum, line) => sum + line.text.length + 1, 0) > mostRecipeLetters) return "recipe_too_long";

  const language = findLanguage(languageCode);
  let plan = plainRecipe(lines);
  if (language.thinks) {
    try {
      plan = await planRecipe(sarvam, lines, language.english);
    } catch (error) {
      if (!(error instanceof SarvamError) || error.code !== "bad_reply") throw error;
      console.warn(JSON.stringify({ event: "recipe_split_by_line", code: "bad_reply" }));
    }
  }

  const { title, cards } = toRecipeCards(plan, lines);
  const english = await translateCards(sarvam, cards.map((card, i) => ({ id: String(i), text_original: card.text_original, unclear: card.unclear })), languageCode);
  return {
    title: title && (await translate(sarvam, title, languageCode, "en-IN")).slice(0, mostTitleLetters),
    cards: cards.map((card, i) => ({ ...card, text_english: english.get(String(i)) ?? null })),
  };
}

/**
 * English for cards that hold no open question. A card with one is translated once somebody has
 * looked at the paper. When the numbers differ, the English is left out, and the card shows only
 * what the paper says.
 */
export async function translateCards(sarvam: SarvamRequest, cards: Pick<Card, "id" | "text_original" | "unclear">[], languageCode: string) {
  const done = new Map<string, string>();
  await Promise.all(
    cards.map(async ({ id, text_original, unclear }) => {
      if (unclear.length) return;
      const english = (await translate(sarvam, text_original, languageCode, "en-IN")).trim();
      if (english && sameNumbers(text_original, english)) done.set(id, english);
    }),
  );
  return done;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
