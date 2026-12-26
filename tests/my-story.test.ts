import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findMine, findStoryDrawing, forgetMine, keepMine, keepStoryDrawing } from "@/features/sample/mine";
import { findStory, forgetStory, keepStory, storyDay } from "@/features/sample/my-story";
import { sampleStory } from "@/features/sample/sample";

const sound = () => new Blob(["sound"], { type: "audio/wav" });
const story = (title: string) => ({ ...sampleStory, title });
const picture = { file: new Blob(["draw"], { type: "image/webp" }), width: 10, height: 20 };

describe("the visitor's story in this browser", () => {
  beforeEach(() => {
    vi.stubGlobal("indexedDB", {
      open() {
        throw new Error("blocked");
      },
    });
  });
  afterEach(async () => {
    await forgetStory();
    await forgetMine();
    vi.unstubAllGlobals();
  });

  it("keeps, finds, replaces and removes a story even when storage fails", async () => {
    expect(await findStory()).toBeUndefined();
    const firstSound = sound();
    const first = await keepStory(story("First"), firstSound);
    const found = await findStory();
    expect(found).toMatchObject({ id: "mine", key: first.key, story: { title: "First" } });
    expect(found?.sound).toBe(firstSound);

    const second = await keepStory(story("Second"), sound());
    expect(second.key).not.toBe(first.key);
    expect((await findStory())?.story.title).toBe("Second");

    await forgetStory();
    expect(await findStory()).toBeUndefined();
  });

  it("keeps the moment a story was made, and shows today for a story kept before that", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T10:00:00.000Z"));
    return keepStory(story("Kept"), sound())
      .then((kept) => {
        expect(kept.made).toBe("2026-12-26T10:00:00.000Z");
        expect(storyDay(kept.made, new Date("2027-01-05T10:00:00.000Z"))).toBe("26 December 2026");
        expect(storyDay(undefined, new Date("2026-12-26T10:00:00.000Z"))).toBe("26 December 2026");
      })
      .finally(() => vi.useRealTimers());
  });

  it("keeps drawings apart and drops the visitor's drawing when the story is replaced or taken out", async () => {
    await keepMine("drawing", picture);
    expect(await findMine()).toMatchObject({ width: 10, height: 20 });

    const first = await keepStory(story("First"), sound());
    await keepStoryDrawing(first.key, picture);
    expect(await findStoryDrawing(first.key)).toMatchObject({ width: 10 });
    expect(await findStoryDrawing("another-key")).toBeUndefined();

    const second = await keepStory(story("Second"), sound());
    expect(await findStoryDrawing(first.key)).toBeUndefined();
    expect(await findStoryDrawing(second.key)).toBeUndefined();

    await keepStoryDrawing(second.key, picture);
    await forgetStory();
    expect(await findStoryDrawing(second.key)).toBeUndefined();
    expect(await findMine()).toMatchObject({ width: 10 });
  });
});

describe("the sample recording for visitors", () => {
  it("is small, stops at 20.29 seconds, and has a correct WAV header", () => {
    const file = resolve(process.cwd(), "public/sample/try-nani.wav");
    expect(existsSync(file)).toBe(true);
    const bytes = readFileSync(file);
    expect(bytes.length).toBeLessThan(1_500_000);
    expect(bytes.subarray(0, 4).toString("latin1")).toBe("RIFF");
    expect(bytes.readUInt32LE(4)).toBe(bytes.length - 8);
    expect(bytes.subarray(8, 16).toString("latin1")).toBe("WAVEfmt ");
    expect(bytes.readUInt32LE(16)).toBe(16);
    expect([bytes.readUInt16LE(20), bytes.readUInt16LE(22)]).toEqual([1, 1]);
    expect(bytes.readUInt32LE(24)).toBe(24_000);
    expect([bytes.readUInt32LE(28), bytes.readUInt16LE(32), bytes.readUInt16LE(34)]).toEqual([48_000, 2, 16]);
    expect(bytes.subarray(36, 40).toString("latin1")).toBe("data");
    expect(bytes.readUInt32LE(40)).toBe(bytes.length - 44);
    const seconds = bytes.readUInt32LE(40) / (24_000 * 2);
    expect(seconds).toBeLessThanOrEqual(20.3);
    expect(seconds).toBeCloseTo(20.29, 2);
  });

  it("also has a small MP3 of the same recording", () => {
    const file = resolve(process.cwd(), "public/sample/try-nani.mp3");
    expect(existsSync(file)).toBe(true);
    const bytes = readFileSync(file);
    expect(bytes.length).toBeLessThan(1_500_000);
    expect(bytes.subarray(0, 3).toString("latin1")).toBe("ID3");
    const tag = 10 + (((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f));
    const bitrates = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
    const rates = [22_050, 24_000, 16_000, 0];
    let at = tag;
    let frames = 0;
    while (at + 4 <= bytes.length) {
      const head = bytes.readUInt32BE(at);
      if (head >>> 21 !== 0x7ff) break;
      const bitrate = bitrates[(head >> 12) & 15] * 1_000;
      const rate = rates[(head >> 10) & 3];
      if (!bitrate || !rate) break;
      const length = Math.floor((72 * bitrate) / rate) + ((head >> 9) & 1);
      if (length <= 0) break;
      at += length;
      frames++;
    }
    expect(at).toBe(bytes.length);
    const seconds = (frames * 576) / 24_000;
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(20.5);
  });
});
