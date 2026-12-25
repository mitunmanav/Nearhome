import "server-only";

import { agreedFor, yesFor } from "@/features/aloud/consent";
import { callAddress } from "@/features/call/call-props";
import { myFamily } from "@/features/family/queries";
import { elderText } from "@/features/story/elder-text";
import type { Member } from "@/lib/supabase/types";
import { serverClient } from "@/lib/supabase/server";

import { askedAloud, askEnding } from "./actions";
import type { AskProps } from "./ask";

/** What the child's ask and call buttons need. Nothing if this grandparent isn't to be asked or called. */
export async function askFor(storyId: string, teller: Member | undefined): Promise<AskProps | null> {
  if (!teller || teller.calls_off) return null;
  const db = await serverClient();
  const family = await myFamily();
  const [{ data }, agreed] = await Promise.all([
    db.from("questions").select("heard_at").eq("story_id", storyId).order("asked_at", { ascending: false }).limit(1).maybeSingle(),
    agreedFor(db, teller.family_id, "child_voice"),
  ]);
  const mayTalk = family !== null && yesFor(family.me.id, family.people, agreed);
  return {
    asked: !data ? "no" : data.heard_at ? "heard" : "waiting",
    nudge: elderText(teller.language).text.nudge,
    send: askEnding.bind(null, storyId),
    call: callAddress(teller.id, storyId),
    ...(mayTalk && { voice: { place: { familyId: teller.family_id, storyId, askerId: family.me.id }, done: askedAloud.bind(null, storyId) } }),
  };
}
