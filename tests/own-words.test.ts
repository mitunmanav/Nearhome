import { describe, expect, it } from "vitest";

import { ownWords } from "@/features/story/own-words";
import { makeCards } from "@/features/story/pipeline";
import type { StoryPlan } from "@/features/story/plan";
import { isGoodPlan, type Sentence } from "@/features/story/shape";
import { SarvamError, type SarvamRequest } from "@/lib/sarvam/client";

const sentences = (list: [string, number][]): Sentence[] => [
  {
    text: list.map(([text]) => text).join(" "),
    words: list.map(([text, start]) => ({ text, start, end: start + 0.5 })),
    start: list[0][1],
    end: list[list.length - 1][1] + 0.5,
  },
];

const planOf = (words: { word: string; meaning: string }[] = [], ending: number | null = null): StoryPlan => ({
  title: "A story",
  ending_starts_at: ending,
  cards: [{ from: 0, to: 0, key: 0 }],
  words: words.map((item) => ({ ...item, romanised: "x" })),
});

function fakeTranslate(answer: (text: string) => string | Error) {
  const calls: string[] = [];
  const request: SarvamRequest = async (path, _reply, options) => {
    expect(path).toBe("/translate");
    const text = (options?.body as { input: string }).input;
    calls.push(text);
    const result = answer(text);
    if (result instanceof Error) throw result;
    return { translated_text: result } as never;
  };
  return { calls, request };
}

describe("words for a language the planner doesn't know", () => {
  it("picks words from the recording, puts the plan's matches first, and orders them as spoken", async () => {
    const spoken = sentences([
      ["পানী", 0],
      ["খায়", 1],
      ["মানুহ", 2],
      ["ৰাম", 3],
      ["পানী", 4],
      ["খায়", 5],
      ["মানুহ", 6],
      ["পানী", 7],
    ]);
    const { request } = fakeTranslate((text) => ({ পানী: "water.", খায়: "eat", মানুহ: "people", ৰাম: "Ram" })[text] ?? "");
    const words = await ownWords(request, planOf([{ word: "Ram", meaning: "a name" }]), spoken, "as-IN");
    expect(words).toEqual([
      { position: 1, word: "পানী", romanised: null, meaning: "water", start_seconds: 0, end_seconds: 0.5 },
      { position: 2, word: "মানুহ", romanised: null, meaning: "people", start_seconds: 2, end_seconds: 2.5 },
      { position: 3, word: "ৰাম", romanised: null, meaning: "Ram", start_seconds: 3, end_seconds: 3.5 },
    ]);
  });

  it("drops little words, lines without Latin letters, long answers, and repeats", async () => {
    const spoken = sentences([
      ["পানী", 0],
      ["খায়", 1],
      ["মানুহ", 2],
      ["ৰাম", 3],
      ["কথা", 4],
      ["নদী", 5],
    ]);
    const answers: Record<string, string> = {
      পানী: "the.",
      খায়: "one two three four",
      মানুহ: "पानी",
      ৰাম: "ৰাম",
      কথা: "water.",
      নদী: "water",
    };
    const { request } = fakeTranslate((text) => answers[text] ?? "");
    const words = await ownWords(request, planOf(), spoken, "as-IN");
    expect(words.map((word) => [word.word, word.meaning])).toEqual([["কথা", "water"]]);
  });

  it("returns no words when every English is refused", async () => {
    const spoken = sentences([["পানী", 0], ["খায়", 1]]);
    const { request } = fakeTranslate(() => "the");
    expect(await ownWords(request, planOf(), spoken, "as-IN")).toEqual([]);
  });

  it("drops only a word whose translation is a SarvamError", async () => {
    const spoken = sentences([["পানী", 0], ["খায়", 1], ["মানুহ", 2]]);
    const { calls, request } = fakeTranslate((text) => (text === "খায়" ? new SarvamError("no_credit") : ({ পানী: "water", মানুহ: "people" }[text] ?? "")));
    const words = await ownWords(request, planOf(), spoken, "as-IN");
    expect(calls).toHaveLength(3);
    expect(words.map((word) => [word.word, word.meaning])).toEqual([
      ["পানী", "water"],
      ["মানুহ", "people"],
    ]);
  });

  it("asks Translate for at most 8 words, one at a time each", async () => {
    const list = ["পানী", "মানুহ", "খায়ের", "ৰামেন", "কথাটো", "নদীৰ", "ঘৰত", "ফুলত", "পাখি", "মাছত"];
    const spoken = sentences(list.map((text, i) => [text, i]));
    let n = 0;
    const { calls, request } = fakeTranslate(() => `word${++n}`);
    await ownWords(request, planOf(), spoken, "as-IN");
    expect(calls).toHaveLength(8);
  });

  it("takes only words before the ending", async () => {
    const spoken: Sentence[] = [
      { text: "পানী", words: [{ text: "পানী", start: 0, end: 0.5 }], start: 0, end: 0.5 },
      { text: "মানুহ", words: [{ text: "মানুহ", start: 1, end: 1.5 }], start: 1, end: 1.5 },
    ];
    const { calls, request } = fakeTranslate((text) => (text === "পানী" ? "water" : "people"));
    const words = await ownWords(request, planOf([], 1), spoken, "as-IN");
    expect(calls).toEqual(["পানী"]);
    expect(words.map((word) => word.word)).toEqual(["পানী"]);
  });

  it("makes a plan good without words when asked, and still needs words by default", () => {
    const spoken = sentences([["পানী", 0]]);
    const plan = planOf();
    expect(isGoodPlan(plan, spoken)).toBe(false);
    expect(isGoodPlan(plan, spoken, false)).toBe(true);
    expect(isGoodPlan(plan, spoken, false)).toBe(true);
  });
});

describe("a story in Assamese", () => {
  it("asks 105B only once, and makes the three words from the recording", async () => {
    const words = ["পানী", "খায়", "মানুহ", "পানী"].map((text, i) => ({ text, start: i, end: i + 0.5 }));
    const calls: string[] = [];
    const request: SarvamRequest = async (path, _reply, options) => {
      calls.push(path);
      if (path === "/translate") return { translated_text: `EN(${(options?.body as { input: string }).input})` } as never;
      if (path === "/v2/chat/completions") {
        const plan = { title: "The thirsty crow", ending_starts_at: null, cards: [{ from: 0, to: 0, key: 0 }], words: [{ word: "water", romanised: "pani", meaning: "water" }] };
        return { choices: [{ message: { content: JSON.stringify(plan) } }] } as never;
      }
      throw new Error(`unexpected ${path}`);
    };
    const made = await makeCards(request, { text: "…", words }, "as-IN");
    expect(calls.filter((path) => path === "/v2/chat/completions")).toHaveLength(1);
    expect(made.words).toHaveLength(3);
    expect(made.words.every((word) => word.romanised === null)).toBe(true);
    expect(made.words.map((word) => word.start_seconds)).toEqual([0, 1, 2]);
  });
});
