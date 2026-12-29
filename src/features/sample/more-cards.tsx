"use client";

import { Deck } from "@/features/kid/deck";
import { clothOf } from "@/ui/art/places";

import { AnotherStory } from "./another-story";
import { CardsPage } from "./cards-page";
import { SampleFrame } from "./frame";
import { shortComputerNote } from "./sample";
import type { MoreStory } from "./stories";
import { GrandmotherPicture, storyPictures } from "./story-picture";
import { usePretendAsk } from "./use-pretend-ask";

/** One more sample story as story cards. Only the crow story has English sounds. */
export function MoreCards({ story }: { story: MoreStory }) {
  const { place, pictures } = storyPictures(story.story);
  const ask = usePretendAsk(story.story.language, story.steps[2].href);
  return (
    <SampleFrame step="Story cards" steps={story.steps} heading={story.english}>
      <CardsPage note={shortComputerNote}>
        <Deck
          story={story.story}
          url={story.voice.url}
          cloth={clothOf(place)}
          pictures={pictures}
          face={<GrandmotherPicture />}
          bedtime={story.steps[0].href}
          ask={ask}
          more={<AnotherStory now={story.id} />}
        />
      </CardsPage>
    </SampleFrame>
  );
}
