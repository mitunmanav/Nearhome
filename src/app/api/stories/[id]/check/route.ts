import { z } from "zod";

import { guessStory } from "@/features/story/check";
import { findLanguage } from "@/lib/languages";
import { sarvamClient, SarvamError } from "@/lib/sarvam/client";
import type { SpokenWord } from "@/lib/sarvam/speech";
import { currentUser, serverClient } from "@/lib/supabase/server";
import { LimitReached, reserveUsage } from "@/lib/usage";

export const maxDuration = 60;

const answer = (checked: boolean, status = 200) => Response.json({ checked }, { status, headers: { "cache-control": "no-store" } });

/**
 * Checks one story for its parent, and saves the guess. The parent's page asks for it, not the
 * grandparent's phone, because nobody but a parent may read or write it. The answer says only
 * whether there is a guess now.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await context.params).id).data;
  if (!id) return answer(false, 404);
  if (!process.env.SARVAM_API_KEY) return answer(false);
  if (!(await currentUser())) return answer(false, 401);

  try {
    const db = await serverClient();
    const [{ data: story }, { data: said }, { data: before }] = await Promise.all([
      db.from("stories").select("family_id, language, stop_at_seconds").eq("id", id).eq("kind", "story").eq("status", "ready").maybeSingle(),
      db.from("story_transcripts").select("words").eq("story_id", id).maybeSingle(),
      db.from("story_checks").select("stop_at_seconds").eq("story_id", id).maybeSingle(),
    ]);
    const stopAt = story?.stop_at_seconds;
    if (!story || !stopAt || !said || !findLanguage(story.language).thinks) return answer(false);
    // Another tab was faster.
    if (before?.stop_at_seconds === stopAt) return answer(true);

    await reserveUsage(db, id, "check");
    const guess = await guessStory(sarvamClient(), said.words as SpokenWord[], stopAt);
    const { error } = await db
      .from("story_checks")
      .upsert({ story_id: id, family_id: story.family_id, stop_at_seconds: stopAt, ending_told: guess.endingTold, may_not_suit: guess.mayNotSuit });
    if (error) throw error;
    return answer(true);
  } catch (error) {
    const code = error instanceof SarvamError || error instanceof LimitReached ? error.code : "unexpected";
    console.warn(JSON.stringify({ event: "story_check_failed", code }));
    return answer(false);
  }
}
