import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));

import { reserveVisit, type VisitProduct } from "@/features/sample/reserve";
import { PotEmpty, TooSoon } from "@/features/sample/try";

const secret = "b".repeat(40);
const request = new Request("https://test/api/try", { headers: { "x-real-ip": "203.0.113.5" } });
const products: [VisitProduct, string][] = [
  ["try", "reserve_visitor_try"],
  ["recipe", "reserve_visitor_recipe"],
  ["voice", "reserve_visitor_voice"],
  ["questions", "reserve_visitor_questions"],
  ["practice", "reserve_visitor_practice"],
];

describe("the shared reserve helper", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
    log.mockClear();
    vi.stubEnv("NEARHOME_SECRET", secret);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("calls reserve_visit with the product, the daily visitor key and the gate key", async () => {
    await reserveVisit("try", request);
    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0];
    expect(name).toBe("reserve_visit");
    expect(args.product).toBe("try");
    expect(args.visitor).toMatch(/^[0-9a-f]{32}$/);
    expect(args.gate).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(args)).not.toContain("203.0.113.5");
  });

  it("passes null keys before a secret is set, so the use counts as unproven", async () => {
    vi.stubEnv("NEARHOME_SECRET", "");
    await reserveVisit("recipe", request);
    expect(rpc).toHaveBeenCalledWith("reserve_visit", { product: "recipe", visitor: null, gate: null });
  });

  it.each(["limit_visitors", "limit_app", "limit_budget"])("turns %s into a full pot", async (word) => {
    rpc.mockResolvedValue({ data: word, error: null });
    const error = await reserveVisit("try", request).then(() => null, (e) => e);
    expect(error).toBeInstanceOf(PotEmpty);
    expect(error.message).toBe(word);
  });

  it("turns limit_pause into too soon", async () => {
    rpc.mockResolvedValue({ data: "limit_pause", error: null });
    await expect(reserveVisit("try", request)).rejects.toBeInstanceOf(TooSoon);
  });

  it.each([null, "something_else"])("turns %s into not reserved", async (word) => {
    rpc.mockResolvedValue({ data: word, error: null });
    await expect(reserveVisit("try", request)).rejects.toThrow("not reserved");
    expect(log).toHaveBeenCalledWith(expect.stringContaining(`"event":"visitor_try_not_reserved"`));
  });

  it("treats an error that isn't a missing function as not reserved, even with a limit word", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "limit_visitors", code: "P0001" } });
    await expect(reserveVisit("try", request)).rejects.toThrow("not reserved");
    expect(log).toHaveBeenCalledWith(JSON.stringify({ event: "visitor_try_not_reserved", code: "P0001" }));
  });

  it.each(products)("falls back to %s for %s when reserve_visit is missing", async (product, old) => {
    rpc
      .mockResolvedValueOnce({ data: null, error: { message: "Could not find the function public.reserve_visit", code: "PGRST202" } })
      .mockResolvedValueOnce({ data: null, error: null });
    await reserveVisit(product, request);
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["reserve_visit", old]);
  });

  it("keeps the old limits working in the fallback", async () => {
    rpc
      .mockResolvedValueOnce({ data: null, error: { message: "function not found", code: "PGRST202" } })
      .mockResolvedValueOnce({ data: null, error: { message: "limit_visitors", code: "P0001" } });
    await expect(reserveVisit("voice", request)).rejects.toBeInstanceOf(PotEmpty);
  });

  it("logs only a short code when neither function can reserve", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "function not found", code: "PGRST202" } });
    await expect(reserveVisit("questions", request)).rejects.toThrow("not reserved");
    expect(log).toHaveBeenCalledWith(JSON.stringify({ event: "visitor_questions_not_reserved", code: "PGRST202" }));
    expect(log.mock.calls.flat().join(" ")).not.toContain("203.0.113.5");
  });

  it("logs a short code for another database error", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "some private detail", code: "XX000" } });
    await expect(reserveVisit("practice", request)).rejects.toThrow("not reserved");
    expect(log).toHaveBeenCalledWith(JSON.stringify({ event: "visitor_practice_not_reserved", code: "XX000" }));
    expect(log.mock.calls.flat().join(" ")).not.toContain("some private detail");
  });
});
