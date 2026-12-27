"use client";

import { ButtonLink } from "@/ui/button";

import { useNextStory } from "./next-story";

/** Opens the bedtime of the next sample story this browser hasn't heard. The first one is the crow. */
export function StartButton() {
  return <ButtonLink {...useNextStory()}>Start with bedtime</ButtonLink>;
}
