import "server-only";

import { callAddress } from "@/features/call/call-props";
import { elderText } from "@/features/story/elder-text";
import type { Member } from "@/lib/supabase/types";
import { serverClient } from "@/lib/supabase/server";

import { askEnding } from "./actions";
import type { AskProps } from "./ask";

/** What the child's ask and call buttons need. Nothing if this grandparent isn't to be asked or called. */
export async function askFor(storyId: string, teller: Member | undefined): Promise<AskProps | null> {
  if (!teller || teller.calls_off) return null;
  const db = await serverClient();
  const { data } = await db.from("questions").select("heard_at").eq("story_id", storyId).order("asked_at", { ascending: false }).limit(1).maybeSingle();
  return {
    asked: !data ? "no" : data.heard_at ? "heard" : "waiting",
    nudge: elderText(teller.language).text.nudge,
    send: askEnding.bind(null, storyId),
    call: callAddress(teller.id, storyId),
  };
}
