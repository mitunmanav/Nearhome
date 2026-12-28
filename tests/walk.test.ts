import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MyStory } from "@/features/sample/my-story";
import { PracticeIntro } from "@/features/sample/practice";
import { sampleStory } from "@/features/sample/sample";
import { moreStories } from "@/features/sample/stories";
import { familyOf } from "@/features/sample/try-call";
import { SampleWayOn } from "@/features/sample/way-on";

const { mine } = vi.hoisted(() => ({ mine: { now: null as unknown, drawing: null as unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/",
  notFound: () => {
    throw new Error("not found");
  },
}));
vi.mock("@/features/teaser/actions", () => ({}));
vi.mock("@/features/book/actions", () => ({ freshPicture: async () => null, freshStoryVoice: async () => null, removeDrawing: async () => false }));
vi.mock("@/features/sample/my-story", async (original) => ({ ...(await original<typeof import("@/features/sample/my-story")>()), useMyStory: () => mine.now }));
/** The book first looks for the drawing of the visitor's story. Here it has looked already. */
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return { ...react, useState: (first: unknown) => react.useState(first === null && mine.drawing ? mine.drawing : first) };
});

type PageModule = { default: (props: { params: Promise<Record<string, string>>; searchParams: Promise<object> }) => ReactNode | Promise<ReactNode> };
const pages = import.meta.glob<PageModule>("../src/app/**/page.tsx");
const doors = import.meta.glob("../src/app/**/route.ts");

/** The page behind an address, with what its [parts] stand for. */
function pageOf(path: string) {
  for (const [file, load] of Object.entries(pages)) {
    const route = file.replace("../src/app", "").replace(/\/page\.tsx$/, "");
    const names = [...route.matchAll(/\[(\w+)\]/g)].map((match) => match[1]);
    const match = new RegExp(`^${route.replace(/\[\w+\]/g, "([^/]+)")}/?$`).exec(path);
    // A page with a fixed name wins over one with a [part].
    if (match && !(names.length && pages[`../src/app${path}/page.tsx`])) return { load, params: Object.fromEntries(names.map((name, i) => [name, match[i + 1]])) };
  }
  return null;
}

const plain = (html: string) => html.replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'").replaceAll("&amp;", "&").trim();

