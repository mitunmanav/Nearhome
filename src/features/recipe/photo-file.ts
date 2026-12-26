import { photoPicture, type Picture } from "@/features/draw/picture";

import { checkPhotoFile, mostPhotoBytes, type PhotoProblem } from "./limits";

/** Handwriting needs more detail than a drawing. Document AI takes JPEG, not WebP. */
export const forReading = { longest: 2400, types: ["image/jpeg"], mostBytes: mostPhotoBytes };

export type RecipePhotoProblem = PhotoProblem | "unreadable" | "reduce";

/** Checks the input before decoding, then strips details and keeps the JPEG under 2 MiB. The original is never kept. */
export async function prepareRecipePhoto(
  file: File,
  load: typeof photoPicture = photoPicture,
): Promise<{ ok: true; picture: Picture } | { ok: false; problem: RecipePhotoProblem }> {
  const bad = checkPhotoFile(file);
  if (bad) return { ok: false, problem: bad };
  try {
    return { ok: true, picture: await load(file, forReading) };
  } catch (error) {
    return { ok: false, problem: error instanceof Error && error.message === "picture too large" ? "reduce" : "unreadable" };
  }
}
