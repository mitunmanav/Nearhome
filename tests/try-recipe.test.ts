import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/try/recipe/route";
import { tryRecipe } from "@/features/recipe/try";
import { mostPhotoBytes } from "@/features/recipe/try-limits";
import { PotEmpty } from "@/features/sample/try";
import { sarvamClient } from "@/lib/sarvam/client";

import { jpeg, otherAsJpeg } from "./files";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));

const plan = { title_line: 0, cards: [{ starts_at: 1, part: "ingredients" }, { starts_at: 2, part: "step" }], unclear: [] };

/** Stands in for Sarvam. Nothing says how sure it was, so every line counts as hard to read. */
function fakeSarvam({ states = ["completed"], text = "नींबू चावल\n2 नींबू\nचावल पकाओ", status = {} as Record<string, number> } = {}) {
  const calls: string[] = [];
  let asked = 0;
  const fetcher = (async (input: unknown, init: RequestInit) => {
    const path = String(input).replace("https://api.sarvam.ai", "");
    calls.push(path);
    if (status[path]) return new Response("{}", { status: status[path] });
    if (path === "/doc-ai/v1/job/parse") return Response.json({ job_id: "job" });
    if (path.endsWith("/status")) return Response.json({ status: states[Math.min(asked++, states.length - 1)] });
    if (path.endsWith("/results")) return Response.json({ documents: [{ pages: [{ page_num: 1, blocks: [{ block_id: "b", text, layout_tag: "paragraph", reading_order: 1 }] }] }] });
    if (path.endsWith("/download-url")) return new Response("{}", { status: 404 });
    if (path === "/v2/chat/completions") return Response.json({ choices: [{ message: { content: JSON.stringify(plan) } }] });
    if (path === "/translate") return Response.json({ translated_text: `EN(${JSON.parse(String(init.body)).input})` });
    throw new Error(`unexpected call ${path}`);
  }) as typeof fetch;
  return { calls, fetcher, sarvam: sarvamClient("test-key", fetcher) };
}

const quiet = ["warn", "error"].map((kind) => vi.spyOn(console, kind as "warn").mockImplementation(() => undefined));
const visit = (sarvam: ReturnType<typeof sarvamClient>, change: Partial<Parameters<typeof tryRecipe>[0]> = {}) =>
  tryRecipe({ photo: jpeg(), language: "hi-IN", reserve: async () => {}, sarvam, sleep: async () => {}, ...change });

describe("a visitor's recipe", () => {
  it("goes from photo to cards, keeps every line and says what was hard to read", async () => {
    const { sarvam, calls } = fakeSarvam({ states: ["running", "running", "completed"] });
    const reply = await visit(sarvam);
    expect(reply.ok && reply.cards.map((card) => card.text_original).join("\n")).toBe("नींबू चावल\n2 नींबू\nचावल पकाओ");
    expect(reply.ok && reply.cards.flatMap((card) => card.unclear)).toContain("2 नींबू");
    expect(calls.filter((path) => path === "/doc-ai/v1/job/parse")).toHaveLength(1);
  });

  it("pays nothing when the pot is empty or can't be asked", async () => {
    const { sarvam, calls } = fakeSarvam();
    expect(await visit(sarvam, { reserve: async () => { throw new PotEmpty("limit_visitors"); } })).toEqual({ ok: false, problem: "full" });
    await expect(visit(sarvam, { reserve: async () => { throw new Error("not reserved"); } })).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  it("uses up no try for a file that is no JPEG inside", async () => {
    const { sarvam, calls } = fakeSarvam();
    const reserve = vi.fn(async () => undefined);
    expect(await visit(sarvam, { photo: otherAsJpeg(), reserve })).toEqual({ ok: false, problem: "refused" });
    expect(reserve).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it("explains an empty page, a long one, a bad photo and a slow answer", async () => {
    expect(await visit(fakeSarvam({ text: " " }).sarvam)).toEqual({ ok: false, problem: "unread" });
    expect(await visit(fakeSarvam({ text: "चावल ".repeat(400) }).sarvam)).toEqual({ ok: false, problem: "too_big" });
    expect(await visit(fakeSarvam({ states: ["failed"] }).sarvam)).toEqual({ ok: false, problem: "refused" });
    let clock = 0;
    expect(await visit(fakeSarvam({ states: ["running"] }).sarvam, { now: () => (clock += 1000) })).toEqual({ ok: false, problem: "busy" });
  });

  it.each([[402, "closed"], [400, "refused"]])("explains error %i", async (code, problem) => {
    expect(await visit(fakeSarvam({ status: { "/doc-ai/v1/job/parse": code } }).sarvam)).toEqual({ ok: false, problem });
  });
});

describe("the address for a visitor's recipe", () => {
  const post = (body: BodyInit, type = "image/jpeg", language = "hi-IN") => POST(new Request(`https://test/api/try/recipe?language=${language}`, { method: "POST", headers: { "content-type": type }, body }));
  beforeEach(() => {
    vi.stubEnv("SARVAM_API_KEY", "test-key");
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
    quiet.forEach((spy) => spy.mockClear());
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("asks the database for a recipe, and answers with cards that nobody may keep", async () => {
    vi.stubGlobal("fetch", fakeSarvam().fetcher);
    const response = await post(jpeg());
    expect([response.status, response.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(rpc.mock.calls).toEqual([["reserve_visit", { product: "recipe", visitor: null, gate: null }]]);
  });

  it("refuses a wrong type or language, nothing and too much, before the database is asked", async () => {
    expect((await post("photo", "image/png")).status).toBe(400);
    expect((await post("photo", "image/jpeg", "xx-IN")).status).toBe(400);
    expect((await post("")).status).toBe(400);
    expect((await post(new Uint8Array(mostPhotoBytes + 1))).status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("pays nothing when the database change isn't there yet, or without a key", async () => {
    const { calls, fetcher } = fakeSarvam();
    vi.stubGlobal("fetch", fetcher);
    rpc.mockResolvedValue({ error: { message: "function not found", code: "PGRST202" } });
    expect(await (await post(jpeg())).json()).toEqual({ ok: false, problem: "closed" });
    vi.stubEnv("SARVAM_API_KEY", "");
    expect((await post(jpeg())).status).toBe(503);
    expect(calls).toEqual([]);
  });

  it.each([["limit_visitors", "full"], ["limit_app", "full"], ["limit_budget", "full"], ["limit_pause", "slow"]])("answers %s after %s, before Sarvam", async (message, problem) => {
    const { calls, fetcher } = fakeSarvam();
    vi.stubGlobal("fetch", fetcher);
    rpc.mockResolvedValue({ data: message, error: null });
    const response = await post(jpeg());
    expect([response.status, await response.json()]).toEqual([429, { ok: false, problem }]);
    expect(calls).toEqual([]);
  });

  it("refuses another website before anything is noted", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const response = await POST(new Request("https://test/api/try/recipe?language=hi-IN", { method: "POST", headers: { "content-type": "image/jpeg", "sec-fetch-site": "cross-site" }, body: "photo" }));
    expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});