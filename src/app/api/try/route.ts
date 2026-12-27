import { reserveVisit } from "@/features/sample/reserve";
import { signStory } from "@/features/sample/signed";
import { tryStory } from "@/features/sample/try";
import { mostBytes, tryRequest, type StoryProblem, type TryReply } from "@/features/sample/try-limits";
import { supabaseIsSet } from "@/lib/env";
import { readUpTo } from "@/lib/read-up-to";
import { sarvamClient } from "@/lib/sarvam/client";

export const maxDuration = 200;

const statuses: Record<StoryProblem, number> = { closed: 503, full: 429, slow: 429, busy: 503, quiet: 422, refused: 400, too_big: 413, no_cards: 503 };
const answer = (reply: TryReply) => Response.json(reply, { status: reply.ok ? 200 : statuses[reply.problem], headers: { "cache-control": "no-store" } });
const no = (problem: StoryProblem) => answer({ ok: false, problem });

/** A visitor's short story to cards, without an account. The recording is the body. Nothing is kept. */
export async function POST(request: Request) {
  const startedAt = Date.now();
  // Another website must not be able to spend the visitors' pot. No header (an older browser) is let through.
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return no("refused");
  // Checked first, so that a missing key doesn't use up the visitors' pot.
  if (!process.env.SARVAM_API_KEY || !supabaseIsSet) return no("closed");
  const asked = tryRequest.safeParse({ language: new URL(request.url).searchParams.get("language"), type: request.headers.get("content-type") });
  if (!asked.success) return no("refused");

  try {
    const bytes = await readUpTo(request.body, mostBytes);
    if (!bytes) return no("too_big");
    if (!bytes.size) return no("refused");
    const { language, type } = asked.data;
    const reply = await tryStory({ sound: new Blob([bytes], { type }), type, language, reserve: () => reserveVisit("try", request), sarvam: sarvamClient(), startedAt });
    if (!reply.ok) return answer(reply);
    const signature = signStory({ language, title: reply.story.title, cards: reply.story.cards });
    return answer({ ...reply, signature });
  } catch (error) {
    // Only the kind of error. Its text could hold something that was said.
    console.error(JSON.stringify({ event: "visitor_try_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return no("closed");
  }
}
