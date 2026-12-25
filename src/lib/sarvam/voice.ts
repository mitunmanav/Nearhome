import { z } from "zod";

import type { SarvamRequest } from "./client";

const reply = z.object({ audios: z.array(z.base64().min(1)).min(1) });

/**
 * Bulbul: text to a spoken voice. Returns an MP3 as base64. The speaker is the model's own default.
 * Asks once only. An answer that came too late may still cost money, so the caller decides about a new try.
 */
export async function speak(request: SarvamRequest, text: string, language: string): Promise<string> {
  const { audios } = await request("/text-to-speech", reply, {
    timeoutMs: 20_000,
    tries: 1,
    body: {
      text,
      language_code: language,
      model: process.env.SARVAM_VOICE_MODEL || "bulbul:v4-flash",
      output_audio_codec: "mp3",
    },
  });
  return audios[0];
}
