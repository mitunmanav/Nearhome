import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, inserted } = vi.hoisted(() => ({ rpc: vi.fn(), inserted: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true, supabaseUrl: "https://db.test", supabaseKey: "k" }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }), currentUser: async () => ({ id: "u", isGuest: false }) }));
vi.mock("@/lib/send-file", () => ({ sendFile: async () => undefined }));
vi.mock("@/lib/supabase/client", () => ({
  browserClient: () => ({ storage: { from: () => ({}) }, from: () => ({ insert: async (row: Record<string, unknown>) => (inserted.push(row), { error: null }) }) }),
}));

import { POST as sayNames } from "@/app/api/setup/names/route";
import { tryStory } from "@/features/sample/try";
import { mostStorySeconds, workOnStory, type StoryStore } from "@/features/story/pipeline";
import { reasonFor } from "@/features/story/status";
import { sendTeaser } from "@/features/teaser/send";
import { SarvamError } from "@/lib/sarvam/client";
import type { Story } from "@/lib/supabase/types";

import { mp3, mp4, mp4InPieces, ogg, wav, webm } from "./sounds";

const unknown = new Blob(["this is no sound at all"], { type: "audio/webm" });
/** Stands in for Sarvam. It refuses everything, so a test sees whether it was asked. */
const sarvam = vi.fn(async (): Promise<never> => {
  throw new SarvamError("busy");
});

beforeEach(() => {
  sarvam.mockClear();
  inserted.length = 0;
  rpc.mockReset().mockResolvedValue({ error: null });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("a family's story", () => {
  async function work(sound: Blob, says: number | null) {
    const log: string[] = [];
    const store: StoryStore = {
      claim: async () => ({ id: "s", family_id: "f", status: "uploaded", language: "hi-IN", audio_path: "f/stories/s/recording.webm", audio_type: "audio/webm", duration_seconds: says }) as Story,
      release: async () => void log.push("release"),
      names: async () => [],
      readAudio: async () => sound,
      saveLength: async (seconds) => void log.push(`length ${Math.round(seconds)}`),
      reserve: async () => void log.push("reserve"),
      saveJob: async () => undefined,
      readTranscript: async () => null,
      saveTranscript: async () => undefined,
      saveCards: async () => undefined,
      fail: async (code) => void log.push(`fail ${code}`),
      wait: async (code) => void log.push(`wait ${code}`),
    };
    await workOnStory({ store, sarvam });
    return log;
  }

  it.each([
    ["WebM", webm(300)],
    ["MP4", mp4InPieces(300.032)],
    ["Ogg", ogg(300)],
    ["MP3", mp3(300.024)],
    ["WAV", wav(300)],
  ])("is noted with the measured length before its cost: %s", async (_, sound) => {
    for (const says of [1, 300, null]) {
      sarvam.mockClear();
      expect(await work(sound, says)).toEqual(["length 300", "reserve", "wait sarvam_busy"]);
      expect(sarvam).toHaveBeenCalled();
    }
  });

  it("isn't noted or sent when its length can't be told, and the parent reads what to do", async () => {
    expect(await work(unknown, 60)).toEqual(["fail length_unknown"]);
    expect(sarvam).not.toHaveBeenCalled();
    expect(reasonFor("length_unknown")).toMatch(/told again/);
  });

  it("isn't noted or sent when it is far over 10 minutes", async () => {
    expect(await work(wav(mostStorySeconds + 5, 60), 60)).toEqual(["fail recording_too_long"]);
    expect(sarvam).not.toHaveBeenCalled();
    expect(reasonFor("recording_too_long")).toMatch(/two parts/);
  });

  it("goes on when a phone stopped a little late", async () => {
    expect(await work(webm(612), 600)).toEqual(["length 612", "reserve", "wait sarvam_busy"]);
  });
});

describe("a visitor's story", () => {
  const reserve = vi.fn(async () => undefined);
  const go = (sound: Blob) => tryStory({ sound, type: sound.type, language: "hi-IN", reserve, sarvam });
  beforeEach(() => void reserve.mockClear());

  it.each([
    ["WebM", webm(28.6)],
    ["MP4", mp4(28.608)],
    ["Ogg", ogg(28.6)],
    ["MP3", mp3(28.584)],
    ["WAV", wav(28.6)],
  ])("of 28 seconds and a late stop goes on: %s", async (_, sound) => {
    expect(await go(sound)).toEqual({ ok: false, problem: "busy" });
    expect(reserve).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["longer than half a minute", webm(45), "too_big"],
    ["longer than its header says", wav(120, 20), "too_big"],
    ["of unknown length", unknown, "refused"],
  ])("%s is neither noted nor sent", async (_, sound, problem) => {
    expect(await go(sound)).toEqual({ ok: false, problem });
    expect(reserve).not.toHaveBeenCalled();
    expect(sarvam).not.toHaveBeenCalled();
  });
});

describe("names said aloud", () => {
  const fetched = vi.fn(async () => Response.json({ output: { text: '{"child":"Meera"}' } }));
  const say = (sound: Blob) => sayNames(new Request("https://x.test", { method: "POST", headers: { "content-type": sound.type }, body: sound }));
  beforeEach(() => {
    fetched.mockClear();
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetched);
  });

  it("for up to half a minute go on", async () => {
    expect(await (await say(webm(25.4))).json()).toMatchObject({ ok: true });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it.each([["for longer", webm(45)], ["for longer than the file says", webm(45, { says: 5 })], ["of unknown length", unknown]])("%s are neither noted nor sent", async (_, sound) => {
    const response = await say(sound);
    expect([response.status, await response.json()]).toEqual([422, { ok: false, problem: "length" }]);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe("a message for grown-ups", () => {
  const draft = (sound: Blob, seconds: number) => ({ id: "d", familyId: "f", tellerId: "t", sound, type: "audio/webm", seconds });

  it("shows the measured length, and never more than its limit", async () => {
    await sendTeaser(draft(webm(12), 3));
    await sendTeaser(draft(webm(20.6), 20));
    expect(inserted.map((row) => row.duration_seconds)).toEqual([12, 20]);
  });

  it("still goes when the length can't be told, since nothing is paid for it", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    await sendTeaser(draft(unknown, 9.5));
    expect(inserted[0].duration_seconds).toBe(9.5);
    expect(fetched).not.toHaveBeenCalled();
  });
});
