import { reserveVisit } from "@/features/sample/reserve";
import { checkStory } from "@/features/sample/signed";
import { aboutTeller, tellerName, withTheirName } from "@/features/sample/teller-name";
import { PotEmpty, TooSoon } from "@/features/sample/try";
import type { TryProblem } from "@/features/sample/try-limits";
import { mostQuestionBytes, plannerAnswer, visitorStory } from "@/features/sample/visitor-story";
import { supabaseIsSet } from "@/lib/env";
import { readUpTo } from "@/lib/read-up-to";
import { askAgent } from "@/lib/sarvam/agent";
import { SarvamError } from "@/lib/sarvam/client";

export const maxDuration = 60;

const statuses: Record<TryProblem, number> = { closed: 503, full: 429, slow: 429, busy: 503, quiet: 422, refused: 400, too_big: 413 };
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
  // Another website must not be able to spend the visitors' pot. No header (an older browser) is let through.
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return no("refused");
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
    // The visitor typed the name, so it isn't in our signature and is checked by itself.
    const named = tellerName.optional().safeParse(isRecord(body) ? body.teller : undefined);
    if (!named.success) return no("refused");
    const teller = named.data;

    await reserveVisit("questions", request);
    try {
      // Only what the agent needs: who told it, the language, the title and each card's two texts. Never the signature.
      const brief = {
        language: story.language,
        title: story.title,
        cards: story.cards.map((card) => ({ text_original: card.text_original, text_english: card.text_english })),
      };
      const reply = await askAgent(agentId, `${aboutTeller(teller)}\n${JSON.stringify(brief)}`, { key });
      let value: unknown;
      try {
        value = JSON.parse(reply);
      } catch {
        throw new SarvamError("bad_reply", "planner");
      }
      const checked = plannerAnswer.safeParse(value);
      if (!checked.success) throw new SarvamError("bad_reply", "planner");
      const questions = withTheirName(checked.data.questions, teller, story.language);
      if (questions.length < 3) throw new SarvamError("bad_reply", "planner");
      return answer({ ok: true, ...checked.data, questions });
    } catch (error) {
      if (!(error instanceof SarvamError)) throw error;
      console.warn(JSON.stringify({ event: "visitor_questions_sarvam", code: error.code }));
      return no(reasons[error.code]);
    }
  } catch (error) {
    if (error instanceof PotEmpty) return no("full");
    if (error instanceof TooSoon) return no("slow");
    // Only the kind of error. Its text could hold something that was said.
    console.error(JSON.stringify({ event: "visitor_questions_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return no("closed");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
