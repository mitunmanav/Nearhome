import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { readPhone } from "@/features/call/phone-number";
import { phoneKey, phoneToken } from "@/lib/gate";
import { readUpTo } from "@/lib/read-up-to";
import { helperNumber } from "@/lib/sarvam/phone";

const headers = { "cache-control": "no-store" };
export const reply = (body: object) => Response.json(body, { headers });
/** Without a word, so that nobody learns why. */
export const refuse = (status: number) => new Response(null, { status, headers });

/** One line with a code. Who called and what was said never goes into it. */
export const note = (event: string, code: string) => console.warn(JSON.stringify({ event, code }));

/** Somebody is on the line and hears nothing until we answer. */
export const waitMs = 5_000;
const mostBytes = 4 * 1024;

/** Takes the same time for every wrong text. */
function same(given: string, wanted: string) {
  const [a, b] = [given, wanted].map((text) => createHash("sha256").update(text).digest());
  return timingSafeEqual(a, b);
}

/** What one of Asha's two tools sends, or the answer that refuses it. */
export async function fromHelper<T>(request: Request, shape: z.ZodType<T>): Promise<T | Response> {
  const token = phoneToken();
  if (!token || !helperNumber()) return refuse(401);
  const given = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!same(given, token)) return refuse(401);

  const sent = await readUpTo(request.body as ReadableStream<Uint8Array<ArrayBuffer>> | null, mostBytes).catch(() => undefined);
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

/** A caller as the phone company names them. */
export const callerShape = z.union([z.string().max(100), z.number()]).nullish().catch(null);

/** Stands for the caller's number in our notes. The number itself goes no further. What isn't a phone number counts as hidden. */
export function callerKey(raw: string | number | null | undefined): string {
  const number = raw === null || raw === undefined ? null : readPhone(String(raw));
  return (number && phoneKey(number)) || "hidden";
}

/** The length may come as text. What can't be read stays open, so that the cost isn't guessed too low. */
export const secondsShape = z
  .union([z.number(), z.string().trim().regex(/^\d+(\.\d+)?$/).transform(Number)])
  .pipe(z.number().min(0).max(86_400))
  .nullish()
  .catch(null)
  .transform((seconds) => (typeof seconds === "number" ? Math.ceil(seconds) : null));
