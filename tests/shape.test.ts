import { describe, expect, it } from "vitest";

import type { StoryPlan } from "@/features/story/plan";
import { comparePlans, coversEnough, endsInTime, isGoodPlan, plainPlan, stopPoint, toCards, toSentences, toSpans, toWords, type Sentence } from "@/features/story/shape";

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
const cardsOf = (plan: StoryPlan, from: Sentence[]) => toCards(toSpans(plan, from), from);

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

  describe("a sentence without a full stop", () => {
    /** `count` words, 0.1 seconds apart. `comma` and `breath` are the number of the word before the mark or the longer pause. */
    const run = (count: number, { comma = 0, mark = ",", breath = 0, pause = 0.35 } = {}) => {
      let at = 0;
      return Array.from({ length: count }, (_, i) => {
        const start = at;
        at += 0.5 + (i + 1 === breath ? pause - 0.1 : 0);
        return { text: `w${i + 1}${i + 1 === comma ? mark : ""}`, start, end: start + 0.4 };
      });
    };
    const lengths = (words: ReturnType<typeof run>) => toSentences(words).map((s) => s.words.length);

    it("stays whole with 35 words and no mark", () => {
      expect(lengths(run(35))).toEqual([35]);
    });

    it("ends at a comma, a semicolon or a dash from 30 words on, never at an earlier one", () => {
      for (const mark of [",", ";", "–", "،"]) expect(lengths(run(45, { comma: 33, mark })), mark).toEqual([33, 12]);
      expect(lengths(run(45, { comma: 12 }))).toEqual([45]);
    });

    it("ends at a short breath from 30 words on", () => {
      expect(lengths(run(45, { breath: 34 }))).toEqual([34, 11]);
      expect(lengths(run(45, { breath: 34, pause: 0.3 }))).toEqual([45]);
      expect(lengths(run(45, { breath: 20 }))).toEqual([45]);
    });

    it("ends after 60 words in any case", () => {
      expect(lengths(run(70))).toEqual([60, 10]);
    });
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
    const cards = cardsOf(plan, sentences);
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
    const cards = cardsOf({ title: "", ending_starts_at: null, words: [], cards: [{ from: 2, to: 9, key: 0 }, { from: 0, to: 2, key: 1 }] }, sentences);
    expect(cards.map((c) => [c.position, c.text_original])).toEqual([[1, sentences.slice(0, 3).map((s) => s.text).join(" ")], [2, sentences.slice(3).map((s) => s.text).join(" ")]]);
  });

  /** `lengths` are the numbers of words of the sentences. */
  const story = (...lengths: number[]) => toSentences(lengths.flatMap((n, i) => say([...Array.from({ length: n - 1 }, (_, w) => `s${i}w${w}`), "end."].join(" "), i * 20)));
  const planned = (...cards: StoryPlan["cards"]): StoryPlan => ({ title: "", ending_starts_at: null, words: [], cards });

  it("shows all of a short story, also when the plan has too few cards", () => {
    const short = story(8, 8, 5, 3, 5, 7, 13);
    const spans = toSpans(planned({ from: 0, to: 3, key: 3 }, { from: 4, to: 6, key: 4 }), short);
    const shown = spans.flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, i) => first + i));
    expect(shown).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(spans.length).toBeGreaterThan(2);
    expect(spans.length).toBeLessThanOrEqual(5);
  });

  it("plays everything between the first and the last card, without a gap or a repeat", () => {
    const long = story(...Array.from({ length: 40 }, () => 12));
    const spans = toSpans(planned({ from: 0, to: 39, key: 30 }), long);
    expect(spans).toHaveLength(5);
    expect(spans[0].from).toBe(0);
    expect(spans[4].to).toBe(39);
    for (const [i, span] of spans.entries()) if (i) expect(span.from).toBe(spans[i - 1].to + 1);
  });

  it("keeps the sentence that matters most when a card can't show everything", () => {
    const long = story(...Array.from({ length: 25 }, () => 12));
    const five = [0, 5, 10, 15, 20].map((from) => ({ from, to: from + 4, key: from + 2 }));
    expect(toSpans(planned(...five), long).map((s) => [s.first, s.last])).toEqual([[2, 2], [7, 7], [12, 12], [17, 17], [22, 22]]);
  });

  it("never cuts a sentence, and never makes a card too long when it could be split", () => {
    const spans = toSpans(planned({ from: 0, to: 2, key: 0 }), story(28, 15, 15));
    expect(spans.map((s) => [s.from, s.to])).toEqual([[0, 0], [1, 1], [2, 2]]);
  });

  it("does not let a split bring back the ending", () => {
    const spans = toSpans({ ...planned({ from: 0, to: 5, key: 1 }), ending_starts_at: 4 }, story(12, 12, 12, 12, 12, 12));
    expect(Math.max(...spans.map((s) => s.to))).toBe(3);
  });

  it("plain plan covers every sentence once", () => {
    const many = toSentences(Array.from({ length: 13 }, (_, i) => say("a b.", i * 3)).flat());
    const { cards } = plainPlan(many);
    expect(cards).toHaveLength(5);
    expect(cards.flatMap((c) => Array.from({ length: c.to - c.from + 1 }, (_, i) => c.from + i))).toEqual(many.map((_, i) => i));
    expect(plainPlan(sentences.slice(0, 2)).cards).toHaveLength(2);
  });
});

