import type { Member } from "@/lib/supabase/types";

/**
 * True if a parent has said yes for this drawing. If a child's phone saved it, that child counts.
 * Otherwise nobody knows whose it is, so there must be a yes for every child. This only decides
 * what the page shows. private.may_describe in the database has the same rule, and it counts.
 */
export function mayDescribe(saverId: string | null, people: Pick<Member, "id" | "role">[], agreedFor: string[]) {
  const children = people.filter((person) => person.role === "child");
  const own = children.filter((child) => child.id === saverId);
  const count = own.length ? own : children;
  return count.length > 0 && count.every((child) => agreedFor.includes(child.id));
}
