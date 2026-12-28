import { z } from "zod";

import { endCall, fromHelper, refuse, reply, secondsShape } from "@/features/phone/helper";

const ended = z.object({ call_id: z.uuid(), seconds: secondsShape });

/** The helper hung up, or was hung up on. */
export async function POST(request: Request) {
  const body = await fromHelper(request, ended);
  if (body instanceof Response) return body;
  const saved = await endCall(body.call_id, body.seconds, "talked").catch(() => false);
  return saved ? reply({ ok: true }) : refuse(503);
}
