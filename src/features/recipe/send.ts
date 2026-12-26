import type { Picture } from "@/features/draw/picture";
import { bucket } from "@/features/story/files";
import { StorageQuotaError, isQuotaError, sendFile } from "@/lib/send-file";
import { browserClient } from "@/lib/supabase/client";

export type NewRecipe = { id: string; familyId: string; tellerId: string; language: string; photo: Picture; wanted?: boolean };

const alreadyThere = "23505";

/** Sends a recipe photo in steps that are safe to repeat, as with a recording. */
export async function sendRecipe({ id, familyId, tellerId, language, photo }: NewRecipe): Promise<void> {
  const db = browserClient();
  const path = `${familyId}/stories/${id}/recipe.jpg`;

  const { error: rowError } = await db.from("stories").insert({
    id,
    family_id: familyId,
    teller_id: tellerId,
    kind: "recipe",
    language,
    photo_path: path,
    photo_width: photo.width,
    photo_height: photo.height,
  });
  if (rowError && rowError.code !== alreadyThere) throw isQuotaError(rowError) ? new StorageQuotaError() : rowError;

  await sendFile(db.storage.from(bucket), path, photo.file, "image/jpeg");

  const { error } = await db.from("stories").update({ status: "uploaded" }).eq("id", id).eq("status", "uploading");
  if (error) throw error;

  // The photo is safe now. If this call is lost, opening the recipe starts the work again.
  await fetch(`/api/stories/${id}/work`, { method: "POST", keepalive: true }).catch(() => undefined);
}
