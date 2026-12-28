import { z } from "zod";

import { callerOf, callerShape, fromHelper, note, refuse, reply } from "@/features/phone/helper";
import { serverClient } from "@/lib/supabase/server";

const said = z.object({ call_id: z.uuid(), caller: callerShape, answer: z.string().trim().toLowerCase().pipe(z.enum(["yes", "no", "stop"])) });
const tries = 3;

/** Notes yes, no or stop. Saying the same thing twice changes nothing, so a "stop" isn't lost to one bad moment. */
export async function POST(request: Request) {
  const body = await fromHelper(request, said);
  if (body instanceof Response) return body;

  let code = "no_answer";
  for (let i = 0; i < tries; i++) {
    try {
      const db = await serverClient();
      const { data, error } = await db.rpc("phone_answer", { ...callerOf(body.caller), call: body.call_id, answer: body.answer });
      if (!error) return reply({ ok: data === true });
      code = error.code;
    } catch {
      code = "no_answer";
    }
  }
  note("phone_answer_failed", code);
  return refuse(503);
}
