"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";

import { oneLine, tidyLine } from "@/lib/one-line";
import { serverClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { bucket } from "./files";
import { emptyFolder } from "./folder";
import { retryFrom } from "./status";

/** Each action returns a problem to show, or nothing when it worked. The database rules decide who may do what. */
type Result = Promise<string | undefined>;

const tryAgain = "That wasn't saved. Try again.";
const changedElsewhere = "This story was changed on another phone. Look again, then try.";
const tooEarly = "Pick a place at least 1 second into the story.";
const storyId = z.uuid();
const stopPoint = z
  .number()
  .min(1)
  .max(620)
  .transform((seconds) => Math.round(seconds * 100) / 100);

const folderOf = (story: { id: string; family_id: string }) => `${story.family_id}/stories/${story.id}`;
const pages = ["/home", "/kid", "/tell", "/book"];

async function change(id: string, values: Database["public"]["Tables"]["stories"]["Update"]): Result {
  if (!storyId.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const { data, error } = await db.from("stories").update(values).eq("id", id).select("id");
  if (error || !data.length) return tryAgain;
  revalidatePath("/home", "layout");
  revalidatePath("/kid", "layout");
}

async function readStory(id: string) {
  if (!storyId.safeParse(id).success) return null;
  const db = await serverClient();
  const { data } = await db.from("stories").select("id, family_id, kid_audio_path, approved_at").eq("id", id).maybeSingle();
  return data;
}

/** If this fails, the file stays unused and no child can open it. It goes when the story is removed. */
async function dropCopies(paths: (string | null)[]) {
  const old = paths.filter((path) => path !== null);
  if (!old.length) return;
  const db = await serverClient();
  await db.storage.from(bucket).remove(old);
}

/** Moves the stop point of a story that is not in the child's room. For one that is, see letIn. */
export async function setStopPoint(id: string, seconds: number): Result {
  const at = stopPoint.safeParse(seconds);
  if (!at.success) return tooEarly;
  const story = await readStory(id);
  if (!story) return tryAgain;
  if (story.approved_at) return changedElsewhere;
  return change(id, { stop_at_seconds: at.data });
}

/**
 * Puts a story in the child's room, or moves the stop point of one that is there.
 * Stop point, bedtime copy and approval change in one step, or not at all.
 */
export async function letIn(id: string, seconds: number, path: string, how: "approve" | "move"): Result {
  const at = stopPoint.safeParse(seconds);
  if (!at.success) return tooEarly;
  const story = await readStory(id);
  if (!story || !path.startsWith(`${folderOf(story)}/bedtime-`)) return tryAgain;

  // Another parent may have taken it out while this page was open. Moving must not put it back.
  const problem =
    how === "move" && !story.approved_at
      ? changedElsewhere
      : await change(id, { stop_at_seconds: at.data, kid_audio_path: path, approved_at: story.approved_at ?? new Date().toISOString() });

  // One of the two copies has no use now. Ask which one, because a lost answer doesn't mean a lost change.
  const now = await readStory(id);
  if (now) await dropCopies([path, story.kid_audio_path].filter((copy) => copy !== now.kid_audio_path));
  return problem;
}

export async function takeOut(id: string): Result {
  const story = await readStory(id);
  if (!story) return tryAgain;
  const problem = await change(id, { approved_at: null, kid_audio_path: null });
  if (!problem) await dropCopies([story.kid_audio_path]);
  return problem;
}

export async function renameStory(id: string, title: string): Result {
  const name = oneLine(80).safeParse(title);
  if (!name.success) return "Give the story a name.";
  return change(id, { title: name.data });
}

/** Clears the reason a story stopped. The page then starts the work again. */
export async function retryStory(id: string): Result {
  if (!storyId.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const { data } = await db.from("stories").select("status").eq("id", id).maybeSingle();
  if (!data) return tryAgain;
  if (data.status !== "failed") return change(id, { error_code: null });
  // What was heard is paid for already, so only a story without saved words sends its recording again.
  const { data: heard } = await db.from("story_transcripts").select("story_id").eq("story_id", id).maybeSingle();
  return change(id, { error_code: null, ...retryFrom(heard !== null) });
}

/** Lets a family use a story by voice alone, when cards can't be made. */
export async function skipCards(id: string, seconds: number): Result {
  const input = z.object({ id: storyId, seconds: z.number().min(1).max(620) }).safeParse({ id, seconds });
  if (!input.success) return "Pick where bedtime stops first.";
  const db = await serverClient();
  const { error } = await db.rpc("save_story_cards", {
    target_story: input.data.id,
    story_title: "A new story",
    stop_at: input.data.seconds,
    card_rows: [],
    word_rows: [],
  });
  if (error) return tryAgain;
  revalidatePath("/home", "layout");
}

const cardText = z.object({ id: z.uuid(), text: z.string().trim().min(1).max(2000), english: z.string().trim().max(2000) });
const wordText = z.object({ id: z.uuid(), word: oneLine(60), romanised: z.string().transform(tidyLine).pipe(z.string().max(60)), meaning: oneLine(120) });

/** What a parent corrected on a card. It also answers the grandparent's "this sounds wrong". */
export async function saveCardText(id: string, text: string, english: string): Result {
  const input = cardText.safeParse({ id, text, english });
  if (!input.success) return "A card needs some words, but not a whole book.";
  const db = await serverClient();
  const { error } = await db.rpc("save_story_card", { card: input.data.id, new_text: input.data.text, new_english: input.data.english });
  if (error) return tryAgain;
  revalidatePath("/home", "layout");
  revalidatePath("/kid", "layout");
}

export async function saveWord(id: string, word: string, romanised: string, meaning: string): Result {
  const input = wordText.safeParse({ id, word, romanised, meaning });
  if (!input.success) return "Write the word and what it means. Both can be short.";
  const db = await serverClient();
  const { error } = await db.rpc("save_story_word", { target_word: id, new_word: input.data.word, new_romanised: input.data.romanised, new_meaning: input.data.meaning });
  if (error) return tryAgain;
  revalidatePath("/home", "layout");
  revalidatePath("/kid", "layout");
}

/** "This sounds wrong", from the grandparent who told the story, or taking it back. Says if it worked. */
export async function markCard(id: string, heardWrong: boolean): Promise<boolean> {
  if (!z.uuid().safeParse(id).success || typeof heardWrong !== "boolean") return false;
  const db = await serverClient();
  const { error } = await db.rpc("mark_card", { card: id, heard_wrong: heardWrong });
  if (error) return false;
  revalidatePath("/tell", "layout");
  return true;
}

export async function removeStory(id: string, goTo?: string): Result {
  if (!storyId.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const story = await readStory(id);
  if (story) {
    // Files go first. Their rule looks at the story, so the other order would leave them behind.
    // The whole folder goes: recording, drawings, their sounds, recorded questions, and a bedtime copy that was never used.
    const empty = await emptyFolder(db.storage.from(bucket), folderOf(story)).catch(() => false);
    if (!empty) return tryAgain;
    const { error } = await db.from("stories").delete().eq("id", id);
    if (error) return tryAgain;
  }
  pages.forEach((page) => revalidatePath(page, "layout"));
  if (goTo && pages.includes(goTo)) redirect(goTo, RedirectType.replace);
}
