import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Deck, type SpokenEnglish } from "@/features/kid/deck";

const story = {
  title: "A short story",
  teller: "Nani",
  language: "hi-IN",
  stopAt: 2,
  cards: [
    { position: 1, text_original: "पहला", text_english: "First line", start_seconds: 0, end_seconds: 1 },
    { position: 2, text_original: "दूसरा", text_english: null, start_seconds: 1, end_seconds: 2 },
    { position: 3, text_original: "तीसरा", text_english: "Third line", start_seconds: 2, end_seconds: 3 },
  ],
  words: [],
};

const base = {
  story,
  url: null,
  cloth: "peacock" as const,
  pictures: [createElement("div", { key: "picture" })],
  ask: null,
};

describe("English on the story cards", () => {
  it("renders exactly without the property: no In English pill or play mark", () => {
    const html = renderToStaticMarkup(createElement(Deck, base));
    expect(html).not.toContain("In English");
    expect(html).not.toContain("min-h-11");
  });

  it("renders a 44px pill below the two texts only for cards with English and an entry", () => {
    const taps: number[] = [];
    const english: SpokenEnglish = {
      cards: {
        1: { playing: false, tap: () => taps.push(1) },
        3: { playing: true, tap: () => taps.push(3) },
      },
      stop: () => undefined,
    };
    const html = renderToStaticMarkup(createElement(Deck, { ...base, english }));
    expect(html.match(/In English/g)).toHaveLength(2);
    expect(html).toMatch(/min-h-11[^"]*[^>]*>[^<]*(<svg[\s\S]*?<\/svg>)?In English/);
    // A card with English text but no entry has no button, and the card without English text none either.
    const onlyOne: SpokenEnglish = { cards: { 3: { playing: false, tap: () => undefined } }, stop: () => undefined };
    const one = renderToStaticMarkup(createElement(Deck, { ...base, english: onlyOne }));
    expect(one.match(/In English/g)).toHaveLength(1);
  });

  it("shows a story told in English once, also one saved with the same text twice", () => {
    const text = "The crow looked into the pot.";
    const english: SpokenEnglish = { cards: { 1: { playing: false, tap: () => undefined } }, stop: () => undefined };
    for (const text_english of [null, text, "  "]) {
      const told = { ...story, language: "en-IN", cards: [{ ...story.cards[0], text_original: text, text_english }] };
      const html = renderToStaticMarkup(createElement(Deck, { ...base, story: told, english }));
      expect(html.split(text), String(text_english)).toHaveLength(2);
      expect(html).toContain("In English");
    }
    // Two languages still show both lines.
    const both = renderToStaticMarkup(createElement(Deck, base));
    expect(both).toContain("First line");
    expect(both).toContain("पहला");
  });

  it("shows an empty English line as none", () => {
    const html = renderToStaticMarkup(createElement(Deck, { ...base, story: { ...story, cards: [{ ...story.cards[0], text_english: " " }] }, english: { cards: { 1: { playing: false, tap: () => undefined } }, stop: () => undefined } }));
    expect(html.split("पहला")).toHaveLength(2);
    expect(html).not.toContain("In English");
  });

  it("shows a word with no romanised form without null or a stray comma", () => {
    const withWords = {
      ...story,
      words: [
        { position: 1, word: "कौआ", romanised: null, meaning: "crow", start_seconds: 0, end_seconds: 1 },
        { position: 2, word: "पानी", romanised: "paani", meaning: "water", start_seconds: 1, end_seconds: 2 },
      ],
    };
    const html = renderToStaticMarkup(createElement(Deck, { ...base, story: withWords }));
    expect(html).toContain("crow");
    expect(html).toContain("paani, water");
    expect(html).not.toContain("null");
    expect(html).not.toContain(", crow");
  });
});
