import "server-only";

import { myFamily } from "@/features/family/queries";
import { recordingUrl } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";

import type { Question } from "./question";

/** One at a time, so the record button stays in sight. The next one comes once this one is heard. */
const most = 1;

/** Questions that wait for this grandparent, oldest first, or null if they couldn't be read. */
export async function waitingQuestions(tellerId: string): Promise<Question[] | null> {
  const family = await myFamily();
  const teller = family?.people.find((p) => p.id === tellerId);
  if (!family || !teller || family.me.role === "child") return null;

  // Hearing a question would ask for a call.
  if (teller.calls_off) return [];

  const db = await serverClient();
  const { data, error } = await db
    .from("questions")
    .select("id, asker_id, voice_path, stories!inner(created_at, language, cards(text_original))")
    .eq("stories.teller_id", teller.id)
    .eq("stories.cards.position", 1)
    .is("heard_at", null)
    .order("asked_at")
    .limit(most);
  if (error) return null;

  const day = new Intl.DateTimeFormat(teller.language, { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  return Promise.all(data.map(async (question) => ({
    id: question.id,
    who: family.people.find((p) => p.id === question.asker_id)?.display_name ?? "",
    day: day.format(new Date(question.stories.created_at)),
    opening: question.stories.cards[0]?.text_original ?? null,
    language: question.stories.language,
    // Nothing if the recording never arrived, or if a parent took the yes back: the file rules say no then.
    voice: await recordingUrl(db, question.voice_path),
  })));
}
