"use server";

import { bedtimeStory } from "./bedtime-story";

/** A new address for the voice, for when the old one stopped working. Checks access again. */
export async function freshVoice(id: string) {
  return (await bedtimeStory(id))?.url ?? null;
}
