import { describe, expect, it } from "vitest";

import { isSettingsFile, leaksIn } from "../scripts/key-scan.mjs";

// Put together here, so that the scan doesn't stop at this very file.
const filler = "a1B2".repeat(6);
const jwt = (role: string) => ["{\"alg\":\"HS256\"}", JSON.stringify({ role })].map((part) => Buffer.from(part).toString("base64url")).join(".") + ".c2ln";

describe("the scan for keys", () => {
  it.each([
    ["Sarvam", "sk" + "_" + filler],
    ["Supabase secret", "sb" + "_secret_" + filler],
    ["Supabase access", "sbp" + "_" + filler],
    ["Metered in a settings line", "METERED_SECRET" + "_KEY=" + filler],
    ["Metered in code", "METERED_SECRET" + `_KEY: "${filler}"`],
    ["Metered in an address", "https://x.metered.live/api?secret" + "Key=" + filler],
    ["a private key", "-----BEGIN RSA " + "PRIVATE KEY-----"],
    ["an old Supabase key", jwt("service_role")],
  ])("finds %s, and says only the line", (_, key) => {
    expect(leaksIn(`first\nconst a = "${key}";\nlast`)).toEqual([2]);
  });

  it.each(["SARVAM_API" + "_KEY=", "METERED_SECRET" + "_KEY: process.env.METERED_SECRET_KEY", "sb_publishable_" + filler, jwt("anon"), "task_sk_ip"])("leaves %s alone", (line) => {
    expect(leaksIn(line)).toEqual([]);
  });

  it("wants no settings file, except the empty example", () => {
    expect([".env", ".env.local", "a/.env.production", ".env.example", "src/lib/env.ts"].map(isSettingsFile)).toEqual([true, true, true, false, false]);
  });
});
