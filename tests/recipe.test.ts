import { deflateRawSync } from "node:zlib";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { plainRecipe, sameNumbers, toRecipeCards } from "@/features/recipe/cards";
import { readLines, type Line } from "@/features/recipe/lines";
import { mostRecipeLetters, translateCards, workOnRecipe, type RecipeStore } from "@/features/recipe/pipeline";
import { recipeLine, recipeReasonFor } from "@/features/story/status";
import { sarvamClient } from "@/lib/sarvam/client";
import type { PageBlock } from "@/lib/sarvam/document";
import type { Story } from "@/lib/supabase/types";
import { unzipText } from "@/lib/unzip";
import { LimitReached } from "@/lib/usage";

import { jpeg, otherAsJpeg } from "./files";

/** A small ZIP, made by hand, so that the test needs no tool. The sums that nobody reads are left at zero. */
function zip(files: Record<string, string>, packed = true) {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = packed ? deflateRawSync(text) : Buffer.from(text);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(packed ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    parts.push(head, Buffer.from(name), data);
    list.push(entry, Buffer.from(name));
    at += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...list, end]);
}

const line = (text: string, sure = true): Line => ({ text, sure });
const block = (text: string, confidence: number | null = 0.95, kind = "paragraph"): PageBlock => ({ text, kind, confidence });

describe("a small zip", () => {
  it("gives back the wanted files, packed or not", () => {
    for (const packed of [true, false]) expect(unzipText(zip({ "a.json": "{}", "b.png": "no" }, packed), (name) => name.endsWith(".json"))).toEqual(["{}"]);
  });
  it("refuses what is broken or grows too large", () => {
    expect(() => unzipText(Buffer.from("not a zip at all, only text"), () => true)).toThrow();
    expect(() => unzipText(Buffer.alloc(3), () => true)).toThrow();
    expect(() => unzipText(zip({ "a.json": "0".repeat(6_000_000) }), () => true)).toThrow();
  });
});

describe("lines of the paper", () => {
  it("keeps every word and takes away only the marks of the layout", () => {
    const found = readLines([block("# गाजर का हलवा"), block("<table><tr><td>दूध</td><td>2 &amp; ½ कप</td></tr><tr><td>चीनी</td><td>५ चम्मच</td></tr></table>"), block("- पकाओ\n**धीमी** आँच")]);
    expect(found.map((one) => one.text)).toEqual(["गाजर का हलवा", "दूध 2 & ½ कप", "चीनी ५ चम्मच", "पकाओ", "धीमी आँच"]);
  });
  it("keeps signs that aren't marks, such as smaller than", () => {
    expect(readLines([block("simmer < 5 min, then > 2 cups")])[0].text).toBe("simmer < 5 min, then > 2 cups");
  });
  it("drops what the computer wrote about a picture", () => {
    expect(readLines([block("A photo of a pot", 0.99, "Image"), block("Milk")]).map((one) => one.text)).toEqual(["Milk"]);
  });
  it("counts a line as clear only if Sarvam was sure", () => {
    expect(readLines([block("a", 0.95), block("b", 0.5), block("c", null)]).map((one) => one.sure)).toEqual([true, false, false]);
  });
});

