import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/try/route";
import { firstLetters, PotEmpty, tryStory } from "@/features/sample/try";
import { mostBytes, tryReply, tryRequest } from "@/features/sample/try-limits";
import { readUpTo } from "@/lib/read-up-to";
import { sarvamClient } from "@/lib/sarvam/client";

import { webm } from "./sounds";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));

const words = "एक कौआ था। उसे बहुत प्यास लगी थी। फिर पानी ऊपर आ गया।".split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
const plan = {
  title: "The thirsty crow",
  ending_starts_at: 2,
  cards: [{ from: 0, to: 0, key: 0 }, { from: 1, to: 1, key: 1 }],
  words: [
    { word: "कौआ", romanised: "kaua", meaning: "crow" },
    { word: "उसे", romanised: "use", meaning: "to him" },
    { word: "प्यास", romanised: "pyaas", meaning: "thirst" },
  ],
};

/** Stands in for Sarvam. Answers follow the shapes in Sarvam's docs. */
function fakeSarvam({ heard = { transcript: "…", language_code: "hi-IN", words } as Record<string, unknown>, status = {} as Record<string, number> } = {}) {
  const calls: { path: string; body: unknown; headers: Record<string, string> }[] = [];
  const fetcher = (async (input: unknown, init: RequestInit) => {
    const path = String(input).replace("https://api.sarvam.ai", "");
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    calls.push({ path, body, headers: init.headers as Record<string, string> });
    if (status[path]) return new Response("{}", { status: status[path] });
    if (path === "/speech-to-text") return Response.json(heard);
    if (path === "/v2/chat/completions") {
      const asked = body as { response_format?: { json_schema?: { name?: string } }; messages?: { content: string }[] } | undefined;
      if (asked?.response_format?.json_schema?.name === "story_english") {
        const cards = (asked.messages?.[1]?.content ?? "")
          .split("\n\n")
          .flatMap((part) => {
            const [head, ...rest] = part.split("\n");
            const number = head.match(/^Card (\d+)$/)?.[1];
            return number ? [{ original: rest.join("\n"), card: Number(number), english: `EN(${rest.join(" ")})` }] : [];
          });
        return Response.json({ choices: [{ message: { content: JSON.stringify({ cards }) } }] });
      }
      return Response.json({ choices: [{ message: { content: JSON.stringify(plan) } }] });
    }
    if (path === "/translate") return Response.json({ translated_text: `EN(${body.input})` });
    throw new Error(`unexpected call ${path}`);
  }) as typeof fetch;
  return { calls, fetcher, sarvam: sarvamClient("test-key", fetcher) };
}

const visit = (sarvam: ReturnType<typeof sarvamClient>, change: Partial<Parameters<typeof tryStory>[0]> = {}) =>
  tryStory({ sound: webm(20), type: "audio/webm", language: "hi-IN", reserve: async () => {}, sarvam, ...change });

