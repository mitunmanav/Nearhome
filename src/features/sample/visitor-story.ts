import { z } from "zod";

import { isLanguage } from "@/lib/languages";

/** A visitor's story, as our server made it, with the signature that lets it be used again. */
export const visitorStory = z.object({
  language: z.string().refine(isLanguage),
  title: z.string().min(1),
  cards: z
    .array(
      z.object({
        position: z.number().int().optional(),
        text_original: z.string(),
        text_english: z.string().nullable(),
      }),
    )
    .min(1),
  signature: z.string(),
});

export type VisitorStory = z.infer<typeof visitorStory>;

/** Limits for speaking the English lines of a visitor's story. */
export const mostSoundBytes = 700_000;
export const mostVoiceCards = 5;
export const mostVoiceLetters = 600;
export const mostQuestionBytes = 50_000;

const question = z.object({
  text: z.string().min(1).max(200),
  romanised: z.string().min(1).max(200),
  english: z.string().min(1).max(200),
});

export const plannerAnswer = z.object({
  opening: z.string().min(1).max(200),
  questions: z.array(question).length(3),
});

export type PlannerAnswer = z.infer<typeof plannerAnswer>;
