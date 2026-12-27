import "server-only";

import { z } from "zod";

import { askFor } from "@/features/ask/ask-for";
import { callName, requireRole } from "@/features/family/queries";
import { recordingUrl } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";

/** What the bedtime screen needs, or nothing if this person may not hear the story. */
export async function bedtimeStory(id: string) {
  const { people } = await requireRole("child", "parent");
  if (!z.uuid().safeParse(id).success) return null;

  const db = await serverClient();
  const { data: story } = await db
    .from("stories")
    // Only the bedtime copy. The full recording holds the ending.
    .select("title, kid_audio_path, teller_id")
    .eq("id", id)
    .eq("kind", "story")
    .not("approved_at", "is", null)
    .not("kid_audio_path", "is", null)
    .maybeSingle();
  if (!story) return null;

  const teller = people.find((p) => p.id === story.teller_id);
  return {
    title: story.title?.trim() || "A new story",
    teller: teller ? callName(teller) : "Your family",
    ask: await askFor(id, teller),
    url: await recordingUrl(db, story.kid_audio_path),
  };
}
