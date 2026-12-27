import type { Metadata } from "next";

import { SampleCards } from "@/features/sample/cards";
import { SampleFrame } from "@/features/sample/frame";
import { sampleEnglish, sampleEnglishNote, voiceNote } from "@/features/sample/sample";

export const metadata: Metadata = { title: "Sample story" };

export default function SampleStoryPage() {
  return (
    <SampleFrame step="Story cards">
      <SampleCards />
      {/* Below, so that the buttons of the cards stay in sight on a phone. */}
      {sampleEnglish && <p className="mt-5 text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">{sampleEnglishNote}</p>}
      <p className="mt-5 text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">{voiceNote}</p>
    </SampleFrame>
  );
}
