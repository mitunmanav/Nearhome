import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET } from "@/app/api/try/practice/orgs/[org]/workspaces/[workspace]/apps/[app]/url/route";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));

const goodLink = { url: "wss://call.sarvam.ai/ws?token=once", reference_id: "ref-1" };
const ask = (site: string | null = null) =>
  GET(new Request("https://test/api/try/practice/orgs/o/workspaces/w/apps/a/url", site ? { headers: { "sec-fetch-site": site } } : undefined));

function fakeApps({ answer = goodLink as unknown, status = 200 } = {}) {
  const calls: { url: string; method: string; headers: Record<string, string> }[] = [];
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
    });
    return Response.json(answer, { status });
  }) as typeof fetch;
  return { calls, fetcher };
}

describe("a signed address for practicing the call", () => {
  beforeEach(() => {
    vi.stubEnv("SARVAM_AGENTS_KEY", "agents-key");
    vi.stubEnv("SARVAM_AGENTS_ORG", "org-1");
    vi.stubEnv("SARVAM_AGENTS_WORKSPACE", "work-1");
    vi.stubEnv("SARVAM_AGENTS_APP", "app-1");
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("notes the cost, asks Sarvam with our own ids and key, and passes on only url and reference_id", async () => {
    const events: string[] = [];
    rpc.mockImplementation(async (name: string) => {
      events.push(`rpc:${name}`);
      return { data: "ok", error: null };
    });
    const fake = fakeApps({ answer: { ...goodLink, extra: "not passed on" } });
    vi.stubGlobal("fetch", (async (input: unknown, init?: RequestInit) => {
      events.push(`fetch:${String(input)}`);
      return fake.fetcher(input as RequestInfo, init);
    }) as typeof fetch);

    const response = await ask();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(goodLink);
    expect(events[0]).toBe("rpc:reserve_visit");
    expect(events[1]).toContain("fetch:");
    expect(events).toHaveLength(2);
    expect(fake.calls).toEqual([
      {
        url: "https://apps.sarvam.ai/api/app-runtime/orgs/org-1/workspaces/work-1/apps/app-1/url?interaction_type=call",
        method: "GET",
        headers: { "x-api-key": "agents-key" },
      },
    ]);
    expect(console.warn).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("ignores the ids in the address", async () => {
    const fake = fakeApps();
    vi.stubGlobal("fetch", fake.fetcher);
    await ask();
    expect(fake.calls[0].url).toContain("/orgs/org-1/workspaces/work-1/apps/app-1/url");
  });

  it.each([["limit_visitors", "full"], ["limit_app", "full"], ["limit_budget", "full"], ["limit_pause", "slow"]])("answers %s after %s, before Sarvam", async (message, problem) => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    rpc.mockResolvedValue({ data: message, error: null });
    const response = await ask();
    expect([response.status, await response.json()]).toEqual([429, { ok: false, problem }]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("answers busy after busy or too slow Sarvam answers", async () => {
    const busy = fakeApps({ status: 503 });
    vi.stubGlobal("fetch", busy.fetcher);
    const first = await ask();
    expect([first.status, await first.json()]).toEqual([503, { ok: false, problem: "busy" }]);

    const slow = (async () => {
      const error = new Error("slow");
      error.name = "TimeoutError";
      throw error;
    }) as typeof fetch;
    vi.stubGlobal("fetch", slow);
    const second = await ask();
    expect([second.status, await second.json()]).toEqual([503, { ok: false, problem: "busy" }]);
  });

  it("answers refused after a refused Sarvam call", async () => {
    const fake = fakeApps({ status: 400 });
    vi.stubGlobal("fetch", fake.fetcher);
    const response = await ask();
    expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
  });

  it.each([401, 403])("is closed when Sarvam answers %i, because that is about our key", async (status) => {
    vi.stubGlobal("fetch", fakeApps({ status }).fetcher);
    const response = await ask();
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "closed" }]);
  });

  it("refuses a signed address on a wrong host, and never logs it", async () => {
    const url = "wss://call.sarvam.ai.evil.test/ws";
    const fake = fakeApps({ answer: { url, reference_id: "ref-1" } });
    vi.stubGlobal("fetch", fake.fetcher);
    const response = await ask();
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "busy" }]);
    const logged = [...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.error).mock.calls].map(String).join(" ");
    expect(logged).not.toContain(url);
    expect(logged).not.toContain("wss://");
    expect(logged).not.toContain("agents-key");
  });

  it("refuses an address that is not a secure WebSocket on Sarvam's host", async () => {
    for (const url of ["https://call.sarvam.ai/ws", "wss://sarvam.ai/ws", "wss://evil.example/ws", "not a url"]) {
      const fake = fakeApps({ answer: { url, reference_id: "ref-1" } });
      vi.stubGlobal("fetch", fake.fetcher);
      const response = await ask();
      expect([url, response.status, await response.json()]).toEqual([url, 503, { ok: false, problem: "busy" }]);
      const logged = [...vi.mocked(console.warn).mock.calls, ...vi.mocked(console.error).mock.calls].map(String).join(" ");
      expect(logged).not.toContain(url);
    }
  });

  it.each(["SARVAM_AGENTS_KEY", "SARVAM_AGENTS_ORG", "SARVAM_AGENTS_WORKSPACE", "SARVAM_AGENTS_APP"])(
    "is closed before anything is noted when %s is missing",
    async (name) => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);
      vi.stubEnv(name, "");
      const response = await ask();
      expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "closed" }]);
      expect(rpc).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );

  it("is closed when the database change is missing, before Sarvam", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    rpc.mockResolvedValue({ error: { message: "function not found", code: "PGRST202" } });
    const response = await ask();
    expect([response.status, await response.json()]).toEqual([503, { ok: false, problem: "closed" }]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(vi.mocked(console.error).mock.calls.map(String).join(" ")).toContain("PGRST202");
  });

  it("refuses another website before anything is noted or asked", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    for (const site of ["cross-site", "same-site", "none"]) {
      const response = await ask(site);
      expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
    }
    expect(rpc).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("lets the same origin through", async () => {
    const fake = fakeApps();
    vi.stubGlobal("fetch", fake.fetcher);
    expect((await ask("same-origin")).status).toBe(200);
  });
});
