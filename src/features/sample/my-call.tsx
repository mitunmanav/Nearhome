"use client";

import { Hoop } from "@/ui/art/hoop";
import { ButtonLink } from "@/ui/button";
import { Waiting } from "@/ui/layout";

import { SampleFrame } from "./frame";
import { NoStory } from "./my-states";
import { useMyStory } from "./my-story";
import { storyPictures } from "./story-picture";

/** The call step for the visitor's own story. It explains the call and rings no phone itself. */
export function MyCall() {
  const mine = useMyStory();

  if (mine === undefined) {
    return (
      <SampleFrame step="The call" mine>
        <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
        <div data-night className="flex flex-1 items-center justify-center text-day">
          <Waiting label="Looking for your story" className="size-48 rounded-full bg-day/15" />
        </div>
      </SampleFrame>
    );
  }
  if (mine === null) {
    return (
      <SampleFrame step="The call" mine>
        <NoStory />
      </SampleFrame>
    );
  }

  const { pictures } = storyPictures(mine.story);
  const teller = mine.story.teller;
  return (
    <SampleFrame step="The call" mine>
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div
        data-night
        className="flex flex-1 flex-col justify-center gap-3 text-day md:items-center md:gap-8 md:text-center lg:flex-row lg:justify-start lg:gap-14 lg:text-left short:flex-row short:items-center short:gap-8 short:text-left"
      >
        <Hoop dark className="mx-auto w-[min(38vw,17dvh)] md:mx-0 md:w-[min(24rem,38dvh)] lg:w-[min(30rem,56dvh,36vw)] short:w-[min(14rem,56dvh)]">
          {pictures[0]}
        </Hoop>
        <div className="max-w-[44ch]">
          <h1 className="text-[2rem] leading-[1.05] md:text-5xl lg:text-[3.2rem] short:text-2xl">Only {teller} knows the ending.</h1>
          <p className="mt-3 text-base md:mt-4 md:text-xl short:mt-2 short:text-base">
            In a real family this rings the grandparent&apos;s phone. {teller} tells the ending, and nobody else listens.
          </p>
          <p className="mt-2 text-day/80 md:text-lg short:mt-1 short:text-base">
            No phone is rung from this page itself. We don&apos;t tell the ending either.
          </p>
          <div className="mt-5 flex flex-col gap-2.5 short:mt-3 short:gap-2">
            <ButtonLink href="/demo/ring?mine" className="min-h-13 px-7 text-lg short:min-h-12 short:text-base">
              Call on a second phone
            </ButtonLink>
            <ButtonLink href="/demo/mine/draw" look="light" className="min-h-13 px-7 text-lg short:min-h-12 short:text-base">
              I&apos;m alone, draw the ending
            </ButtonLink>
          </div>
          <p className="mt-3 text-sm text-day/80 short:mt-2">Your drawing stays in this browser.</p>
        </div>
      </div>
    </SampleFrame>
  );
}
