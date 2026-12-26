import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

const reply = z.object({ audio_b64: z.string().nullish(), audio: z.string().nullish() });

/**
 * Voices a line in the speaker's own voice from a short WAV sample: POST /voices/clone.
 * Returns an MP3 as base64. Asks once only, and waits at most 25 seconds.
 */
export async function cloneVoice(request: SarvamRequest, clip: Blob | { data: Blob; fileName?: string }, text: string): Promise<string> {
  const sound = clip instanceof Blob ? clip : clip.data;
  const fileName = clip instanceof Blob ? "voice.wav" : (clip.fileName ?? "voice.wav");
  const form = new FormData();
  form.set("ref_audio", sound, fileName);
  form.set("text", text);
  form.set("language_code", "en-IN");
  form.set("output_audio_codec", "mp3");
  const answer = await request("/voices/clone", reply, { body: form, timeoutMs: 25_000, tries: 1 });
  const soundOut = answer.audio_b64 || answer.audio;
  if (!soundOut || !z.base64().min(1).safeParse(soundOut).success) throw new SarvamError("bad_reply", "clone");
  return soundOut;
}
