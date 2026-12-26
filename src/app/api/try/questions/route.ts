import { checkStory } from "@/features/sample/signed";
import { PotEmpty } from "@/features/sample/try";
import type { TryProblem } from "@/features/sample/try-limits";
import { mostQuestionBytes, plannerAnswer, visitorStory } from "@/features/sample/visitor-story";
import { supabaseIsSet } from "@/lib/env";
import { readUpTo } from "@/lib/read-up-to";
import { askAgent } from "@/lib/sarvam/agent";
import { SarvamError } from "@/lib/sarvam/client";
import { serverClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const statuses: Record<TryProblem, number> = { closed: 503, full: 429, busy: 503, quiet: 422, refused: 400, too_big: 413 };
const answer = (reply: { ok: true; opening: string; questions: { text: string; romanised: string; english: string }[] } | { ok: false; problem: TryProblem }) =>
  Response.json(reply, { status: reply.ok ? 200 : statuses[reply.problem], headers: { "cache-control": "no-store" } });
const no = (problem: TryProblem) => answer({ ok: false, problem });

const reasons: Record<SarvamError["code"], TryProblem> = {
  no_key: "closed",
  no_credit: "closed",
  busy: "busy",
  timeout: "busy",
  bad_reply: "busy",
  refused: "refused",
};

/** Three questions a child can ask about a visitor's own story, from a Managed Agent. */
export async function POST(request: Request) {
  // Missing settings mean closed before anything is noted.
  const key = process.env.SARVAM_API_KEY;
  const agentId = process.env.SARVAM_PLANNER_AGENT;
  if (!key || !agentId || !supabaseIsSet) return no("closed");
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return no("refused");

  try {
    const bytes = await readUpTo(request.body, mostQuestionBytes);
    if (!bytes) return no("too_big");
    if (!bytes.size) return no("refused");

    let body: unknown;
    try {
      body = JSON.parse(await bytes.text());
    } catch {
      return no("refused");
    }
    const raw = isRecord(body) && "story" in body ? body.story : body;
    const parsed = visitorStory.safeParse(raw);
    if (!parsed.success) return no("refused");
    const story = parsed.data;
    if (!checkStory(story, story.signature)) return no("refused");

    await reserve();
    try {
      // Only what the agent needs: the language, the title and each card's two texts. Never the signature.
      const brief = {
        language: story.language,
        title: story.title,
        cards: story.cards.map((card) => ({ text_original: card.text_original, text_english: card.text_english })),
      };
      const reply = await askAgent(agentId, JSON.stringify(brief), { key });
      let value: unknown;
      try {
        value = JSON.parse(reply);
      } catch {
        throw new SarvamError("bad_reply", "planner");
      }
      const checked = plannerAnswer.safeParse(value);
      if (!checked.success) throw new SarvamError("bad_reply", "planner");
      return answer({ ok: true, ...checked.data });
    } catch (error) {
      if (!(error instanceof SarvamError)) throw error;
      console.warn(JSON.stringify({ event: "visitor_questions_sarvam", code: error.code }));
      return no(reasons[error.code]);
    }
  } catch (error) {
    if (error instanceof PotEmpty) return no("full");
    // Only the kind of error. Its text could hold something that was said.
    console.error(JSON.stringify({ event: "visitor_questions_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return no("closed");
  }
}

async function reserve() {
  const db = await serverClient();
  const { error } = await db.rpc("reserve_visitor_questions");
  if (!error) return;
  if (error.message === "limit_visitors" || error.message === "limit_app") throw new PotEmpty(error.message);
  // For example when the database change isn't applied yet.
  console.error(JSON.stringify({ event: "visitor_questions_not_reserved", code: error.code }));
  throw new Error("not reserved");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
