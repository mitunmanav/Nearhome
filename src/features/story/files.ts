import type { Db } from "@/lib/supabase/server";

export const bucket = "family";

const oneHour = 3600;

/** A private address for one recording that stops working after an hour. */
export async function recordingUrl(db: Db, path: string) {
  const { data } = await db.storage.from(bucket).createSignedUrl(path, oneHour);
  return data?.signedUrl ?? null;
}
