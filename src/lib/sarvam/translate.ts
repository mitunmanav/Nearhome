import { z } from "zod";

import type { SarvamRequest } from "./client";

const reply = z.object({ translated_text: z.string() });
const longest = 2000;

/** One opening such as "Here's the translation of the given Marathi text to English:" on the first line. */
const opening = /^(?:(?:sure|okay|ok|certainly|of course)[,.!]?\s+)?(?=(?:here|below|this is|the|english|translation)\b[^\n:]*:)(?=[^\n:]*\btranslation\b|[^\n:]*\btranslated\b)[^\n:]*:\s*/i;

/** Takes one spoken lead-in off Translate's answer, turns runs of spaces and tabs into one, and keeps line breaks. */
export function withoutLeadIn(text: string) {
  const start = text.trimStart();
  const match = start.match(opening);
  const body = match ? start.slice(match[0].length) : start;
  return body.replace(/[ \t]+/g, " ").trim();
}

/** Sarvam Translate: all 22 Indian languages and English, both ways. */
export async function translate(request: SarvamRequest, text: string, from: string, to: string): Promise<string> {
  if (from === to || !text.trim()) return text;
  const { translated_text } = await request("/translate", reply, {
    body: {
      model: "sarvam-translate:v1",
      input: text.slice(0, longest),
      source_language_code: from,
      target_language_code: to,
    },
  });
  return to === "en-IN" ? withoutLeadIn(translated_text) : translated_text;
}
