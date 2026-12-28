import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));

import { POST as end } from "@/app/api/phone/end/route";
import { POST as start } from "@/app/api/phone/start/route";
import { waitMs } from "@/features/phone/helper";
import { gateKey, phoneKey, phoneToken } from "@/lib/gate";

import { naniDigits, naniNumber, phoneEnv, setPhone } from "./phone-settings";

const call = "123e4567-e89b-42d3-a456-426614174000";
const played = { mode: "demo", call_id: call };
const busy = { mode: "busy", call_id: "" };

type Answered = { data?: unknown; error?: { code: string; message?: string } | null };
const signals: AbortSignal[] = [];
/** What supabase-js gives back: something to wait for, which is also told when to give up. */
function db(answered: () => Answered | Promise<Answered>) {
  rpc.mockImplementation(() => ({
    abortSignal: (signal: AbortSignal) => {
      signals.push(signal);
      return Promise.race([
        Promise.resolve().then(answered).then((one) => ({ data: null, error: null, ...one })),
        new Promise((_, stop) => signal.addEventListener("abort", () => stop(new Error(`aborted ${naniNumber}`)))),
      ]);
    },
  }));
}

const tools = {
  start: { route: start, good: { caller: naniNumber } },
  end: { route: end, good: { call_id: call, seconds: 42 } },
};
const ask = (tool: keyof typeof tools, body: unknown = tools[tool].good, token: string | null = `Bearer ${phoneToken()}`) =>
  tools[tool].route(new Request(`https://site.test/api/phone/${tool}`, { method: "POST", headers: token === null ? {} : { authorization: token }, body: typeof body === "string" ? body : JSON.stringify(body) }));

