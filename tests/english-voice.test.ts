import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  canSpeakEnglish,
  clipToWav,
  englishLines,
  englishSays,
  englishTimeoutMs,
  EnglishConsent,
  fetchEnglishVoice,
  mayMakeEnglish,
} from "@/features/sample/english-voice";
import { sampleStory } from "@/features/sample/sample";

const signature = "a".repeat(64);
const clip = () => new Blob(["RIFF"], { type: "audio/wav" });

const twoCards = [
  { position: 1, text_original: "पहला", text_english: "First line", start_seconds: 0, end_seconds: 1 },
  { position: 2, text_original: "दूसरा", text_english: "Second line", start_seconds: 1, end_seconds: 2 },
];

describe("when English can be played", () => {
  it("needs a signature, at least one English line, at most 5 lines and at most 600 letters", () => {
    expect(canSpeakEnglish(sampleStory, signature)).toBe(true);
    expect(canSpeakEnglish(sampleStory, undefined)).toBe(false);
    expect(englishLines(sampleStory)).toHaveLength(5);
    expect(canSpeakEnglish({ cards: [{ ...twoCards[0], text_english: "a".repeat(601) }] }, signature)).toBe(false);
    expect(canSpeakEnglish({ cards: [{ ...twoCards[0], text_english: "a".repeat(600) }] }, signature)).toBe(true);
    expect(canSpeakEnglish({ cards: Array.from({ length: 6 }, (_, i) => ({ position: i + 1, text_original: "x", text_english: "y" })) }, signature)).toBe(false);
    expect(canSpeakEnglish({ cards: [{ position: 1, text_original: "x", text_english: "  " }] }, signature)).toBe(false);
    expect(englishLines({ cards: [{ ...twoCards[0], position: 4, text_english: "  " }, twoCards[1]] })).toEqual([{ position: 2, text: "Second line" }]);
  });

  it("speaks a story told in English from its own words", () => {
    const cards = twoCards.map((card) => ({ ...card, text_original: `Told ${card.position}`, text_english: null }));
    expect(englishLines({ language: "en-IN", cards })).toEqual([{ position: 1, text: "Told 1" }, { position: 2, text: "Told 2" }]);
    expect(canSpeakEnglish({ language: "en-IN", cards }, signature)).toBe(true);
    expect(canSpeakEnglish({ language: "hi-IN", cards }, signature)).toBe(false);
  });

  it("never sends anything before the tick", () => {
    expect(mayMakeEnglish(false, true, true)).toBe(false);
    expect(mayMakeEnglish(true, true, false)).toBe(false);
    expect(mayMakeEnglish(true, false, true)).toBe(false);
    expect(mayMakeEnglish(true, true, true)).toBe(true);
    const off = renderToStaticMarkup(createElement(EnglishConsent, { agreed: false, onAgree: () => undefined, making: false, problem: null, onMake: () => undefined, onClose: () => undefined }));
    expect(off).toContain("grown-up, this is my own voice");
    expect(off).toContain("Not now");
    expect(off).toMatch(/<button[^>]*\sdisabled=""[^>]*>Make it<\/button>/);
    const on = renderToStaticMarkup(createElement(EnglishConsent, { agreed: true, onAgree: () => undefined, making: false, problem: null, onMake: () => undefined, onClose: () => undefined }));
    expect(on).not.toMatch(/<button[^>]*\sdisabled=""[^>]*>Make it<\/button>/);
    expect(off).toContain("border-soft");
    const ready = renderToStaticMarkup(createElement(EnglishConsent, { agreed: false, onAgree: () => undefined, making: false, ready: true, problem: null, onMake: () => undefined, onPlay: () => undefined, onClose: () => undefined }));
    expect(ready).toContain("Your English voice is ready.");
    expect(ready).toContain("Play it");
    expect(ready).toContain("Close");
  });
});

