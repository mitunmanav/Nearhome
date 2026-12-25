import { redirect } from "next/navigation";

import { supabaseIsSet } from "@/lib/env";
import { currentUser, serverClient } from "@/lib/supabase/server";

/** Takes each person to their own screen. */
export async function GET() {
  const user = supabaseIsSet ? await currentUser() : null;
  if (!user) redirect("/");
  const db = await serverClient();
  const { data } = await db.from("members").select("role").eq("user_id", user.id).limit(1);
  const role = data?.[0]?.role;
  redirect(role === "grandparent" ? "/tell" : role === "child" ? "/kid" : role === "parent" ? "/home" : "/start");
}
