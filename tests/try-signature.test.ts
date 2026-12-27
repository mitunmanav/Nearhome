import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/try/route";
import { checkStory } from "@/features/sample/signed";
import { tryReply } from "@/features/sample/try-limits";
import { sarvamClient } from "@/lib/sarvam/client";

import { webm } from "./sounds";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));

const words = "एक कौआ था। उसे प्यास लगी थी।".split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
const plan = {
  title: "The thirsty crow",
  ending_starts_at: 2,
  cards: [{ from: 0, to: 0, key: 0 }, { from: 1, to: 1, key: 1 }],
  words: [{ word: "कौआ", romanised: "kaua", meaning: "crow" }],
};

function fakeSarvam() {
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    const path = String(input).replace("https://api.sarvam.ai", "");
    if (path === "/speech-to-text") return Response.json({ transcript: "…", language_code: "hi-IN", words });
    if (path === "/v2/chat/completions") return Response.json({ choices: [{ message: { content: JSON.stringify(plan) } }] });
    if (path === "/translate") {
      const body = JSON.parse(String(init?.body)) as { input: string };
      return Response.json({ translated_text: `EN(${body.input})` });
    }
    throw new Error(`unexpected call ${path}`);
  }) as typeof fetch;
  return { fetcher, sarvam: sarvamClient("test-key", fetcher) };
}

describe("the signature on a visitor's story", () => {
  beforeEach(() => {
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is added next to the story by the visitor's address", async () => {
    vi.stubGlobal("fetch", fakeSarvam().fetcher);
    const response = await POST(new Request("https://test/api/try?language=hi-IN", { method: "POST", headers: { "content-type": "audio/webm" }, body: webm(20) }));
    expect(response.status).toBe(200);
    const reply = tryReply.parse(await response.json());
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    expect(reply.signature).toMatch(/^[0-9a-f]{64}$/);
    expect(checkStory({ language: "hi-IN", title: reply.story.title, cards: reply.story.cards }, reply.signature)).toBe(true);
    expect(checkStory({ language: "hi-IN", title: reply.story.title, cards: [{ ...reply.story.cards[0], text_english: "Other" }] as typeof reply.story.cards }, reply.signature)).toBe(false);
  });

  it("still reads a story kept before signatures were added", () => {
    const old = {
      ok: true as const,
      story: {
        title: "Old",
        stopAt: 1,
        cards: [{ position: 1, text_original: "x", text_english: "y", start_seconds: 0, end_seconds: 1 }],
        words: [],
      },
    };
    expect(tryReply.parse(old)).toMatchObject({ ok: true });
  });
});
