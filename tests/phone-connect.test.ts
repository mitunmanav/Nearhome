import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Me = { me: { family_id: string; role: "parent" | "child" | "grandparent" } } | null;
const { rpc, from, state } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), state: { family: null as unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, unstable_cache: <T>(make: T) => make }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc, from }) }));
vi.mock("@/features/family/queries", () => ({ myFamily: async () => state.family }));

import { POST as answer } from "@/app/api/phone/answer/route";
import { POST as start } from "@/app/api/phone/start/route";
import Faq from "@/app/faq/page";
import HowItWorks from "@/app/how-it-works/page";
import Privacy from "@/app/privacy/page";
import SetupCheck from "@/app/setup-check/page";
import { showPhone } from "@/features/call/phone-number";
import { saveFamilyPhone, setConnectConsent } from "@/features/phone/actions";
import { ConnectCalls, type ElderYes } from "@/features/phone/connect-calls";
import { connectState } from "@/features/phone/connect-state";
import { gateKey, phoneKey, phoneToken } from "@/lib/gate";
import { phoneConnect } from "@/lib/sarvam/phone";
import type { Db } from "@/lib/supabase/server";

import { homeNumber, naniNumber, phoneEnv, setPhone } from "./phone-settings";

const call = "123e4567-e89b-42d3-a456-426614174000";
const helper = phoneEnv.SARVAM_PHONE_NUMBER;
const on = { SARVAM_PHONE_CONNECT: "on" };
const words = (page: string) => page.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const post = (route: typeof start, body: object) =>
  route(new Request("https://site.test/api/phone", { method: "POST", headers: { authorization: `Bearer ${phoneToken()}` }, body: JSON.stringify(body) }));
const db = (data: unknown, error: { code: string } | null = null) =>
  rpc.mockImplementation(() => Object.assign(Promise.resolve({ data, error }), { abortSignal: () => Promise.resolve({ data, error }) }));

const logs: string[] = [];
beforeEach(() => {
  setPhone(on);
  rpc.mockReset();
  from.mockReset();
  state.family = { me: { family_id: "family", role: "parent" } } satisfies Me;
  logs.length = 0;
  for (const kind of ["log", "info", "warn", "error"] as const) vi.spyOn(console, kind).mockImplementation((...said) => void logs.push(said.join(" ")));
});
afterEach(() => {
  expect(logs.join("\n")).not.toMatch(/\d{5}/);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the two settings", () => {
  it.each([
    ["on", undefined, "in"], ["on", "on", "both"], [" on ", "", "in"], ["on", "yes", "in"],
    ["", "on", "off"], ["ON", "on", "off"], ["true", "on", "off"], ["1", "", "off"], ["off", "", "off"],
  ])("connect %j and out %j mean %s", (first, second, wanted) => {
    setPhone({ SARVAM_PHONE_CONNECT: first, SARVAM_PHONE_CONNECT_OUT: second ?? "" });
    expect(phoneConnect()).toBe(wanted);
  });

  it.each(Object.keys(phoneEnv))("are off without %s", (name) => {
    setPhone({ SARVAM_PHONE_CONNECT: "on", SARVAM_PHONE_CONNECT_OUT: "on", [name]: "" });
    expect(phoneConnect()).toBe("off");
  });
});

