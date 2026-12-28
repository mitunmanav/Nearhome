import { existsSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MoreStoryBedtimePage } from "@/app/demo/stories/[id]/bedtime/page";
import { MoreStoryCallPage } from "@/app/demo/stories/[id]/call/page";
import { MoreStoryDrawPage } from "@/app/demo/stories/[id]/draw/page";
import { generateStaticParams as callParams } from "@/app/demo/stories/[id]/call/page";
import { MoreStoryCardsPage } from "@/app/demo/stories/[id]/story/page";
import { Book } from "@/features/book/book";
import { moreBookCovers, moreBookStories, SampleBookNote } from "@/features/sample/book";
import { findMine, findSampleDrawing, forgetMine, forgetSampleDrawing, keepMine, keepSampleDrawing } from "@/features/sample/mine";
import { LanguageShelf } from "@/features/sample/language-shelf";
import { practiceLanguageName } from "@/features/sample/practice-plan";
import { steps as crowSteps } from "@/features/sample/sample";
import { joinStories, moreStories, storyRows, storyVoiceEntries, wholeVoice, type MoreStory } from "@/features/sample/stories";
import { pictureFile, picturesFor } from "@/features/story/pictures";
import { clothOf } from "@/ui/art/places";
import { usePretendAsk } from "@/features/sample/use-pretend-ask";
import { rate } from "../scripts/voice-parts.mjs";
import { chooseStories, runStoryVoices, storySounds, storyVoice } from "../scripts/story-voices.mjs";

vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ push: () => undefined }) }));
vi.mock("@/features/book/actions", () => ({
  freshPicture: async () => null,
  freshStoryVoice: async () => null,
  removeDrawing: async () => false,
}));

const computerNote = "This is a sample. Voice by Sarvam. In your family, it is your real grandparent.";

function pretendVoice(row: (typeof storyRows)[number], offset = 0) {
  const cards = row.cards.map((_, i) => ({ start: offset + i * 2, end: offset + i * 2 + 1 }));
  const stopAt = offset + row.cards.length * 2;
  const words = row.words.map((_, i) => ({ start: stopAt + i * 2, end: stopAt + i * 2 + 1 }));
  return { file: `/sample/stories/${row.id}.mp3`, by: "computer" as const, stopAt, cards, words };
}

function pretendStories(rows = storyRows) {
  return joinStories(
    rows,
    Object.fromEntries(rows.map((row) => [row.id, pretendVoice(row)])),
  );
}

