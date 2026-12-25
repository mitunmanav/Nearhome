import { callServers } from "@/features/call/relay";
import { myFamily } from "@/features/family/queries";

const headers = { "cache-control": "no-store" };

/** Relay details for a call. Only for people who belong to a family, so strangers can't use up the relay. */
export async function GET() {
  if (!(await myFamily())) return Response.json({ error: "not_allowed" }, { status: 401, headers });
  return Response.json(await callServers(), { headers });
}
