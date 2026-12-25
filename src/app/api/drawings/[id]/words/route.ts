import { z } from "zod";

import { tellDrawing } from "@/features/aloud/describe";
import type { AloudReply } from "@/features/aloud/reply";
import { aloudStore } from "@/features/aloud/store";
import { myFamily } from "@/features/family/queries";
import { sarvamClient, SarvamError } from "@/lib/sarvam/client";
import { serverClient } from "@/lib/supabase/server";
import { LimitReached } from "@/lib/usage";

export const maxDuration = 120;

const answer = (reply: AloudReply, status = 200) => Response.json(reply, { status, headers: { "cache-control": "no-store" } });
const failed: AloudReply = { ok: false, problem: "failed" };

/** What can be seen in a drawing, for the grandparent whose story it belongs to. */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await context.params).id).data;
  if (!id) return answer(failed, 404);
  const me = (await myFamily())?.me;
  if (me?.role !== "grandparent") return answer(failed, 403);

  try {
    const db = await serverClient();
    const { data: drawing, error } = await db.from("drawings").select("id, family_id, file_path").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!drawing) return answer(failed, 404);
    return answer({ ok: true, ...(await tellDrawing(aloudStore(db, drawing), sarvamClient(), me.language)) });
  } catch (error) {
    const limit = error instanceof LimitReached ? error.code : null;
    // A short code only. Never what was seen.
    console.warn(JSON.stringify({ event: "drawing_words_failed", code: limit ?? (error instanceof SarvamError ? error.code : "unexpected") }));
    return answer({ ok: false, problem: limit && limit !== "no_consent" ? "enough" : "failed" });
  }
}
