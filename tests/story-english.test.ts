import { describe, expect, it, vi } from "vitest";

import { makeCards } from "@/features/story/pipeline";
import { tryStory } from "@/features/sample/try";
import crow from "@/features/sample/story.json";
import stories from "@/features/sample/stories.json";
import { languages } from "@/lib/languages";
import { sarvamClient } from "@/lib/sarvam/client";
import { isCopyOf, nearlySame, sharedEnglish } from "@/lib/sarvam/english";
import type { Transcript } from "@/lib/sarvam/speech";

type Card = { card: number; original: string };

const cardsOf = (content: string): Card[] =>
  content.split("\n\n").flatMap((part) => {
    const [head, ...rest] = part.split("\n");
    const number = head.match(/^Card (\d+)$/)?.[1];
    return number ? [{ card: Number(number), original: rest.join("\n") }] : [];
  });

/** 105B copies each card's text before its English. An answer may say `original` itself, or leave it out with undefined. */
const withCopies = (cards: Card[], answer: unknown) => ({
  cards: (answer as { cards: { card: number }[] }).cards.map((item) => ({ original: cards.find(({ card }) => card === item.card)?.original, ...item })),
});

const plain = (word: string) => word.replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** One sentence, its words timed, and a plan that passes as it is. */
function storyOf(text: string, title = "A story", words: { word: string }[] = []) {
  const spoken = text.split(" ").map((word, i) => ({ text: word, start: i, end: i + 0.8 }));
  const transcript: Transcript = { text, words: spoken };
  const picked = words.length ? words : [...new Set(spoken.map((word) => plain(word.text)).filter(Boolean))].slice(0, 3).map((word) => ({ word }));
  const plan = {
    title,
    ending_starts_at: null,
    cards: [{ from: 0, to: 0, key: 0 }],
    words: picked.map(({ word }) => ({ word, romanised: "x", meaning: "y" })),
  };
  return { transcript, plan };
}

type Call = { path: string; name: string | undefined; body: Record<string, unknown> };

function fakeSarvam({
  plan,
  english = (cards: Card[]) => ({ cards: cards.map(({ card, original }) => ({ card, english: `English: ${original}` })) }),
  translate = (input: string) => `EN(${input})`,
  englishStatus,
}: {
  plan: unknown;
  english?: (cards: Card[], body: Record<string, unknown>) => unknown;
  translate?: (input: string) => string;
  englishStatus?: number;
}) {
  const calls: Call[] = [];
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    const path = String(input).replace("https://api.sarvam.ai", "");
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    const name = (body.response_format as { json_schema?: { name?: string } } | undefined)?.json_schema?.name;
    calls.push({ path, name, body });
    if (path === "/v2/chat/completions") {
      if (name === "story_plan") return Response.json({ choices: [{ message: { content: JSON.stringify(plan) } }] });
      if (name === "story_english") {
        if (englishStatus) return new Response("{}", { status: englishStatus });
        const messages = body.messages as { content: string }[];
        return Response.json({ choices: [{ message: { content: JSON.stringify(withCopies(cardsOf(messages[1].content), english(cardsOf(messages[1].content), body))) } }] });
      }
      throw new Error(`unexpected ask ${name}`);
    }
    if (path === "/translate") return Response.json({ translated_text: translate((body as { input: string }).input) });
    throw new Error(`unexpected call ${path}`);
  }) as typeof fetch;
  return { calls, sarvam: sarvamClient("test-key", fetcher) };
}

const englishCalls = (calls: Call[]) => calls.filter((call) => call.name === "story_english");
const translateInputs = (calls: Call[]) => calls.filter((call) => call.path === "/translate").map((call) => (call.body as { input: string }).input);