describe("a visitor's story", () => {
  it("goes from recording to cards in one speech call, and holds back the ending", async () => {
    const { sarvam, calls } = fakeSarvam();
    const reply = await visit(sarvam);
    expect(tryReply.parse(reply)).toMatchObject({
      ok: true,
      story: {
        title: "The thirsty crow",
        stopAt: 7.8,
        cards: [{ text_english: "EN(एक कौआ था।)" }, {}],
        words: [
          { word: "कौआ", start_seconds: 1 },
          { word: "उसे", start_seconds: 3 },
          { word: "प्यास", start_seconds: 5 },
        ],
      },
    });

    const form = calls[0].body as FormData;
    expect(calls[0].path).toBe("/speech-to-text");
    // The browser or Node writes this header, because it holds the border between the parts.
    expect(calls[0].headers).toEqual({ "api-subscription-key": "test-key" });
    expect([form.get("model"), form.get("mode"), form.get("language_code"), form.get("timestamp_granularity")]).toEqual(["saaras:v4", "transcribe", "hi-IN", "word"]);
    expect(form.get("file")).toMatchObject({ name: "story.webm", type: "audio/webm" });
  });

  it("asks the database first, and pays nothing when the pot is empty", async () => {
    const { sarvam, calls } = fakeSarvam();
    expect(await visit(sarvam, { reserve: async () => { throw new PotEmpty("limit_visitors"); } })).toEqual({ ok: false, problem: "full" });
    expect(calls).toEqual([]);
  });

  it("pays nothing when the database can't be asked", async () => {
    const { sarvam, calls } = fakeSarvam();
    await expect(visit(sarvam, { reserve: async () => { throw new Error("not reserved"); } })).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  it.each([[402, "closed"], [400, "refused"], [503, "busy"]])("explains error %i, and asks for speech only once", async (code, problem) => {
    const { sarvam, calls } = fakeSarvam({ status: { "/speech-to-text": code } });
    expect(await visit(sarvam)).toEqual({ ok: false, problem });
    expect(calls).toHaveLength(1);
  });

  it.each([
    ["/v2/chat/completions", "hi-IN"],
    ["/translate", "ur-IN"],
  ])("says that the cards were refused, not the recording, after a no from %s", async (path, language) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { sarvam } = fakeSarvam({ status: { [path]: 400 } });
    const reply = await visit(sarvam, { language });
    expect(tryReply.parse(reply)).toEqual({ ok: false, problem: "no_cards" });
    expect(warn.mock.calls.at(-1)).toEqual([JSON.stringify({ event: "visitor_try_sarvam", code: "refused" })]);
    warn.mockRestore();
  });

  it.each([[402, "closed"], [503, "busy"]])("keeps the reason for error %i after the recording was heard", async (code, problem) => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const reply = visit(fakeSarvam({ status: { "/v2/chat/completions": code } }).sarvam);
    await vi.runAllTimersAsync();
    expect(await reply).toEqual({ ok: false, problem });
    warn.mockRestore();
    vi.useRealTimers();
  });

  it("logs a short code when Sarvam is the problem", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await visit(fakeSarvam({ status: { "/speech-to-text": 402 } }).sarvam);
    expect(warn.mock.calls).toEqual([[JSON.stringify({ event: "visitor_try_sarvam", code: "no_credit" })]]);
    warn.mockRestore();
  });

  it("logs numbers only when a visitor's try took more than 15 seconds in all", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const now = vi
      .spyOn(Date, "now")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(9_000)
      .mockReturnValueOnce(18_000)
      .mockReturnValueOnce(18_000)
      .mockReturnValueOnce(33_000)
      .mockReturnValueOnce(33_000);
    await visit(fakeSarvam().sarvam);
    expect(warn.mock.calls).toEqual([[JSON.stringify({ event: "visitor_try_slow", heard_ms: 9_000, cards_ms: 15_000 })]]);
    now.mockRestore();
    warn.mockRestore();
  });

  it("knows silence from text that has no times", async () => {
    expect(await visit(fakeSarvam({ heard: { transcript: " ", words: [] } }).sarvam)).toEqual({ ok: false, problem: "quiet" });
    expect(await visit(fakeSarvam({ heard: { transcript: "एक कौआ" } }).sarvam)).toEqual({ ok: false, problem: "busy" });
  });

  it("translates a sentence once, even in a language that is read through English", async () => {
    const { sarvam, calls } = fakeSarvam();
    expect(await visit(sarvam, { language: "ur-IN" })).toMatchObject({ ok: true });
    // Three sentences to read, two of them on cards, and then the single words picked for the three words.
    const inputs = calls.filter((call) => call.path === "/translate").map((call) => (call.body as { input: string }).input);
    for (const sentence of ["एक कौआ था।", "उसे बहुत प्यास लगी थी।", "फिर पानी ऊपर आ गया।"]) {
      expect(inputs.filter((input) => input === sentence)).toHaveLength(1);
    }
    expect(inputs.length).toBeGreaterThan(3);
  });

  it("never sends more letters to be translated than the database noted", async () => {
    const many = Array.from({ length: 900 }, (_, i) => ({ text: i % 5 === 4 ? "कहानी।" : "कहानी", start: i / 40, end: i / 40 + 0.02 }));
    const { sarvam, calls } = fakeSarvam({ heard: { transcript: "…", words: many } });
    await visit(sarvam, { language: "ur-IN" });
    const letters = calls.filter((call) => call.path === "/translate").map((call) => (call.body as { input: string }).input.length);
    expect(letters.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(600);
  });
});

