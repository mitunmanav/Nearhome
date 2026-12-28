import { z } from "zod";

import { callerKey, callerShape, fromHelper, note, reply, waitMs } from "@/features/phone/helper";
import { gateKey } from "@/lib/gate";
import { serverClient } from "@/lib/supabase/server";

const asked = z.object({ caller: callerShape });
const noted = z.object({ mode: z.enum(["demo", "busy"]), call_id: z.uuid() });

/** Somebody rang. Notes the call and its cost first, then tells Asha to play the crow's story or to say that the lines are busy. */
export async function POST(request: Request) {
  const body = await fromHelper(request, asked);
  if (body instanceof Response) return body;
  return reply((await noteCall(callerKey(body.caller))) ?? { mode: "busy", call_id: "" });
}

/** Nothing when the database doesn't answer. Then the lines are busy, because a call that nobody noted must stay short. */
async function noteCall(number_key: string) {
  try {
    const db = await serverClient();
    const { data, error } = await db.rpc("phone_start", { gate: gateKey(), number_key }).abortSignal(AbortSignal.timeout(waitMs));
    if (error) return note("phone_start_failed", error.code);
    const parsed = noted.safeParse(data);
    if (!parsed.success) note("phone_start_failed", "bad_reply");
    return parsed.data;
  } catch {
    return note("phone_start_failed", "no_answer");
  }
}
