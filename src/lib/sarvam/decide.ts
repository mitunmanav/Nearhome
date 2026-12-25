import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

/** A yes or no question, with a line for when each answer fits. */
export type YesNo = { ask: string; yes: string; no: string };

const chance = z.object({ type: z.literal("noul"), noul: z.number().min(0).max(1) });
const reply = z.object({ answers: z.record(z.string(), chance) });

/**
 * Sarvam Prism: how likely a yes is, from 0 to 1, for each question about one input.
 * It writes no text, so nothing of the input can come back in an answer.
 */
export async function decide<Name extends string>(request: SarvamRequest, state: Record<string, string>, questions: Record<Name, YesNo>): Promise<Record<Name, number>> {
  const names = Object.keys(questions) as Name[];
  const { answers } = await request("/v2/systemone", reply, {
    timeoutMs: 25_000,
    tries: 2,
    body: {
      model: "sarvam-prism",
      state,
      questions: Object.fromEntries(
        names.map((name) => [name, { type: "noul", instructions: questions[name].ask, criteria: { true: questions[name].yes, false: questions[name].no } }]),
      ),
    },
  });
  if (names.some((name) => !answers[name])) throw new SarvamError("bad_reply", "decision");
  return Object.fromEntries(names.map((name) => [name, answers[name].noul])) as Record<Name, number>;
}
