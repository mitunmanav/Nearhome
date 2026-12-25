import { extensionFor } from "@/features/record/format";
import type { Take } from "@/features/record/use-recorder";
import { bucket } from "@/features/story/files";
import { sendFile } from "@/lib/send-file";
import { browserClient } from "@/lib/supabase/client";

/** Who asks about which story. */
export type VoicePlace = { familyId: string; storyId: string; askerId: string };
/** waiting: somebody asked first. closed: no parent's yes, or the story is out of the room. full: enough recordings. */
export type VoiceSent = "sent" | "waiting" | "closed" | "full";

/** The database allows one second more, for recorders that stop late. */
export const longestVoiceSeconds = 15;

/** What the recorders of phones make. The database takes exactly these endings. */
const endings = ["webm", "m4a", "ogg"];

/** Where the recording of a question lives. The database accepts exactly this form. Nothing for another kind of sound. */
export function voicePath({ familyId, storyId }: VoicePlace, questionId: string, type: string) {
  const ending = extensionFor(type);
  return endings.includes(ending) ? `${familyId}/stories/${storyId}/question-${questionId}.${ending}` : null;
}

const alreadyThere = "23505";
const refused = "42501";

/**
 * Asks "And then?" in the child's own voice. As with drawings, the row comes first and names the
 * file, and both steps can be repeated. If the file never follows, the question still waits, and
 * the grandparent hears the fixed sentence instead.
 */
export async function sendVoice(questionId: string, take: Take, place: VoicePlace): Promise<VoiceSent> {
  const path = voicePath(place, questionId, take.type);
  if (!path) throw new Error("unknown sound");
  const db = browserClient();

  const { error } = await db
    .from("questions")
    .insert({ id: questionId, family_id: place.familyId, story_id: place.storyId, asker_id: place.askerId, voice_path: path, voice_seconds: take.seconds });
  if (error?.message.includes("too_many_voices")) return "full";
  if (error?.code === refused) return "closed";
  if (error?.code === alreadyThere) {
    // Either an earlier try of this same question arrived, or another question waits already.
    const { data, error: unknown } = await db.from("questions").select("id").eq("id", questionId).maybeSingle();
    if (unknown) throw unknown;
    if (!data) return "waiting";
  } else if (error) throw error;

  await sendFile(db.storage.from(bucket), path, take.sound, take.type);
  return "sent";
}
