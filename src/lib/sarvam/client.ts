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

/**
 * What a bad answer means. 401 and 403 are about our key, never about what somebody sent, so the
 * log names the problem and the visitor hears that this isn't open.
 */
export function failed(status: number, about: string): SarvamError {
  if (status === 401 || status === 403) {
    console.error(JSON.stringify({ event: "sarvam_key_refused", code: String(status) }));
    return new SarvamError("no_key", `${about} ${status}`);
  }
  if (status === 402) return new SarvamError("no_credit");
  if (status === 408 || status === 504) return new SarvamError("timeout", String(status));
  if (status === 429 || status >= 500) return new SarvamError("busy", String(status));
  return new SarvamError("refused", `${about} ${status}`);
}

/**
 * A `FormData` body goes out as a form, with its files. Anything else goes as JSON.
 * `free` says that sending the same request twice costs nothing.
 */
type Options = { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number; tries?: number; headers?: Record<string, string>; free?: boolean };

/** The connection never opened, so nothing can have arrived. */
const neverSent = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);
const neverLeft = (error: unknown) => {
  const code = error instanceof Error && error.cause instanceof Object && "code" in error.cause ? error.cause.code : undefined;
  return typeof code === "string" && neverSent.has(code);
};

export type SarvamRequest = <T>(path: string, reply: z.ZodType<T>, options?: Options) => Promise<T>;

export function sarvamClient(key = process.env.SARVAM_API_KEY, fetcher: typeof fetch = fetch): SarvamRequest {
  return async function request(path, reply, { method = "POST", body, timeoutMs = 20_000, tries = 3, headers = {}, free = method === "GET" } = {}) {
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
        // A lost answer doesn't mean a lost request. What may already have worked, and cost money, isn't sent again.
        if (attempt < tries && (free || neverLeft(error))) {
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
      if (retryable.has(response.status) && attempt < tries) {
        await pause(attempt, Number(response.headers.get("retry-after")));
        continue;
      }
      throw failed(response.status, path);
    }
  };
}

function pause(attempt: number, askedSeconds = 0) {
  const seconds = Math.min(askedSeconds || 2 ** (attempt - 1), 10);
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}