describe("what Asha gets to connect", () => {
  const found = { mode: "question", call_id: call, child: "Meera", teller: "Nani", language: "hi-IN", story: "The crow", connect: "ready", connect_to: homeNumber };

  it("holds the number only when the database says ready, and only while the setting is on", async () => {
    db(found);
    expect(await (await post(start, { caller: naniNumber })).json()).toMatchObject({ mode: "question", connect: "ready", connect_to: homeNumber });
    expect(rpc.mock.calls[0][1]).toMatchObject({ connect: "in" });
    db({ ...found, connect: "ask" });
    expect(await (await post(start, { caller: naniNumber })).json()).toMatchObject({ connect: "ask", connect_to: "" });
    setPhone({ SARVAM_PHONE_CONNECT: "", SARVAM_PHONE_CONNECT_OUT: "on" });
    db(found);
    const off = await (await post(start, { caller: naniNumber })).text();
    expect(off).not.toMatch(/connect/);
    expect(off).not.toContain(homeNumber.slice(3));
    expect(rpc.mock.calls.at(-1)?.[1]).toMatchObject({ connect: "off" });
  });

  it("is nothing when the database fails or answers oddly, and no number stands in the log", async () => {
    for (const bad of [null, { ...found, connect_to: "+14155550123" }, { ...found, connect_to: `${homeNumber}9` }, { ...found, connect: "yes" }]) {
      db(bad);
      expect(await (await post(start, { caller: naniNumber })).json()).toMatchObject({ mode: "busy", connect: "", connect_to: "" });
    }
    db(null, { code: "P0001" });
    expect(await (await post(start, { caller: naniNumber })).json()).toMatchObject({ mode: "busy", connect: "", connect_to: "" });
  });

  it("asks the database once more, and only its yes is a yes", async () => {
    const ask = async () => (await post(answer, { call_id: call, caller: naniNumber, answer: "connect" })).text();
    db(true);
    expect(await ask()).toBe('{"ok":true}');
    expect(rpc.mock.calls).toEqual([["phone_answer", { gate: gateKey(), number_key: phoneKey(naniNumber), call, answer: "connect", connect: "in" }]]);
    for (const other of [false, null, "true", 1, {}]) {
      db(other);
      expect(await ask(), String(other)).toBe('{"ok":false}');
    }
    db(null, { code: "57P01" });
    expect(await ask()).toBe("");
  });

  it("is never asked for while the setting is off, but stop still counts", async () => {
    setPhone();
    db(true);
    for (const said of ["connect", "recorded"]) expect(await (await post(answer, { call_id: call, caller: naniNumber, answer: said })).json(), said).toEqual({ ok: false });
    expect(rpc).not.toHaveBeenCalled();
    expect(await (await post(answer, { call_id: call, caller: naniNumber, answer: "stop" })).json()).toEqual({ ok: true });
  });
});

