import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { askAgent } from "@/lib/sarvam/agent";

const base = "https://chat.sarvamclaw.sarvam.ai";

type Call = { method: string; path: string; headers: Record<string, string>; body: unknown };

function fakeAgent({
  statuses = ["completed"],
  answer = { output: [{ parts: [{ type: "text", text: "the answer" }] }] },
  failPath,
  failStatus = 500,
  deleteStatus = 200,
  deleteThrows = false,
}: {
  statuses?: string[];
  answer?: unknown;
  failPath?: string;
  failStatus?: number;
  deleteStatus?: number;
  deleteThrows?: boolean;
} = {}) {
  const calls: Call[] = [];
  let checks = 0;
  const fetcher = (async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    const path = url.replace(base, "");
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
    calls.push({ method: init?.method ?? "GET", path, headers, body });
    if (failPath === path) return new Response("{}", { status: failStatus });
    if (init?.method === "POST" && path === "/v1/conversations") return Response.json({ id: "ses-1" });
    if (init?.method === "POST" && path === "/v1/responses") return Response.json({ responseId: "turn-1" });
    if (path === "/v1/conversations/ses-1/responses/turn-1/status") {
      return Response.json({ status: statuses[Math.min(checks++, statuses.length - 1)] });
    }
    if (path === "/v1/conversations/ses-1/responses/turn-1") return Response.json(answer);
    if (init?.method === "DELETE" && path === "/v1/conversations/ses-1") {
      if (deleteThrows) throw new Error("delete down");
      return new Response("{}", { status: deleteStatus });
    }
    throw new Error(`unexpected ${init?.method} ${path}`);
  }) as typeof fetch;
  return { calls, fetcher };
}

