import "server-only";

import { unstable_cache } from "next/cache";
import { z } from "zod";

import { careful } from "@/features/ask/careful";

import { publicServers, serverList } from "./relay-list";

const hour = 3_600_000;
/** One password serves everyone for this long... */
export const sharedMs = 6 * hour;
/** ...and works for this long. It stops even in a running call, so half of it is always left. */
const lastsSeconds = (2 * sharedMs) / 1000;
const giveUpMs = 5_000;

type Settings = { domain: string; secret: string };

/** The settings, or nothing if they are missing. The secret must only ever go to Metered. */
export function relaySettings(): Settings | null {
  const domain = (process.env.METERED_DOMAIN ?? "").trim().toLowerCase().replace(/^https:\/\//, "").replace(/\/+$/, "");
  const secret = (process.env.METERED_SECRET_KEY ?? "").trim();
  return secret && /^[a-z0-9-]+\.metered\.live$/.test(domain) ? { domain, secret } : null;
}

/** Never lets the address into an error, because it holds the key. */
async function ask(fetcher: typeof fetch, url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetcher(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(giveUpMs) }).catch(() => null);
  if (!response?.ok) throw new Error(`relay_${response?.status ?? "unreachable"}`);
  return response.json().catch(() => null);
}

/** Makes a password at Metered that works for some hours, and fetches the servers it opens. */
export async function makeRelay({ domain, secret }: Settings, fetcher: typeof fetch = fetch): Promise<RTCIceServer[]> {
  const base = `https://${domain}/api/v1/turn`;
  const made = z.object({ apiKey: z.string().min(1) }).safeParse(
    await ask(fetcher, `${base}/credential?secretKey=${encodeURIComponent(secret)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ expiryInSeconds: lastsSeconds, label: "nearhome-call" }),
    }),
  );
  if (!made.success) throw new Error("relay_bad_reply");
  const list = serverList.safeParse(await ask(fetcher, `${base}/credentials?apiKey=${encodeURIComponent(made.data.apiKey)}`));
  if (!list.success) throw new Error("relay_bad_reply");
  return list.data;
}

/** The part of the day that shares one password. A new part makes a new one. */
export const sharedPart = (now: number) => String(Math.floor(now / sharedMs));

const make = careful(async () => {
  const settings = relaySettings();
  if (!settings) throw new Error("relay_not_set");
  return makeRelay(settings);
});
// Kept outside this one server, because a new password needs up to 2 minutes before it works.
// What throws is never kept.
const kept = unstable_cache(async (part: string) => make(part, ""), ["call-relay"], { revalidate: (2 * sharedMs) / 1000 });

/** What a phone needs to reach the other one. Without a relay the call still works on many networks. */
export async function callServers(): Promise<{ servers: RTCIceServer[]; relay: boolean }> {
  if (!relaySettings()) return { servers: publicServers, relay: false };
  try {
    return { servers: await kept(sharedPart(Date.now())), relay: true };
  } catch (error) {
    console.error("relay_failed", error instanceof Error && error.message.startsWith("relay_") ? error.message : "unknown");
    return { servers: publicServers, relay: false };
  }
}
