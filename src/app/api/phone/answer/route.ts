import { z } from "zod";

import { callerOf, callerShape, fromHelper, note, refuse, reply, waitMs } from "@/features/phone/helper";
import { phoneConnect } from "@/lib/sarvam/phone";
import { serverClient } from "@/lib/supabase/server";

const said = z.object({ call_id: z.uuid(), caller: callerShape, answer: z.string().trim().toLowerCase().pipe(z.enum(["yes", "no", "stop", "recorded", "connect"])) });
const tries = 3;

/**
 * Notes what the caller said, and tells if it counts. Saying the same thing twice changes nothing, so a "stop"
 * isn't lost to one bad moment. Asha asks with "connect" right before she connects, and only {"ok":true} lets her.
 */
export async function POST(request: Request) {
  const body = await fromHelper(request, said);
  if (body instanceof Response) return body;

  const connect = phoneConnect();
  if (connect === "off" && (body.answer === "recorded" || body.answer === "connect")) return reply({ ok: false });
  const { gate, number_key } = callerOf(body.caller);

  let code = "no_answer";
  for (let i = 0; i < tries; i++) {
    try {
      const db = await serverClient();
      const { data, error } = await db.rpc("phone_answer", { gate, number_key, call: body.call_id, answer: body.answer, connect }).abortSignal(AbortSignal.timeout(waitMs));
      if (!error) return reply({ ok: data === true });
      code = error.code;
    } catch {
      code = "no_answer";
    }
  }
  note("phone_answer_failed", code);
  return refuse(503);
}
