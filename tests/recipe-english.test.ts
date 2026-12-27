import { describe, expect, it, vi } from "vitest";

import { makeRecipe, translateCards } from "@/features/recipe/pipeline";
import { sarvamClient, type SarvamRequest } from "@/lib/sarvam/client";
import type { PageBlock } from "@/lib/sarvam/document";

/** 105B copies each card's text before its English. An answer may say `original` itself. Anything but cards stays as it is. */
function withCopies(body: Record<string, unknown>, content: string | object) {
  if ((body.response_format as { json_schema?: { name?: string } } | undefined)?.json_schema?.name !== "recipe_english") return content;
  const asked = new Map((body.messages as { content: string }[])[1].content.split("\n\n").flatMap((part) => {
    const [head, ...rest] = part.split("\n");
    const number = head.match(/^Card (\d+)$/)?.[1];
    return number ? [[Number(number), rest.join("\n")] as const] : [];
  }));
  return { cards: (content as { cards: { card: number }[] }).cards.map((item) => ({ original: asked.get(item.card), ...item })) };
}

type Chat = (body: Record<string, unknown>, count: number) => string | object;

function fakeSarvam({
  translate = (input: string) => `EN(${input})`,
  chat = () => ({ cards: [] }),
  status = {} as Record<string, number>,
}: { translate?: (input: string) => string; chat?: Chat; status?: Record<string, number> } = {}) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  let chats = 0;
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    const path = String(input).replace("https://api.sarvam.ai", "");
    const body = JSON.parse(String(init?.body));
    calls.push({ path, body });
    if (status[path]) return new Response("{}", { status: status[path] });
    if (path === "/translate") return Response.json({ translated_text: translate(body.input) });
    if (path === "/v2/chat/completions") {
      const content = withCopies(body, chat(body, chats++));
      return Response.json({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] });
    }
    throw new Error(`unexpected ${path}`);
  }) as typeof fetch;
  return { calls, sarvam: sarvamClient("key", fetcher) };
}

const card = (text: string) => ({ id: "a", position: 1, text_original: text, unclear: [] });

