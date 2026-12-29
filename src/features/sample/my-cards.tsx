"use client";

import { Deck } from "@/features/kid/deck";
import { clothOf } from "@/ui/art/places";
import { NaniPicture } from "@/ui/art/scenes";
import { Waiting } from "@/ui/layout";

import { CardsPage } from "./cards-page";
import { useVisitorEnglish } from "./english-voice";
import { SampleFrame } from "./frame";
import { NoStory } from "./my-states";
import { useMyStory, type MyStory } from "./my-story";
import { englishNote } from "./sample";
import { storyPictures } from "./story-picture";
import { usePretendAsk } from "./use-pretend-ask";

/** The visitor's own story as story cards, with the same Deck as the sample and the family. */
export function MyCards() {
  const mine = useMyStory();

  if (mine === undefined) {
    return (
      <SampleFrame step="Story cards" mine>
        <CardsPage longNote>
          <Waiting label="Looking for your story" className="h-[max(100dvh_-_var(--above),25rem)] max-h-[70rem]" />
        </CardsPage>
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
  return <MyStoryCards key={mine.key} mine={mine} />;
}

function MyStoryCards({ mine }: { mine: MyStory }) {
  const { english, showNote, playbackProblem, dialog } = useVisitorEnglish(mine);
  const ask = usePretendAsk(mine.story.language, "/demo/mine/call");
  const { place, scenes, pictures } = storyPictures(mine.story);
  const cloth = scenes[0] && "crow" in scenes[0] ? "peacock" : clothOf(place);
  return (
    <SampleFrame step="Story cards" mine>
      <CardsPage note={showNote ? englishNote : undefined} longNote>
        <Deck
          story={mine.story}
          url={mine.url}
          cloth={cloth}
          pictures={pictures}
          face={mine.sampleVoice ? <NaniPicture /> : undefined}
          bedtime="/demo/mine/bedtime"
          ask={ask}
          english={english}
        />
      </CardsPage>
      {playbackProblem && (
        <p role="alert" className="mt-3 rounded-2xl bg-alarm/10 px-4 py-3 font-medium text-alarm">
          The English voice didn&apos;t play. Check the internet, then tap again.
        </p>
      )}
      {dialog}
    </SampleFrame>
  );
}
