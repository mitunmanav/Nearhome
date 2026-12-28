import "server-only";

import { helperNumber, phoneConnect } from "@/lib/sarvam/phone";
import type { Db } from "@/lib/supabase/server";

/**
 * Who said yes in this family to calls that Asha connects. Nothing where the setting is off, and then the database
 * isn't asked either, so pages don't need its newest change.
 */
export async function connectState(db: Db, familyId: string) {
  const helper = helperNumber();
  if (!helper || phoneConnect() === "off") return null;
  const [{ data: yes }, { data: familyPhone }, { data: elders }] = await Promise.all([
    db.from("consents").select("given_at").eq("family_id", familyId).eq("kind", "connected_calls").is("withdrawn_at", null).limit(1),
    db.from("family_phones").select("number, agreed_at").eq("family_id", familyId).maybeSingle(),
    db.from("elder_phones").select("member_id, agreed_at, recorded_at").eq("family_id", familyId),
  ]);
  return { helper, since: yes?.[0]?.given_at ?? null, familyPhone, elders: elders ?? [] };
}