async function open(address: string): Promise<string> {
  const page = pageOf(address.split(/[?#]/)[0]);
  if (!page) throw new Error(`no page at ${address}`);
  const withDrawing = mine.now && address === "/demo/book";
  mine.drawing = withDrawing ? { key: myStory.key, drawing: null } : null;
  const props = { params: Promise.resolve(page.params), searchParams: Promise.resolve({}) };
  return renderToStaticMarkup((await (await page.load()).default(props)) as ReactElement);
}

const linksIn = (html: string) =>
  [...html.matchAll(/<a\b([^>]*)>(.*?)<\/a>/g)].map(([, attributes, inside]) => ({
    href: (/\bhref="([^"]*)"/.exec(attributes)?.[1] ?? "").replaceAll("&amp;", "&"),
    main: /\bdata-next=/.test(attributes),
    text: plain(inside),
  }));

const crow = { id: "crow", teller: "Nani", bedtime: "/demo/bedtime", steps: ["/demo/bedtime", "/demo/story", "/demo/call", "/demo/draw", "/demo/book"] };
const six = [crow, ...moreStories.map((story) => ({ id: story.id, teller: story.teller, bedtime: story.steps[0].href, steps: story.steps.map((step) => step.href) }))];
const own = ["/demo/mine/bedtime", "/demo/mine/story", "/demo/mine/call", "/demo/mine/draw", "/demo/book"];

const myStory: MyStory = {
  key: "my-key",
  story: { ...sampleStory, title: "The fox", teller: "Dadi" },
  sound: new Blob(["x"]),
  url: "blob:mine",
  made: "2026-12-27T08:00:00.000Z",
  signature: "s",
};
const withMyStory = () => {
  mine.now = myStory;
};

beforeEach(() => {
  mine.now = null;
  mine.drawing = null;
  for (const name of ["KEY", "ORG", "WORKSPACE", "APP"]) vi.stubEnv(`SARVAM_AGENTS_${name}`, "set");
  vi.stubEnv("SARVAM_PLANNER_AGENT", "set");
});
afterEach(() => vi.unstubAllEnvs());

/** Goes from screen to screen by the one main link. */
async function follow(from: string, times: number) {
  const way: { at: string; says: string }[] = [];
  let at = from;
  for (let i = 0; i < times; i++) {
    const main = linksIn(await open(at)).filter((link) => link.main);
    expect(main, `one main link at ${at}`).toHaveLength(1);
    way.push({ at, says: main[0].text });
    at = main[0].href;
  }
  return { way, end: at };
}

describe("the walk", () => {
  it("starts with the front page's first button", async () => {
    const { way, end } = await follow("/", 1);
    expect(way[0].says).toBe("Hear a story");
    expect(end).toBe(crow.bedtime);
  });

  it.each(six)("goes through all five steps by the main button: $id", async ({ teller, bedtime, steps }) => {
    expect(linksIn(await open("/")).map((link) => link.href)).toContain(bedtime);
    const { way, end } = await follow(bedtime, 5);
    expect(way.map((step) => step.at)).toEqual(steps);
    expect(way.map((step) => step.says)).toEqual(["Story cards", `Call ${teller}`, "Draw the ending", "Family book", "Now tell your own"]);
    expect(end).toBe("/demo/try");
  });

  it("goes the same way with the visitor's own story", async () => {
    withMyStory();
    const { way, end } = await follow(own[0], 5);
    expect(way.map((step) => step.at)).toEqual(own);
    expect(way.map((step) => step.says)).toEqual(["Story cards", "Call Dadi", "Draw the ending", "Family book", "Now tell your own"]);
    expect(end).toBe("/demo/try");
  });

  it("opens the cards with Read the cards, and keeps bedtime quiet", async () => {
    for (const { steps } of six) {
      const html = await open(steps[1]);
      expect(html).toMatch(/<button[^>]*data-next=""[^>]*>Read the cards</);
      expect(html).toMatch(new RegExp(`<a class="[^"]*underline[^"]*" href="${steps[0]}"[^>]*>Listen at bedtime<`));
    }
  });
});

describe("bedtime", () => {
  it.each(six)("has the logo, the way home and the five steps, in night colours: $id", async ({ id, steps }) => {
    const html = await open(steps[0]);
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    expect(header).toMatch(/<a [^>]*href="\/"[^>]*>.*Nearhome<\/a>/);
    // These screens are dark in both themes, so the switch would do nothing there.
    expect(header).toMatch(/<button[^>]*data-theme-toggle=""[^>]*class="[^"]*group-has-data-\[night=true\]\/page:hidden/);
    const nav = /<nav aria-label="([^"]+)"[^>]*>(.*?)<\/nav>/.exec(html)!;
    expect(nav[1]).toBe(id === "crow" ? "Sample family" : moreStories.find((story) => story.id === id)!.english);
    expect(linksIn(nav[2]).map((link) => link.href)).toEqual(steps);
    expect(nav[2]).toMatch(new RegExp(`href="${steps[0]}"[^>]*aria-current="step"|aria-current="step"[^>]*href="${steps[0]}"`));
    expect(html).toContain('data-night="true"');
    expect(html.match(/<main\b/g)).toHaveLength(1);
  });

  it("has them with the visitor's own story too", async () => {
    withMyStory();
    const html = await open(own[0]);
    expect(linksIn(html).map((link) => link.href)).toEqual(expect.arrayContaining(["/", ...own]));
  });

  it("lets them fade with the buttons, and shows them while nothing plays", async () => {
    const html = await open(crow.bedtime);
    // Not hushed before the voice starts. buttonsHidden in light.ts says when, and tests/light.test.ts checks it.
    expect(html).toContain('data-hush="false"');
    for (const part of ["header", "nav"]) expect(html).toMatch(new RegExp(`<${part}\\b[^>]*group-has-data-\\[hush=true\\]/page:opacity-0`));
    const source = readFileSync(resolve(process.cwd(), "src/features/kid/bedtime.tsx"), "utf8");
    expect(source).toContain("data-hush={framed ? hidden : undefined}");
    expect(source).toContain('window.addEventListener("keydown", wake)');
  });
});

