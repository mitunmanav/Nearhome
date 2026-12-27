"use client";

import { ButtonLink } from "@/ui/button";
import { PlayMark } from "@/ui/play-mark";

import { useNextStory } from "./next-story";

/** The front page's first button. It opens the bedtime of the next sample story this browser hasn't heard, and the first one is Nani's crow. */
export function StartButton() {
  return (
    <ButtonLink {...useNextStory()} data-next="">
      <PlayMark playing={false} small />
      Hear Nani&apos;s story
    </ButtonLink>
  );
}
