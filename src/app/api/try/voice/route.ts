import { checkStory } from "@/features/sample/signed";
import { PotEmpty } from "@/features/sample/try";
import type { TryProblem } from "@/features/sample/try-limits";
import { mostSoundBytes, mostVoiceCards, mostVoiceLetters, visitorStory } from "@/features/sample/visitor-story";
import { supabaseIsSet } from "@/lib/env";
import { readUpTo } from "@/lib/read-up-to";
import { SarvamError, sarvamClient } from "@/lib/sarvam/client";
import { cloneVoice } from "@/lib/sarvam/clone";
import { serverClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const statuses: Record<TryProblem, number> = { closed: 503, full: 429, busy: 503, quiet: 422, refused: 400, too_big: 413 };
const headers = { "cache-control": "no-store" };
type VoiceReply = { ok: true; sounds: { position: number; mp3: string }[] } | { ok: false; problem: TryProblem };
const answer = (reply: VoiceReply) => Response.json(reply, { status: reply.ok ? 200 : statuses[reply.problem], headers });
const no = (problem: TryProblem) => answer({ ok: false, problem });

// A multipart border and the story fit easily beside the largest allowed WAV.
const mostBodyBytes = mostSoundBytes + 100_000;

/** Speaks the English lines of a visitor's own story in their cloned voice, without an account. */
export async function POST(request: Request) {
  // Checked first, so that a missing key doesn't use up the visitors' pot.
  if (!process.env.SARVAM_API_KEY || !supabaseIsSet) return no("closed");
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return no("refused");

  try {
    const bytes = await readUpTo(request.body, mostBodyBytes);
    if (!bytes) return no("too_big");
    if (!bytes.size) return no("refused");
    const form = await new Response(bytes, { headers: { "content-type": type } })
      .formData()
      .catch(() => null);
    if (!form) return no("refused");
    const sound = form.get("sound");
    const raw = form.get("story");
    if (!(sound instanceof Blob) || typeof raw !== "string") return no("refused");
    if (!isWav(sound) || !sound.size) return no("refused");
    if (sound.size > mostSoundBytes) return no("too_big");

    let storyJson: unknown;
    try {
      storyJson = JSON.parse(raw);
    } catch {
      return no("refused");
    }
    const parsed = visitorStory.safeParse(storyJson);
    if (!parsed.success) return no("refused");
    const story = parsed.data;

    const lines = story.cards.flatMap((card, index) => {
      const text = card.text_english?.trim() ? card.text_english : null;
      return text ? [{ position: card.position ?? index + 1, text }] : [];
    });
    if (!lines.length) return no("refused");
    if (lines.length > mostVoiceCards) return no("too_big");
    if (lines.reduce((letters, line) => letters + line.text.length, 0) > mostVoiceLetters) return no("too_big");
    if (!checkStory(story, story.signature)) return no("refused");

    await reserve();
    try {
      const sarvam = sarvamClient();
      const sounds = await Promise.all(lines.map(async ({ position, text }) => ({ position, mp3: await cloneVoice(sarvam, sound, text) })));
      return answer({ ok: true, sounds });
    } catch (error) {
      // One line failing makes the whole answer busy, so the page can ask again.
      console.warn(JSON.stringify({ event: "visitor_voice_sarvam", code: error instanceof SarvamError ? error.code : "unexpected" }));
      return no("busy");
    }
  } catch (error) {
    if (error instanceof PotEmpty) return no("full");
    // Only the kind of error. Its text could hold something that was said.
    console.error(JSON.stringify({ event: "visitor_voice_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return no("closed");
  }
}

async function reserve() {
  const db = await serverClient();
  const { error } = await db.rpc("reserve_visitor_voice");
  if (!error) return;
  if (error.message === "limit_visitors" || error.message === "limit_app") throw new PotEmpty(error.message);
  // For example when the database change isn't applied yet.
  console.error(JSON.stringify({ event: "visitor_voice_not_reserved", code: error.code }));
  throw new Error("not reserved");
}

function isWav(sound: Blob) {
  const plain = sound.type.split(";")[0].trim().toLowerCase();
  if (["audio/wav", "audio/x-wav", "audio/wave"].includes(plain)) return true;
  const named = sound as Blob & { name?: unknown };
  return !plain && typeof named.name === "string" && named.name.toLowerCase().endsWith(".wav");
}
