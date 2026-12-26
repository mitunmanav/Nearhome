"use client";

import { Draw } from "@/features/draw/draw";

import { keepSampleDrawing } from "./mine";
import type { MoreStory } from "./stories";

/** One more sample story's drawing, kept for this story alone in this browser. */
export function MoreDraw({ story }: { story: MoreStory }) {
  return (
    <Draw
      place={{ familyId: "sample", storyId: story.id, saverId: "visitor" }}
      back={story.steps[2].href}
      rests={false}
      send={(_drawingId, picture) => keepSampleDrawing(story.id, picture)}
      book="/demo/book"
    />
  );
}
