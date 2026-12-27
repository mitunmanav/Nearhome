/** Limits shared by the recipe upload page and the visitor recipe route. */

import { z } from "zod";

import { isLanguage } from "@/lib/languages";

/** A phone camera or gallery photo. Checked before decoding, so a huge or wrong file never reaches the canvas. */
export const mostPhotoInputBytes = 12 * 1024 * 1024;
/** The cleaned JPEG that leaves the phone. Small enough for the demo route and the family bucket guard. */
export const mostPhotoBytes = 2 * 1024 * 1024;

export type PhotoProblem = "empty" | "type" | "big";

const photoTypes = new Map([
  ["image/jpeg", "image/jpeg"],
  ["image/jpg", "image/jpeg"],
  ["image/png", "image/png"],
  ["image/webp", "image/webp"],
  ["image/heic", "image/heic"],
  ["image/heif", "image/heif"],
]);
const byExtension: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif" };

/** The photo types a phone can show and we can paint onto a canvas. Empty or generic types are read from the name. */
export function photoTypeOf(file: { type: string; name?: string }): string | null {
  const type = file.type.split(";")[0].trim().toLowerCase();
  if (type && type !== "application/octet-stream") return photoTypes.get(type) ?? null;
  const extension = file.name?.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return extension ? byExtension[extension] ?? null : null;
}

/** Checks size, type and emptiness before any image decode. */
export function checkPhotoFile(file: { size: number; type: string; name?: string }): PhotoProblem | null {
  if (!file.size) return "empty";
  if (!photoTypeOf(file)) return "type";
  if (file.size > mostPhotoInputBytes) return "big";
  return null;
}

/** What a visitor may send, and what comes back. The page and the server share this file. */

export const recipeRequest = z.object({ language: z.string().refine(isLanguage), type: z.literal("image/jpeg") });

export const recipeProblems = ["closed", "full", "slow", "busy", "unread", "refused", "too_big"] as const;
export type RecipeProblem = (typeof recipeProblems)[number];

export const recipeReply = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    title: z.string().nullable(),
    cards: z
      .array(z.object({ position: z.number(), part: z.enum(["ingredients", "step"]), text_original: z.string(), text_english: z.string().nullable(), unclear: z.array(z.string()) }))
      .min(1),
  }),
  z.object({ ok: z.literal(false), problem: z.enum(recipeProblems) }),
]);
export type RecipeReply = z.infer<typeof recipeReply>;
