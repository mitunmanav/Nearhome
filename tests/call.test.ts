import { afterEach, describe, expect, it, vi } from "vitest";

import { callProps } from "@/features/call/call-props";
import { createLink } from "@/features/call/link";
import { lineName, readMessage, type Body, type Message } from "@/features/call/message";
import { callServers, makeRelay, relaySettings, sharedMs, sharedPart } from "@/features/call/relay";
import { publicServers } from "@/features/call/relay-list";
import { noAnswerMs, start, step, type Event } from "@/features/call/steps";
import { elderText } from "@/features/story/elder-text";
import { languages } from "@/lib/languages";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: <T>(make: T) => make }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
type Happening = Event extends infer E ? (E extends Event ? Omit<E, "now"> : never) : never;

/** Phones on one line. Each message reaches all the others, as the real line does. */
function family(...sides: ("family" | "elder")[]) {
  let now = 1_000;
  let lost: (message: Message) => boolean = () => false;
  const said: Message[] = [];
  const phones = sides.map((side, i) => ({ me: { phone: id(i + 1), who: id(i + 101) }, state: start(side, now) }));
  const queue: Message[] = [];

  const apply = (n: number, event: Happening) => {
    const phone = phones[n];
    const next = step(phone.state, { ...event, now } as Event, phone.me);
    phone.state = next.state;
    for (const body of next.say) queue.push({ from: phone.me.phone, ...body });
  };
  const drain = () => {
    for (let message = queue.shift(); message; message = queue.shift()) {
      expect(readMessage(JSON.parse(JSON.stringify(message)))).toEqual(message);
      said.push(message);
      if (lost(message)) continue;
      const from = message.from;
      phones.forEach((phone, i) => phone.me.phone !== from && apply(i, { type: "heard", message: message! }));
    }
  };
  const act = (n: number, event: Happening) => {
    apply(n, event);
    drain();
  };
  return {
    act,
    said,
    at: (n: number) => phones[n].state,
    lose: (when: typeof lost) => (lost = when),
    wait(ms: number) {
      for (let passed = 0; passed < ms; passed += 500) {
        now += 500;
        phones.forEach((_, i) => act(i, { type: "tick" }));
      }
    },
    call(n: number, call = id(900 + n)) {
      act(n, { type: "call", call });
      act(n, { type: "mic", ok: true });
    },
    answer(n: number) {
      act(n, { type: "answer" });
      act(n, { type: "mic", ok: true });
    },
    up: () => phones.forEach((phone, i) => phone.state.stage === "connecting" && act(i, { type: "linkUp" })),
    stages: () => phones.map((phone) => phone.state.stage),
  };
}

const talking = () => {
  const line = family("family", "elder", "family");
  line.call(0);
  line.answer(1);
  line.up();
  return line;
};

