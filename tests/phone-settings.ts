import { vi } from "vitest";

/** Invented settings for the phone helper. The number belongs to nobody, and no test ever rings anything. */
export const phoneEnv = {
  SARVAM_PHONE_APP: "phone-app",
  SARVAM_PHONE_VERSION: "4",
  SARVAM_PHONE_CONNECTION: "phone-line",
  SARVAM_PHONE_NUMBER: ["+91", "5550", "012345"].join(""),
  SARVAM_AGENTS_KEY: "agents-key",
  SARVAM_AGENTS_ORG: "org",
  SARVAM_AGENTS_WORKSPACE: "space",
  NEARHOME_SECRET: "s".repeat(43),
};
export type PhoneEnv = Partial<Record<keyof typeof phoneEnv, string>>;

export function setPhone(changed: PhoneEnv = {}) {
  for (const [name, value] of Object.entries({ ...phoneEnv, ...changed })) vi.stubEnv(name, value);
}

/** A grandmother's number, as invented as the other one, and pieces that must never turn up anywhere. */
export const naniNumber = ["+91", "98765", "43210"].join("");
export const naniDigits = naniNumber.slice(3);
