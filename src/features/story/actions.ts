"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";

import { serverClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { bucket } from "./files";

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
  const { data } = await db.from("stories").select("id, family_id, audio_path, photo_path, kid_audio_path, approved_at").eq("id", id).maybeSingle();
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
  const name = z.string().trim().min(1).max(80).safeParse(title);
  if (!name.success) return "Give the story a name.";
  return change(id, { title: name.data });
}

/** Clears the reason a story stopped. The page then starts the work again. */
export async function retryStory(id: string): Result {
  if (!storyId.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const { data } = await db.from("stories").select("status").eq("id", id).maybeSingle();
  if (!data) return tryAgain;
  return change(id, { error_code: null, ...(data.status === "failed" && { status: "uploaded", speech_job_id: null }) });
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

export async function removeStory(id: string, goTo?: string): Result {
  if (!storyId.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const story = await readStory(id);
  if (story) {
    // Files go first. Their rule looks at the story, so the other order would leave them behind.
    // The folder is listed too, to catch drawings, their sounds and a bedtime copy that was sent but never used.
    const files = db.storage.from(bucket);
    const folder = folderOf(story);
    const { data: found, error: listError } = await files.list(folder);
    if (listError) return tryAgain;
    const paths = [story.audio_path, story.photo_path, story.kid_audio_path, ...found.map((file) => `${folder}/${file.name}`)];
    const { error: fileError } = await files.remove([...new Set(paths.filter((path) => path !== null))]);
    if (fileError) return tryAgain;
    const { error } = await db.from("stories").delete().eq("id", id);
    if (error) return tryAgain;
  }
  pages.forEach((page) => revalidatePath(page, "layout"));
  if (goTo && pages.includes(goTo)) redirect(goTo, RedirectType.replace);
}
