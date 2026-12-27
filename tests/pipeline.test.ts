import { afterEach, describe, expect, it, vi } from "vitest";

import { workOnStory, type StoryStore } from "@/features/story/pipeline";
import { reasonFor, retryFrom } from "@/features/story/status";
import { sarvamClient } from "@/lib/sarvam/client";
import type { Story } from "@/lib/supabase/types";
import { isLimit, LimitReached } from "@/lib/usage";

import { wav } from "./sounds";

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

const story = (change: Partial<Story> = {}) =>
  ({ id: "s", family_id: "f", status: "uploaded", language: "hi-IN", audio_path: "f/stories/s/recording.webm", audio_type: "audio/webm", duration_seconds: 60, ...change }) as Story;

function fakeStore(row: Story | null, change: Partial<StoryStore> = {}) {
  const log: string[] = [];
  const saved: { cards?: Parameters<StoryStore["saveCards"]>[0]; code?: string } = {};
  const store: StoryStore = {
    claim: async () => row,
    release: async () => void log.push("release"),
    names: async () => ["Meera", "Nani"],
    readAudio: async () => wav(60),
    saveLength: async () => undefined,
    reserve: async () => void log.push("reserve"),
    saveJob: async (id) => void log.push(`job ${id}`),
    readTranscript: async () => ({ text: "…", words }),
    saveTranscript: async () => void log.push("transcript"),
    saveCards: async (result) => { log.push("cards"); saved.cards = result; },
    fail: async (code) => { log.push("fail"); saved.code = code; },
    wait: async (code) => { log.push("wait"); saved.code = code; },
    ...change,
  };
  return { store, log, saved };
}

/** Stands in for Sarvam's servers. Answers follow the shapes in Sarvam's own client library. */
function fakeSarvam({
  running = 0,
  status = {} as Record<string, number>,
  transcript = words,
  answer = JSON.stringify(plan),
  chatStatus = [] as number[],
}: { running?: number; status?: Record<string, number>; transcript?: typeof words; answer?: string | string[]; chatStatus?: number[] } = {}) {
  const calls: { path: string; body: Record<string, unknown> | undefined }[] = [];
  const chatCodes = [...chatStatus];
  const answers = Array.isArray(answer) ? answer : [answer];
  let answered = 0;
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const path = url.replace("https://api.sarvam.ai", "");
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ path, body });
    if (status[path]) return new Response("{}", { status: status[path] });
    if (path === "/speech-to-text/job/v1") return Response.json({ job_id: "j1", job_state: "Accepted" });
    if (path.endsWith("/upload-files")) return Response.json({ upload_urls: { "recording.webm": { file_url: "https://files.test/in" } } });
    if (path.endsWith("/start")) return Response.json({ job_state: "Pending" });
    if (path.endsWith("/status")) {
      return Response.json(running-- > 0 ? { job_state: "Running" } : { job_state: "Completed", job_details: [{ state: "Success", outputs: [{ file_name: "0.json", file_id: "1" }] }] });
    }
    if (path.endsWith("/download-files")) return Response.json({ download_urls: { "0.json": { file_url: "https://files.test/out" } } });
    if (url === "https://files.test/in") return new Response(null, { status: 201 });
    if (url === "https://files.test/out") return Response.json({ transcript: "…", language_code: "hi-IN", words: transcript });
    if (path === "/v2/chat/completions") {
      const code = chatCodes.shift();
      if (code) return new Response("{}", { status: code });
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
      return Response.json({ choices: [{ message: { content: answers[Math.min(answered++, answers.length - 1)] } }] });
    }
    if (path === "/translate") return Response.json({ translated_text: `EN(${body.input})`, source_language_code: "hi-IN" });
    throw new Error(`unexpected call ${url}`);
  }) as typeof fetch;
  vi.stubGlobal("fetch", fetcher);
  return { calls, sarvam: sarvamClient("test-key", fetcher) };
}

afterEach(() => vi.unstubAllGlobals());
const sleep = async () => {};
const planCalls = (calls: { path: string; body: Record<string, unknown> | undefined }[]) =>
  calls.filter(
    (call) =>
      call.path === "/v2/chat/completions" &&
      (call.body as { response_format?: { json_schema?: { name?: string } } } | undefined)?.response_format?.json_schema?.name === "story_plan",
  );