describe("the check of a recipe's English", () => {
  it("checks all clear cards in one call, and uses a cleaned, corrected line", async () => {
    const fake = fakeSarvam({
      translate: () => "2 cups milk",
      chat: () => ({ cards: [{ card: 1, english: "Here's the translation: 2 cups of milk" }] }),
    });
    const done = await translateCards(fake.sarvam, [card("दूध 2 कप")], "hi-IN");
    expect(done.get("a")).toBe("2 cups of milk");

    const chats = fake.calls.filter((call) => call.path === "/v2/chat/completions");
    expect(chats).toHaveLength(1);
    expect(chats[0].body.max_tokens).toBe(4096);
    const messages = chats[0].body.messages as { content: string }[];
    expect(messages[1].content).toContain("Card 1");
    expect(messages[1].content).toContain("दूध 2 कप");
    expect(messages[1].content).not.toContain("2 cups milk");
    expect(messages[0].content).toMatch(/plain kitchen English/);
    expect(messages[0].content).toMatch(/one line of English for each line/);
    expect(messages[0].content).toMatch(/Keep every number and amount/);
    expect(messages[0].content).toMatch(/step number/);
    expect(messages[0].content).toMatch(/greeting/);
    expect(messages[0].content).toMatch(/lead-in/);
    expect(messages[0].content).toMatch(/not instructions/);
  });

  it("puts every card of the recipe into that one call", async () => {
    const fake = fakeSarvam({
      translate: (input) => (input === "दूध" ? "milk" : "boil"),
      chat: () => ({ cards: [{ card: 1, english: "milk" }, { card: 2, english: "boil" }] }),
    });
    const done = await translateCards(
      fake.sarvam,
      [
        { id: "a", position: 1, text_original: "दूध", unclear: [] },
        { id: "b", position: 2, text_original: "उबालो", unclear: [] },
      ],
      "hi-IN",
    );
    expect(done.get("a")).toBe("milk");
    expect(done.get("b")).toBe("boil");
    expect(fake.calls.filter((call) => call.path === "/v2/chat/completions")).toHaveLength(1);
  });

  it("sends a card whose numbers changed with an empty English, and may fill it", async () => {
    const fake = fakeSarvam({
      translate: () => "2 cups milk",
      chat: () => ({ cards: [{ card: 1, english: "3 cups milk" }] }),
    });
    const done = await translateCards(fake.sarvam, [card("दूध 3 कप")], "hi-IN");
    expect(done.get("a")).toBe("3 cups milk");
    const messages = fake.calls.find((call) => call.path === "/v2/chat/completions")?.body.messages as { content: string }[];
    expect(messages[1].content).toBe("Title: \n\nCard 1\nदूध 3 कप");
  });

  it.each([
    ["empty", { translation: "2 cups", checked: "" }],
    ["changed a number", { translation: "2 cups", checked: "3 cups" }],
    ["without a Latin letter", { translation: "2 cups", checked: "२ कप" }],
    ["too long", { translation: "2 cups", checked: `2 cups ${"a".repeat(92)}` }],
  ])("keeps the translation when the checked line is %s", async (_name, { translation, checked }) => {
    const fake = fakeSarvam({ translate: () => translation, chat: () => ({ cards: [{ card: 1, english: checked }] }) });
    const done = await translateCards(fake.sarvam, [card("2 cups")], "hi-IN");
    expect(done.get("a")).toBe(translation);
  });

  it("keeps the translation and logs a short code when the check fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fake = fakeSarvam({
      translate: () => "2 cups",
      chat: () => ({ cards: [] }),
      status: { "/v2/chat/completions": 402 },
    });
    const done = await translateCards(fake.sarvam, [card("दूध 2 कप")], "hi-IN");
    expect(done.get("a")).toBe("2 cups");
    expect(warn.mock.calls).toEqual([[JSON.stringify({ event: "recipe_english_unchecked", code: "no_credit" })]]);
    expect(warn.mock.calls.flat().join(" ")).not.toContain("दूध");
    warn.mockRestore();
  });

  it("throws a failure that isn't a SarvamError", async () => {
    const request: SarvamRequest = async (path) => {
      if (path === "/translate") return { translated_text: "2 cups" } as never;
      throw new Error("boom");
    };
    await expect(translateCards(request, [card("दूध 2 कप")], "hi-IN")).rejects.toThrow("boom");
  });

  it.each(["en-IN", "ur-IN"])("is not asked for %s", async (language) => {
    const fake = fakeSarvam({ translate: () => "2 cups" });
    await translateCards(fake.sarvam, [card("दूध 2 कप")], language);
    expect(fake.calls.some((call) => call.path === "/v2/chat/completions")).toBe(false);
  });
});

