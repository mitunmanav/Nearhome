import "server-only";

import { z } from "zod";

import { gateKey } from "@/lib/gate";
import { findLanguage } from "@/lib/languages";
import { tidyLine } from "@/lib/one-line";

import { speaksOnPhone } from "./phone-languages";

const settingsShape = z.object({
  app: z.string().trim().min(1),
  version: z.string().trim().regex(/^\d{1,9}$/).transform(Number),
  connection: z.string().trim().min(1),
  number: z.string().trim().regex(/^\+91[1-9]\d{9}$/),
  key: z.string().trim().min(1),
  org: z.string().trim().min(1),
  workspace: z.string().trim().min(1),
});
export type PhoneSettings = z.infer<typeof settingsShape>;

/** Everything about the phone needs all of these and the server's secret. If one is missing or odd, there is no phone. */
export function phoneSettings(): PhoneSettings | null {
  if (!gateKey()) return null;
  const found = settingsShape.safeParse({
    app: process.env.SARVAM_PHONE_APP,
    version: process.env.SARVAM_PHONE_VERSION,
    connection: process.env.SARVAM_PHONE_CONNECTION,
    number: process.env.SARVAM_PHONE_NUMBER,
    key: process.env.SARVAM_AGENTS_KEY,
    org: process.env.SARVAM_AGENTS_ORG,
    workspace: process.env.SARVAM_AGENTS_WORKSPACE,
  });
  return found.data ?? null;
}

/** The number that anybody may ring, or nothing. It is the only setting a page may show. */
export const helperNumber = () => phoneSettings()?.number ?? null;

/**
 * In which calls Asha may connect a grandparent with the family's phone. Off unless a setting says "on".
 * Calls that Asha starts have a switch of their own, which counts only beside the first.
 */
export type Connect = "off" | "in" | "both";
export function phoneConnect(): Connect {
  if (!phoneSettings() || process.env.SARVAM_PHONE_CONNECT?.trim() !== "on") return "off";
  return process.env.SARVAM_PHONE_CONNECT_OUT?.trim() === "on" ? "both" : "in";
}

/** Which words about Asha the help pages need on this site. */
export const phoneSite = () => ({ phone: phoneSettings() !== null, connect: phoneConnect() !== "off" });

/** Cuts between whole letters, so that no sign loses its vowel mark. */
function cut(text: string, most: number) {
  const letters = [...new Intl.Segmenter("und", { granularity: "grapheme" }).segment(text)].map((one) => one.segment);
  let kept = "";
  for (const letter of letters) {
    if ([...kept, ...letter].length > most) break;
    kept += letter;
  }
  return kept.trim();
}

/**
 * Names and titles were typed by somebody, and they end up in front of a language model. Only
 * letters, marks, digits, spaces and simple punctuation stay, on one line.
 */
const tidy = (text: string, keep: RegExp, most: number, otherwise: string) => {
  const line = cut(tidyLine(tidyLine(text).replace(keep, " ")), most);
  return /[\p{L}\p{N}]/u.test(line) ? line : otherwise;
};
export const tidyName = (name: string, otherwise: string) => tidy(name, /[^\p{L}\p{M}\p{N}\u200c\u200d .'’-]+/gu, 40, otherwise);
export const tidyTitle = (title: string) => tidy(title, /[^\p{L}\p{M}\p{N}\u200c\u200d .,!?'’-]+/gu, 80, "A new story");

/** The English name of the language that Asha speaks. She speaks Hindi where she doesn't know the family's language. */
export const phoneLanguage = (code: string) => findLanguage(speaksOnPhone(code) ? code : "hi-IN").english;
