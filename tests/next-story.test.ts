import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AnotherStory } from "@/features/sample/another-story";
import { bedtimeOf, heardStories, markHeard, pickNext, sampleOrder, storyAfter, useNextStory, withHeard } from "@/features/sample/next-story";
import { StartButton } from "@/features/sample/start-button";
import { moreStories } from "@/features/sample/stories";
import { WORLDS } from "@/features/landing/modes";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

/** What a tap on the link does. */
function tap(now?: string, keys: Record<string, unknown> = {}) {
  let next: ReturnType<typeof useNextStory> | undefined;
  function Link() {
    next = useNextStory(now);
    return null;
  }
  renderToStaticMarkup(createElement(Link));
  const event = { defaultPrevented: false, button: 0, preventDefault: vi.fn(), ...keys };
  next?.onClick(event as never);
  return event.preventDefault;
}

describe("the next sample story", () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    push.mockReset();
    vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("knows the same stories as the site, in the same order", () => {
    expect(sampleOrder).toEqual(["crow", ...moreStories.map((story) => story.id)]);
    for (const story of moreStories) expect(bedtimeOf(story.id)).toBe(story.steps[0].href);
  });

  it("opens the crow first, then each story not heard yet, and starts again after all of them", () => {
    const opened: string[] = [];
    for (let i = 0; i < 8; i++) {
      tap();
      const address = push.mock.lastCall?.[0] as string;
      opened.push(address);
      markHeard(sampleOrder.find((id) => bedtimeOf(id) === address) ?? "");
    }
    expect(opened).toEqual([...sampleOrder, "crow", "monkey"].map(bedtimeOf));
  });

  it("offers a story again that was opened but not heard", () => {
    tap();
    tap();
    expect(push.mock.calls).toEqual([["/demo/bedtime"], ["/demo/bedtime"]]);
  });

  it("never offers the story on the screen as another one", () => {
    for (const now of sampleOrder) {
      for (const heard of [[], [...sampleOrder], sampleOrder.filter((id) => id !== now)]) expect(pickNext(heard, now)).not.toBe(now);
      expect(storyAfter(now)).not.toBe(now);
    }
    tap("crow");
    expect(push).toHaveBeenLastCalledWith("/demo/stories/monkey/bedtime");
  });

  it("begins a new round with the story that was just heard", () => {
    expect(withHeard(["crow"], "crow")).toEqual(["crow"]);
    expect(withHeard([...sampleOrder], "crow")).toEqual(["crow"]);
    // Pausing and going on in the last story is no new round.
    expect(withHeard([...sampleOrder], "tiger")).toEqual([...sampleOrder]);
  });

  it("works without storage, with broken storage, and leaves a new tab to the browser", () => {
    kept.set("nearhome-heard-stories", "{broken");
    expect(heardStories()).toEqual([]);
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    markHeard("crow");
    tap();
    expect(push).toHaveBeenLastCalledWith("/demo/bedtime");
    push.mockReset();
    expect(tap(undefined, { ctrlKey: true })).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps a plain address in every link, for a page without JavaScript", () => {
    expect(renderToStaticMarkup(createElement(StartButton))).toContain('href="/demo/bedtime"');
    expect(renderToStaticMarkup(createElement(AnotherStory, { now: "crow" }))).toMatch(/href="\/demo\/stories\/monkey\/bedtime"[^>]*>Another story</);
    expect(renderToStaticMarkup(createElement(AnotherStory, { now: "tiger" }))).toContain('href="/demo/bedtime"');
    expect(WORLDS.bedtime.actions.filter((action) => action.sample).map((action) => [action.label, action.href])).toEqual([["Hear a sample", "/demo/bedtime"]]);
  });
});