describe("a Managed Agent question", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("starts a session, sends one message without a stream, reads text and deletes the session", async () => {
    const fake = fakeAgent();
    expect(await askAgent("agent-1", "the story as JSON", { key: "test-key", fetcher: fake.fetcher })).toBe("the answer");

    expect(fake.calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      "POST /v1/conversations",
      "POST /v1/responses",
      "GET /v1/conversations/ses-1/responses/turn-1/status",
      "GET /v1/conversations/ses-1/responses/turn-1",
      "DELETE /v1/conversations/ses-1",
    ]);
    for (const call of fake.calls) {
      expect(call.headers).toMatchObject({ authorization: "Bearer test-key", "x-panja-origin": "managed_agents" });
    }
    expect(fake.calls[0].body).toEqual({ agentId: "agent-1" });
    expect(fake.calls[1].body).toMatchObject({
      id: "ses-1",
      stream: false,
      message: { role: "user", parts: [{ type: "text", text: "the story as JSON" }] },
    });
    const messageId = (fake.calls[1].body as { message: { id: string } }).message.id;
    expect(messageId).toMatch(/^[0-9a-f-]{36}$/);
    expect(console.warn).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("checks the status every second until it is completed", async () => {
    const fake = fakeAgent({ statuses: ["in_progress", "in_progress", "completed"] });
    const sleeps: number[] = [];
    let clock = 0;
    expect(
      await askAgent("agent-1", "question", {
        key: "test-key",
        fetcher: fake.fetcher,
        sleep: async (ms) => {
          sleeps.push(ms);
          clock += ms;
        },
        now: () => clock,
      }),
    ).toBe("the answer");
    expect(sleeps).toEqual([1000, 1000]);
    expect(fake.calls.filter((call) => call.path.endsWith("/status"))).toHaveLength(3);
    expect(fake.calls.at(-1)?.method).toBe("DELETE");
  });

  it("gives up after 30 seconds when the turn never finishes, and deletes the session", async () => {
    const fake = fakeAgent({ statuses: ["in_progress"] });
    const sleeps: number[] = [];
    await expect(
      askAgent("agent-1", "question", {
        key: "test-key",
        fetcher: fake.fetcher,
        sleep: async (ms) => void sleeps.push(ms),
        now: () => 0,
      }),
    ).rejects.toMatchObject({ code: "timeout" });
    expect(sleeps).toHaveLength(30);
    expect(sleeps.every((ms) => ms === 1000)).toBe(true);
    expect(fake.calls.filter((call) => call.path.endsWith("/status")).length).toBeLessThanOrEqual(30);
    expect(fake.calls.at(-1)?.method).toBe("DELETE");
  });

  it("returns the structured answer as JSON text when there is one", async () => {
    const fake = fakeAgent({ answer: { structuredOutput: { opening: "Hello", questions: [] } } });
    expect(JSON.parse(await askAgent("agent-1", "question", { key: "test-key", fetcher: fake.fetcher }))).toEqual({ opening: "Hello", questions: [] });
  });

  it("deletes the session after an error, and keeps the error", async () => {
    const fake = fakeAgent({ failPath: "/v1/responses", failStatus: 503 });
    await expect(askAgent("agent-1", "question", { key: "test-key", fetcher: fake.fetcher })).rejects.toMatchObject({ code: "busy" });
    expect(fake.calls.at(-1)).toMatchObject({ method: "DELETE", path: "/v1/conversations/ses-1" });
  });

  it("logs only a short code when deleting fails, and changes nothing else", async () => {
    const fake = fakeAgent({ deleteStatus: 500 });
    expect(await askAgent("agent-1", "question", { key: "test-key", fetcher: fake.fetcher })).toBe("the answer");
    expect(console.warn).toHaveBeenCalledWith(JSON.stringify({ event: "managed_agent_delete_failed", code: "500" }));
    expect(console.warn).toHaveBeenCalledTimes(1);

    vi.mocked(console.warn).mockClear();
    const losing = fakeAgent({ failPath: "/v1/responses", failStatus: 400, deleteThrows: true });
    await expect(askAgent("agent-1", "question", { key: "test-key", fetcher: losing.fetcher })).rejects.toMatchObject({ code: "refused" });
    expect(console.warn).toHaveBeenCalledWith(JSON.stringify({ event: "managed_agent_delete_failed", code: "network" }));
  });

  it("reads a paid answer again when Sarvam is busy or the line drops, and asks the question only once", async () => {
    const fake = fakeAgent({ statuses: ["in_progress", "completed"] });
    const seen = new Map<string, number>();
    // The first time that each thing is read, it goes wrong.
    const shaky = (async (input: unknown, init?: RequestInit) => {
      const time = (seen.get(String(input)) ?? 0) + 1;
      if (init?.method === "GET") seen.set(String(input), time);
      if (init?.method === "GET" && time === 1) {
        if (String(input).endsWith("/status")) throw new TypeError("fetch failed");
        return new Response("{}", { status: 503 });
      }
      return fake.fetcher(input as string, init);
    }) as typeof fetch;
    expect(await askAgent("agent-1", "q", { key: "test-key", fetcher: shaky, sleep: async () => undefined })).toBe("the answer");
    expect(fake.calls.filter((call) => call.method === "POST")).toHaveLength(2);
  });

  it("gives up when reading keeps failing, after three times", async () => {
    const fake = fakeAgent({ failPath: "/v1/conversations/ses-1/responses/turn-1/status", failStatus: 503 });
    await expect(askAgent("agent-1", "q", { key: "test-key", fetcher: fake.fetcher, sleep: async () => undefined })).rejects.toMatchObject({ code: "busy" });
    expect(fake.calls.filter((call) => call.method === "GET")).toHaveLength(3);
    expect(fake.calls.at(-1)?.method).toBe("DELETE");
  });

  it("refuses a failed turn and a missing key", async () => {
    const failed = fakeAgent({ statuses: ["failed"] });
    await expect(askAgent("agent-1", "question", { key: "test-key", fetcher: failed.fetcher })).rejects.toMatchObject({ code: "bad_reply" });
    expect(failed.calls.at(-1)?.method).toBe("DELETE");

    const fetcher = vi.fn();
    await expect(askAgent("agent-1", "question", { key: "", fetcher: fetcher as unknown as typeof fetch })).rejects.toMatchObject({ code: "no_key" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
