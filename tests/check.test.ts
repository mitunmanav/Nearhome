import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/stories/[id]/check/route";
import { guessStory, splitAtStop } from "@/features/story/check";
import { sarvamClient } from "@/lib/sarvam/client";

const { state } = vi.hoisted(() => ({
  state: { user: { id: "u" } as object | null, rows: {} as Record<string, unknown>, saved: [] as unknown[], rpc: (async () => ({ error: null })) as (...args: unknown[]) => Promise<{ error: { message: string } | null }> },
}));
vi.mock("@/lib/supabase/server", () => ({
  currentUser: async () => state.user,
  serverClient: async () => ({
    rpc: (...args: unknown[]) => state.rpc(...args),
    from: (table: string) => {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: state.rows[table] ?? null }), upsert: async (row: unknown) => (state.saved.push(row), { error: null }) };
      return query;
    },
  }),
}));

const words = ["एक", "कौआ", "था।", "पानी", "मिला।"].map((text, i) => ({ text, start: i, end: i + 0.8 }));
const id = "7f0c8a53-6c1e-4a9b-9d55-0e1c5a3b2d10";
const answers = (ending: number, suit: number) => ({ answers: { ending: { type: "noul", noul: ending }, suit: { type: "noul", noul: suit } } });
const ask = (story = id) => POST(new Request("https://x.test", { method: "POST" }), { params: Promise.resolve({ id: story }) });

/** Every request to Sarvam goes through here. */
let sent: { url: string; body: Record<string, unknown> }[] = [];
let reply: () => Response = () => Response.json(answers(0.9, 0.1));
const fetcher = (async (url: string, init: RequestInit) => {
  sent.push({ url, body: JSON.parse(String(init.body)) });
  return reply();
}) as unknown as typeof fetch;

beforeEach(() => {
  sent = [];
  reply = () => Response.json(answers(0.9, 0.1));
  state.user = { id: "u" };
  state.saved = [];
  state.rpc = async () => ({ error: null });
  state.rows = { stories: { family_id: "f", language: "hi-IN", stop_at_seconds: 2.9 }, story_transcripts: { words } };
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("a guess about a story", () => {
  it("knows the bedtime part from the part kept for the call", () => {
    expect(splitAtStop(words, 2.9)).toEqual({ bedtime: "एक कौआ था।", later: "पानी मिला।" });
  });

  it("asks Prism two yes or no questions, and answers with two yes or no", async () => {
    expect(await guessStory(sarvamClient("k", fetcher), words, 2.9)).toEqual({ endingTold: true, mayNotSuit: false });
    expect(sent[0].url).toBe("https://api.sarvam.ai/v2/systemone");
    expect(sent[0].body).toMatchObject({ model: "sarvam-prism", state: { bedtime: "एक कौआ था।" }, questions: { ending: { type: "noul" }, suit: { type: "noul" } } });
  });

  it.each([{}, { answers: {} }, answers(7, 0), { answers: { ending: { type: "noul", noul: 0.2 } } }])("doesn't take a strange answer for a clean story", async (strange) => {
    reply = () => Response.json(strange);
    await expect(guessStory(sarvamClient("k", fetcher), words, 2.9)).rejects.toMatchObject({ code: "bad_reply" });
  });
});

describe("the parent's page asks for a check", () => {
  it("saves only the two answers and the stop point", async () => {
    expect(await (await ask()).json()).toEqual({ checked: true });
    expect(state.saved).toEqual([{ story_id: id, family_id: "f", stop_at_seconds: 2.9, ending_told: true, may_not_suit: false }]);
  });

  it("pays once for the same stop point, and again after it moved", async () => {
    state.rows.story_checks = { stop_at_seconds: 2.9 };
    expect(await (await ask()).json()).toEqual({ checked: true });
    expect(sent).toHaveLength(0);
    state.rows.story_checks = { stop_at_seconds: 1.8 };
    await ask();
    expect(sent).toHaveLength(1);
  });

  it("sends nothing when the database says no", async () => {
    for (const message of ["limit_app", "limit_family", "limit_story", "not allowed"]) {
      state.rpc = async () => ({ error: { message } });
      expect(await (await ask()).json()).toEqual({ checked: false });
    }
    expect(sent).toHaveLength(0);
  });

  it("saves nothing when Sarvam fails, and logs no words", async () => {
    reply = () => new Response("{}", { status: 402 });
    expect(await (await ask()).json()).toEqual({ checked: false });
    expect(state.saved).toEqual([]);
    expect(vi.mocked(console.warn).mock.calls).toEqual([[JSON.stringify({ event: "story_check_failed", code: "no_credit" })]]);
  });

  it("needs a key, a person, a real id and a language that Sarvam reads", async () => {
    expect((await ask("x")).status).toBe(404);
    state.rows.stories = { family_id: "f", language: "ur-IN", stop_at_seconds: 2.9 };
    expect(await (await ask()).json()).toEqual({ checked: false });
    state.user = null;
    expect((await ask()).status).toBe(401);
    vi.stubEnv("SARVAM_API_KEY", "");
    expect(await (await ask()).json()).toEqual({ checked: false });
    expect(sent).toHaveLength(0);
  });
});
