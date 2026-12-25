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
const storyId = z.uuid();
const pages = ["/home", "/kid", "/tell"];

async function change(id: string, values: Database["public"]["Tables"]["stories"]["Update"]): Result {
  if (!storyId.safeParse(id).success) return tryAgain;
  const db = await serverClient();
  const { data, error } = await db.from("stories").update(values).eq("id", id).select("id");
  if (error || !data.length) return tryAgain;
  revalidatePath("/home", "layout");
  revalidatePath("/kid", "layout");
}

export async function setStopPoint(id: string, seconds: number): Result {
  const at = z.number().min(1).max(620).safeParse(seconds);
  if (!at.success) return "Pick a place at least 1 second into the story.";
  return change(id, { stop_at_seconds: Math.round(at.data * 100) / 100 });
}

export async function setApproved(id: string, approved: boolean): Result {
  return change(id, { approved_at: approved ? new Date().toISOString() : null });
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
  const { data: story } = await db.from("stories").select("audio_path").eq("id", id).maybeSingle();
  if (story) {
    // The file goes first. Its rule looks at the story, so the other order would leave the recording behind.
    const { error: fileError } = await db.storage.from(bucket).remove([story.audio_path]);
    if (fileError) return tryAgain;
    const { error } = await db.from("stories").delete().eq("id", id);
    if (error) return tryAgain;
  }
  pages.forEach((page) => revalidatePath(page, "layout"));
  if (goTo && pages.includes(goTo)) redirect(goTo, RedirectType.replace);
}