describe("what may come in", () => {
  it("takes what the browsers record, in a known language", () => {
    for (const type of ["audio/webm", "audio/mp4", "audio/ogg"]) expect(tryRequest.safeParse({ type, language: "ta-IN" }).success).toBe(true);
    for (const wrong of [{ type: "text/html", language: "ta-IN" }, { type: "audio/webm", language: "xx-IN" }, { type: null, language: null }]) expect(tryRequest.safeParse(wrong).success).toBe(false);
  });

  it("stops reading once there is too much", async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array<ArrayBuffer>>({ pull: (to) => { sent += 1000; to.enqueue(new Uint8Array(1000)); } });
    expect(await readUpTo(endless, 5000)).toBeNull();
    expect(sent).toBeLessThan(10_000);
    expect((await readUpTo(new Blob(["12345"]).stream(), 5))?.size).toBe(5);
    expect((await readUpTo(null, 5))?.size).toBe(0);
  });

  it("cuts whole words", () => {
    const three = ["aaa", "bbb", "ccc"].map((text) => ({ text, start: 0, end: 1 }));
    expect(firstLetters(three, 8)).toHaveLength(2);
    expect(firstLetters(three, 100)).toHaveLength(3);
  });
});

describe("the address for visitors", () => {
  const post = (body: BodyInit, type = "audio/webm") => POST(new Request("https://test/api/try?language=hi-IN", { method: "POST", headers: { "content-type": type }, body }));
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  beforeEach(() => {
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
    log.mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("answers with cards after asking the database, and writes nothing down", async () => {
    vi.stubGlobal("fetch", fakeSarvam().fetcher);
    const response = await post(webm(20));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
    expect(rpc.mock.calls).toEqual([["reserve_visit", { product: "try", visitor: null, gate: null }]]);
    expect(log).not.toHaveBeenCalled();
  });

  it.each([["limit_visitors", 429, "full"], ["limit_app", 429, "full"], ["limit_budget", 429, "full"], ["limit_pause", 429, "slow"], ["function not found", 503, "closed"]])("pays nothing after %s", async (message, status, problem) => {
    const { calls, fetcher } = fakeSarvam();
    vi.stubGlobal("fetch", fetcher);
    rpc.mockResolvedValue(message === "function not found" ? { data: null, error: { message, code: "PGRST202" } } : { data: message, error: null });
    const response = await post(webm(20));
    expect([response.status, await response.json()]).toEqual([status, { ok: false, problem }]);
    expect(calls).toEqual([]);
  });

  it("refuses a wrong type, an empty body and too much, before the database is asked", async () => {
    expect((await post("sound", "text/plain")).status).toBe(400);
    expect((await post("")).status).toBe(400);
    expect((await post(new Uint8Array(mostBytes + 1))).status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("is closed without a key, and lets nobody keep the answer", async () => {
    vi.stubEnv("SARVAM_API_KEY", "");
    const response = await post(webm(20));
    expect(rpc).not.toHaveBeenCalled();
    expect([response.status, response.headers.get("cache-control")]).toEqual([503, "no-store"]);
    expect(await response.json()).toEqual({ ok: false, problem: "closed" });
  });

  it("answers 503 when the recording was heard and the cards were refused", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", fakeSarvam({ status: { "/v2/chat/completions": 400 } }).fetcher);
    const response = await post(webm(20));
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "no_cards" }]);
  });

  it("fits a recording of half a minute well under the limit", () => {
    // 256 kbit a second is more than any browser uses for a voice.
    expect((256_000 / 8) * 28).toBeLessThan(mostBytes);
  });

  it("refuses another website before anything is noted", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const response = await POST(new Request("https://test/api/try?language=hi-IN", { method: "POST", headers: { "content-type": "audio/webm", "sec-fetch-site": "cross-site" }, body: "sound" }));
    expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});