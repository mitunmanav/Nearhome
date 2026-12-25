"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { myFamily } from "@/features/family/queries";
import { bucket, recordingUrl } from "@/features/story/files";
import { serverClient } from "@/lib/supabase/server";

const id = z.uuid();
const alreadyThere = "23505";

/** A new address for a teaser's sound. The old one stops working after an hour. */
export async function teaserUrl(teaserId: string): Promise<string | null> {
  if (!id.safeParse(teaserId).success) return null;
  const db = await serverClient();
  const { data } = await db.from("teasers").select("audio_path").eq("id", teaserId).maybeSingle();
  return recordingUrl(db, data?.audio_path ?? null);
}

/** A parent heard it to the end. A second time changes nothing. */
export async function markTeaserHeard(teaserId: string): Promise<boolean> {
  if (!id.safeParse(teaserId).success) return false;
  const db = await serverClient();
  const { error } = await db.from("teasers").update({ heard_at: new Date().toISOString() }).eq("id", teaserId).is("heard_at", null);
  return !error;
}

/** Removes a teaser for everyone: its file first, because the file rule looks at the row. */
export async function removeTeaser(teaserId: string): Promise<boolean> {
  if (!id.safeParse(teaserId).success) return false;
  const db = await serverClient();
  const { data } = await db.from("teasers").select("audio_path").eq("id", teaserId).maybeSingle();
  if (data) {
    const { error: fileError } = await db.storage.from(bucket).remove([data.audio_path]);
    if (fileError) return false;
    const { error } = await db.from("teasers").delete().eq("id", teaserId);
    if (error) return false;
  }
  revalidatePath("/", "layout");
  return true;
}

const goodTimes = z.object({
  memberId: id,
  parts: z.array(z.enum(["morning", "afternoon", "evening"])).max(3),
  zone: z.string().regex(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/).max(40),
});

/** When a grandparent is usually free. Saved by that grandparent, or by a parent. */
export async function saveGoodTimes(memberId: string, parts: string[], zone: string): Promise<boolean> {
  const wanted = goodTimes.safeParse({ memberId, parts: [...new Set(parts)], zone });
  const family = await myFamily();
  if (!wanted.success || !family) return false;
  const db = await serverClient();
  const { error } = await db
    .from("good_times")
    .upsert({ member_id: wanted.data.memberId, family_id: family.me.family_id, parts: wanted.data.parts, time_zone: wanted.data.zone }, { onConflict: "member_id" });
  if (error) return false;
  revalidatePath("/", "layout");
  return true;
}

const plan = z.object({ planId: id, elderId: id, callAt: z.iso.datetime({ offset: true }), teaserId: id.nullable() });

/** "Call later": the parent promises a time. The phone picks the id, so a second tap makes no second plan. */
export async function makeCallPlan(planId: string, elderId: string, callAt: string, teaserId: string | null): Promise<boolean> {
  const wanted = plan.safeParse({ planId, elderId, callAt, teaserId });
  const family = await myFamily();
  if (!wanted.success || !family) return false;
  const db = await serverClient();
  const { error } = await db.from("call_plans").insert({
    id: wanted.data.planId,
    family_id: family.me.family_id,
    elder_id: wanted.data.elderId,
    caller_id: family.me.id,
    call_at: wanted.data.callAt,
    teaser_id: wanted.data.teaserId,
  });
  if (error && error.code !== alreadyThere) return false;
  revalidatePath("/", "layout");
  return true;
}

export async function cancelCallPlan(planId: string): Promise<boolean> {
  if (!id.safeParse(planId).success) return false;
  const db = await serverClient();
  const { error } = await db.from("call_plans").update({ cancelled_at: new Date().toISOString() }).eq("id", planId).is("cancelled_at", null);
  if (error) return false;
  revalidatePath("/", "layout");
  return true;
}