describe("lines become cards", () => {
  const lines = [line("Kheer"), line("1 cup rice"), line("milk"), line("Boil the milk"), line("Add rice")];
  const plan = { title_line: 0, cards: [{ starts_at: 1, part: "ingredients" as const }, { starts_at: 3, part: "step" as const }, { starts_at: 4, part: "step" as const }], unclear: [] };

  it("follows the plan and copies the paper", () => {
    expect(toRecipeCards(plan, lines)).toEqual({
      title: "Kheer",
      cards: [
        { position: 1, part: "ingredients", text_original: "1 cup rice\nmilk", unclear: [] },
        { position: 2, part: "step", text_original: "Boil the milk", unclear: [] },
        { position: 3, part: "step", text_original: "Add rice", unclear: [] },
      ],
    });
  });

  it("never loses a line, whatever the plan says", () => {
    const wild = [
      { title_line: 99, cards: [], unclear: [] },
      { title_line: -1, cards: [{ starts_at: 77, part: "step" as const }, { starts_at: 4, part: "step" as const }, { starts_at: 2, part: "step" as const }], unclear: [] },
      { title_line: null, cards: Array.from({ length: 40 }, (_, i) => ({ starts_at: i, part: "step" as const })), unclear: [] },
    ];
    const long = Array.from({ length: 30 }, (_, i) => line(`line ${i}`));
    for (const strange of wild) {
      const { cards } = toRecipeCards(strange, long);
      expect(cards.flatMap((card) => card.text_original.split("\n"))).toEqual(long.map((one) => one.text));
      expect(cards.length).toBeLessThanOrEqual(12);
    }
  });

  it("asks about whole lines that were hard to read, and about pieces that make no sense", () => {
    const { cards } = toRecipeCards({ ...plan, unclear: [{ line: 3, piece: "mlik" }, { line: 4, piece: "rice" }] }, [lines[0], line("1 cup rcie", false), lines[2], line("Boil the milk"), lines[4]]);
    expect(cards.map((card) => card.unclear)).toEqual([["1 cup rcie"], ["Boil the milk"], ["rice"]]);
  });

  it("keeps an unclear name on a card, where its question is asked", () => {
    const { title, cards } = toRecipeCards(plan, [line("Khxxr", false), ...lines.slice(1)]);
    expect(title).toBeNull();
    expect(cards[0]).toMatchObject({ text_original: "Khxxr", unclear: ["Khxxr"] });
  });

  it("spreads lines evenly without a plan", () => {
    const cards = toRecipeCards(plainRecipe(Array.from({ length: 25 }, () => line("x"))), Array.from({ length: 25 }, () => line("x"))).cards;
    expect(cards.map((card) => card.text_original.split("\n").length)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 1]);
  });

  it("compares numbers in every script", () => {
    expect(sameNumbers("५ चम्मच, 2 कप", "2 cups, 5 spoons")).toBe(true);
    expect(sameNumbers("৩ কাপ", "3 cups")).toBe(true);
    expect(sameNumbers("½ कप", "½ cup")).toBe(true);
    expect(sameNumbers("5 चम्मच", "50 spoons")).toBe(false);
    expect(sameNumbers("5 चम्मच", "Five spoons")).toBe(false);
  });
});

const recipe = (change: Partial<Story> = {}) => ({ id: "r", family_id: "f", kind: "recipe", status: "uploaded", language: "hi-IN", photo_path: "f/stories/r/recipe.jpg", speech_job_id: null, ...change }) as Story;

function setUp({ row = recipe() as Story | null, change = {} as Partial<RecipeStore>, running = 0, end = "completed", blocks = ["खीर", "दूध 2 कप", "पकाओ"], sure = [0.95, 0.95, 0.95] as (number | undefined)[], plan = "", english = (text: string) => `EN(${text})`, status = {} as Record<string, number> } = {}) {
  const log: string[] = [];
  const saved: { cards?: Parameters<RecipeStore["saveCards"]>[0]; code?: string } = {};
  const store: RecipeStore = {
    claim: async () => row,
    release: async () => void log.push("release"),
    readPhoto: async () => jpeg(),
    reserve: async () => void log.push("reserve"),
    saveJob: async (id) => void log.push(`job ${id}`),
    saveCards: async (result) => { log.push("cards"); saved.cards = result; },
    fail: async (code) => { log.push("fail"); saved.code = code; },
    wait: async (code) => { log.push("wait"); saved.code = code; },
    ...change,
  };
  const calls: { path: string; init: RequestInit }[] = [];
  const page = { page_num: 1, blocks: blocks.map((text, i) => ({ block_id: `b${i}`, text, layout_tag: "paragraph", reading_order: i })) };
  const fetcher = (async (input: unknown, init: RequestInit) => {
    const path = String(input).replace("https://api.sarvam.ai", "");
    calls.push({ path, init });
    if (status[path]) return new Response("{}", { status: status[path] });
    if (path === "/doc-ai/v1/job/parse") return Response.json({ job_id: "j1", status: "pending" }, { status: 201 });
    if (path === "/doc-ai/v1/job/j1/status") return Response.json({ status: running-- > 0 ? "running" : end });
    if (path === "/doc-ai/v1/job/j1/results") return Response.json({ documents: [{ pages: [page] }] });
    if (path === "/doc-ai/v1/job/j1/download-url") return Response.json({ method: "GET", url: "https://files.test/out.zip", expires_at: "soon" });
    if (path === "https://files.test/out.zip") return new Response(zip({ "page_1.json": JSON.stringify({ blocks: page.blocks.map(({ block_id }, i) => ({ block_id, confidence: sure[i] })) }) }));
    if (path === "/v2/chat/completions") return Response.json({ choices: [{ message: { content: plan || JSON.stringify({ title_line: 0, cards: [{ starts_at: 1, part: "ingredients" }, { starts_at: 2, part: "step" }], unclear: [] }) } }] });
    if (path === "/translate") return Response.json({ translated_text: english(JSON.parse(String(init.body)).input) });
    throw new Error(`unexpected call ${path}`);
  }) as typeof fetch;
  vi.stubGlobal("fetch", fetcher);
  return { store, log, saved, calls, sarvam: sarvamClient("k", fetcher), sleep: async () => {} };
}