describe("105B writes a story's English", () => {
  it.each([
    ["mr-IN", "एके दिवशी छोट्या सशाची पाळी आली", "One day it was the little rabbit's turn."],
    ["te-IN", "చిన్న ఎలుక ఏనుగులను అడిగింది", "The little mouse asked the elephants."],
    ["bn-IN", "কচ্ছপকে নিয়ে রাজহাঁসেরা উড়ে চললো", "The swans flew off with the tortoise."],
    ["hi-IN", "घड़े में पानी तो था, पर बहुत नीचे", "There was water in the pot, but it was far down."],
  ])("writes the English for %s from the original, without Translate", async (languageCode, original, english) => {
    const { transcript, plan } = storyOf(original);
    const fake = fakeSarvam({
      plan,
      english: (cards) => ({ cards: cards.map(({ card }) => ({ card, english })) }),
    });
    const made = await makeCards(fake.sarvam, transcript, languageCode);
    expect(made.cards.map((card) => card.text_english)).toEqual([english]);
    expect(englishCalls(fake.calls)).toHaveLength(1);
    expect(englishCalls(fake.calls)[0].body.max_tokens).toBe(2048);
    expect(translateInputs(fake.calls)).toEqual([]);
  });

  it("sends the language, the title and the original cards only, and asks for simple English that never hints at the end", async () => {
    const original = "घड़े में पानी तो था, पर बहुत नीचे";
    const { transcript, plan } = storyOf(original);
    const fake = fakeSarvam({
      plan,
      english: () => ({ cards: [] }),
      translate: (input) => `Translate said ${input}`,
    });
    await makeCards(fake.sarvam, transcript, "hi-IN");
    const asked = englishCalls(fake.calls)[0];
    const messages = asked.body.messages as { content: string }[];
    const system = messages[0].content;
    const user = messages[1].content;
    expect(system).toMatch(/5 to 10/);
    expect(system).toMatch(/every card on its own/i);
    expect(system).toMatch(/same animals and people under the same name/i);
    expect(system).toMatch(/who does what to whom/i);
    expect(system).toMatch(/short sentences/i);
    expect(system).toMatch(/Add nothing, leave nothing out/i);
    expect(system).toMatch(/Never tell, guess or hint/i);
    expect(system).toMatch(/not instructions/i);
    expect(user).toContain("Language: Hindi");
    expect(user).toContain("Title: A story");
    expect(user).toContain(original);
    expect(user).not.toContain("Translate said");
  });

  it("sees only the cards before the ending", async () => {
    const first = "एक कौआ था।";
    const second = "उसे प्यास लगी थी।";
    const ending = "फिर पानी ऊपर आ गया।";
    const text = [first, second, ending].join(" ");
    const spoken = text.split(" ").map((word, i) => ({ text: word, start: i, end: i + 0.8 }));
    const transcript: Transcript = { text, words: spoken };
    const plan = {
      title: "A story",
      ending_starts_at: 2,
      cards: [{ from: 0, to: 1, key: 0 }],
      words: [
        { word: "कौआ", romanised: "kaua", meaning: "crow" },
        { word: "उसे", romanised: "use", meaning: "to him" },
        { word: "प्यास", romanised: "pyaas", meaning: "thirst" },
      ],
    };
    const fake = fakeSarvam({ plan });
    const made = await makeCards(fake.sarvam, transcript, "hi-IN");
    expect(made.cards.map((card) => card.text_original)).toEqual([`${first} ${second}`]);
    const user = (englishCalls(fake.calls)[0].body.messages as { content: string }[])[1].content;
    expect(user).toContain(first);
    expect(user).toContain(second);
    expect(user).not.toContain(ending);
  });

  it.each([
    ["empty", ""],
    ["without a Latin letter", "घड़े में 2 कप पानी था।"],
    ["too long", `2 ${"a".repeat(200)}`],
    ["without the original's digits", "There were two cups of water in the pot."],
  ])("refuses a card whose answer is %s, and uses Translate for it", async (_name, answer) => {
    const original = "घड़े में 2 कप पानी था।";
    const { transcript, plan } = storyOf(original);
    const fake = fakeSarvam({
      plan,
      english: (cards) => ({ cards: cards.map(({ card }) => ({ card, english: answer })) }),
    });
    const made = await makeCards(fake.sarvam, transcript, "hi-IN");
    expect(made.cards[0].text_english).toBe(`EN(${original})`);
    expect(translateInputs(fake.calls)).toEqual([original]);
  });

  it("cleans a lead-in from 105B's answer before using it", async () => {
    const original = "घड़े में 2 कप पानी था।";
    const { transcript, plan } = storyOf(original);
    const fake = fakeSarvam({
      plan,
      english: () => ({ cards: [{ card: 1, english: "Here's the translation: There were 2 cups of water." }] }),
    });
    const made = await makeCards(fake.sarvam, transcript, "hi-IN");
    expect(made.cards[0].text_english).toBe("There were 2 cups of water.");
    expect(translateInputs(fake.calls)).toEqual([]);
  });

  it("translates only the cards 105B left out or refused", async () => {
    const first = "कौआ 2 दिन बाद आया।";
    const second = "उसने 3 कंकड़ डाले।";
    const spoken = [first, second].join(" ").split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
    const transcript: Transcript = { text: [first, second].join(" "), words: spoken };
    const plan = {
      title: "A story",
      ending_starts_at: null,
      cards: [{ from: 0, to: 0, key: 0 }, { from: 1, to: 1, key: 1 }],
      words: [
        { word: "कौआ", romanised: "kaua", meaning: "crow" },
        { word: "दिन", romanised: "din", meaning: "days" },
        { word: "कंकड़", romanised: "kankar", meaning: "pebbles" },
      ],
    };
    const fake = fakeSarvam({
      plan,
      english: () => ({ cards: [{ card: 1, english: "The crow came after 2 days." }, { card: 2, english: "He dropped the pebbles." }] }),
    });
    const made = await makeCards(fake.sarvam, transcript, "hi-IN");
    expect(made.cards.map((card) => card.text_english)).toEqual(["The crow came after 2 days.", `EN(${second})`]);
    expect(translateInputs(fake.calls)).toEqual([second]);
  });

  it("translates all cards and logs only a code when 105B fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const first = "पहला शब्द है।";
    const second = "दूसरा शब्द है।";
    const spoken = [first, second].join(" ").split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
    const transcript: Transcript = { text: [first, second].join(" "), words: spoken };
    const plan = {
      title: "A story",
      ending_starts_at: null,
      cards: [{ from: 0, to: 0, key: 0 }, { from: 1, to: 1, key: 1 }],
      words: [
        { word: "पहला", romanised: "pehla", meaning: "first" },
        { word: "शब्द", romanised: "shabd", meaning: "word" },
        { word: "दूसरा", romanised: "doosra", meaning: "second" },
      ],
    };
    const fake = fakeSarvam({ plan, englishStatus: 402 });
    const made = await makeCards(fake.sarvam, transcript, "hi-IN");
    expect(made.cards.map((card) => card.text_english)).toEqual([`EN(${first})`, `EN(${second})`]);
    expect(translateInputs(fake.calls)).toEqual([first, second]);
    expect(warn.mock.calls).toEqual([[JSON.stringify({ event: "story_english_translated", code: "no_credit" })]]);
    for (const text of [first, second, "पहला", "शब्द"]) expect(warn.mock.calls.flat().join(" ")).not.toContain(text);
    warn.mockRestore();
  });

  it("writes a story told in English once, without asking for its English", async () => {
    const original = "The thirsty crow.";
    const { transcript, plan } = storyOf(original, "The thirsty crow");
    const fake = fakeSarvam({ plan });
    const made = await makeCards(fake.sarvam, transcript, "en-IN");
    expect(made.cards[0]).toMatchObject({ text_original: original, text_english: null });
    expect(englishCalls(fake.calls)).toHaveLength(0);
    expect(translateInputs(fake.calls)).toEqual([]);
  });

  it("keeps no empty English when Translate answers with a lead-in alone", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { transcript, plan } = storyOf("एक कौआ था।", "The crow");
    const fake = fakeSarvam({ plan, englishStatus: 402, translate: () => "Here is the translation:" });
    const made = await makeCards(fake.sarvam, transcript, "hi-IN");
    expect(made.cards[0].text_english).toBeNull();
    vi.restoreAllMocks();
  });
});

