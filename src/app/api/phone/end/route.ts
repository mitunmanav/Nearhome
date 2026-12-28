import { z } from "zod";

import { fromHelper, note, refuse, reply, secondsShape, waitMs } from "@/features/phone/helper";
import { gateKey } from "@/lib/gate";
import { serverClient } from "@/lib/supabase/server";

const ended = z.object({ call_id: z.uuid(), seconds: secondsShape });

/** The call is over. Its cost is corrected to its real length. A second time changes nothing, so asking again is safe. */
export async function POST(request: Request) {
  const body = await fromHelper(request, ended);
  if (body instanceof Response) return body;
  try {
    const db = await serverClient();
    const { error } = await db.rpc("phone_end", { gate: gateKey(), call: body.call_id, seconds: body.seconds }).abortSignal(AbortSignal.timeout(waitMs));
    if (!error) return reply({ ok: true });
    note("phone_end_failed", error.code);
  } catch {
    note("phone_end_failed", "no_answer");
  }
  return refuse(503);
}
