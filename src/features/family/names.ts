import { elderText } from "@/features/story/elder-text";
import type { Member } from "@/lib/supabase/types";

type Person = Pick<Member, "id" | "role" | "display_name" | "language">;

/** "Meera, Kabir and Tara", in the language around it. With "or", the words after it stay singular. */
export function joinNames(names: string[], lang = "en", how: "and" | "or" = "and") {
  return new Intl.ListFormat(lang, { type: how === "and" ? "conjunction" : "disjunction" }).format(names);
}

/** What goes with a person's link on WhatsApp. */
export function linkMessage(person: Pick<Member, "role" | "display_name">, childName: string, several: boolean) {
  return person.role === "child" ? `${person.display_name}'s story room:` : `${childName} ${several ? "want" : "wants"} to hear a story from you. Tap here to tell it:`;
}

/** Phones like to type a curly apostrophe and a capital letter. private.plain_name in the database does the same. */
export const plainName = (name: string) => name.trim().toLowerCase().replace(/[’‘]/g, "'");

/**
 * The child that a screen is about. On a child's own phone that is this child. Everyone else sees
 * all children, because stories and the story room belong to all of them.
 */
export function childrenFor(me: Person, people: Person[]) {
  const children = me.role === "child" ? [me] : people.filter((p) => p.role === "child");
  // Only the grandparent's screens speak their language.
  const lang = me.role === "grandparent" ? elderText(me.language).lang : "en";
  return { childName: joinNames(children.map((p) => p.display_name), lang), several: children.length > 1 };
}