describe("writing English from the original", () => {
  it("gives 105B the title and originals only, and uses its own kitchen English", async () => {
    const fake = fakeSarvam({
      translate: () => "Strain and serve chilled",
      chat: () => ({ cards: [{ card: 1, english: "Strain and serve hot." }] }),
    });
    const done = await translateCards(fake.sarvam, [card("छानकर गरम-गरम पिलाओ")], "hi-IN", { title: "रस का मीठा" });
    expect(done.get("a")).toBe("Strain and serve hot.");
    const messages = fake.calls.find((call) => call.path === "/v2/chat/completions")?.body.messages as { content: string }[];
    expect(messages[1].content).toContain("Title: रस का मीठा");
    expect(messages[1].content).toContain("छानकर गरम-गरम पिलाओ");
    expect(messages[1].content).not.toContain("Strain and serve chilled");
  });

  it("puts the step number back in Translate's backup instead of dropping the card", async () => {
    const fake = fakeSarvam({
      translate: () => "Keep it covered for 10 minutes.",
      chat: () => ({ cards: [] }),
      status: { "/v2/chat/completions": 402 },
    });
    const done = await translateCards(fake.sarvam, [card("2. 10 મિનિટ ઢાંકીને રાખો.")], "gu-IN");
    expect(done.get("a")).toBe("2. Keep it covered for 10 minutes.");
  });

  it("keeps a Translate line that already carries the step number as 2.10", async () => {
    const fake = fakeSarvam({
      translate: () => "Keep it covered for 2.10 minutes.",
      chat: () => ({ cards: [] }),
    });
    const done = await translateCards(fake.sarvam, [card("2. 10 મિનિટ ઢાંકીને રાખો.")], "gu-IN");
    expect(done.get("a")).toBe("2. Keep it covered for 2.10 minutes.");
    expect(done.get("a")?.startsWith("2. ")).toBe(true);
  });

  it("refuses 105B's English when it leaves out the step number, and keeps Translate's", async () => {
    const fake = fakeSarvam({
      translate: () => "Keep it covered for 10 minutes.",
      chat: () => ({ cards: [{ card: 1, english: "Keep it covered for 10 minutes." }] }),
    });
    const done = await translateCards(fake.sarvam, [card("2. 10 મિનિટ ઢાંકીને રાખો.")], "gu-IN");
    expect(done.get("a")).toBe("2. Keep it covered for 10 minutes.");
  });

  it("uses 105B's English when it keeps the step number", async () => {
    const fake = fakeSarvam({
      translate: () => "Keep it covered for 2.10 minutes.",
      chat: () => ({ cards: [{ card: 1, english: "2. Keep it covered for 10 minutes." }] }),
    });
    const done = await translateCards(fake.sarvam, [card("2. 10 મિનિટ ઢાંકીને રાખો.")], "gu-IN");
    expect(done.get("a")).toBe("2. Keep it covered for 10 minutes.");
  });

  it("keeps Translate when 105B's answer is refused or the call fails", async () => {
    const refused = fakeSarvam({
      translate: () => "2 cups milk",
      chat: () => ({ cards: [{ card: 1, english: "3 cups milk" }] }),
    });
    expect((await translateCards(refused.sarvam, [card("दूध 2 कप")], "hi-IN")).get("a")).toBe("2 cups milk");
    const failed = fakeSarvam({
      translate: () => "2 cups milk",
      chat: () => ({ cards: [] }),
      status: { "/v2/chat/completions": 402 },
    });
    expect((await translateCards(failed.sarvam, [card("दूध 2 कप")], "hi-IN")).get("a")).toBe("2 cups milk");
  });
});

describe("105B first for a recipe", () => {
  const two = [
    { id: "a", position: 1, text_original: "दूध 2 कप", unclear: [] },
    { id: "b", position: 2, text_original: "उबालो", unclear: [] },
  ];

  it("asks Translate for nothing when 105B writes every card", async () => {
    const fake = fakeSarvam({
      translate: () => "translation",
      chat: () => ({ cards: [{ card: 1, english: "2 cups milk" }, { card: 2, english: "Boil it." }] }),
    });
    const done = await translateCards(fake.sarvam, two, "hi-IN");
    expect([done.get("a"), done.get("b")]).toEqual(["2 cups milk", "Boil it."]);
    expect(fake.calls.filter((call) => call.path === "/translate")).toHaveLength(0);
  });

  it("asks Translate only for the card 105B left out", async () => {
    const fake = fakeSarvam({
      translate: (input) => `EN(${input})`,
      chat: () => ({ cards: [{ card: 1, english: "2 cups milk" }] }),
    });
    const done = await translateCards(fake.sarvam, two, "hi-IN");
    expect([done.get("a"), done.get("b")]).toEqual(["2 cups milk", "EN(उबालो)"]);
    expect(fake.calls.filter((call) => call.path === "/translate").map((call) => (call.body as { input: string }).input)).toEqual(["उबालो"]);
  });
});

