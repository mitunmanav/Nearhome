"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverClient } from "@/lib/supabase/server";

/** Switches calls with one grandparent off or on. The database lets only a parent do it. */
export async function setCallsOff(elderId: string, off: boolean): Promise<boolean> {
  if (!z.uuid().safeParse(elderId).success || typeof off !== "boolean") return false;
  const db = await serverClient();
  const { data, error } = await db.from("members").update({ calls_off: off }).eq("id", elderId).eq("role", "grandparent").select("id");
  if (error || !data.length) return false;
  revalidatePath("/", "layout");
  return true;
}
