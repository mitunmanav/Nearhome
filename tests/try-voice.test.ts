import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/try/voice/route";
import { signStory } from "@/features/sample/signed";
import { mostSoundBytes } from "@/features/sample/visitor-story";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));

type Card = { position: number; text_original: string; text_english: string | null };
const cards: Card[] = [
  { position: 1, text_original: "पहला", text_english: "First line" },
  { position: 2, text_original: "दूसरा", text_english: "Second line" },
];

function story(change: Partial<{ language: string; title: string; cards: Card[] }> = {}) {
  const base = {
    language: "hi-IN",
    title: "A story",
    ...change,
    cards: (change.cards ?? cards).map((card) => ({ ...card })),
  };
  return { ...base, signature: signStory(base) };
}

const formFor = (value: unknown, sound: Blob | null = new Blob(["RIFF"], { type: "audio/wav" })) => {
  const form = new FormData();
  if (sound) form.set("sound", sound, "voice.wav");
  if (value !== undefined) form.set("story", typeof value === "string" ? value : JSON.stringify(value));
  return form;
};

const post = (form: FormData) => POST(new Request("https://test/api/try/voice", { method: "POST", body: form }));

const b64 = (text: string) => Buffer.from(text).toString("base64");

function fakeClone(answer: (text: string) => Response | Promise<Response> = (text) => Response.json({ audio_b64: b64(text) })) {
  const calls: { headers: Record<string, string>; form: FormData }[] = [];
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    if (String(input) !== "https://api.sarvam.ai/voices/clone") throw new Error(`unexpected call ${String(input)}`);
    const form = init?.body as FormData;
    calls.push({ headers: Object.fromEntries(new Headers(init?.headers).entries()), form });
    return answer(String(form.get("text")));
  }) as typeof fetch;
  return { calls, fetcher };
}

