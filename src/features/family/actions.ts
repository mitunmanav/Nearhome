"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { bucket } from "@/features/story/files";
import { emptyFolder } from "@/features/story/folder";
import { isLanguage } from "@/lib/languages";
import { serverClient } from "@/lib/supabase/server";

import { plainName } from "./names";
import { myFamily } from "./queries";

const name = z.string().trim().min(1).max(40);
const language = z.string().refine(isLanguage);
const familyInput = z.object({
  parent: name,
  child: name,
  elder: name,
  calledAs: name,
  language,
});
/** A child has a name only. A grandparent also has what the child calls them, and a language. */
const personInput = z.discriminatedUnion("role", [
  z.object({ role: z.literal("child"), name }),
  z.object({ role: z.literal("grandparent"), name, calledAs: name, language }),
]);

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
  // A guest who belongs to a family already may not start another. Go to that family.
  if (error?.message === "parent account needed") {
    if (await myFamily()) redirect("/open");
    return "Your family wasn't saved. Try again.";
  }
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
  revalidatePath("/home", "layout");
  return { path: `/j/${data}` };
}

/** The database rules decide who may do these. Each returns a problem to show, or nothing when it worked. */
type Result = Promise<string | undefined>;
const tryAgain = "That wasn't saved. Check the internet, then try again.";

export async function addPerson(input: z.input<typeof personInput>): Result {
  const person = personInput.safeParse(input);
  if (!person.success) return "Fill in every field.";
  const family = await myFamily();
  if (!family) return tryAgain;
  const elder = person.data.role === "grandparent" ? person.data : null;
  const db = await serverClient();
  const { error } = await db.rpc("add_person", {
    target_family: family.me.family_id,
    person_role: person.data.role,
    person_name: person.data.name,
    person_called_as: elder?.calledAs ?? null,
    person_language: elder?.language ?? "en-IN",
  });
  if (error?.message === "too_many_people") return "This family is full. It can't hold more people.";
  if (error) return tryAgain;
  revalidatePath("/", "layout");
}

/** Stories that are already there keep their own language. */
export async function changePerson(memberId: string, input: { name: string; calledAs?: string; language?: string }): Result {
  const person = z.object({ id: z.uuid(), name, calledAs: name.optional(), language: language.optional() }).safeParse({ ...input, id: memberId });
  if (!person.success) return "Fill in every field.";
  const db = await serverClient();
  const { data, error } = await db
    .from("members")
    .update({ display_name: person.data.name, called_as: person.data.calledAs, language: person.data.language })
    .eq("id", person.data.id)
    .select("id");
  if (error || !data.length) return tryAgain;
  revalidatePath("/", "layout");
}

export async function renameFamily(newName: string): Result {
  const wanted = z.string().trim().min(1).max(60).safeParse(newName);
  const family = await myFamily();
  if (!wanted.success || !family) return "Give the family a name.";
  const db = await serverClient();
  const { data, error } = await db.from("families").update({ name: wanted.data }).eq("id", family.me.family_id).select("id");
  if (error || !data.length) return tryAgain;
  revalidatePath("/home", "layout");
}

/** For a link that nobody opened yet. A phone that is already in stays in. */
export async function switchOffLink(memberId: string): Result {
  return byMember("cancel_invite", memberId);
}

/** The phone loses access at once, in the database. */
export async function signOutPhone(memberId: string): Result {
  return byMember("sign_out_phone", memberId);
}

async function byMember(what: "cancel_invite" | "sign_out_phone", memberId: string): Result {
  if (!z.uuid().safeParse(memberId).success) return tryAgain;
  const db = await serverClient();
  const { error } = await db.rpc(what, { target_member: memberId });
  if (error) return tryAgain;
  revalidatePath("/home", "layout");
}

/**
 * Deletes everything of a family: first all files, then the rows. If it stops halfway, the family
 * is still there, and doing it again finishes it. The database checks owner, name and files again.
 */
export async function deleteFamily(typedName: string): Result {
  const family = await myFamily();
  if (!family || typeof typedName !== "string") return tryAgain;
  const id = family.me.family_id;
  const db = await serverClient();
  // Before any file goes. Another parent could remove files too, but not the family.
  const { data: ours } = await db.from("families").select("name, owner_id").eq("id", id).maybeSingle();
  if (!ours || ours.owner_id !== family.me.user_id) return "Only the person who set up this family can delete it.";
  if (plainName(typedName) !== plainName(ours.name)) return "That isn't the family's name.";

  const left = "It stopped halfway. Some files are still there, and so is the family. Tap again to finish.";
  if (!(await emptyFolder(db.storage.from(bucket), id).catch(() => false))) return left;
  const { error } = await db.rpc("delete_family", { target_family: id, typed_name: typedName });
  if (error) return left;
  await signOut();
}

export async function signOut() {
  const db = await serverClient();
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
