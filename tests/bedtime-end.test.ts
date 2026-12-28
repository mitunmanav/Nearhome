import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Bedtime } from "@/features/kid/bedtime";
import { SampleBedtime } from "@/features/sample/bedtime";
import { MoreBedtime } from "@/features/sample/more-bedtime";
import { moreStories } from "@/features/sample/stories";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/" }));
/** The voice has just stopped before the ending. */
vi.mock("@/features/kid/use-story-sound", () => ({
  useStorySound: () => ({ audio: { current: null }, src: undefined, events: {}, phase: "ended", seconds: 60, length: 60, play: () => undefined, pause: () => undefined }),
}));

const links = (html: string) =>
  [...html.matchAll(/<a\b([^>]*)>(.*?)<\/a>/g)].map(([, attributes, inside]) => ({
    href: /\bhref="([^"]*)"/.exec(attributes)?.[1],
    main: /\bdata-next=/.test(attributes),
    text: inside.replace(/<[^>]+>/g, ""),
  }));

const samples = [
  { id: "crow", teller: "Nani", call: "/demo/call", cards: "/demo/story", screen: createElement(SampleBedtime) },
  ...moreStories.map((story) => ({ id: story.id, teller: story.teller, call: story.steps[2].href, cards: story.steps[1].href, screen: createElement(MoreBedtime, { story }) })),
];

describe("where the story stops at bedtime", () => {
  it.each(samples)("makes the call the one main button, and keeps the question and the cards: $id", ({ teller, call, cards, screen }) => {
    const html = renderToStaticMarkup(screen);
    expect(html).toContain("And then?");
    expect(links(html).filter((link) => link.main)).toEqual([{ href: call, main: true, text: `Call ${teller}` }]);
    expect(html).toContain(`Ask ${teller}</button>`);
    expect(links(html)).toContainEqual({ href: cards, main: false, text: "Story cards" });
  });

  it("keeps a family's own bedtime dark: the call is a quiet link", () => {
    const ask = { asked: "no" as const, nudge: "", send: async () => true, call: "/kid/call/1" };
    const html = renderToStaticMarkup(createElement(Bedtime, { title: "The owl", teller: "Paati", url: null, freshUrl: async () => null, back: "/kid/stories/1", ask, picture: null }));
    expect(links(html)).toContainEqual({ href: "/kid/call/1", main: false, text: "Call Paati" });
    expect(html).not.toContain("btn-grape");
  });
});
