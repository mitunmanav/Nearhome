import type { Metadata } from "next";

import { SampleCards } from "@/features/sample/cards";
import { CardsPage } from "@/features/sample/cards-page";
import { SampleFrame } from "@/features/sample/frame";
import { cardsNote } from "@/features/sample/sample";

export const metadata: Metadata = { title: "Sample story" };

export default function SampleStoryPage() {
  return (
    <SampleFrame step="Story cards">
      <CardsPage note={cardsNote}>
        <SampleCards />
      </CardsPage>
    </SampleFrame>
  );
}