describe("the call step", () => {
  const choices = (html: string) => [...html.slice(html.indexOf('aria-labelledby="who-can-be"')).matchAll(/<span class="block font-heading[^>]*>([^<]*)<\/span><span[^>]*>([^<]*)</g)].map((match) => [match[1], match[2]]);

  it.each(six)("shows the teller and three choices that say who talks to whom: $id", async ({ id, teller, steps }) => {
    const html = (await open(steps[2])).replaceAll("&#x27;", "'");
    expect(html).toMatch(new RegExp(`<h1[^>]*>Call ${teller}</h1>`));
    const ring = linksIn(html).find((link) => link.text.startsWith("Somebody near me"));
    expect(ring?.href).toBe(id === "crow" ? "/demo/ring" : `/demo/ring?story=${id}`);
    expect(html).toContain(`Only ${teller} knows the ending.`);
    expect(html).toContain(`This is a sample, so who can be ${teller}?`);
    expect(choices(html)).toEqual([
      ["Somebody near me", `They open ${teller}'s side on their phone. You call them, or they call you.`],
      ["I'm alone", "Practise with Asha, a computer helper. She doesn't know the ending."],
      [`${teller} has a button phone`, "It works too, without an app or internet. See how."],
    ]);
    // The strongest look belongs to the first one alone.
    expect(html.match(/border-lamp bg-lamp/g)).toHaveLength(1);
    expect(html.indexOf("border-lamp bg-lamp")).toBeLessThan(html.indexOf("Somebody near me"));
    expect(html.indexOf("Draw the ending", html.indexOf("who-can-be"))).toBeGreaterThan(html.indexOf("has a button phone"));
    expect(html).toContain("1 of 3");
  });

  it.each(six)("tells how a button phone is called, and dials nobody: $id", async ({ id, teller, steps }) => {
    const html = await open(steps[2]);
    const child = id === "crow" ? "Meera" : moreStories.find((story) => story.id === id)!.child;
    const how = /<details\b[^>]*>(.*?)<\/details>/.exec(html)![1];
    expect(plain(/<summary[^>]*>(.*?)<\/summary>/.exec(how)![1])).toContain(`${teller} has a button phone`);
    expect([...how.matchAll(/<li\b[^>]*>(.*?)<\/li>/g)].map((match) => plain(match[1]))).toEqual([
      `1A parent saves ${teller}'s number once.`,
      `2${child} taps “Call ${teller}”, and the phone makes a normal call.`,
      `3${teller} picks up as always. She can also ring the family herself, whenever she likes.`,
    ]);
    expect(how).toContain("A normal call can cost money. This sample dials nobody.");
    expect(html).not.toMatch(/tel:|<input|<form/);
  });

  it("has words that fit a real grandparent for the visitor's own story, and the made-up ones for the sample recording", async () => {
    withMyStory();
    const own = plain(await open("/demo/mine/call"));
    expect(own).toContain("Who can take the call: Dadi, or somebody who plays Dadi?");
    expect(own).toContain("Your child taps “Call Dadi”");
    expect(own).not.toMatch(/This is a sample, so|Meera|She can/);
    mine.now = { ...myStory, story: { ...myStory.story, teller: "Nani" }, sampleVoice: true };
    expect(plain(await open("/demo/mine/call"))).toContain("This is a sample, so who can be Nani?");
  });

  it("has no practice button where the practice isn't set up, and still leads on", async () => {
    vi.stubEnv("SARVAM_AGENTS_APP", "");
    const html = await open("/demo/call");
    expect(choices(html.replaceAll("&#x27;", "'")).map(([title]) => title)).toEqual(["Somebody near me", "Nani has a button phone"]);
    expect(linksIn(html).filter((link) => link.main).map((link) => link.href)).toEqual(["/demo/draw"]);
  });
});

describe("every link", () => {
  const screens = ["/", ...six.flatMap((story) => story.steps), "/demo/try", "/demo/ring", "/demo/recipe", "/demo/grown-ups", "/how-it-works", "/faq", "/privacy"];

  const wrong = (href: string) => {
    const path = href.split(/[?#]/)[0];
    if (/^(https:|mailto:|#)/.test(href)) return false;
    if (["/demo", "/setup-check", "/confirm", "/password", "/start/forgot"].includes(path) || /have=account/.test(href)) return true;
    return !pageOf(path) && !doors[`../src/app${path}/route.ts`];
  };

  it.each([...new Set(screens)])("on %s leads to a page that exists, and to no sign-in, no /demo and no /setup-check", async (screen) => {
    const links = linksIn(await open(screen));
    if (screen !== "/demo/ring") expect(links.length).toBeGreaterThan(0);
    for (const { href, text } of links) expect(wrong(href), `${text} -> ${href}`).toBe(false);
  });

  it("is right with the visitor's own story too, and without one", async () => {
    for (const has of [true, false]) {
      if (has) withMyStory();
      else mine.now = null;
      for (const screen of own) for (const { href, text } of linksIn(await open(screen))) expect(wrong(href), `${screen}: ${text} -> ${href}`).toBe(false);
    }
  });

  it("notices a wrong one", () => {
    for (const href of ["/demo", "/demo?x=1", "/setup-check", "/start?have=account", "/password", "/nowhere"]) expect(wrong(href), href).toBe(true);
  });
});

describe("the samples need no Sarvam", () => {
  it.each(six)("shows and plays $id from saved files only", async ({ steps }) => {
    for (const screen of steps) {
      const html = await open(screen);
      expect(html).not.toContain("/api/");
      const files = [...html.matchAll(/(?:src|href)="(\/(?:sample|nearhome)\/[^"]+)"|url\((?:&#x27;|')?(\/(?:sample|nearhome)\/[^)&']+)/g)].map((match) => match[1] ?? match[2]);
      for (const file of files) expect(existsSync(resolve(process.cwd(), "public", file.slice(1))), `${screen}: ${file}`).toBe(true);
    }
    expect(await open(steps[0])).toMatch(/<audio[^>]*src="\/sample\//);
  });
});

describe("no dead end", () => {
  it("offers the sample story wherever a try can't go on", () => {
    expect(linksIn(renderToStaticMarkup(createElement(SampleWayOn)))).toEqual([{ href: "/demo/bedtime", main: false, text: "Hear the sample story" }]);
    const intro = (problem: string | null) => linksIn(renderToStaticMarkup(createElement(PracticeIntro, { teller: "Nani", problem, onStart: () => undefined, onClose: () => undefined })));
    expect(intro(null)).toEqual([]);
    expect(intro("The microphone is off.").map((link) => link.href)).toEqual(["/demo/bedtime"]);
    // Every screen that shows a problem of a try shows the way on beside it.
    for (const file of ["sample/try-story", "sample/my-call", "sample/english-voice", "sample/practice", "recipe/try-recipe"]) {
      expect(readFileSync(resolve(process.cwd(), `src/features/${file}.tsx`), "utf8"), file).toMatch(/problem[^\n]*<SampleWayOn|<Problem>\{problem\}<\/Problem>\s*<SampleWayOn/);
    }
  });

  it("goes on with the same story when there is no second phone", () => {
    expect(familyOf("")).toMatchObject({ teller: "Nani", child: "Meera", drawAt: "/demo/draw" });
    expect(familyOf("?mine").drawAt).toBe("/demo/mine/draw");
    for (const story of moreStories) expect(familyOf(`?story=${story.id}`)).toMatchObject({ teller: story.teller, child: story.child, drawAt: story.steps[3].href });
    expect(familyOf("?story=nobody")).toEqual(familyOf(""));
  });

  it("offers one's own voice and the sample recording side by side, a file quietly, and no microphone before the consent", async () => {
    const html = await open("/demo/try");
    expect(html).toMatch(/<button[^>]*>.*?Use my voice/);
    expect(html).toMatch(/<button[^>]*>.*?Use Nani(?:'|&#x27;)s sample recording/);
    expect(html).toMatch(/Or choose an audio file<input type="file"/);
    expect(html).not.toContain("I agree. Start");
    const source = readFileSync(resolve(process.cwd(), "src/features/sample/try-story.tsx"), "utf8");
    expect(source).toContain("This is for a grown-up. Your recording goes to Sarvam.");
    expect(source).toContain("I&apos;m a grown-up and I agree. Start");
    expect(source).toContain("the recording goes through our server to a company called Sarvam, which turns it into text. Sarvam has its own rules about what it keeps.");
  });
});