describe("a call, step by step", () => {
  it("rings, connects and ends well, whoever calls and whoever hangs up", () => {
    for (const [caller, other] of [[0, 1], [1, 0]]) {
      for (const leaver of [caller, other]) {
        const line = family("family", "elder");
        line.call(caller);
        expect(line.at(other).incoming?.who).toBe(id(101 + caller));
        line.answer(other);
        expect(line.stages()).toEqual(["connecting", "connecting"]);
        expect(line.at(caller).who).toBe(id(101 + other));
        line.up();
        expect(line.stages()).toEqual(["talking", "talking"]);
        line.act(leaver, { type: "hangUp" });
        expect([line.at(0).end, line.at(1).end]).toEqual(["done", "done"]);
        expect(line.at(0).peer).toBeNull();
      }
    }
  });

  it("asks for the microphone before it rings, and doesn't ring without it", () => {
    const line = family("family", "elder");
    line.act(0, { type: "call", call: id(900) });
    expect(line.said).toEqual([]);
    line.act(0, { type: "mic", ok: false });
    expect(line.at(0)).toMatchObject({ stage: "idle", blocked: true, call: null });
    expect(line.said).toEqual([]);
    line.call(0);
    expect(line.at(0)).toMatchObject({ stage: "ringing", blocked: false });
  });

  it("keeps the ring for a grandparent whose microphone is blocked", () => {
    const line = family("family", "elder");
    line.call(0);
    line.act(1, { type: "answer" });
    line.act(1, { type: "mic", ok: false });
    expect(line.at(1).blocked).toBe(true);
    line.wait(3_000);
    expect(line.at(1).incoming).not.toBeNull();
    line.answer(1);
    expect(line.stages()).toEqual(["connecting", "connecting"]);
  });

  it("keeps waiting after 45 seconds, and gives up in the end", () => {
    const line = family("family", "elder");
    line.call(0);
    line.wait(noAnswerMs + 60_000);
    expect(line.stages()).toEqual(["ringing", "idle"]);
    line.answer(1);
    expect(line.stages()).toEqual(["connecting", "connecting"]);

    const alone = family("family");
    alone.call(0);
    alone.wait(11 * 60_000);
    expect(alone.at(0)).toMatchObject({ stage: "over", end: "tired" });
  });

  it("takes the card away when the caller stops or vanishes", () => {
    const line = family("family", "elder");
    line.call(0);
    line.act(0, { type: "hangUp" });
    expect(line.at(1).incoming).toBeNull();
    expect(line.stages()).toEqual(["idle", "idle"]);

    line.call(0);
    line.lose((message) => message.from === id(1));
    line.wait(9_000);
    expect(line.at(1).incoming).toBeNull();
  });

  it("shows nothing while a story is recorded, and tells the caller why", () => {
    const line = family("family", "elder");
    line.act(1, { type: "recording", on: true });
    line.call(0);
    line.wait(10_000);
    expect(line.at(1).incoming).toBeNull();
    expect(line.at(0).tellingAt).not.toBeNull();
    line.act(1, { type: "call", call: id(5) });
    expect(line.at(1).stage).toBe("idle");
    line.act(1, { type: "recording", on: false });
    line.wait(3_000);
    expect(line.at(1).incoming).not.toBeNull();
    line.wait(9_000);
    expect(line.at(0).tellingAt).toBeNull();
  });

  it("hides a ring that came just before the recording", () => {
    const line = family("family", "elder");
    line.call(0);
    line.act(1, { type: "recording", on: true });
    expect(line.at(1).incoming).toBeNull();
  });

  it("lets a grandparent say not now, once for each call", () => {
    const line = family("family", "elder");
    line.call(0);
    line.act(1, { type: "decline" });
    expect(line.at(0).end).toBe("later");
    line.wait(5_000);
    expect(line.at(1).incoming).toBeNull();
    line.call(0, id(77));
    expect(line.at(1).incoming?.call).toBe(id(77));
  });

  it("goes on ringing the family's other phones when one says not now", () => {
    const line = family("family", "elder", "family");
    line.call(1);
    line.act(0, { type: "decline" });
    line.wait(3_000);
    expect(line.at(0).incoming).toBeNull();
    line.answer(2);
    expect(line.stages()).toEqual(["idle", "connecting", "connecting"]);
  });
});

describe("a third phone", () => {
  it("sees that the line is busy, when it comes and when it calls", () => {
    const line = talking();
    line.act(2, { type: "line", up: true });
    expect(line.at(2).busyAt).not.toBeNull();
    line.wait(20_000);
    expect(line.at(2).busyAt).not.toBeNull();
    line.call(2);
    expect(line.at(2)).toMatchObject({ stage: "over", end: "busy" });
    expect(line.stages().slice(0, 2)).toEqual(["talking", "talking"]);
  });

  it("sees when the line is free again", () => {
    const line = talking();
    line.act(2, { type: "line", up: true });
    line.act(0, { type: "hangUp" });
    line.wait(12_000);
    expect(line.at(2).busyAt).toBeNull();
  });

  it("can't push into a call, hang it up or listen in", () => {
    const line = talking();
    const { call } = line.at(0);
    const from = id(3);
    const before = [line.at(0), line.at(1)];
    for (const body of [
      { kind: "bye", call },
      { kind: "again", to: id(1), call },
      { kind: "answer", to: id(1), call, who: id(103) },
      { kind: "accept", to: id(2), call },
      { kind: "later", to: id(1), call },
      { kind: "busy", to: id(1) },
    ] as Body[]) {
      [0, 1].forEach((n) => line.act(n, { type: "heard", message: { from, ...body } }));
    }
    expect([line.at(0), line.at(1)]).toEqual(before);
  });

  it("is told when another phone answered first", () => {
    const line = family("family", "elder", "family");
    line.call(1);
    line.act(0, { type: "answer" });
    line.answer(2);
    expect(line.at(0)).toMatchObject({ stage: "over", end: "busy" });
    line.act(0, { type: "mic", ok: true });
    expect(line.stages()).toEqual(["over", "connecting", "connecting"]);
  });
});

