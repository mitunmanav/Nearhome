import type { Story } from "@/lib/supabase/types";

/** A story whose ending can be drawn. */
export type Ending = { id: string; title: string };

const most = 3;

/**
 * Which endings a call with this grandparent may have told. `wanted` comes from the address, so it
 * counts only if it is one of their stories. Without it, the newest few are offered.
 * `stories` are approved ones, newest first.
 */
export function endingsOf(stories: Pick<Story, "id" | "title" | "teller_id" | "kind">[], elderId: string, wanted?: string | string[]): Ending[] {
  const told = stories.filter((story) => story.teller_id === elderId && story.kind === "story");
  const one = told.find((story) => story.id === wanted);
  return (one ? [one] : told.slice(0, most)).map(({ id, title }) => ({ id, title: title?.trim() || "A new story" }));
}
