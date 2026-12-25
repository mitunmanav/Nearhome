"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { soundPath } from "@/features/aloud/address";
import { myFamily } from "@/features/family/queries";
import { bucket } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";

import { freshAddress, newestDrawing } from "./queries";

/** New addresses, for a book that stayed open until the old ones stopped working. */
export async function freshStoryVoice(storyId: string) {
  return freshAddress("voice", storyId);
}
export async function freshPicture(drawingId: string) {
  return freshAddress("drawing", drawingId);
}

/** For a grandparent's screen that is already open. */
export async function checkDrawing() {
  return newestDrawing();
}

/** Takes a drawing out of the book for everyone. The database lets only a parent do it. Says if it worked. */
export async function removeDrawing(id: string): Promise<boolean> {
  const family = await myFamily();
  if (family?.me.role !== "parent" || !z.uuid().safeParse(id).success) return false;
  const db = await serverClient();
  const { data: drawing, error } = await db.from("drawings").select("file_path").eq("id", id).maybeSingle();
  if (error) return false;
  if (drawing) {
    // The files go first, the picture and the sound that describes it. If the row went first, nothing would remember them.
    const { error: fileError } = await db.storage.from(bucket).remove([drawing.file_path, soundPath(drawing.file_path)]);
    if (fileError) return false;
    const { error: rowError } = await db.from("drawings").delete().eq("id", id);
    if (rowError) return false;
  }
  revalidatePath("/book");
  return true;
}
