import "server-only";

import { unstable_cache } from "next/cache";

import { sarvamClient } from "@/lib/sarvam/client";
import { speak } from "@/lib/sarvam/voice";

import { careful } from "./careful";
import { spokenQuestion } from "./question";

const buy = careful((language, text) => speak(sarvamClient(), text, language));

/**
 * Made once for each language, then kept for good. The key holds only language and wording, never
 * anything from the person asking. A failure throws, and what throws is never kept.
 */
const kept = unstable_cache(async (language: string, text: string) => buy(language, text), ["and-then-voice"], { revalidate: false });

/**
 * The question as an MP3. Throws when it can't be made. The screen then shows the text.
 * It is one fixed sentence for each language, made once for everyone, so it costs about a rupee
 * in total. That is why anyone may ask for it, with or without a session.
 */
export async function questionVoice(language: string) {
  const text = spokenQuestion(language);
  if (!text) return null;
  return Buffer.from(await kept(language, text), "base64");
}
