"use client";

import { Deck } from "@/features/kid/deck";
import { clothOf } from "@/ui/art/places";
import { Waiting } from "@/ui/layout";

import { SampleFrame } from "./frame";
import { NoStory } from "./my-states";
import { useMyStory } from "./my-story";
import { storyPictures } from "./story-picture";
import { usePretendAsk } from "./use-pretend-ask";

/** The visitor's own story as story cards, with the same Deck as the sample and the family. */
export function MyCards() {
  const mine = useMyStory();
  const ask = usePretendAsk("/demo/mine/call");

  if (mine === undefined) {
    return (
      <SampleFrame step="Story cards" mine>
        <Waiting label="Looking for your story" className="h-[max(100dvh_-_var(--above),25rem)] max-h-[70rem]" />
      </SampleFrame>
    );
  }
  if (mine === null) {
    return (
      <SampleFrame step="Story cards" mine>
        <NoStory />
      </SampleFrame>
    );
  }

  const { place, scenes, pictures } = storyPictures(mine.story);
  const cloth = scenes[0] && "crow" in scenes[0] ? "peacock" : clothOf(place);
  return (
    <SampleFrame step="Story cards" mine>
      <Deck
        story={mine.story}
        url={mine.url}
        cloth={cloth}
        pictures={pictures}
        bedtime="/demo/mine/bedtime"
        draw="/demo/mine/draw"
        ask={ask}
      />
    </SampleFrame>
  );
}