describe("the written sample stories", () => {
  it("has five stories with unique ids and languages", () => {
    expect(storyRows).toHaveLength(5);
    expect(new Set(storyRows.map((row) => row.id)).size).toBe(5);
    expect(new Set(storyRows.map((row) => row.language)).size).toBe(5);
    for (const row of storyRows) expect(practiceLanguageName(row.language), row.language).toBeTruthy();
  });

  it("has five cards, three words and three questions each, with all texts filled and plain", () => {
    const strings = (value: unknown): string[] =>
      typeof value === "string" ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
    for (const row of storyRows) {
      expect(row.cards, row.id).toHaveLength(5);
      expect(row.words, row.id).toHaveLength(3);
      expect(row.questions, row.id).toHaveLength(3);
      for (const text of strings(row)) {
        expect(text.trim().length, row.id).toBeGreaterThan(0);
        expect(text, row.id).not.toMatch(/[<>[\]]/);
      }
    }
  });

  it("gives every card a picture that exists", () => {
    for (const row of storyRows) {
      const { scenes } = picturesFor(
        row.cards.map((card) => ({ text_english: card.english, text_original: card.original })),
        row.language,
      );
      expect(scenes, row.id).toHaveLength(row.cards.length);
      for (const scene of scenes) {
        expect("crow" in scene, row.id).toBe(false);
        if ("crow" in scene) continue;
        expect(scene.shows.length, row.id).toBeGreaterThan(0);
        for (const id of scene.shows) {
          expect(existsSync(resolve(process.cwd(), "public/nearhome/story", `${pictureFile(id)}.webp`)), id).toBe(true);
        }
      }
    }
  });

  it("hides a story without a whole voice and keeps a story with one", () => {
    const row = storyRows[0];
    const voice = pretendVoice(row);
    expect(wholeVoice(undefined, row.cards.length, row.words.length)).toBe(false);
    expect(joinStories(storyRows, {})).toEqual([]);
    expect(joinStories([row], { [row.id]: { ...voice, file: null } })).toEqual([]);
    expect(joinStories([row], { [row.id]: { ...voice, cards: voice.cards.slice(0, 4) } })).toEqual([]);
    expect(joinStories([row], { [row.id]: { ...voice, words: voice.words.slice(0, 2) } })).toEqual([]);
    expect(joinStories([row], { [row.id]: voice })).toHaveLength(1);
  });

  it("puts the times on the right cards and words, and leaves the speaker to the script", () => {
    const row = storyRows[0];
    const voice = pretendVoice(row, 10);
    const [story] = joinStories([row], { [row.id]: voice });
    expect(story.id).toBe(row.id);
    expect(story.teller).toBe(row.teller);
    expect(story.child).toBe(row.child);
    expect(story.english).toBe(row.english);
    expect(story.story.title).toBe(row.title);
    expect(story.story.language).toBe(row.language);
    expect(story.story.stopAt).toBe(voice.stopAt);
    expect(story.voice).toEqual({ url: voice.file, until: voice.stopAt });
    expect(story.story.cards.map((card) => [card.start_seconds, card.end_seconds])).toEqual(voice.cards.map((span) => [span.start, span.end]));
    expect(story.story.words.map((word) => [word.start_seconds, word.end_seconds])).toEqual(voice.words.map((span) => [span.start, span.end]));
    expect(story.story.words.map((word) => word.word)).toEqual(row.words.map((word) => word.word));
    expect(story.questions).toEqual(row.questions);
    expect(story.steps.map((step) => step.name)).toEqual(crowSteps.map((step) => step.name));
    expect(story.steps.map((step) => step.href)).toEqual([
      `/demo/stories/${row.id}/bedtime`,
      `/demo/stories/${row.id}/story`,
      `/demo/stories/${row.id}/call`,
      `/demo/stories/${row.id}/draw`,
      "/demo/book",
    ]);
    expect(story).not.toHaveProperty("speaker");
  });

  it("points every step of every story at a real page", () => {
    for (const story of pretendStories()) {
      for (const { href } of story.steps) {
        const path = href
          .split(/[?#]/)[0]
          .replace(/^\/+|\/+$/g, "")
          .replace(`demo/stories/${story.id}/`, "demo/stories/[id]/");
        expect(existsSync(resolve(process.cwd(), "src/app", path, "page.tsx")), href).toBe(true);
      }
    }
  });

  it("has a file and fitting times for every entry already in story-voices.json", () => {
    for (const [id, times] of Object.entries(storyVoiceEntries)) {
      const row = storyRows.find((story) => story.id === id);
      expect(row, id).toBeTruthy();
      expect(typeof times?.file, id).toBe("string");
      expect(times?.file, id).toBeTruthy();
      expect(existsSync(join(process.cwd(), "public", times?.file ?? "")), id).toBe(true);
      // Half a minute that also starts at once on a slow phone line.
      expect(statSync(join(process.cwd(), "public", times?.file ?? "")).size, id).toBeLessThan(400_000);
      expect(times?.cards, id).toHaveLength(row?.cards.length ?? 0);
      expect(times?.words, id).toHaveLength(row?.words.length ?? 0);
      const spans = [...(times?.cards ?? []), ...(times?.words ?? [])];
      for (const { start, end } of spans) expect(end, id).toBeGreaterThan(start);
      for (const { end } of times?.cards ?? []) expect(end, id).toBeLessThanOrEqual(times?.stopAt ?? 0);
    }
  });
});

describe("the other sample story pages", () => {
  const monkey = pretendStories().find((story) => story.id === "monkey") as MoreStory;

  it("renders bedtime with this story's names, voice note and own call address", () => {
    const html = renderToStaticMarkup(createElement(MoreStoryBedtimePage, { story: monkey }));
    expect(html).toContain(monkey.story.title);
    expect(html).toContain(`${monkey.teller} tells it`);
    expect(html).toContain(computerNote);
    expect(html).toContain(`href="/demo/stories/${monkey.id}/story"`);
    expect(html).not.toContain("Nani");
    expect(html).not.toContain("Meera");
  });

  it("renders story cards without English sounds, with the story's cloth and names", () => {
    const html = renderToStaticMarkup(createElement(MoreStoryCardsPage, { story: monkey }));
    expect(html).toContain(monkey.story.title);
    expect(html).toContain(`${monkey.teller} tells it`);
    expect(html).toContain(monkey.english);
    expect(html).toContain("A sample. Voice by Sarvam.");
    expect(html).toContain(`href="/demo/stories/${monkey.id}/bedtime"`);
    expect(html).toContain(`href="/demo/stories/${monkey.id}/call"`);
    expect(html).toContain(`href="/demo/stories/${monkey.id}/draw"`);
    expect(html).toContain(`Call ${monkey.teller}`);
    const place = picturesFor(
      storyRows.find((row) => row.id === monkey.id)?.cards.map((card) => ({ text_english: card.english, text_original: card.original })) ?? [],
      monkey.story.language,
    ).place;
    expect(html).toContain(`bg-${clothOf(place)}`);
    expect(html).not.toContain("In English");
    expect(html).not.toContain("Nani");
    expect(html).not.toContain("Meera");
  });

  it("renders the shared call page with this story's names, questions, picture and draw address", () => {
    const html = renderToStaticMarkup(createElement(MoreStoryCallPage, { story: monkey }));
    expect(html).toMatch(new RegExp(`<h1[^>]*>Call ${monkey.teller}</h1>`));
    expect(html).toContain(`Only ${monkey.teller} knows the ending.`);
    expect(html).toContain(monkey.english);
    expect(html).toContain(monkey.questions[0].text);
    expect(html).toContain(`href="/demo/stories/${monkey.id}/draw"`);
    expect(html).not.toContain("Nani");
    expect(html).not.toContain("Meera");
  });

  it("renders the drawing page back to this story's call and keeps its own drawing", () => {
    const html = renderToStaticMarkup(createElement(MoreStoryDrawPage, { story: monkey }));
    expect(html).toContain("Draw the ending");
    expect(html).toContain(`href="/demo/stories/${monkey.id}/call"`);
    expect(html).not.toContain("Nani");
    expect(html).not.toContain("Meera");
  });

  it("asks with the story's own call address", () => {
    let call = "";
    function Capture() {
      call = usePretendAsk(monkey.story.language, monkey.steps[2].href).call;
      return null;
    }
    renderToStaticMarkup(createElement(Capture));
    expect(call).toBe(`/demo/stories/${monkey.id}/call`);
  });

  it("has no static paths while no story has a voice", () => {
    expect(callParams()).toEqual(moreStories.map(({ id }) => ({ id })));
  });
});

describe("the shelf and the family book with a pretend voice", () => {
  const more = pretendStories();
  const monkey = more.find((story) => story.id === "monkey") as MoreStory;

  it("renders the shelf with the crow first, own titles, tellers and languages", () => {
    const html = renderToStaticMarkup(createElement(LanguageShelf, { stories: more }));
    expect([...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual(["/demo/bedtime", ...more.map((story) => story.steps[0].href)]);
    expect(html).toMatch(/>Hindi<.*>The thirsty crow<.*>Nani tells it</i);
    expect(html).toContain("The monkey and the crocodile");
    expect(html).toContain(monkey.story.title);
    expect(html).toContain('lang="ta"');
    expect(html).toMatch(new RegExp(`>Tamil<.*>${monkey.english}<.*>${monkey.story.title}<.*>${monkey.teller} tells it<`));
    expect(html).toContain(`href="/demo/stories/${monkey.id}/bedtime"`);
    expect(html).toContain("Voice by Sarvam. The families are made up.");
    expect(html).toContain("grid-cols-2");
    expect(html).toContain("md:grid-cols-3");
    expect(html).toContain("xl:grid-cols-6");
    expect(html).toContain("short:grid-cols-3");
    expect(html).not.toContain("Meera");
    // A story without a voice is not shown. The crow always is.
    expect([...renderToStaticMarkup(createElement(LanguageShelf, { stories: [] })).matchAll(/<li/g)]).toHaveLength(1);
  });

  it("renders the other stories in the book after the crow, with cover, teller, day and voice", () => {
    const drawing = { id: "more-monkey", width: 100, height: 120, url: "blob:monkey", missing: false };
    const stories = [
      { id: "crow", title: "The thirsty crow", teller: "Nani", day: "a winter evening", voice: null, drawings: [] },
      ...moreBookStories([monkey], { monkey: drawing }),
    ];
    expect(stories[1]).toMatchObject({
      id: "monkey",
      title: monkey.story.title,
      teller: monkey.teller,
      day: "a winter evening",
      voice: monkey.voice,
      drawings: [drawing],
    });
    const covers = moreBookCovers([monkey]);
    expect(covers[monkey.id]).toBeTruthy();
    const html = renderToStaticMarkup(
      createElement(Book, {
        stories,
        role: "child",
        language: "en-IN",
        covers,
        drawAt: (id: string) => (id === monkey.id ? monkey.steps[3].href : "/demo/draw"),
        actions: {
          voice: async (id: string) => (id === monkey.id ? monkey.voice.url : null),
          picture: async () => null,
          remove: async () => false,
        },
      }),
    );
    expect(html).toContain(monkey.story.title);
    expect(html).toContain(monkey.teller);
    expect(html).toContain("a winter evening");
    expect(html).toContain("blob:monkey");
    const withoutDrawing = renderToStaticMarkup(
      createElement(Book, {
        stories: [
          { id: "crow", title: "The thirsty crow", teller: "Nani", day: "a winter evening", voice: null, drawings: [] },
          ...moreBookStories([monkey], {}),
        ],
        role: "child",
        language: "en-IN",
        covers,
        drawAt: (id: string) => (id === monkey.id ? monkey.steps[3].href : "/demo/draw"),
        actions: {
          voice: async (id: string) => (id === monkey.id ? monkey.voice.url : null),
          picture: async () => null,
          remove: async () => false,
        },
      }),
    );
    expect(withoutDrawing).toContain(`href="/demo/stories/${monkey.id}/draw"`);
  });

  it("says the plural line in the book note when more stories are shown", () => {
    const note = renderToStaticMarkup(createElement(SampleBookNote, { more: [monkey] }));
    expect(note).toContain("The sample stories are made up. Voice by Sarvam.");
    expect(note).not.toContain("The crow story is a sample");
    const old = renderToStaticMarkup(createElement(SampleBookNote, { more: [] }));
    expect(old).toContain("The crow story is a sample. Voice by Sarvam.");
  });
});

describe("each sample story keeps its own drawing", () => {
  afterEach(async () => {
    await forgetSampleDrawing("monkey");
    await forgetSampleDrawing("lion");
    await forgetMine();
  });

  it("keeps, finds and forgets by story id without touching the crow or visitor", async () => {
    const picture = (width: number) => ({ file: new Blob(["draw"], { type: "image/webp" }), width, height: width * 2 });
    await keepMine("mine", picture(30));
    await keepSampleDrawing("monkey", picture(10));
    await keepSampleDrawing("lion", picture(20));
    expect(await findSampleDrawing("monkey")).toMatchObject({ width: 10 });
    expect(await findSampleDrawing("lion")).toMatchObject({ width: 20 });
    expect(await findMine()).toMatchObject({ width: 30 });
    await forgetMine();
    expect(await findMine()).toBeUndefined();
    expect(await findSampleDrawing("monkey")).toMatchObject({ width: 10 });
    await forgetSampleDrawing("monkey");
    expect(await findSampleDrawing("monkey")).toBeUndefined();
    expect(await findSampleDrawing("lion")).toMatchObject({ width: 20 });
  });
});

/** A small valid WAV for a pretend Bulbul. */
function wav(seconds = 0.5, value = 1200) {
  const samples = Buffer.alloc(Math.round(seconds * rate) * 2);
  for (let i = 0; i < samples.length; i += 2) samples.writeInt16LE(value, i);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + samples.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(samples.length, 40);
  return Buffer.concat([head, samples]);
}

const key = "test-key-123456";
const dirs: string[] = [];

afterEach(async () => {
  while (dirs.length) await rm(dirs.pop() as string, { recursive: true, force: true });
});

async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), "nearhome-voices-"));
  dirs.push(dir);
  await mkdir(join(dir, "src/features/sample"), { recursive: true });
  const rows = storyRows.slice(0, 3);
  await writeFile(join(dir, "src/features/sample/stories.json"), JSON.stringify(rows));
  await writeFile(join(dir, "src/features/sample/story-voices.json"), "{}\n");
  return { dir, rows };
}

