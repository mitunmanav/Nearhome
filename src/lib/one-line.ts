import { z } from "zod";

/**
 * What a person typed for a name or a title, as one visible line. Line breaks become spaces.
 * Marks that turn the direction of the text around them go, and so do letters without a width.
 * The two joiners stay, because Indian scripts and emoji need them.
 */
export const tidyLine = (text: string) =>
  text
    .replace(/[\p{Cc}\u2028\u2029]+/gu, " ")
    .replace(/[\u202a-\u202e\u2066-\u2069\u200b\u2060\u00ad\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** One line with something to see on it, and at most so many letters. */
export const oneLine = (most: number) =>
  z
    .string()
    .transform(tidyLine)
    .pipe(z.string().min(1).max(most).regex(/[\p{L}\p{N}\p{S}\p{P}]/u));
