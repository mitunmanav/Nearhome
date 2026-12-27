import { beforeEach, describe, expect, it, vi } from "vitest";

const { family, servers } = vi.hoisted(() => ({ family: vi.fn(), servers: vi.fn() }));
vi.mock("@/features/family/queries", () => ({ myFamily: family }));
vi.mock("@/features/call/relay", () => ({ callServers: servers }));

import { GET } from "@/app/api/call/relay/route";
import { fetchServers } from "@/features/call/relay-list";

const answer = { servers: [{ urls: "stun:stun.cloudflare.com:3478" }], relay: false };

describe("the relay address", () => {
  beforeEach(() => {
    family.mockReset();
    servers.mockReset().mockResolvedValue(answer);
  });

  const get = (url = "https://test/api/call/relay", headers?: Record<string, string>) => GET(new Request(url, { headers }));

  it("gives a family member the relay details", async () => {
    family.mockResolvedValue({ id: "f" });
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(answer);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("gives a visitor on our own page the relay details without a family", async () => {
    family.mockResolvedValue(null);
    const response = await get("https://test/api/call/relay?visitor=1", { "sec-fetch-site": "same-origin" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(answer);
    expect(family).not.toHaveBeenCalled();
  });

  it("refuses a visitor from another site", async () => {
    family.mockResolvedValue(null);
    const response = await get("https://test/api/call/relay?visitor=1", { "sec-fetch-site": "cross-site" });
    expect(response.status).toBe(401);
    expect(family).toHaveBeenCalledOnce();
  });

  it("refuses a visitor when the header is missing", async () => {
    family.mockResolvedValue(null);
    expect((await get("https://test/api/call/relay?visitor=1")).status).toBe(401);
  });

  it("asks for visitor relay details only when the flag is set", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", (async (input: unknown) => {
      asked.push(String(input));
      return Response.json(answer);
    }) as typeof fetch);
    await fetchServers(true);
    await fetchServers();
    expect(asked).toEqual(["/api/call/relay?visitor=1", "/api/call/relay"]);
    vi.unstubAllGlobals();
  });
});
