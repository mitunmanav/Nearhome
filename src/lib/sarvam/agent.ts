import { z } from "zod";

import { failed, SarvamError } from "./client";

const baseUrl = "https://chat.sarvamclaw.sarvam.ai";

const session = z.object({ id: z.string().min(1) });
const sent = z.object({ responseId: z.string().min(1) });
const state = z.object({ status: z.string() });
const part = z.object({ type: z.string(), text: z.string().optional() });
const turn = z.object({
  output: z.array(z.object({ parts: z.array(part).optional() })).optional(),
  structuredOutput: z.unknown().optional(),
  structured_output: z.unknown().optional(),
});

export type AgentOptions = {
  key?: string;
  fetcher?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
  everyMs?: number;
  budgetMs?: number;
};

/**
 * Asks one Managed Agent one question, through a session of its own.
 * Polls the turn every second for at most 30 seconds, reads the answer, and always deletes the
 * session, also after an error. A failed delete changes nothing else.
 */
export async function askAgent(agentId: string, question: string, options: AgentOptions = {}): Promise<string> {
  const { key = process.env.SARVAM_API_KEY, fetcher = fetch, now = Date.now, sleep = wait, everyMs = 1000, budgetMs = 30_000 } = options;
  if (!key) throw new SarvamError("no_key");

  const headers = () => ({
    Authorization: `Bearer ${key}`,
    "X-Panja-Origin": "managed_agents",
    "Content-Type": "application/json",
  });

  const request = async <T>(path: string, shape: z.ZodType<T>, options: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> => {
    let response: Response;
    try {
      response = await fetcher(`${baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers: headers(),
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new SarvamError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "busy");
    }
    if (!response.ok) throw failed(response.status, "managed_agents");
    const parsed = shape.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) throw new SarvamError("bad_reply", "managed_agents");
    return parsed.data;
  };

  /** Reads what is already paid. A lost or busy answer is asked for again, up to three times and only inside the budget. */
  let askedAt = 0;
  const read = async <T>(path: string, shape: z.ZodType<T>): Promise<T> => {
    for (let time = 1; ; time++) {
      try {
        return await request(path, shape, { timeoutMs: 8_000 });
      } catch (error) {
        if (time === 3 || now() - askedAt >= budgetMs || !(error instanceof SarvamError) || (error.code !== "busy" && error.code !== "timeout")) throw error;
        await sleep(everyMs);
      }
    }
  };

  const remove = async (sessionId: string) => {
    try {
      const response = await fetcher(`${baseUrl}/v1/conversations/${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
        headers: headers(),
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
      if (!response.ok) console.warn(JSON.stringify({ event: "managed_agent_delete_failed", code: String(response.status) }));
    } catch {
      console.warn(JSON.stringify({ event: "managed_agent_delete_failed", code: "network" }));
    }
  };

  const { id: sessionId } = await request("/v1/conversations", session, { method: "POST", body: { agentId } });
  try {
    const { responseId } = await request("/v1/responses", sent, {
      method: "POST",
      body: {
        id: sessionId,
        stream: false,
        message: { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: question }] },
      },
    });

    askedAt = now();
    let waited = 0;
    for (;;) {
      if (waited >= budgetMs || now() - askedAt >= budgetMs) throw new SarvamError("timeout", "managed_agents");
      const { status } = await read(`/v1/conversations/${encodeURIComponent(sessionId)}/responses/${encodeURIComponent(responseId)}/status`, state);
      if (status === "completed") break;
      if (status !== "in_progress") throw new SarvamError("bad_reply", "managed_agents");
      if (waited + everyMs > budgetMs) throw new SarvamError("timeout", "managed_agents");
      await sleep(everyMs);
      waited += everyMs;
    }

    const answer = await read(`/v1/conversations/${encodeURIComponent(sessionId)}/responses/${encodeURIComponent(responseId)}`, turn);
    const structured = answer.structuredOutput ?? answer.structured_output;
    if (structured !== undefined && structured !== null) return typeof structured === "string" ? structured : JSON.stringify(structured);
    const text = (answer.output ?? [])
      .flatMap((message) => message.parts ?? [])
      .filter((one) => one.type === "text" && typeof one.text === "string")
      .map((one) => one.text)
      .join("");
    if (!text) throw new SarvamError("bad_reply", "managed_agents");
    return text;
  } finally {
    await remove(sessionId);
  }
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
