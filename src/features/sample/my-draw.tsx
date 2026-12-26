"use client";

import { Draw } from "@/features/draw/draw";
import { Waiting } from "@/ui/layout";

import { SampleFrame } from "./frame";
import { keepStoryDrawing } from "./mine";
import { NoStory } from "./my-states";
import { useMyStory } from "./my-story";

/** Draw the ending for the visitor's own story. The picture stays in this browser, tied to the story's key. */
export function MyDraw() {
  const mine = useMyStory();

  if (mine === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-sky">
        <Waiting label="Looking for your story" className="size-48 rounded-full bg-line" />
      </div>
    );
  }
  if (mine === null) {
    return (
      <SampleFrame step="Draw the ending" mine>
        <NoStory />
      </SampleFrame>
    );
  }

  return (
    <Draw
      place={{ familyId: "sample", storyId: mine.key, saverId: "visitor" }}
      back="/demo/mine/call"
      rests={false}
      send={(_drawingId, picture) => keepStoryDrawing(mine.key, picture)}
      book="/demo/book"
    />
  );
}
