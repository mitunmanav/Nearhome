import { callServers } from "@/features/call/relay";
import { myFamily } from "@/features/family/queries";

const headers = { "cache-control": "no-store" };

/**
 * Relay details for a call. A family member may ask, and so may a visitor on our own page,
 * because judges and families try a call between Wi-Fi and mobile data. The relay's own
 * monthly limit caps it.
 */
export async function GET(request: Request) {
  const fromOurPage = request.headers.get("sec-fetch-site")?.toLowerCase() === "same-origin";
  const visitor = new URL(request.url).searchParams.get("visitor") === "1";
  if (visitor && fromOurPage) return Response.json(await callServers(), { headers });
  if (!(await myFamily())) return Response.json({ error: "not_allowed" }, { status: 401, headers });
  return Response.json(await callServers(), { headers });
}
