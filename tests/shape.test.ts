import { describe, expect, it } from "vitest";

import { endsInTime, plainPlan, stopPoint, toCards, toSentences, toWords } from "@/features/story/shape";

const say = (text: string, start: number) =>
  text.split(" ").map((word, i) => ({ text: word, start: start + i * 0.5, end: start + i * 0.5 + 0.4 }));

const spoken = [
  ...say("एक कौआ था।", 0),
  ...say("उसे बहुत प्यास लगी थी।", 2),
  ...say("घड़े में पानी बहुत कम था।", 5),
  ...say("फिर उसने कंकड़ डाले।", 9),
  ...say("पानी ऊपर आ गया।", 12),
];
const sentences = toSentences(spoken);

it("shows the child only what is over by the stop point, give or take rounding", () => {
  expect(endsInTime(12.5, 12.5)).toBe(true);
  expect(endsInTime(0.8, 0.7)).toBe(true);
  expect(endsInTime(12.61, 12.5)).toBe(false);
  expect(endsInTime(20, 12.5)).toBe(false);
});

describe("sentences", () => {
  it("splits at Indian and Latin full stops", () => {
    expect(sentences.map((s) => s.text)).toEqual(["एक कौआ था।", "उसे बहुत प्यास लगी थी।", "घड़े में पानी बहुत कम था।", "फिर उसने कंकड़ डाले।", "पानी ऊपर आ गया।"]);
  });

  it("splits at a long pause when there is no punctuation", () => {
    expect(toSentences([...say("one two three four", 0), ...say("five six", 5)])).toHaveLength(2);
  });

  it("copes with words that have no time", () => {
    const [only] = toSentences([{ text: "क", start: 1, end: 2 }, { text: "ख", start: null, end: null }, { text: "ग", start: 3, end: 4 }]);
    expect(only.words[1]).toEqual({ text: "ख", start: 2, end: 2 });
    expect(only.end).toBe(4);
  });

  it("returns nothing for silence", () => {
    expect(toSentences([])).toEqual([]);
    expect(toSentences([{ text: " ", start: 0, end: 1 }])).toEqual([]);
  });
});

describe("the ending", () => {
  const plan = { title: "The thirsty crow", ending_starts_at: 3, cards: [{ from: 0, to: 1, key: 1 }, { from: 2, to: 4, key: 4 }, { from: 4, to: 4, key: 4 }], words: [] };

  it("stops bedtime before the ending", () => {
    expect(stopPoint(plan, sentences)).toBe(7.9);
  });

  it("never puts the ending on a card", () => {
    const cards = toCards(plan, sentences);
    expect(cards).toHaveLength(2);
    expect(cards[1]).toMatchObject({ text_original: "घड़े में पानी बहुत कम था।", end_seconds: 7.9 });
  });

  it("plays to the end when no ending was told", () => {
    expect(stopPoint({ ...plan, ending_starts_at: null }, sentences)).toBe(sentences[4].end);
  });

  it("ignores an ending at the first sentence or out of range", () => {
    expect(stopPoint({ ...plan, ending_starts_at: 0 }, sentences)).toBe(sentences[4].end);
    expect(stopPoint({ ...plan, ending_starts_at: 99 }, sentences)).toBe(sentences[4].end);
  });
});

describe("cards", () => {
  it("fixes overlaps, wrong order and a key outside the card", () => {
    const cards = toCards({ title: "", ending_starts_at: null, words: [], cards: [{ from: 2, to: 9, key: 0 }, { from: 0, to: 2, key: 1 }] }, sentences);
    expect(cards.map((c) => [c.position, c.text_original])).toEqual([[1, sentences[1].text], [2, sentences[3].text]]);
  });

  it("plain plan covers every sentence once", () => {
    const many = toSentences(Array.from({ length: 13 }, (_, i) => say("a b.", i * 3)).flat());
    const { cards } = plainPlan(many);
    expect(cards).toHaveLength(5);
    expect(cards.flatMap((c) => Array.from({ length: c.to - c.from + 1 }, (_, i) => c.from + i))).toEqual(many.map((_, i) => i));
    expect(plainPlan(sentences.slice(0, 2)).cards).toHaveLength(2);
  });
});

describe("words", () => {
  const word = (w: string) => ({ word: w, romanised: "x", meaning: "y" });
  const plan = (words: ReturnType<typeof word>[]) => ({ title: "", ending_starts_at: 3, cards: [], words });

  it("keeps words that were really said, with their time", () => {
    expect(toWords(plan([word("था")]), sentences)).toEqual([{ position: 1, word: "था", romanised: "x", meaning: "y", start_seconds: 1, end_seconds: 1.4 }]);
  });

  it("drops invented words, repeats and words from the ending", () => {
    expect(toWords(plan([word("हाथी"), word("कंकड़"), word("प्यास"), word("प्यास")]), sentences).map((w) => w.word)).toEqual(["प्यास"]);
  });
});
