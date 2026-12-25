import type { Metadata } from "next";

import { Deck } from "@/features/kid/deck";
import { sampleStory } from "@/features/kid/sample";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Sample story" };

export default function Sample() {
  return (
    <Page aside={<ButtonLink href="/start" look="quiet">Start your family</ButtonLink>}>
      <p className="-mt-3 mb-3 text-center text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">This is a sample with no voice. In your family, you hear the real one.</p>
      <Deck story={sampleStory} url={null} />
    </Page>
  );
}
