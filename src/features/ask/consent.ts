"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { myFamily } from "@/features/family/queries";
import { bucket } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";

/** left: the yes is taken back, but some recordings are still there. */
export type VoiceConsent = "saved" | "failed" | "left";

/**
 * A parent's yes to a child's own voice in "And then?", or taking it back. The database lets only
 * a parent do it. Taking it back also removes the recordings that were made before.
 */
export async function setVoiceConsent(childId: string, agreed: boolean): Promise<VoiceConsent> {
  const family = await myFamily();
  if (!family || !z.uuid().safeParse(childId).success || typeof agreed !== "boolean") return "failed";
  const db = await serverClient();
  const { error } = await db.rpc("set_voice_consent", { kid: childId, agreed });
  if (error) return "failed";
  revalidatePath("/", "layout");
  if (agreed) return "saved";

  // On a parent's phone nobody knows which child spoke, so those go too.
  const askers = [childId, ...family.people.filter((p) => p.role === "parent").map((p) => p.id)];
  const { data, error: unread } = await db.from("questions").select("voice_path").eq("family_id", family.me.family_id).in("asker_id", askers).not("voice_path", "is", null);
  if (unread) return "left";
  const paths = data.flatMap(({ voice_path }) => voice_path ?? []);
  const files = db.storage.from(bucket);
  for (let i = 0; i < paths.length; i += 100) {
    const some = paths.slice(i, i + 100);
    const { error: kept } = await files.remove(some);
    if (kept) return "left";
    // Supabase leaves out what it may not remove, without an error. So ask which ones still open.
    const { data: there, error: unknown } = await files.createSignedUrls(some, 60);
    if (unknown || there.some((file) => file.signedUrl)) return "left";
  }
  return "saved";
}
