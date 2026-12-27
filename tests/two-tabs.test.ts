import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sampleStory } from "@/features/sample/sample";

import { pretendStorage } from "./pretend-storage";

const sound = () => new Blob(["sound"], { type: "audio/wav" });
const english = [{ position: 1, mp3: "bXAz" }];
const questions = { opening: "Hello", questions: [1, 2, 3].map((n) => ({ text: `${n}`, romanised: `${n}`, english: `${n}` })) };
const picture = { file: new Blob(["draw"], { type: "image/webp" }), width: 10, height: 20 };

/** Each tab has its own copy of the code. They share only the storage. */
async function tab() {
  vi.resetModules();
  return { ...(await import("@/features/sample/my-story")), ...(await import("@/features/sample/mine")) };
}

describe("a visitor's story in two tabs", () => {
  let storage: ReturnType<typeof pretendStorage>;
  beforeEach(() => {
    storage = pretendStorage();
    vi.stubGlobal("indexedDB", storage.indexedDB);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is gone in both when it is taken out in one, with its drawing, and nothing brings it back", async () => {
    const [one, two] = [await tab(), await tab()];
    const { key } = await one.keepStory({ ...sampleStory, title: "Mine" }, sound());
    await one.keepStoryDrawing(key, picture);
    expect((await two.findStory())?.story.title).toBe("Mine");
    expect(await two.findStoryDrawing(key)).toMatchObject({ width: 10 });

    await two.forgetStory();
    expect(await one.findStory()).toBeUndefined();
    expect(await one.findStoryDrawing(key)).toBeUndefined();
    await one.keepEnglish(key, english);
    await one.keepQuestions(key, questions);
    for (const each of [one, two]) expect(await each.findStory()).toBeUndefined();
  });

  it("keeps what each tab adds to the same story, and adds nothing to another one", async () => {
    const [one, two] = [await tab(), await tab()];
    const first = await one.keepStory({ ...sampleStory, title: "First" }, sound());
    await two.findStory();
    await Promise.all([one.keepEnglish(first.key, english), two.keepQuestions(first.key, questions)]);
    for (const each of [one, two]) expect(await each.findStory()).toMatchObject({ english, questions });

    await two.keepStory({ ...sampleStory, title: "Second" }, sound());
    await one.keepEnglish(first.key, english);
    const now = await one.findStory();
    expect(now?.story.title).toBe("Second");
    expect(now?.english).toBeUndefined();
  });

  it("takes out the other drawings in both tabs too", async () => {
    const [one, two] = [await tab(), await tab()];
    await one.keepMine("d", picture);
    await one.keepSampleDrawing("lion", picture);
    await two.forgetMine();
    await two.forgetSampleDrawing("lion");
    expect(await one.findMine()).toBeUndefined();
    expect(await one.findSampleDrawing("lion")).toBeUndefined();
  });

  it("lasts as long as the page when the storage is full, and no older story takes its place", async () => {
    const one = await tab();
    await one.keepStory({ ...sampleStory, title: "Old" }, sound());
    storage.state.full = true;
    const { key } = await one.keepStory({ ...sampleStory, title: "New" }, sound());
    await one.keepEnglish(key, english);
    expect(await one.findStory()).toMatchObject({ story: { title: "New" }, english });
    expect(await (await tab()).findStory()).toBeUndefined();
  });

  it("remembers English that was paid for when only that didn't fit", async () => {
    const one = await tab();
    const { key } = await one.keepStory({ ...sampleStory, title: "Mine" }, sound());
    storage.state.full = true;
    await one.keepEnglish(key, english);
    expect(await one.findStory()).toMatchObject({ story: { title: "Mine" }, english });
  });
});