describe("two calls at the same moment", () => {
  it("become one, whoever was first", () => {
    for (const order of [[0, 1], [1, 0]]) {
      const line = family("family", "elder");
      order.forEach((n) => line.act(n, { type: "call", call: id(900 + n) }));
      order.forEach((n) => line.act(n, { type: "mic", ok: true }));
      line.wait(3_000);
      expect(line.stages()).toEqual(["connecting", "connecting"]);
      expect(line.at(0).call).toBe(id(900));
      expect(line.at(1).call).toBe(id(900));
    }
  });
});

describe("messages that get lost", () => {
  it("are said again until both sides are together", () => {
    for (const kind of ["ring", "answer", "accept"]) {
      const line = family("family", "elder");
      let first = true;
      line.lose((message) => message.kind === kind && first && !(first = false));
      line.call(0);
      line.wait(3_000);
      line.answer(1);
      line.wait(6_000);
      expect(line.stages(), kind).toEqual(["connecting", "connecting"]);
    }
  });

  it("don't leave anyone hanging for ever", () => {
    const line = family("family", "elder");
    line.call(0);
    line.lose((message) => message.from === id(1));
    line.answer(1);
    line.wait(40_000);
    expect(line.stages()).toEqual(["over", "over"]);
  });
});

describe("a connection that drops", () => {
  it("waits a moment, starts again once from the family's side, and goes on", () => {
    const line = talking();
    const since = line.at(0).talkingSince;
    line.act(0, { type: "linkDown", failed: false });
    expect(line.at(0)).toMatchObject({ stage: "again", starts: 0 });
    line.wait(10_000);
    expect(line.at(0).starts).toBe(1);
    line.act(0, { type: "linkDown", failed: true });
    expect(line.at(0).starts).toBe(1);
    line.act(0, { type: "linkUp" });
    expect(line.at(0)).toMatchObject({ stage: "talking", talkingSince: since, restarted: false });
  });

  it("starts again when only the grandparent's phone noticed", () => {
    const line = talking();
    line.act(1, { type: "linkDown", failed: false });
    expect(line.at(0)).toMatchObject({ stage: "again", starts: 1 });
    line.wait(6_000);
    expect(line.at(0).starts).toBe(1);
  });

  it("ends when the other side never comes back", () => {
    const line = talking();
    line.lose(() => true);
    [0, 1].forEach((n) => line.act(n, { type: "linkDown", failed: true }));
    line.wait(31_000);
    expect([line.at(0).end, line.at(1).end]).toEqual(["lost", "lost"]);
  });

  it("says that the other side is gone if they leave before the call began", () => {
    const line = family("family", "elder");
    line.call(0);
    line.answer(1);
    line.act(0, { type: "hangUp" });
    expect(line.at(1)).toMatchObject({ stage: "over", end: "gone" });
  });
});

