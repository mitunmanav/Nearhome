import { PotEmpty } from "@/features/sample/try";
import type { TryProblem } from "@/features/sample/try-limits";
import { SarvamError } from "@/lib/sarvam/client";
import { serverClient } from "@/lib/supabase/server";
import { z } from "zod";

export const maxDuration = 30;

const statuses: Record<TryProblem, number> = { closed: 503, full: 429, busy: 503, quiet: 422, refused: 400, too_big: 413 };
const headers = { "cache-control": "no-store" };
const answer = (reply: { ok: true; url: string; reference_id: string } | { ok: false; problem: TryProblem }) =>
  Response.json(reply, { status: reply.ok ? 200 : statuses[reply.problem], headers });
const no = (problem: TryProblem) => answer({ ok: false, problem });

const replySchema = z.object({ url: z.string().min(1), reference_id: z.string().min(1) });
const reasons: Record<SarvamError["code"], TryProblem> = {
  no_key: "closed",
  no_credit: "closed",
  busy: "busy",
  timeout: "busy",
  bad_reply: "busy",
  refused: "refused",
};

/**
 * A signed address for the practice call, for the browser's voice agent package.
 * The ids in the address are ignored: only our own settings are used. Only the address and its
 * reference are passed on, and the address is never logged.
 */
export async function GET(request: Request) {
  // Another website must not be able to spend the day's pot on this GET. No header (an older browser) is let through.
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return no("refused");
  const key = process.env.SARVAM_AGENTS_KEY;
  const org = process.env.SARVAM_AGENTS_ORG;
  const workspace = process.env.SARVAM_AGENTS_WORKSPACE;
  const app = process.env.SARVAM_AGENTS_APP;
  if (!key || !org || !workspace || !app) return no("closed");

  try {
    await reserve();
    const link = await practiceUrl({ key, org, workspace, app });
    return Response.json(link, { status: 200, headers });
  } catch (error) {
    if (error instanceof PotEmpty) return no("full");
    if (error instanceof SarvamError) {
      console.warn(JSON.stringify({ event: "visitor_practice_sarvam", code: error.code }));
      return no(reasons[error.code]);
    }
    console.error(JSON.stringify({ event: "visitor_practice_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return no("closed");
  }
}

async function reserve() {
  const db = await serverClient();
  const { error } = await db.rpc("reserve_visitor_practice");
  if (!error) return;
  if (error.message === "limit_visitors" || error.message === "limit_app") throw new PotEmpty(error.message);
  // For example when the database change isn't applied yet.
  console.error(JSON.stringify({ event: "visitor_practice_not_reserved", code: error.code }));
  throw new Error("not reserved");
}

async function practiceUrl({ key, org, workspace, app }: { key: string; org: string; workspace: string; app: string }) {
  let response: Response;
  try {
    response = await fetch(
      `https://apps.sarvam.ai/api/app-runtime/orgs/${encodeURIComponent(org)}/workspaces/${encodeURIComponent(workspace)}/apps/${encodeURIComponent(app)}/url?interaction_type=call`,
      { method: "GET", headers: { "X-API-Key": key }, signal: AbortSignal.timeout(10_000), cache: "no-store" },
    );
  } catch (error) {
    throw new SarvamError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "busy");
  }
  if (!response.ok) {
    if (response.status === 402) throw new SarvamError("no_credit");
    if ([429, 500, 502, 503].includes(response.status)) throw new SarvamError("busy", String(response.status));
    throw new SarvamError("refused", `app-runtime ${response.status}`);
  }
  const parsed = replySchema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success || !safeAddress(parsed.data.url)) throw new SarvamError("bad_reply", "practice");
  return { url: parsed.data.url, reference_id: parsed.data.reference_id };
}

/** Only a secure WebSocket to Sarvam's own host is ever passed on. */
function safeAddress(raw: string) {
  if (!raw.startsWith("wss://")) return false;
  try {
    return new URL(raw).hostname.endsWith(".sarvam.ai");
  } catch {
    return false;
  }
}
