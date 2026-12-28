import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { readPhone } from "@/features/call/phone-number";
import { gateKey, phoneKey, phoneToken } from "@/lib/gate";
import { readUpTo } from "@/lib/read-up-to";
import { phoneSettings } from "@/lib/sarvam/phone";
import { serverClient } from "@/lib/supabase/server";

const headers = { "cache-control": "no-store" };
export const reply = (body: object) => Response.json(body, { headers });
/** Without a word, so that nobody learns why. */
export const refuse = (status: number) => new Response(null, { status, headers });

/** One line with a code. What was asked, by whom and about whom never goes into it. */
export const note = (event: string, code: string) => console.warn(JSON.stringify({ event, code }));

/** Takes the same time for every wrong text. */
export function same(given: string, wanted: string) {
  const [a, b] = [given, wanted].map((text) => createHash("sha256").update(text).digest());
  return timingSafeEqual(a, b);
}

/** Somebody is on the line and hears nothing until we answer. */
export const waitMs = 5_000;
const helperBytes = 4 * 1024;

export async function readJson<T>(request: Request, shape: z.ZodType<T>, most: number): Promise<T | Response> {
  const sent = await readUpTo(request.body as ReadableStream<Uint8Array<ArrayBuffer>> | null, most).catch(() => undefined);
  if (sent === null) return refuse(413);
  if (!sent) return refuse(400);
  let body: unknown;
  try {
    body = JSON.parse(await sent.text());
  } catch {
    return refuse(400);
  }
  return shape.safeParse(body).data ?? refuse(400);
}

/** What one of the helper's three tools sends, or the answer that refuses it. */
export async function fromHelper<T>(request: Request, shape: z.ZodType<T>): Promise<T | Response> {
  const token = phoneToken();
  if (!token || !phoneSettings()) return refuse(401);
  const given = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!same(given, token)) return refuse(401);
  return readJson(request, shape, helperBytes);
}

/** A caller as the phone company names them. What isn't a phone number counts as hidden. */
export const callerShape = z.union([z.string().max(100), z.number()]).nullish().catch(null);
/** Filled in for a call that we started, and empty for one that comes in. */
export const callShape = z.uuid().nullish().catch(null);
/** The length may come as text. What can't be read stays open, so that the cost isn't guessed too low. */
export const secondsShape = z
  .union([z.number(), z.string().trim().regex(/^\d+(\.\d+)?$/).transform(Number)])
  .pipe(z.number().min(0).max(86_400))
  .nullish()
  .catch(null)
  .transform((seconds) => (typeof seconds === "number" ? Math.ceil(seconds) : null));

export type Caller = { gate: string | null; number: string | null; number_key: string };
export function callerOf(raw: string | number | null | undefined): Caller {
  const number = raw === null || raw === undefined ? null : readPhone(String(raw));
  return { gate: gateKey(), number, number_key: (number && phoneKey(number)) || "hidden" };
}

export type CallEnd = "talked" | "no_answer" | "failed";

/** Closes the notes of one call. A second time changes nothing, so asking again is safe. */
export async function endCall(call: string, seconds: number | null, state: CallEnd): Promise<boolean> {
  const db = await serverClient();
  const { error } = await db.rpc("phone_end", { gate: gateKey(), call, seconds, state });
  if (error) note("phone_end_failed", error.code);
  return !error;
}