describe("messages", () => {
  const good = { from: id(1), kind: "ring", side: "family", call: id(2), who: id(3) };
  it("that don't fit are dropped", () => {
    expect(readMessage(good)).toEqual(good);
    const path = { from: id(1), kind: "path", to: id(2), call: id(3), round: 1, candidate: { candidate: "x" } };
    expect(readMessage(path)).toEqual(path);
    for (const bad of [
      null, "ring", [], {}, { ...good, from: undefined }, { ...good, kind: "video" }, { ...good, side: "other" }, { ...good, call: "x" },
      { ...path, round: 0 }, { ...path, candidate: { candidate: "x".repeat(3000) } }, { from: id(1), kind: "offer", to: id(2), call: id(3), round: 1, sdp: "" },
    ]) expect(readMessage(bad)).toBeNull();
  });

  it("go over a line that the database knows", () => {
    expect(lineName(id(1))).toMatch(/^call:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  });
});

describe("the connection", () => {
  /** Just enough of a browser's connection to see the order of things. */
  function fakePc() {
    const log: string[] = [];
    const pc = {
      connectionState: "new",
      localDescription: null as { sdp: string } | null,
      createOffer: async ({ iceRestart }: { iceRestart: boolean }) => ({ type: "offer", sdp: iceRestart ? "offer again" : "offer" }),
      createAnswer: async () => ({ type: "answer", sdp: "answer" }),
      setLocalDescription: async (own: { sdp: string }) => void ((pc.localDescription = own), log.push(`own ${own.sdp}`)),
      setRemoteDescription: async ({ sdp }: { sdp: string }) => void log.push(`theirs ${sdp}`),
      addIceCandidate: async ({ candidate }: { candidate: string }) => void log.push(`path ${candidate}`),
      close: () => void log.push("closed"),
    };
    return { pc: pc as unknown as RTCPeerConnection, state: pc, log };
  }
  const setUp = (offers: boolean) => {
    const fake = fakePc();
    const said: Body[] = [];
    const onUp = vi.fn();
    const link = createLink({ pc: fake.pc, offers, to: id(2), call: id(3), say: (body) => said.push(body), onUp, onDown: vi.fn(), onSound: vi.fn() });
    return { ...fake, said, link, onUp };
  };
  const base = { from: id(2), to: id(1), call: id(3) };
  const path = (round: number, candidate: string): Message => ({ ...base, kind: "path", round, candidate: { candidate } });
  afterEach(() => vi.useRealTimers());

  it("keeps connection details that come early, and drops those of an old round", async () => {
    const { link, log, said } = setUp(false);
    void link.take(path(1, "a"));
    void link.take(path(2, "c"));
    await link.take({ ...base, kind: "offer", round: 1, sdp: "one" });
    await link.take(path(1, "b"));
    expect(log).toEqual(["theirs one", "path a", "own answer", "path b"]);
    await link.take({ ...base, kind: "offer", round: 2, sdp: "two" });
    await link.take(path(1, "late"));
    expect(log.slice(4)).toEqual(["theirs two", "path c", "own answer"]);
    expect(said.map((body) => body.kind)).toEqual(["reply", "reply"]);
    link.close();
  });

  it("repeats the offer until its reply comes, and the reply when an offer comes twice", async () => {
    vi.useFakeTimers();
    const caller = setUp(true);
    await caller.link.start();
    await vi.advanceTimersByTimeAsync(6_500);
    expect(caller.said.filter((body) => body.kind === "offer")).toHaveLength(3);
    await caller.link.take({ ...base, kind: "reply", round: 1, sdp: "yes" });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(caller.said).toHaveLength(3);
    caller.link.close();

    const other = setUp(false);
    await other.link.take({ ...base, kind: "offer", round: 1, sdp: "one" });
    await other.link.take({ ...base, kind: "offer", round: 1, sdp: "one" });
    expect(other.said).toHaveLength(2);
    expect(other.log.filter((entry) => entry === "own answer")).toHaveLength(1);
    other.link.close();
  });

  it("starts again with a new round, and ignores the reply to the old one", async () => {
    const { link, log, state, onUp } = setUp(true);
    await link.start();
    await link.start();
    await link.take({ ...base, kind: "reply", round: 1, sdp: "old" });
    state.connectionState = "connected";
    await link.take({ ...base, kind: "reply", round: 2, sdp: "new" });
    expect(log).toEqual(["own offer", "own offer again", "theirs new"]);
    expect(onUp).toHaveBeenCalledOnce();
    link.close();
  });
});

describe("the relay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const settings = { domain: "home.metered.live", secret: "top secret" };
  const servers = [{ urls: "stun:stun.relay.metered.ca:80" }, { urls: "turn:a.relay.metered.ca:443?transport=tcp", username: "u", credential: "p" }];

  it("makes a password for some hours, then fetches the list", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetcher = (async (url, init) => {
      calls.push({ url: String(url), init });
      return Response.json(calls.length === 1 ? { username: "u", password: "p", expiryInSeconds: 1, label: "x", apiKey: "k&1" } : servers);
    }) as typeof fetch;
    expect(await makeRelay(settings, fetcher)).toEqual(servers);
    expect(calls[0].url).toBe("https://home.metered.live/api/v1/turn/credential?secretKey=top%20secret");
    expect(calls[0].init?.method).toBe("POST");
    const { expiryInSeconds } = JSON.parse(String(calls[0].init?.body));
    expect(expiryInSeconds * 1000 - sharedMs).toBeGreaterThanOrEqual(3 * 3_600_000);
    expect(calls[1].url).toBe("https://home.metered.live/api/v1/turn/credentials?apiKey=k%261");
  });

  it("never puts the key into an error", async () => {
    const answers: (() => Response)[] = [
      () => { throw new TypeError("failed https://home.metered.live/?secretKey=top secret"); },
      () => new Response("top secret", { status: 401 }),
      () => new Response("not json"),
      () => Response.json({ apiKey: "" }),
    ];
    for (const answer of answers) {
      const error = await makeRelay(settings, (async () => answer()) as typeof fetch).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(Error);
      expect(`${(error as Error).stack} ${(error as Error).cause}`).not.toContain("secret");
    }
  });

  it("sends the key to Metered only", () => {
    vi.stubEnv("METERED_SECRET_KEY", "s");
    for (const [domain, wanted] of [
      ["home.metered.live", "home.metered.live"], ["https://home.metered.live/", "home.metered.live"], ["", null], ["home", null],
      ["evil.com", null], ["home.metered.live.evil.com", null], ["evil.com/x.metered.live", null], ["a@evil.com#.metered.live", null],
    ]) {
      vi.stubEnv("METERED_DOMAIN", domain!);
      expect(relaySettings()?.domain ?? null).toBe(wanted);
    }
  });

  it("falls back to a public server without settings, or when Metered fails", async () => {
    vi.stubEnv("METERED_DOMAIN", "");
    vi.stubEnv("METERED_SECRET_KEY", "");
    expect(await callServers()).toEqual({ servers: publicServers, relay: false });

    vi.stubEnv("METERED_DOMAIN", "home.metered.live");
    vi.stubEnv("METERED_SECRET_KEY", "top secret");
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", fetcher);
    expect(await callServers()).toEqual({ servers: publicServers, relay: false });
    expect(await callServers()).toEqual({ servers: publicServers, relay: false });
    // The second one rests instead of asking a broken service again.
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });

  it("shares one password for a few hours", () => {
    expect(sharedPart(0)).toBe(sharedPart(sharedMs - 1));
    expect(sharedPart(sharedMs)).not.toBe(sharedPart(0));
  });
});

