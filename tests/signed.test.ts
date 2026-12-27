import { createHmac } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkStory, signStory } from "@/features/sample/signed";

const story = {
  language: "hi-IN",
  title: "A short story",
  cards: [
    { text_original: "पहला", text_english: "First" },
    { text_original: "दूसरा", text_english: "Second" },
  ],
};

describe("a signed visitor story", () => {
  beforeEach(() => vi.stubEnv("SARVAM_API_KEY", "test-key"));
  afterEach(() => vi.unstubAllEnvs());

  it("signs the language, title and each card in order, and checks it", () => {
    const signature = signStory(story);
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    expect(checkStory(story, signature)).toBe(true);
  });

  it("refuses a changed language, title, order or text", () => {
    const signature = signStory(story);
    expect(checkStory({ ...story, language: "ta-IN" }, signature)).toBe(false);
    expect(checkStory({ ...story, title: "Another title" }, signature)).toBe(false);
    expect(checkStory({ ...story, cards: [...story.cards].reverse() }, signature)).toBe(false);
    expect(checkStory({ ...story, cards: [{ ...story.cards[0], text_english: "Changed" }, story.cards[1]] }, signature)).toBe(false);
    expect(checkStory({ ...story, cards: [{ ...story.cards[0], text_original: "बदला" }, story.cards[1]] }, signature)).toBe(false);
  });

  it("treats a malformed signature as wrong, never as an exception", () => {
    for (const signature of ["", "nope", "0".repeat(63), "z".repeat(64), null, undefined, 123]) {
      expect(() => checkStory(story, signature)).not.toThrow();
      expect(checkStory(story, signature)).toBe(false);
    }
  });

  it("uses the key it was made with", () => {
    const signature = signStory(story);
    vi.stubEnv("SARVAM_API_KEY", "another-key");
    expect(checkStory(story, signature)).toBe(false);
  });

  it.each(["", "  "])("never counts, and is never made, without a key (%j)", (key) => {
    const empty = createHmac("sha256", createHmac("sha256", key).update("nearhome visitor story v1").digest())
      .update(JSON.stringify([story.language, story.title, ...story.cards.flatMap((card) => [card.text_original, card.text_english])]))
      .digest("hex");
    vi.stubEnv("SARVAM_API_KEY", key);
    expect(checkStory(story, empty)).toBe(false);
    expect(() => signStory(story)).toThrow("no key");
  });
});
