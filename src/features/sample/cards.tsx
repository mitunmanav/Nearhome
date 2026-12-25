"use client";

import { Deck } from "@/features/kid/deck";

import { CrowPicture } from "./pictures";
import { sampleStory, sampleVoice } from "./sample";
import { usePretendAsk } from "./use-pretend-ask";

const pictures = sampleStory.cards.map((card, i) => <CrowPicture key={card.position} card={i} />);

/** The real story cards with the sample story. Only this story has a picture for each card. */
export function SampleCards() {
  return <Deck story={sampleStory} url={sampleVoice?.url ?? null} cloth="peacock" pictures={pictures} ask={usePretendAsk()} bedtime={sampleVoice ? "/demo/bedtime" : undefined} draw="/demo/draw" />;
}
