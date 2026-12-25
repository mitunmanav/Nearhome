import type { Db } from "@/lib/supabase/server";
import type { ConsentKind, Member } from "@/lib/supabase/types";

/**
 * True if a parent has said yes for what came from this person's phone. If it is a child's phone,
 * that child counts. Otherwise nobody knows which child it was, so there must be a yes for every
 * one. This only decides what a page shows. private.may_describe and private.voice_agreed in the
 * database have the same rule, and they count.
 */
export function yesFor(personId: string | null, people: Pick<Member, "id" | "role">[], agreed: string[]) {
  const children = people.filter((person) => person.role === "child");
  const own = children.filter((child) => child.id === personId);
  const count = own.length ? own : children;
  return count.length > 0 && count.every((child) => agreed.includes(child.id));
}

/** The children for whom a parent's yes stands right now. */
export async function agreedFor(db: Db, familyId: string, kind: ConsentKind) {
  const { data } = await db.from("consents").select("member_id").eq("family_id", familyId).eq("kind", kind).is("withdrawn_at", null);
  return (data ?? []).map((consent) => consent.member_id);
}