describe("speaking a visitor's English lines", () => {
  beforeEach(() => {
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("clones every English line, each in the same voice, and answers with base64 MP3s", async () => {
    const fake = fakeClone((text) => Response.json(text === "First line" ? { audio_b64: b64("one") } : { audio: b64("two") }));
    vi.stubGlobal("fetch", fake.fetcher);
    const response = await post(formFor(story()));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      sounds: [
        { position: 1, mp3: b64("one") },
        { position: 2, mp3: b64("two") },
      ],
    });
    expect(rpc.mock.calls).toEqual([["reserve_visit", { product: "voice", visitor: null, gate: null }]]);
    expect(fake.calls).toHaveLength(2);
    for (const call of fake.calls) {
      expect(call.headers).toMatchObject({ "api-subscription-key": "test-key" });
      expect(call.form.get("text")).toMatch(/First line|Second line/);
      expect(call.form.get("language_code")).toBe("en-IN");
      expect(call.form.get("output_audio_codec")).toBe("mp3");
      expect(call.form.get("ref_audio")).toMatchObject({ name: "voice.wav", type: "audio/wav" });
    }
  });

  it("starts all the lines at the same time", async () => {
    let done = 0;
    let bothStarted!: () => void;
    const started = new Promise<void>((resolve) => (bothStarted = resolve));
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const fetcher = (async () => {
      done++;
      if (done === 2) bothStarted();
      await gate;
      return Response.json({ audio_b64: b64("one") });
    }) as typeof fetch;
    vi.stubGlobal("fetch", fetcher);
    const pending = post(formFor(story()));
    await started;
    release();
    expect((await pending).status).toBe(200);
  });

  it("skips cards without English text", async () => {
    const withEmpty = [{ position: 1, text_original: "पहला", text_english: null }, cards[1]];
    const fake = fakeClone();
    vi.stubGlobal("fetch", fake.fetcher);
    const response = await post(formFor(story({ cards: withEmpty })));
    expect(await response.json()).toMatchObject({ ok: true, sounds: [{ position: 2, mp3: b64("Second line") }] });
    expect(fake.calls).toHaveLength(1);
  });

  it.each([["limit_visitors", "full"], ["limit_app", "full"], ["limit_budget", "full"], ["limit_pause", "slow"]])("answers %s after %s, and never calls Sarvam", async (message, problem) => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    rpc.mockResolvedValue({ data: message, error: null });
    const response = await post(formFor(story()));
    expect([response.status, await response.json()]).toEqual([429, { ok: false, problem }]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("answers busy if one line fails, and logs only a short code", async () => {
    const fake = fakeClone((text) => (text === "First line" ? Response.json({ audio_b64: b64("one") }) : new Response("{}", { status: 400 })));
    vi.stubGlobal("fetch", fake.fetcher);
    const response = await post(formFor(story()));
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "busy" }]);
    expect(fake.calls).toHaveLength(2);
    const logged = vi.mocked(console.warn).mock.calls.map(String).join(" ");
    expect(logged).toContain("visitor_voice_sarvam");
    expect(logged).toContain("refused");
    expect(logged).not.toContain("First line");
    expect(logged).not.toContain("test-key");
  });

  it("answers busy when a line is too slow", async () => {
    const fetcher = (async () => {
      const error = new Error("slow");
      error.name = "TimeoutError";
      throw error;
    }) as typeof fetch;
    vi.stubGlobal("fetch", fetcher);
    const response = await post(formFor(story()));
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "busy" }]);
  });

  it("refuses a wrong signature and changed text before the database or Sarvam", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const wrong = { ...story(), signature: "0".repeat(64) };
    expect([(await post(formFor(wrong))).status, rpc.mock.calls.length, fetchSpy.mock.calls.length]).toEqual([400, 0, 0]);

    const changed = story();
    changed.cards[0].text_english = "Something else";
    const response = await post(formFor(changed));
    expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("checks the cards, letters, sound size and sound type before the signature", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const tooMany = story({
      cards: Array.from({ length: 6 }, (_, i) => ({ position: i + 1, text_original: `प${i}`, text_english: `line ${i}` })),
    });
    expect((await post(formFor(tooMany))).status).toBe(413);
    const tooLong = story({ cards: [{ position: 1, text_original: "x", text_english: "a".repeat(601) }] });
    expect((await post(formFor(tooLong))).status).toBe(413);
    expect((await post(formFor(story(), new Blob([new Uint8Array(mostSoundBytes + 1)], { type: "audio/wav" })))).status).toBe(413);
    expect((await post(formFor(story(), new Blob(["sound"], { type: "audio/webm" })))).status).toBe(400);
    expect((await post(formFor("{not json"))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("stops reading a body that is too large before anything else", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const request = new Request("https://test/api/try/voice", {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=x" },
      body: new Uint8Array(800_001),
    });
    const response = await POST(request);
    expect([response.status, await response.json()]).toEqual([413, { ok: false, problem: "too_big" }]);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("is closed without a key, or when the database change is missing", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    rpc.mockResolvedValue({ error: { message: "function not found", code: "PGRST202" } });
    const missing = await post(formFor(story()));
    expect([missing.status, await missing.json()]).toEqual([503, { ok: false, problem: "closed" }]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(vi.mocked(console.error).mock.calls.map(String).join(" ")).toContain("PGRST202");

    const signed = formFor(story());
    vi.stubEnv("SARVAM_API_KEY", "");
    expect((await post(signed)).status).toBe(503);
  });

  it("is closed, and not busy, when Sarvam refuses our key", async () => {
    const fake = fakeClone(() => new Response("{}", { status: 403 }));
    vi.stubGlobal("fetch", fake.fetcher);
    const response = await post(formFor(story()));
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "closed" }]);
  });

  it("refuses another website before anything is noted", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const form = formFor(story());
    const response = await POST(new Request("https://test/api/try/voice", { method: "POST", headers: { "sec-fetch-site": "cross-site" }, body: form }));
    expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});