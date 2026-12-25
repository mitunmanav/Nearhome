import type { z } from "zod";

const baseUrl = "https://api.sarvam.ai";
const retryable = new Set([429, 500, 502, 503]);

/** code is safe to store and to show: it never holds a key or a person's words. */
export class SarvamError extends Error {
  constructor(
    readonly code: "no_key" | "no_credit" | "busy" | "timeout" | "refused" | "bad_reply",
    detail?: string,
  ) {
    super(`Sarvam ${code}${detail ? `: ${detail}` : ""}`);
    this.name = "SarvamError";
  }
}

/** A `FormData` body goes out as a form, with its files. Anything else goes as JSON. */
type Options = { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number; tries?: number; headers?: Record<string, string> };

export type SarvamRequest = <T>(path: string, reply: z.ZodType<T>, options?: Options) => Promise<T>;

export function sarvamClient(key = process.env.SARVAM_API_KEY, fetcher: typeof fetch = fetch): SarvamRequest {
  return async function request(path, reply, { method = "POST", body, timeoutMs = 20_000, tries = 3, headers = {} } = {}) {
    if (!key) throw new SarvamError("no_key");
    const isForm = body instanceof FormData;

    for (let attempt = 1; ; attempt++) {
      let response: Response;
      try {
        response = await fetcher(`${baseUrl}${path}`, {
          method,
          headers: { ...headers, "api-subscription-key": key, ...(body === undefined || isForm ? {} : { "Content-Type": "application/json" }) },
          body: body === undefined || isForm ? body : JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
        });
      } catch (error) {
        if (attempt < tries) {
          await pause(attempt);
          continue;
        }
        throw new SarvamError(error instanceof Error && error.name === "TimeoutError" ? "timeout" : "busy");
      }

      if (response.ok) {
        const parsed = reply.safeParse(await response.json().catch(() => undefined));
        if (!parsed.success) throw new SarvamError("bad_reply", path);
        return parsed.data;
      }
      if (response.status === 402) throw new SarvamError("no_credit");
      if (retryable.has(response.status) && attempt < tries) {
        await pause(attempt, Number(response.headers.get("retry-after")));
        continue;
      }
      if (retryable.has(response.status)) throw new SarvamError("busy", String(response.status));
      throw new SarvamError("refused", `${path} ${response.status}`);
    }
  };
}

function pause(attempt: number, askedSeconds = 0) {
  const seconds = Math.min(askedSeconds || 2 ** (attempt - 1), 10);
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}
