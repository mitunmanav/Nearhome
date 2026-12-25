import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

const reply = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).min(1) });

/**
 * Gemma 4, which reads pictures. Sarvam's own models take text only. It isn't tuned for Indian
 * languages, so ask in English and translate the answer. The picture goes inside the request,
 * because Sarvam takes no addresses. Asks once only, because a late answer may still cost money.
 */
export async function lookAt(request: SarvamRequest, picture: { base64: string; type: "image/webp" | "image/jpeg" }, ask: { system: string; user: string }): Promise<string> {
  const answer = await request("/v2/chat/completions", reply, {
    timeoutMs: 40_000,
    tries: 1,
    body: {
      model: "gemma4",
      temperature: 0.3,
      max_tokens: 300,
      messages: [
        { role: "system", content: ask.system },
        {
          role: "user",
          content: [
            { type: "text", text: ask.user },
            { type: "image_url", image_url: { url: `data:${picture.type};base64,${picture.base64}` } },
          ],
        },
      ],
    },
  });
  const text = answer.choices[0].message.content?.trim();
  if (!text) throw new SarvamError("bad_reply", "picture");
  return text;
}
