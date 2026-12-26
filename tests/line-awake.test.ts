import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keepLineAwake } from "@/lib/line-awake";

type Page = EventTarget & { hidden: boolean };

const page = (hidden = false): Page => Object.assign(new EventTarget(), { hidden });

function deferredFetch() {
  const pending: Array<{ resolve: (response: Response) => void; reject: (error: unknown) => void }> = [];
  const fetchMock = vi.fn(
    () =>
      new Promise<Response>((resolve, reject) => {
        pending.push({ resolve, reject });
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, pending };
}

describe("keeping the connection awake", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T10:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("asks at once, then 3 seconds after the last answer ended", async () => {
    const seen = page();
    vi.stubGlobal("document", seen);
    const { fetchMock, pending } = deferredFetch();

    const stop = keepLineAwake();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/icon.svg", { method: "GET", cache: "no-store" });

    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    pending[0].resolve(new Response("ok"));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(2_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    stop();
  });

  it("never piles up requests while one is still open", async () => {
    vi.stubGlobal("document", page());
    const { fetchMock } = deferredFetch();

    const stop = keepLineAwake();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    stop();
  });

  it("sends nothing while hidden, and one at once when visible again", async () => {
    const seen = page(true);
    vi.stubGlobal("document", seen);
    const { fetchMock, pending } = deferredFetch();

    const stop = keepLineAwake();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchMock).not.toHaveBeenCalled();

    seen.hidden = false;
    seen.dispatchEvent(new Event("visibilitychange"));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    pending[0].resolve(new Response("ok"));
    await vi.advanceTimersByTimeAsync(0);
    seen.hidden = true;
    seen.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    seen.hidden = false;
    seen.dispatchEvent(new Event("visibilitychange"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    stop();
  });

  it("carries on after a failed request without saying or logging anything", async () => {
    vi.stubGlobal("document", page());
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { fetchMock, pending } = deferredFetch();

    const stop = keepLineAwake();
    pending[0].reject(new Error("dead line"));
    await vi.advanceTimersByTimeAsync(0);
    expect(error).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(3_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    stop();
  });

  it("sends nothing after it is stopped", async () => {
    const seen = page();
    vi.stubGlobal("document", seen);
    const { fetchMock, pending } = deferredFetch();

    const stop = keepLineAwake();
    stop();
    pending[0].resolve(new Response("ok"));
    seen.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("stops by itself after 10 minutes", async () => {
    vi.stubGlobal("document", page());
    const fetchMock = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);

    keepLineAwake();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(200);

    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(200);
  });
});
