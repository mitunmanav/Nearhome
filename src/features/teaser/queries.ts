import "server-only";

import { bucket } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";
import type { DayPart } from "@/lib/supabase/types";

import { knownZone } from "./times";

export type ParentTeaser = { id: string; tellerId: string; url: string; seconds: number; sentAt: string; heard: boolean };
export type Plan = { id: string; elderId: string; callerId: string; callAt: string };
export type GoodTimes = { parts: DayPart[]; zone: string };

const oneHour = 3600;
/** A heard teaser stays on the family page this long, so "call later" is still there tomorrow. */
const keepHeardMs = 3 * 86_400_000;
/** A plan whose time has just passed still shows, because the call may be going on. */
const planGraceMs = 60 * 60_000;

const toTimes = (row: { parts: DayPart[]; time_zone: string }): GoodTimes => ({ parts: row.parts, zone: knownZone(row.time_zone) });
const toPlan = (row: { id: string; elder_id: string; caller_id: string; call_at: string }): Plan => ({ id: row.id, elderId: row.elder_id, callerId: row.caller_id, callAt: row.call_at });

/** Plans that are still to come, soonest first. */
async function openPlans(elderId?: string) {
  const db = await serverClient();
  let query = db
    .from("call_plans")
    .select("id, elder_id, caller_id, call_at")
    .is("cancelled_at", null)
    .gte("call_at", new Date(Date.now() - planGraceMs).toISOString())
    .order("call_at")
    .limit(20);
  if (elderId) query = query.eq("elder_id", elderId);
  const { data } = await query;
  return (data ?? []).map(toPlan);
}

/**
 * What a parent's page needs: the newest teaser of each grandparent, if it waits or is recent, with
 * an address for its sound. A teaser whose file isn't there yet doesn't show.
 */
export async function forParent(familyId: string) {
  const db = await serverClient();
  const [{ data: rows }, plans, { data: times }, { data: phones }] = await Promise.all([
    db.from("teasers").select("id, teller_id, audio_path, duration_seconds, sent_at, heard_at").eq("family_id", familyId).order("sent_at", { ascending: false }).limit(30),
    openPlans(),
    db.from("good_times").select("member_id, parts, time_zone").eq("family_id", familyId),
    db.from("elder_phones").select("member_id, number").eq("family_id", familyId),
  ]);

  const newest = new Map<string, NonNullable<typeof rows>[number]>();
  for (const row of rows ?? []) {
    const recent = !row.heard_at || Date.now() - new Date(row.sent_at).getTime() < keepHeardMs;
    if (recent && !newest.has(row.teller_id)) newest.set(row.teller_id, row);
  }
  const wanted = [...newest.values()];
  const { data: signed } = wanted.length ? await db.storage.from(bucket).createSignedUrls(wanted.map((row) => row.audio_path), oneHour) : { data: [] };
  const urlOf = new Map((signed ?? []).flatMap((item) => (item.signedUrl && !item.error && item.path ? [[item.path, item.signedUrl] as const] : [])));

  const teasers: ParentTeaser[] = wanted.flatMap((row) => {
    const url = urlOf.get(row.audio_path);
    return url ? { id: row.id, tellerId: row.teller_id, url, seconds: Number(row.duration_seconds), sentAt: row.sent_at, heard: row.heard_at !== null } : [];
  });
  return {
    teasers,
    plans,
    times: new Map((times ?? []).map((row) => [row.member_id, toTimes(row)])),
    phones: new Map((phones ?? []).map((row) => [row.member_id, row.number])),
  };
}

/** What a grandparent's own screen needs: their next calls and their good times. */
export async function forElder(memberId: string) {
  const db = await serverClient();
  const [plans, { data: times }] = await Promise.all([openPlans(memberId), db.from("good_times").select("parts, time_zone").eq("member_id", memberId).maybeSingle()]);
  return { plans, times: times ? toTimes(times) : null };
}

/** The teasers a grandparent sent, newest first, so they can remove one. */
export async function sentBy(memberId: string) {
  const db = await serverClient();
  const { data } = await db.from("teasers").select("id, sent_at, heard_at").eq("teller_id", memberId).order("sent_at", { ascending: false }).limit(10);
  return data ?? [];
}
