"use client";

import { Deck } from "@/features/kid/deck";

import { sampleStory, sampleVoice } from "./sample";
import { usePretendAsk } from "./use-pretend-ask";

/** The real story cards with the sample story. */
export function SampleCards() {
  return <Deck story={sampleStory} url={sampleVoice?.url ?? null} ask={usePretendAsk()} bedtime={sampleVoice ? "/demo/bedtime" : undefined} draw="/demo/draw" />;
}
