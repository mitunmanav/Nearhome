import "server-only";

import { createHmac } from "node:crypto";

export const gateLabel = "nearhome database gate v1";
export const visitorLabel = "nearhome visitor v1";
export const phoneTokenLabel = "nearhome phone helper v1";
export const phoneKeyLabel = "nearhome phone number v1";

/** The secret, only when it is long enough to be one. */
function secret(): string | null {
  const value = process.env.NEARHOME_SECRET ?? "";
  return value.length >= 32 ? value : null;
}

/** Hex HMAC-SHA256 with the secret over a fixed label and what belongs to it, or null without a secret. */
function mark(label: string, about?: string): string | null {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key)
    .update(about === undefined ? label : `${label}\n${about}`)
    .digest("hex");
}

export const gateKey = () => mark(gateLabel);

/** What the phone helper shows with each request, so that nobody else can ask in its name. */
export const phoneToken = () => mark(phoneTokenLabel);

/** Stands for a phone number in the notes about calls. The same number always gives the same one, and nobody can turn it back without the secret. */
export const phoneKey = (number: string) => mark(phoneKeyLabel, number);

/** The day in India, so nobody can be followed from one day to the next. */
function indiaDay(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Where a request came from. It is used for the hash only, never stored or logged. */
function addressOf(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((part) => part.trim())
    .find(Boolean);
  if (forwarded) return forwarded;
  return "unknown";
}

/**
 * The first 32 hex letters of an HMAC over the label, the day in India and the visitor's address.
 * The address itself never leaves this function. Null without a secret.
 */
export function visitorKey(request: Request): string | null {
  const key = secret();
  if (!key) return null;
  return createHmac("sha256", key)
    .update(`${visitorLabel}\n${indiaDay()}\n${addressOf(request)}`)
    .digest("hex")
    .slice(0, 32);
}