const logs: string[] = [];
beforeEach(() => {
  setPhone();
  rpc.mockReset();
  db(() => ({ data: played }));
  logs.length = signals.length = 0;
  for (const kind of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, kind).mockImplementation((...said) => void logs.push(said.join(" ")));
});
afterEach(() => {
  for (const line of logs) {
    expect(Object.keys(JSON.parse(line) as object)).toEqual(["event", "code"]);
    for (const hidden of [naniDigits, "SECRET", call, phoneToken(), gateKey(), phoneKey(naniNumber)]) if (hidden) expect(line).not.toContain(hidden);
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe.each(["start", "end"] as const)("who may use the tool %s", (tool) => {
  it("answers only to the right token", async () => {
    const good = await ask(tool);
    expect(good.status).toBe(200);
    expect(good.headers.get("cache-control")).toBe("no-store");
    expect((await ask(tool, undefined, `bearer ${phoneToken()}`)).status).toBe(200);
    rpc.mockClear();
    const token = phoneToken()!;
    for (const wrong of [null, "", "Bearer", "Bearer ", token, `Basic ${token}`, `Bearer ${token}0`, `Bearer ${token.slice(1)}`, `Bearer ${token.toUpperCase()}`, `Bearer ${gateKey()}`, `Bearer null`]) {
      const response = await ask(tool, undefined, wrong);
      expect(response.status, String(wrong)).toBe(401);
      expect(await response.text()).toBe("");
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(Object.keys(phoneEnv))("refuses everybody without %s, also with the old token", async (name) => {
    const token = `Bearer ${phoneToken()}`;
    vi.stubEnv(name, "");
    for (const given of [token, "Bearer null", "Bearer undefined", null]) expect((await ask(tool, undefined, given)).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses what is too big or broken, before the database is asked", async () => {
    expect((await ask(tool, { ...tools[tool].good, more: "x".repeat(4096) })).status).toBe(413);
    for (const broken of ["", "{", "null", "[]", '"text"', "12"]) expect((await ask(tool, broken)).status, broken).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("drops extra fields", async () => {
    expect((await ask(tool, { ...tools[tool].good, number_key: "mine", gate: "mine", mode: "demo", spoken: "SECRET" })).status).toBe(200);
    expect(JSON.stringify(rpc.mock.calls)).not.toMatch(/mine|SECRET|demo/);
  });

  it("gives up on a silent database, because somebody is on the line", async () => {
    vi.useFakeTimers();
    const giveUp = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => (setTimeout(() => giveUp.abort(), ms), giveUp.signal));
    db(() => new Promise(() => undefined));
    const waiting = ask(tool);
    await vi.advanceTimersByTimeAsync(waitMs);
    const response = await waiting;
    expect(response.status).toBe(tool === "start" ? 200 : 503);
    if (tool === "start") expect(await response.json()).toEqual(busy);
    expect(logs).toEqual([`{"event":"phone_${tool}_failed","code":"no_answer"}`]);
  });
});

describe("the start of a call", () => {
  it("asks with a code of the number and never with the number, and answers the mode and the call", async () => {
    db(() => ({ data: { ...played, number: naniNumber, child: "Meera" } }));
    expect(await (await ask("start")).json()).toEqual(played);
    expect(rpc.mock.calls).toEqual([["phone_start", { gate: gateKey(), number_key: phoneKey(naniNumber) }]]);
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(naniDigits);
    db(() => ({ data: { mode: "busy", call_id: call } }));
    expect(await (await ask("start")).json()).toEqual({ mode: "busy", call_id: call });
  });

  it("knows a caller in every spelling", async () => {
    for (const caller of [naniNumber, naniDigits, `0${naniDigits}`, `91${naniDigits}`, `0091${naniDigits}`, `+91 ${naniDigits.slice(0, 5)} ${naniDigits.slice(5)}`, `+91-${naniDigits}`, Number(naniDigits)]) {
      rpc.mockClear();
      await ask("start", { caller });
      expect(rpc.mock.calls[0][1], String(caller)).toEqual({ gate: gateKey(), number_key: phoneKey(naniNumber) });
    }
  });

  it("counts a hidden or unreadable caller as hidden", async () => {
    for (const body of [{}, { caller: null }, { caller: "" }, { caller: "anonymous" }, { caller: "unknown" }, { caller: "12" }, { caller: { a: 1 } }, { caller: "9".repeat(200) }, { caller: true }]) {
      rpc.mockClear();
      expect((await ask("start", body)).status).toBe(200);
      expect(rpc.mock.calls[0][1], JSON.stringify(body)).toEqual({ gate: gateKey(), number_key: "hidden" });
    }
  });

  it("is busy when the database refuses, fails or answers oddly", async () => {
    const bad: [string, () => Answered | Promise<Answered>][] = [
      // The hash of the gate isn't set yet, or the database change isn't applied yet.
      ["42501", () => ({ error: { code: "42501", message: `not allowed ${naniNumber}` } })],
      ["PGRST202", () => ({ error: { code: "PGRST202" } })],
      ["no_answer", () => { throw new Error(`down ${naniNumber}`); }],
      ["bad_reply", () => ({ data: null })],
      ["bad_reply", () => ({ data: { mode: "question", call_id: call } })],
      ["bad_reply", () => ({ data: { mode: "demo", call_id: "x" } })],
    ];
    for (const [, one] of bad) {
      db(one);
      const response = await ask("start");
      expect([response.status, await response.json()]).toEqual([200, busy]);
    }
    expect(logs).toEqual(bad.map(([code]) => `{"event":"phone_start_failed","code":"${code}"}`));
  });
});

describe("the end of a call", () => {
  it.each([[42, 42], ["42", 42], [" 42.2 ", 43], [0, 0], ["", null], [null, null], ["{seconds}", null], [-3, null], [1e9, null], [undefined, null]])("reads %j seconds as %j", async (seconds, wanted) => {
    expect(await (await ask("end", { call_id: call, seconds })).json()).toEqual({ ok: true });
    expect(rpc.mock.calls).toEqual([["phone_end", { gate: gateKey(), call, seconds: wanted }]]);
  });

  it("refuses a call that nobody noted, and says when it couldn't be saved", async () => {
    for (const call_id of ["", "none", "x", null, 7]) expect((await ask("end", { call_id, seconds: 1 })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    db(() => ({ error: { code: "42501", message: naniNumber } }));
    const lost = await ask("end");
    expect([lost.status, await lost.text()]).toEqual([503, ""]);
    expect(logs).toEqual(['{"event":"phone_end_failed","code":"42501"}']);
  });
});
