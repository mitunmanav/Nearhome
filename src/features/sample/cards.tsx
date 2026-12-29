"use client";

import { Deck, type SpokenEnglish } from "@/features/kid/deck";
import { NaniPicture } from "@/ui/art/scenes";

import { AnotherStory } from "./another-story";
import { useCardAudio } from "./english-voice";
import { CrowPicture } from "./pictures";
import { sampleEnglish, sampleStory, sampleVoice } from "./sample";
import { usePretendAsk } from "./use-pretend-ask";

const pictures = sampleStory.cards.map((card, i) => <CrowPicture key={card.position} card={i} />);

/** The real story cards with the sample story. Only this story has a picture for each card. */
export function SampleCards() {
  const urls: Partial<Record<number, string>> = {};
  if (sampleEnglish) {
    for (const card of sampleStory.cards) {
      if (card.text_english) urls[card.position] = `/sample/english-${card.position}.mp3`;
    }
  }
  const audio = useCardAudio(urls);
  const cards: SpokenEnglish["cards"] = {};
  if (sampleEnglish) {
    for (const card of sampleStory.cards) {
      if (card.text_english) cards[card.position] = { playing: audio.playing === card.position, tap: () => audio.tap(card.position) };
    }
  }
  const english: SpokenEnglish | undefined = sampleEnglish ? { cards, stop: audio.stop } : undefined;
  return (
    <>
      <Deck story={sampleStory} url={sampleVoice?.url ?? null} cloth="peacock" pictures={pictures} face={<NaniPicture />} ask={usePretendAsk(sampleStory.language)} bedtime={sampleVoice ? "/demo/bedtime" : undefined} english={english} more={<AnotherStory now="crow" />} />
      {audio.problem && (
        <p role="alert" className="mt-3 rounded-2xl bg-alarm/10 px-4 py-3 font-medium text-alarm">
          The English voice didn&apos;t play. Check the internet, then tap again.
        </p>
      )}
    </>
  );
}
