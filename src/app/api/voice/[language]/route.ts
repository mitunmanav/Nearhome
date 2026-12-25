import { spokenQuestion } from "@/features/ask/question";
import { questionVoice } from "@/features/ask/voice";
import { supabaseIsSet } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";

const none = (error: string, status: number) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });

/** "And then?" spoken in one language. It takes nothing but a known language code. */
export async function GET(_request: Request, context: { params: Promise<{ language: string }> }) {
  const { language } = await context.params;
  if (!spokenQuestion(language)) return none("not_found", 404);
  if (!supabaseIsSet || !(await currentUser())) return none("signed_out", 401);

  try {
    const sound = await questionVoice(language);
    if (!sound) return none("not_found", 404);
    return new Response(new Uint8Array(sound), { headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=604800" } });
  } catch (error) {
    console.error(JSON.stringify({ event: "voice_failed", language, reason: String(error).slice(0, 200) }));
    return none("no_voice", 503);
  }
}
