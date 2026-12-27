import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { gateKey, gateLabel, visitorKey, visitorLabel } from "@/lib/gate";
import { GATE_LABEL, gateHashFrom, gateKeyFrom, makeSecret } from "../scripts/make-secret.mjs";

const secret = "a".repeat(32);
const address = "203.0.113.77";
const ask = (headers: Record<string, string> = { "x-real-ip": address }) =>
  new Request("https://test/api/try", { headers });

describe("the server gate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T10:00:00Z"));
    vi.stubEnv("NEARHOME_SECRET", secret);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("makes the gate key from the secret and a fixed label, or nothing without a long enough secret", () => {
    const key = gateKey();
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(gateKeyFrom(secret));
    expect(gateKey()).toBe(key);
    expect(gateLabel).toBe("nearhome database gate v1");
    expect(GATE_LABEL).toBe(gateLabel);
    for (const short of ["", "a".repeat(31), "short"]) {
      vi.stubEnv("NEARHOME_SECRET", short);
      expect(gateKey()).toBeNull();
    }
    vi.stubEnv("NEARHOME_SECRET", secret);
    expect(makeSecret()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("prints the same safe hash as the server would store", () => {
    const key = gateKey();
    expect(key).not.toBeNull();
    expect(gateHashFrom(secret)).toBe(createHash("sha256").update(key!).digest("hex"));
    expect(gateHashFrom(secret)).not.toBe(secret);
    expect(gateHashFrom(secret)).not.toBe(key);
  });

  it("gives the same visitor the same key on the same day, and no address in it", () => {
    const key = visitorKey(ask());
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(visitorKey(ask())).toBe(key);
    expect(visitorLabel).toBe("nearhome visitor v1");
    for (const part of [address, secret, "nearhome"]) expect(key).not.toContain(part);
  });

  it("changes the key on another day in India, and on another address", () => {
    const key = visitorKey(ask());
    // 18:29:59 UTC is 23:59:59 in India; one second later it is the next day there.
    vi.setSystemTime(new Date("2026-12-27T18:29:59Z"));
    const late = visitorKey(ask());
    vi.setSystemTime(new Date("2026-12-27T18:30:00Z"));
    expect(late).toBe(key);
    expect(visitorKey(ask())).not.toBe(key);
    vi.setSystemTime(new Date("2026-12-27T10:00:00Z"));
    expect(visitorKey(ask({ "x-real-ip": "203.0.113.78" }))).not.toBe(key);
  });

  it("reads x-real-ip, then the first x-forwarded-for, then unknown", () => {
    const real = visitorKey(ask({ "x-real-ip": "198.51.100.1", "x-forwarded-for": "203.0.113.77" }));
    expect(real).toBe(visitorKey(ask({ "x-real-ip": "198.51.100.1" })));
    const forwarded = visitorKey(ask({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" }));
    expect(forwarded).toBe(visitorKey(ask({ "x-real-ip": "198.51.100.2" })));
    expect(forwarded).not.toBe(real);
    const unknown = visitorKey(ask({}));
    expect(unknown).toMatch(/^[0-9a-f]{32}$/);
    expect(unknown).toBe(visitorKey(ask({})));
    expect(unknown).not.toContain("unknown");
  });
});
