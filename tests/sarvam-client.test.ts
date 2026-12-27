import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { thrifty } from "@/features/sample/try";
import { askAgent } from "@/lib/sarvam/agent";
import { askForJson } from "@/lib/sarvam/chat";
import { sarvamClient, SarvamError } from "@/lib/sarvam/client";
import { decide } from "@/lib/sarvam/decide";
import { startPageJob } from "@/lib/sarvam/document";
import { startSpeechJob } from "@/lib/sarvam/speech";
import { translate } from "@/lib/sarvam/translate";

const timeout = () => Object.assign(new Error("late"), { name: "TimeoutError" });
const cut = () => new TypeError("fetch failed", { cause: Object.assign(new Error("cut"), { code: "ECONNRESET" }) });
const closed = () => new TypeError("fetch failed", { cause: Object.assign(new Error("closed"), { code: "ECONNREFUSED" }) });

/** Answers in order, the last one again and again, and counts the calls. */
function pretend(...answers: (() => Response | Error)[]) {
  const calls: { path: string; headers: Headers }[] = [];
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    calls.push({ path: String(input).replace("https://api.sarvam.ai", ""), headers: new Headers(init?.headers) });
    const answer = answers[Math.min(calls.length, answers.length) - 1]();
    if (answer instanceof Error) throw answer;
    return answer;
  }) as typeof fetch;
  return { calls, request: sarvamClient("secret-key", fetcher) };
}

const audio = { data: new Blob(["sound"]), fileName: "recording.webm", type: "audio/webm", language: "hi-IN", names: [] };
const yesNo = { ask: "?", yes: "yes", no: "no" };

describe("asking Sarvam", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  beforeEach(() => {
    log.mockClear();
    // Nobody has to wait for the pauses between two tries.
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((go: () => void) => queueMicrotask(go)) as typeof setTimeout);
  });
  afterEach(() => {
    vi.mocked(setTimeout).mockRestore();
    vi.unstubAllGlobals();
  });

  it.each([401, 403])("takes %i for a problem with our key, names it in the log and never shows the key", async (status) => {
    const { request } = pretend(() => new Response("{}", { status }));
    await expect(translate(request, "नमस्ते", "hi-IN", "en-IN")).rejects.toMatchObject({ code: "no_key" });
    expect(log).toHaveBeenCalledWith(JSON.stringify({ event: "sarvam_key_refused", code: String(status) }));
    expect(log.mock.calls.flat().join(" ")).not.toContain("secret-key");

    const agent = (async () => new Response("{}", { status })) as typeof fetch;
    await expect(askAgent("agent", "?", { key: "secret-key", fetcher: agent })).rejects.toMatchObject({ code: "no_key" });
  });

  it.each([
    [400, "refused"],
    [402, "no_credit"],
    [422, "refused"],
    [408, "timeout"],
    [504, "timeout"],
    [520, "busy"],
  ])("explains %i as %s", async (status, code) => {
    const { request } = pretend(() => new Response("{}", { status }));
    await expect(translate(request, "नमस्ते", "hi-IN", "en-IN")).rejects.toMatchObject({ code });
  });

  /** Every paid call that may be tried more than once. */
  const paid = {
    translate: (request: ReturnType<typeof sarvamClient>) => translate(request, "नमस्ते", "hi-IN", "en-IN"),
    "a visitor's translate": (request: ReturnType<typeof sarvamClient>) => translate(thrifty(request), "नमस्ते", "hi-IN", "en-IN"),
    "105B": (request: ReturnType<typeof sarvamClient>) => askForJson(request, { name: "x", system: "", user: "", shape: z.object({ a: z.string() }) }),
    Prism: (request: ReturnType<typeof sarvamClient>) => decide(request, { story: "x" }, { ending: yesNo }),
  };

  it.each(Object.entries(paid))("asks %s once when the answer comes too late or gets lost", async (_name, ask) => {
    for (const [lost, code] of [[timeout, "timeout"], [cut, "busy"]] as const) {
      const { calls, request } = pretend(lost);
      await expect(ask(request)).rejects.toMatchObject({ code });
      expect(calls).toHaveLength(1);
    }
  });

  it.each(Object.entries(paid))("asks %s again when it never got through, or Sarvam said to come back", async (_name, ask) => {
    for (const answer of [closed, () => new Response("{}", { status: 503 })]) {
      const { calls, request } = pretend(answer);
      await expect(ask(request)).rejects.toMatchObject({ code: "busy" });
      expect(calls.length).toBeGreaterThan(1);
    }
  });

  it("sends a recipe again after a lost answer only with the key that brings the same job back", async () => {
    const { calls, request } = pretend(timeout, () => Response.json({ job_id: "j1" }));
    expect(await startPageJob(request, { data: new Blob(["photo"]), fileName: "recipe.jpg", language: "hi-IN" })).toBe("j1");
    expect(calls).toHaveLength(2);
    expect(calls[0].headers.get("idempotency-key")).toBeTruthy();
    expect(calls[1].headers.get("idempotency-key")).toBe(calls[0].headers.get("idempotency-key"));
  });

  describe("the start of a speech job", () => {
    const run = async (state: string, starts: (() => Response | Error)[]) => {
      let started = 0;
      vi.stubGlobal("fetch", (async () => new Response(null, { status: 201 })) as typeof fetch);
      const request = sarvamClient("key", (async (input: unknown) => {
        const path = String(input);
        if (path.endsWith("/upload-files")) return Response.json({ upload_urls: { "recording.webm": { file_url: "https://files.test/in" } } });
        if (path.endsWith("/status")) return Response.json({ job_state: state });
        if (!path.endsWith("/start")) return Response.json({ job_id: "j1" });
        const answer = starts[Math.min(started++, starts.length - 1)]();
        if (answer instanceof Error) throw answer;
        return answer;
      }) as typeof fetch);
      const job = await startSpeechJob(request, audio).catch((error: SarvamError) => error.code);
      return { job, started };
    };
    const ok = () => Response.json({});

    it("isn't repeated when the job runs although the answer got lost", async () => {
      expect(await run("Running", [timeout, ok])).toEqual({ job: "j1", started: 1 });
      expect(await run("Pending", [cut, ok])).toEqual({ job: "j1", started: 1 });
    });

    it("is repeated once when the job still waits for it", async () => {
      expect(await run("Accepted", [timeout, ok])).toEqual({ job: "j1", started: 2 });
      expect(await run("Accepted", [timeout])).toEqual({ job: "timeout", started: 2 });
    });

    it("stops at a refusal", async () => {
      expect(await run("Accepted", [() => new Response("{}", { status: 400 })])).toEqual({ job: "refused", started: 1 });
    });
  });
});