describe("who can call whom", () => {
  const person = (n: number, role: "parent" | "child" | "grandparent", more = {}) => ({ id: id(n), role, display_name: `P${n}`, called_as: null, language: "hi-IN", calls_off: false, ...more });
  const [parent, child] = [person(1, "parent"), person(2, "child")];
  const nani = person(3, "grandparent", { called_as: "Nani" });
  const dadu = person(4, "grandparent");
  const people = [parent, child, nani, dadu];

  it("child and parents call each grandparent, and a grandparent has one line", () => {
    expect(callProps(child, people, nani)).toMatchObject({ elderId: id(3), side: "family", me: id(2), name: "Nani" });
    expect(callProps(parent, people, dadu)?.side).toBe("family");
    expect(callProps(nani, people, nani)).toMatchObject({ side: "elder", name: "P2" });
    const second = { ...child, id: id(9), display_name: "P9" };
    expect(callProps(nani, [...people, second], nani)?.name).toBe("P2 या P9");
    expect(callProps(nani, people, dadu)).toBeNull();
    expect(callProps(child, people, parent)).toBeNull();
  });

  it("nobody, when calls are off", () => {
    const off = { ...nani, calls_off: true };
    expect(people.map((me) => callProps(me.id === off.id ? off : me, people, off))).toEqual([null, null, null, null]);
  });
});

describe("the message for WhatsApp", () => {
  it("holds no address of its own, in any language", () => {
    for (const { code } of languages) expect(elderText(code).text.callNudge).not.toMatch(/http|\/j\//);
  });
});

