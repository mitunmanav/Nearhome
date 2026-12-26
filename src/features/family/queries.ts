import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { supabaseIsSet } from "@/lib/env";
import { currentUser, serverClient } from "@/lib/supabase/server";
import type { Member, MemberRole } from "@/lib/supabase/types";

import { roleGate } from "./access";
import { childrenFor } from "./names";

/** The signed-in person and everyone in their family, or nothing if they have no family yet. */
export const myFamily = cache(async () => {
  const user = supabaseIsSet ? await currentUser() : null;
  if (!user) return null;

  const db = await serverClient();
  const { data: mine } = await db.from("members").select("*").eq("user_id", user.id).order("created_at").limit(1);
  const me = mine?.[0];
  if (!me) return null;

  const { data } = await db.from("members").select("*").eq("family_id", me.family_id).order("created_at");
  const people = data ?? [me];
  return { me, people, ...childrenFor(me, people) };
});

/** Opens the page only for these roles. Everyone else goes to their own screen. */
export async function requireRole(...roles: MemberRole[]) {
  const family = await myFamily();
  if (!family || !roles.includes(family.me.role)) redirect("/open");
  return family;
}

/**
 * Like requireRole, for screens linked from the front page. A logged-out visitor goes to `guest`
 * (a sample or an explanation), and a signed-in person without a family still goes to /open.
 * A signed-in person in another role goes to `elsewhere` when given, or to their own screen.
 */
export async function requireRoleFrom(guest: string, roles: MemberRole[], elsewhere = "/open") {
  const family = await myFamily();
  if (!family) {
    const user = supabaseIsSet ? await currentUser() : null;
    redirect(roleGate({ signedIn: Boolean(user), role: null }, roles, guest, elsewhere) ?? guest);
  }
  const go = roleGate({ signedIn: true, role: family.me.role }, roles, guest, elsewhere);
  if (go) redirect(go);
  return family;
}

/** What the child calls this person, or their name. */
export const callName = (person: Pick<Member, "called_as" | "display_name">) => person.called_as ?? person.display_name;
