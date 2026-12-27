import { z } from "zod";

import { isLanguage } from "@/lib/languages";

/**
 * What a visitor may send, and what comes back. The page and the server share this file.
 * Sizes decide the cost of a try, which private.visitor_try_cost_paise in the database notes.
 */

/** Sarvam's direct call takes 30 seconds at most. Recorders stop a little late, so we stop early. */
export const longestTrySeconds = 28;
export const mostTrySeconds = 30;
/** Room for a browser that records at a high quality, and far under the 4.5 MB that Vercel lets in. */
export const mostBytes = 1_500_000;
/** Half a minute of speech is about 400 letters. More would cost more to translate than was noted. */
export const mostLetters = 600;

/** What the recorders make, and common speech files that phones already hold. */
export const tryRequest = z.object({
  language: z.string().refine(isLanguage),
  type: z.enum(["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav"]),
});

export const tryProblems = ["closed", "full", "slow", "busy", "quiet", "refused", "too_big"] as const;
export type TryProblem = (typeof tryProblems)[number];
/** Only a story can be heard and then get no cards. */
export const storyProblems = [...tryProblems, "no_cards"] as const;
/** Why an answer didn't come: the internet, or a server that was too slow or answered with something else. */
export const whyNot = (error: unknown): "offline" | "busy" => (error instanceof TypeError || (error instanceof Error && error.name === "AbortError") ? "offline" : "busy");
export type StoryProblem = (typeof storyProblems)[number];

const span = { start_seconds: z.number(), end_seconds: z.number() };
export const tryReply = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    story: z.object({
      title: z.string(),
      stopAt: z.number(),
      cards: z.array(z.object({ position: z.number(), text_original: z.string(), text_english: z.string().nullable(), ...span })).min(1),
      words: z.array(
        z.object({
          position: z.number(),
          word: z.string(),
          romanised: z.string().nullable(),
          meaning: z.string(),
          start_seconds: z.number().nullable(),
          end_seconds: z.number().nullable(),
        }),
      ),
    }),
    /** Missing on stories kept before signatures were added. */
    signature: z.string().optional(),
  }),
  z.object({ ok: z.literal(false), problem: z.enum(storyProblems) }),
]);
export type TryReply = z.infer<typeof tryReply>;
