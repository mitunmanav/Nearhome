import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TellRoom } from "@/features/ask/tell-room";
import type { CallProps } from "@/features/call/call-props";
import { start } from "@/features/call/steps";
import { groups } from "@/features/help/faq";
import { elderText } from "@/features/story/elder-text";

const { line: opened } = vi.hoisted(() => ({ line: { now: null as unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/client", () => ({ browserClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, unstable_cache: <T>(make: T) => make }));
vi.mock("@/features/call/use-room", () => ({ useRoom: () => opened.now }));

describe("a real grandparent's own page", () => {
  const call: CallProps = { elderId: "e", side: "elder", me: "e", language: "hi-IN", name: "मीरा", names: {} };
  const page = (more: object = {}, own: CallProps | null = call) => {
    opened.now = own && { room: { call: () => undefined, recording: () => undefined }, view: { ...start("elder", 0), stuck: false, ...more } };
    return renderToStaticMarkup(
      createElement(TellRoom, { questions: [], drawing: null, ownPhone: false, childName: "मीरा", teller: { id: "e", familyId: "f", language: "hi-IN" }, call: own }),
    );
  };

  it("has a button to call the child without a question waiting, in her language, under the record button", () => {
    const { text } = elderText("hi-IN");
    const shown = page();
    expect(shown).toContain(text.call.call("मीरा"));
    expect(shown).toContain(text.call.how);
    expect(shown.indexOf(text.record)).toBeLessThan(shown.indexOf(text.call.call("मीरा")));
  });

  it("has none when calls are off, when nobody is there to call, or during a call", () => {
    const words = elderText("hi-IN").text.call.how;
    expect(page({}, null)).not.toContain(words);
    expect(page({}, { ...call, name: "" })).not.toContain(words);
    expect(page({ stage: "talking", talkingSince: 1 })).not.toContain(words);
  });
});

describe("the question about it", () => {
  it("says that the child's page has to be open, and that any phone can ring the family", () => {
    const asked = groups.find((group) => group.id === "ending")!.questions.find((part) => part.title === "Can the grandparent call the child?");
    const words = asked!.blocks.join(" ");
    expect(words).toMatch(/^Yes\./);
    expect(words).toContain("a closed page can't ring");
    expect(words).toContain("also a button phone, they ring the family's normal number");
  });
});
