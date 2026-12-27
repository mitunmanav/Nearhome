import { hasLatinLetter } from "@/features/story/shape";
import { isJpeg } from "@/lib/first-bytes";
import { findLanguage } from "@/lib/languages";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";
import { englishByCard } from "@/lib/sarvam/english";
import { readPageJob, startPageJob, type PageBlock } from "@/lib/sarvam/document";
import { translate, withoutLeadIn } from "@/lib/sarvam/translate";
import type { Card, Story } from "@/lib/supabase/types";
import { LimitReached } from "@/lib/usage";

import { hasStepNumber, plainRecipe, sameNumbers, toRecipeCards, withStepNumber, withoutStepNumber, type RecipeCardDraft } from "./cards";
import { checkEnglish, type EnglishCard } from "./english";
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
  // Once the page is read, a refusal says nothing about the photo.
  let read = false;

  try {
    let jobId = recipe.speech_job_id;
    let reserved = false;
    if (recipe.status === "uploaded") {
      const photo = await store.readPhoto(recipe);
      if (!(await isJpeg(photo))) return await store.fail("photo_failed");
      await store.reserve();
      reserved = true;
      jobId = await startPageJob(sarvam, { data: photo, fileName: "recipe.jpg", language: recipe.language });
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

    read = true;
    // Sorting and translating cost money too, so a run that only does these also counts as a try.
    if (!reserved) await store.reserve();
    const made = await makeRecipe(sarvam, job.blocks, recipe.language);
    if (typeof made === "string") return await store.fail(made);
    await store.saveCards(made);
  } catch (error) {
    if (error instanceof LimitReached) return await store.wait(error.code);
    if (error instanceof SarvamError) return error.code === "refused" && !read ? await store.fail("photo_failed") : await store.wait(`sarvam_${error.code}`);
    await store.wait("unexpected");
    throw error;
  }
}

export type RecipeOptions = { evenUnclear?: boolean; title?: string | null };

/** Cards from what was read, or a short code that says why there are none. */
export async function makeRecipe(sarvam: SarvamRequest, blocks: PageBlock[], languageCode: string, options: RecipeOptions = {}) {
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
  const english = await translateCards(
    sarvam,
    cards.map((card, i) => ({ id: String(i), position: card.position, text_original: card.text_original, unclear: card.unclear })),
    languageCode,
    { ...options, title },
  );
  return {
    // Translate may answer with a lead-in alone. No title is better than an empty one.
    title: (title && (await translate(sarvam, title, languageCode, "en-IN")).trim().slice(0, mostTitleLetters)) || null,
    cards: cards.map((card, i) => ({ ...card, text_english: english.get(String(i)) ?? null })),
  };
}

type CardToTranslate = Pick<Card, "id" | "text_original" | "unclear"> & { position?: number };

/**
 * English for the cards. When the language's planner knows it, 105B writes it first, and Translate
 * is asked only for the cards that still have none. A card with an open question is translated
 * only when evenUnclear is set: a visitor is never asked about doubts, they stand under the card.
 * When the numbers differ, the English is left out, and the card shows only what the paper says.
 */
export async function translateCards(
  sarvam: SarvamRequest,
  cards: CardToTranslate[],
  languageCode: string,
  { evenUnclear = false, title = null }: RecipeOptions = {},
) {
  const done = new Map<string, string>();
  const eligible = cards.flatMap((card, i) => (card.unclear.length && !evenUnclear ? [] : [{ ...card, number: card.position ?? i + 1 }]));
  if (!eligible.length) return done;

  const language = findLanguage(languageCode);
  if (language.thinks && languageCode !== "en-IN") {
    let answers: Map<number, string> | null = null;
    try {
      const asked: EnglishCard[] = eligible.map(({ number, text_original }) => ({ card: number, original: text_original }));
      answers = englishByCard(asked, await checkEnglish(sarvam, asked, title));
    } catch (error) {
      if (!(error instanceof SarvamError)) throw error;
      console.warn(JSON.stringify({ event: "recipe_english_unchecked", code: error.code }));
    }
    for (const card of answers ? eligible : []) {
      const answer = answers?.get(card.number);
      if (answer === undefined) continue;
      const english = withoutLeadIn(answer);
      if (
        !english ||
        !sameNumbers(card.text_original, english) ||
        !hasLatinLetter(english) ||
        english.length > card.text_original.length * 3 + 80 ||
        !hasStepNumber(card.text_original, english)
      )
        continue;
      done.set(card.id, english);
    }
  }

  await Promise.all(
    eligible
      .filter((card) => !done.has(card.id))
      .map(async ({ id, text_original }) => {
        const raw = (await translate(sarvam, text_original, languageCode, "en-IN")).trim();
        const english = withStepNumber(text_original, raw);
        // A step number added in front is not a changed amount. Raw Translate may already carry it as "2.10".
        if (english && (sameNumbers(text_original, raw) || sameNumbers(withoutStepNumber(text_original), raw))) done.set(id, english);
      }),
  );
  return done;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