describe("the parent's switch and the family's phone", () => {
  const table = (error: object | null = null) => {
    const upsert = vi.fn(async () => ({ error }));
    const eq = vi.fn(async () => ({ error }));
    from.mockReturnValue({ upsert, delete: () => ({ eq }) });
    return { upsert, eq };
  };

  it("says yes and takes it back for the parent's own family", async () => {
    db(null);
    expect(await setConnectConsent(true)).toBe(true);
    expect(await setConnectConsent(false)).toBe(true);
    expect(rpc.mock.calls).toEqual([["set_connect_consent", { target_family: "family", agreed: true }], ["set_connect_consent", { target_family: "family", agreed: false }]]);
    db(null, { code: "42501" });
    expect(await setConnectConsent(true)).toBe(false);
  });

  it("is for parents only, and off without the setting, though a yes can always be taken back", async () => {
    db(null);
    for (const family of [null, { me: { family_id: "family", role: "child" } }, { me: { family_id: "family", role: "grandparent" } }]) {
      state.family = family;
      expect(await setConnectConsent(true)).toBe(false);
      expect(await saveFamilyPhone(homeNumber)).toBeTruthy();
    }
    state.family = { me: { family_id: "family", role: "parent" } };
    setPhone();
    expect(await setConnectConsent(true)).toBe(false);
    expect(await saveFamilyPhone(homeNumber)).toBeTruthy();
    expect([rpc.mock.calls.length, from.mock.calls.length]).toEqual([0, 0]);
    expect(await setConnectConsent(false)).toBe(true);
    expect(await setConnectConsent("yes" as never)).toBe(false);
  });

  it("saves an Indian number, removes it, and says what is wrong with another", async () => {
    const { upsert, eq } = table();
    expect(await saveFamilyPhone(showPhone(homeNumber))).toBeUndefined();
    expect(upsert.mock.calls).toEqual([[{ family_id: "family", number: homeNumber }, { onConflict: "family_id" }]]);
    expect(await saveFamilyPhone(" ")).toBeUndefined();
    expect(eq.mock.calls).toEqual([["family_id", "family"]]);
    expect(await saveFamilyPhone("+1 415 555 0123")).toBe("Asha can only connect Indian phone numbers.");
    expect(await saveFamilyPhone("12")).toMatch(/doesn't look like a phone number/);
    expect(upsert).toHaveBeenCalledTimes(1);
    table({ code: "x" });
    expect(await saveFamilyPhone(homeNumber)).toMatch(/wasn't saved/);
  });

  it("asks the database for nothing while the setting is off", async () => {
    setPhone();
    expect(await connectState({ from } as unknown as Db, "family")).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});

describe("the part in the family settings", () => {
  const nani: ElderYes = { name: "Nani", number: naniNumber, agreed: null, recorded: null };
  const show = (props: Partial<Parameters<typeof ConnectCalls>[0]> = {}) => renderToStaticMarkup(createElement(ConnectCalls, { since: null, helper, familyPhone: null, elders: [nani], ...props }));
  const notice = "Sarvam records these calls, also what Nani and your child say to each other. Calls inside Nearhome are not recorded.";

  it("is off at the start, with one button", () => {
    const page = words(show());
    expect(page).toContain("Asha may connect calls");
    expect(page).toContain("Let Asha connect calls");
    expect(page).not.toMatch(/On since|Stop connecting|phone number/);
  });

  it("keeps the notice in sight as long as it is on, with every yes that is missing", () => {
    const on = { since: "28 December" };
    const first = words(show(on));
    expect(first).toContain(`On since 28 December. ${notice}`);
    expect(first).toContain("Save its number first.");
    expect(first).toContain(`One step is left. From Nani's phone, ring ${words(showPhone(helper))} once and say yes to Asha.`);
    expect(first).toContain("Stop connecting calls");
    expect(words(show({ ...on, familyPhone: { number: homeNumber, agreed: null } }))).toContain(`One step is left. From this phone, ring ${words(showPhone(helper))} once and say yes to Asha.`);
    expect(words(show({ ...on, elders: [{ ...nani, agreed: "27 December" }] }))).toContain("Said yes to Asha on 27 December, but not yet to recorded calls. Asha asks when Nani rings her next time.");
    const done = words(show({ ...on, familyPhone: { number: homeNumber, agreed: "28 December" }, elders: [{ ...nani, agreed: "27 December", recorded: "28 December" }] }));
    expect(done).toContain("Said yes on 28 December.");
    expect(done).toContain("Said yes on 27 December, and to recorded calls on 28 December.");
    expect(done).not.toContain("One step is left");
    expect(words(show({ ...on, elders: [{ ...nani, number: null }] }))).toContain("Save Nani's phone number above first.");
    expect(words(show({ ...on, elders: [{ ...nani, number: "+14155550123" }] }))).toContain("only connect Indian phone numbers");
  });

  it("names no single grandparent when there are several", () => {
    const page = words(show({ since: "28 December", elders: [nani, { ...nani, name: "Dada" }] }));
    expect(page).toContain("also what a grandparent and your child say to each other");
    for (const name of ["Nani", "Dada"]) expect(page).toContain(`From ${name}'s phone`);
  });
});

describe("the words about recorded calls", () => {
  const read = () => [Privacy, Faq, HowItWorks].map((page) => words(renderToStaticMarkup(createElement(page))));
  const about = /connects? (a|the|her) (call|grandparent|with)|connects her|Asha connects|be connected|recorded calls|Stop connecting/i;

  it("stand only where the setting is on", () => {
    setPhone();
    for (const page of read()) expect(page).not.toMatch(about);
    setPhone({ SARVAM_PHONE_CONNECT: "on", SARVAM_PHONE_APP: "" });
    for (const page of read()) expect(page).not.toMatch(about);
    setPhone(on);
    for (const page of read()) expect(page).toMatch(about);
  });

  it("never mix up the two kinds of calls", () => {
    const [privacy, faq, how] = read();
    expect(privacy).toContain("records what the two people say too");
    expect(privacy).toContain("Calls inside Nearhome are a different thing and are not recorded.");
    expect(privacy).toContain("Those are recorded, see “Phone calls with Asha”");
    expect(privacy).toContain("your child's voice is recorded in those calls as well");
    expect(privacy).toContain("How long they stay is a setting at Sarvam");
    expect(faq).toContain("Sarvam records these calls, also what you say to each other. Calls inside Nearhome are not recorded.");
    expect(how).toContain("Sarvam records these calls");
    // What was true without connecting would now be wrong.
    for (const page of [privacy, faq, how]) expect(page).not.toMatch(/connects nobody, and Nearhome|She takes part in no call|nothing is recorded|can't connect you/);
  });
});

describe("the setup check", () => {
  it("has a line about connecting only where it is on", async () => {
    vi.stubGlobal("fetch", async () => Response.json({}));
    const page = async () => words(renderToStaticMarkup(await SetupCheck()));
    expect(await page()).toContain("Asha connects calls that come in Done");
    setPhone({ ...on, SARVAM_PHONE_CONNECT_OUT: "on" });
    expect(await page()).toContain("and calls that she starts Done");
    setPhone({ SARVAM_PHONE_CONNECT_OUT: "on" });
    expect(await page()).not.toContain("Asha connects");
  });
});
