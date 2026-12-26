import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { mineSteps, sampleStory, sampleVoice, steps } from "@/features/sample/sample";
import story from "@/features/sample/story.json";
import times from "@/features/sample/voice.json";

import { acted, join, rate, samplesOf, say } from "../scripts/voice-parts.mjs";

/** A pretend answer of Bulbul: every sample has the same value, so it can be found again. */
function sound(seconds: number, value: number, { size, extra = false, channels = 1 }: { size?: number; extra?: boolean; channels?: number } = {}) {
  const samples = Buffer.alloc(Math.round(seconds * rate) * 2);
  for (let i = 0; i < samples.length; i += 2) samples.writeInt16LE(value, i);
  const head = Buffer.alloc(36);
  head.write("RIFF", 0);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt16LE(16, 34);
  const list = Buffer.from("LIST\x03\0\0\0abc\0", "latin1");
  const data = Buffer.alloc(8);
  data.write("data", 0);
  data.writeUInt32LE(size ?? samples.length, 4);
  return Buffer.concat([head, ...(extra ? [list] : []), data, samples]);
}

describe("joining the sample voice", () => {
  const cards = [sound(1.5, 100), sound(2.25, 200)];
  const words = [sound(0.5, 300), sound(0.4, 400)];
  const made = join(cards, words);
  const samples = samplesOf(made.file);
  const valueAt = (second: number) => samples.readInt16LE(Math.round(second * rate) * 2);

  it("takes the times from the real lengths", () => {
    expect(made.cards).toEqual([{ start: 0, end: 1.5 }, { start: 2.2, end: 4.45 }]);
    expect(made.stopAt).toBe(4.45);
    expect(made.words).toEqual([{ start: 6.45, end: 6.95 }, { start: 7.55, end: 7.95 }]);
  });

  it("has each piece exactly where its times say, with quiet around it", () => {
    const step = 1 / rate;
    [...made.cards, ...made.words].forEach(({ start, end }, i) => {
      const value = (i + 1) * 100;
      expect([valueAt(start), valueAt(end - step)]).toEqual([value, value]);
      expect(valueAt(end)).toBe(0);
      if (start) expect(valueAt(start - step)).toBe(0);
    });
  });

  it("cuts the quiet around a word, but not around a sentence", () => {
    const quiet = Buffer.alloc(Math.round(0.7 * rate) * 2);
    const padded = sound(1.8, 0);
    sound(0.4, 5000).copy(padded, 44 + quiet.length, 44);
    const { cards: [card], words: [word], file } = join([padded], [padded]);
    expect(card.end - card.start).toBeCloseTo(1.8, 3);
    expect(word.end - word.start).toBeCloseTo(0.5, 3);
    expect(samplesOf(file).readInt16LE(Math.round((word.start + 0.06) * rate) * 2)).toBe(5000);
    expect(() => join([padded], [sound(1, 0)])).toThrow("silent");
  });

  it("reads a sound with extra parts, and one without a real size", () => {
    expect(samplesOf(sound(0.1, 7, { extra: true }))).toEqual(samplesOf(sound(0.1, 7)));
    expect(samplesOf(sound(0.1, 7, { size: 0xffffffff }))).toEqual(samplesOf(sound(0.1, 7)));
    expect(samplesOf(sound(0.1, 7, { size: 0 }))).toEqual(samplesOf(sound(0.1, 7)));
  });

  it("refuses what would give wrong times", () => {
    expect(() => samplesOf(sound(1, 1, { channels: 2 }))).toThrow("unexpected form");
    expect(() => samplesOf(sound(0, 1))).toThrow("empty");
    expect(() => samplesOf(Buffer.from("ID3 an mp3, not a wav"))).toThrow("not a WAV");
  });
});

describe("acting the sample story", () => {
  const sentences = story.cards.map((card) => card.original);

  it("adds only marks that the model knows, and changes no word", () => {
    const ready = acted(sentences);
    expect(ready.map((text) => text.replace(/<(happy|sad|confused)>|\[SIGH\]/g, "").trim())).toEqual(sentences);
    for (const text of ready) {
      expect(text).toMatch(/^<[a-z]+>/);
      expect(text.length).toBeLessThanOrEqual(500);
    }
  });

  it("keeps the marks out of the text that the pages show", () => {
    expect(JSON.stringify(story)).not.toMatch(/[<>]|\[[A-Z]+\]/);
  });

  it("stops when a sentence has no feeling yet", () => {
    expect(() => acted([...sentences, "नया"])).toThrow("feeling");
  });
});

describe("asking Bulbul", () => {
  const key = "secret-key-123";
  const answer = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch;

  it("sends one sentence and unpacks the sound", async () => {
    let sent: Record<string, unknown> = {};
    const fetcher = (async (_url: unknown, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return Response.json({ audios: [sound(0.1, 5).toString("base64")] });
    }) as typeof fetch;
    expect(await say(key, { model: "a-model" }, "पानी", fetcher)).toEqual(sound(0.1, 5));
    expect(sent).toEqual({ model: "a-model", text: "पानी", output_audio_codec: "wav", speech_sample_rate: 24_000 });
  });

  it.each([[400], [402], [403], [422], [429], [500]])("explains error %i and never shows the key", async (status) => {
    const error: Error = await say(key, {}, "x", answer({ error: { message: `bad ${key}` } }, status)).then(() => new Error("no error"), (e) => e);
    expect(error.message).toMatch(/Sarvam/);
    expect(error.message).not.toContain(key);
  });

  it("explains a lost connection and an answer without sound, without the key", async () => {
    const lost = (async () => { throw new Error(`header ${key}`); }) as typeof fetch;
    await expect(say(key, {}, "x", lost)).rejects.toThrow("did not answer");
    await expect(say(key, {}, "x", answer({ audios: [] }))).rejects.toThrow("no sound");
  });
});

/** Also guards a recording that somebody put in by hand. */
describe("the sample as it is now", () => {
  it("has five cards and three words, and leads through every step", () => {
    expect([sampleStory.cards.length, sampleStory.words.length]).toEqual([5, 3]);
    expect(steps.map((step) => step.href)).toEqual(["bedtime", "story", "call", "draw", "book"].map((name) => `/demo/${name}`));
  });

  it("has a second path for the visitor's own story, ending at the shared book", () => {
    expect(mineSteps.map((step) => step.name)).toEqual(steps.map((step) => step.name));
    expect(mineSteps.map((step) => step.href)).toEqual(["/demo/mine/bedtime", "/demo/mine/story", "/demo/mine/call", "/demo/mine/draw", "/demo/book"]);
  });

  it("points every new link at a real page", () => {
    const links = [...mineSteps.map((step) => step.href), "/demo/try", "/demo", "/demo/ring?mine"];
    for (const href of links) {
      const path = href.split(/[?#]/)[0].replace(/^\/+|\/+$/g, "");
      expect(existsSync(resolve(process.cwd(), "src/app", path, "page.tsx")), href).toBe(true);
    }
  });

  it("asks for no sound while there is none, and otherwise has a time for everything", () => {
    if (!times.file) return expect(sampleVoice).toBeNull();
    expect(existsSync(`public${times.file}`)).toBe(true);
    expect([times.cards.length, times.words.length]).toEqual([story.cards.length, story.words.length]);
    const spans = [...times.cards, ...times.words] as { start: number; end: number }[];
    for (const { start, end } of spans) expect(end).toBeGreaterThan(start);
    for (const { end } of times.cards as { end: number }[]) expect(end).toBeLessThanOrEqual(times.stopAt);
  });
});
