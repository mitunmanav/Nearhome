import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const kept = vi.hoisted(() => ({ take: null as unknown, problem: null as unknown, nulls: 0 }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));
/** The screen's first two empty states are the recording and the problem. */
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return {
    ...react,
    useState: (first: unknown) => {
      if (first !== null) return react.useState(first);
      kept.nulls += 1;
      return react.useState(kept.nulls === 1 ? kept.take : kept.nulls === 2 ? kept.problem : first);
    },
  };
});

import { says, TryStory } from "@/features/sample/try-story";

const take = { sound: new Blob(["sound"], { type: "audio/webm" }), type: "audio/webm", seconds: 20 };
const show = (problem: keyof typeof says | null, recording: unknown = take) => {
  Object.assign(kept, { take: recording, problem, nulls: 0 });
  return renderToStaticMarkup(createElement(TryStory)).replaceAll("&#x27;", "'");
};
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((match) => match[1].replace(/<[^>]+>/g, "").trim());

afterEach(() => Object.assign(kept, { take: null, problem: null, nulls: 0 }));

describe("the visitor's recording after a problem", () => {
  it("stays, with a way to send it again and Nani's sample, when only the cards were refused", () => {
    expect(says.no_cards).toBe("Sarvam didn't make the cards this time. Try again, or use Nani's sample recording.");
    const html = show("no_cards");
    expect(html).toContain(says.no_cards);
    expect(html).not.toContain(says.refused);
    expect(buttons(html)).toEqual(expect.arrayContaining(["Try again", "Use Nani's sample recording"]));
  });

  it("can still be sent when the sample didn't load", () => {
    expect(buttons(show("sample"))).toEqual(expect.arrayContaining(["Try again", "Use Nani's sample recording"]));
  });

  it.each(["no_cards", "sample"] as const)("shows each way once after %s, and one way on to the sample story", (problem) => {
    const html = show(problem);
    const ways = ["Try again", "Use Nani's sample recording", "Choose another way"];
    expect(buttons(html).filter((name) => !/^(Play|Pause|Listen)/.test(name) && name)).toEqual(ways);
    expect(html.match(/href="\/demo\/bedtime"/g)).toHaveLength(1);
  });

  it("offers no second sending when the recording itself couldn't be read", () => {
    const names = buttons(show("refused"));
    expect(names).not.toContain("Try again");
    expect(names).not.toContain("Make my cards");
    expect(names).not.toContain("Use Nani's sample recording");
  });

  it("shows the sample once before there is a recording, and not beside a fresh one", () => {
    expect(buttons(show(null, null)).filter((name) => name.startsWith("Use Nani's sample recording"))).toHaveLength(1);
    expect(buttons(show(null))).not.toContain("Use Nani's sample recording");
  });
});
