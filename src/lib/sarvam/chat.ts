import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

const reply = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullish() }) })).min(1) });

/** Asks Sarvam 105B for an answer in a fixed shape, and checks that shape before returning it. */
export async function askForJson<T>(
  request: SarvamRequest,
  question: { name: string; system: string; user: string; shape: z.ZodType<T>; mostTokens?: number },
): Promise<T> {
  const answer = await request("/v2/chat/completions", reply, {
    timeoutMs: 90_000,
    tries: 2,
    body: {
      model: "sarvam-105b",
      reasoning_effort: "low",
      temperature: 0.3,
      max_tokens: question.mostTokens ?? 4096,
      messages: [
        { role: "system", content: question.system },
        { role: "user", content: question.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: question.name, strict: true, schema: z.toJSONSchema(question.shape) },
      },
    },
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(answer.choices[0].message.content ?? "");
  } catch {
    throw new SarvamError("bad_reply", question.name);
  }
  const checked = question.shape.safeParse(parsed);
  if (!checked.success) throw new SarvamError("bad_reply", question.name);
  return checked.data;
}