describe("plans", () => {
  const word = (w: string) => ({ word: w, romanised: "x", meaning: "y" });
  const good: StoryPlan = {
    title: "The thirsty crow",
    ending_starts_at: 3,
    cards: [{ from: 0, to: 1, key: 1 }, { from: 2, to: 2, key: 2 }],
    words: [word("कौआ"), word("प्यास"), word("पानी")],
  };

  it("is good when cards cover enough, 3 words are there and the title has a Latin letter", () => {
    expect(isGoodPlan(good, sentences)).toBe(true);
    expect(isGoodPlan({ ...good, cards: [] }, sentences)).toBe(false);
    expect(isGoodPlan({ ...good, cards: [{ from: 0, to: 0, key: 0 }] }, sentences)).toBe(false);
    expect(isGoodPlan({ ...good, title: "..." }, sentences)).toBe(false);
    expect(isGoodPlan({ ...good, words: good.words.slice(0, 2) }, sentences)).toBe(false);
    expect(coversEnough({ ...good, ending_starts_at: 2, cards: [{ from: 0, to: 0, key: 0 }] }, sentences)).toBe(false);
    expect(coversEnough({ ...good, ending_starts_at: 2, cards: [{ from: 0, to: 1, key: 1 }] }, sentences)).toBe(true);
  });

  it("doesn't trust a plan whose ending starts at the first sentence", () => {
    const atOnce = { ...good, ending_starts_at: 0, cards: [{ from: 0, to: 4, key: 1 }] };
    expect(isGoodPlan(atOnce, sentences)).toBe(false);
    expect(comparePlans({ ...good, title: "...", words: [], cards: [] }, atOnce, sentences)).toBeGreaterThan(0);
    // When both say it, the usual order counts again.
    expect(comparePlans(atOnce, { ...atOnce, title: "..." }, sentences)).toBeGreaterThan(0);
  });

  it("asks only for as many words as a tiny story has", () => {
    const tiny = toSentences(say("one two.", 0));
    expect(isGoodPlan({ title: "Tiny", ending_starts_at: null, cards: [{ from: 0, to: 0, key: 0 }], words: [word("one"), word("two")] }, tiny)).toBe(true);
  });

  it("prefers enough cards, then more words, then a readable title", () => {
    const coveredOneWord = { ...good, words: [word("कौआ")] };
    expect(comparePlans(coveredOneWord, { ...good, cards: [{ from: 0, to: 0, key: 0 }] }, sentences)).toBeGreaterThan(0);
    expect(comparePlans(good, coveredOneWord, sentences)).toBeGreaterThan(0);
    expect(comparePlans(good, { ...good, title: "..." }, sentences)).toBeGreaterThan(0);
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