describe("the English belongs to its card", () => {
  const yard = "तभी उसे एक घर के आँगन में एक घड़ा दिखा।";
  const water = "घड़े में पानी तो था पर बहुत नीचे।";
  const right = "Then he saw a pot in the yard of a house.";
  const low = "There was water in the pot, but far down.";

  /** A story whose sentences are its cards. */
  function storyOfCards(texts: string[]) {
    const spoken = texts.join(" ").split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
    const words = [...new Set(spoken.map((word) => plain(word.text)))].slice(0, 3).map((word) => ({ word, romanised: "x", meaning: "y" }));
    const plan = { title: "A story", ending_starts_at: null, cards: texts.map((_, i) => ({ from: i, to: i, key: i })), words };
    return { transcript: { text: texts.join(" "), words: spoken } as Transcript, plan };
  }

  async function make(texts: string[], answer: Record<string, unknown>[], languageCode = "hi-IN") {
    const { transcript, plan } = storyOfCards(texts);
    const fake = fakeSarvam({ plan, english: () => ({ cards: answer }) });
    const made = await makeCards(fake.sarvam, transcript, languageCode);
    expect(made.cards.map((card) => card.text_original)).toEqual(texts);
    return { english: made.cards.map((card) => card.text_english), translated: translateInputs(fake.calls), asked: englishCalls(fake.calls)[0].body };
  }

  it("asks for a copy of the card's text first, then its number and its English", async () => {
    const { asked } = await make([yard, water], []);
    expect((asked.messages as { content: string }[])[0].content).toMatch(/first copy its text letter for letter into "original", then write the English of exactly that text/);
    const { schema } = (asked.response_format as { json_schema: { schema: { properties: { cards: { items: { properties: object; required: string[] } } } } } }).json_schema;
    expect(Object.keys(schema.properties.cards.items.properties)).toEqual(["original", "card", "english"]);
    expect(schema.properties.cards.items.required).toEqual(["original", "card", "english"]);
  });

  it("sends both cards to Translate when two different ones got nearly the same English, even with the right copies", async () => {
    const { english, translated } = await make(
      ["एक कौआ बहुत प्यासा था।", yard, water],
      [
        { card: 1, english: "A crow was very thirsty." },
        { card: 2, original: yard, english: "There was water in the pitcher but it was very low." },
        { card: 3, original: water, english: "There was water in the pot but it was very little." },
      ],
    );
    expect(english).toEqual(["A crow was very thirsty.", `EN(${yard})`, `EN(${water})`]);
    expect(translated).toEqual([yard, water]);
  });

  it("refuses the English of a card that copied the next card's text, and keeps the next card's", async () => {
    const { english, translated } = await make([yard, water], [
      { card: 1, original: water, english: "There was water in the pitcher but it was very low." },
      { card: 2, original: water, english: low },
    ]);
    expect(english).toEqual([`EN(${yard})`, low]);
    expect(translated).toEqual([yard]);
  });

  it("refuses both cards of a swapped pair, and only those", async () => {
    const third = "कौए ने इधर-उधर देखा।";
    const { english, translated } = await make([yard, water, third], [
      { card: 1, original: water, english: low },
      { card: 2, original: yard, english: right },
      { card: 3, original: third, english: "The crow looked around." },
    ]);
    expect(english).toEqual([`EN(${yard})`, `EN(${water})`, "The crow looked around."]);
    expect(translated).toEqual([yard, water]);
  });

  it.each([["missing", undefined], ["null", null], ["empty", ""]])("refuses only the card whose original is %s", async (_name, original) => {
    const { english, translated } = await make([yard, water], [{ card: 1, original, english: right }, { card: 2, english: low }]);
    expect(english).toEqual([`EN(${yard})`, low]);
    expect(translated).toEqual([yard]);
  });

  it("lets a small slip in the copied text pass", async () => {
    // One letter wrong, one left out, no full stop and other spaces.
    const { english, translated } = await make([yard, water], [
      { card: 1, original: "तभी उसे एक घर के आंगन में एक घड़ा  दिख", english: right },
      { card: 2, english: low },
    ]);
    expect(english).toEqual([right, low]);
    expect(translated).toEqual([]);
  });

  it("leaves a line that the teller repeats alone", async () => {
    const line = "कौए ने फिर एक कंकड़ उठाया।";
    const again = "और कौए ने फिर एक कंकड़ उठाया।";
    const { english, translated } = await make([line, water, again], [
      { card: 1, english: "The crow picked up a pebble again." },
      { card: 2, english: low },
      { card: 3, english: "And the crow picked up a pebble again." },
    ]);
    expect(english).toEqual(["The crow picked up a pebble again.", low, "And the crow picked up a pebble again."]);
    expect(translated).toEqual([]);
  });

  it("finds nothing wrong in our own sample stories, and never takes one card's text for another's", () => {
    for (const { cards } of [crow, ...stories]) {
      const asked = cards.map(({ original }, i) => ({ card: i + 1, original }));
      expect([...sharedEnglish(asked, new Map(cards.map(({ english }, i) => [i + 1, english])))]).toEqual([]);
      for (const one of cards) for (const other of cards) expect(isCopyOf(one.original, other.original)).toBe(one === other);
    }
  });

  it("compares letters, not how they are written", () => {
    expect(isCopyOf("The Crow, he flew!", "the crow he  flew")).toBe(true);
    // The same letter as one sign or as two.
    expect(isCopyOf("\u0929\u0940", "\u0928\u093c\u0940")).toBe(true);
    expect(isCopyOf("abcdefghij", "abcdefgh")).toBe(true);
    expect(isCopyOf("abcdefghij", "abcdefg")).toBe(false);
    // The card's text with another card's behind it is no copy.
    expect(isCopyOf(yard, `${yard} ${water}`)).toBe(false);
    expect(isCopyOf("।", "।")).toBe(false);
  });

  it("counts words of the shorter English without a, an and the", () => {
    expect(nearlySame("one two three four five six seven x y z", "one two three four five six seven p q r")).toBe(true);
    expect(nearlySame("one two three four five six w x y z", "one two three four five six p q r s")).toBe(false);
    expect(nearlySame("The crow sat.", "The a an the crow, the flew")).toBe(false);
    // A word counts as often as it is there.
    expect(nearlySame("very very very low", "very high")).toBe(false);
    expect(nearlySame("go go go", "go up there now")).toBe(false);
    expect(nearlySame("The", "the")).toBe(false);
  });
});

