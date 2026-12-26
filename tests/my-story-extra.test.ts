import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canSpeakEnglish } from "@/features/sample/english-voice";
import { findStory, forgetStory, keepEnglish, keepQuestions, keepStory } from "@/features/sample/my-story";
import { sampleStory } from "@/features/sample/sample";

const sound = () => new Blob(["sound"], { type: "audio/wav" });
const answer = {
  opening: "Hello",
  questions: [
    { text: "एक?", romanised: "ek?", english: "One?" },
    { text: "दो?", romanised: "do?", english: "Two?" },
    { text: "तीन?", romanised: "teen?", english: "Three?" },
  ],
};

describe("optional fields on a kept visitor story", () => {
  beforeEach(() => {
    vi.stubGlobal("indexedDB", {
      open() {
        throw new Error("blocked");
      },
    });
  });
  afterEach(async () => {
    await forgetStory();
    vi.unstubAllGlobals();
  });

  it("opens an older kept story without signature, English or questions", async () => {
    const old = await keepStory({ ...sampleStory, title: "Old" }, sound());
    expect(old.signature).toBeUndefined();
    expect(old.english).toBeUndefined();
    expect(old.questions).toBeUndefined();
    const found = await findStory();
    expect(found).toMatchObject({ story: { title: "Old" } });
    expect(canSpeakEnglish(found!.story, found!.signature)).toBe(false);
  });

  it("keeps the signature, English sounds and questions with the story", async () => {
    const kept = await keepStory({ ...sampleStory, title: "New" }, sound(), { signature: "sig" });
    await keepEnglish(kept.key, [{ position: 1, mp3: "b25l" }]);
    await keepQuestions(kept.key, answer);
    expect(await findStory()).toMatchObject({
      key: kept.key,
      signature: "sig",
      english: [{ position: 1, mp3: "b25l" }],
      questions: answer,
    });
    await keepEnglish("another-key", [{ position: 2, mp3: "dHdv" }]);
    expect((await findStory())?.english).toEqual([{ position: 1, mp3: "b25l" }]);
  });

  it("takes the sounds and questions out with the story", async () => {
    const kept = await keepStory({ ...sampleStory, title: "New" }, sound(), { signature: "sig" });
    await keepEnglish(kept.key, [{ position: 1, mp3: "b25l" }]);
    await keepQuestions(kept.key, answer);
    await forgetStory();
    expect(await findStory()).toBeUndefined();
  });

  it("keeps whether the sample recording was used, and a story without it counts as the visitor's own", async () => {
    const own = await keepStory({ ...sampleStory, title: "Own" }, sound());
    expect(own.sampleVoice).toBeUndefined();
    const sample = await keepStory({ ...sampleStory, title: "Sample" }, sound(), { sampleVoice: true });
    expect(sample.sampleVoice).toBe(true);
    expect((await findStory())?.sampleVoice).toBe(true);
  });

  it("drops the old sounds and questions when a new story replaces it", async () => {
    const first = await keepStory({ ...sampleStory, title: "First" }, sound(), { signature: "sig" });
    await keepEnglish(first.key, [{ position: 1, mp3: "b25l" }]);
    await keepQuestions(first.key, answer);
    const second = await keepStory({ ...sampleStory, title: "Second" }, sound());
    expect(await findStory()).toMatchObject({ key: second.key, story: { title: "Second" } });
    expect((await findStory())?.english).toBeUndefined();
    expect((await findStory())?.questions).toBeUndefined();
  });
});
