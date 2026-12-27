import { extensionFor } from "@/features/record/format";
import { bucket } from "@/features/story/files";
import { sendFile } from "@/lib/send-file";
import { soundSeconds } from "@/lib/sound/length";
import { browserClient } from "@/lib/supabase/client";

import type { Draft } from "./kept";

const alreadyThere = "23505";
export const longestSeconds = 20;

/** The database says no more today. */
export const isEnough = (error: unknown) => error instanceof Object && "message" in error && String(error.message).includes("too_many_teasers");

/**
 * Row first, then file, in steps that are safe to repeat. The file rule accepts only the file that
 * the teller's own row names. A parent's page shows a teaser once its file is there.
 */
export async function sendTeaser(draft: Draft): Promise<void> {
  const db = browserClient();
  const path = `${draft.familyId}/teasers/${draft.id}.${extensionFor(draft.type)}`;

  // Nothing is paid for a teaser: Sarvam never gets it. The length is only shown, so where the sound
  // doesn't tell it, the recorder's own clock is good enough, and no grandparent is turned away.
  const seconds = (await soundSeconds(draft.sound)) ?? draft.seconds;

  const { error } = await db.from("teasers").insert({
    id: draft.id,
    family_id: draft.familyId,
    teller_id: draft.tellerId,
    audio_path: path,
    audio_type: draft.type,
    duration_seconds: Math.min(Math.round(seconds * 100) / 100, longestSeconds),
  });
  if (error && error.code !== alreadyThere) throw error;

  await sendFile(db.storage.from(bucket), path, draft.sound, draft.type);
}
