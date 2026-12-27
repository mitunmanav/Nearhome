import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/setup/names/route";
import { mostSetupBytes, readNames, spokenRules } from "@/features/family/spoken";

import { webm } from "./sounds";

const { rpc, user } = vi.hoisted(() => ({ rpc: vi.fn(), user: { now: null as { id: string; isGuest: boolean } | null } }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }), currentUser: async () => user.now }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));

const nobody = { parent: null, child: null, elder: null, calledAs: null, language: null };

describe("names said aloud", () => {
  it("fills what was said and leaves the rest alone", () => {
    expect(readNames('{"parent":"Anu","child":" Meera ","elder":null,"calledAs":"Nani","language":"hindi"}')).toEqual({ parent: "Anu", child: "Meera", elder: null, calledAs: "Nani", language: "hi-IN" });
    expect(readNames('\`\`\`json\n{"child":"D\'Souza"}\n\`\`\`')).toEqual({ ...nobody, child: "D'Souza" });
    expect(readNames('{"elder":"लक्ष्मी"}')).toEqual({ ...nobody, elder: "लक्ष्मी" });
  });

  it("takes only things that look like names", () => {
    for (const child of ["<b>Meera</b>", "https://x.test", "a".repeat(41), "", "   ", 7, ["Meera"], { a: 1 }]) expect(readNames(JSON.stringify({ child, parent: "Anu" }))).toEqual({ ...nobody, parent: "Anu" });
    expect(readNames('{"language":"Klingon"}')).toBeNull();
  });

  it.each(["", "Anu and Meera", "[]", "null", "{", '{"other":"Anu"}'])("knows when nothing was understood: %s", (text) => expect(readNames(text)).toBeNull());
});

describe("the request", () => {
  const sent: FormData[] = [];
  let reply = () => Response.json({ output: { text: '{"child":"Meera"}' } });
  const ask = (body: BodyInit = webm(8), type = "audio/webm;codecs=opus") => POST(new Request("https://x.test", { method: "POST", headers: { "content-type": type }, body }));

  beforeEach(() => {
    sent.length = 0;
    reply = () => Response.json({ output: { text: '{"child":"Meera"}' } });
    user.now = { id: "u", isGuest: false };
    rpc.mockReset().mockResolvedValue({ error: null });
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => (sent.push(init.body as FormData), reply()));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("asks the database first, then Dictate once", async () => {
    expect(await (await ask()).json()).toEqual({ ok: true, names: { ...nobody, child: "Meera" } });
    expect(rpc).toHaveBeenCalledWith("reserve_usage", { item: expect.stringMatching(/^[0-9a-f-]{36}$/), product_name: "setup" });
    expect([sent[0].get("language_code"), sent[0].get("output_rules")]).toEqual(["auto", spokenRules]);
  });

  it("lets a guest with a session through, and is closed to nobody and without a key", async () => {
    user.now = { id: "u", isGuest: true };
    expect(await (await ask()).json()).toEqual({ ok: true, names: { ...nobody, child: "Meera" } });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(1);
    user.now = null;
    expect((await ask()).status).toBe(401);
    vi.stubEnv("SARVAM_API_KEY", "");
    expect((await ask()).status).toBe(503);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(1);
  });

  it("refuses other files and large ones before anything is paid", async () => {
    expect((await ask("x", "text/html")).status).toBe(400);
    expect((await ask("")).status).toBe(400);
    expect((await ask(new Uint8Array(mostSetupBytes + 1))).status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends nothing when a limit is reached", async () => {
    for (const message of ["limit_family", "limit_setup", "limit_app"]) {
      rpc.mockResolvedValue({ error: { message } });
      expect(await (await ask()).json()).toEqual({ ok: false, problem: "enough" });
    }
    expect(sent).toHaveLength(0);
  });

  it("logs a short code and never a name", async () => {
    reply = () => Response.json({ output: { text: null } });
    expect(await (await ask()).json()).toEqual({ ok: false, problem: "unclear" });
    expect(vi.mocked(console.warn).mock.calls).toEqual([[JSON.stringify({ event: "setup_names_failed", code: "bad_reply" })]]);
  });
});
