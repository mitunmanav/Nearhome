"use client";

import { Bedtime } from "@/features/kid/bedtime";
import { NaniPicture } from "@/ui/art/scenes";
import { Waiting } from "@/ui/layout";

import { SampleFrame } from "./frame";
import { NoStory } from "./my-states";
import { useMyStory } from "./my-story";
import { storyPictures } from "./story-picture";
import { usePretendAsk } from "./use-pretend-ask";

/** The visitor's own story at bedtime, stopping at its stop point. */
export function MyBedtime() {
  const mine = useMyStory();
  const ask = usePretendAsk(mine?.story.language ?? "en-IN", "/demo/mine/call");

  if (mine === undefined) {
    return (
      <SampleFrame step="Bedtime" mine>
        <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
        <div data-night className="flex flex-1 items-center justify-center text-day">
          <Waiting label="Looking for your story" className="size-48 rounded-full bg-day/15" />
        </div>
      </SampleFrame>
    );
  }
  if (mine === null) {
    return (
      <SampleFrame step="Bedtime" mine>
        <NoStory />
      </SampleFrame>
    );
  }

  const { pictures } = storyPictures(mine.story);
  return (
    <SampleFrame step="Bedtime" mine>
      <Bedtime
        framed
        title={mine.story.title}
        teller={mine.story.teller}
        url={mine.url}
        freshUrl={async () => mine.url}
        until={mine.story.stopAt}
        back="/demo/mine/story"
        ask={ask}
        picture={pictures[0]}
        face={mine.sampleVoice ? <NaniPicture /> : undefined}
      />
    </SampleFrame>
  );
}
