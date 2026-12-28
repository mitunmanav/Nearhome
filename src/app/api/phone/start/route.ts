import { z } from "zod";

import { callerOf, callerShape, callShape, fromHelper, note, reply, waitMs } from "@/features/phone/helper";
import { phoneConnect, phoneLanguage, tidyName, tidyTitle } from "@/lib/sarvam/phone";
import { serverClient } from "@/lib/supabase/server";

const asked = z.object({ caller: callerShape, call_id: callShape });
const words = z.object({
  mode: z.enum(["agree", "question", "hello", "demo", "busy"]),
  call_id: z.uuid(),
  child: z.string(),
  teller: z.string(),
  language: z.string(),
  story: z.string(),
  /** "ask" when only the grandparent's yes to recorded calls is missing. The number comes with "ready" alone. */
  connect: z.enum(["", "ask", "ready"]),
  connect_to: z.string().regex(/^(\+91[1-9]\d{9})?$/),
});

/** The first of the helper's three tools: who is on the line, and what is there to say. */
export async function POST(request: Request) {
  const body = await fromHelper(request, asked);
  if (body instanceof Response) return body;

  const found = await wordsFor(body);
  return reply({
    mode: found?.mode ?? "busy",
    call_id: found?.call_id ?? "",
    child: tidyName(found?.child ?? "Meera", "the child"),
    teller: tidyName(found?.teller ?? "Nani", "the grandparent"),
    story: tidyTitle(found?.story ?? "The thirsty crow"),
    language_name: phoneLanguage(found?.language ?? "hi-IN"),
    // The one answer that may hold a number. Without the setting she hears nothing about connecting.
    ...(phoneConnect() !== "off" && { connect: found?.connect ?? "", connect_to: found?.connect === "ready" ? found.connect_to : "" }),
  });
}

/** Nothing when the database doesn't answer. Then the lines are "busy", because a call that nobody noted must stay short. */
async function wordsFor({ caller, call_id }: z.infer<typeof asked>) {
  try {
    const db = await serverClient();
    const { data, error } = await db.rpc("phone_start", { ...callerOf(caller), call: call_id ?? null, connect: phoneConnect() }).abortSignal(AbortSignal.timeout(waitMs));
    if (error) return note("phone_start_failed", error.code);
    const parsed = words.safeParse(data);
    if (!parsed.success) note("phone_start_failed", "bad_reply");
    return parsed.data;
  } catch {
    return note("phone_start_failed", "no_answer");
  }
}
