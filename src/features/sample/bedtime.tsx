"use client";

import { preload } from "react-dom";

import { Bedtime } from "@/features/kid/bedtime";
import { Hoop } from "@/ui/art/hoop";
import { NaniPicture } from "@/ui/art/scenes";
import { ButtonLink } from "@/ui/button";

import { AnotherStory } from "./another-story";
import { SampleFrame } from "./frame";
import { markHeard } from "./next-story";
import { CrowPicture } from "./pictures";
import { sampleStory, sampleVoice, teller, voiceNote } from "./sample";
import { usePretendAsk } from "./use-pretend-ask";

const cards = "/demo/story";

/** The real bedtime screen with the sample voice, in the frame of the walk. */
export function SampleBedtime() {
  // Here and not in the page: a page's preload also runs in every browser that only fetches the page ahead, as the front page does.
  preload("/nearhome/pages.webp", { as: "image", fetchPriority: "high" });
  const ask = usePretendAsk(sampleStory.language);
  if (!sampleVoice) return <WithoutVoice />;
  const { url, until } = sampleVoice;
  return (
    <SampleFrame step="Bedtime">
      <Bedtime
        framed
        title={sampleStory.title}
        teller={teller}
        url={url}
        until={until}
        freshUrl={async () => url}
        back={cards}
        ask={ask}
        note={voiceNote}
        picture={<CrowPicture card={0} />}
        face={<NaniPicture />}
        onHear={() => markHeard("crow")}
        more={<AnotherStory now="crow" />}
      />
    </SampleFrame>
  );
}

/** While there is no sound file: the same dark room, with words in place of a play button that would do nothing. */
function WithoutVoice() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-night px-6 py-8 text-center text-day">
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div>
        <h1 className="text-[2.6rem]">{sampleStory.title}</h1>
        <p className="mt-2 text-xl text-day/80">{teller} tells it</p>
      </div>
      <Hoop dark className="w-[min(14rem,35dvh)]" />
      <div className="max-w-md text-lg">
        <p>At bedtime the screen goes dark, and {teller}&apos;s voice tells the story. It stops just before the ending.</p>
        <p className="mt-3 text-day/80">{voiceNote}</p>
      </div>
      <ButtonLink href={cards} className="min-h-16 px-8 text-xl">
        Read the story cards
      </ButtonLink>
    </main>
  );
}
