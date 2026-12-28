import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { CallProps } from "@/features/call/call-props";
import { CallScreen } from "@/features/call/call-screen";
import type { Room } from "@/features/call/room";
import { Answerer, Caller, familyOf, noticing } from "@/features/sample/try-call";
import { child, teller } from "@/features/sample/sample";
import { noAnswerMs, start, step, type Event, type State } from "@/features/call/steps";
import type { Body, Message } from "@/features/call/message";

const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const both = (search: string, taken = false) => {
  const family = familyOf(search);
  return [
    words(renderToStaticMarkup(createElement(Caller, { family, address: "https://test/demo/ring#1", invitation: "", here: false, taken, onCall: () => undefined }))),
    words(renderToStaticMarkup(createElement(Answerer, { family, taken, onCall: () => undefined }))),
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
  const phones: { me: { phone: string; who: string; only?: boolean }; state: State }[] = [];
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
    phones.push({ me: { phone: id(phones.length + 1), who: id(phones.length + 101), only: side === "family" }, state: start(side, now) });
    act(phones.length - 1, { type: "line", up: true });
  };
  sides.forEach(open);
  return {
    act,
    open,
    at: (n: number) => phones[n].state,
    /** The page opens anew: a new phone on the same line. Without `bye` it vanished before it could say so. */
    reload: (n: number, bye = true) => {
      if (bye) act(n, { type: "hangUp" });
      const { side } = phones[n].state;
      phones[n] = { me: { ...phones[n].me, phone: id(500 + n) }, state: start(side, now) };
      act(n, { type: "line", up: true });
    },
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

const names = ["", "?mine", "?story=monkey"].map((search) => familyOf(search));
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element).replaceAll("&#x27;", "'");
const first = (more: Partial<Parameters<typeof Caller>[0]> = {}, family = names[0]) =>
  html(createElement(Caller, { family, address: "https://test/demo/ring#1", invitation: "Open this", here: false, taken: false, onCall: () => undefined, ...more }));
const second = (more: Partial<Parameters<typeof Answerer>[0]> = {}, family = names[0]) => html(createElement(Answerer, { family, taken: false, onCall: () => undefined, ...more }));
const button = (page: string, text: string) => new RegExp(`<button([^>]*)>${text}</button>`).exec(page)?.[1] ?? "";

describe("the first phone, the child's", () => {
  it.each(names)("shows two numbered steps, and never locks the call: $teller", (family) => {
    for (const here of [false, true]) {
      const page = first({ here }, family);
      const [, one, two] = page.split("<li");
      expect(words(`<li${one}`)).toContain(`Open ${family.teller}'s side on the other phone`);
      for (const way of ["Send on WhatsApp", "Copy link"]) expect(one).toContain(way);
      expect(two).toMatch(/<h2[^>]*>Call<\/h2>/);
      expect(button(two, `Call ${family.teller}`)).not.toBe("");
      expect(button(two, `Call ${family.teller}`)).not.toMatch(/\sdisabled(=|\s|$)/);
      expect(words(two)).toContain(`Or wait until ${family.teller} calls you.`);
      // The one to do now is marked, and only it is.
      expect([one, two].map((step) => /^[^>]*aria-current="step"/.test(step))).toEqual(here ? [false, true] : [true, false]);
    }
  });

  it("says what the call waits for, then that the phone is ready, in a place that is read aloud", () => {
    expect(first()).toMatch(/<p role="status"[^>]*>This waits for Nani's phone\. Open the code on it first\.</);
    expect(first({ here: true })).toMatch(/<p role="status"[^>]*>Nani's phone is ready\.</);
    expect(first({ here: true }, names[1])).toMatch(/<p role="status"[^>]*>The storyteller's phone is ready\.</);
    expect(first({ here: true, rings: true })).toMatch(/<p role="status"[^>]*>Nani is calling\. Tap “Answer”\.</);
  });

  it("has one main button, and only once the other phone is there", () => {
    expect(first()).not.toContain("btn-grape");
    expect(button(first({ here: true }), "Call Nani")).toContain("btn-grape");
    // While the other one rings, "Answer" is the main button.
    expect(first({ here: true, rings: true })).not.toContain("btn-grape");
  });

  it("puts the code away on a phone once it did its work, and can bring it back", () => {
    expect(first()).not.toContain("max-md:hidden");
    const page = first({ here: true });
    expect(page).toContain("max-md:hidden");
    expect(page).toMatch(/<button[^>]*aria-expanded="false"[^>]*>Show the code again</);
  });
});

describe("the second phone, the grandmother's", () => {
  it.each(names)("can call first of all, and can wait: $teller", (family) => {
    const page = second({}, family);
    expect(words(page)).toContain(`You are ${family.teller} now`);
    expect(words(page)).toContain("heard your story, but not the ending.");
    expect(button(page, `Call ${family.child}`)).toContain("btn-grape");
    expect(page.match(/btn-grape/g)).toHaveLength(1);
    expect(button(page, `Wait for ${family.child}'s call`)).toContain('aria-pressed="false"');
    expect(page.indexOf(`>Call ${family.child}<`)).toBeLessThan(page.indexOf(`>Wait for ${family.child}'s call<`));
    expect(words(second({ rings: true }, family))).toContain("is calling. Tap “Answer”.");
  });
});

describe("a call that the grandmother starts in the demo", () => {
  const nani = 1;
  const meera = 0;
  const id = "00000000-0000-4000-8000-000000000901";
  const ringing = (sides: ("family" | "elder")[] = ["family", "elder"]) => {
    const phones = line(sides);
    phones.act(nani, { type: "call", call: id });
    phones.act(nani, { type: "mic", ok: true });
    return phones;
  };
  const talking = () => {
    const phones = ringing();
    phones.act(meera, { type: "answer" });
    phones.act(meera, { type: "mic", ok: true });
    for (const n of [0, 1]) phones.act(n, { type: "linkUp" });
    return phones;
  };
  const ends = (phones: ReturnType<typeof line>) => [phones.at(meera).end, phones.at(nani).end];

  it("shows on the child's phone at once, connects, and ends well whoever hangs up", () => {
    expect(ringing().at(meera).incoming).toMatchObject({ call: id });
    for (const leaver of [meera, nani]) {
      const phones = talking();
      expect([phones.at(meera).stage, phones.at(nani).stage]).toEqual(["talking", "talking"]);
      phones.act(leaver, { type: "hangUp" });
      expect(ends(phones)).toEqual(["done", "done"]);
    }
  });

  it("hears a not now from the only phone on the other side", () => {
    const phones = ringing();
    phones.act(meera, { type: "decline" });
    expect(phones.at(nani)).toMatchObject({ stage: "over", end: "later" });
    phones.wait(6_000);
    expect(phones.at(meera).incoming).toBeNull();
    // Another try rings again.
    phones.act(nani, { type: "call", call: "00000000-0000-4000-8000-000000000902" });
    phones.act(nani, { type: "mic", ok: true });
    expect(phones.at(meera).incoming).not.toBeNull();
  });

  it("goes on ringing without an answer, and stops for both when the caller hangs up", () => {
    const phones = ringing();
    phones.wait(noAnswerMs + 5_000);
    expect(phones.at(nani).stage).toBe("ringing");
    expect(phones.at(meera).incoming).not.toBeNull();
    phones.act(nani, { type: "hangUp" });
    expect(phones.at(meera).incoming).toBeNull();
    expect([phones.at(meera).stage, phones.at(nani).stage]).toEqual(["idle", "idle"]);
  });

  it("becomes one call when both tap at the same moment", () => {
    for (const order of [[0, 1], [1, 0]]) {
      const phones = line(["family", "elder"]);
      order.forEach((n) => phones.act(n, { type: "call", call: `00000000-0000-4000-8000-00000000091${n}` }));
      order.forEach((n) => phones.act(n, { type: "mic", ok: true }));
      phones.wait(3_000);
      expect([phones.at(0).stage, phones.at(1).stage]).toEqual(["connecting", "connecting"]);
      expect(phones.at(0).call).toBe(phones.at(1).call);
    }
  });

  it("isn't disturbed by a third phone, which reads that two are talking", () => {
    const phones = talking();
    phones.open("elder");
    expect(phones.at(2)).toMatchObject({ stage: "idle", busyAt: expect.any(Number) });
    phones.act(2, { type: "call", call: "00000000-0000-4000-8000-000000000903" });
    phones.act(2, { type: "mic", ok: true });
    expect(phones.at(2)).toMatchObject({ stage: "over", end: "busy" });
    expect([phones.at(meera).stage, phones.at(nani).stage]).toEqual(["talking", "talking"]);
  });

  it("survives a reload on either side, while it rings and while they talk", () => {
    for (const bye of [true, false]) {
      // The caller comes back: the old ring is gone, and she can call again.
      const phones = ringing();
      phones.reload(nani, bye);
      phones.wait(9_000);
      expect(phones.at(meera).incoming).toBeNull();
      phones.act(nani, { type: "call", call: "00000000-0000-4000-8000-000000000904" });
      phones.act(nani, { type: "mic", ok: true });
      expect(phones.at(meera).incoming).not.toBeNull();

      // The child's phone comes back while it still rings, and shows the call again.
      const other = ringing();
      other.reload(meera, bye);
      other.wait(3_000);
      expect(other.at(meera).incoming).toMatchObject({ call: id });
    }
    for (const n of [meera, nani]) {
      const phones = talking();
      phones.reload(n);
      expect(phones.at(1 - n)).toMatchObject({ stage: "over", end: "done" });
      expect(phones.at(n)).toMatchObject({ stage: "idle", busyAt: null });
    }
  });

  it("ends on both phones as always, and leads the child to the drawing", () => {
    const phones = talking();
    phones.act(nani, { type: "hangUp" });
    const room = {} as Room;
    const screen = (n: number, family: (typeof names)[number]) => {
      const side = phones.at(n).side;
      const call: CallProps = {
        elderId: "room", side, me: "me", language: "en-IN", name: side === "family" ? family.teller : family.child, names: {},
        endings: [family.story], drawAt: family.drawAt,
      };
      return html(createElement(CallScreen, { room, view: { ...phones.at(n), stuck: false }, call, back: null }));
    };
    for (const family of names) {
      expect(words(screen(meera, family))).toContain(`That was a good talk with ${family.teller}`);
      expect(screen(meera, family)).toMatch(new RegExp(`href="${family.drawAt}"[^>]*>Draw the ending<`));
      expect(words(screen(nani, family))).toContain(`That was a good talk with ${family.child}`);
      expect(screen(nani, family)).not.toContain("Draw the ending");
    }
  });
});

describe("noticing the other phone", () => {
  const from = "00000000-0000-4000-8000-000000000001";
  const setUp = (side: "family" | "elder") => {
    const said: Body[] = [];
    const seen = vi.fn();
    const heard = vi.fn();
    let hear: (message: Message) => void = () => undefined;
    noticing((_, on) => ((hear = on.message), { say: (message) => said.push(message), close: () => undefined }), side, seen)("room", { message: heard, up: () => undefined });
    return { said, seen, heard, hear };
  };

  it("works in either order: the second phone answers a hello, and a call counts as one too", () => {
    const nani = setUp("elder");
    nani.hear({ from, kind: "hello", side: "family" });
    expect(nani.said).toMatchObject([{ kind: "hello", side: "elder" }]);

    for (const message of [
      { from, kind: "hello", side: "elder" },
      { from, kind: "ring", side: "elder", call: from, who: from },
    ] as Message[]) {
      const meera = setUp("family");
      meera.hear(message);
      expect(meera.seen).toHaveBeenCalled();
      expect(meera.heard).toHaveBeenCalledWith(message);
      expect(meera.said).toEqual([]);
    }
  });
});
