import { z } from "zod";

/** Tells a phone its own address on the internet. Enough on many networks, but not on all. */
export const publicServers: RTCIceServer[] = [{ urls: "stun:stun.cloudflare.com:3478" }];

const address = z.string().max(300).regex(/^(stun|turns?):/);
export const serverList = z
  .array(z.object({ urls: z.union([address, z.array(address).min(1)]), username: z.string().optional(), credential: z.string().optional() }))
  .min(1)
  .max(20);

const giveUpMs = 6_000;

/** For the phone: how to get through to the other one. Always answers with something usable. */
export async function fetchServers(visitor = false): Promise<{ servers: RTCIceServer[]; relay: boolean }> {
  try {
    const response = await fetch(`/api/call/relay${visitor ? "?visitor=1" : ""}`, { cache: "no-store", signal: AbortSignal.timeout(giveUpMs) });
    return z.object({ servers: serverList, relay: z.boolean() }).parse(await response.json());
  } catch {
    return { servers: publicServers, relay: false };
  }
}
