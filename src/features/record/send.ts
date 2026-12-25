import { browserClient } from "@/lib/supabase/client";
import { bucket } from "@/features/story/files";
import { extensionFor } from "./format";
import type { Recording } from "./kept";

const alreadyThere = "23505";

/**
 * Sends a recording in steps that are safe to repeat. If the signal drops
 * halfway, running it again carries on without making a second story.
 */
export async function sendRecording(recording: Recording): Promise<void> {
  const db = browserClient();
  const path = `${recording.familyId}/stories/${recording.id}/recording.${extensionFor(recording.type)}`;

  const { error: rowError } = await db.from("stories").insert({
    id: recording.id,
    family_id: recording.familyId,
    teller_id: recording.tellerId,
    language: recording.language,
    audio_path: path,
    audio_type: recording.type,
  });
  if (rowError && rowError.code !== alreadyThere) throw rowError;

  const { error: fileError } = await db.storage
    .from(bucket)
    .upload(path, recording.sound, { contentType: recording.type, cacheControl: "31536000" });
  if (fileError && !/exists|duplicate/i.test(fileError.message)) throw fileError;

  const { error } = await db
    .from("stories")
    .update({ status: "uploaded", duration_seconds: recording.seconds })
    .eq("id", recording.id)
    .eq("status", "uploading");
  if (error) throw error;

  // The story is safe now. If this call is lost, opening the story starts the work again.
  await fetch(`/api/stories/${recording.id}/work`, { method: "POST", keepalive: true }).catch(() => undefined);
}
