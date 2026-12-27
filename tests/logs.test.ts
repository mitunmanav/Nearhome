import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  pending: null as Promise<unknown> | null,
  work: null as (() => Promise<void>) | null,
  voice: null as (() => Promise<unknown>) | null,
}));

vi.mock("next/server", () => ({
  after: (work: () => unknown) => {
    state.pending = Promise.resolve(work());
  },
}));
vi.mock("@/features/story/pipeline", () => ({ workOnStory: async () => { if (state.work) await state.work(); } }));
vi.mock("@/features/recipe/pipeline", () => ({ workOnRecipe: async () => { if (state.work) await state.work(); } }));
vi.mock("@/features/story/store", () => ({ supabaseStore: () => ({}) }));
vi.mock("@/features/recipe/store", () => ({ recipeStore: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  currentUser: async () => ({ id: "00000000-0000-0000-0000-000000000001" }),
  serverClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { kind: "story" }, error: null }),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/sarvam/client", () => {
  class SarvamError extends Error {
    code: string;
    constructor(code: string, message?: string) {
      super(message ?? code);
      this.name = "SarvamError";
      this.code = code;
    }
  }
  return { SarvamError, sarvamClient: () => ({}) };
});
vi.mock("@/features/ask/voice", () => ({
  questionVoice: async () => (state.voice ? state.voice() : new Uint8Array([1, 2])),
}));

import { POST as work } from "@/app/api/stories/[id]/work/route";
import { GET as voice } from "@/app/api/voice/[language]/route";
import { SarvamError } from "@/lib/sarvam/client";

describe("error logs keep no words", () => {
  let log: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    state.pending = null;
    state.work = null;
    state.voice = null;
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("logs a SarvamError's code for story work, never its text", async () => {
    state.work = async () => {
      throw new SarvamError("no_key", "SECRET WORDS 9876543210");
    };
    const response = await work(
      new Request("https://test/api/stories/123e4567-e89b-12d3-a456-426614174000/work", { method: "POST" }),
      { params: Promise.resolve({ id: "123e4567-e89b-12d3-a456-426614174000" }) },
    );
    expect(response.status).toBe(202);
    await state.pending;
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain('"event":"story_work_failed"');
    expect(logged).toContain('"reason":"no_key"');
    expect(logged).not.toContain("SECRET WORDS");
    expect(logged).not.toContain("9876543210");
  });

  it("logs only an error's name for story work when it isn't a SarvamError", async () => {
    const error = new Error("SECRET WORDS 9876543210");
    error.name = "ReadError";
    state.work = async () => {
      throw error;
    };
    await work(
      new Request("https://test/api/stories/123e4567-e89b-12d3-a456-426614174000/work", { method: "POST" }),
      { params: Promise.resolve({ id: "123e4567-e89b-12d3-a456-426614174000" }) },
    );
    await state.pending;
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain('"reason":"ReadError"');
    expect(logged).not.toContain("SECRET WORDS");
    expect(logged).not.toContain("9876543210");
  });

  it("logs a SarvamError's code for the question voice, never its text", async () => {
    state.voice = async () => {
      throw new SarvamError("no_credit", "SECRET WORDS 9876543210");
    };
    const response = await voice(new Request("https://test/api/voice/hi-IN"), { params: Promise.resolve({ language: "hi-IN" }) });
    expect(response.status).toBe(503);
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain('"event":"voice_failed"');
    expect(logged).toContain('"reason":"no_credit"');
    expect(logged).not.toContain("SECRET WORDS");
    expect(logged).not.toContain("9876543210");
  });

  it("answers without a fault where no Sarvam key is set, and only there", async () => {
    vi.stubEnv("SARVAM_API_KEY", "");
    // The second visitor within a minute meets the rest after a failure, not the missing key itself.
    for (const error of [new SarvamError("no_key"), new Error("resting after a failure")]) {
      state.voice = async () => {
        throw error;
      };
      const response = await voice(new Request("https://test/api/voice/hi-IN"), { params: Promise.resolve({ language: "hi-IN" }) });
      expect(response.status).toBe(204);
      expect(await response.text()).toBe("");
    }
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    expect((await voice(new Request("https://test/api/voice/hi-IN"), { params: Promise.resolve({ language: "hi-IN" }) })).status).toBe(503);
  });

  it("logs only an error's name for the question voice when it isn't a SarvamError", async () => {
    const error = new Error("SECRET WORDS 9876543210");
    error.name = "ReadError";
    state.voice = async () => {
      throw error;
    };
    await voice(new Request("https://test/api/voice/hi-IN"), { params: Promise.resolve({ language: "hi-IN" }) });
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain('"reason":"ReadError"');
    expect(logged).not.toContain("SECRET WORDS");
    expect(logged).not.toContain("9876543210");
  });
});
