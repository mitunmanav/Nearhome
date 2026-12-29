"use client";

import { Bedtime } from "@/features/kid/bedtime";

import { AnotherStory } from "./another-story";
import { SampleFrame } from "./frame";
import { markHeard } from "./next-story";
import { computerVoiceNote } from "./sample";
import type { MoreStory } from "./stories";
import { GrandmotherPicture, storyPictures } from "./story-picture";
import { usePretendAsk } from "./use-pretend-ask";

/** One more sample story at bedtime, with its own voice and its own way to ask. */
export function MoreBedtime({ story }: { story: MoreStory }) {
  const ask = usePretendAsk(story.story.language, story.steps[2].href);
  const { pictures } = storyPictures(story.story);
  return (
    <SampleFrame step="Bedtime" steps={story.steps} heading={story.english}>
      <Bedtime
        framed
        title={story.story.title}
        teller={story.teller}
        url={story.voice.url}
        until={story.voice.until}
        freshUrl={async () => story.voice.url}
        back={story.steps[1].href}
        ask={ask}
        note={computerVoiceNote}
        picture={pictures[0]}
        face={<GrandmotherPicture />}
        onHear={() => markHeard(story.id)}
        more={<AnotherStory now={story.id} />}
      />
    </SampleFrame>
  );
}