describe("work on a story", () => {
  it("goes from recording to cards and holds back the ending", async () => {
    const { store, log, saved } = fakeStore(story());
    const { sarvam, calls } = fakeSarvam({ running: 2 });
    await workOnStory({ store, sarvam, sleep });

    expect(log).toEqual(["reserve", "job j1", "transcript", "cards"]);
    expect(saved.cards).toMatchObject({ title: "The thirsty crow", stopAt: 7.8 });
    expect(calls.find((c) => c.path === "/v2/chat/completions")?.body).toMatchObject({ max_tokens: 2048 });
    expect(saved.cards?.cards.map((c) => c.text_english)).toEqual(["EN(एक कौआ था।)", "EN(उसे बहुत प्यास लगी थी।)"]);
    expect(saved.cards?.words[0]).toMatchObject({ word: "कौआ", start_seconds: 1 });
    expect(calls[0].body).toMatchObject({ job_parameters: { model: "saaras:v4", language_code: "hi-IN", timestamp_granularity: "word", keyterms: ["Meera", "Nani"] } });
  });

  it("does nothing while another phone is working", async () => {
    const { store, log } = fakeStore(null);
    await workOnStory({ store, ...fakeSarvam(), sleep });
    expect(log).toEqual([]);
  });

  it("carries on after a restart without paying for speech again, and counts the try", async () => {
    const { store, log } = fakeStore(story({ status: "transcribing", speech_job_id: "j1" }));
    const { sarvam, calls } = fakeSarvam();
    await workOnStory({ store, sarvam, sleep });
    expect(log).toEqual(["transcript", "reserve", "cards"]);
    expect(calls.some((c) => c.path === "/speech-to-text/job/v1")).toBe(false);
  });

  it("makes cards from a saved transcript, and counts the try", async () => {
    const { store, log, saved } = fakeStore(story({ status: "transcribed", speech_job_id: "j1" }));
    const { sarvam, calls } = fakeSarvam();
    await workOnStory({ store, sarvam, sleep });
    expect(log).toEqual(["reserve", "cards"]);
    expect(saved.cards?.cards).toHaveLength(2);
    expect(calls.some((c) => c.path.startsWith("/speech-to-text"))).toBe(false);
  });

  it.each(["uploaded", "transcribing", "transcribed"] as const)("makes no cards from %s once the tries are used up", async (status) => {
    const { store, saved } = fakeStore(story({ status, speech_job_id: "j1" }), { reserve: async () => { throw new LimitReached("limit_story"); } });
    const { sarvam, calls } = fakeSarvam();
    await workOnStory({ store, sarvam, sleep });
    expect(saved).toEqual({ code: "limit_story" });
    expect(calls.some((c) => ["/speech-to-text/job/v1", "/v2/chat/completions", "/translate"].includes(c.path))).toBe(false);
  });

  it("asks for a new start when the saved transcript is gone", async () => {
    const { store, saved, log } = fakeStore(story({ status: "transcribed", speech_job_id: null }), { readTranscript: async () => null });
    await workOnStory({ store, sarvam: fakeSarvam().sarvam, sleep });
    expect(log).toEqual(["fail"]);
    expect(saved.code).toBe("speech_failed");
  });

  it("lets go in time when speech is slow", async () => {
    let time = 0;
    const { store, log } = fakeStore(story({ status: "transcribing", speech_job_id: "j1" }));
    const { sarvam } = fakeSarvam({ running: 1000 });
    await workOnStory({ store, sarvam, budgetMs: 20_000, now: () => time, sleep: async (ms) => void (time += ms) });
    expect(log).toEqual(["release"]);
  });

  it.each([
    ["key missing", { key: "" }, "sarvam_no_key"],
    ["credit empty", { status: { "/speech-to-text/job/v1": 402 } }, "sarvam_no_credit"],
  ])("waits, not fails, when %s", async (_name, setup, code) => {
    const { store, saved, log } = fakeStore(story());
    const fake = fakeSarvam("status" in setup ? setup : {});
    await workOnStory({ store, sarvam: "key" in setup ? sarvamClient("") : fake.sarvam, sleep });
    expect(log).toContain("wait");
    expect(saved.code).toBe(code);
  });

  it("fails when Sarvam refuses the recording, and waits when it refuses only the cards", async () => {
    const unheard = fakeStore(story());
    await workOnStory({ store: unheard.store, sarvam: fakeSarvam({ status: { "/speech-to-text/job/v1": 400 } }).sarvam, sleep });
    expect([unheard.log.at(-1), unheard.saved.code]).toEqual(["fail", "speech_refused"]);

    const heard = fakeStore(story());
    await workOnStory({ store: heard.store, sarvam: fakeSarvam({ chatStatus: [400] }).sarvam, sleep });
    expect(heard.log).toEqual(["reserve", "job j1", "transcript", "wait"]);
    expect(heard.saved.code).toBe("sarvam_refused");
    expect(reasonFor("sarvam_refused")).toBe("Sarvam didn't make the cards this time. The recording is safe. Try again.");
  });

  it("tries again from the saved text when there is one, and doesn't send the recording twice", () => {
    expect(retryFrom(true)).toEqual({ status: "transcribed" });
    expect(retryFrom(false)).toEqual({ status: "uploaded", speech_job_id: null });
  });

  it("asks once more when the ending starts at the first sentence, and goes on if it says so again", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const atOnce = JSON.stringify({ ...plan, ending_starts_at: 0 });
    const better = fakeStore(story());
    const first = fakeSarvam({ answer: [atOnce, JSON.stringify(plan)] });
    await workOnStory({ store: better.store, sarvam: first.sarvam, sleep });
    expect(planCalls(first.calls)).toHaveLength(2);
    expect(better.saved.cards?.stopAt).toBe(7.8);

    const same = fakeStore(story());
    const second = fakeSarvam({ answer: [atOnce, atOnce] });
    await workOnStory({ store: same.store, sarvam: second.sarvam, sleep });
    expect(planCalls(second.calls)).toHaveLength(2);
    expect(same.log.at(-1)).toBe("cards");
    expect(same.saved.cards?.stopAt).toBeGreaterThan(7.8);
    warn.mockRestore();
  });

  it("waits when the daily limit is reached, before any Sarvam call", async () => {
    const { store, saved } = fakeStore(story(), { reserve: async () => { throw new LimitReached("limit_family"); } });
    const { sarvam, calls } = fakeSarvam();
    await workOnStory({ store, sarvam, sleep });
    expect(saved.code).toBe("limit_family");
    expect(calls).toEqual([]);
  });

  it("says so when nothing was heard", async () => {
    const { store, saved } = fakeStore(story());
    await workOnStory({ store, sarvam: fakeSarvam({ transcript: [] }).sarvam, sleep });
    expect(saved.code).toBe("nothing_heard");
  });

  it("falls back to plain cards when the plan makes no sense", async () => {
    const { store, saved } = fakeStore(story());
    await workOnStory({ store, sarvam: fakeSarvam({ answer: "sorry, no" }).sarvam, sleep });
    expect(saved.cards?.title).toBe("A new story");
    expect(saved.cards?.cards).toHaveLength(3);
  });

  it("logs a short code when it falls back, and never a word", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await workOnStory({ store: fakeStore(story()).store, sarvam: fakeSarvam().sarvam, sleep });
    expect(warn).not.toHaveBeenCalled();
    await workOnStory({ store: fakeStore(story()).store, sarvam: fakeSarvam({ answer: "sorry, no" }).sarvam, sleep });
    await workOnStory({ store: fakeStore(story()).store, sarvam: fakeSarvam({ answer: JSON.stringify({ ...plan, cards: [] }) }).sarvam, sleep });
    expect(warn.mock.calls.flat()).toEqual([
      JSON.stringify({ event: "cards_planned_twice" }),
      JSON.stringify({ event: "cards_split_evenly", code: "bad_reply" }),
      JSON.stringify({ event: "cards_planned_twice" }),
      JSON.stringify({ event: "cards_split_evenly", code: "no_cards" }),
    ]);
    warn.mockRestore();
  });

  it("asks once more when the first plan is not good, and uses the better one", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { store, saved } = fakeStore(story());
    const weak = { ...plan, title: "First try", cards: [{ from: 0, to: 0, key: 0 }] };
    const { sarvam, calls } = fakeSarvam({ answer: [JSON.stringify(weak), JSON.stringify(plan)] });
    await workOnStory({ store, sarvam, sleep });
    expect(planCalls(calls)).toHaveLength(2);
    expect(saved.cards?.title).toBe("The thirsty crow");
    expect(warn.mock.calls.flat()).toEqual([JSON.stringify({ event: "cards_planned_twice" })]);
    warn.mockRestore();
  });

  it.each([
    ["no_cards", []],
    ["too_few", [{ from: 0, to: 0, key: 0 }]],
  ])("keeps the ending, title and words when the even split is used (%s)", async (code, cards) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { store, saved } = fakeStore(story());
    const weak = { ...plan, title: "Kept title", cards };
    const { sarvam, calls } = fakeSarvam({ answer: JSON.stringify(weak) });
    await workOnStory({ store, sarvam, sleep });
    expect(planCalls(calls)).toHaveLength(2);
    expect(saved.cards?.title).toBe("Kept title");
    expect(saved.cards?.stopAt).toBe(7.8);
    expect(saved.cards?.cards.map((c) => c.text_original)).toEqual(["एक कौआ था।", "उसे बहुत प्यास लगी थी।"]);
    expect(saved.cards?.words.map((w) => w.word)).toEqual(["कौआ", "उसे", "प्यास"]);
    expect(warn.mock.calls.flat()).toEqual([
      JSON.stringify({ event: "cards_planned_twice" }),
      JSON.stringify({ event: "cards_split_evenly", code }),
    ]);
    warn.mockRestore();
  });

  it("keeps the first plan when the second try fails with another Sarvam error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { store, saved } = fakeStore(story());
    const weak = { ...plan, title: "First plan", cards: [{ from: 0, to: 0, key: 0 }] };
    const { sarvam, calls } = fakeSarvam({ answer: JSON.stringify(weak), chatStatus: [0, 402] });
    await workOnStory({ store, sarvam, sleep });
    expect(planCalls(calls)).toHaveLength(2);
    expect(saved.cards?.title).toBe("First plan");
    expect(saved.cards?.stopAt).toBe(7.8);
    expect(warn.mock.calls.flat()).toEqual([
      JSON.stringify({ event: "cards_planned_twice" }),
      JSON.stringify({ event: "cards_split_evenly", code: "too_few" }),
    ]);
    warn.mockRestore();
  });

  it("throws other Sarvam errors from the first try, and asks only once", async () => {
    const { store, saved, log } = fakeStore(story());
    const { sarvam, calls } = fakeSarvam({ chatStatus: [402] });
    await workOnStory({ store, sarvam, sleep });
    expect(saved.code).toBe("sarvam_no_credit");
    expect(calls.filter((c) => c.path === "/v2/chat/completions")).toHaveLength(1);
    expect(log).toContain("wait");
  });

  it("gives a story with no letters in its title a plain title", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { store, saved } = fakeStore(story());
    await workOnStory({ store, sarvam: fakeSarvam({ answer: JSON.stringify({ ...plan, title: "..." }) }).sarvam, sleep });
    expect(saved.cards?.title).toBe("A new story");
    expect(saved.cards?.cards.map((c) => c.text_original)).toEqual(["एक कौआ था।", "उसे बहुत प्यास लगी थी।"]);
    expect(warn.mock.calls.flat()).toEqual([JSON.stringify({ event: "cards_planned_twice" })]);
    warn.mockRestore();
  });

  it("reads other languages through English but keeps their own words on cards", async () => {
    const { store, saved } = fakeStore(story({ language: "ur-IN" }));
    const { sarvam, calls } = fakeSarvam();
    await workOnStory({ store, sarvam, sleep });
    const asked = calls.find((c) => c.path === "/v2/chat/completions")?.body as { messages: { content: string }[] };
    expect(asked.messages[1].content).toContain("EN(");
    expect(saved.cards?.cards[0].text_original).toBe("एक कौआ था।");
  });
});

it("knows the limits, and has words for each", () => {
  for (const code of ["limit_family", "limit_app", "limit_story"]) {
    expect(isLimit(code)).toBe(true);
    expect(reasonFor(code)).not.toBe(reasonFor("unexpected"));
  }
  expect(isLimit("not allowed")).toBe(false);
});
