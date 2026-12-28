"use server";

import { revalidatePath } from "next/cache";

import { readPhone } from "@/features/call/phone-number";
import { myFamily } from "@/features/family/queries";
import { phoneConnect } from "@/lib/sarvam/phone";
import { serverClient } from "@/lib/supabase/server";

/** A parent's yes to calls that Asha connects and Sarvam records, or taking it back. Taking it back always works. */
export async function setConnectConsent(agreed: boolean): Promise<boolean> {
  if (typeof agreed !== "boolean" || (agreed && phoneConnect() === "off")) return false;
  const family = await myFamily();
  if (family?.me.role !== "parent") return false;
  const db = await serverClient();
  const { error } = await db.rpc("set_connect_consent", { target_family: family.me.family_id, agreed });
  if (error) return false;
  revalidatePath("/home/family");
  return true;
}

/** Saves the family's own phone number, or removes it when the text is empty. Returns a problem to show, or nothing when it worked. */
export async function saveFamilyPhone(typed: string): Promise<string | undefined> {
  const tryAgain = "That wasn't saved. Check the internet, then try again.";
  if (typeof typed !== "string") return tryAgain;
  const number = typed.trim() ? readPhone(typed) : null;
  if (typed.trim() && !number) return "That doesn't look like a phone number. Check the digits.";
  if (number && !number.startsWith("+91")) return "Asha can only connect Indian phone numbers.";
  const family = await myFamily();
  if (family?.me.role !== "parent" || (number && phoneConnect() === "off")) return tryAgain;

  const phones = (await serverClient()).from("family_phones");
  const { error } = number
    ? await phones.upsert({ family_id: family.me.family_id, number }, { onConflict: "family_id" })
    : await phones.delete().eq("family_id", family.me.family_id);
  if (error) return tryAgain;
  revalidatePath("/home/family");
}
