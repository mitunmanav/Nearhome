"use client";

import { Deck } from "@/features/kid/deck";
import { clothOf } from "@/ui/art/places";

import { AnotherStory } from "./another-story";
import { SampleFrame } from "./frame";
import { computerVoiceNote } from "./sample";
import type { MoreStory } from "./stories";
import { storyPictures } from "./story-picture";
import { usePretendAsk } from "./use-pretend-ask";

/** One more sample story as story cards. Only the crow story has English sounds. */
export function MoreCards({ story }: { story: MoreStory }) {
  const { place, pictures } = storyPictures(story.story);
  const ask = usePretendAsk(story.story.language, story.steps[2].href);
  return (
    <SampleFrame step="Story cards" steps={story.steps} heading={story.english}>
      <Deck
        story={story.story}
        url={story.voice.url}
        cloth={clothOf(place)}
        pictures={pictures}
        bedtime={story.steps[0].href}
        draw={story.steps[3].href}
        ask={ask}
        more={<AnotherStory now={story.id} />}
      />
      <p className="mt-5 text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">{computerVoiceNote}</p>
    </SampleFrame>
  );
}