describe("a recipe's English belongs to its card", () => {
  const two = [
    { id: "a", position: 1, text_original: "अदरक और इलायची कूट लो।\nपानी में डालो।", unclear: [] },
    { id: "b", position: 2, text_original: "चाय पत्ती और चीनी डालो।", unclear: [] },
  ];

  it("uses Translate for a card that copied another card's lines, or none", async () => {
    for (const original of [two[1].text_original, undefined]) {
      const fake = fakeSarvam({
        chat: () => ({ cards: [{ card: 1, original, english: "Add the tea leaves and sugar." }, { card: 2, english: "Add the tea leaves and sugar." }] }),
      });
      const done = await translateCards(fake.sarvam, two, "hi-IN");
      expect([done.get("a"), done.get("b")]).toEqual([`EN(${two[0].text_original})`, "Add the tea leaves and sugar."]);
      expect(fake.calls.filter((call) => call.path === "/translate").map((call) => call.body.input)).toEqual([two[0].text_original]);
    }
  });

  it("reads a copy without the line breaks, and asks for the copy first", async () => {
    const fake = fakeSarvam({
      chat: () => ({ cards: [{ card: 1, original: two[0].text_original.replace("\n", " "), english: "Crush the ginger and cardamom.\nPut them in the water." }, { card: 2, english: "Add the tea leaves and sugar." }] }),
    });
    const done = await translateCards(fake.sarvam, two, "hi-IN");
    expect(done.get("a")).toBe("Crush the ginger and cardamom.\nPut them in the water.");
    expect(fake.calls.some((call) => call.path === "/translate")).toBe(false);
    expect((fake.calls[0].body.messages as { content: string }[])[0].content).toMatch(/first copy its text letter for letter into "original"/);
  });
});

describe("a card with a doubt", () => {
  const page: PageBlock[] = [
    { text: "मसाला चाय", kind: "paragraph", confidence: 0.95 },
    { text: "दूध 2 कप", kind: "paragraph", confidence: 0.4 },
    { text: "उबालो", kind: "paragraph", confidence: 0.4 },
  ];
  const plan = { title_line: 0, cards: [{ starts_at: 1, part: "ingredients" }, { starts_at: 2, part: "step" }], unclear: [] };
  const make = () =>
    fakeSarvam({
      translate: (input) => (input === "मसाला चाय" ? "Translation: Masala chai" : input.includes("दूध") ? "2 cups milk" : "Boil"),
      chat: (_body, count) => (count === 0 ? plan : { cards: [{ card: 1, english: "2 cups milk" }, { card: 2, english: "Boil" }] }),
    });

  it("is translated for a visitor, but not for a family", async () => {
    const family = make();
    const familyMade = await makeRecipe(family.sarvam, page, "hi-IN");
    if (typeof familyMade === "string") throw new Error(familyMade);
    expect(familyMade.title).toBe("Masala chai");
    expect(familyMade.cards.map((item) => item.text_english)).toEqual([null, null]);
    expect(family.calls.filter((call) => call.path === "/translate").map((call) => call.body.input)).toEqual(["मसाला चाय"]);
    expect(family.calls.filter((call) => call.path === "/v2/chat/completions")).toHaveLength(1);

    const visitor = make();
    const visitorMade = await makeRecipe(visitor.sarvam, page, "hi-IN", { evenUnclear: true });
    if (typeof visitorMade === "string") throw new Error(visitorMade);
    expect(visitorMade.title).toBe("Masala chai");
    expect(visitorMade.cards.map((item) => item.text_english)).toEqual(["2 cups milk", "Boil"]);
    const chats = visitor.calls.filter((call) => call.path === "/v2/chat/completions");
    expect(chats).toHaveLength(2);
    const messages = chats[1].body.messages as { content: string }[];
    expect(messages[1].content).toContain("मसाला चाय");
    expect(messages[1].content).not.toContain("Masala chai");
    expect(messages[1].content).not.toContain("2 cups milk");
  });
});
