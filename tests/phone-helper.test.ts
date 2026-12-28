import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { gateKey, phoneKey, phoneToken, phoneTokenLabel } from "@/lib/gate";
import { helperNumber } from "@/lib/sarvam/phone";

import { gateHashFrom, giveSecrets, PHONE_LABEL, phoneTokenFrom } from "../scripts/make-secret.mjs";
import { naniDigits, naniNumber, phoneEnv, setPhone } from "./phone-settings";

afterEach(() => void vi.unstubAllEnvs());

describe("Asha's number", () => {
  beforeEach(() => setPhone());

  it("needs nothing but the number and the secret", () => {
    for (const name of ["SARVAM_AGENTS_KEY", "SARVAM_AGENTS_ORG", "SARVAM_AGENTS_WORKSPACE", "SARVAM_AGENTS_APP"]) vi.stubEnv(name, "");
    expect(helperNumber()).toBe(phoneEnv.SARVAM_PHONE_NUMBER);
    vi.stubEnv("SARVAM_PHONE_NUMBER", ` ${phoneEnv.SARVAM_PHONE_NUMBER}\n`);
    expect(helperNumber()).toBe(phoneEnv.SARVAM_PHONE_NUMBER);
  });

  it.each(Object.keys(phoneEnv))("is nothing without %s", (name) => {
    for (const nothing of ["", "   "]) {
      vi.stubEnv(name, nothing);
      expect(helperNumber()).toBeNull();
    }
  });

  it.each([
    ["SARVAM_PHONE_NUMBER", ["9876543210", "+14155550123", "+91 98765 43210", "+91987654321", "+9198765432101", "+910876543210", "tel:+919876543210"]],
    ["NEARHOME_SECRET", ["s".repeat(31)]],
  ])("doesn't take an odd %s", (name, odd) => {
    for (const value of odd) {
      vi.stubEnv(name, value);
      expect(helperNumber(), value).toBeNull();
    }
  });
});

describe("the marks made from the secret", () => {
  beforeEach(() => setPhone());

  it("are all different, always the same, and hold nothing of what they stand for", () => {
    const marks = [gateKey(), phoneToken(), phoneKey(naniNumber), phoneKey(phoneEnv.SARVAM_PHONE_NUMBER)];
    expect(new Set(marks).size).toBe(marks.length);
    expect(phoneKey(naniNumber)).toBe(phoneKey(naniNumber));
    for (const mark of marks) {
      expect(mark).toMatch(/^[0-9a-f]{64}$/);
      for (const hidden of [naniDigits, phoneEnv.NEARHOME_SECRET]) expect(mark).not.toContain(hidden);
    }
  });

  it("change with the secret and are nothing without one", () => {
    const before = [phoneToken(), phoneKey(naniNumber)];
    vi.stubEnv("NEARHOME_SECRET", "t".repeat(43));
    expect([phoneToken(), phoneKey(naniNumber)].some((mark, at) => mark === before[at])).toBe(false);
    vi.stubEnv("NEARHOME_SECRET", "");
    expect([phoneToken(), phoneKey(naniNumber)]).toEqual([null, null]);
  });
});

describe("npm run secret", () => {
  const secret = phoneEnv.NEARHOME_SECRET;
  async function run(copies: boolean[] = []) {
    const [copied, said]: [string[], string[]] = [[], []];
    const done = await giveSecrets({
      secret,
      copy: (text: string) => (copied.push(text), copies[copied.length - 1] ?? true),
      wait: async (question: string) => void said.push(question),
      say: (line: string) => void said.push(line),
    });
    return { done, copied, said };
  }

  it("copies the secret, waits for Enter, then copies the token of the two phone tools", async () => {
    setPhone();
    expect(PHONE_LABEL).toBe(phoneTokenLabel);
    expect(phoneTokenFrom(secret)).toBe(phoneToken());
    const { done, copied, said } = await run();
    expect(done).toBe(true);
    expect(copied).toEqual([secret, phoneTokenFrom(secret)]);
    expect(said).toEqual([
      "Paste it into Vercel as NEARHOME_SECRET, for Production",
      `Gate hash: ${gateHashFrom(secret)}`,
      "Done? Then press Enter for the second step, the phone helper. ",
      "Paste it into Sarvam as the secret of the two phone tools",
    ]);
  });

  it("never shows the secret or the token, and stops where nothing can be copied", async () => {
    for (const copies of [[true, true], [true, false], [false]]) {
      const { done, copied, said } = await run(copies);
      expect(done).toBe(!copies.includes(false));
      expect(copied).toHaveLength(copies.length);
      for (const hidden of [secret, phoneTokenFrom(secret)]) expect(said.join("\n")).not.toContain(hidden);
      if (!copies[0]) expect(said).toEqual([]);
      if (copies[1] === false) expect(said.join()).not.toContain("Paste it into Sarvam");
    }
  });
});
