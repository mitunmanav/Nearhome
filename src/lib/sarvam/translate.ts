import { z } from "zod";

import type { SarvamRequest } from "./client";

const reply = z.object({ translated_text: z.string() });
const longest = 2000;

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
  return translated_text;
}