describe("the sample voice consent", () => {
  it("uses the sample sentence and titles, and still needs the tick", () => {
    const props = { agreed: false, onAgree: () => undefined, making: false, problem: null, onMake: () => undefined, onClose: () => undefined };
    const sample = renderToStaticMarkup(createElement(EnglishConsent, { ...props, sampleVoice: true }));
    expect(sample).toMatch(/I(?:'|&#x27;)m a grown-up, and I agree that Sarvam makes English speech that sounds like the sample recording\. A computer made that voice\./);
    expect(sample).toContain("English in the sample voice");
    expect(sample).toMatch(/<button[^>]*\sdisabled=""[^>]*>Make it<\/button>/);
    expect(renderToStaticMarkup(createElement(EnglishConsent, { ...props, sampleVoice: true, agreed: true, making: true }))).toContain("In the sample voice");
    expect(renderToStaticMarkup(createElement(EnglishConsent, { ...props, sampleVoice: true, ready: true }))).toContain("The English voice is ready.");

    const own = renderToStaticMarkup(createElement(EnglishConsent, { ...props, sampleVoice: false }));
    expect(own).toContain("this is my own voice");
    expect(own).toContain("English in your voice");
  });
});

describe("asking for the English voice", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the clip, the signed story and the story only once, and waits 60 seconds at most", async () => {
    expect(englishTimeoutMs).toBe(60_000);
    let seen: FormData | undefined;
    let call: { url: string; method?: string; signal?: AbortSignal | null } | undefined;
    const fetcher = (async (url: unknown, init?: RequestInit) => {
      seen = init?.body as FormData;
      call = { url: String(url), method: init?.method, signal: init?.signal };
      return Response.json({ ok: true, sounds: [{ position: 1, mp3: "b25l" }, { position: 2, mp3: "dHdv" }] });
    }) as typeof fetch;
    const result = await fetchEnglishVoice(sampleStory, signature, clip(), { fetcher });
    expect(result).toEqual({ ok: true, sounds: [{ position: 1, mp3: "b25l" }, { position: 2, mp3: "dHdv" }] });
    expect(call?.url).toBe("/api/try/voice");
    expect(call?.method).toBe("POST");
    expect(call?.signal).toBeInstanceOf(AbortSignal);
    expect(seen?.get("sound")).toMatchObject({ name: "voice.wav", type: "audio/wav" });
    const story = JSON.parse(String(seen?.get("story")));
    expect(story).toMatchObject({ language: "hi-IN", title: sampleStory.title, signature });
    expect(story.cards).toHaveLength(5);
    expect(Object.keys(story.cards[0]).sort()).toEqual(["position", "text_english", "text_original"]);
  });

  it("turns a wrong answer shape or a wrong story answer into bad", async () => {
    for (const body of [{ ok: true }, { ok: true, sounds: [{ position: 1 }] }, { ok: "yes" }, { ok: false, problem: "other" }]) {
      const fetcher = (async () => Response.json(body)) as typeof fetch;
      expect(await fetchEnglishVoice(sampleStory, signature, clip(), { fetcher })).toEqual({ ok: false, problem: "bad" });
    }
    const notJson = (async () => new Response("no")) as typeof fetch;
    expect(await fetchEnglishVoice(sampleStory, signature, clip(), { fetcher: notJson })).toEqual({ ok: false, problem: "bad" });
  });

  it("keeps the server's problem, and calls a slow or lost request busy or offline", async () => {
    const full = (async () => Response.json({ ok: false, problem: "full" })) as typeof fetch;
    expect(await fetchEnglishVoice(sampleStory, signature, clip(), { fetcher: full })).toEqual({ ok: false, problem: "full" });
    expect(englishSays.full).toContain("used up today's tries");

    const slow = (async (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("slow");
          error.name = "TimeoutError";
          reject(error);
        });
      })) as typeof fetch;
    expect(await fetchEnglishVoice(sampleStory, signature, clip(), { fetcher: slow, timeoutMs: 20 })).toEqual({ ok: false, problem: "busy" });

    const lost = (async () => {
      throw new TypeError("network");
    }) as typeof fetch;
    expect(await fetchEnglishVoice(sampleStory, signature, clip(), { fetcher: lost })).toEqual({ ok: false, problem: "offline" });
  });

  it("makes the first 14 seconds into a WAV, not the whole kept recording", async () => {
    const decoded = Array.from({ length: 16000 * 20 }, (_, i) => Math.sin(i / 10) * 0.5);
    class FakeOffline {
      async decodeAudioData() {
        return { numberOfChannels: 1, sampleRate: 16000, getChannelData: () => decoded };
      }
    }
    vi.stubGlobal("OfflineAudioContext", FakeOffline);
    const wav = await clipToWav(new Blob(["kept"], { type: "audio/webm" }));
    expect(wav.type).toBe("audio/wav");
    const bytes = await wav.arrayBuffer();
    const view = new DataView(bytes);
    expect(bytes.byteLength).toBe(44 + 14 * 16000 * 2);
    expect(new TextDecoder().decode(new Uint8Array(bytes, 0, 4))).toBe("RIFF");
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(40, true)).toBe(14 * 16000 * 2);
  });
});
