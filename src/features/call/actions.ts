"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { myFamily } from "@/features/family/queries";
import { serverClient } from "@/lib/supabase/server";

import { readPhone } from "./phone-number";

/** Switches calls with one grandparent off or on. The database lets only a parent do it. */
export async function setCallsOff(elderId: string, off: boolean): Promise<boolean> {
  if (!z.uuid().safeParse(elderId).success || typeof off !== "boolean") return false;
  const db = await serverClient();
  const { data, error } = await db.from("members").update({ calls_off: off }).eq("id", elderId).eq("role", "grandparent").select("id");
  if (error || !data.length) return false;
  revalidatePath("/", "layout");
  return true;
}

/** Saves a grandparent's phone number, or removes it when the text is empty. Returns a problem to show, or nothing when it worked. */
export async function saveElderPhone(elderId: string, typed: string): Promise<string | undefined> {
  const tryAgain = "That wasn't saved. Check the internet, then try again.";
  if (!z.uuid().safeParse(elderId).success || typeof typed !== "string") return tryAgain;
  const number = typed.trim() ? readPhone(typed) : null;
  if (typed.trim() && !number) return "That doesn't look like a phone number. Check the digits.";
  const family = await myFamily();
  if (!family) return tryAgain;

  const phones = (await serverClient()).from("elder_phones");
  const { error } = number
    ? await phones.upsert({ member_id: elderId, family_id: family.me.family_id, number }, { onConflict: "member_id" })
    : await phones.delete().eq("member_id", elderId);
  if (error) return tryAgain;
  revalidatePath("/", "layout");
}
