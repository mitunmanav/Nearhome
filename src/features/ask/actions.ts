"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { myFamily } from "@/features/family/queries";
import { serverClient } from "@/lib/supabase/server";

import { waitingQuestions } from "./queries";

const alreadyWaiting = "23505";

/** Asks what happened next. Says whether a question now waits. The database rules decide who may ask. */
export async function askEnding(storyId: string): Promise<boolean> {
  const family = await myFamily();
  if (!family || !z.uuid().safeParse(storyId).success) return false;

  const db = await serverClient();
  const { error } = await db.from("questions").insert({ family_id: family.me.family_id, story_id: storyId, asker_id: family.me.id });
  // Someone asked on another screen first. One waiting question is all we want.
  if (error && error.code !== alreadyWaiting) return false;
  // The cards and the bedtime screen of this story both show it.
  revalidatePath(`/kid/stories/${storyId}`, "layout");
  return true;
}

/** Works only on the phone of the grandparent who told the story. */
export async function markHeard(questionId: string): Promise<boolean> {
  if (!z.uuid().safeParse(questionId).success) return false;
  const db = await serverClient();
  const { error } = await db.rpc("hear_question", { question: questionId });
  return !error;
}

/** New questions, for a screen that is already open. */
export async function checkQuestions(tellerId: string) {
  return z.uuid().safeParse(tellerId).success ? waitingQuestions(tellerId) : null;
}
