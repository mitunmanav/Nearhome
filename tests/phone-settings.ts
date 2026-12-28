import { vi } from "vitest";

/** Invented settings for Asha's number. It belongs to nobody, and no test ever rings anything. */
export const phoneEnv = {
  SARVAM_PHONE_NUMBER: ["+91", "5550", "012345"].join(""),
  NEARHOME_SECRET: "s".repeat(43),
};

export function setPhone(changed: Partial<typeof phoneEnv> = {}) {
  for (const [name, value] of Object.entries({ ...phoneEnv, ...changed })) vi.stubEnv(name, value);
}

/** A caller's number, as invented as the other one, and its digits, which must never turn up anywhere. */
export const naniNumber = ["+91", "98765", "43210"].join("");
export const naniDigits = naniNumber.slice(3);
