import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SampleStoryPage from "@/app/demo/story/page";
import { SampleCards } from "@/features/sample/cards";
import { SampleBook } from "@/features/sample/book";
import { MoreCards } from "@/features/sample/more-cards";
import { MyCall } from "@/features/sample/my-call";
import type { MyStory } from "@/features/sample/my-story";
import { cardsNote, computerVoiceNote, crowTitle, sampleStory, shortComputerNote } from "@/features/sample/sample";
import { moreStories } from "@/features/sample/stories";
import { SampleGrownUps } from "@/features/teaser/sample";

const { mine, drawings } = vi.hoisted(() => ({ mine: { now: null as unknown }, drawings: { mine: null as unknown } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/demo/book" }));
vi.mock("@/features/teaser/actions", () => ({}));
vi.mock("@/features/book/actions", () => ({ freshPicture: async () => null, freshStoryVoice: async () => null, removeDrawing: async () => false }));
vi.mock("@/features/sample/my-story", async (original) => ({ ...(await original<typeof import("@/features/sample/my-story")>()), useMyStory: () => mine.now }));
vi.mock("@/features/sample/practice", () => ({ PracticeCall: ({ ways }: { ways: ReactNode }) => createElement("section", { id: "after-practice" }, ways) }));
/** The book first looks for the drawing of the visitor's story. Here it has looked already. */
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return { ...react, useState: (first: unknown) => react.useState(first === null && drawings.mine ? drawings.mine : first) };
});

const myStory = (change: Partial<MyStory> = {}): MyStory => ({
  key: "my-key",
  story: { ...sampleStory, title: "The Thirsty Crow", teller: "Nani" },
  sound: new Blob(["x"]),
  url: "blob:mine",
  made: "2026-12-27T08:00:00.000Z",
  signature: "s",
  questions: { opening: "Hi", questions: [{ text: "फिर?", romanised: "Phir?", english: "And then?" }] },
  ...change,
});

beforeEach(() => {
  mine.now = null;
  drawings.mine = null;
});

describe("the ways on from a sample screen", () => {
  it("offers another story at the end of the crow's cards and of the other stories' cards", () => {
    expect(renderToStaticMarkup(createElement(SampleCards))).toMatch(/href="\/demo\/stories\/monkey\/bedtime"[^>]*>Another story</);
    const lion = moreStories.find((story) => story.id === "lion")!;
    expect(renderToStaticMarkup(createElement(MoreCards, { story: lion }))).toMatch(/href="\/demo\/stories\/elephants\/bedtime"[^>]*>Another story</);
  });

  it("says one short thing under the cards of a sample story", () => {
    const lion = moreStories.find((story) => story.id === "lion")!;
    for (const html of [renderToStaticMarkup(createElement(SampleStoryPage)), renderToStaticMarkup(createElement(MoreCards, { story: lion }))]) {
      expect(html.match(/by Sarvam/g)).toHaveLength(1);
      expect(html).toMatch(/<p [^>]*>A sample\. Voice by Sarvam\.<\/p><\/div>/);
    }
  });

  it("leads from the visitor's own practice to a call with the visitor's own story", () => {
    mine.now = myStory();
    const html = renderToStaticMarkup(createElement(MyCall, { practice: true, questionsEnabled: true }));
    const ways = html.slice(html.indexOf('id="after-practice"'), html.indexOf("</section>", html.indexOf('id="after-practice"')));
    expect(ways).toMatch(/btn-grape[^>]*href="\/demo\/ring\?mine"[^>]*>Call on a second phone</);
    expect(ways).toContain('href="/demo/mine/draw"');
  });

  it('leads "Call now" for grown-ups to the call between two phones', () => {
    const html = renderToStaticMarkup(createElement(SampleGrownUps));
    expect(html).toMatch(/<a[^>]*href="\/demo\/ring"[^>]*>[\s\S]*?Call now<\/a>/);
    expect(html).toContain("This is a sample. Voice by Sarvam.");
    expect(html).not.toMatch(/computer made/i);
  });

  it("leads back from the call to the sample family", () => {
    const source = readFileSync(resolve(process.cwd(), "src/features/sample/try-call.tsx"), "utf8");
    expect(source).toMatch(/<Link href="\/" [^>]*>\s*Back to the sample family/);
  });

  it("names Sarvam for the sample voices", () => {
    expect(computerVoiceNote).toBe("This is a sample. Voice by Sarvam. In your family, it is your real grandparent.");
    expect(shortComputerNote).toBe("A sample. Voice by Sarvam.");
    expect(cardsNote).toBe(shortComputerNote);
  });
});

describe("the sample book", () => {
  const cards = () => renderToStaticMarkup(createElement(SampleBook, null, null)).split("<li ").slice(1).filter((card) => card.includes("<h2"));

  it("says each title in another script in English too, right under it", () => {
    const five = cards().slice(1);
    expect(five).toHaveLength(moreStories.length);
    five.forEach((card, i) => expect(card).toMatch(new RegExp(`<h2[^>]*>${moreStories[i].story.title}</h2><p lang="en"[^>]*>${moreStories[i].english}</p>`)));
  });

  it("puts each story in the cloth of its own cards", () => {
    const clothIn = (html: string) => html.match(/bg-(indigo|peacock|jamun|kokum) /)?.[1];
    const own = [renderToStaticMarkup(createElement(SampleCards)), ...moreStories.map((story) => renderToStaticMarkup(createElement(MoreCards, { story })))].map(clothIn);
    expect(cards().map(clothIn)).toEqual(own);
    expect(new Set(own).size).toBe(4);
  });
});

describe("the crow in the family book", () => {
  const titles = (html: string) => [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1]);
  const book = (story: MyStory) => {
    mine.now = story;
    drawings.mine = { key: story.key, drawing: null };
    return renderToStaticMarkup(createElement(SampleBook, { more: [] } as unknown as Parameters<typeof SampleBook>[0], null));
  };

  it("stands there once when the visitor's story came from the sample recording", () => {
    const html = book(myStory({ sampleVoice: true }));
    expect(titles(html)).toEqual(["The Thirsty Crow"]);
    expect(html).not.toContain("drawing is a made-up sample");
    expect(html).not.toContain("Draw your own idea");
  });

  it("stays beside a story that the visitor told", () => {
    const html = book(myStory({ story: { ...sampleStory, title: "The fox", teller: "Dadi" } }));
    expect(titles(html)).toEqual(["The fox", crowTitle]);
    expect(html).toContain("drawing is a made-up sample");
  });
});
