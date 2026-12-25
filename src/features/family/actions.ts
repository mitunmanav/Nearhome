"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { isLanguage } from "@/lib/languages";
import { serverClient } from "@/lib/supabase/server";

const name = z.string().trim().min(1).max(40);
const familyInput = z.object({
  parent: name,
  child: name,
  elder: name,
  calledAs: name,
  language: z.string().refine(isLanguage),
});

export async function createFamily(_before: string, form: FormData): Promise<string> {
  const input = familyInput.safeParse(Object.fromEntries(form));
  if (!input.success) return "Fill in every name and pick a language.";

  const { parent, child, elder, calledAs, language } = input.data;
  const db = await serverClient();
  const { error } = await db.rpc("create_family", {
    family_name: `${child}'s family`,
    parent_name: parent,
    child_name: child,
    elder_name: elder,
    elder_called_as: calledAs,
    elder_language: language,
  });
  if (error?.message === "too_many_families") return "This account already has the most families it can hold.";
  if (error) return "Your family wasn't saved. Try again.";
  redirect("/home");
}

/** Makes a fresh private link for one person. Any older link for them stops working. */
export async function makeLink(memberId: string): Promise<{ path: string } | { problem: string }> {
  const id = z.uuid().safeParse(memberId);
  if (!id.success) return { problem: "This person wasn't found. Open the page again." };
  const db = await serverClient();
  const { data, error } = await db.rpc("create_invite", { target_member: id.data });
  if (error) return { problem: "The link wasn't made. Try again." };
  revalidatePath("/home");
  return { path: `/j/${data}` };
}

export async function signOut() {
  const db = await serverClient();
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
