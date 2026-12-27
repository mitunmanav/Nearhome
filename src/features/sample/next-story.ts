"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

/**
 * The sample stories in the order they are offered. Only the ids, because the front page asks for
 * them too and shouldn't load the stories. A test keeps this list equal to the stories themselves.
 */
export const sampleOrder = ["crow", "monkey", "tortoise", "lion", "elephants", "tiger"] as const;

const key = "nearhome-heard-stories";

/** The crow has the short address, every other story its own. */
export const bedtimeOf = (id: string) => (id === "crow" ? "/demo/bedtime" : `/demo/stories/${id}/bedtime`);

/** The first story not heard yet, and never the one on the screen. After all of them it starts again. */
export function pickNext(heard: readonly string[], now?: string): string {
  const others = sampleOrder.filter((id) => id !== now);
  return others.find((id) => !heard.includes(id)) ?? others[0];
}

/** The story after this one, for a link that has to work without JavaScript. */
export const storyAfter = (id: string) => sampleOrder[(sampleOrder.findIndex((one) => one === id) + 1) % sampleOrder.length];

/** What to keep once a story is heard. The story after the last one begins a new round, but going on after a pause doesn't. */
export function withHeard(heard: readonly string[], id: string): string[] {
  if (heard.at(-1) === id) return [...heard];
  const all = sampleOrder.every((one) => heard.includes(one));
  return all ? [id] : [...new Set([...heard, id])];
}

/** A private window may have no storage. Then every visit is a first one. */
export function heardStories(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Called when the voice starts, because an opened screen isn't a heard story. */
export function markHeard(id: string) {
  try {
    localStorage.setItem(key, JSON.stringify(withHeard(heardStories(), id)));
  } catch {
    // Nothing kept, so the next visit begins with the crow again.
  }
}

/**
 * For a link to a story this browser hasn't heard. The link keeps a plain address, for a page
 * without JavaScript and for a new tab, and the tap decides.
 */
export function useNextStory(now?: string) {
  const router = useRouter();
  return {
    href: bedtimeOf(now ? storyAfter(now) : sampleOrder[0]),
    onClick: (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      router.push(bedtimeOf(pickNext(heardStories(), now)));
    },
  };
}
