"use client";

import { Draw } from "@/features/draw/draw";

import { keepMine } from "./mine";
import { storyId } from "./sample";

/** The real drawing screen. Saving keeps the picture in this browser only. */
export function SampleDraw() {
  return <Draw place={{ familyId: "sample", storyId, saverId: "visitor" }} back="/demo/call" rests={false} send={keepMine} book="/demo/book" />;
}
