import { bucket } from "@/features/story/files";
import { browserClient } from "@/lib/supabase/client";

import { drawingPath } from "./address";
import type { Work } from "./kept";
import { drawnPicture, kindOf, type Picture } from "./picture";
import { isBlank, tallSheet } from "./strokes";

export type Place = { familyId: string; storyId: string; saverId: string };
export type Sent = "saved" | "full" | "closed";

const alreadyThere = "23505";
const refused = "42501";

/**
 * Saves a drawing in two steps that are safe to repeat. The row comes first, because the
 * database takes only a file that a row names. That also keeps the number of files small.
 */
export async function sendDrawing(drawingId: string, picture: Picture, { familyId, storyId, saverId }: Place): Promise<Sent> {
  const kind = kindOf(picture.file.type);
  if (!kind) throw new Error("unknown picture");
  const db = browserClient();
  const path = drawingPath(familyId, storyId, drawingId, kind);

  const { error } = await db
    .from("drawings")
    .insert({ id: drawingId, family_id: familyId, story_id: storyId, saver_id: saverId, file_path: path, width: picture.width, height: picture.height });
  if (error?.message.includes("too_many_drawings")) return "full";
  if (error?.code === refused) return "closed";
  if (error && error.code !== alreadyThere) throw error;

  const files = db.storage.from(bucket);
  const { error: fileError } = await files.upload(path, picture.file, { contentType: picture.file.type, cacheControl: "31536000" });
  if (fileError) {
    // An earlier try may have arrived although its answer got lost. Then the picture can be opened.
    const { data } = await files.createSignedUrl(path, 60);
    if (!data) throw fileError;
  }
  return "saved";
}

/** The same for what is on the paper right now: lines, or a photo. */
export async function sendWork(work: Work, place: Place, send = sendDrawing): Promise<Sent | "empty"> {
  const picture = work.photo ?? (isBlank(work.strokes) ? null : await drawnPicture(work.sheet ?? tallSheet, work.strokes));
  return picture ? send(work.drawingId, picture, place) : "empty";
}
