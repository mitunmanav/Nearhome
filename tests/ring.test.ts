import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Answerer, Caller, familyOf } from "@/features/sample/try-call";
import { child, teller } from "@/features/sample/sample";
import { start, step, type Event, type State } from "@/features/call/steps";
import type { Body, Message } from "@/features/call/message";

const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const both = (search: string, taken = false) => {
  const family = familyOf(search);
  return [
    words(renderToStaticMarkup(createElement(Caller, { family, address: "https://test/demo/ring#1", invitation: "", here: false, taken, onCall: () => undefined }))),
    words(renderToStaticMarkup(createElement(Answerer, { family, taken }))),
  ];
};

describe("a visitor's own two phones", () => {
  it("use no name for the visitor's own story, on either phone", () => {
    const family = familyOf("?mine");
    expect(family.search).toBe("?mine");
    for (const screen of both("?mine")) {
      expect(screen).not.toContain(teller);
      expect(screen).not.toContain(child);
    }
    expect(both("?mine")[0]).toContain("Call for the ending");
    expect(both("?mine")[1]).toContain("You are the storyteller now");
    // The name a visitor typed stays in the browser that keeps the story.
    expect(familyOf("?mine&teller=Asha")).toEqual(family);
  });

  it("keep the names of the sample stories", () => {
    expect(both("")[0]).toContain(`Call ${teller} for real`);
    expect(both("")[1]).toContain(`You are ${teller} now`);
  });

  it("tell a third one that the call is taken", () => {
    for (const search of ["", "?mine"]) for (const screen of both(search, true)) expect(screen).toContain("Two phones are already on this call, and only two can talk.");
    for (const screen of both("")) expect(screen).not.toContain("only two can talk");
  });
});

/** Any number of phones on one line. Each message reaches all the others. */
function line(sides: ("family" | "elder")[]) {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  let now = 1_000;
  const phones: { me: { phone: string; who: string }; state: State }[] = [];
  const act = (n: number, event: object) => {
    const queue: Message[] = [];
    const apply = (i: number, happening: object) => {
      const next = step(phones[i].state, { ...happening, now } as Event, phones[i].me);
      phones[i].state = next.state;
      next.say.forEach((body: Body) => queue.push({ from: phones[i].me.phone, ...body }));
    };
    apply(n, event);
    for (let message = queue.shift(); message; message = queue.shift()) phones.forEach((phone, i) => phone.me.phone !== message!.from && apply(i, { type: "heard", message }));
  };
  const open = (side: "family" | "elder") => {
    phones.push({ me: { phone: id(phones.length + 1), who: id(phones.length + 101) }, state: start(side, now) });
    act(phones.length - 1, { type: "line", up: true });
  };
  sides.forEach(open);
  return {
    act,
    open,
    at: (n: number) => phones[n].state,
    wait: (ms: number) => {
      for (let passed = 0; passed < ms; passed += 500) {
        now += 500;
        phones.forEach((_, i) => act(i, { type: "tick" }));
      }
    },
  };
}

describe("three phones with one link", () => {
  const answered = (sides: ("family" | "elder")[]) => {
    const phones = line(sides);
    phones.act(0, { type: "call", call: "00000000-0000-4000-8000-000000000900" });
    phones.act(0, { type: "mic", ok: true });
    phones.act(1, { type: "answer" });
    return phones;
  };

  it("lets two talk and tells a late one that the line is taken, until it is free", () => {
    const phones = answered(["family", "elder"]);
    phones.act(1, { type: "mic", ok: true });
    for (const n of [0, 1]) phones.act(n, { type: "linkUp" });
    phones.open("elder");
    expect(phones.at(2)).toMatchObject({ stage: "idle", busyAt: expect.any(Number), incoming: null });
    phones.wait(20_000);
    expect(phones.at(2).busyAt).not.toBeNull();
    expect([phones.at(0).stage, phones.at(1).stage]).toEqual(["talking", "talking"]);
    phones.act(0, { type: "hangUp" });
    phones.wait(12_000);
    expect(phones.at(2).busyAt).toBeNull();
  });

  it("connects only the first of two that answer together, and the other hears that it's taken", () => {
    const phones = answered(["family", "elder", "elder"]);
    phones.act(2, { type: "answer" });
    phones.act(2, { type: "mic", ok: true });
    phones.act(1, { type: "mic", ok: true });
    expect(phones.at(0)).toMatchObject({ stage: "connecting", peer: "00000000-0000-4000-8000-000000000003" });
    expect(phones.at(2).stage).toBe("connecting");
    expect(phones.at(1)).toMatchObject({ stage: "over", end: "busy" });
  });
});
