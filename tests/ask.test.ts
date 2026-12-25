import { afterEach, describe, expect, it, vi } from "vitest";

import { careful } from "@/features/ask/careful";
import { spokenQuestion, voiceAddress, writtenQuestion } from "@/features/ask/question";
import { elderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";
import { sarvamClient } from "@/lib/sarvam/client";
import { speak } from "@/lib/sarvam/voice";

const sound = Buffer.from("pretend sound").toString("base64");

/** Stands in for Sarvam's server. */
function fakeSarvam(answer: () => Response) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const fetcher = (async (input, init) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    return answer();
  }) as typeof fetch;
  return { calls, sarvam: sarvamClient("test-key", fetcher) };
}

describe("the question", () => {
  it("can be spoken in exactly the languages that Bulbul speaks", () => {
    expect(languages.filter((l) => spokenQuestion(l.code)).map((l) => l.code)).toEqual(languages.filter((l) => l.speaks).map((l) => l.code));
  });

  it("has no sound for other languages or made-up codes, and shows English", () => {
    for (const code of ["ur-IN", "xx-IN", "", "constructor", "__proto__", "hi-IN?x=1"]) {
      expect(spokenQuestion(code)).toBeNull();
      expect(voiceAddress(code)).toBeNull();
      expect(writtenQuestion(code).language).toBe("en-IN");
    }
  });

  it("sends a message that holds no address of its own", () => {
    for (const { code } of languages) expect(elderText(code).text.nudge).not.toMatch(/http|\/j\//);
  });
});

describe("speaking", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("asks Bulbul for an MP3, with the model from the settings", async () => {
    const { calls, sarvam } = fakeSarvam(() => Response.json({ request_id: "r", audios: [sound] }));
    vi.stubEnv("SARVAM_VOICE_MODEL", "");
    expect(await speak(sarvam, "और फिर?", "hi-IN")).toBe(sound);
    vi.stubEnv("SARVAM_VOICE_MODEL", "bulbul:v3");
    await speak(sarvam, "और फिर?", "hi-IN");

    expect(calls[0].url).toBe("https://api.sarvam.ai/text-to-speech");
    expect(calls[0].body).toEqual({ text: "और फिर?", language_code: "hi-IN", model: "bulbul:v4-flash", output_audio_codec: "mp3" });
    expect(calls[1].body.model).toBe("bulbul:v3");
  });

  it("refuses an answer without a sound, and never asks twice by itself", async () => {
    for (const audios of [[], [""], ["not base64!"], undefined]) {
      const { calls, sarvam } = fakeSarvam(() => Response.json({ audios }));
      await expect(speak(sarvam, "x", "hi-IN")).rejects.toMatchObject({ code: "bad_reply" });
      expect(calls).toHaveLength(1);
    }
    const { calls, sarvam } = fakeSarvam(() => new Response("{}", { status: 503 }));
    await expect(speak(sarvam, "x", "hi-IN")).rejects.toMatchObject({ code: "busy" });
    expect(calls).toHaveLength(1);
  });
});

describe("the guard before a paid call", () => {
  it("makes one call for people who ask at the same moment", async () => {
    const make = vi.fn(async (key: string) => `${key} sound`);
    const get = careful(make);
    expect(await Promise.all([get("hi", "x"), get("hi", "x"), get("ta", "x")])).toEqual(["hi sound", "hi sound", "ta sound"]);
    expect(make).toHaveBeenCalledTimes(2);
  });

  it("rests longer after each failure, and forgets them after a success", async () => {
    let now = 0;
    let works = false;
    const make = vi.fn(async () => {
      if (!works) throw new Error("no");
      return "sound";
    });
    const get = careful(make, () => now);

    // One day of someone asking every 10 seconds.
    for (; now < 24 * 3_600_000; now += 10_000) await get("hi", "x").catch(() => undefined);
    expect(make.mock.calls.length).toBeLessThanOrEqual(12);

    works = true;
    now += 24 * 3_600_000;
    expect(await get("hi", "x")).toBe("sound");
    works = false;
    await expect(get("hi", "x")).rejects.toThrow("no");
    now += 60_000;
    works = true;
    expect(await get("hi", "x")).toBe("sound");
  });
});
