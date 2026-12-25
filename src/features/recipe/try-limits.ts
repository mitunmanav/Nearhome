import { z } from "zod";

import { isLanguage } from "@/lib/languages";

/** What a visitor may send, and what comes back. The page and the server share this file. */

/** Vercel lets 4.5 MB in. A photo of 2,400 pixels is about 1 or 2 MB. */
export const mostPhotoBytes = 4_000_000;

export const recipeRequest = z.object({ language: z.string().refine(isLanguage), type: z.literal("image/jpeg") });

export const recipeProblems = ["closed", "full", "busy", "unread", "refused", "too_big"] as const;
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