describe("from a photo to cards", () => {
  beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => undefined));
  afterEach(() => vi.unstubAllGlobals());

  it("notes and sends nothing when the file is no JPEG inside", async () => {
    const all = setUp({ change: { readPhoto: async () => otherAsJpeg() } });
    await workOnRecipe(all);
    expect([all.log, all.saved.code, all.calls]).toEqual([["fail"], "photo_failed", []]);
  });

  it("reads, sorts and translates", async () => {
    const all = setUp({ running: 2 });
    await workOnRecipe(all);
    expect(all.log).toEqual(["reserve", "job j1", "cards"]);
    expect(all.saved.cards).toEqual({
      title: "EN(खीर)",
      cards: [
        { position: 1, part: "ingredients", text_original: "दूध 2 कप", unclear: [], text_english: "EN(दूध 2 कप)" },
        { position: 2, part: "step", text_original: "पकाओ", unclear: [], text_english: "EN(पकाओ)" },
      ],
    });
    const form = all.calls[0].init.body as FormData;
    expect(["language", "content_type", "output_format"].map((name) => form.get(name))).toEqual(["hi-IN", "handwritten", "json"]);
    expect((all.calls[0].init.headers as Record<string, string>)["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("sends the file's address no key", async () => {
    const all = setUp();
    await workOnRecipe(all);
    expect(all.calls.find((call) => call.path.includes("files.test"))?.init.headers).toEqual({});
  });

  it("doesn't translate a card before its question is answered", async () => {
    const all = setUp({ sure: [0.95, 0.4, 0.95] });
    await workOnRecipe(all);
    expect(all.saved.cards?.cards[0]).toMatchObject({ unclear: ["दूध 2 कप"], text_english: null });
  });

  it("makes every line a question if Sarvam doesn't say how sure it is", async () => {
    for (const [path, code] of [["/doc-ai/v1/job/j1/download-url", 404], ["https://files.test/out.zip", 403]] as const) {
      const all = setUp({ status: { [path]: code } });
      await workOnRecipe(all);
      expect(all.saved.cards?.cards.every((card) => card.unclear.length > 0)).toBe(true);
      expect(all.saved.cards?.title).toBeNull();
    }
    expect(console.warn).toHaveBeenCalledWith(JSON.stringify({ event: "recipe_confidence_missing", code: "none" }));
  });

  it("leaves out English whose numbers changed", async () => {
    const all = setUp({ english: (text) => text.replace("2", "20") });
    await workOnRecipe(all);
    expect(all.saved.cards?.cards.map((card) => card.text_english)).toEqual([null, "पकाओ"]);
  });

  it("splits by line when the plan makes no sense, or the planner doesn't know the language", async () => {
    const lost = setUp({ plan: "sorry" });
    await workOnRecipe(lost);
    expect(lost.saved.cards?.cards).toHaveLength(3);
    const urdu = setUp({ row: recipe({ language: "ur-IN" }) });
    await workOnRecipe(urdu);
    expect(urdu.saved.cards?.cards).toHaveLength(3);
    expect(urdu.calls.some((call) => call.path === "/v2/chat/completions")).toBe(false);
  });

  it("goes on with a job that was started before, and doesn't pay for the photo again", async () => {
    const all = setUp({ row: recipe({ status: "transcribing", speech_job_id: "j1" }) });
    await workOnRecipe(all);
    expect(all.log).toEqual(["reserve", "cards"]);
    expect(all.calls.some((call) => call.path.endsWith("/parse"))).toBe(false);
  });

  it("lets go in time, and the next run goes on", async () => {
    const all = setUp({ running: 99 });
    let clock = 0;
    await workOnRecipe({ ...all, budgetMs: 20_000, now: () => (clock += 3_000) });
    expect(all.log).toEqual(["reserve", "job j1", "release"]);
  });

  it.each([
    ["photo_failed", { end: "failed" }],
    ["photo_failed", { status: { "/doc-ai/v1/job/parse": 400 } }],
    ["nothing_read", { blocks: ["  "] }],
    ["recipe_too_long", { blocks: ["x".repeat(mostRecipeLetters)] }],
  ])("stops with %s", async (code, options) => {
    const all = setUp(options);
    await workOnRecipe(all);
    expect([all.log.at(-1), all.saved.code]).toEqual(["fail", code]);
  });

  it("waits when only the cards are refused, because the photo was read", async () => {
    const all = setUp({ status: { "/v2/chat/completions": 400 } });
    await workOnRecipe(all);
    expect([all.log.at(-1), all.saved.code]).toEqual(["wait", "sarvam_refused"]);
  });

  it("keeps null in place of an empty title or an empty English line", async () => {
    const all = setUp({ english: () => "Here is the translation:" });
    await workOnRecipe(all);
    expect(all.saved.cards?.title).toBeNull();
    expect(all.saved.cards?.cards.map((card) => card.text_english)).toEqual([null, null]);
  });

  it.each([[402, "sarvam_no_credit"], [500, "sarvam_busy"]])("waits after error %i", async (code, reason) => {
    vi.useFakeTimers();
    const all = setUp({ status: { "/doc-ai/v1/job/parse": code } });
    const work = workOnRecipe(all);
    await vi.runAllTimersAsync();
    await work;
    vi.useRealTimers();
    expect(all.saved.code).toBe(reason);
  });

  it("sends nothing when a limit is reached or another phone is working", async () => {
    const full = setUp({ change: { reserve: async () => { throw new LimitReached("limit_family"); } } });
    await workOnRecipe(full);
    expect(full.saved.code).toBe("limit_family");
    const taken = setUp({ row: null });
    await workOnRecipe(taken);
    expect([...full.calls, ...taken.calls]).toEqual([]);
  });

  it("translates only cards without a question", async () => {
    const { sarvam, calls } = setUp();
    const done = await translateCards(sarvam, [{ id: "a", text_original: "दूध", unclear: ["दूध"] }, { id: "b", text_original: "चीनी", unclear: [] }], "hi-IN");
    expect([...done.keys()]).toEqual(["b"]);
    expect(calls.filter((call) => call.path === "/translate")).toHaveLength(1);
  });
});

describe("words for the parent", () => {
  it("speaks of a photo and never of a recording", () => {
    for (const code of ["sarvam_no_key", "sarvam_no_credit", "sarvam_busy", "sarvam_refused", "limit_family", "limit_app", "limit_story", "photo_failed", "nothing_read", "recipe_too_long", "unexpected", "something new"]) {
      expect(recipeReasonFor(code)).toMatch(/\w/);
      expect(recipeReasonFor(code)).not.toMatch(/recording|voice|story/);
    }
    expect(recipeReasonFor(null)).toBeNull();
    expect(recipeLine({ status: "ready", error_code: null, approved_at: null })).toBe("Compare and approve");
  });
});
