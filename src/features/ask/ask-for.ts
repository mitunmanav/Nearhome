import "server-only";

import { elderText } from "@/features/story/elder-text";
import { serverClient } from "@/lib/supabase/server";

import { askEnding } from "./actions";
import type { AskProps } from "./ask";

/** What the child's ask button needs. `language` is the one the grandparent reads. */
export async function askFor(storyId: string, language: string): Promise<AskProps> {
  const db = await serverClient();
  const { data } = await db.from("questions").select("heard_at").eq("story_id", storyId).order("asked_at", { ascending: false }).limit(1).maybeSingle();
  return {
    asked: !data ? "no" : data.heard_at ? "heard" : "waiting",
    nudge: elderText(language).text.nudge,
    send: askEnding.bind(null, storyId),
  };
}