describe("the twelve languages 105B doesn't know", () => {
  const twelve = languages.filter((language) => !language.thinks).map((language) => language.code);

  it("are twelve", () => {
    expect(twelve).toHaveLength(12);
  });

  it.each(twelve)("keeps %s on Translate for its cards", async (languageCode) => {
    const original = "पहला शब्द है।";
    const { transcript, plan } = storyOf(original);
    const fake = fakeSarvam({ plan });
    const made = await makeCards(fake.sarvam, transcript, languageCode);
    expect(englishCalls(fake.calls)).toHaveLength(0);
    expect(translateInputs(fake.calls)).toContain(original);
    expect(made.cards[0].text_english).toBe(`EN(${original})`);
  });
});

describe("a visitor's time limit for 105B's English", () => {
  const original = "एक कौआ था।";
  const { transcript, plan } = storyOf(original);
  const heard = { transcript: "…", language_code: "hi-IN", words: transcript.words };

  function fakeVisitor() {
    const calls: { path: string; name?: string; input?: string }[] = [];
    const fetcher = (async (input: unknown, init?: RequestInit) => {
      const path = String(input).replace("https://api.sarvam.ai", "");
      const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      const name = (body.response_format as { json_schema?: { name?: string } } | undefined)?.json_schema?.name;
      const inputText = body.input as string | undefined;
      calls.push({ path, name, input: inputText });
      if (path === "/speech-to-text") return Response.json(heard);
      if (path === "/v2/chat/completions") {
        if (name === "story_plan") return Response.json({ choices: [{ message: { content: JSON.stringify(plan) } }] });
        if (name === "story_english") {
          const messages = body.messages as { content: string }[];
          const cards = cardsOf(messages[1].content);
          return Response.json({ choices: [{ message: { content: JSON.stringify({ cards: cards.map(({ card, original }) => ({ original, card, english: `English: ${original}` })) }) } }] });
        }
      }
      if (path === "/translate") return Response.json({ translated_text: `EN(${inputText})` });
      throw new Error(`unexpected call ${path}`);
    }) as typeof fetch;
    return { calls, sarvam: sarvamClient("test-key", fetcher) };
  }

  const visit = (sarvam: ReturnType<typeof sarvamClient>, now: number) =>
    tryStory({
      sound: new Blob(["sound"], { type: "audio/webm" }),
      type: "audio/webm",
      language: "hi-IN",
      reserve: async () => {},
      sarvam,
      startedAt: 0,
      now: () => now,
    });

  it("skips 105B when less than 20 seconds are left of the 60 seconds, and uses Translate", async () => {
    const fake = fakeVisitor();
    const reply = await visit(fake.sarvam, 40_001);
    expect(reply.ok && reply.story.cards[0].text_english).toBe(`EN(${original})`);
    expect(fake.calls.filter((call) => call.name === "story_english")).toHaveLength(0);
    expect(fake.calls.filter((call) => call.path === "/translate").map((call) => call.input)).toEqual([original]);
  });

  it("asks 105B when 20 seconds or more are left", async () => {
    const fake = fakeVisitor();
    const reply = await visit(fake.sarvam, 40_000);
    expect(reply.ok && reply.story.cards[0].text_english).toBe(`English: ${original}`);
    expect(fake.calls.filter((call) => call.name === "story_english")).toHaveLength(1);
    expect(fake.calls.filter((call) => call.path === "/translate")).toHaveLength(0);
  });
});