describe("the voices script", () => {
  it("stops on an unknown id with the list of ids, before asking for the key", async () => {
    const { dir } = await fixture();
    const out: string[] = [];
    let asked = false;
    const code = await runStoryVoices({
      root: dir,
      args: ["unicorn"],
      ask: async () => {
        asked = true;
        return key;
      },
      saySound: async () => wav(),
      log: (text: string) => out.push(text),
      error: (text: string) => out.push(text),
    });
    expect(code).toBe(1);
    expect(asked).toBe(false);
    const text = out.join("\n");
    expect(text).toContain("unicorn");
    for (const id of ["monkey", "tortoise", "lion"]) expect(text).toContain(id);
    expect(text).not.toContain(key);
  });

  it("makes just the ids given, also again, with plain text and Bulbul v4 Flash", async () => {
    const { dir, rows } = await fixture();
    const lion = rows.find((row) => row.id === "lion") as (typeof rows)[number];
    const out: string[] = [];
    const seen: { key: string; voice: unknown; text: string }[] = [];
    const options = {
      root: dir,
      args: ["lion"],
      ask: async () => key,
      saySound: async (received: string, voice: unknown, text: string) => {
        seen.push({ key: received, voice, text });
        return wav();
      },
      log: (text: string) => out.push(text),
      error: (text: string) => out.push(text),
    };
    expect(await runStoryVoices(options)).toBe(0);
    expect(seen).toHaveLength(8);
    expect(seen[0]).toEqual({
      key,
      voice: { model: "bulbul:v4-flash", speaker: lion.speaker, language_code: lion.language, pace: 0.9 },
      text: lion.cards[0].original,
    });
    expect(seen.map((one) => one.text)).toEqual(storySounds(lion));
    expect(storyVoice(lion)).toEqual({ model: "bulbul:v4-flash", speaker: lion.speaker, language_code: lion.language, pace: 0.9 });
    const voices = JSON.parse(await readFile(join(dir, "src/features/sample/story-voices.json"), "utf8"));
    expect(Object.keys(voices)).toEqual(["lion"]);
    expect(voices.lion).toMatchObject({ file: "/sample/stories/lion.mp3", by: "computer" });
    expect(voices.lion.cards).toHaveLength(5);
    expect(voices.lion.words).toHaveLength(3);
    expect(existsSync(join(dir, "public/sample/stories/lion.wav"))).toBe(true);
    expect(existsSync(join(dir, "public/sample/stories/monkey.wav"))).toBe(false);
    const text = out.join("\n");
    expect(text).not.toContain(key);
    expect(text).toContain("Listen to each one on the front page before you commit.");
    expect(text).toMatch(/This makes 8 sounds and \d+ letters/);

    seen.length = 0;
    expect(await runStoryVoices(options)).toBe(0);
    expect(seen).toHaveLength(8);
  });

  it("makes every story without a whole voice when no ids are given", async () => {
    const { dir, rows } = await fixture();
    const monkey = rows[0];
    const voice = pretendVoice(monkey, 5);
    await mkdir(join(dir, "public/sample/stories"), { recursive: true });
    await writeFile(join(dir, "public/sample/stories/monkey.wav"), wav());
    await writeFile(
      join(dir, "src/features/sample/story-voices.json"),
      JSON.stringify({ monkey: voice, tortoise: { ...pretendVoice(rows[1]), cards: pretendVoice(rows[1]).cards.slice(0, 4) } }),
    );
    expect(chooseStories(rows, { monkey: voice }).map((row: { id: string }) => row.id)).toEqual(["tortoise", "lion"]);
    const made: string[] = [];
    const out: string[] = [];
    const code = await runStoryVoices({
      root: dir,
      ask: async () => key,
      saySound: async (_key: string, _voice: unknown, text: string) => {
        made.push(text);
        return wav();
      },
      log: (text: string) => out.push(text),
      error: (text: string) => out.push(text),
    });
    expect(code).toBe(0);
    expect(made).toHaveLength(16);
    const voices = JSON.parse(await readFile(join(dir, "src/features/sample/story-voices.json"), "utf8"));
    expect(Object.keys(voices).sort()).toEqual(["lion", "monkey", "tortoise"]);
    expect(voices.monkey).toEqual(voice);
    expect(voices.tortoise.cards).toHaveLength(5);
    expect(out.join("\n")).toMatch(/This makes 16 sounds/);
    expect(out.join("\n")).not.toContain(key);

    let asked = false;
    const again = await runStoryVoices({
      root: dir,
      ask: async () => {
        asked = true;
        return key;
      },
      saySound: async () => wav(),
      log: () => undefined,
      error: () => undefined,
    });
    expect(again).toBe(0);
    expect(asked).toBe(false);
  });

  it("says which story failed without the key, keeps the others and ends with exit code 1", async () => {
    const { dir, rows } = await fixture();
    const lion = rows.find((row) => row.id === "lion") as (typeof rows)[number];
    const out: string[] = [];
    const code = await runStoryVoices({
      root: dir,
      args: ["lion", "monkey"],
      ask: async () => key,
      saySound: async (_key: string, _voice: unknown, text: string) => {
        if (text === lion.cards[0].original) throw new Error(`refused the key ${key}`);
        return wav();
      },
      log: (text: string) => out.push(text),
      error: (text: string) => out.push(text),
    });
    expect(code).toBe(1);
    const voices = JSON.parse(await readFile(join(dir, "src/features/sample/story-voices.json"), "utf8"));
    expect(Object.keys(voices)).toEqual(["monkey"]);
    expect(existsSync(join(dir, "public/sample/stories/monkey.wav"))).toBe(true);
    expect(existsSync(join(dir, "public/sample/stories/lion.wav"))).toBe(false);
    const text = out.join("\n");
    expect(text).toContain("lion");
    expect(text).toContain("didn't finish");
    expect(text).not.toContain(key);
    expect(text).toContain("Listen to each one on the front page before you commit.");
  });
});
