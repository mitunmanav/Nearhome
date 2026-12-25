import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

const reply = z.object({ output: z.object({ text: z.string().nullable() }).nullish() });

/**
 * Dictate: up to 30 seconds of speech, turned into what `rules` ask for. Every option goes as a
 * part of the form, and the language is found by Sarvam. Asks once only, because each repeat is paid.
 */
export async function dictate(request: SarvamRequest, clip: { data: Blob; fileName: string; rules: string }): Promise<string> {
  const form = new FormData();
  form.set("file", clip.data, clip.fileName);
  form.set("language_code", "auto");
  form.set("output_rules", clip.rules);
  const { output } = await request("/v2/dictate", reply, { body: form, timeoutMs: 40_000, tries: 1 });
  if (!output?.text) throw new SarvamError("bad_reply", "dictation");
  return output.text;
}
