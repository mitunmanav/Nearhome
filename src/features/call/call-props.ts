import type { Ending } from "@/features/draw/endings";
import { joinNames } from "@/features/family/names";
import { elderText } from "@/features/story/elder-text";
import type { Member } from "@/lib/supabase/types";

import type { Side } from "./message";

/** What a screen needs for one grandparent's call line. */
export type CallProps = {
  elderId: string;
  side: Side;
  /** The member on this phone. */
  me: string;
  /** The language the grandparent reads. */
  language: string;
  /** The person this phone calls. A grandparent's call rings for every child, so it may be "Meera or Kabir". */
  name: string;
  /** Everyone in the family, by member id. */
  names: Record<string, string>;
  /** What goes on WhatsApp in place of "I'm calling you" and the address of the call. */
  invitation?: string;
  /** Where the drawing screen is, if not at the story. */
  drawAt?: string;
  /** The grandparent's phone number, for a normal call. Only for the family's side. */
  phone?: string;
  /** No phone of the grandparent has opened Nearhome, so a website call would reach nobody. */
  noApp?: boolean;
  /** Endings that the child may draw after the call. Only for the family's side. */
  endings?: Ending[];
};

type Person = Pick<Member, "id" | "role" | "display_name" | "called_as" | "language" | "calls_off">;

const nameOf = (person: Person) => (person.role === "grandparent" ? (person.called_as ?? person.display_name) : person.display_name);

/** With a story, the end of the call leads straight to drawing its ending. */
export const callAddress = (elderId: string, storyId?: string) => `/call?with=${elderId}${storyId ? `&story=${storyId}` : ""}`;

/** The line between this person and one grandparent, or nothing if the two can't call each other. */
export function callProps(me: Person, people: Person[], elder: Person): CallProps | null {
  if (elder.role !== "grandparent" || elder.calls_off) return null;
  if (me.role === "grandparent" && me.id !== elder.id) return null;
  const children = people.filter((p) => p.role === "child").map(nameOf);
  return {
    elderId: elder.id,
    side: me.role === "grandparent" ? "elder" : "family",
    me: me.id,
    language: elder.language,
    name: me.role === "grandparent" ? joinNames(children, elderText(elder.language).lang, "or") : nameOf(elder),
    names: Object.fromEntries(people.map((p) => [p.id, nameOf(p)])),
  };
}
