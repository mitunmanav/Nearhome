"use client";

import { Bedtime } from "@/features/kid/bedtime";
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
      <div className="grid min-h-dvh place-items-center bg-night">
        <Waiting label="Looking for your story" className="size-48 rounded-full bg-day/15" />
      </div>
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
    <Bedtime
      title={mine.story.title}
      teller={mine.story.teller}
      url={mine.url}
      freshUrl={async () => mine.url}
      until={mine.story.stopAt}
      back="/demo/mine/story"
      ask={ask}
      picture={pictures[0]}
    />
  );
}
