import type { Metadata } from "next";

import { SampleFrame } from "@/features/sample/frame";
import { TryStory } from "@/features/sample/try-story";

export const metadata: Metadata = { title: "Try your own story" };

export default function TryPage() {
  return (
    <SampleFrame>
      <TryStory />
    </SampleFrame>
  );
}
