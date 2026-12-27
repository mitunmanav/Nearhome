import { spokenQuestion } from "@/features/ask/question";
import { questionVoice } from "@/features/ask/voice";
import { SarvamError } from "@/lib/sarvam/client";

const none = (error: string, status: number) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

/**
 * "And then?" spoken in one language. It takes nothing but a known language code, and needs no
 * session. It says one fixed sentence for each language and is made only once for all, so it
 * costs about a rupee in total.
 */
export async function GET(_request: Request, context: { params: Promise<{ language: string }> }) {
  const { language } = await context.params;
  if (!spokenQuestion(language)) return none("not_found", 404);

  try {
    const sound = await questionVoice(language);
    if (!sound) return none("not_found", 404);
    return new Response(new Uint8Array(sound), { headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=604800" } });
  } catch (error) {
    console.error(JSON.stringify({ event: "voice_failed", language, reason: error instanceof SarvamError ? error.code : error instanceof Error ? error.name : "unknown" }));
    // A copy of Nearhome without a Sarvam key has no voice here. Nothing failed, and the screen shows the words.
    if (!process.env.SARVAM_API_KEY) return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    return none("no_voice", 503);
  }
}
